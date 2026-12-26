import { readJSON, writeJSON } from './safeStorage.js';

const KEY = 'study:data';
const VERSION = 1;
const MAX_BOOKMARKS = 200;
const MAX_NOTES = 100;
export const MAX_NOTE_CHARS = 4000;
const EMPTY = () => ({ version: VERSION, bookmarks: [], notes: {} });
const validKeyPart = (value) => typeof value === 'string' && /^[a-z0-9][a-z0-9._:-]{0,79}$/i.test(value);
const validTopicKey = (value) => {
  if (typeof value !== 'string') return false;
  const parts = value.split('|');
  return parts.length === 3 && parts.every(validKeyPart);
};

export const studyTopicKey = (packId, subjectId, topicId) => `${packId}|${subjectId}|${topicId}`;

function cleanData(raw) {
  if (!raw || typeof raw !== 'object' || raw.version !== VERSION) return EMPTY();
  const bookmarks = Array.isArray(raw.bookmarks)
    ? [...new Set(raw.bookmarks.filter(validTopicKey))].slice(0, MAX_BOOKMARKS)
    : [];
  const notes = {};
  if (raw.notes && typeof raw.notes === 'object' && !Array.isArray(raw.notes)) {
    for (const [key, note] of Object.entries(raw.notes)) {
      if (!validTopicKey(key) || !note || typeof note.text !== 'string' || !note.text.trim()) continue;
      notes[key] = { text: note.text.slice(0, MAX_NOTE_CHARS), updatedAt: Number.isFinite(note.updatedAt) ? note.updatedAt : 0 };
      if (Object.keys(notes).length >= MAX_NOTES) break;
    }
  }
  return { version: VERSION, bookmarks, notes };
}

export const getStudyData = () => cleanData(readJSON(KEY, null));
export const getStudyNote = (key) => validTopicKey(key) ? getStudyData().notes[key]?.text || '' : '';
export const isBookmarked = (key) => validTopicKey(key) && getStudyData().bookmarks.includes(key);
export const serializeStudyBackup = (data = getStudyData(), exportedAt = new Date().toISOString()) => JSON.stringify({
  format: 'the-workshop-study-backup', version: VERSION, exportedAt, data: cleanData(data),
}, null, 2);

export function toggleBookmark(key) {
  if (!validTopicKey(key)) return { on: false, saved: false };
  const data = getStudyData();
  const on = !data.bookmarks.includes(key);
  const bookmarks = on ? [...data.bookmarks, key].slice(-MAX_BOOKMARKS) : data.bookmarks.filter((item) => item !== key);
  return { on, saved: writeJSON(KEY, { ...data, bookmarks }) };
}

export function saveStudyNote(key, text) {
  if (!validTopicKey(key)) return { saved: false, reason: 'invalid-key' };
  if (typeof text !== 'string') return { saved: false, reason: 'invalid-text' };
  const trimmed = text.trim();
  if (trimmed.length > MAX_NOTE_CHARS) return { saved: false, reason: 'too-long', max: MAX_NOTE_CHARS };
  const data = getStudyData();
  const notes = { ...data.notes };
  if (!trimmed) delete notes[key];
  else {
    if (!Object.hasOwn(notes, key) && Object.keys(notes).length >= MAX_NOTES) return { saved: false, reason: 'limit', max: MAX_NOTES };
    notes[key] = { text: trimmed, updatedAt: Date.now() };
  }
  return { saved: writeJSON(KEY, { ...data, notes }), empty: !trimmed };
}

// Builds the search index from the app's real registries. Heavy sources (question bank, engine, projects) are loaded on demand.
import { GAMES } from '../games/registry.js';
import { EXAMPLES } from '../gallery/examples.js';

export const PAGES = [
  { id: 'page:home', type: 'page', title: 'Home', subtitle: 'Start page', path: '/', keywords: ['start', 'main'] },
  { id: 'page:learn', type: 'page', title: 'Learn', subtitle: 'Quizzes and worksheets', path: '/learn', keywords: ['productive', 'study', 'school'] },
  { id: 'page:quiz', type: 'page', title: 'Quiz builder', subtitle: 'Practice or timed challenge', path: '/learn/quiz', keywords: ['test', 'practice', 'challenge'] },
  { id: 'page:teacher', type: 'page', title: 'Teacher worksheets', subtitle: 'Printable worksheets and answer keys', path: '/learn/worksheets', keywords: ['print', 'pdf', 'answer key', 'worksheet'] },
  { id: 'page:arcade', type: 'page', title: 'Arcade', subtitle: 'Playable games and local scores', path: '/arcade', keywords: ['games', 'play', 'bored'] },
  { id: 'page:studio', type: 'page', title: 'Studio', subtitle: 'Make your own game', path: '/studio', keywords: ['create', 'build', 'templates', 'developers'] },
  { id: 'page:projects', type: 'page', title: 'My projects', subtitle: 'Your saved games', path: '/studio/projects', keywords: ['saved', 'dashboard', 'drafts', 'remixes'] },
  { id: 'page:workspace', type: 'page', title: 'Workspace', subtitle: 'Your projects and activity', path: '/workspace', keywords: ['personal', 'recent', 'activity'] },
  { id: 'page:settings', type: 'page', title: 'Settings', subtitle: 'Theme, accent, background, and interface', path: '/settings', keywords: ['appearance', 'color', 'font', 'density'] },
  { id: 'page:explore', type: 'page', title: 'Explore Games (gallery)', subtitle: 'Examples, your games and favourites', path: '/explore', keywords: ['gallery', 'favourites', 'favorites', 'remix'] },
  { id: 'page:profile', type: 'page', title: 'Profile and achievements', subtitle: 'Your local creator profile', path: '/profile', keywords: ['achievements', 'name', 'stats', 'badges'] },
  { id: 'help:how', type: 'help', title: 'How it works', subtitle: 'Help', path: '/help', keywords: ['help', 'guide'] },
  { id: 'help:feedback', type: 'help', title: 'Send feedback', subtitle: 'Help', path: '/help#feedback', keywords: ['bug', 'report', 'contact'] },
  { id: 'help:privacy', type: 'help', title: 'Privacy and storage', subtitle: 'Help', path: '/help#privacy', keywords: ['data', 'localstorage', 'indexeddb', 'delete'] },
];

export const gameItems = () => GAMES.map((g) => ({ id: `game:${g.id}`, type: 'game', title: g.title, subtitle: `${g.category} · ${g.blurb}`, path: `/arcade/${g.id}`, keywords: [g.category] }));
export const exampleItems = () => EXAMPLES.map((e) => ({ id: `example:${e.id}`, type: 'example', title: e.title, subtitle: `${e.template} example · ${e.description}`, path: `/explore?example=${e.id}`, keywords: [e.template, ...e.tags] }));
export const projectItems = (projects) => projects.map((p) => {
  const scene = p.documentType === 'scene';
  return { id: `project:${p.id}`, type: 'project', title: p.name, subtitle: scene ? 'Visual scene project' : `${p.template} project`, path: scene ? `/studio/scene/${p.id}` : `/studio/project/${p.id}`, keywords: scene ? ['scene', 'studio', 'visual'] : [p.template, p.config.title] };
});
export async function templateItems() {
  const { TEMPLATE_LIST } = await import('../engine/templates/index.js');
  return TEMPLATE_LIST.map((t) => ({ id: `template:${t.id}`, type: 'template', title: t.name, subtitle: t.description, path: `/studio/editor/${t.id}`, keywords: ['template', t.id] }));
}
export async function quizItems() {
  const { SUBJECTS } = await import('../quiz/bank/index.js');
  const out = [];
  for (const s of SUBJECTS) {
    out.push({ id: `quiz:${s.id}`, type: 'quiz', title: `${s.title} quiz`, subtitle: 'All topics', path: `/learn/quiz?subject=${s.id}`, keywords: [s.title] });
    for (const t of s.topics) out.push({ id: `quiz:${s.id}:${t.name}`, type: 'quiz', title: t.name, subtitle: `${s.title} topic · ${t.description}`, path: `/learn/topic/${s.id}/${t.id}`, keywords: [s.title, 'topic', 'notes'] });
  }
  return out;
}
export async function loadAllItems() {
  const [templates, quiz] = await Promise.all([templateItems(), quizItems()]);
  let projects = [];
  try { const { store } = await import('../storage/projectStore.js'); const r = await store.list(); if (r.ok) projects = projectItems(r.projects); } catch { /* projects are optional */ }
  return [...PAGES, ...gameItems(), ...quiz, ...templates, ...exampleItems(), ...projects];
}

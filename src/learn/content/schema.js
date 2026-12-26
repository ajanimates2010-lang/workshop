const ID = /^[a-z0-9][a-z0-9._:-]{0,79}$/i;
const REVIEW_STATES = new Set(['draft', 'author-checked', 'teacher-reviewed', 'verified']);
const RESOURCE_TYPES = new Set(['notes', 'formula-sheet', 'practice', 'worksheet', 'link', 'video']);

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const isId = (value) => typeof value === 'string' && ID.test(value);
const isText = (value) => typeof value === 'string' && value.trim().length > 0;

function checkResource(resource, path, provenanceIds, resourceIds, errors) {
  if (!isObject(resource)) { errors.push(`${path} must be an object`); return; }
  if (!isId(resource.id)) errors.push(`${path}.id must be a stable id`);
  else if (resourceIds.has(resource.id)) errors.push(`${path}.id is duplicated in this pack`);
  else resourceIds.add(resource.id);
  if (!isText(resource.title)) errors.push(`${path}.title is required`);
  if (!RESOURCE_TYPES.has(resource.type)) errors.push(`${path}.type is unsupported`);
  if (!provenanceIds.has(resource.provenanceId)) errors.push(`${path}.provenanceId must reference pack provenance`);
  if (!REVIEW_STATES.has(resource.reviewStatus)) errors.push(`${path}.reviewStatus is unsupported`);
  if (resource.href !== undefined) {
    try {
      const url = new URL(resource.href);
      if (!['http:', 'https:'].includes(url.protocol)) errors.push(`${path}.href must use http or https`);
    } catch { errors.push(`${path}.href must be an absolute URL`); }
  }
  if (resource.body !== undefined && !isText(resource.body)) errors.push(`${path}.body must be non-empty text`);
  if (resource.href === undefined && resource.body === undefined) errors.push(`${path} needs body text or an href`);
}

/** Validate a versioned, static Learn content pack without claiming that its content is officially aligned. */
export function validateContentPack(pack, { questionSetIds } = {}) {
  const errors = [];
  if (!isObject(pack)) return { ok: false, errors: ['content pack must be an object'] };
  if (!isId(pack.id)) errors.push('id must be a stable id');
  if (!Number.isInteger(pack.version) || pack.version < 1) errors.push('version must be a positive integer');
  if (!isText(pack.title)) errors.push('title is required');
  if (!REVIEW_STATES.has(pack.reviewStatus)) errors.push('reviewStatus is unsupported');
  if (!isText(pack.reviewNote)) errors.push('reviewNote must explain the review state');

  const curriculum = pack.curriculum;
  if (!isObject(curriculum)) errors.push('curriculum must be an object');
  else {
    if (!isId(curriculum.id)) errors.push('curriculum.id must be a stable id');
    if (!isText(curriculum.label)) errors.push('curriculum.label is required');
    if (!['unmapped', 'draft', 'reviewed'].includes(curriculum.alignment)) errors.push('curriculum.alignment is unsupported');
    if (curriculum.boardId !== null && !isId(curriculum.boardId)) errors.push('curriculum.boardId must be a stable id or null');
    if (curriculum.classLevel !== null && !Number.isInteger(curriculum.classLevel)) errors.push('curriculum.classLevel must be an integer or null');
    if (curriculum.alignment === 'reviewed' && (!curriculum.boardId || ![11, 12].includes(curriculum.classLevel))) {
      errors.push('reviewed curriculum alignment requires a board and class 11 or 12');
    }
    if (curriculum.alignment === 'reviewed' && !['teacher-reviewed', 'verified'].includes(pack.reviewStatus)) {
      errors.push('reviewed curriculum alignment requires teacher-reviewed or verified pack content');
    }
  }

  if (!Array.isArray(pack.provenance) || pack.provenance.length === 0) errors.push('provenance must contain at least one source record');
  const provenanceIds = new Set();
  const resourceIds = new Set();
  if (Array.isArray(pack.provenance)) pack.provenance.forEach((source, index) => {
    const path = `provenance[${index}]`;
    if (!isObject(source)) { errors.push(`${path} must be an object`); return; }
    if (!isId(source.id)) errors.push(`${path}.id must be a stable id`);
    else if (provenanceIds.has(source.id)) errors.push(`${path}.id is duplicated`);
    else provenanceIds.add(source.id);
    if (!isText(source.label)) errors.push(`${path}.label is required`);
    if (!isText(source.kind)) errors.push(`${path}.kind is required`);
    if (!isText(source.licence)) errors.push(`${path}.licence must state a licence or that it is unspecified`);
  });

  if (!Array.isArray(pack.subjects) || pack.subjects.length === 0) errors.push('subjects must contain at least one subject');
  const subjectIds = new Set();
  if (Array.isArray(pack.subjects)) pack.subjects.forEach((subject, subjectIndex) => {
    const path = `subjects[${subjectIndex}]`;
    if (!isObject(subject)) { errors.push(`${path} must be an object`); return; }
    if (!isId(subject.id)) errors.push(`${path}.id must be a stable id`);
    else if (subjectIds.has(subject.id)) errors.push(`${path}.id is duplicated`);
    else subjectIds.add(subject.id);
    if (!isText(subject.title)) errors.push(`${path}.title is required`);
    if (!isId(subject.questionSetId)) errors.push(`${path}.questionSetId must reference a question set`);
    else if (questionSetIds && !questionSetIds.has(subject.questionSetId)) errors.push(`${path}.questionSetId references an unknown question set`);

    const topics = new Set();
    if (!Array.isArray(subject.topics)) errors.push(`${path}.topics must be an array`);
    else subject.topics.forEach((topic, topicIndex) => {
      const topicPath = `${path}.topics[${topicIndex}]`;
      if (!isObject(topic)) { errors.push(`${topicPath} must be an object`); return; }
      if (!isId(topic.id)) errors.push(`${topicPath}.id must be a stable id`);
      else if (topics.has(topic.id)) errors.push(`${topicPath}.id is duplicated`);
      else topics.add(topic.id);
      if (!isText(topic.title)) errors.push(`${topicPath}.title is required`);
      if (!isText(topic.description)) errors.push(`${topicPath}.description is required`);
      if (!Array.isArray(topic.resources)) errors.push(`${topicPath}.resources must be an array`);
      else topic.resources.forEach((resource, resourceIndex) => checkResource(resource, `${topicPath}.resources[${resourceIndex}]`, provenanceIds, resourceIds, errors));
    });

    const chapters = new Set();
    if (!Array.isArray(subject.chapters)) errors.push(`${path}.chapters must be an array`);
    else subject.chapters.forEach((chapter, chapterIndex) => {
      const chapterPath = `${path}.chapters[${chapterIndex}]`;
      if (!isObject(chapter)) { errors.push(`${chapterPath} must be an object`); return; }
      if (!isId(chapter.id)) errors.push(`${chapterPath}.id must be a stable id`);
      else if (chapters.has(chapter.id)) errors.push(`${chapterPath}.id is duplicated`);
      else chapters.add(chapter.id);
      if (!isText(chapter.title)) errors.push(`${chapterPath}.title is required`);
      if (!Array.isArray(chapter.topicIds)) errors.push(`${chapterPath}.topicIds must be an array`);
      else for (const topicId of chapter.topicIds) if (!topics.has(topicId)) errors.push(`${chapterPath} references unknown topic ${topicId}`);
      if (!Array.isArray(chapter.resources)) errors.push(`${chapterPath}.resources must be an array`);
      else chapter.resources.forEach((resource, resourceIndex) => checkResource(resource, `${chapterPath}.resources[${resourceIndex}]`, provenanceIds, resourceIds, errors));
    });
  });

  return { ok: errors.length === 0, errors };
}

/** Keep pack loading explicit: one invalid pack never prevents valid packs from being used. */
export function registerContentPacks(packs, options) {
  if (!Array.isArray(packs)) return { packs: [], rejected: [{ pack: null, errors: ['packs must be an array'] }] };
  const accepted = [];
  const rejected = [];
  const ids = new Set();
  for (const pack of packs) {
    const result = validateContentPack(pack, options);
    if (!result.ok) { rejected.push({ pack: pack?.id ?? null, errors: result.errors }); continue; }
    if (ids.has(pack.id)) { rejected.push({ pack: pack.id, errors: ['pack id is duplicated'] }); continue; }
    ids.add(pack.id);
    accepted.push(pack);
  }
  return { packs: accepted, rejected };
}

/** Shape pack subjects for existing quiz screens and future chapter navigation. */
export function getCatalogSubjects(packs) {
  const loaded = registerContentPacks(packs);
  if (loaded.rejected.length) throw new Error(loaded.rejected.map((item) => `${item.pack ?? 'unknown pack'}: ${item.errors.join('; ')}`).join('\n'));
  const allSubjects = loaded.packs.flatMap((pack) => pack.subjects.map((subject) => ({ pack, subject })));
  const counts = new Map();
  for (const { subject } of allSubjects) counts.set(subject.id, (counts.get(subject.id) || 0) + 1);
  const subjects = allSubjects.map(({ pack, subject }) => ({
    id: counts.get(subject.id) > 1 ? `${pack.id}:${subject.id}` : subject.id,
    title: subject.title,
    topics: subject.topics.map((topic) => ({ name: topic.title, description: topic.description, id: topic.id })),
    chapters: subject.chapters,
    questionSetId: subject.questionSetId,
    contentPackId: pack.id,
    curriculum: pack.curriculum,
    reviewStatus: pack.reviewStatus,
    reviewNote: pack.reviewNote,
  }));
  if (new Set(subjects.map((subject) => subject.id)).size !== subjects.length) {
    throw new Error('subject ids must be unique across loaded packs');
  }
  return subjects;
}

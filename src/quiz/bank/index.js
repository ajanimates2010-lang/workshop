// The question bank. Each subject lives in its own file so topics and questions are easy to add.
import physics from './physics.js';
import chemistry from './chemistry.js';
import maths from './maths.js';
import biology from './biology.js';
import { CATALOG_SUBJECTS, STARTER_PRACTICE_PACK } from '../../learn/content/index.js';

export const SUBJECTS = CATALOG_SUBJECTS;

const withSubject = (subject, list) => list.map((q) => ({
  ...q,
  subject,
  catalogSubjectId: subject,
  contentPackId: STARTER_PRACTICE_PACK.id,
  provenanceId: STARTER_PRACTICE_PACK.provenance[0].id,
}));

export const BANK = [
  ...withSubject('physics', physics),
  ...withSubject('chemistry', chemistry),
  ...withSubject('maths', maths),
  ...withSubject('biology', biology),
];

export const getSubject = (id) => SUBJECTS.find((s) => s.id === id);

import { topics as physicsTopics } from '../../quiz/bank/physics.js';
import { topics as chemistryTopics } from '../../quiz/bank/chemistry.js';
import { topics as mathsTopics } from '../../quiz/bank/maths.js';
import { topics as biologyTopics } from '../../quiz/bank/biology.js';

const topicId = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const topics = (items) => items.map((item) => ({ id: topicId(item.name), title: item.name, description: item.description, resources: [] }));

/** Current question bank, migrated as general starter practice with no board or class alignment claim. */
export const STARTER_PRACTICE_PACK = {
  id: 'starter-practice',
  version: 1,
  title: 'General starter practice',
  curriculum: {
    id: 'unmapped-general',
    label: 'Curriculum not specified',
    boardId: null,
    classLevel: null,
    alignment: 'unmapped',
  },
  reviewStatus: 'author-checked',
  reviewNote: 'Questions were authored and checked in the project. No subject teacher has reviewed them, and they are not mapped to an official board or class syllabus.',
  provenance: [
    { id: 'workshop-authored', label: 'Project-authored starter questions', kind: 'project-authored', licence: 'Unspecified; review before redistribution' },
  ],
  subjects: [
    { id: 'physics', title: 'Physics', questionSetId: 'physics', topics: topics(physicsTopics), chapters: [] },
    { id: 'chemistry', title: 'Chemistry', questionSetId: 'chemistry', topics: topics(chemistryTopics), chapters: [] },
    { id: 'maths', title: 'Mathematics', questionSetId: 'maths', topics: topics(mathsTopics), chapters: [] },
    { id: 'biology', title: 'Biology', questionSetId: 'biology', topics: topics(biologyTopics), chapters: [] },
  ],
};

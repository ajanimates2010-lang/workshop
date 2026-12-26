import { STARTER_PRACTICE_PACK } from './starterPack.js';
import { getCatalogSubjects, registerContentPacks } from './schema.js';

export { STARTER_PRACTICE_PACK, getCatalogSubjects, registerContentPacks };
export const CONTENT_PACKS = [STARTER_PRACTICE_PACK];
export const CONTENT_PACK_LOAD = registerContentPacks(CONTENT_PACKS);
export const CATALOG_SUBJECTS = getCatalogSubjects(CONTENT_PACK_LOAD.packs);

// Grid coordinates use x for width, y for height and z for depth.
export const LEVEL_MODES = ['2d', '3d'];
export const ENTITY_TYPES = ['player', 'enemy', 'quest', 'door', 'platform'];
export const SIZE = {
  '2d': { width: 20, height: 12, depth: 1 },
  '3d': { width: 12, height: 6, depth: 10 },
};
const key = ({ x, y, z }) => `${x},${y},${z}`;
const inside = (p, size) => p && Number.isInteger(p.x) && Number.isInteger(p.y) && Number.isInteger(p.z)
  && p.x >= 0 && p.x < size.width && p.y >= 0 && p.y < size.height && p.z >= 0 && p.z < size.depth;
const idPattern = /^[a-z0-9][a-z0-9-]{0,79}$/i;

function starterPlane(mode) {
  const { width, depth } = SIZE[mode];
  const blocks = [];
  for (let z = 0; z < depth; z++) for (let x = 0; x < width; x++) blocks.push({ x, y: 0, z });
  const z = mode === '3d' ? 4 : 0;
  return {
    blocks, speed: 5,
    entities: [
      { id: 'player', type: 'player', x: 1, y: 1, z },
      { id: 'quest', type: 'quest', x: 4, y: 1, z },
      { id: 'enemy', type: 'enemy', x: 7, y: 1, z },
      { id: 'door', type: 'door', x: width - 2, y: 1, z },
    ],
  };
}
export function createLevel() {
  return { version: 1, mode: '2d', planes: { '2d': starterPlane('2d'), '3d': starterPlane('3d') } };
}

export function validateLevel(raw) {
  if (!raw || raw.version !== 1 || !LEVEL_MODES.includes(raw.mode) || !raw.planes) return { ok: false, error: 'Invalid level format.' };
  const planes = {};
  for (const mode of LEVEL_MODES) {
    const p = raw.planes[mode], size = SIZE[mode];
    if (!p || !Array.isArray(p.blocks) || p.blocks.length > size.width * size.height * size.depth
      || !Array.isArray(p.entities) || p.entities.length > 100 || !Number.isFinite(p.speed) || p.speed < 2 || p.speed > 9)
      return { ok: false, error: `Invalid ${mode} plane settings.` };
    const occupied = new Set(), ids = new Set(), unique = new Set(), blocks = [], entities = [];
    for (const b of p.blocks) {
      if (!inside(b, size) || occupied.has(key(b))) return { ok: false, error: `Invalid or duplicate ${mode} block.` };
      occupied.add(key(b)); blocks.push({ x: b.x, y: b.y, z: b.z });
    }
    for (const e of p.entities) {
      if (!inside(e, size) || !ENTITY_TYPES.includes(e.type) || typeof e.id !== 'string' || !idPattern.test(e.id) || ids.has(e.id)
        || (['player', 'door'].includes(e.type) && unique.has(e.type)))
        return { ok: false, error: `Invalid or duplicate ${mode} entity.` };
      const cells = e.type === 'platform' ? [e, { ...e, x: e.x + 1 }] : [e];
      if (cells.some(c => !inside(c, size) || occupied.has(key(c)))) return { ok: false, error: `Overlapping ${mode} entities or blocks.` };
      cells.forEach(c => occupied.add(key(c)));
      ids.add(e.id); unique.add(e.type);
      entities.push({ id: e.id, type: e.type, x: e.x, y: e.y, z: e.z });
    }
    planes[mode] = { blocks, entities, speed: p.speed };
  }
  return { ok: true, level: { version: 1, mode: raw.mode, planes } };
}

// A tool replaces the object at a cell only when erasing. Other tools cannot overlap.
export function editCell(level, cell, tool, id = '') {
  const mode = level.mode, size = SIZE[mode], plane = level.planes[mode];
  if (!inside(cell, size) || !['erase', 'block', ...ENTITY_TYPES].includes(tool)) return level;
  const same = p => key(p) === key(cell);
  const covers = e => same(e) || (e.type === 'platform' && same({ ...e, x: e.x + 1 }));
  let blocks = plane.blocks, entities = plane.entities;
  if (tool === 'erase') {
    blocks = blocks.filter(b => !same(b)); entities = entities.filter(e => !covers(e));
    if (blocks.length === plane.blocks.length && entities.length === plane.entities.length) return level;
  } else {
    if (blocks.some(same) || entities.some(covers)) return level;
    if (tool === 'block') blocks = [...blocks, { ...cell }];
    else {
      if (typeof id !== 'string' || !idPattern.test(id) || entities.some(e => e.id === id)) return level;
      if (tool === 'platform' && (!inside({ ...cell, x: cell.x + 1 }, size)
        || blocks.some(b => key(b) === key({ ...cell, x: cell.x + 1 }))
        || entities.some(e => (e.x === cell.x + 1 || e.type === 'platform' && e.x + 1 === cell.x + 1)
          && e.y === cell.y && e.z === cell.z))) return level;
      if (['player', 'door'].includes(tool)) entities = entities.filter(e => e.type !== tool);
      if (entities.length >= 100) return level;
      entities = [...entities, { ...cell, type: tool, id }];
    }
  }
  return { ...level, planes: { ...level.planes, [mode]: { ...plane, blocks, entities } } };
}

// One favourites API for arcade games, gallery examples and projects. Keys look like "game:snake", "example:meadow-run", "project:<id>".
// Arcade favourites keep living in arcade.js, everything else is stored here.
import { readJSON, writeJSON } from './safeStorage.js';
import { getFavs as getGameFavs, toggleFav as toggleGameFav } from './arcade.js';

const KEY = 'favs:items';
const items = () => { const f = readJSON(KEY, []); return Array.isArray(f) ? f.filter((x) => typeof x === 'string') : []; };

export function getFavourites() {
  return [...getGameFavs().map((id) => `game:${id}`), ...items()];
}
export const isFavourite = (key) => getFavourites().includes(key);
export function toggleFavourite(key) {
  if (key.startsWith('game:')) { const r = toggleGameFav(key.slice(5)); return { on: r.favs.includes(key.slice(5)), saved: r.saved }; }
  const cur = items(); const on = !cur.includes(key);
  const next = on ? [...cur, key] : cur.filter((k) => k !== key);
  return { on, saved: writeJSON(KEY, next) };
}
export function removeFavourite(key) { if (isFavourite(key)) toggleFavourite(key); }

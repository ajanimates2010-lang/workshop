// Pure search over a flat list of items { id, type, title, subtitle?, keywords?, path }. No DOM, no storage.
const norm = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
const words = (s) => norm(s).split(/[^a-z0-9]+/).filter(Boolean);

export function search(items, query, limit = 24) {
  const toks = words(query);
  if (!toks.length) return [];
  const out = [];
  for (const it of items) {
    const title = norm(it.title), tw = words(it.title), rest = norm(`${it.subtitle || ''} ${(it.keywords || []).join(' ')}`);
    let score = 0, ok = true;
    for (const t of toks) {
      let s = 0;
      if (tw.includes(t)) s = 5; else if (tw.some((w) => w.startsWith(t))) s = 4; else if (title.includes(t)) s = 3; else if (rest.split(/[^a-z0-9]+/).some((w) => w.startsWith(t))) s = 2; else if (rest.includes(t)) s = 1;
      if (!s) { ok = false; break; }
      score += s;
    }
    if (ok) out.push({ item: it, score: score + (title === norm(query).trim() ? 10 : 0) });
  }
  out.sort((a, b) => b.score - a.score || a.item.title.localeCompare(b.item.title));
  return out.slice(0, limit).map((r) => r.item);
}

export const TYPE_LABEL = { page: 'Pages', game: 'Arcade games', quiz: 'Quiz topics', template: 'Templates', example: 'Gallery examples', project: 'My projects', help: 'Help' };
export const TYPE_ORDER = ['page', 'game', 'quiz', 'template', 'example', 'project', 'help'];

export function groupResults(results) {
  const groups = [];
  for (const type of TYPE_ORDER) { const list = results.filter((r) => r.type === type); if (list.length) groups.push({ type, label: TYPE_LABEL[type], items: list }); }
  return groups;
}

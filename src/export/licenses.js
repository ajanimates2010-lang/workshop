// Licence choices offered for exported games. This is a convenience, not legal advice.
// Short licences are included in full. The Creative Commons deeds are long, so the exported LICENSE.txt carries the
// notice, the official link and a plain statement that the legal code lives at that link (it is not bundled).
export const LICENSES = [
  { id: 'all-rights-reserved', label: 'All rights reserved', spdx: 'LicenseRef-All-Rights-Reserved', summary: 'Others may play the game but may not copy, change or redistribute it without your permission.' },
  { id: 'mit', label: 'MIT', spdx: 'MIT', url: 'https://opensource.org/license/mit', summary: 'Anyone may use, change and share the game, including commercially, if they keep your copyright notice.' },
  { id: 'cc-by-4.0', label: 'CC BY 4.0', spdx: 'CC-BY-4.0', url: 'https://creativecommons.org/licenses/by/4.0/legalcode', summary: 'Anyone may share and adapt the game if they credit you.' },
  { id: 'cc-by-sa-4.0', label: 'CC BY-SA 4.0', spdx: 'CC-BY-SA-4.0', url: 'https://creativecommons.org/licenses/by-sa/4.0/legalcode', summary: 'Like CC BY, and adaptations must use the same licence.' },
  { id: 'cc0-1.0', label: 'CC0 (public domain dedication)', spdx: 'CC0-1.0', url: 'https://creativecommons.org/publicdomain/zero/1.0/legalcode', summary: 'You give up your rights as far as the law allows; anyone may do anything with the game.' },
];
export const LICENSE_IDS = LICENSES.map((l) => l.id);
export const getLicense = (id) => LICENSES.find((l) => l.id === id) || LICENSES[0];
export const DEFAULT_LICENSE = () => ({ id: 'all-rights-reserved', holder: '', year: new Date().getFullYear() });

export function sanitizeLicense(raw) {
  const d = DEFAULT_LICENSE();
  if (!raw || typeof raw !== 'object') return d;
  const id = LICENSE_IDS.includes(raw.id) ? raw.id : d.id;
  const holder = typeof raw.holder === 'string' ? raw.holder.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 80) : '';
  const year = Number.isInteger(raw.year) && raw.year >= 1970 && raw.year <= 2200 ? raw.year : d.year;
  return { id, holder, year };
}

export function licenseText(lic, gameTitle) {
  const l = sanitizeLicense(lic), info = getLicense(l.id), who = l.holder || 'the author of this game';
  const head = `${gameTitle}\nCopyright (c) ${l.year} ${who}\n\n`;
  if (l.id === 'mit') return head + `MIT License

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
`;
  if (l.id === 'all-rights-reserved') return head + `All rights reserved.\n\nYou may play this game. You may not copy, modify or redistribute it without the permission of the copyright holder.\n`;
  return head + `Licensed under ${info.label} (SPDX: ${info.spdx}).\n\n${info.summary}\n\nThe official legal text is published at:\n${info.url}\n\nNote: the full legal code is not bundled in this file; please read it at the link above. This notice is not legal advice.\n`;
}

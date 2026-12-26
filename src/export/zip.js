import { buildGameFiles } from './gameFiles.js';

// Loaded on demand so the editor stays light until someone actually exports.
export async function buildGameZip(project) {
  const [{ default: JSZip }, engine] = await Promise.all([import('jszip'), import('./generated/engine.iife.js?raw')]);
  const { files, folder, zipName } = buildGameFiles(project, engine.default);
  const zip = new JSZip();
  for (const [name, content] of Object.entries(files)) zip.file(`${folder}/${name}`, content);
  const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  return { blob, zipName, fileCount: Object.keys(files).length };
}

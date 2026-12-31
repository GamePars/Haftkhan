// Synchronous model registry. Blender exports (.glb) are imported with Vite's `?url` (inlined as data URLs
// in the single-file build) and instantiated synchronously, so build*() functions stay synchronous.
import { loadBinary, parseGLB, buildModel } from './glb.js';

const reg = new Map();

/** register(name, url) — call once per model, at module load: `register('hero', heroUrl)`. */
export function register(name, url) {
  if (!url || (typeof url !== 'string')) throw new Error('assets: no url for ' + name + ' (import it with ?url)');
  reg.set(name, { url, parsed: null });
  return name;
}

export const has = (name) => reg.has(name);

/** Parsed glb (lazily decoded). */
export function parsed(name) {
  const e = reg.get(name);
  if (!e) throw new Error('assets: unknown model ' + name);
  if (!e.parsed) e.parsed = parseGLB(loadBinary(e.url));
  return e.parsed;
}

/** Fresh object tree. opts: see buildModel in glb.js. Returns { root, nodes, meshes, skeletons }. */
export function instantiate(name, opts = {}) {
  return buildModel(parsed(name), opts);
}

/** Triangle count of a model (for budgets). */
export function triCount(name) {
  const g = parsed(name); let n = 0;
  for (const geo of g.geo.values()) n += (geo.index ? geo.index.count : geo.getAttribute('position').count) / 3;
  return Math.round(n);
}

/** Node names + materials (debug aid). */
export function describe(name) {
  const g = parsed(name);
  return { nodes: (g.json.nodes || []).map((n) => n.name), materials: (g.json.materials || []).map((m) => m.name), bones: (g.json.skins || []).flatMap((s) => s.joints.map((j) => g.json.nodes[j].name)), bytes: g.json.bufferViews?.reduce((s, v) => s + (v.byteLength || 0), 0) };
}

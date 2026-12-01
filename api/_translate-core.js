/* Translation logic shared by api/translate-project.js (no I/O here: memory store and model are passed in).
 *
 * Content model (cms_projects.data):
 *   - Every text field keeps the source language in the field itself (e.g. home.title).
 *   - Translations live in obj.i18n[lang][field]; obj.i18n._src[field] holds the sha1 of the source
 *     text they were made from, so only fields whose source changed are translated again.
 *   - Long fields are split into lines; each line is one memory entry, so a sentence translated for
 *     one residence is reused for every other residence and project.
 */
import crypto from 'node:crypto';

export const LANGS = ['vi', 'ja', 'en', 'ko', 'zh'];
export const PROJECT_KEYS = ['name', 'location', 'scale', 'description'];
export const HOME_KEYS = ['title', 'address', 'price', 'transport', 'floorDirection', 'floor', 'direction', 'layout', 'area', 'balcony', 'trunkRoom', 'ceilingHeight', 'view', 'parking', 'structure', 'totalHomes', 'completion', 'managementFee', 'repairReserve', 'otherFees', 'landRights', 'zoning', 'management', 'text'];
export const MEDIA_KEYS = ['title', 'caption'];

export const sha1 = (s) => crypto.createHash('sha1').update(s).digest('hex');
const hasWords = (s) => /\p{L}/u.test(s);

/* Source language of a project: stored on the data, else guessed from its text. */
export function detectSourceLang(data) {
  if (LANGS.includes(data.sourceLang)) return data.sourceLang;
  const sample = [data.name, data.description, ...(data.homes || []).map((h) => h.title + ' ' + (h.text || ''))].join(' ');
  if (/[぀-ヿ]/.test(sample)) return 'ja';
  if (/[가-힯]/.test(sample)) return 'ko';
  if (/[ăâđêôơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i.test(sample)) return 'vi';
  if (/[一-鿿]/.test(sample)) return 'zh';
  return 'en';
}

/* Text fields to translate. part = 'project' (project fields + project media) or a residence code. */
export function collectFields(data, part) {
  const out = [];
  const add = (obj, keys) => obj && keys.forEach((key) => {
    const text = obj[key];
    if (typeof text === 'string' && text.trim() && hasWords(text)) out.push({ obj, key, text });
  });
  if (part === 'project') {
    add(data, PROJECT_KEYS);
    for (const k of ['cover', 'projectVideo', 'gallery']) (data.media?.[k] || []).forEach((m) => add(m, MEDIA_KEYS));
    return out;
  }
  const home = (data.homes || []).find((h) => String(h.code) === String(part));
  if (!home) throw new Error('Residence not found: ' + part);
  add(home, HOME_KEYS);
  (home.media || []).forEach((m) => add(m, MEDIA_KEYS));
  add(home.floorPlan, MEDIA_KEYS);
  (home.documents || []).forEach((m) => add(m, MEDIA_KEYS));
  return out;
}

const segmentsOf = (text) => text.split('\n').map((l) => l.trim()).filter((l) => l && hasWords(l));

/**
 * Translates the given fields in place.
 * memory:     { lookup(src, tgt, hashes) -> Map(hash -> text), save(rows), terms(src, tgt, segments) -> [{term, translation}] }
 * translator: (src, tgt, [{id, text}], glossary) -> Map(id -> text)
 */
export async function translateFields({ fields, source, targets, memory, translator, force = false, model = '' }) {
  const stats = { fields: fields.length, segments: 0, reused: 0, translated: 0, imported: 0, upToDate: 0 };
  const work = new Map(targets.filter((t) => t !== source).map((t) => [t, []])); // target -> fields needing it

  for (const f of fields) {
    const i18n = (f.obj.i18n = f.obj.i18n && typeof f.obj.i18n === 'object' ? f.obj.i18n : {});
    const src = (i18n._src = i18n._src || {});
    f.hash = sha1(f.text);
    for (const [t, list] of work) {
      const existing = i18n[t]?.[f.key];
      if (!force && src[f.key] === f.hash && existing) { stats.upToDate++; continue; }
      // Imported translation (from the partner site) made for this exact text: keep it and learn from it.
      if (!force && src[f.key] === undefined && existing) { f.seed = f.seed || {}; f.seed[t] = existing; stats.imported++; continue; }
      list.push(f);
    }
  }

  // Imported translations become memory entries (line by line when the line counts match).
  const seedRows = [];
  for (const f of fields) {
    for (const [t, translated] of Object.entries(f.seed || {})) {
      const a = f.text.split('\n').map((l) => l.trim()), b = translated.split('\n').map((l) => l.trim());
      const pairs = a.length === b.length ? a.map((l, i) => [l, b[i]]) : [[f.text.trim(), translated.trim()]];
      for (const [s, d] of pairs) if (s && d && hasWords(s)) seedRows.push({ source_hash: sha1(s), source_lang: source, target_lang: t, source_text: s, translated_text: d, origin: 'import' });
    }
  }
  if (seedRows.length) await memory.save(seedRows);

  await Promise.all([...work].map(async ([t, list]) => {
    if (!list.length) return;
    const segs = [...new Set(list.flatMap((f) => segmentsOf(f.text)))];
    stats.segments += segs.length;
    const known = await memory.lookup(source, t, segs.map(sha1));
    const missing = segs.filter((s) => !known.has(sha1(s)));
    stats.reused += segs.length - missing.length;
    if (missing.length) {
      const glossary = await memory.terms(source, t, missing);
      const items = missing.map((text, i) => ({ id: String(i), text }));
      const result = await translator(source, t, items, glossary);
      const rows = [];
      items.forEach((it) => {
        const d = result.get(it.id);
        if (!d) return;
        known.set(sha1(it.text), d);
        rows.push({ source_hash: sha1(it.text), source_lang: source, target_lang: t, source_text: it.text, translated_text: d, origin: 'machine', model });
      });
      stats.translated += rows.length;
      if (rows.length) await memory.save(rows);
    }
    for (const f of list) {
      let complete = true;
      const out = f.text.split('\n').map((line) => {
        const s = line.trim();
        if (!s || !hasWords(s)) return line;
        const d = known.get(sha1(s));
        if (!d) { complete = false; return line; }
        return line.slice(0, line.indexOf(s)) + d;
      }).join('\n');
      if (!complete) { f.incomplete = true; continue; }
      (f.obj.i18n[t] = f.obj.i18n[t] || {})[f.key] = out;
    }
  }));

  // A field is marked current only when every target language got its translation.
  for (const f of fields) if (!f.incomplete) f.obj.i18n._src[f.key] = f.hash;
  stats.incomplete = fields.filter((f) => f.incomplete).length;
  return stats;
}

/* Glossary terms for a batch: curated glossary entries plus short sentences already in memory
   (e.g. 南向き, 所有権, station names) that occur inside the text being translated. */
export function pickTerms(segments, glossaryRows, memoryRows, limit = 80) {
  const text = segments.join('\n');
  const seen = new Set(), out = [];
  for (const r of glossaryRows) if (text.includes(r.term) && !seen.has(r.term)) { seen.add(r.term); out.push({ term: r.term, translation: r.translation }); }
  for (const r of memoryRows) {
    if (out.length >= limit) break;
    const s = r.source_text;
    if (s.length > 24 || seen.has(s) || !text.includes(s) || segments.includes(s)) continue;
    seen.add(s); out.push({ term: s, translation: r.translated_text });
  }
  return out;
}

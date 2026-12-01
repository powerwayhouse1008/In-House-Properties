/* POST /api/translate-project  { slug, part, force? }
 *   part = 'project' (project fields and project media) or a residence code.
 * Translates the part into every site language with Claude Haiku 5.5, reusing translation_memory,
 * and saves the result into cms_projects.data (obj.i18n[lang][field]).
 *
 * Environment (Vercel):
 *   ANTHROPIC_API_KEY          Claude API key
 *   SUPABASE_URL               (or NEXT_PUBLIC_SUPABASE_URL)
 *   SUPABASE_SERVICE_ROLE_KEY  server-side only; reads/writes cms_projects and the memory tables
 *   TRANSLATE_ADMIN_KEY        shared secret the admin sends in the x-admin-key header
 */
import Anthropic from '@anthropic-ai/sdk';
import { LANGS, collectFields, detectSourceLang, translateFields, pickTerms } from './_translate-core.js';

export const config = { maxDuration: 60 };

const MODEL = 'claude-haiku-5-5';
const NAMES = { vi: 'Vietnamese', ja: 'Japanese', en: 'English', ko: 'Korean', zh: 'Simplified Chinese' };
const SCHEMA = {
  type: 'object',
  properties: { items: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' }, text: { type: 'string' } }, required: ['id', 'text'], additionalProperties: false } } },
  required: ['items'],
  additionalProperties: false
};

function supabase(url, key) {
  const headers = { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' };
  const call = async (path, init = {}) => {
    const r = await fetch(url + '/rest/v1/' + path, { ...init, headers: { ...headers, ...(init.headers || {}) } });
    if (!r.ok) throw new Error('Supabase ' + r.status + ': ' + (await r.text()).slice(0, 300));
    return r.status === 204 ? null : r.json().catch(() => null);
  };
  return {
    call,
    async lookup(src, tgt, hashes) {
      const map = new Map();
      for (let i = 0; i < hashes.length; i += 120) {
        const chunk = hashes.slice(i, i + 120);
        const rows = await call(`translation_memory?select=source_hash,translated_text&source_lang=eq.${src}&target_lang=eq.${tgt}&source_hash=in.(${chunk.join(',')})`);
        rows.forEach((r) => map.set(r.source_hash, r.translated_text));
      }
      return map;
    },
    async save(rows) {
      // Machine and imported rows never replace an existing entry (a human correction stays).
      for (let i = 0; i < rows.length; i += 200) {
        await call('translation_memory', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify(rows.slice(i, i + 200)) });
      }
    },
    async terms(src, tgt, segments) {
      const [glossary, memory] = await Promise.all([
        call(`translation_glossary?select=term,translation&source_lang=eq.${src}&target_lang=eq.${tgt}`),
        call(`translation_memory?select=source_text,translated_text&source_lang=eq.${src}&target_lang=eq.${tgt}&order=origin.asc,updated_at.desc&limit=3000`)
      ]);
      return pickTerms(segments, glossary || [], memory || []);
    }
  };
}

function makeTranslator(client) {
  async function batch(src, tgt, items, glossary) {
    const response = await client.messages.create({
      model: MODEL,
      max_tokens: 16000,
      output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
      system:
        `You translate text for a luxury real-estate website (tower residences in Tokyo, Kanagawa and Chiba) from ${NAMES[src]} into ${NAMES[tgt]}. ` +
        'Translate each item faithfully and naturally for property buyers, and return exactly one entry per input id with the same id. ' +
        'Keep every number, price, area, date, floor and unit value exact; write amounts in the usual notation of the target language without changing the value. ' +
        'Whenever a glossary term appears, use its glossary translation so names and terms stay consistent across the site. ' +
        'Translate only the text; add no notes or explanations.',
      messages: [{ role: 'user', content: JSON.stringify({ glossary, items }) }]
    });
    if (response.stop_reason === 'refusal') throw new Error('The model declined to translate this batch');
    if (response.stop_reason === 'max_tokens') {
      if (items.length === 1) throw new Error('Text too long to translate');
      const half = Math.ceil(items.length / 2);
      const a = await batch(src, tgt, items.slice(0, half), glossary), b = await batch(src, tgt, items.slice(half), glossary);
      return new Map([...a, ...b]);
    }
    const text = response.content.find((b) => b.type === 'text')?.text || '{}';
    const parsed = JSON.parse(text);
    return new Map((parsed.items || []).filter((x) => x && typeof x.text === 'string' && x.text.trim()).map((x) => [String(x.id), x.text.trim()]));
  }
  // ~60 sentences / 6000 characters per request.
  return async (src, tgt, items, glossary) => {
    const out = new Map();
    let group = [], size = 0;
    const flush = async () => { if (group.length) for (const [k, v] of await batch(src, tgt, group, glossary)) out.set(k, v); group = []; size = 0; };
    for (const it of items) {
      if (group.length >= 60 || size + it.text.length > 6000) await flush();
      group.push(it); size += it.text.length;
    }
    await flush();
    return out;
  };
}

export default async function handler(req, res) {
  try {
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
    const adminKey = process.env.TRANSLATE_ADMIN_KEY;
    if (!adminKey) return res.status(500).json({ error: 'TRANSLATE_ADMIN_KEY is not configured' });
    if (req.headers['x-admin-key'] !== adminKey) return res.status(401).json({ error: 'Wrong translation key' });
    const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !serviceKey || !process.env.ANTHROPIC_API_KEY) return res.status(500).json({ error: 'Missing SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY or ANTHROPIC_API_KEY' });

    const { slug, part, force } = req.body || {};
    if (!slug || !part) return res.status(400).json({ error: 'slug and part are required' });
    const db = supabase(url, serviceKey);
    const rows = await db.call(`cms_projects?select=data&slug=eq.${encodeURIComponent(slug)}`);
    const data = rows?.[0]?.data;
    if (!data) return res.status(404).json({ error: 'Project not found' });

    const source = detectSourceLang(data);
    const fields = collectFields(data, String(part));
    const stats = await translateFields({
      fields, source, targets: LANGS, memory: db, translator: makeTranslator(new Anthropic()), force: !!force, model: MODEL
    });

    data.sourceLang = source;
    const now = new Date().toISOString();
    data.translatedAt = now;
    await db.call(`cms_projects?slug=eq.${encodeURIComponent(slug)}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ data, updated_at: now }) });
    return res.status(200).json({ ok: true, source, part, ...stats });
  } catch (error) {
    if (error instanceof Anthropic.APIError) return res.status(502).json({ error: 'Claude API error', status: error.status, detail: error.message });
    return res.status(500).json({ error: 'Translation failed', detail: error?.message || String(error) });
  }
}

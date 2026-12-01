/* POST /api/admin-sync
 * Makes the Supabase Auth users match the admin accounts set in Vercel environment variables.
 * The login page calls it before every sign-in, so a password changed in Vercel takes effect
 * at the next login, and an account removed from Vercel is deleted from Supabase.
 *
 * Environment (Vercel):
 *   ADMIN_EMAIL + ADMIN_PASSWORD   one admin account
 *   ADMIN_ACCOUNTS                 optional, more accounts: "email:password" separated by new lines
 *                                  or commas (a password may contain ":" but not "," or a new line)
 *   SUPABASE_URL                   (or NEXT_PUBLIC_SUPABASE_URL)
 *   SUPABASE_SERVICE_ROLE_KEY      server-side only
 *
 * Only users this function created (app_metadata.source = "vercel") are ever changed or deleted;
 * users added by hand in the Supabase dashboard are left alone. The response never says which
 * accounts exist.
 */

export function readAccounts(env) {
  const accounts = new Map();
  const add = (email, password) => {
    email = String(email || '').trim().toLowerCase();
    if (email && password) accounts.set(email, String(password));
  };
  add(env.ADMIN_EMAIL, env.ADMIN_PASSWORD);
  String(env.ADMIN_ACCOUNTS || '').split(/[\n,]/).forEach((line) => {
    const i = line.indexOf(':');
    if (i > 0) add(line.slice(0, i), line.slice(i + 1).trim());
  });
  return accounts;
}

export async function syncAccounts(accounts, url, key, fetchImpl = fetch) {
  const headers = { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' };
  const call = async (path, method = 'GET', body) => {
    const r = await fetchImpl(url + '/auth/v1/admin/' + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
    if (!r.ok) throw new Error('Supabase ' + method + ' ' + path.split('?')[0] + ' ' + r.status + ': ' + (await r.text()).slice(0, 200));
    return r.status === 204 ? null : r.json().catch(() => null);
  };
  const users = [];
  for (let page = 1; page < 50; page++) {
    const batch = (await call('users?page=' + page + '&per_page=1000'))?.users || [];
    users.push(...batch);
    if (batch.length < 1000) break;
  }
  const byEmail = new Map(users.map((u) => [String(u.email || '').toLowerCase(), u]));
  const meta = (u) => ({ ...(u?.app_metadata || {}), role: 'admin', source: 'vercel' });
  const result = { created: 0, updated: 0, removed: 0 };

  for (const [email, password] of accounts) {
    const user = byEmail.get(email);
    if (!user) {
      await call('users', 'POST', { email, password, email_confirm: true, app_metadata: meta() });
      result.created++;
    } else if (user.app_metadata?.source === 'vercel') {
      await call('users/' + user.id, 'PUT', { password, email_confirm: true, app_metadata: meta(user) });
      result.updated++;
    }
    // An account with the same email made by hand in Supabase keeps its own password.
  }
  for (const user of users) {
    const email = String(user.email || '').toLowerCase();
    if (user.app_metadata?.source === 'vercel' && !accounts.has(email)) {
      await call('users/' + user.id, 'DELETE');
      result.removed++;
    }
  }
  return result;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const accounts = readAccounts(process.env);
  if (!url || !key || !accounts.size) return res.status(503).json({ ok: false, error: 'Admin accounts are not configured' });
  try {
    await syncAccounts(accounts, url.replace(/\/+$/, ''), key);
    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error('admin-sync', e.message);
    return res.status(502).json({ ok: false, error: 'Could not sync admin accounts' });
  }
}

/* Admin gate: every admin page loads this in <head>. The page stays hidden until Supabase Auth
   confirms a signed-in user; otherwise it goes to admin-login.html?next=<this page>.
   Supabase clients created later on the page (createClient with the same URL) reuse this
   session automatically, so their reads and writes run as the signed-in user. */
(function () {
  'use strict';
  const root = document.documentElement;
  root.style.visibility = 'hidden';
  const CDN = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
  const here = location.pathname.replace(/^\/+/, '') + location.search + location.hash;
  const toLogin = () => location.replace('admin-login.html?next=' + encodeURIComponent(here || 'admin-v3.html'));

  const domReady = new Promise((ok) => document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', ok, { once: true }) : ok());
  const loadLibrary = () => window.supabase?.createClient ? Promise.resolve() : new Promise((ok, fail) => {
    const s = document.createElement('script'); s.src = CDN; s.onload = ok; s.onerror = fail; document.head.appendChild(s);
  });

  function addSignOut(client, email) {
    const host = document.querySelector('header .nav') || document.querySelector('header .wrap') || document.querySelector('header');
    const box = document.createElement('span');
    box.className = 'pw-auth';
    box.style.cssText = 'display:inline-flex;align-items:center;gap:8px;margin-left:12px;font:12px Arial,sans-serif;white-space:nowrap';
    const who = document.createElement('span'); who.textContent = email; who.style.cssText = 'opacity:.75;max-width:180px;overflow:hidden;text-overflow:ellipsis';
    const out = document.createElement('button'); out.type = 'button';
    const label = document.createElement('span'); label.textContent = 'Đăng xuất'; out.appendChild(label);
    out.style.cssText = 'border:1px solid currentColor;background:transparent;color:inherit;border-radius:999px;padding:5px 11px;font:inherit;cursor:pointer';
    out.onclick = async () => { out.disabled = true; await client.auth.signOut(); location.replace('admin-login.html'); };
    box.append(who, out);
    if (host) host.appendChild(box);
    else { box.style.cssText += ';position:fixed;left:12px;bottom:12px;z-index:50;background:#fff;padding:6px 10px;border-radius:999px;box-shadow:0 4px 14px rgba(0,0,0,.12)'; document.body.appendChild(box); }
  }

  window.powerwayAuth = (async () => {
    try {
      const response = await fetch('/api/supabase-config', { cache: 'no-store' });
      const cfg = await response.json();
      await domReady;
      await loadLibrary();
      const client = window.supabase.createClient(cfg.url, cfg.publishableKey);
      // getUser() asks the Supabase server, so a deleted or disabled account is rejected too.
      const { data, error } = await client.auth.getUser();
      if (error || !data?.user) { toLogin(); return null; }
      client.auth.onAuthStateChange((event) => { if (event === 'SIGNED_OUT') toLogin(); });
      addSignOut(client, data.user.email || '');
      root.style.visibility = '';
      return { client, user: data.user };
    } catch (e) {
      toLogin();
      return null;
    }
  })();
})();

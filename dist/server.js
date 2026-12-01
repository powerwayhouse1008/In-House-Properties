const http = require('http');
const fs = require('fs');
const path = require('path');

const root = __dirname;
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.pdf': 'application/pdf'
};

// Mirror the rewrites in ../vercel.json so local links behave like production.
const rewrites = {
  '/': 'index.html',
  '/admin': 'admin-v3.html',
  '/admin-project.html': 'admin-project-editor.html'
};

http.createServer((req, res) => {
  const requested = decodeURIComponent((req.url || '/').split('?')[0]);

  // Local stand-in for api/supabase-config.js (reads the same environment variables).
  if (requested === '/api/supabase-config') {
    res.writeHead(200, {'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store'});
    return res.end(JSON.stringify({
      url: process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || '',
      publishableKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
        process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY || '',
      bucket: process.env.SUPABASE_STORAGE_BUCKET || 'project-media'
    }));
  }

  // Local stand-in for api/admin-sync.js (same environment variables as on Vercel).
  if (requested === '/api/admin-sync') {
    const reply = (code, body) => { res.writeHead(code, {'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store'}); res.end(JSON.stringify(body)); };
    const shim = { setHeader() {}, status(code) { return { json: (body) => reply(code, body) }; } };
    return import(require('url').pathToFileURL(path.join(root, '..', 'api', 'admin-sync.js')).href)
      .then((m) => m.default(req, shim))
      .catch((e) => reply(500, { ok: false, error: e.message }));
  }

  const relative = rewrites[requested] || requested.replace(/^\/+/, '');
  const file = path.resolve(root, relative);

  if (!file.startsWith(root + path.sep) && file !== path.join(root, 'index.html')) {
    res.writeHead(403); return res.end('Forbidden');
  }

  fs.stat(file, (statError, stat) => {
    if (statError || !stat.isFile()) {
      res.writeHead(404, {'Content-Type': 'text/plain; charset=utf-8'});
      return res.end('Not found');
    }
    res.writeHead(200, {'Content-Type': mime[path.extname(file)] || 'application/octet-stream'});
    fs.createReadStream(file).pipe(res);
  });
}).listen(8123, '127.0.0.1', () => {
  console.log('Powerway website: http://127.0.0.1:8123/');
});

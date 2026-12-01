/* Shared by project.html and residence-public.html.
   Story sections: every highlighted ("Nổi bật") media item opens a section with a big heading, shown as
   - overlay: media as background, text on top
   - split:   media one side, text the other (sides alternate)
   Non-highlighted media after it become that section's gallery.
   Media flags (CMS data, flagsVersion 2): hero = cover at the top of the page, featured = highlight section.
   Older data used `featured` for the cover; then a section starts at any item with a caption or overlay layout.
   Preview: pages opened with ?preview=1 read the unsaved draft the admin editor put in localStorage. */
(function () {
  'use strict';
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const isVideo = (m) => (m?.type || '').startsWith('video/');
  const list = (a) => (Array.isArray(a) ? a : []).filter((x) => x?.url).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const projectMedia = (p) => [...list(p?.media?.cover), ...list(p?.media?.projectVideo), ...list(p?.media?.gallery)];
  const isV2 = (p, h) => p?.flagsVersion === 2 || [...projectMedia(p), ...list(h?.media)].some((m) => 'hero' in m);
  const isHero = (m, v2) => (v2 ? !!m.hero : !!m.featured);

  function blocks(items, v2) {
    const out = []; let cur = null;
    for (const m of items) {
      const starts = v2 ? m.featured : (m.caption || m.layout === 'overlay');
      if (!cur || starts) { cur = { lead: m, more: [], section: !!(v2 ? m.featured : (m.title || m.caption)) }; out.push(cur); } else cur.more.push(m);
    }
    return out;
  }

  const media = (m) => isVideo(m)
    ? `<video data-src="${esc(m.url)}"${m.poster ? ` poster="${esc(m.poster)}"` : ''} muted loop playsinline webkit-playsinline preload="none"></video>`
    : `<img src="${esc(m.url)}" loading="lazy" alt="${esc(m.title || '')}">`;
  const card = (m) => `<figure class="pws-card">${media(m)}${m.title || m.caption ? `<figcaption>${esc(m.title || m.caption)}</figcaption>` : ''}</figure>`;
  const gallery = (items) => (items.length ? `<div class="pws-wrap pws-more">${items.map(card).join('')}</div>` : '');

  function html(bs) {
    let n = 0;
    return bs.map((b) => {
      const m = b.lead;
      if (!b.section) return `<section class="pws pws-gallery">${gallery([m, ...b.more])}</section>`;
      const text = `${m.title ? `<h2>${esc(m.title)}</h2>` : ''}${m.caption ? `<p>${esc(m.caption)}</p>` : ''}`;
      if (m.layout === 'overlay') return `<section class="pws pws-overlay" style="--pws-tc:${esc(m.textColor || '#ffffff')}"><div class="pws-bg">${media(m)}</div><div class="pws-wrap pws-text">${text}</div></section>${b.more.length ? `<section class="pws pws-gallery">${gallery(b.more)}</section>` : ''}`;
      return `<section class="pws pws-split${n++ % 2 ? ' rev' : ''}"><div class="pws-wrap pws-grid"><div class="pws-media">${media(m)}</div><div class="pws-text">${text}</div></div>${gallery(b.more)}</section>`;
    }).join('');
  }

  const io = 'IntersectionObserver' in window ? new IntersectionObserver((es) => es.forEach((e) => {
    const v = e.target;
    if (e.isIntersecting) { if (!v.src && v.dataset.src) v.src = v.dataset.src; v.play().catch(() => {}); } else if (!v.paused) v.pause();
  }), { rootMargin: '300px' }) : null;

  /* Renders blocks into el; does nothing when the markup is unchanged (keeps playing videos). */
  function mount(el, bs) {
    const h = html(bs);
    if (el.dataset.pwsHtml === h) return;
    el.dataset.pwsHtml = h; el.innerHTML = h;
    el.querySelectorAll('video').forEach((v) => (io ? io.observe(v) : (v.src = v.dataset.src)));
  }

  const css = `.pws{background:#0b1114;color:#f5f2eb;border-bottom:1px solid rgba(255,255,255,.12)}.pws-wrap{width:min(1240px,calc(100% - 56px));margin:auto}
.pws h2{font:400 clamp(30px,4.4vw,58px)/1.12 'Playfair Display',Georgia,serif;margin:0 0 18px;white-space:pre-line}.pws p{white-space:pre-line;margin:0;font-size:15px;line-height:1.8}
.pws-overlay{position:relative;min-height:88vh;display:grid;align-items:end;overflow:hidden}.pws-bg{position:absolute;inset:0}.pws-bg img,.pws-bg video{width:100%;height:100%;object-fit:cover;display:block}.pws-overlay:after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(5,10,12,.05) 35%,rgba(5,10,12,.82))}.pws-overlay .pws-text{position:relative;z-index:1;padding:0 0 70px;color:var(--pws-tc,#fff)}.pws-overlay .pws-text p{max-width:640px;opacity:.92}
.pws-split{padding:90px 0}.pws-grid{display:grid;grid-template-columns:1.25fr .75fr;gap:56px;align-items:center}.pws-split.rev .pws-media{order:2}.pws-media img,.pws-media video{width:100%;max-height:78vh;object-fit:cover;display:block;background:#152327}.pws-split .pws-text p{color:#aeb8b9}.pws-split .pws-more{margin-top:12px}
.pws-more{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}.pws-gallery{padding:12px 0 90px}.pws-card{position:relative;margin:0;min-height:220px;background:#152327;overflow:hidden}.pws-card img,.pws-card video{width:100%;height:100%;min-height:220px;object-fit:cover;display:block}.pws-card figcaption{position:absolute;left:0;right:0;bottom:0;padding:30px 12px 9px;background:linear-gradient(transparent,#05090add);font-size:12px;color:#f5f2eb}
.pw-preview-badge{position:fixed;z-index:100;left:50%;bottom:16px;transform:translateX(-50%);background:#d9b56b;color:#111;font:bold 12px Arial,sans-serif;letter-spacing:.08em;padding:9px 16px;border-radius:20px;box-shadow:0 6px 24px #0008}
.pw-unpublished{min-height:70vh;display:grid;place-items:center;text-align:center;padding:120px 24px;background:#0b1114;color:#f5f2eb;font:16px/1.7 Arial,sans-serif}.pw-unpublished a{color:#d9b56b}
@media(max-width:850px){.pws-wrap{width:calc(100% - 34px)}.pws-grid{grid-template-columns:1fr;gap:24px}.pws-split.rev .pws-media{order:0}.pws-split{padding:60px 0}.pws-overlay{min-height:78vh}.pws-overlay .pws-text{padding-bottom:44px}.pws-more{grid-template-columns:1fr 1fr;gap:8px}.pws-gallery{padding-bottom:60px}.pws-card,.pws-card img,.pws-card video{min-height:150px}}`;
  const style = document.createElement('style'); style.textContent = css; document.head.appendChild(style);

  /* ---- preview & publish state ---- */
  const PREVIEW = new URLSearchParams(location.search).get('preview') === '1';
  const PREVIEW_KEY = 'powerway-preview';
  function readPreview(slug) {
    if (!PREVIEW) return null;
    try { const d = JSON.parse(localStorage.getItem(PREVIEW_KEY) || 'null'); return d && (!slug || d.slug === slug) ? d : null; } catch (e) { return null; }
  }
  const LABEL = { vi: ['XEM TRƯỚC · chưa lưu, chưa công bố', 'Nội dung này chưa được công bố.', '← Về trang chủ'], ja: ['プレビュー · 未保存・未公開', 'このコンテンツは公開されていません。', '← トップへ'], en: ['PREVIEW · not saved or published', 'This content is not published.', '← Home'], ko: ['미리보기 · 저장·공개 전', '이 콘텐츠는 공개되지 않았습니다.', '← 홈'], zh: ['预览 · 未保存、未发布', '此内容尚未发布。', '← 首页'] };
  const label = (i) => (LABEL[localStorage.getItem('powerway-lang')] || LABEL.vi)[i];
  function badge() { if (!PREVIEW || document.querySelector('.pw-preview-badge')) return; const b = document.createElement('div'); b.className = 'pw-preview-badge'; b.textContent = label(0); document.body.appendChild(b); }
  /* Published = project row Published and not switched off; a residence additionally needs its own switch on. */
  const isPublic = (p, h) => (!p || (p.status === 'Published' && p.public !== false)) && (!h || (h.public !== false && !['Draft', 'Hidden', 'Needs review'].includes(h.status)));
  function unpublished(el) { document.title = 'POWERWAY'; el.innerHTML = `<section class="pw-unpublished"><div><p>${esc(label(1))}</p><p><a href="index.html">${esc(label(2))}</a></p></div></section>`; }

  window.PW_STORY = { esc, isVideo, list, projectMedia, isV2, isHero, blocks, mount, PREVIEW, PREVIEW_KEY, readPreview, badge, isPublic, unpublished };
})();

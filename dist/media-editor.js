(function () {
  'use strict';
  const state = { timer: null };
  const homes = () => window.data?.homes || [];
  const mediaFor = (homeIndex) => homes()[homeIndex].media || (homes()[homeIndex].media = []);
  function esc(value) { return String(value || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function syncCard(card, homeIndex, mediaIndex) {
    const media = mediaFor(homeIndex)[mediaIndex]; if (!media) return;
    media.title = card.querySelector('.me-title')?.value || '';
    media.caption = card.querySelector('.me-note')?.value || '';
    media.layout = card.querySelector('.me-layout')?.value || 'split';
    media.overlay = media.layout === 'overlay';
    media.textColor = card.querySelector('.me-color')?.value || '#ffffff';
    media.order = mediaIndex;
  }
  function drawTools(card, media, homeIndex, mediaIndex) {
    if (card.querySelector('.media-editor-tools')) return;
    card.draggable = true; card.dataset.mediaIndex = mediaIndex;
    card.insertAdjacentHTML('beforeend', '<div class="media-editor-tools"><input class="me-title" data-i18n-placeholder="title" placeholder="Tiêu đề" value="' + esc(media.title) + '"><textarea class="me-note" data-i18n-placeholder="caption" placeholder="Ghi chú / giải thích">' + esc(media.caption) + '</textarea><select class="me-layout"><option value="split" data-i18n="split">Ảnh/video + chữ bên cạnh</option><option value="overlay" data-i18n="overlay">Ảnh/video làm nền + chữ phủ</option></select><label><span data-i18n="textColor">Màu chữ</span> <input class="me-color" type="color" value="' + (media.textColor || '#ffffff') + '"></label><button type="button" class="me-delete" data-i18n="deleteMedia">Xóa media</button></div>');
    card.querySelector('.me-layout').value = media.layout || (media.overlay ? 'overlay' : 'split');
    card.addEventListener('dragstart', (event) => event.dataTransfer.setData('text/plain', mediaIndex));
    card.addEventListener('dragover', (event) => event.preventDefault());
    card.addEventListener('drop', (event) => { event.preventDefault(); const from = Number(event.dataTransfer.getData('text/plain')); const list = mediaFor(homeIndex); if (!Number.isInteger(from) || from === mediaIndex) return; const moved = list.splice(from, 1)[0]; list.splice(mediaIndex, 0, moved); window.draw?.(); setTimeout(enhance, 0); });
    card.querySelector('.me-delete').addEventListener('click', async () => { const item = mediaFor(homeIndex)[mediaIndex]; if (item?.path && window.client) await window.client.storage.from(window.cfg?.bucket || 'project-media').remove([item.path]); mediaFor(homeIndex).splice(mediaIndex, 1); window.draw?.(); setTimeout(enhance, 0); });
    card.querySelectorAll('input,textarea,select').forEach((input) => input.addEventListener('input', () => syncCard(card, homeIndex, Number(card.dataset.mediaIndex))));
  }
  const translations = {
    vi:{title:'Tiêu đề',caption:'Ghi chú / giải thích',split:'Ảnh/video một bên · chữ bên cạnh',overlay:'Ảnh/video làm nền · chữ phủ lên',textColor:'Màu chữ',deleteMedia:'Xóa media'},
    ja:{title:'タイトル',caption:'説明・メモ',split:'画像/動画の横にテキスト',overlay:'画像/動画を背景にテキストを重ねる',textColor:'文字色',deleteMedia:'メディアを削除'},
    en:{title:'Title',caption:'Caption / notes',split:'Media beside text',overlay:'Text over media background',textColor:'Text color',deleteMedia:'Delete media'},
    ko:{title:'제목',caption:'설명 / 메모',split:'미디어 옆에 텍스트',overlay:'미디어 배경 위에 텍스트',textColor:'글자 색상',deleteMedia:'미디어 삭제'},
    zh:{title:'标题',caption:'说明 / 备注',split:'图片/视频与文字并排',overlay:'图片/视频作背景并叠加文字',textColor:'文字颜色',deleteMedia:'删除媒体'}
  };
  function localize() {
    const table=translations[localStorage.getItem('powerway-lang')||'vi']||translations.vi;
    document.querySelectorAll('.media-editor-tools [data-i18n]').forEach(el=>el.textContent=table[el.dataset.i18n]||el.textContent);
    document.querySelectorAll('.media-editor-tools [data-i18n-placeholder]').forEach(el=>el.placeholder=table[el.dataset.i18nPlaceholder]||el.placeholder);
  }
  function enhance() { document.querySelectorAll('.home').forEach((home, homeIndex) => { const grid = home.querySelector('.media'); if (!grid) return; [...grid.querySelectorAll('img,video')].forEach((mediaNode, mediaIndex) => { const card = mediaNode.closest('figure') || mediaNode.parentElement; if (!card || !mediaFor(homeIndex)[mediaIndex]) return; drawTools(card, mediaFor(homeIndex)[mediaIndex], homeIndex, mediaIndex); }); }); }
  function syncAll() { document.querySelectorAll('.home').forEach((home, homeIndex) => { [...home.querySelectorAll('.media figure')].forEach((card, mediaIndex) => syncCard(card, homeIndex, mediaIndex)); }); }
  const style = document.createElement('style'); style.textContent = '.media-editor-tools{display:grid;gap:5px;padding:8px;background:#fff;border-top:1px solid #d9d3c8;font-size:11px}.media-editor-tools input,.media-editor-tools textarea,.media-editor-tools select{width:100%;padding:6px;font:inherit}.media-editor-tools textarea{min-height:42px}.me-delete{background:#9b2c2c;color:white;border:0;padding:6px;cursor:pointer}.home .media figure{cursor:grab}.home .media figure:active{cursor:grabbing}'; document.head.appendChild(style);
  document.getElementById('save')?.addEventListener('click', syncAll, true);
  window.addEventListener('powerway:media-rendered', () => { enhance(); localize(); });
  window.addEventListener('powerway:language-changed', localize);
  let attempts = 0; state.timer = setInterval(() => { enhance(); localize(); if (++attempts > 40) clearInterval(state.timer); }, 500);
})();

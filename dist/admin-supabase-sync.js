(function () {
  'use strict';
  const list = document.querySelector('.project-list');
  const selectedHomes = document.getElementById('selectedHomes');
  const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

  /* Messages follow the admin language and are re-rendered when it changes. */
  const M = {
    vi: { homes: '{0} căn hộ', noHomes: 'Dự án này chưa có căn hộ.', loadingHomes: 'Đang tải căn hộ từ Supabase…', loading: 'Đang tải danh sách dự án từ Supabase…', configHttp: 'Không tải được cấu hình Supabase (HTTP {0}).', missingKey: 'Thiếu Supabase URL hoặc publishable key trong cấu hình môi trường.', noLibrary: 'Thư viện Supabase chưa tải được. Tải lại trang và thử lại.', readDenied: 'Supabase không cho đọc danh sách dự án: {0}', empty: 'Chưa có dự án nào được lưu trong Supabase.', emptyHomes: 'Chưa có căn hộ.', emptyStatus: 'Đã kết nối Supabase. Danh sách dự án hiện đang trống.', synced: 'Đã đồng bộ {0} dự án từ Supabase.', loadFailed: 'Không tải được danh sách căn hộ từ Supabase.', syncFailed: 'Không thể đồng bộ với Supabase.', edit: 'Sửa căn hộ', residence: 'Căn hộ' },
    ja: { homes: '{0}戸', noHomes: 'このプロジェクトにはまだ住戸がありません。', loadingHomes: 'Supabaseから住戸を読み込み中…', loading: 'Supabaseからプロジェクト一覧を読み込み中…', configHttp: 'Supabaseの設定を読み込めません (HTTP {0})。', missingKey: '環境設定にSupabase URLまたはpublishable keyがありません。', noLibrary: 'Supabaseライブラリを読み込めません。ページを再読み込みしてください。', readDenied: 'Supabaseでプロジェクト一覧を読み取れません: {0}', empty: 'Supabaseに保存されたプロジェクトはありません。', emptyHomes: '住戸はありません。', emptyStatus: 'Supabaseに接続しました。プロジェクト一覧は空です。', synced: 'Supabaseから{0}件のプロジェクトを同期しました。', loadFailed: 'Supabaseから住戸一覧を読み込めませんでした。', syncFailed: 'Supabaseと同期できません。', edit: '住戸を編集', residence: '住戸' },
    en: { homes: '{0} homes', noHomes: 'This project has no residences yet.', loadingHomes: 'Loading residences from Supabase…', loading: 'Loading projects from Supabase…', configHttp: 'Could not load the Supabase configuration (HTTP {0}).', missingKey: 'Supabase URL or publishable key is missing from the environment.', noLibrary: 'The Supabase library did not load. Reload the page and try again.', readDenied: 'Supabase refused to read projects: {0}', empty: 'No projects are saved in Supabase yet.', emptyHomes: 'No residences yet.', emptyStatus: 'Connected to Supabase. The project list is empty.', synced: 'Synced {0} projects from Supabase.', loadFailed: 'Could not load residences from Supabase.', syncFailed: 'Could not sync with Supabase.', edit: 'Edit residence', residence: 'Residence' },
    ko: { homes: '{0}개 매물', noHomes: '이 프로젝트에는 아직 매물이 없습니다.', loadingHomes: 'Supabase에서 매물을 불러오는 중…', loading: 'Supabase에서 프로젝트 목록을 불러오는 중…', configHttp: 'Supabase 설정을 불러올 수 없습니다 (HTTP {0}).', missingKey: '환경 설정에 Supabase URL 또는 publishable key가 없습니다.', noLibrary: 'Supabase 라이브러리를 불러오지 못했습니다. 새로고침 후 다시 시도하세요.', readDenied: 'Supabase에서 프로젝트 목록을 읽을 수 없습니다: {0}', empty: 'Supabase에 저장된 프로젝트가 없습니다.', emptyHomes: '매물이 없습니다.', emptyStatus: 'Supabase에 연결되었습니다. 프로젝트 목록이 비어 있습니다.', synced: 'Supabase에서 프로젝트 {0}개를 동기화했습니다.', loadFailed: 'Supabase에서 매물 목록을 불러오지 못했습니다.', syncFailed: 'Supabase와 동기화할 수 없습니다.', edit: '매물 수정', residence: '매물' },
    zh: { homes: '{0}套房源', noHomes: '该项目暂无房源。', loadingHomes: '正在从 Supabase 加载房源…', loading: '正在从 Supabase 加载项目列表…', configHttp: '无法加载 Supabase 配置 (HTTP {0})。', missingKey: '环境配置中缺少 Supabase URL 或 publishable key。', noLibrary: 'Supabase 库未能加载，请刷新页面重试。', readDenied: 'Supabase 拒绝读取项目列表：{0}', empty: 'Supabase 中尚未保存任何项目。', emptyHomes: '暂无房源。', emptyStatus: '已连接 Supabase，项目列表为空。', synced: '已从 Supabase 同步 {0} 个项目。', loadFailed: '无法从 Supabase 加载房源列表。', syncFailed: '无法与 Supabase 同步。', edit: '编辑房源', residence: '房源' }
  };
  const lang = () => { let l; try { l = localStorage.getItem('powerway-lang') || localStorage.getItem('powerway-admin-lang'); } catch (e) {} return M[l] ? l : 'vi'; };
  const msg = (key, ...args) => args.reduce((text, value, i) => text.replace('{' + i + '}', value), M[lang()][key] ?? String(key));
  const failure = (key, ...args) => Object.assign(new Error(msg(key, ...args)), { key, args });
  /* Remember what is on screen so a language switch can redraw it. */
  const state = { projects: null, selected: null, status: null, homesKey: null };

  function status(key, args = [], error = false) {
    state.status = { key, args, error };
    let el = document.getElementById('supabaseSyncStatus');
    if (!el) { el = document.createElement('p'); el.id = 'supabaseSyncStatus'; el.setAttribute('role', 'status'); el.style.cssText = 'margin:10px 0;color:#52636a;font-size:13px'; (list?.parentElement || document.querySelector('main'))?.appendChild(el); }
    el.textContent = M.vi[key] ? msg(key, ...args) : String(key);
    el.style.color = error ? '#a22' : '';
  }
  function homesNote(key) {
    state.homesKey = key;
    return '<p class="muted" style="padding:14px">' + escapeHtml(msg(key)) + '</p>';
  }
  const projectMeta = (data, withScale) => [data.location, withScale ? data.scale : '', msg('homes', (data.homes || []).length)].filter(Boolean).join(' · ');

  function renderHomes(slug, data) {
    const homes = data.homes || [];
    if (!homes.length) { selectedHomes.innerHTML = homesNote('noHomes'); return; }
    state.homesKey = null;
    selectedHomes.innerHTML = homes.map((home) => {
      const unit = home.code || '';
      const meta = [unit, home.layout, home.size || home.area, home.price].filter(Boolean).join(' · ');
      return '<details class="home-card"><summary class="home-summary"><h4>' + escapeHtml(home.title || msg('residence')) + ' <span class="badge">' + escapeHtml(home.status || data.status || 'Published') + '</span></h4><span>＋</span></summary><div class="home-detail"><small>' + escapeHtml(meta) + '</small><a class="btn" href="admin-project-editor.html?project=' + encodeURIComponent(slug) + '&unit=' + encodeURIComponent(unit) + '">' + escapeHtml(msg('edit')) + '</a></div></details>';
    }).join('');
  }
  function renderSelected(slug, data) {
    state.selected = slug;
    document.getElementById('selectedProjectName').textContent = data.name || slug;
    document.getElementById('selectedProjectMeta').textContent = projectMeta(data, true);
    document.getElementById('projectEditLink').href = 'admin-project-editor.html?project=' + encodeURIComponent(slug) + '&mode=project';
    document.getElementById('projectAddLink').href = 'admin-project-editor.html?project=' + encodeURIComponent(slug) + '&new=home';
    renderHomes(slug, data);
    document.querySelectorAll('.project-item').forEach((el) => el.classList.toggle('active', el.dataset.project === slug));
  }
  function relabel() {
    if (state.status) status(state.status.key, state.status.args, state.status.error);
    if (state.projects) {
      list.querySelectorAll('.project-item').forEach((el) => { const d = state.projects[el.dataset.project]; const meta = el.querySelector('small'); if (d && meta) meta.textContent = projectMeta(d, false); });
      const empty = document.getElementById('supabaseEmptyProjects'); if (empty) empty.textContent = msg('empty');
      if (state.selected && state.projects[state.selected]) renderSelected(state.selected, state.projects[state.selected]);
    }
    if (state.homesKey) selectedHomes.innerHTML = homesNote(state.homesKey);
  }
  window.addEventListener('powerway:language-changed', relabel);

  async function sync() {
    if (!list || !selectedHomes) return;
    const activeSlug = list.querySelector('.project-item.active')?.dataset.project;
    list.querySelectorAll('.project-item').forEach((el) => el.remove());
    selectedHomes.innerHTML = homesNote('loadingHomes');
    status('loading');
    try {
      const configResponse = await fetch('/api/supabase-config', { cache: 'no-store' });
      if (!configResponse.ok) throw failure('configHttp', configResponse.status);
      const cfg = await configResponse.json();
      if (!cfg.url || !cfg.publishableKey) throw failure('missingKey');
      if (!window.supabase?.createClient) throw failure('noLibrary');
      const client = window.supabase.createClient(cfg.url, cfg.publishableKey);
      const result = await client.from('cms_projects').select('slug,data,updated_at').order('updated_at', { ascending: false });
      if (result.error) throw failure('readDenied', result.error.message);
      const projects = state.projects = Object.fromEntries((result.data || []).filter((row) => row.slug && row.data).map((row) => [row.slug, row.data]));
      const create = list.querySelector('a[href*="admin-project-editor"]');
      list.querySelectorAll('.project-item').forEach((el) => el.remove());
      if (!Object.keys(projects).length) {
        const empty = document.createElement('p'); empty.className = 'muted'; empty.id = 'supabaseEmptyProjects'; empty.textContent = msg('empty'); list.insertBefore(empty, create);
        selectedHomes.innerHTML = homesNote('emptyHomes');
        status('emptyStatus'); return;
      }
      document.getElementById('supabaseEmptyProjects')?.remove();
      Object.entries(projects).forEach(([slug, data]) => {
        const button = document.createElement('button'); button.type = 'button'; button.className = 'project-item'; button.dataset.project = slug;
        const name = document.createElement('b'); name.textContent = data.name || slug;
        const meta = document.createElement('small'); meta.textContent = projectMeta(data, false);
        button.append(name, meta); button.addEventListener('click', () => renderSelected(slug, data)); list.insertBefore(button, create);
      });
      const requested = new URLSearchParams(location.search).get('project');
      const selected = [requested, activeSlug, ...Object.keys(projects)].find((slug) => slug && projects[slug]);
      renderSelected(selected, projects[selected]);
      status('synced', [Object.keys(projects).length]);
    } catch (error) {
      list.querySelectorAll('.project-item').forEach((el) => el.remove());
      /* Do not leave the static sample project on screen when real data could not load. */
      document.getElementById('selectedProjectName').textContent = '—';
      document.getElementById('selectedProjectMeta').textContent = '';
      selectedHomes.innerHTML = homesNote('loadFailed');
      console.error('Supabase dashboard sync failed:', error);
      if (error.key) status(error.key, error.args || [], true); else status(error.message || 'syncFailed', [], true);
    }
  }
  sync();
})();

(async function () {
  try {
    const cfg = await fetch('/api/supabase-config').then((r) => r.ok ? r.json() : {});
    if (!cfg.url || !cfg.publishableKey || !window.supabase) return;
    const client = window.supabase.createClient(cfg.url, cfg.publishableKey);
    const result = await client.from('cms_projects').select('slug,data').order('updated_at', { ascending: false });
    if (result.error || !result.data?.length) return;
    const projects = Object.fromEntries(result.data.map((row) => [row.slug, row.data]));
    const list = document.querySelector('.project-list'); if (!list) return;
    const create = list.querySelector('a[href*="admin-project-editor"]');
    list.querySelectorAll('.project-item').forEach((el) => el.remove());
    Object.entries(projects).forEach(([slug, data]) => {
      const button = document.createElement('button'); button.type = 'button'; button.className = 'project-item'; button.dataset.project = slug;
      button.innerHTML = '<b>' + (data.name || slug) + '</b><small>' + (data.location || '') + ' · ' + (data.homes?.length || 0) + ' homes</small>';
      button.onclick = () => window.selectProject(slug); list.insertBefore(button, create);
    });
    const original = window.selectProject;
    window.selectProject = function (slug) {
      const data = projects[slug]; if (!data) return original?.(slug);
      document.getElementById('selectedProjectName').textContent = data.name || slug;
      document.getElementById('selectedProjectMeta').textContent = [data.location, data.scale].filter(Boolean).join(' · ');
      const edit = document.getElementById('projectEditLink'); if (edit) edit.href = 'admin-project-editor.html?project=' + encodeURIComponent(slug) + '&mode=project';
      const add = document.getElementById('projectAddLink'); if (add) add.href = 'admin-project-editor.html?project=' + encodeURIComponent(slug) + '&new=home';
      document.getElementById('selectedHomes').innerHTML = (data.homes || []).map((h) => '<details class="home-card"><summary class="home-summary"><h4>' + (h.title || h.code) + ' <span class="badge">' + (data.status || 'Published') + '</span></h4><span>＋</span></summary><div class="home-detail"><small>' + (h.code || '') + ' · ' + (h.layout || '') + ' · ' + (h.size || h.area || '') + '</small><a class="btn" href="admin-project-editor.html?project=' + encodeURIComponent(slug) + '&unit=' + encodeURIComponent(h.code || '') + '">Sửa căn hộ</a></div></details>').join('');
      document.querySelectorAll('.project-item').forEach((el) => el.classList.toggle('active', el.dataset.project === slug));
    };
    const requested = new URLSearchParams(location.search).get('project');
    const selected = requested && projects[requested] ? requested : (document.querySelector('.project-item.active')?.dataset.project && projects[document.querySelector('.project-item.active').dataset.project] ? document.querySelector('.project-item.active').dataset.project : Object.keys(projects)[0]);
    window.selectProject(selected);
  } catch (error) { console.warn('Supabase dashboard sync failed', error); }
})();

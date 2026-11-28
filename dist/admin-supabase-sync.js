(function () {
  'use strict';
  const list = document.querySelector('.project-list');
  const selectedHomes = document.getElementById('selectedHomes');
  const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function status(message, error = false) {
    let el = document.getElementById('supabaseSyncStatus');
    if (!el) { el=document.createElement('p'); el.id='supabaseSyncStatus'; el.setAttribute('role','status'); el.style.cssText='margin:10px 0;color:#52636a;font-size:13px'; (list?.parentElement||document.querySelector('main'))?.appendChild(el); }
    el.textContent=message; el.style.color=error?'#a22':'';
  }
  function renderHomes(slug, data) {
    const homes=data.homes||[];
    selectedHomes.innerHTML=homes.length?homes.map((home)=>{
      const unit=home.code||'';
      const meta=[unit,home.layout,home.size||home.area,home.price].filter(Boolean).join(' · ');
      return '<details class="home-card"><summary class="home-summary"><h4>'+escapeHtml(home.title||unit||'Residence')+' <span class="badge">'+escapeHtml(home.status||data.status||'Published')+'</span></h4><span>＋</span></summary><div class="home-detail"><small>'+escapeHtml(meta)+'</small><a class="btn" href="admin-project-editor.html?project='+encodeURIComponent(slug)+'&unit='+encodeURIComponent(unit)+'">Sửa căn hộ</a></div></details>';
    }).join(''):'<p class="muted" style="padding:14px">Dự án này chưa có căn hộ.</p>';
  }
  function renderSelected(slug, data) {
    document.getElementById('selectedProjectName').textContent=data.name||slug;
    document.getElementById('selectedProjectMeta').textContent=[data.location,data.scale,((data.homes||[]).length)+' homes'].filter(Boolean).join(' · ');
    document.getElementById('projectEditLink').href='admin-project-editor.html?project='+encodeURIComponent(slug)+'&mode=project';
    document.getElementById('projectAddLink').href='admin-project-editor.html?project='+encodeURIComponent(slug)+'&new=home';
    renderHomes(slug,data);
    document.querySelectorAll('.project-item').forEach((el)=>el.classList.toggle('active',el.dataset.project===slug));
  }
  async function sync() {
    if (!list || !selectedHomes) return;
    const activeSlug=list.querySelector('.project-item.active')?.dataset.project;
    list.querySelectorAll('.project-item').forEach((el)=>el.remove());
    selectedHomes.innerHTML='<p class="muted" style="padding:14px">Đang tải căn hộ từ Supabase…</p>';
    status('Đang tải danh sách dự án từ Supabase…');
    try {
      const configResponse=await fetch('/api/supabase-config',{cache:'no-store'});
      if(!configResponse.ok)throw new Error('Không tải được cấu hình Supabase (HTTP '+configResponse.status+').');
      const cfg=await configResponse.json();
      if(!cfg.url||!cfg.publishableKey)throw new Error('Thiếu Supabase URL hoặc publishable key trong cấu hình môi trường.');
      if(!window.supabase?.createClient)throw new Error('Thư viện Supabase chưa tải được. Tải lại trang và thử lại.');
      const client=window.supabase.createClient(cfg.url,cfg.publishableKey);
      const result=await client.from('cms_projects').select('slug,data,updated_at').order('updated_at',{ascending:false});
      if(result.error)throw new Error('Supabase không cho đọc danh sách dự án: '+result.error.message);
      const projects=Object.fromEntries((result.data||[]).filter(row=>row.slug&&row.data).map(row=>[row.slug,row.data]));
      const create=list.querySelector('a[href*="admin-project-editor"]');
      list.querySelectorAll('.project-item').forEach((el)=>el.remove());
      if(!Object.keys(projects).length){
        const empty=document.createElement('p');empty.className='muted';empty.id='supabaseEmptyProjects';empty.textContent='Chưa có dự án nào được lưu trong Supabase.';list.insertBefore(empty,create);
        selectedHomes.innerHTML='<p class="muted" style="padding:14px">Chưa có căn hộ.</p>';
        status('Đã kết nối Supabase. Danh sách dự án hiện đang trống.');return;
      }
      document.getElementById('supabaseEmptyProjects')?.remove();
      Object.entries(projects).forEach(([slug,data])=>{
        const button=document.createElement('button');button.type='button';button.className='project-item';button.dataset.project=slug;
        const name=document.createElement('b');name.textContent=data.name||slug;
        const meta=document.createElement('small');meta.textContent=[data.location,((data.homes||[]).length)+' homes'].filter(Boolean).join(' · ');
        button.append(name,meta);button.addEventListener('click',()=>renderSelected(slug,data));list.insertBefore(button,create);
      });
      const requested=new URLSearchParams(location.search).get('project');
      const selected=[requested,activeSlug,...Object.keys(projects)].find((slug)=>slug&&projects[slug]);
      renderSelected(selected,projects[selected]);
      status('Đã đồng bộ '+Object.keys(projects).length+' dự án từ Supabase.');
    } catch(error) {
      list.querySelectorAll('.project-item').forEach((el)=>el.remove());
      selectedHomes.innerHTML='<p class="muted" style="padding:14px">Không tải được danh sách căn hộ từ Supabase.</p>';
      console.error('Supabase dashboard sync failed:',error);
      status(error.message||'Không thể đồng bộ với Supabase.',true);
    }
  }
  sync();
})();

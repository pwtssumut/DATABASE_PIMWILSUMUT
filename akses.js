'use strict';
(() => {
  const cfg=window.SIMTS_CONFIG||{};
  const $=s=>document.querySelector(s);
  const state={sb:null,organizations:[],profile:null,realtime:null};
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const roleLabels={super_admin:'Super Admin PW',pimda_admin:'Pengelola Pimda',cabang_admin:'Pengelola Cabang',unit_admin:'Pengelola Unit'};
  const orgLabels={pw:'Pimwil',pimda:'Pimda',cabang:'Cabang',unit:'Unit'};
  function notify(msg,type='info'){const n=$('#notice');n.textContent=msg;n.className='notice '+type;n.hidden=false;}
  function clearNotice(){const n=$('#notice');n.hidden=true;n.textContent='';}
  function normalizePhone(v){let p=String(v||'').replace(/[\s().-]/g,'');if(p.startsWith('08'))p='+62'+p.slice(1);else if(p.startsWith('8'))p='+62'+p;else if(p.startsWith('62'))p='+'+p;if(!/^\+[1-9]\d{7,14}$/.test(p))throw new Error('Nomor HP tidak valid. Gunakan nomor Indonesia, misalnya 08xxxxxxxxxx.');return p;}
  function loginEmail(phone){return phone.replace('+','')+'@login.simts-pw8-sumut.id';}
  function setTab(tab){const login=tab==='login';$('#tabLogin').classList.toggle('active',login);$('#tabRegister').classList.toggle('active',!login);$('#loginForm').hidden=!login;$('#registerForm').hidden=login;clearNotice();}
  function org(id){return state.organizations.find(x=>x.id===id);}
  function fillSelect(el,rows,placeholder){el.innerHTML='<option value="">'+esc(placeholder)+'</option>'+rows.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name+(x.code?' · No. '+x.code:''))+'</option>').join('');}
  async function loadOrganizations(){
    const {data,error}=await state.sb.from('organizations').select('id,name,code,org_type,parent_id,is_active').order('name');
    if(error)throw error;state.organizations=data||[];
    const pimdas=state.organizations.filter(x=>x.org_type==='pimda'&&x.is_active);
    fillSelect($('#pimdaSelect'),pimdas,'Pilih Pimda/kabupaten/kota...');
    fillSelect($('#cabangParent'),pimdas,'Pilih Pimda induk...');
    fillSelect($('#unitPimda'),pimdas,'Pilih Pimda induk...');
    updateUnitCabang();fillSelect($('#parentSelect'),pimdas,'Pilih Pimda induk...');updateParentOptions();updateOrgPreview();renderOrgList();
  }
  function updateParentOptions(){const type=$('#orgType').value;const rows=state.organizations.filter(x=>x.org_type===(type==='unit'?'cabang':'pimda')&&x.is_active);fillSelect($('#parentSelect'),rows,type==='unit'?'Pilih Cabang induk...':'Pilih Pimda induk...');}
  function updateUnitCabang(){
    const parent=$('#unitPimda').value;
    const rows=state.organizations.filter(x=>x.org_type==='cabang'&&x.is_active&&x.parent_id===parent);
    fillSelect($('#unitParent'),rows,parent?'Pilih Cabang induk...':'Pilih Pimda terlebih dahulu...');
  }
  function updateOrgFields(){
    const role=$('#roleSelect').value;
    $('#pimdaFields').hidden=role!=='pimda_admin';
    $('#cabangFields').hidden=role!=='cabang_admin';
    $('#unitFields').hidden=role!=='unit_admin';
    $('#orgLocationLabel').hidden=role==='unit_admin';
    $('#orgNumberLabel').innerHTML=(role==='pimda_admin'?'Nomor Pimda':role==='cabang_admin'?'Nomor Cabang':'Nomor Unit')+'<input name="organization_code" id="orgNumber" type="text" maxlength="20" placeholder="Masukkan nomor sesuai ketetapan" required>';
    if(role==='unit_admin')$('#orgLocationLabel').hidden=true;
    else $('#orgLocationLabel').hidden=false;
    $('#orgLocation').required=role!=='unit_admin';
    updateOrgPreview();
  }
  function updateOrgPreview(){
    const role=$('#roleSelect').value,num=($('#orgNumber')?.value||'').trim(),loc=($('#orgLocation')?.value||'').trim();
    let name='Lengkapi nomor dan wilayah untuk melihat nama resmi.';
    if(role==='pimda_admin'&&num&&loc)name='PIMPINAN DAERAH '+num+' (NO PIMDA) KABUPATEN/KOTA '+loc.toUpperCase();
    if(role==='cabang_admin'&&num&&loc)name='PIMPINAN CABANG '+num+' (NO CABANG) KABUPATEN/KOTA '+loc.toUpperCase();
    if(role==='unit_admin'&&num){
      const c=org($('#unitParent').value),p=c?org(c.parent_id):null;
      if(c&&p)name='UNIT LATIHAN '+num+' (NO UNIT) CABANG '+(c.code||c.name)+' PIMDA '+(p.code||p.name);
    }
    $('#orgNamePreview').textContent=name;
  }
  function getRegistrationOrg(f){
    const role=f.get('requested_role'),number=String(f.get('organization_code')||'').trim();
    if(!number)throw new Error('Nomor Pimda/Cabang/Unit wajib diisi.');
    let parent=null,organization=null,name='';
    if(role==='pimda_admin'){
      organization=$('#pimdaSelect').value;
      const loc=String($('#orgLocation').value||'').trim();
      if(!organization||!loc)throw new Error('Pilih Pimda dan isi kabupaten/kota.');
      name='PIMPINAN DAERAH '+number+' (NO PIMDA) KABUPATEN/KOTA '+loc.toUpperCase();
    }else if(role==='cabang_admin'){
      parent=$('#cabangParent').value;
      const loc=String($('#orgLocation').value||'').trim();
      if(!parent||!loc)throw new Error('Pilih Pimda induk dan isi kabupaten/kota Cabang.');
      name='PIMPINAN CABANG '+number+' (NO CABANG) KABUPATEN/KOTA '+loc.toUpperCase();
    }else{
      parent=$('#unitParent').value;
      const cabang=org(parent),pimda=cabang?org(cabang.parent_id):null;
      if(!parent||!cabang||!pimda)throw new Error('Pilih Pimda dan Cabang induk Unit yang benar.');
      name='UNIT LATIHAN '+number+' (NO UNIT) CABANG '+(cabang.code||cabang.name)+' PIMDA '+(pimda.code||pimda.name);
    }
    return {organization_id:organization,parent_organization_id:parent,organization_code:number,organization_name:name};
  }
  async function refreshSession(){
    const {data:{session},error}=await state.sb.auth.getSession();if(error)throw error;
    if(!session){state.profile=null;showSignedOut();return;}
    const {data:p,error:e}=await state.sb.from('profiles').select('id,full_name,phone,role,status,organization_id').eq('id',session.user.id).maybeSingle();if(e)throw e;
    if(!p||p.status!=='approved'){await state.sb.auth.signOut();state.profile=null;showSignedOut();notify(p?.status==='rejected'?'Pendaftaran ditolak. Hubungi Super Admin PW.':'Akun masih menunggu persetujuan Super Admin PW.','warn');return;}
    state.profile=p;showDashboard();
  }
  function showSignedOut(){$('#dashboard').hidden=true;$('.auth-card').hidden=false;}
  function showDashboard(){
    $('.auth-card').hidden=true;$('#dashboard').hidden=false;
    const p=state.profile,o=org(p.organization_id);
    $('#welcome').textContent='Selamat datang, '+(p.full_name||'Pengelola');
    $('#roleInfo').textContent=(roleLabels[p.role]||p.role)+' · '+(o?.name||'PW VIII');
    const admin=p.role==='super_admin';$('#adminPanel').hidden=!admin;$('#operatorPanel').hidden=admin;
    if(admin){loadRequests();renderOrgList();loadOverview();subscribeAdminNotifications();}
  }
  async function login(e){
    e.preventDefault();clearNotice();const f=new FormData(e.currentTarget);let phone;
    try{phone=normalizePhone(f.get('phone'));}catch(err){notify(err.message,'error');return;}
    const b=e.currentTarget.querySelector('button[type=submit]');b.disabled=true;b.textContent='Memeriksa...';
    try{const {error}=await state.sb.auth.signInWithPassword({email:loginEmail(phone),password:f.get('password')});if(error)throw error;await refreshSession();if(state.profile)notify('Berhasil masuk.','success');}
    catch(err){notify(err.message||'Login gagal.','error');}finally{b.disabled=false;b.textContent='Masuk';}
  }
  async function register(e){
    e.preventDefault();clearNotice();const f=new FormData(e.currentTarget);
    if(f.get('password')!==f.get('password_confirm')){notify('Konfirmasi kata sandi tidak sama.','error');return;}
    let phone,orgData;try{phone=normalizePhone(f.get('phone'));orgData=getRegistrationOrg(f);}catch(err){notify(err.message,'error');return;}
    const b=e.currentTarget.querySelector('button[type=submit]');b.disabled=true;b.textContent='Mengirim...';
    try{
      const {data,error}=await state.sb.auth.signUp({email:loginEmail(phone),password:f.get('password'),options:{data:{full_name:String(f.get('full_name')).trim(),phone,requested_role:f.get('requested_role'),...orgData}}});
      if(error)throw error;if(data.session)await state.sb.auth.signOut();
      e.currentTarget.reset();updateUnitCabang();updateOrgPreview();setTab('login');
      notify('Pendaftaran berhasil dikirim. Nama dan nomor organisasi menunggu pemeriksaan serta persetujuan Super Admin PW VIII.','success');
    }catch(err){notify(err.message||'Pendaftaran gagal.','error');}
    finally{b.disabled=false;b.textContent='Kirim pendaftaran';}
  }
  function subscribeAdminNotifications(){
    if(state.realtime)state.sb.removeChannel(state.realtime);
    state.realtime=state.sb.channel('pw-account-requests')
      .on('postgres_changes',{event:'INSERT',schema:'public',table:'account_requests'},()=>{loadRequests();notify('Ada pendaftaran akun baru yang perlu diperiksa.','warn');})
      .subscribe();
  }
  async function loadRequests(){
    $('#requestsList').innerHTML='<p class="muted">Memuat permohonan...</p>';
    const {data,error}=await state.sb.from('account_requests').select('id,full_name,phone,requested_role,organization_id,requested_org_name,requested_org_code,parent_org_id,status,created_at').eq('status','pending').order('created_at');
    if(error){$('#requestsList').innerHTML='<p class="error-text">'+esc(error.message)+'</p>';return;}
    if(!data?.length){$('#requestsList').innerHTML='<div class="empty">Tidak ada pendaftaran yang menunggu persetujuan.</div>';return;}
    $('#requestsList').innerHTML=data.map(r=>{
      const parent=org(r.parent_org_id);
      return '<article class="request-card" data-request="'+esc(r.id)+'"><div class="request-info"><b>'+esc(r.full_name)+'</b><span>'+esc(roleLabels[r.requested_role]||r.requested_role)+'</span><strong>'+esc(r.requested_org_name||'Nama organisasi belum diisi')+'</strong><small>Nomor: '+esc(r.requested_org_code||'-')+(parent?' · Induk: '+esc(parent.name):'')+'</small><small>'+esc(r.phone)+' · '+new Date(r.created_at).toLocaleString('id-ID')+'</small></div><div class="request-actions"><button class="approve" data-review="approve" type="button">Setujui</button><button class="reject" data-review="reject" type="button">Tolak</button></div></article>';
    }).join('');
  }
  async function reviewRequest(id,approve){
    const note=approve?null:(prompt('Alasan penolakan (opsional):')||'Pendaftaran belum dapat disetujui.');
    const {error}=await state.sb.rpc('review_account_request',{p_request_id:id,p_approve:approve,p_note:note});if(error)throw error;
    notify(approve?'Akun dan nama organisasi berhasil disetujui.':'Pendaftaran ditolak.','success');await loadOrganizations();await loadRequests();
  }
  function renderOrgList(){
    const rows=state.organizations.filter(x=>x.org_type==='cabang'||x.org_type==='unit');
    $('#orgList').innerHTML=rows.length?rows.map(x=>'<div class="org-row"><b>'+esc(x.name)+'</b><small>'+esc(orgLabels[x.org_type])+' · '+esc(org(x.parent_id)?.name||'Induk belum ada')+' · '+(x.is_active?'Aktif':'Menunggu persetujuan')+'</small></div>').join(''):'<p class="muted">Belum ada Cabang atau Unit yang didaftarkan.</p>';
  }
  async function addOrganization(e){
    e.preventDefault();const f=new FormData(e.currentTarget);
    const {error}=await state.sb.from('organizations').insert({org_type:f.get('org_type'),parent_id:f.get('parent_id'),name:String(f.get('name')).trim(),code:String(f.get('code')||'').trim()||null});
    if(error){notify(error.message,'error');return;}e.currentTarget.reset();await loadOrganizations();notify('Wilayah berhasil ditambahkan.','success');
  }
  function switchAdminSection(key){
    document.querySelectorAll('.admin-nav').forEach(b=>b.classList.toggle('active',b.dataset.section===key));
    document.querySelectorAll('.admin-section').forEach(p=>p.classList.toggle('active',p.dataset.panel===key));
    const loaders={overview:loadOverview,requests:loadRequests,organizations:loadOrganizations,members:loadMembers,services:loadServices,activities:loadActivities,announcements:loadAnnouncements,contacts:loadContacts};
    if(loaders[key])loaders[key]();
  }
  async function loadOverview(){
    const names=['organizations','members','profiles','account_requests','service_requests'];
    const results=await Promise.all(names.map(t=>state.sb.from(t).select('id',{count:'exact',head:true})));
    const vals=results.map(r=>r.count||0);
    $('#statsGrid').innerHTML=[['Organisasi',vals[0]],['Anggota',vals[1]],['Akun Pengelola',vals[2]],['Permohonan Akun',vals[3]],['Permohonan Layanan',vals[4]]].map(x=>'<div class="stat-card"><small>'+x[0]+'</small><b>'+x[1]+'</b></div>').join('');
  }
  async function loadMembers(){
    const el=$('#membersList');el.innerHTML='<tr><td colspan="5">Memuat data...</td></tr>';
    const {data,error}=await state.sb.from('members').select('id,full_name,category,belt_level,nbts_number,organization_id').order('full_name').limit(250);
    if(error){el.innerHTML='<tr><td colspan="5">'+esc(error.message)+'</td></tr>';return;}
    el.innerHTML=data?.length?data.map(m=>'<tr><td>'+esc(m.full_name)+'</td><td>'+esc(m.category)+'</td><td>'+esc(m.belt_level)+'</td><td>'+esc(m.nbts_number||'-')+'</td><td>'+esc(org(m.organization_id)?.name||'-')+'</td></tr>').join(''):'<tr><td colspan="5">Belum ada data anggota. Data akan muncul setelah Pimda/Cabang/Unit mulai menginput anggota.</td></tr>';
  }
  const serviceLabels={rekom_kejuaraan:'Rekomendasi Kejuaraan',rekom_ijazah:'Rekomendasi Pengurusan Ijazah',mandat_aparatur:'Mandat Aparatur Pertandingan',rekom_ujian_pendekar:'Rekomendasi Ujian Pendekar'};
  async function loadServices(){
    const el=$('#servicesList');el.textContent='Memuat permohonan...';
    const {data,error}=await state.sb.from('service_requests').select('id,request_number,requester_id,organization_id,service_type,subject,details,status,submitted_at,admin_note').order('submitted_at',{ascending:false}).limit(100);
    if(error){el.textContent=error.message;return;}
    if(!data?.length){el.innerHTML='<div class="empty">Belum ada permohonan layanan.</div>';return;}
    const ids=[...new Set(data.map(x=>x.requester_id))];
    const {data:profiles}=await state.sb.from('profiles').select('id,full_name,phone').in('id',ids);
    const byId=Object.fromEntries((profiles||[]).map(p=>[p.id,p]));
    el.innerHTML=data.map(x=>{const p=byId[x.requester_id]||{};return '<article class="record-card"><div><b>'+esc(x.subject)+'</b><p>'+esc(serviceLabels[x.service_type]||x.service_type)+' · '+esc(org(x.organization_id)?.name||'Organisasi')+'</p><small>Pemohon: '+esc(p.full_name||'Pengelola')+' · '+esc(p.phone||'')+' · '+new Date(x.submitted_at).toLocaleString('id-ID')+'</small><small>Status: <strong>'+esc(x.status)+'</strong></small><p>'+esc(x.details||'')+'</p></div><div class="record-actions"><button class="secondary" data-service-status="in_review" data-id="'+esc(x.id)+'">Proses</button><button class="secondary" data-service-status="approved" data-id="'+esc(x.id)+'">Setujui</button><button class="reject" data-service-status="rejected" data-id="'+esc(x.id)+'">Tolak</button></div></article>';}).join('');
  }
  async function updateServiceStatus(id,status){
    const {error}=await state.sb.from('service_requests').update({status,reviewed_by:state.profile.id,reviewed_at:new Date().toISOString(),admin_note:status==='rejected'?(prompt('Alasan penolakan (opsional):')||'Permohonan belum dapat disetujui.') : null}).eq('id',id);
    if(error)throw error;notify('Status permohonan diperbarui.','success');await loadServices();
  }
  async function loadActivities(){
    const el=$('#activitiesAdminList');el.textContent='Memuat kegiatan...';
    const {data,error}=await state.sb.from('activities').select('id,title,location,starts_at,cover_url,published').order('starts_at',{ascending:false}).limit(100);
    if(error){el.textContent=error.message;return;}
    el.innerHTML=data?.length?data.map(x=>'<article class="record-card">'+(x.cover_url?'<img class="admin-cover" src="'+esc(x.cover_url)+'" alt="">':'')+'<div><b>'+esc(x.title)+'</b><small>'+esc(x.location||'-')+' · '+esc(x.starts_at?new Date(x.starts_at).toLocaleString('id-ID'):'Waktu belum ditentukan')+' · '+(x.published?'Dipublikasikan':'Draft')+'</small></div></article>').join(''):'<div class="empty">Belum ada kegiatan.</div>';
  }
  async function saveActivity(e){
    e.preventDefault();const f=new FormData(e.currentTarget);
    const row={title:String(f.get('title')).trim(),location:String(f.get('location')||'').trim()||null,starts_at:f.get('starts_at')?new Date(f.get('starts_at')).toISOString():null,description:String(f.get('description')||'').trim()||null,cover_url:String(f.get('cover_url')||'').trim()||null,published:f.get('published')==='on',created_by:state.profile.id};
    const {error}=await state.sb.from('activities').insert(row);if(error){notify(error.message,'error');return;}e.currentTarget.reset();notify('Kegiatan berhasil disimpan.','success');await loadActivities();
  }
  async function loadAnnouncements(){
    const el=$('#announcementsAdminList');el.textContent='Memuat berita...';
    const {data,error}=await state.sb.from('announcements').select('id,title,summary,cover_url,published,published_at').order('created_at',{ascending:false}).limit(100);
    if(error){el.textContent=error.message;return;}
    el.innerHTML=data?.length?data.map(x=>'<article class="record-card">'+(x.cover_url?'<img class="admin-cover" src="'+esc(x.cover_url)+'" alt="">':'')+'<div><b>'+esc(x.title)+'</b><p>'+esc(x.summary||'')+'</p><small>'+(x.published?'Dipublikasikan':'Draft')+'</small></div></article>').join(''):'<div class="empty">Belum ada berita atau pengumuman.</div>';
  }
  async function saveAnnouncement(e){
    e.preventDefault();const f=new FormData(e.currentTarget),title=String(f.get('title')).trim();
    const slug=title.toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')+'-'+Date.now().toString().slice(-6);
    const published=f.get('published')==='on';
    const row={title,slug,summary:String(f.get('summary')||'').trim()||null,cover_url:String(f.get('cover_url')||'').trim()||null,body:String(f.get('body')||'').trim()||null,published,published_at:published?new Date().toISOString():null,author_id:state.profile.id};
    const {error}=await state.sb.from('announcements').insert(row);if(error){notify(error.message,'error');return;}e.currentTarget.reset();notify('Berita berhasil disimpan.','success');await loadAnnouncements();
  }
  async function loadContacts(){
    const el=$('#contactsList');const {data,error}=await state.sb.from('organization_contacts').select('id,label,phone,contact_type,is_primary,is_active,organization_id').order('created_at');
    if(error){el.textContent=error.message;return;}
    el.innerHTML=data?.length?data.map(x=>'<div class="record-card"><div><b>'+esc(x.label)+'</b><small>'+esc(x.phone)+' · '+esc(org(x.organization_id)?.name||'PW VIII')+' · '+(x.is_active?'Aktif':'Nonaktif')+'</small></div></div>').join(''):'<div class="empty">Belum ada kontak yang dicatat di tabel kontak organisasi.</div>';
  }
  async function logout(){
    const {error}=await state.sb.auth.signOut();if(error){notify(error.message,'error');return;}
    if(state.realtime){await state.sb.removeChannel(state.realtime);state.realtime=null;}
    state.profile=null;showSignedOut();setTab('login');notify('Anda telah keluar.','success');
  }
  function wire(){
    $('#tabLogin').addEventListener('click',()=>setTab('login'));$('#tabRegister').addEventListener('click',()=>setTab('register'));
    $('#roleSelect').addEventListener('change',updateOrgFields);$('#orgType').addEventListener('change',updateParentOptions);
    $('#unitPimda').addEventListener('change',()=>{updateUnitCabang();updateOrgPreview();});
    ['pimdaSelect','unitParent','orgLocation'].forEach(id=>$('#'+id).addEventListener('change',updateOrgPreview));
    $('#registerForm').addEventListener('input',e=>{if(e.target.id==='orgNumber'||e.target.id==='orgLocation')updateOrgPreview();});
    $('#loginForm').addEventListener('submit',login);$('#registerForm').addEventListener('submit',register);
    document.querySelectorAll('.admin-nav').forEach(b=>b.addEventListener('click',()=>switchAdminSection(b.dataset.section)));
    $('#refreshOverview').addEventListener('click',loadOverview);
    document.querySelectorAll('[data-refresh]').forEach(b=>b.addEventListener('click',()=>switchAdminSection(b.dataset.refresh)));
    $('#activityForm').addEventListener('submit',saveActivity);$('#announcementForm').addEventListener('submit',saveAnnouncement);
    $('#servicesList').addEventListener('click',async e=>{const b=e.target.closest('[data-service-status]');if(!b)return;b.disabled=true;try{await updateServiceStatus(b.dataset.id,b.dataset.serviceStatus);}catch(err){notify(err.message,'error');b.disabled=false;}});
    $('#refreshRequests').addEventListener('click',loadRequests);$('#logoutBtn').addEventListener('click',logout);$('#orgForm').addEventListener('submit',addOrganization);
    $('#requestsList').addEventListener('click',async e=>{const b=e.target.closest('[data-review]');if(!b)return;const card=b.closest('[data-request]');b.disabled=true;try{await reviewRequest(card.dataset.request,b.dataset.review==='approve');}catch(err){notify(err.message,'error');b.disabled=false;}});
  }
  async function boot(){
    if(!cfg.SUPABASE_URL||!cfg.SUPABASE_PUBLISHABLE_KEY){notify('Konfigurasi Supabase belum lengkap.','error');return;}
    state.sb=window.supabase.createClient(cfg.SUPABASE_URL,cfg.SUPABASE_PUBLISHABLE_KEY);wire();updateOrgFields();
    const requestedTab=new URLSearchParams(location.search).get('daftar');
    if(requestedTab&&['pimda_admin','cabang_admin','unit_admin'].includes(requestedTab)){setTab('register');$('#roleSelect').value=requestedTab;updateOrgFields();}
    try{await loadOrganizations();await refreshSession();}catch(err){notify('Gagal terhubung ke database: '+(err.message||err),'error');}
  }
  boot();
})();
'use strict';
(() => {
  const cfg = window.SIMTS_CONFIG || {};
  const $ = (s, root=document) => root.querySelector(s);
  const state = { sb:null, organizations:[], profile:null, realtime:null };
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const roleLabels = {super_admin:'Super Admin PW',pimda_admin:'Pengelola Pimda',cabang_admin:'Pengelola Cabang',unit_admin:'Pengelola Unit'};
  const orgLabels = {pw:'Pimwil',pimda:'Pimda',cabang:'Cabang',unit:'Unit'};
  function notify(message, type='info') {
    const box=$('#notice'); box.textContent=message; box.className='notice '+type; box.hidden=false;
  }
  function clearNotice(){const box=$('#notice');box.hidden=true;box.textContent='';}
  function normalizePhone(value) {
    let p=String(value||'').replace(/[\s().-]/g,'');
    if(p.startsWith('08')) p='+62'+p.slice(1);
    else if(p.startsWith('8')) p='+62'+p;
    else if(p.startsWith('62')) p='+'+p;
    if(!/^\+[1-9]\d{7,14}$/.test(p)) throw new Error('Nomor HP tidak valid. Gunakan nomor Indonesia, misalnya 08xxxxxxxxxx.');
    return p;
  }
  function setTab(which) {
    const login=which==='login';
    $('#tabLogin').classList.toggle('active',login);
    $('#tabRegister').classList.toggle('active',!login);
    $('#loginForm').hidden=!login;
    $('#registerForm').hidden=login;
    clearNotice();
  }
  function parentName(org) {
    const p=state.organizations.find(x=>x.id===org.parent_id);
    return p ? p.name : '';
  }
  async function loadOrganizations() {
    const {data,error}=await state.sb.from('organizations').select('id,name,org_type,parent_id,is_active').eq('is_active',true).order('name');
    if(error) throw error;
    state.organizations=data||[];
    updateOrgSelect();
    updateParentSelect();
    renderOrgList();
  }
  function updateOrgSelect() {
    const type=$('#roleSelect').value;
    const expected={pimda_admin:'pimda',cabang_admin:'cabang',unit_admin:'unit'}[type];
    const rows=state.organizations.filter(x=>x.org_type===expected);
    $('#orgSelect').innerHTML='<option value="">Pilih wilayah...</option>'+rows.map(x=>{
      const parent=parentName(x);
      return '<option value="'+esc(x.id)+'">'+esc(x.name+(parent?' — '+parent:''))+'</option>';
    }).join('');
    if(!rows.length) $('#orgSelect').innerHTML='<option value="">Belum ada data '+orgLabels[expected]+'</option>';
  }
  function updateParentSelect() {
    const type=$('#orgType').value;
    const expected=type==='cabang'?'pimda':'cabang';
    const rows=state.organizations.filter(x=>x.org_type===expected);
    $('#parentSelect').innerHTML='<option value="">Pilih '+orgLabels[expected]+' induk...</option>'+rows.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name)+'</option>').join('');
  }
  function renderOrgList() {
    const list=state.organizations.filter(x=>x.org_type==='cabang'||x.org_type==='unit');
    $('#orgList').innerHTML=list.length?list.map(x=>'<div class="org-row"><span><b>'+esc(x.name)+'</b><small>'+esc(orgLabels[x.org_type])+' · '+esc(parentName(x))+'</small></span></div>').join(''):'<p class="muted">Belum ada Cabang atau Unit yang didaftarkan.</p>';
  }
  async function refreshSession() {
    const {data:{session},error}=await state.sb.auth.getSession();
    if(error) throw error;
    if(!session){state.profile=null;showSignedOut();return;}
    const {data:profile,error:profileError}=await state.sb.from('profiles').select('id,full_name,phone,role,status,organization_id').eq('id',session.user.id).maybeSingle();
    if(profileError) throw profileError;
    if(!profile || profile.status!=='approved') {
      await state.sb.auth.signOut();
      state.profile=null;
      showSignedOut();
      notify(profile?.status==='rejected'?'Pendaftaran akun ditolak. Silakan hubungi Super Admin PW.':'Akun Anda masih menunggu persetujuan Super Admin PW. Login belum diaktifkan.','warn');
      return;
    }
    state.profile=profile;
    showDashboard();
  }
  function showSignedOut() {
    $('#dashboard').hidden=true;
    $('.auth-card').hidden=false;
    $('#btnAuth')?.remove();
  }
  function showDashboard() {
    $('.auth-card').hidden=true;
    $('#dashboard').hidden=false;
    const p=state.profile;
    const org=state.organizations.find(x=>x.id===p.organization_id);
    $('#welcome').textContent='Selamat datang, '+(p.full_name||'Pengelola');
    $('#roleInfo').textContent=(roleLabels[p.role]||p.role)+' · '+(org?.name||'PW VIII');
    const admin=p.role==='super_admin';
    $('#adminPanel').hidden=!admin;
    $('#operatorPanel').hidden=admin;
    if(admin){loadRequests();renderOrgList();subscribeAdminNotifications();}
  }
  async function login(e) {
    e.preventDefault();clearNotice();
    const f=new FormData(e.currentTarget);
    let phone;
    try{phone=normalizePhone(f.get('phone'));}catch(err){notify(err.message,'error');return;}
    const button=e.currentTarget.querySelector('button[type=submit]');button.disabled=true;button.textContent='Memeriksa...';
    try {
      const {error}=await state.sb.auth.signInWithPassword({phone,password:f.get('password')});
      if(error) throw error;
      await refreshSession();
      if(state.profile) notify('Berhasil masuk.','success');
    } catch(err){notify(err.message||'Login gagal.','error');}
    finally{button.disabled=false;button.textContent='Masuk';}
  }
  async function register(e) {
    e.preventDefault();clearNotice();
    const f=new FormData(e.currentTarget);
    if(f.get('password')!==f.get('password_confirm')){notify('Konfirmasi kata sandi tidak sama.','error');return;}
    let phone;
    try{phone=normalizePhone(f.get('phone'));}catch(err){notify(err.message,'error');return;}
    if(!f.get('organization_id')){notify('Pilih wilayah organisasi terlebih dahulu.','error');return;}
    const button=e.currentTarget.querySelector('button[type=submit]');button.disabled=true;button.textContent='Mengirim...';
    try {
      const {data,error}=await state.sb.auth.signUp({
        phone,
        password:f.get('password'),
        options:{data:{
          full_name:String(f.get('full_name')).trim(),
          requested_role:f.get('requested_role'),
          organization_id:f.get('organization_id')
        }}
      });
      if(error) throw error;
      if(data.session) await state.sb.auth.signOut();
      e.currentTarget.reset();updateOrgSelect();setTab('login');
      notify('Pendaftaran berhasil dikirim dan menunggu persetujuan Super Admin PW. Setelah disetujui, Anda dapat masuk menggunakan nomor HP dan kata sandi.','success');
    } catch(err) {
      const message=err.message||'Pendaftaran gagal.';
      notify(message.includes('phone_provider_disabled')?'Fitur Phone provider belum diaktifkan di Supabase Auth. Aktifkan Phone provider dan nonaktifkan Confirm phone.':message,'error');
    } finally{button.disabled=false;button.textContent='Kirim pendaftaran';}
  }
  function subscribeAdminNotifications() {\n    if(state.realtime) state.sb.removeChannel(state.realtime);\n    state.realtime=state.sb.channel('pw-account-requests')\n      .on('postgres_changes',{event:'INSERT',schema:'public',table:'account_requests'},payload=>{\n        loadRequests();\n        const req=payload.new||{};\n        notify('Ada pendaftaran akun baru yang perlu diperiksa.','warn');\n      })\n      .subscribe();\n  }\n  async function loadRequests() {
    $('#requestsList').innerHTML='<p class="muted">Memuat permohonan...</p>';
    const {data,error}=await state.sb.from('account_requests')
      .select('id,full_name,phone,requested_role,organization_id,status,created_at,organizations(name,org_type)')
      .eq('status','pending').order('created_at',{ascending:true});
    if(error){$('#requestsList').innerHTML='<p class="error-text">'+esc(error.message)+'</p>';return;}
    if(!data?.length){$('#requestsList').innerHTML='<div class="empty">Tidak ada pendaftaran yang menunggu persetujuan.</div>';return;}
    $('#requestsList').innerHTML=data.map(r=>'<article class="request-card" data-request="'+esc(r.id)+'">'+
      '<div class="request-info"><b>'+esc(r.full_name)+'</b><span>'+esc(roleLabels[r.requested_role]||r.requested_role)+' · '+esc(r.organizations?.name||'Wilayah tidak ditemukan')+'</span><small>'+esc(r.phone)+' · '+new Date(r.created_at).toLocaleString('id-ID')+'</small></div>'+
      '<div class="request-actions"><button class="approve" data-review="approve" type="button">Setujui</button><button class="reject" data-review="reject" type="button">Tolak</button></div></article>').join('');
  }
  async function reviewRequest(id, approve) {
    const note=approve?null:(prompt('Alasan penolakan (opsional):')||'Pendaftaran belum dapat disetujui.');
    const {error}=await state.sb.rpc('review_account_request',{p_request_id:id,p_approve:approve,p_note:note});
    if(error) throw error;
    notify(approve?'Akun berhasil disetujui.':'Pendaftaran ditolak.','success');
    await loadRequests();
  }
  async function addOrganization(e) {
    e.preventDefault();
    const f=new FormData(e.currentTarget);
    const {error}=await state.sb.from('organizations').insert({
      org_type:f.get('org_type'),parent_id:f.get('parent_id'),name:String(f.get('name')).trim()
    });
    if(error){notify(error.message,'error');return;}
    e.currentTarget.reset();updateParentSelect();await loadOrganizations();
    notify('Wilayah berhasil ditambahkan.','success');
  }
  async function logout() {
    const {error}=await state.sb.auth.signOut();if(error){notify(error.message,'error');return;}
    state.profile=null;showSignedOut();setTab('login');notify('Anda telah keluar.','success');
  }
  function wire() {
    $('#tabLogin').addEventListener('click',()=>setTab('login'));
    $('#tabRegister').addEventListener('click',()=>setTab('register'));
    $('#roleSelect').addEventListener('change',updateOrgSelect);
    $('#orgType').addEventListener('change',updateParentSelect);
    $('#loginForm').addEventListener('submit',login);
    $('#registerForm').addEventListener('submit',register);
    $('#refreshRequests').addEventListener('click',loadRequests);
    $('#logoutBtn').addEventListener('click',logout);
    $('#orgForm').addEventListener('submit',addOrganization);
    $('#requestsList').addEventListener('click',async e=>{
      const btn=e.target.closest('[data-review]');if(!btn)return;
      const card=btn.closest('[data-request]');btn.disabled=true;
      try{await reviewRequest(card.dataset.request,btn.dataset.review==='approve');}
      catch(err){notify(err.message,'error');btn.disabled=false;}
    });
  }
  async function boot() {
    if(!cfg.SUPABASE_URL||!cfg.SUPABASE_PUBLISHABLE_KEY){notify('Konfigurasi Supabase belum lengkap.','error');return;}
    state.sb=window.supabase.createClient(cfg.SUPABASE_URL,cfg.SUPABASE_PUBLISHABLE_KEY);
    wire();
    try{await loadOrganizations();await refreshSession();}
    catch(err){notify('Gagal terhubung ke database: '+(err.message||err),'error');}
  }
  boot();
})();

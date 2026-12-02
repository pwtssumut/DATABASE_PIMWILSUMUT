'use strict';
(async()=>{
 const cfg=window.SIMTS_CONFIG||{};
 const $=s=>document.querySelector(s);
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const fmt=v=>v?new Date(v).toLocaleDateString('id-ID',{day:'numeric',month:'long',year:'numeric'}):'';
 if(!window.supabase||!cfg.SUPABASE_URL||!cfg.SUPABASE_PUBLISHABLE_KEY)return;
 const sb=window.supabase.createClient(cfg.SUPABASE_URL,cfg.SUPABASE_PUBLISHABLE_KEY);
 try{
  const [a,n]=await Promise.all([
   sb.from('activities').select('title,description,location,starts_at').eq('published',true).order('starts_at',{ascending:true}).limit(4),
   sb.from('announcements').select('title,summary,published_at').eq('published',true).order('published_at',{ascending:false}).limit(4)
  ]);
  if(a.error)throw a.error;
  $('#activitiesList').innerHTML=a.data?.length?a.data.map(x=>'<article class="feed-card"><b>'+esc(x.title)+'</b><p>'+esc(x.description||x.location||'Informasi kegiatan PW VIII')+'</p><time>'+esc(fmt(x.starts_at))+(x.location?' · '+esc(x.location):'')+'</time></article>').join(''):'<p class="empty">Belum ada kegiatan yang dipublikasikan.</p>';
  if(n.error)throw n.error;
  $('#announcementsList').innerHTML=n.data?.length?n.data.map(x=>'<article class="feed-card"><b>'+esc(x.title)+'</b><p>'+esc(x.summary||'Baca pengumuman resmi dari PW VIII.')+'</p><time>'+esc(fmt(x.published_at))+'</time></article>').join(''):'<p class="empty">Belum ada berita atau pengumuman.</p>';
 }catch(e){$('#activitiesList').innerHTML='<p class="empty">Informasi kegiatan belum dapat dimuat.</p>';$('#announcementsList').innerHTML='<p class="empty">Berita belum dapat dimuat.</p>';console.error('SIMTS public feed:',e.message);}
})();
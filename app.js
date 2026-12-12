/* AİDO — müzík oynatıcı · tamamen cihaz içi, internete baglanmaz */
(()=>{
'use strict';
const $ = id => document.getElementById(id);
const audio = $('audio');
const btnPlay = $('btnPlay');
const btnPrev = $('btnPrev');
const btnNext = $('btnNext');
const btnRepeat = $('btnRepeat');
const btnShuffle = $('btnShuffle');
const btnDownload = $('btnDownload');
const progress = $('progress');
const volume = $('volume');
const npTitle = $('npTitle');
const npArtist = $('npArtist');
const npArt = $('npArt');
const tCurrent = $('tCurrent');
const tDuration = $('tDuration');
const fileInput = $('fileInput');
const btnAdd = $('btnAdd');

let songs = [];
let currentIndex = -1;
let isPlaying = false;
let repeat = false;
let shuffle = false;
let offlineCache = {};

/* ---------------- helpers ---------------- */
function fmtTime(s){
  if(!s || isNaN(s)) return '0:00';
  const m = Math.floor(s/60); const sec = Math.floor(s%60);
  return m + ':' + String(sec).padStart(2,'0');
}
function toast(msg){
  const t = $('toast'); t.textContent = msg; t.classList.add('show');
  setTimeout(()=>t.classList.remove('show'), 2200);
}
function setArt(emoji){
  npArt.innerHTML = '<div style="width:64px;height:64px;border-radius:50%;background:#141418;border:1px solid #333;display:grid;place-items:center;font-size:34px">'+emoji+'</div>';
}
function renderLibrary(){
  const list = $('libraryList'); list.innerHTML = '';
  if(songs.length === 0){ list.innerHTML = '<div class="empty">Henüz şarkı yok. "+" düğmesiyle MP3/MP4 dosyası ekleyin.</div>'; return; }
  songs.forEach((s,i)=>{
    const div = document.createElement('div');
    div.className = 'song-item' + (i === currentIndex ? ' active' : '');
    div.innerHTML =
      '<div class="song-thumb">'+ (s.emoji||'🎵') +'</div>' +
      '<div class="song-meta"><div class="song-title">'+escapeHtml(s.name||'Bilinmeyen')+'</div><div class="song-sub">'+escapeHtml(s.type||'')+' · '+fmtSize(s.size||0)+'</div></div>' +
      '<div class="song-actions"><button class="btn icon-btn" type="button" title="Oynat">▶</button><button class="btn icon-btn" type="button" title="İndir">⬇</button></div>';
    div.querySelector('button:first-child').addEventListener('click',(e)=>{e.stopPropagation();load(i);play();});
    div.querySelector('button:last-child').addEventListener('click',(e)=>{e.stopPropagation();downloadSong(s);});
    div.addEventListener('click',()=>{load(i);play();});
    list.appendChild(div);
  });
}
function escapeHtml(s){ return String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":"&#39;"}[c])); }
function fmtSize(b){
  if(!b) return '-'; const kb=b/1024; if(kb<1024) return Math.round(kb)+' KB'; return Math.round(kb/1024)+' MB';
}

/* ---------------- player core ---------------- */
function load(i){
  if(i<0 || i>=songs.length) return;
  currentIndex = i; const s = songs[i];
  npTitle.textContent = s.name||'Bilinmeyen';
  npArtist.textContent = s.type||'AİDO';
  setArt(s.emoji||'🎵');
  audio.volume = parseFloat(volume.value||0.8);
  renderLibrary();
  if(s.ytId){
    ytResolve(s.ytId).then(r=>{
      if(r && currentIndex===i){ s.url = r.audio.url; audio.src = r.audio.url; if(isPlaying) audio.play().catch(()=>{}); }
      else if(!r){ toast('Akış alınamadı — tekrar dene'); }
    });
  } else {
    audio.src = s.url;
    if(isPlaying) audio.play().catch(()=>{});
  }
}
function play(){ if(currentIndex<0) return; isPlaying=true; btnPlay.textContent='⏸'; audio.play().catch(()=>{}); }
function pause(){ isPlaying=false; btnPlay.textContent='▶'; audio.pause(); }
function next(){ currentIndex = (currentIndex+1)%songs.length; load(currentIndex); play(); }
function prev(){ currentIndex = (currentIndex-1+songs.length)%songs.length; load(currentIndex); play(); }
function toggleRepeat(){ repeat=!repeat; btnRepeat.style.color = repeat ? 'var(--accent)' : ''; toast(repeat?'Tekrar açık':'Tekrar kapalı'); }
function toggleShuffle(){ shuffle=!shuffle; btnShuffle.style.color = shuffle ? 'var(--accent)' : ''; toast(shuffle?'Karışık açık':'Karışık kapalı'); }
async function downloadSong(s){
  let url = s.url;
  if(s.ytId){ const r = await ytResolve(s.ytId); if(!r){ toast('Akış alınamadı — tekrar dene'); return; } url = r.audio.url; s.url = url; }
  const a = document.createElement('a'); a.href = url; a.download = s.name||'indirme'; document.body.appendChild(a); a.click(); document.body.removeChild(a);
  toast('İndiriliyor: '+s.name);
}

/* ---------------- events ---------------- */
btnPlay.addEventListener('click',()=>{ isPlaying ? pause() : play(); });
btnPrev.addEventListener('click',prev);
btnNext.addEventListener('click',next);
btnRepeat.addEventListener('click',toggleRepeat);
btnShuffle.addEventListener('click',toggleShuffle);
btnDownload.addEventListener('click',()=>{ if(currentIndex>=0) downloadSong(songs[currentIndex]); });
volume.addEventListener('input',()=>{ audio.volume = parseFloat(volume.value); });

audio.addEventListener('loadedmetadata',()=>{ progress.max = audio.duration || 100; tDuration.textContent = fmtTime(audio.duration); });
audio.addEventListener('timeupdate',()=>{ progress.value = audio.currentTime || 0; tCurrent.textContent = fmtTime(audio.currentTime); });
progress.addEventListener('input',()=>{ audio.currentTime = progress.value; });
audio.addEventListener('ended',()=>{
  if(repeat){ audio.currentTime = 0; audio.play(); }
  else { next(); }
});

/* ---- dosya ekle ---- */
btnAdd.addEventListener('click',()=>fileInput.click());
fileInput.addEventListener('change',async(e)=>{
  const files = Array.from(e.target.files||[]);
  for(const f of files){
    if(!f.type.startsWith('audio/') && !f.type.startsWith('video/')) continue;
    const url = URL.createObjectURL(f);
    songs.push({name:f.name, type:f.type, size:f.size, url:url, emoji:f.type.startsWith('video/')?'🎬':'🎵'});
  }
  renderLibrary();
  if(currentIndex<0 && songs.length){ load(songs.length-1); }
  fileInput.value='';
});

/* ---- navigate ---- */
document.querySelectorAll('.nav-item').forEach(el=>{
  el.addEventListener('click',()=>{
    document.querySelectorAll('.nav-item,.view').forEach(x=>x.classList.remove('active'));
    el.classList.add('active'); $('view-'+el.dataset.view).classList.add('active');
  });
});

/* ---- install prompt (PWA) ---- */
let deferredInstall;
window.addEventListener('beforeinstallprompt',e=>{ e.preventDefault(); deferredInstall=e; $('btnInstall').style.display='inline-block'; });
$('btnInstall').addEventListener('click',async()=>{
  if(!deferredInstall) return;
  deferredInstall.prompt(); const r = await deferredInstall.userChoice; toast(r.outcome==='accepted'?'Kuruldu!':'İptal edildi'); deferredInstall=null; $('btnInstall').style.display='none';
});
$('btnInstall').style.display='none';

/* ---------------- YouTube (Invidious/Piped coklu yedek) ---------------- */
const YT_INSTANCES = [
  { base: 'http://127.0.0.1:8787', kind: 'local' },
  { base: 'https://yt.chocolatemoo53.com', kind: 'invidious' },
  { base: 'https://api.piped.private.coffee', kind: 'piped' },
  { base: 'https://inv.nadeko.net', kind: 'invidious' },
  { base: 'https://invidious.nerdvpn.de', kind: 'invidious' },
  { base: 'https://pipedapi.adminforge.de', kind: 'piped' }
];

function ytFetch(url, ms){
  const ctrl = new AbortController();
  const t = setTimeout(()=>ctrl.abort(), ms || 8000);
  return fetch(url, { signal: ctrl.signal }).then(r => { clearTimeout(t); if(!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).catch(e => { clearTimeout(t); throw e; });
}
const ytWait = ms => new Promise(r => setTimeout(r, ms));

function ytNormInv(j){
  return (j.items || []).filter(v => v.videoId).map(v => ({
    id: v.videoId, title: v.title || 'Bilinmeyen', author: v.author || 'YouTube',
    dur: v.lengthSeconds ? fmtTime(v.lengthSeconds) : '',
    thumb: 'https://i.ytimg.com/vi/' + v.videoId + '/mqdefault.jpg'
  }));
}
function ytNormPiped(j){
  return (j.items || []).filter(v => v.url && v.url.indexOf('/watch?v=') === 0).map(v => ({
    id: v.url.split('v=')[1], title: v.title || 'Bilinmeyen', author: v.uploaderName || 'YouTube',
    dur: v.duration ? fmtTime(v.duration) : '',
    thumb: 'https://i.ytimg.com/vi/' + v.url.split('v=')[1] + '/mqdefault.jpg'
  }));
}

const ytCache = {};
async function ytSearch(q){
  const jobs = YT_INSTANCES.map(inst => (async () => {
    if (inst.kind === 'local'){
      const lj = await ytFetch(inst.base + '/search?q=' + encodeURIComponent(q), 20000);
      const lr = (lj && lj.items) || [];
      if (!lr.length) throw new Error('bos');
      return lr;
    }
    const j = inst.kind === 'invidious'
      ? await ytFetch(inst.base + '/api/v1/search?q=' + encodeURIComponent(q) + '&type=video&fields=title,videoId,author,lengthSeconds')
      : await ytFetch(inst.base + '/search?q=' + encodeURIComponent(q) + '&filter=videos&region=TR');
    if (!j || j.error) throw new Error('bos');
    const r = inst.kind === 'invidious' ? ytNormInv(j) : ytNormPiped(j);
    if (!r.length) throw new Error('bos');
    return r;
  })());
  try { return await Promise.any(jobs); } catch (e) { return null; }
}

async function ytResolveOne(inst, id){
  if (inst.kind === 'local'){
    const j = await ytFetch(inst.base + '/stream?id=' + encodeURIComponent(id), 25000);
    if (!j || j.error || !j.audio) throw new Error('hata');
    return { audio: j.audio, mp4: j.mp4 || null, videoOnly: j.videoOnly || null };
  }
  if (inst.kind === 'invidious'){
    const j = await ytFetch(inst.base + '/api/v1/videos/' + id + '?fields=adaptiveFormats,formatStreams,title', 8000);
    if (!j || j.error) throw new Error('hata');
    const af = j.adaptiveFormats || [];
    const audios = af.filter(x => x.type && x.type.indexOf('audio') === 0 && x.url);
    const bestAudio = af.find(x => x.itag === 251 && x.url) || af.find(x => x.itag === 140 && x.url) || af.find(x => x.itag === 139 && x.url) || audios[0];
    const prog = (j.formatStreams || []).filter(x => x.mimeType && x.mimeType.indexOf('video/mp4') === 0 && x.url);
    const mp4 = prog.find(x => x.itag === 22) || prog.find(x => x.itag === 18) || prog[0] || null;
    const vidOnly = af.filter(x => x.type && x.type.indexOf('video/mp4') === 0 && x.url);
    if (!bestAudio) throw new Error('ses yok');
    return { audio: bestAudio, mp4: mp4, videoOnly: vidOnly[0] || null };
  }
  const j = await ytFetch(inst.base + '/streams/' + id, 8000);
  if (!j || j.error) throw new Error('hata');
  const audios = (j.audioStreams || []).filter(x => x.url);
  audios.sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0));
  const vids = (j.videoStreams || []).filter(x => x.url && x.mimeType && x.mimeType.indexOf('video/mp4') === 0);
  vids.sort((a, b) => (parseInt(a.quality) || 0) - (parseInt(b.quality) || 0));
  if (!audios[0]) throw new Error('ses yok');
  return { audio: audios[0], mp4: vids[0] || null, videoOnly: vids[0] || null };
}

async function ytResolve(id){
  if (ytCache[id]) return ytCache[id];
  for (let round = 0; round < 2; round++){
    try {
      const r = await Promise.any(YT_INSTANCES.map(inst => ytResolveOne(inst, id)));
      ytCache[id] = r;
      return r;
    } catch (e) { await ytWait(700); }
  }
  return null;
}

function ytExt(fmt){
  const t = (fmt && (fmt.mimeType || fmt.type) || '');
  if (t.indexOf('mp4') >= 0) return 'm4a';
  if (t.indexOf('webm') >= 0) return 'opus';
  return 'm4a';
}
function ytDownload(url, title, ext){
  const safe = title.replace(/[\\/:*?"<>|]/g, '').trim().slice(0, 80) || 'sarki';
  const a = document.createElement('a');
  a.href = url; a.download = safe + '.' + ext;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  toast('İndiriliyor: ' + safe + '.' + ext);
}

async function ytDownloadLocal(id, kind, title){
  if (location.origin === 'http://127.0.0.1:8787'){
    const a = document.createElement('a');
    a.href = '/download?id=' + encodeURIComponent(id) + '&kind=' + kind + '&title=' + encodeURIComponent(title);
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    toast('İndiriliyor: ' + title);
    return;
  }
  const r = await fetch('http://127.0.0.1:8787/download?id=' + encodeURIComponent(id) + '&kind=' + kind + '&title=' + encodeURIComponent(title));
  if (!r.ok) throw new Error('sunucu ' + r.status);
  const blob = await r.blob();
  const ext = kind === 'mp4' ? 'mp4' : (blob.type.indexOf('webm') >= 0 ? 'opus' : 'm4a');
  const url = URL.createObjectURL(blob);
  ytDownload(url, title, ext);
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

function ytRender(results){
  const box = $('ytResults'); box.innerHTML = '';
  results.forEach(r => {
    const div = document.createElement('div');
    div.className = 'yt-row';
    div.innerHTML =
      '<div class="yt-thumbwrap"><img class="yt-thumb" src="' + r.thumb + '" alt="" loading="lazy" onerror="this.style.display=\'none\'">' +
      (r.dur ? '<span class="yt-dur">' + r.dur + '</span>' : '') + '</div>' +
      '<div class="song-meta"><div class="song-title">' + escapeHtml(r.title) + '</div><div class="song-sub">' + escapeHtml(r.author) + '</div></div>' +
      '<div class="yt-actions">' +
      '<button class="yt-btn b-mp3" type="button" title="MP3 (ses) indir">🎵</button>' +
      '<button class="yt-btn b-mp4" type="button" title="MP4 indir">🎥</button>' +
      '<button class="yt-btn b-play" type="button" title="Çal">▶</button>' +
      '<button class="yt-btn b-add" type="button" title="Kitaplığa ekle">+</button></div>';
    const btns = div.querySelectorAll('button');
    btns[0].addEventListener('click', async () => {
      const old = btns[0].textContent; btns[0].textContent = '…'; btns[0].disabled = true;
      toast('Ses hazırlanıyor…');
      try { await ytDownloadLocal(r.id, 'audio', r.title); btns[0].textContent = old; btns[0].disabled = false; return; } catch (e) { /* sunucu yoksa public akışa düş */ }
      const s = await ytResolve(r.id);
      btns[0].textContent = old; btns[0].disabled = false;
      if (!s){ toast('Akış alınamadı, sunucular yoğun — tekrar dene'); return; }
      ytDownload(s.audio.url, r.title, ytExt(s.audio));
    });
    btns[1].addEventListener('click', async () => {
      const old = btns[1].textContent; btns[1].textContent = '…'; btns[1].disabled = true;
      toast('MP4 hazırlanıyor…');
      try { await ytDownloadLocal(r.id, 'mp4', r.title); btns[1].textContent = old; btns[1].disabled = false; return; } catch (e) { /* sunucu yoksa public akışa düş */ }
      const s = await ytResolve(r.id);
      btns[1].textContent = old; btns[1].disabled = false;
      const target = s && (s.mp4 || s.videoOnly);
      if (!target){ toast('MP4 bulunamadı (bazı videolar yalnızca sesli)'); return; }
      ytDownload(target.url, r.title, 'mp4');
      if (!s.mp4) toast('Not: Bu video yalnızca görüntülü indi, sesi seste ayrılabilir');
    });
    btns[2].addEventListener('click', () => {
      let idx = songs.findIndex(x => x.ytId === r.id);
      if (idx < 0){ songs.push({ name: r.title, type: 'YouTube · ' + r.author, size: 0, url: '', ytId: r.id, emoji: '🎵' }); idx = songs.length - 1; }
      load(idx); play();
      toast('Çalınıyor: ' + r.title);
    });
    btns[3].addEventListener('click', () => {
      if (songs.some(x => x.ytId === r.id)){ toast('Zaten kitaplığında ✓'); return; }
      songs.push({ name: r.title, type: 'YouTube · ' + r.author, size: 0, url: '', ytId: r.id, emoji: '🎵' });
      renderLibrary();
      toast('Kitaplığa eklendi ✓');
    });
    box.appendChild(div);
  });
}

document.querySelectorAll('.yt-chip').forEach(c => c.addEventListener('click', () => {
  $('ytInput').value = c.textContent.trim();
  $('ytForm').dispatchEvent(new Event('submit', { cancelable: true }));
}));

$('ytForm').addEventListener('submit', async e => {
  e.preventDefault();
  const q = $('ytInput').value.trim();
  if (!q) return;
  const st = $('ytStatus'); st.textContent = '🔎 "' + q + '" aranıyor…';
  $('ytResults').innerHTML = '';
  const res = await ytSearch(q);
  if (!res){ st.textContent = 'Sonuç bulunamadı ya da tüm sunucular yoğun. Birkaç saniye sonra tekrar dene.'; return; }
  st.textContent = res.length + ' sonuç bulundu';
  ytRender(res);
});

renderLibrary();
toast('AİDO hazır — "+" ile şarkı ekleyin, 🔍 Keşfet ile YouTube\'da arayın');
})();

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
  const url = s.url; // blob veya indirme url'i
  audio.src = url;
  audio.volume = parseFloat(volume.value||0.8);
  renderLibrary();
  if(isPlaying) audio.play().catch(()=>{});
}
function play(){ if(currentIndex<0) return; isPlaying=true; btnPlay.textContent='⏸'; audio.play().catch(()=>{}); }
function pause(){ isPlaying=false; btnPlay.textContent='▶'; audio.pause(); }
function next(){ currentIndex = (currentIndex+1)%songs.length; load(currentIndex); play(); }
function prev(){ currentIndex = (currentIndex-1+songs.length)%songs.length; load(currentIndex); play(); }
function toggleRepeat(){ repeat=!repeat; btnRepeat.style.color = repeat ? 'var(--accent)' : ''; toast(repeat?'Tekrar açık':'Tekrar kapalı'); }
function toggleShuffle(){ shuffle=!shuffle; btnShuffle.style.color = shuffle ? 'var(--accent)' : ''; toast(shuffle?'Karışık açık':'Karışık kapalı'); }
function downloadSong(s){
  const a = document.createElement('a'); a.href = s.url; a.download = s.name||'indirme'; document.body.appendChild(a); a.click(); document.body.removeChild(a);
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

renderLibrary();
toast('AİDO hazır — "+" ile şarkı ekleyin');
})();

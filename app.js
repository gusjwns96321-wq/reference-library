/* 벤치마킹 보관함 — 정적 사이트(GitHub Pages)용
 * 데이터 원본: videos.json (저장소에 커밋)
 * 사이트에서 추가·수정한 내용: 이 브라우저(localStorage)에 저장 → 'JSON 내보내기'로 받아 videos.json 교체 후 커밋하면 모든 기기에 반영
 */
const LS_KEY = 'reflib_data_v1';
const PW_KEY = 'reflib_pw';
const $ = s => document.querySelector(s);

let DB = null;          // {site, updated, collections, topics, types, videos}
let state = { col: null, topic: 'all', type: 'all', q: '', status: 'all', sort: 'new' };
let editingId = null;

/* ---------- 데이터 ---------- */
async function load() {
  let file = null;
  try { const r = await fetch('videos.json', { cache: 'no-store' }); if (r.ok) file = await r.json(); } catch (e) {}
  let local = null;
  try { local = JSON.parse(localStorage.getItem(LS_KEY)); } catch (e) {}
  // 파일이 브라우저 저장본보다 새 것이면 파일 사용
  if (local && (!file || (local.base || '') >= (file.updated || ''))) DB = local.data;
  else DB = file || { site: 'ref.lib', updated: '', collections: ['내 벤치마킹'], topics: ['미분류'], types: ['설명·튜토리얼'], videos: [] };
  state.col = DB.collections[0];
}
function save(base) {
  const prev = JSON.parse(localStorage.getItem(LS_KEY) || 'null');
  localStorage.setItem(LS_KEY, JSON.stringify({ base: base || (prev && prev.base) || DB.updated || '', data: DB }));
}
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = n => n == null || n === '' ? '-' : Number(n) >= 10000 ? (Number(n) / 10000).toFixed(1).replace(/\.0$/, '') + '만' : Number(n).toLocaleString();

/* ---------- 링크 해석 ---------- */
function parse(url) {
  url = (url || '').trim();
  let m;
  if ((m = url.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/)))
    return { kind: 'yt', embed: `https://www.youtube.com/embed/${m[1]}`, thumb: `https://i.ytimg.com/vi/${m[1]}/hqdefault.jpg` };
  if ((m = url.match(/instagram\.com\/(?:[\w.]+\/)?(?:p|reel|reels|tv)\/([\w-]+)/)))
    return { kind: 'ig', embed: `https://www.instagram.com/p/${m[1]}/embed` };
  if ((m = url.match(/tiktok\.com\/.*\/video\/(\d+)/)))
    return { kind: 'tt', embed: `https://www.tiktok.com/embed/v2/${m[1]}` };
  if (/\.(mp4|webm|mov)(\?|$)/i.test(url)) return { kind: 'file', src: url };
  return { kind: url ? 'link' : 'none' };
}
const thumbOf = v => v.thumb || parse(v.url).thumb || '';

/* ---------- 목록 ---------- */
function inCol() { return DB.videos.filter(v => v.collection === state.col); }
function filtered() {
  const q = state.q.toLowerCase();
  let list = inCol().filter(v =>
    (state.topic === 'all' || (v.topic || '미분류') === state.topic) &&
    (state.type === 'all' || v.type === state.type) &&
    (state.status === 'all' || (state.status === 'priority' && v.priority) || (state.status === 'done' && v.done) || (state.status === 'todo' && !v.done)) &&
    (!q || [v.title, v.script, v.account, (v.tags || []).join(' '), (v.points || []).join(' ')].join(' ').toLowerCase().includes(q)));
  const by = {
    new: (a, b) => (b.addedAt || '').localeCompare(a.addedAt || ''),
    old: (a, b) => (a.addedAt || '').localeCompare(b.addedAt || ''),
    views: (a, b) => (b.views || 0) - (a.views || 0),
    title: (a, b) => (a.title || '').localeCompare(b.title || '', 'ko'),
  }[state.sort];
  // 우선 먼저, 완료는 아래
  return list.sort((a, b) => (!!a.done - !!b.done) || (!!b.priority - !!a.priority) || by(a, b));
}

function render() {
  $('#siteName').textContent = DB.site || 'ref.lib';
  // 보관함 탭
  $('#collections').innerHTML = DB.collections.map(c =>
    `<button class="col-tab ${c === state.col ? 'on' : ''}" data-col="${esc(c)}">${esc(c)}<small>${DB.videos.filter(v => v.collection === c).length}</small></button>`).join('');
  const base = inCol();
  $('#statTotal').textContent = base.length;
  $('#statDone').textContent = base.filter(v => v.done).length;
  // 주제 칩
  const tc = t => base.filter(v => (v.topic || '미분류') === t).length;
  $('#topicChips').innerHTML = `<button class="chip ${state.topic === 'all' ? 'on' : ''}" data-topic="all">전체 주제<small>${base.length}</small></button>` +
    DB.topics.map(t => `<button class="chip ${state.topic === t ? 'on' : ''}" data-topic="${esc(t)}">${esc(t)}<small>${tc(t)}</small></button>`).join('');
  // 유형 칩
  $('#typeChips').innerHTML = `<button class="chip ${state.type === 'all' ? 'on' : ''}" data-type="all">전체<small>${base.length}</small></button>` +
    DB.types.map(t => `<button class="chip ${state.type === t ? 'on' : ''}" data-type="${esc(t)}">${esc(t)}<small>${base.filter(v => v.type === t).length}</small></button>`).join('');

  const list = filtered();
  $('#crumb').innerHTML = `${esc(state.col)} · ${state.topic === 'all' ? '전체' : esc(state.topic)}<b>${list.length}</b>`;
  $('#empty').hidden = list.length > 0;
  $('#grid').innerHTML = list.map(v => {
    const th = thumbOf(v);
    return `<article class="card ${v.priority ? 'pri' : ''} ${v.done ? 'done' : ''}" data-id="${v.id}">
      <div class="thumb">
        ${th ? `<img src="${esc(th)}" loading="lazy" alt="">` : `<span class="ph">${esc(v.account || '미리보기 없음')}</span>`}
        <span class="badge">${esc(v.type || '')}</span>
        <span class="play">▶</span>
      </div>
      <div class="card-body">
        ${v.priority ? '<span class="pri-tag">★ 우선 벤치마킹</span>' : ''}
        <h4>${esc(v.title)}</h4>
        <div class="meta"><span>${esc(v.account || '')}</span><span>조회 ${num(v.views)}</span><span>좋아요 ${num(v.likes)}</span></div>
        <div class="card-foot">
          <span class="topic-tag">${esc(v.topic || '미분류')}</span>
          <label class="done-ck" data-stop><input type="checkbox" data-done="${v.id}" ${v.done ? 'checked' : ''}> 분석 완료</label>
        </div>
      </div>
    </article>`;
  }).join('');
}

/* ---------- 상세 ---------- */
function openView(id) {
  const v = DB.videos.find(x => x.id === id); if (!v) return;
  const p = parse(v.url);
  let player = `<a href="${esc(v.url)}" target="_blank" rel="noopener">원본 영상 열기 ↗</a>`;
  if (p.embed) player = `<iframe src="${p.embed}" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`;
  if (p.kind === 'file') player = `<video src="${esc(p.src)}" controls playsinline></video>`;
  if (p.kind === 'none') player = '<span style="color:#64748b">영상 링크 없음</span>';
  const d = $('#viewDlg');
  d.innerHTML = `<div class="view">
    <div class="player">${player}</div>
    <div>
      ${v.priority ? '<span class="pri-tag">★ 우선 벤치마킹</span>' : ''}
      <h2>${esc(v.title)}</h2>
      <div class="meta"><span>${esc(v.account || '')}</span><span>${esc(v.topic || '미분류')}</span><span>${esc(v.type || '')}</span><span>${esc((v.addedAt || '').slice(0, 10))}</span></div>
      <div class="nums"><div><b>${num(v.views)}</b>조회</div><div><b>${num(v.likes)}</b>좋아요</div><div><b>${num(v.comments)}</b>댓글</div></div>
      <h5>벤치마킹 포인트</h5>${(v.points || []).length ? `<ul>${v.points.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '<p class="meta">아직 없음</p>'}
      <h5>대본</h5>${v.script ? `<pre>${esc(v.script)}</pre>` : '<p class="meta">아직 없음</p>'}
      ${(v.tags || []).length ? `<h5>태그</h5><div class="tags">${v.tags.map(t => `<span>#${esc(t)}</span>`).join('')}</div>` : ''}
      <div class="view-btns">
        ${v.url ? `<a class="btn ghost" href="${esc(v.url)}" target="_blank" rel="noopener" style="text-decoration:none">원본 ↗</a>` : ''}
        <button class="btn ghost" id="vPri">${v.priority ? '우선 해제' : '★ 우선 지정'}</button>
        <button class="btn ghost" id="vEdit">수정</button>
        <span class="sp"></span>
        <button class="btn primary" id="vClose">닫기</button>
      </div>
    </div></div>`;
  d.showModal();
  $('#vClose').onclick = () => d.close();
  $('#vEdit').onclick = () => { d.close(); openEdit(id); };
  $('#vPri').onclick = () => { v.priority = !v.priority; save(); render(); openView(id); };
}
$('#viewDlg').addEventListener('close', () => { $('#viewDlg').innerHTML = ''; }); // 재생 멈춤
$('#viewDlg').addEventListener('click', e => { if (e.target.id === 'viewDlg') e.target.close(); });

/* ---------- 추가·수정 ---------- */
function fillSelect(sel, arr, val) { sel.innerHTML = arr.map(a => `<option ${a === val ? 'selected' : ''}>${esc(a)}</option>`).join(''); }
function openEdit(id) {
  editingId = id || null;
  const v = id ? DB.videos.find(x => x.id === id) : { collection: state.col, topic: state.topic !== 'all' ? state.topic : '미분류', type: state.type !== 'all' ? state.type : DB.types[0] };
  const f = $('#editForm');
  $('#editTitle').textContent = id ? '영상 수정' : '영상 추가';
  fillSelect($('#fCollection'), DB.collections, v.collection);
  fillSelect($('#fTopic'), DB.topics, v.topic || '미분류');
  fillSelect($('#fType'), DB.types, v.type);
  for (const k of ['url', 'title', 'account', 'views', 'likes', 'comments', 'thumb', 'script']) f[k].value = v[k] ?? '';
  f.points.value = (v.points || []).join('\n');
  f.tags.value = (v.tags || []).join(', ');
  f.priority.checked = !!v.priority; f.done.checked = !!v.done;
  $('#delBtn').hidden = !id;
  $('#editDlg').showModal();
}
$('#editForm').addEventListener('submit', e => {
  const f = e.target;
  const n = k => f[k].value === '' ? null : Number(f[k].value);
  const data = {
    url: f.url.value.trim(), title: f.title.value.trim(), account: f.account.value.trim(),
    collection: f.collection.value, topic: f.topic.value, type: f.type.value,
    views: n('views'), likes: n('likes'), comments: n('comments'), thumb: f.thumb.value.trim(),
    script: f.script.value, points: f.points.value.split('\n').map(s => s.trim()).filter(Boolean),
    tags: f.tags.value.split(',').map(s => s.trim()).filter(Boolean),
    priority: f.priority.checked, done: f.done.checked,
  };
  if (editingId) Object.assign(DB.videos.find(x => x.id === editingId), data);
  else DB.videos.push({ id: uid(), addedAt: new Date().toISOString(), ...data });
  save(); render();
});
$('#cancelBtn').onclick = () => $('#editDlg').close();
$('#delBtn').onclick = () => {
  if (!confirm('이 영상을 보관함에서 삭제할까요?')) return;
  DB.videos = DB.videos.filter(x => x.id !== editingId);
  save(); render(); $('#editDlg').close();
};

/* ---------- 내보내기 ---------- */
$('#exportBtn').onclick = () => {
  DB.updated = new Date().toISOString();
  save(DB.updated);
  const blob = new Blob([JSON.stringify(DB, null, 2)], { type: 'application/json' });
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: 'videos.json' });
  a.click(); URL.revokeObjectURL(a.href);
  alert('videos.json을 받았어요.\n저장소의 videos.json을 이 파일로 바꿔 올리면 다른 기기에서도 똑같이 보여요.');
};

/* ---------- 잠금 (가벼운 가림막: 진짜 보안 아님) ---------- */
async function hash(s) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('reflib:' + s));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}
function showLock(msg) { $('#lockMsg').textContent = msg; $('#lock').hidden = false; $('#lockPw').value = ''; $('#lockPw').focus(); }
$('#lockBtn').onclick = () => {
  sessionStorage.removeItem('reflib_open');
  showLock(localStorage.getItem(PW_KEY) ? '비밀번호를 입력하세요' : '처음이에요. 쓸 비밀번호를 정해 입력하세요');
};
$('#lockForm').addEventListener('submit', async e => {
  e.preventDefault();
  const pw = $('#lockPw').value; if (!pw) return;
  const h = await hash(pw), saved = localStorage.getItem(PW_KEY);
  if (!saved) localStorage.setItem(PW_KEY, h);
  else if (saved !== h) return showLock('비밀번호가 달라요');
  sessionStorage.setItem('reflib_open', '1');
  $('#lock').hidden = true;
});

/* ---------- 이벤트 ---------- */
document.addEventListener('click', e => {
  const t = e.target.closest('[data-col],[data-topic],[data-type]');
  if (t) {
    if (t.dataset.col) { state.col = t.dataset.col; state.topic = 'all'; state.type = 'all'; }
    if (t.dataset.topic) state.topic = t.dataset.topic;
    if (t.dataset.type) state.type = t.dataset.type;
    return render();
  }
  if (e.target.closest('[data-stop]')) return;
  const card = e.target.closest('.card'); if (card) openView(card.dataset.id);
});
document.addEventListener('change', e => {
  const id = e.target.dataset && e.target.dataset.done;
  if (id) { DB.videos.find(x => x.id === id).done = e.target.checked; save(); render(); }
});
$('#q').addEventListener('input', e => { state.q = e.target.value; render(); });
$('#statusSel').onchange = e => { state.status = e.target.value; render(); };
$('#sortSel').onchange = e => { state.sort = e.target.value; render(); };
$('#addBtn').onclick = () => openEdit();

load().then(() => {
  if (localStorage.getItem(PW_KEY) && !sessionStorage.getItem('reflib_open')) showLock('비밀번호를 입력하세요');
  render();
});

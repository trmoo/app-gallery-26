/*! 앱 전시회 — 화면 넷(전시장 · 작품 · TV 전시 · 전시 안내) · © 2026 티쳐무 · 모든 권리 보유 */
import data from 'virtual:works';
import { SITE, ROOMS } from './site.js';
import { h, put, qrSvg } from './lib/ui.js';
import './style.css';

const { teacher, works } = data; // teacher = 선생님 미리보기(동의 전 작품까지 보인다)
const app = document.getElementById('app');
const room = id => ROOMS.find(r => r.id === id);
const inOrder = ROOMS.flatMap(r => works.filter(w => w.room === r.id)); // 전시실 차례대로
const state = { room: 'all', q: '', y: 0 };
let leave = () => {}; // 화면을 떠날 때 할 일(타이머·키보드 걷기)

const pic = (w, i = 0, extra = {}) => h('img', { src: `./shots/${w.shots[i][0]}.webp`, alt: `${w.title} 화면. ${w.shots[i][1]}`, decoding: 'async', ...extra });
const mark = w => teacher && !w.consent && h('span', { class: 'wait' }, '동의 전');
// 앱을 여는 길 둘: 눌러서 여는 [직접 써 보기] 와 QR 코드(이것도 누르면 열린다)
const open = (w, extra = {}) => h('a', { class: 'btn main', href: w.url, target: '_blank', rel: 'noopener noreferrer', ...extra }, '직접 써 보기');
const qr = (w, extra = {}) => h('a', { class: 'qrlink', href: w.url, target: '_blank', rel: 'noopener noreferrer', tabindex: '-1', title: '눌러도 열립니다', ...extra }, qrSvg(w.url, `${w.title} 주소 QR 코드`));
const dot = id => h('i', { class: `dot ${id}`, 'aria-hidden': 'true' });

// ───────── 전시장 ─────────
function gallery() {
  const wall = h('div', { class: 'wall' });
  const count = h('p', { class: 'count', role: 'status' });
  const btns = [['all', '전체'], ...ROOMS.map(r => [r.id, r.name])].map(([id, name]) => {
    const n = id === 'all' ? works.length : works.filter(w => w.room === id).length;
    return h('button', { type: 'button', 'data-room': id, disabled: !n, onclick: () => { state.room = id; draw(); } }, id !== 'all' && dot(id), name, h('b', null, String(n)));
  });
  const find = h('input', { type: 'search', placeholder: '작품 이름이나 내용으로 찾기', 'aria-label': '작품 찾기', value: state.q, oninput: e => { state.q = e.target.value; draw(); } });

  function draw() {
    btns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.room === state.room)));
    const q = state.q.trim().toLowerCase().replace(/\s+/g, '');
    const hit = w => (state.room === 'all' || w.room === state.room)
      && (!q || [w.title, w.tag, w.why, ...w.feats.flat(), ...w.tools].join(' ').toLowerCase().replace(/\s+/g, '').includes(q));
    const shown = inOrder.filter(hit);
    count.textContent = q ? `찾은 작품 ${shown.length}점` : '';
    wall.replaceChildren(...ROOMS.map(r => [r, shown.filter(w => w.room === r.id)]).filter(([, list]) => list.length).map(([r, list]) =>
      h('section', { class: 'room', 'aria-label': `제${r.no}전시실 ${r.name}` },
        h('header', null, h('p', null, `제${r.no}전시실`), h('h2', null, dot(r.id), r.name)),
        h('ul', null, list.map(w => h('li', { class: w.url ? 'can' : '' }, h('a', { href: `#/work/${w.id}`, class: 'piece' },
          h('span', { class: 'frame' }, pic(w, 0, { loading: 'lazy', width: 1280, height: 800 })),
          h('span', { class: 'plate' }, h('strong', null, w.title, mark(w)), h('span', null, w.tag), h('small', null, w.by), !w.url && h('small', { class: 'shut' }, `화면으로만 전시${w.closed ? ` (${w.closed[0]})` : ''}`))),
          w.url && open(w, { class: 'open', 'aria-label': `${w.title} 직접 써 보기` })))))));
    if (!shown.length) put(wall, works.length
      ? h('div', { class: 'empty' }, h('p', null, '찾는 작품이 없습니다.'), h('button', { type: 'button', class: 'btn', onclick: () => { state.q = ''; state.room = 'all'; find.value = ''; draw(); } }, '전체 작품 보기'))
      : h('div', { class: 'empty' }, h('p', null, '전시를 준비하고 있습니다. 작품은 만든 학생의 동의를 받은 뒤에 걸립니다.')));
  }
  draw();
  put(app, h('section', { class: 'intro' }, h('h1', null, SITE.title), h('p', null, SITE.sub)),
    works.length ? h('div', { class: 'guide' }, h('div', { class: 'rooms', role: 'group', 'aria-label': '전시실 고르기' }, btns), find) : null, count, wall);
  scrollTo(0, state.y);
  const keep = () => { state.y = scrollY; };
  addEventListener('scroll', keep, { passive: true });
  leave = () => removeEventListener('scroll', keep);
}

// ───────── 작품 화면 ─────────
function work(id) {
  const i = inOrder.findIndex(w => w.id === id);
  if (i < 0) return put(app, h('div', { class: 'empty' }, h('p', null, '이 작품은 지금 전시하고 있지 않습니다.'), h('a', { class: 'btn', href: '#/' }, '전시장으로')));
  const w = inOrder[i]; const r = room(w.room);
  let n = 0;
  const big = pic(w); const cap = h('figcaption', null, w.shots[0][1]);
  const zoom = h('dialog', { class: 'zoom', 'aria-label': '크게 보기', onclick: () => zoom.close() });
  const thumbs = w.shots.length > 1 && h('div', { class: 'thumbs' }, w.shots.map((s, k) => h('button', { type: 'button', 'aria-label': s[1], 'aria-pressed': String(k === 0), onclick: e => {
    n = k; big.src = `./shots/${s[0]}.webp`; big.alt = `${w.title} 화면. ${s[1]}`; cap.textContent = s[1];
    [...e.currentTarget.parentNode.children].forEach((b, m) => b.setAttribute('aria-pressed', String(m === k)));
  } }, pic(w, k, { alt: '' }))));
  const near = (d, label) => { const o = inOrder[(i + d + inOrder.length) % inOrder.length]; return h('a', { href: `#/work/${o.id}` }, h('small', null, label), o.title); };

  put(app, h('article', { class: 'work' },
    h('a', { class: 'back', href: '#/' }, '← 전시장으로'),
    h('div', { class: 'hang' },
      h('figure', null, h('button', { type: 'button', class: 'frame', 'aria-label': '크게 보기', onclick: () => { zoom.replaceChildren(pic(w, n)); zoom.showModal(); } }, big), cap, thumbs),
      h('div', { class: 'label' },
        h('p', { class: 'where' }, dot(r.id), `제${r.no}전시실 ${r.name}`), h('h1', null, w.title, mark(w)), h('p', { class: 'tag' }, w.tag),
        h('dl', { class: 'facts' }, h('div', null, h('dt', null, '만든 학생'), h('dd', null, w.by)), h('div', null, h('dt', null, '쓴 도구'), h('dd', null, w.tools.join(', ')))),
        w.url ? h('div', { class: 'try' }, h('div', null, open(w), h('p', null, '누르면 새 창에서 열립니다. 다른 휴대폰에서 열 때는 QR 코드를 찍으세요.')), qr(w))
          : h('div', { class: 'nolink' }, h('b', null, '이 작품은 화면으로만 전시합니다'), w.closed && h('p', null, w.closed[1])),
        teacher && (w.check || !w.linkOn) && h('div', { class: 'memo' }, h('b', null, '선생님만 보이는 메모'), h('p', null, w.check || '살필 것이 없습니다.'), !w.linkOn && h('p', null, `공개본에서는 [직접 써 보기]와 QR 코드 대신 이 설명이 나옵니다. “${w.closed ? w.closed[1] : '이 작품은 화면으로만 전시합니다'}”`)))),
    h('div', { class: 'story' },
      h('section', null, h('h2', null, w.whyHead || '왜 만들었나'), h('p', null, w.why)),
      w.made && h('section', null, h('h2', null, w.made[0]), h('p', null, w.made[1])),
      h('section', { class: 'wide' }, h('h2', null, '할 수 있는 일'), h('dl', { class: 'feats' }, w.feats.map(([a, b]) => h('div', null, h('dt', null, a), h('dd', null, b))))),
      h('section', null, h('h2', null, '써 보는 법'), h('ol', null, w.how.map(s => h('li', null, s)))),
      w.next && h('section', null, h('h2', null, '다음에 하고 싶은 것'), h('p', null, w.next)),
      w.quote && h('blockquote', { class: 'wide' }, h('p', null, `“${w.quote}”`), h('footer', null, `${w.by} 학생의 소감에서`))),
    inOrder.length > 1 && h('nav', { class: 'near', 'aria-label': '옆 작품' }, near(-1, '이전 작품'), near(1, '다음 작품'))), zoom);
  scrollTo(0, 0);
}

// ───────── TV 전시 ─────────
const SHOW = 16000; // 한 작품을 보여 주는 시간(1000 = 1초)
function tv() {
  if (!inOrder.length) { location.replace('#/'); return; }
  document.body.classList.add('tv-on');
  let i = 0, play = true, timers = [];
  const box = h('div', { class: 'tv' });
  const stage = h('div', { class: 'stage' }); const bar = h('div', { class: 'bar' }); const no = h('span', { class: 'no' });
  const pause = h('button', { type: 'button', onclick: () => { play = !play; draw(); } });
  const go = d => { i = (i + d + inOrder.length) % inOrder.length; draw(); };
  const full = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())?.catch?.(() => {});
  const hold = () => setTimeout(() => { play = false; draw(); }); // 앱을 써 보는 동안 다른 작품으로 넘어가지 않게 멈춘다
  function draw() {
    timers.forEach(clearTimeout); timers = [];
    const w = inOrder[i]; const r = room(w.room);
    const imgs = w.shots.map((s, k) => pic(w, k, { class: k ? '' : 'on' }));
    stage.replaceChildren(h('div', { class: 'spot' }, h('div', { class: 'frame' }, imgs)),
      h('div', { class: 'talk' }, h('p', { class: 'where' }, dot(r.id), `제${r.no}전시실 ${r.name}`), h('h1', null, w.title), h('p', { class: 'tag' }, w.tag),
        h('ul', null, w.feats.slice(0, 3).map(f => h('li', null, f[0]))), h('p', { class: 'by' }, `${w.by} 학생`),
        !w.url && h('p', { class: 'shut' }, w.closed ? w.closed[1] : '이 작품은 화면으로만 전시합니다.'),
        w.url && h('div', { class: 'scan' }, qr(w, { onclick: hold }), h('div', null, open(w, { onclick: hold }), h('p', null, '버튼을 누르거나 휴대폰으로 QR 코드를 찍으세요')))));
    no.textContent = `${i + 1} / ${inOrder.length}`;
    pause.textContent = play ? '멈추기' : '이어 보기';
    bar.replaceChildren(h('i', { style: `animation-duration:${SHOW}ms`, class: play ? 'run' : '' }));
    if (play) timers.push(setTimeout(() => go(1), SHOW));
    if (imgs.length > 1) timers.push(setTimeout(() => { imgs[0].className = ''; imgs[1].className = 'on'; }, SHOW / 2));
  }
  const key = e => {
    if (e.target.closest?.('button,a') && (e.key === ' ' || e.key === 'Enter')) return; // 단추 위에서는 단추가 받는다
    if (e.key === 'ArrowRight' || e.key === 'PageDown') go(1);
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp') go(-1);
    else if (e.key === ' ') { e.preventDefault(); pause.click(); }
    else if (e.key === 'f' || e.key === 'F') full();
    else if (e.key === 'Escape' && !document.fullscreenElement) location.hash = '#/';
  };
  addEventListener('keydown', key);
  leave = () => { timers.forEach(clearTimeout); removeEventListener('keydown', key); document.body.classList.remove('tv-on'); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); };
  put(box, stage, h('div', { class: 'ctrl' }, h('b', null, SITE.title), no, h('span', { class: 'sp' }),
    h('button', { type: 'button', onclick: () => go(-1) }, '이전'), pause, h('button', { type: 'button', onclick: () => go(1) }, '다음'), h('button', { type: 'button', onclick: full }, '전체 화면'), h('a', { href: '#/' }, '나가기')), bar);
  put(app, box); draw();
}

// ───────── 전시 안내 ─────────
function about() {
  const sec = (t, ...p) => h('section', null, h('h2', null, t), p.map(x => (typeof x === 'string' ? h('p', null, x) : x)));
  put(app, h('article', { class: 'about' }, h('h1', null, '전시 안내'),
    sec('어떤 전시인가요', `고등학교 정보 수업의 앱 제작 프로젝트에서 나온 작품입니다. 학생들은 불편한 점을 찾아 앱을 기획하고, 인공지능 도구와 함께 만들고, 직접 시험하며 고쳤습니다.`, '작품 소개 글은 학생이 낸 보고서를 바탕으로 다듬었고, 소감은 학생이 쓴 문장을 맞춤법만 고쳐 실었습니다.'),
    sec('작품은 만든 학생의 것입니다', '전시한 앱과 화면 그림의 권리는 만든 학생에게 있습니다. 학생의 허락 없이 옮기거나 고쳐 쓰거나 팔 수 없습니다.', '전시에 동의한 작품만 걸고, 이름은 일부를 가리거나 학생이 고른 별명으로 적습니다.'),
    sec('작품을 써 볼 때', '작품은 학생이 배우며 만든 것이라 틀린 결과가 나오거나 멈출 수 있습니다. 건강, 돈, 안전에 관한 판단에는 쓰지 마세요.', '작품은 이 전시장 밖의 주소에서 열립니다. 이름, 전화번호, 평소 쓰는 비밀번호는 적지 마세요.'),
    sec('작품을 내리고 싶을 때', '만든 학생이나 보호자가 원하면 언제든 내립니다. 정보 선생님께 말하거나 아래 주소로 알려 주세요.', h('p', null, h('a', { href: `mailto:${SITE.contact}` }, SITE.contact))),
    sec('교실에서 틀어 두기', h('p', null, h('a', { href: '#/tv' }, 'TV 전시'), '를 열면 작품이 저절로 넘어갑니다. 키보드 화살표로 넘기고, 스페이스바로 멈추고, F로 전체 화면을 켭니다.'))));
  scrollTo(0, 0);
}

// ───────── 길 찾기 ─────────
function route() {
  leave(); leave = () => {};
  app.replaceChildren();
  const [, page, id] = location.hash.split('/');
  const name = { work: 'work', tv: 'tv', about: 'about' }[page] || '';
  document.querySelectorAll('.top nav a').forEach(a => a.toggleAttribute('aria-current', a.hash === `#/${name}`));
  ({ work: () => work(decodeURIComponent(id || '')), tv, about }[name] || gallery)();
  const t = name === 'work' ? inOrder.find(w => w.id === id)?.title : { tv: 'TV 전시', about: '전시 안내' }[name];
  document.title = t ? `${t} | ${SITE.title}` : `${SITE.title} | ${SITE.year} 학생 앱 전시회`;
}
if (teacher) document.body.prepend(h('p', { class: 'teacher' }, h('b', null, '선생님 미리보기'), ` 동의 전 작품까지 모두 보입니다. 지금 공개본에 나갈 작품은 ${works.filter(w => w.consent).length}점입니다. 이 화면은 학생에게 나눠 주지 마세요.`));
addEventListener('hashchange', route);
route();

/*! 앱 전시회 — 진짜 크롬으로 열어 보는 점검 · © 2026 티쳐무 · 모든 권리 보유 */
// node tools/check-browser.mjs [폴더=선생님-미리보기] [화면사진을 둘 폴더]
// 파일을 더블클릭한 것처럼(file://) 열어 모든 화면을 세 크기로 살핀다.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

// 화면 크기 셋과 「눌러 보기」를 따로따로 동시에 돌린다 (PART 가 없으면 넷을 띄우고 기다린다)
if (!process.env.PART) {
  const codes = await Promise.all(['0', '1', '2', 'click'].map(PART => new Promise(r => spawn(process.execPath, [fileURLToPath(import.meta.url), ...process.argv.slice(2)], { env: { ...process.env, PART }, stdio: 'inherit' }).on('exit', r))));
  process.exit(codes.some(Boolean) ? 1 : 0);
}
const PART = process.env.PART;

const dir = process.argv[2] || '선생님-미리보기';
const snap = process.argv[3];
const base = pathToFileURL(path.resolve(dir, 'index.html')).href;
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true, protocolTimeout: 30000,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'galchk-')),
  args: ['--lang=ko-KR', '--no-first-run', ...(process.platform === 'linux' ? ['--no-sandbox'] : [])],
});
const bad = []; let n = 0;
const ok = (v, m) => { n++; if (!v) bad.push(m); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const page = await browser.newPage();
const outside = new Set();
page.on('pageerror', e => bad.push('화면 오류: ' + e.message));
page.on('console', m => m.type() === 'error' && !/fonts|jsdelivr/.test(m.location().url || '') && bad.push('콘솔 오류: ' + m.text()));
page.on('request', r => { if (/^https?:/.test(r.url())) outside.add(new URL(r.url()).host); });
// 저절로 넘어가는 것을 빨리 보려고 시계를 20배로 돌린다
await page.evaluateOnNewDocument(() => { const t = window.setTimeout; window.setTimeout = (f, ms, ...a) => t(f, (ms || 0) / 20, ...a); });

const shot = async name => { if (snap) { fs.mkdirSync(snap, { recursive: true }); await page.screenshot({ path: path.join(snap, name + '.png') }); } };
const go = async hash => {
  await page.evaluate(h => { location.hash = h; }, hash); await sleep(60);
  await page.evaluate(() => Promise.all([...document.images].filter(i => i.loading !== 'lazy').map(i => i.decode().catch(() => {}))));
};
const look = async where => {
  const r = await page.evaluate(() => {
    const W = document.documentElement.clientWidth;
    return {
      over: document.documentElement.scrollWidth - W,
      out: [...document.querySelectorAll('main *')].filter(e => { const b = e.getBoundingClientRect(); return b.width && (b.right > W + 1 || b.left < -1); }).slice(0, 3).map(e => `${e.tagName}.${e.className}`),
      cut: [...document.querySelectorAll('h1,h2,p,strong,button,dd,dt,a')].filter(e => e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== 'inline').slice(0, 3).map(e => e.textContent.slice(0, 20)),
      broken: [...document.images].filter(i => i.complete && !i.naturalWidth).map(i => i.src),
      text: document.body.innerText,
    };
  });
  ok(r.over <= 0, `${where}: 옆으로 ${r.over}px 넘침`);
  ok(!r.out.length, `${where}: 화면 밖 ${r.out}`);
  ok(!r.cut.length, `${where}: 글이 잘림 ${r.cut}`);
  ok(!r.broken.length, `${where}: 깨진 그림 ${r.broken}`);
  ok(!/\bnull\b|undefined|\[object/.test(r.text), `${where}: 이상한 글자`);
  return r.text;
};
const clickText = t => page.evaluate(t => [...document.querySelectorAll('.ctrl button')].find(x => x.textContent === t).click(), t);

let ids = [];
for (const [w, h] of [[1280, 800], [1920, 1080], [390, 844]].filter((_, i) => String(i) === PART)) {
  await page.setViewport({ width: w, height: h, isMobile: w < 500, hasTouch: w < 500 });
  await page.goto(base, { waitUntil: 'load' }); await page.evaluate(() => document.fonts.ready);
  ids = await page.$$eval('.piece', a => a.map(e => e.hash.split('/')[2]));
  await look(`전시장 ${w}`); await shot(`gallery-${w}`);
  // [직접 써 보기] 는 전시장 · 작품 화면 · TV 전시 세 곳에서 같은 주소를 열어야 한다
  const links = sel => page.$$eval(sel, a => a.map(e => (e.target === '_blank' && /noopener/.test(e.rel) ? e.href : '새 창이 아님')));
  const card = Object.fromEntries(await page.$$eval('.room li', l => l.map(e => [e.querySelector('.piece').hash.split('/')[2], [...e.querySelectorAll('.open')].map(a => a.href)])));
  ok((await links('.open')).every(u => u.startsWith('https://')), '전시장 버튼');
  if (ids.length) {
    await page.evaluate(() => scrollTo(0, 900)); await sleep(250); await shot(`gallery-${w}-b`);
    for (const id of ids) {
      await go('#/work/' + id);
      const t = await look(`${id} ${w}`); ok(t.includes('할 수 있는 일') && t.includes('써 보는 법'), `${id}: 내용이 없다`);
      const want = card[id].flatMap(u => [u, u]).join(); ok((await links('.try a')).join() === want, `${id}: 작품 화면의 버튼·QR 주소`);
      ok(card[id].length || (await page.$eval('.nolink', e => e.innerText)).includes('화면으로만 전시'), `${id}: 링크를 열지 않은 까닭`);
      if (id === ids[0]) await shot(`work-${w}`);
    }
    await go('#/tv');
    for (const id of ids) {
      const b = await page.evaluate(() => {
        const s = document.querySelector('.stage').getBoundingClientRect();
        const k = [...document.querySelectorAll('.talk > *, .spot .frame')].map(e => e.getBoundingClientRect());
        return { top: Math.min(...k.map(r => r.top)), over: Math.max(...k.map(r => r.bottom)) - s.bottom };
      });
      if (w > 900) ok(b.top >= 0 && b.over <= 1, `TV ${id} ${w}: 위 ${Math.round(b.top)}, 아래로 ${Math.round(b.over)}px 넘침`);
      ok((await links('.scan a')).join() === card[id].flatMap(u => [u, u]).join(), `${id}: TV 의 버튼·QR 주소`);
      await look(`TV ${id} ${w}`); await clickText('다음');
    }
    await sleep(100); await shot(`tv-${w}`);
  }
  await go('#/about'); await look(`안내 ${w}`); await shot(`about-${w}`);
}

// 눌러 보기
if (PART === 'click') {
await page.setViewport({ width: 1280, height: 800 });
await page.goto(base, { waitUntil: 'load' });
ids = await page.$$eval('.piece', a => a.map(e => e.hash.split('/')[2]));
await go('#/work/none'); ok((await look('없는 작품')).includes('전시하고 있지 않습니다'), '없는 작품 안내');
await go('#/');
if (ids.length) {
  const count = () => page.$$eval('.piece', x => x.length);
  await page.click('.rooms button:not([data-room=all]):not(:disabled)');
  ok(await count() > 0 && await count() <= ids.length, '전시실 고르기');
  await page.click('[data-room=all]'); await page.type('.guide input', '없을법한낱말');
  ok(await page.$('.empty button'), '못 찾았을 때');
  await page.click('.empty button'); ok(await count() === ids.length, '전체 보기');
  await page.evaluate(() => scrollTo(0, 700)); await sleep(150);
  await page.evaluate(() => { const p = document.querySelectorAll('.piece'); p[2 % p.length].click(); }); await sleep(100);
  ok(await page.evaluate(() => scrollY) === 0, '작품 화면은 맨 위부터');
  await page.click('.back'); await sleep(150);
  const y = await page.evaluate(() => [scrollY, document.documentElement.scrollHeight - innerHeight]);
  ok(Math.abs(y[0] - Math.min(700, y[1])) < 5, `돌아오면 보던 자리 (${y})`);
  await go('#/work/' + ids[0]); await page.click('.hang .frame'); ok(await page.$('dialog[open] img'), '크게 보기');
  await page.click('dialog[open]'); ok(!(await page.$('dialog[open]')), '크게 보기 닫기');
  await go('#/tv');
  const no = () => page.$eval('.no', e => e.textContent);
  if (ids.length > 1) {
    const one = await no(); await sleep(950); ok(await no() !== one, 'TV 저절로 넘어가기');
    await page.keyboard.press(' '); const s = await no(); await sleep(950); ok(await no() === s, 'TV 멈추기');
    await page.keyboard.press('ArrowRight'); ok(await no() !== s, 'TV 화살표');
    for (let k = 0; k < ids.length && !(await page.$('.scan .btn')); k++) await page.keyboard.press('ArrowRight');
    if (await page.$('.scan .btn')) { // 앱을 열면 넘어가기가 멈춘다 (점검에서는 학생 앱을 실제로 열지 않는다)
      await page.keyboard.press(' '); const at = await no();
      await page.evaluate(() => { const a = document.querySelector('.scan .btn'); a.addEventListener('click', e => e.preventDefault()); a.click(); });
      await sleep(950); ok(await no() === at, 'TV 에서 앱을 열면 멈추기'); ok(await page.$$eval('.ctrl button', b => b.some(x => x.textContent === '이어 보기')), 'TV 이어 보기 단추');
    }
  }
  await page.keyboard.press('Escape'); await sleep(100);
  ok(await page.$('.intro') && !(await page.$('.tv-on')), 'TV 나가기');
}
}
for (const h of outside) ok(['fonts.googleapis.com', 'fonts.gstatic.com', 'cdn.jsdelivr.net'].includes(h), `글꼴 말고 바깥에 접속한다: ${h}`);
await browser.close();
if (bad.length) { console.error(`✘ 브라우저 점검 ${bad.length}곳\n  ` + [...new Set(bad)].slice(0, 30).join('\n  ')); process.exit(1); }
console.log(`✔ 브라우저 점검(${{ 0: '1280', 1: '1920', 2: '휴대폰', click: '눌러 보기' }[PART]}) ${n}가지 통과, 작품 ${ids.length}점`);

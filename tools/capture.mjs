/*! 앱 전시회 — 작품 화면 찍는 도구 · © 2026 티쳐무 · 모든 권리 보유 */
// 로그인하지 않은 새 크롬으로 작품을 열어 화면을 찍는다. (누구나 열 수 있는 작품인지도 함께 확인된다)
//
//   node tools/capture.mjs              모든 작품
//   node tools/capture.mjs orbit ship   고른 작품만 (id)
//   node tools/capture.mjs --first      동작 없이 첫 화면만 (works/_first/)
//
// 찍을 차례는 works/targets.mjs 에 있다. 결과는 works/site/shots/<id>-<n>.webp
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import puppeteer from 'puppeteer-core';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'; // ⚠ Edge 는 puppeteer 로 뜨지 않는다
const args = process.argv.slice(2);
const FIRST = args.includes('--first');
const ids = args.filter(a => !a.startsWith('--'));
const OUT = path.join(ROOT, 'works', 'site', FIRST ? '../_first' : 'shots');
fs.mkdirSync(OUT, { recursive: true });

const { targets } = await import(pathToFileURL(path.join(ROOT, 'works', 'targets.mjs')));
const list = targets.filter(t => !ids.length || ids.includes(t.id));
const sleep = ms => new Promise(r => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  protocolTimeout: 30000,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'gallery-')),
  args: ['--lang=ko-KR', '--hide-scrollbars', '--no-first-run',
    // 앱 안의 창(iframe)을 따로 떼지 않게 한다 — 떼면 화면이 일부만 찍히고 단추도 안 눌린다
    '--disable-site-isolation-trials', '--disable-features=IsolateOrigins,site-per-process',
    '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', // 3차원 화면
    '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream',            // 가짜 카메라
    ...(process.env.FAKE_CAM ? ['--use-file-for-fake-video-capture=' + process.env.FAKE_CAM] : [])],
});

// 앱스 스크립트·구글 사이트는 앱이 여러 겹의 창(iframe) 안에 있다. 조건에 맞는 창을 찾아 준다.
async function frameWith(page, sel, ms = 25000) {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(400))
    for (const f of page.frames().slice().reverse())
      if (await f.$(sel).catch(() => null)) return f;
  throw new Error('앱 창을 찾지 못함: ' + sel);
}
// 보이는 글자로 단추 찾아 누르기 (글자가 가장 짧고, 같으면 가장 안쪽 것)
async function clickText(f, text) {
  const ok = await f.evaluate(t => {
    const els = [...document.querySelectorAll('button,a,[role=tab],[role=button],label,summary,li,span,div,input[type=button],input[type=submit]')]
      .filter(e => e.getClientRects().length && (e.innerText || e.value || '').trim().includes(t))
      .reverse().sort((a, b) => (a.innerText || a.value).length - (b.innerText || b.value).length);
    if (!els.length) return false;
    els[0].scrollIntoView({ block: 'center' }); els[0].click(); return true;
  }, text);
  if (!ok) throw new Error(`글자 「${text}」 를 찾지 못함`);
}

let fail = 0;
async function one(t) {
  const page = await browser.newPage();
  page.on('dialog', d => d.accept().catch(() => {}));
  const V = { width: 1280, height: 800, deviceScaleFactor: 1.25, ...(t.view || {}) };
  let n = 0;
  const shot = async (o = {}) => {
    const name = `${t.id}-${++n}.webp`;
    await page.screenshot({ path: path.join(OUT, name), type: 'webp', quality: 82, ...o });
    console.log('✔', name);
  };
  try {
    await page.setViewport(V);
    await page.goto(t.url, { waitUntil: 'load', timeout: 25000 }).catch(e => { if (!/timeout/i.test(e.message)) throw e; });
    await page.waitForNetworkIdle({ idleTime: 500, concurrency: 2, timeout: 6000 }).catch(() => {});
    await sleep(t.settle ?? 1500);
    if (/accounts\.google/.test(page.url())) throw new Error('로그인이 필요함');
    if (FIRST || !t.run) await shot();
    else await t.run({ page, sleep, shot, frame: s => frameWith(page, s), clickText });
  } catch (e) { fail++; console.error('✘', t.id, e.message.split('\n')[0]); await page.screenshot({ path: path.join(OUT, `_실패-${t.id}.png`) }).catch(() => {}); }
  finally { await page.close(); }
}
// 한 크롬에서는 하나씩 찍는다 — 뒤에 가려진 탭은 그려지지 않아 사진이 멈춘다.
// 빨리 찍으려면 작품을 나눠 이 도구를 여러 개 띄운다.
for (const t of list) await one(t);
await browser.close();
process.exit(fail ? 1 : 0);

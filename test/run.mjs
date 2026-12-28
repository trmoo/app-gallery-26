/*! 앱 전시회 — 시험 · © 2026 티쳐무 · 모든 권리 보유 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { decode, parseCsv, yes, readLedger, buildLists } from '../tools/lib/ledger.mjs';
import { sync } from '../tools/sync.mjs';
import { ROOMS } from '../src/site.js';
import { encodeQR } from '../src/lib/qr.js';

let n = 0;
const ok = (v, m) => { assert.ok(v, m); n++; }; const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };
const HEAD = '작품번호,학번,이름,작품,전시 동의,링크 공개 동의,보일 이름,살필 것';
const W = id => ({ id, room: 'life', title: '앱 ' + id, tag: 't', why: '까닭 ' + id, feats: [['a', 'b']], made: ['x', 'y'], next: '', how: ['1'], quote: 'q', tools: ['HTML'], url: `https://example.com/${id}`, shots: [[id + '-1', '설명']] });
const book = (...r) => readLedger(Buffer.from([HEAD, ...r].join('\r\n')));

// ① 동의 표시 — 빈칸과 모르는 글자는 언제나 「안 함」
for (const v of ['O', 'o', 'ㅇ', '○', '예', '동의', 'Y', '1', ' O ']) ok(yes(v), v);
for (const v of ['', ' ', '0', 'X', 'x', '아니요', '미동의', '동의 안 함', '?', '확인 중', undefined, null]) ok(!yes(v), String(v));

// ② 대장 읽기 — UTF-8, 한국어 윈도우 방식, 따옴표, 탭
eq(decode(Buffer.from('\uFEFF학번', 'utf8')), '학번'); eq(decode(Buffer.from([0xc7, 0xd0, 0xb9, 0xf8])), '학번');
eq(parseCsv('a,"b, ""c""",d\r\n\r\n1,2,3'), [['a', 'b, "c"', 'd'], ['1', '2', '3']]); eq(parseCsv('a\tb\n1\t2'), [['a', 'b'], ['1', '2']]);
assert.throws(() => readLedger(Buffer.from('학번,이름\n1,2')), /전시 동의/); n++;

// ③ 공개 목록 — 동의한 작품만, 링크는 따로
const L = buildLists([W('a'), W('b'), W('c'), W('d'), W('e')], book('a,99901,홍길동,,O,O,홍**,', 'b,99902,김철수,,O,,별명,', 'c,99903,이영희,,,O,이**,', 'd,99904,박민수,,O,O,민수,메모'));
eq(L.open.map(w => w.id), ['a', 'b', 'd']); eq(L.open.map(w => w.url), ['https://example.com/a', undefined, 'https://example.com/d']);
const S = buildLists([{ ...W('a'), closed: ['짧게', '길게'] }, { ...W('b'), closed: ['짧게', '길게'] }], book('a,99901,홍길동,,O,O,,', 'b,99902,김철수,,O,,,')).open;
eq(S.map(w => [!!w.url, !!w.closed]), [[true, false], [false, true]], '까닭은 링크를 열지 않은 작품에만 붙는다');
eq(L.open.map(w => w.by), ['홍**', '별명', '박**'], '보일 이름에 실명이 있으면 가린다');
for (const w of L.open) for (const k of ['consent', 'linkOn', 'check', 'sid', 'name']) ok(!(k in w), `공개 목록에 ${k}`);
ok(L.warn.some(m => m.includes('앱 e')) && L.warn.some(m => m.includes('앱 c')) && L.warn.some(m => m.includes('메모')));
eq(buildLists([W('a')], book('a,99901,홍길동,,O,,,', 'a,99901,홍길동,,,,,')).open.length, 0, '같은 작품이 두 줄이면 내보내지 않는다');

ok(buildLists([W('a')], book('a,99901,홍길동,,O,,,', 'z,99909,최가나,,,,,')).warn.some(m => m.includes('「z」')), '글에 없는 줄은 알린다');
for (const c of ['', 'O']) { const r = buildLists([W('a')], book('a,99901,홍길동,,O,,,', `z,99909,최가나,,${c},${c},,`), [W('z')]); eq([r.all.length, r.open.length, r.warn.length], [1, 1, 0], '뺀 작품은 동의 표시가 있어도 나가지 않는다'); }

// ④ 옮기기 — 동의를 거두면 글과 그림이 함께 사라진다
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'gal-test-')); fs.mkdirSync(path.join(T, 'works/site/shots'), { recursive: true });
fs.writeFileSync(path.join(T, 'works/source.mjs'), `export const works = ${JSON.stringify([W('a'), W('b')])}`);
for (const i of ['a', 'b']) fs.writeFileSync(path.join(T, `works/site/shots/${i}-1.webp`), i);
const put = async s => { fs.writeFileSync(path.join(T, 'works/동의대장.csv'), [HEAD, ...s].join('\n')); await sync(T, () => {}); return [fs.readdirSync(path.join(T, 'public/shots')), fs.readFileSync(path.join(T, 'src/data/works.public.json'), 'utf8')]; };
let [f, j] = await put(['a,99901,홍길동,,O,O,,', 'b,99902,김철수,,,,,']); eq(f, ['a-1.webp']); ok(j.includes('앱 a') && !j.includes('앱 b') && !j.includes('홍길동'));
[f, j] = await put(['a,99901,홍길동,,,,,', 'b,99902,김철수,,,,,']); eq(f, []); eq(j, '[]\n');
fs.rmSync(T, { recursive: true });

// ⑤ 공개 자료와 작품 글의 꼴
const lists = [JSON.parse(fs.readFileSync('src/data/works.public.json', 'utf8'))];
if (fs.existsSync('works/source.mjs')) lists.push((await import('../works/source.mjs')).works);
for (const list of lists) {
  eq(new Set(list.map(w => w.id)).size, list.length);
  for (const w of list) {
    ok(/^[a-z-]+$/.test(w.id), w.id); ok(ROOMS.some(r => r.id === w.room), w.id); ok(w.feats.length >= 1 && w.how.length >= 1 && w.shots.length >= 1 && (!w.made || w.made.length === 2), w.id);
    for (const s of [w.title, w.tag, w.why, w.quote ?? '소감 없음', w.whyHead ?? '왜 만들었나', ...(w.made ?? []), ...w.how, ...w.feats.flat()]) ok(typeof s === 'string' && s.trim().length > 1, `${w.id} 빈 글`);
    ok(!/(?<!\d)[12]\d{4}(?!\d)/.test(JSON.stringify({ ...w, url: '' })), `${w.id} 학번처럼 보이는 숫자`);
    if (w.closed) ok(w.closed.length === 2 && w.closed[0].length <= 14 && /다\.$/.test(w.closed[1]), `${w.id} 링크를 열지 않은 까닭`);
    if (w.url) { ok(/^https:\/\//.test(w.url), w.id); const q = encodeQR(w.url, { ecl: 'M' }); ok(q.size >= 21 && q.version <= 12, `${w.id} QR 이 너무 촘촘하다`); }
  }
}
console.log(`✔ 시험 ${n}가지 통과`);

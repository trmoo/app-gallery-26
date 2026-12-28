/*! 앱 전시회 — 빌드 결과 점검 · © 2026 티쳐무 · 모든 권리 보유 */
// 가장 중요한 일: 동의하지 않은 작품과 학생 실명·학번이 공개본에 새지 않았는지 본다.
import fs from 'node:fs';
import { readLedger, buildLists } from './lib/ledger.mjs';

const teacher = process.argv.includes('--teacher');
const dir = teacher ? '선생님-미리보기' : 'dist';
const html = fs.readFileSync(`${dir}/index.html`, 'utf8');
const shots = fs.existsSync(`${dir}/shots`) ? fs.readdirSync(`${dir}/shots`) : [];
const bad = [];
const must = (ok, msg) => { if (!ok) bad.push(msg); };

must(html.length > 20000, '파일이 너무 작다');
must(html.includes('학교 수업 목적으로만 이용해 주세요. 무단 배포 및 상업적 이용을 금합니다.\n */'), '스크립트 배너의 둘째 줄이 없다');
must(html.includes('전시한 앱의 권리는 만든 학생에게 있습니다.'), '푸터의 저작권 문구가 없다');
must(!/src="\/src\/main\.js"/.test(html), '개발용 껍데기다');
must(!/<script[^>]+src=/.test(html), '바깥 스크립트를 부른다');
must(/"?teacher"?:\s*(!0|true)/.test(html) === teacher, '선생님용과 공개용이 뒤바뀌었다');
const listed = teacher ? JSON.parse(fs.readFileSync('works/works.all.json', 'utf8')) : JSON.parse(fs.readFileSync('src/data/works.public.json', 'utf8'));
for (const w of listed) for (const [f] of w.shots) must(shots.includes(f + '.webp'), `그림이 없다: ${f}`);
if (!teacher) must(shots.length === listed.flatMap(w => w.shots).length, `목록에 없는 그림이 섞였다 (${shots.length}장)`);

if (fs.existsSync('works')) {
  const ledger = readLedger(fs.readFileSync('works/동의대장.csv'));
  const { works, removed = [] } = await import('../works/source.mjs');
  const { all } = buildLists(works, ledger, removed);
  for (const l of ledger) for (const s of [l.sid, l.name]) must(!html.includes(s), `실명이나 학번이 들어 있다 (${l.id})`);
  for (const w of removed) for (const s of [w.title, w.why, w.quote, w.url, w.shots[0][0]]) must(!html.includes(s) && !shots.includes(s + '.webp'), `전시에서 뺀 작품이 들어 있다: ${w.id}`);
  if (!teacher) for (const w of all) {
    if (!w.consent) for (const s of [w.title, w.why, w.quote, w.shots[0][0]].filter(Boolean)) must(!html.includes(s) && !shots.includes(s + '.webp'), `동의 전 작품이 새었다: ${w.id}`);
    if (!w.linkOn) must(!html.includes(w.url), `공개하지 않기로 한 주소가 들어 있다: ${w.id}`);
    if (w.consent) must(html.includes(w.title), `동의한 작품이 빠졌다: ${w.id}`);
  }
}
if (bad.length) { console.error('✘ 빌드 점검 실패\n  ' + [...new Set(bad)].join('\n  ')); process.exit(1); }
console.log(`✔ ${dir}/index.html ${(Buffer.byteLength(html) / 1024).toFixed(0)}KB · 작품 ${listed.length}점 · 그림 ${shots.length}장`);

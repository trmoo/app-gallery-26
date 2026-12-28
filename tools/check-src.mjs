/*! 앱 전시회 — 소스 점검 · © 2026 티쳐무 · 모든 권리 보유 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { readLedger } from './lib/ledger.mjs';

const bad = [];
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => (['node_modules', 'dist', 'works', '선생님-미리보기', '.git', '.vite', '.claude'].includes(e.name) ? [] : e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const files = walk('.');
const secret = fs.existsSync('works/동의대장.csv') ? readLedger(fs.readFileSync('works/동의대장.csv')) : [];
for (const f of files) {
  if (/\.(webp|png)$/.test(f)) continue;
  const t = fs.readFileSync(f, 'utf8');
  if (/\.(m?js|css|html|py)$/.test(f) && !/© 2026 티쳐무/.test(t.slice(0, 400))) bad.push(`${f}: 머리에 저작권 표시가 없다`);
  if (/\.m?js$/.test(f)) {
    try { execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' }); } catch (e) { bad.push(`${f}: 문법 오류 ${String(e.stderr).split('\n')[4] || ''}`); }
    if (f.startsWith('src')) { if (/(?<![.\w])(alert|confirm|prompt)\(/.test(t)) bad.push(`${f}: 브라우저 기본 창을 쓴다`); if (/innerHTML|document\.write/.test(t)) bad.push(`${f}: 글을 태그로 넣는다`); }
  }
  // 저장소에 올라갈 파일에 학생 실명·학번이 없어야 한다 (CLAUDE.md 는 올리지 않지만 함께 본다)
  for (const l of secret) if (t.includes(l.name) || new RegExp(`(?<!\\d)${l.sid}(?!\\d)`).test(t)) bad.push(`${f}: 학생 실명이나 학번이 들어 있다`);
}
const ig = fs.readFileSync('.gitignore', 'utf8');
for (const s of ['works/', '선생님-미리보기/', 'CLAUDE.md', 'node_modules/', 'dist/']) if (!ig.split(/\r?\n/).includes(s)) bad.push(`.gitignore 에 ${s} 가 없다`);
if (bad.length) { console.error('✘ 소스 점검 실패\n  ' + [...new Set(bad)].join('\n  ')); process.exit(1); }
console.log(`✔ 소스 점검 ${files.length}개 파일`);

/*! 앱 전시회 — 동의한 작품만 공개 자료로 옮기는 도구 · © 2026 티쳐무 · 모든 권리 보유 */
// works/(이 컴퓨터에만 있음) → src/data/works.public.json · public/shots/ (저장소에 올라감)
// 동의를 거두면 다음에 돌릴 때 글과 그림이 함께 빠진다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readLedger, buildLists } from './lib/ledger.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export async function sync(root = ROOT, log = console.log) {
  const W = path.join(root, 'works');
  if (!fs.existsSync(W)) { log('works/ 폴더가 없어 저장소에 있는 공개 자료를 그대로 씁니다.'); return null; }
  const { works, removed = [] } = await import(pathToFileURL(path.join(W, 'source.mjs')) + `?t=${Date.now()}`);
  const lists = buildLists(works, readLedger(fs.readFileSync(path.join(W, '동의대장.csv'))), removed);
  const json = v => JSON.stringify(v, null, 1) + '\n';
  fs.writeFileSync(path.join(W, 'works.all.json'), json(lists.all));
  fs.mkdirSync(path.join(root, 'src/data'), { recursive: true });
  fs.writeFileSync(path.join(root, 'src/data/works.public.json'), json(lists.open));
  const out = path.join(root, 'public/shots'); fs.mkdirSync(out, { recursive: true });
  const want = new Set(lists.open.flatMap(w => w.shots.map(s => s[0] + '.webp')));
  for (const f of fs.readdirSync(out)) if (f.endsWith('.webp') && !want.has(f)) fs.unlinkSync(path.join(out, f));
  for (const f of want) fs.copyFileSync(path.join(W, 'site/shots', f), path.join(out, f));
  log(`작품 ${lists.all.length}점 가운데 동의한 ${lists.open.length}점을 공개 자료로 옮겼습니다. (링크까지 공개 ${lists.open.filter(w => w.url).length}점)`);
  lists.warn.forEach(m => log('  ⚠ ' + m));
  return lists;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await sync();

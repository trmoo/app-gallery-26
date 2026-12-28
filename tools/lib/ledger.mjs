/*! 앱 전시회 — 동의 대장 읽기 · © 2026 티쳐무 · 모든 권리 보유 */
// 규칙 하나: 「전시 동의」 칸에 동의 표시가 있는 작품만 공개본에 나간다. 빈칸·모르는 글자는 모두 「동의 안 함」 이다.

// 한셀·엑셀이 CSV 로 다시 저장하면 글자 방식(인코딩)이 바뀌기도 한다. UTF-8 로 못 읽으면 한국어 윈도우 방식으로 읽는다.
export function decode(buf) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(buf).replace(/^\uFEFF/, ''); }
  catch { return new TextDecoder('euc-kr').decode(buf); }
}
export function parseCsv(text) {
  const rows = [[]]; let cell = '', q = false;
  const sep = text.split(/\r?\n/, 1)[0].includes('\t') ? '\t' : ',';
  const end = () => { rows.at(-1).push(cell.trim()); cell = ''; };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { cell += c; i++; } else if (c === '"') q = false; else cell += c; }
    else if (c === '"') q = true;
    else if (c === sep) end();
    else if (c === '\n') { end(); rows.push([]); }
    else if (c !== '\r') cell += c;
  }
  end();
  return rows.filter(r => r.some(Boolean));
}
export const yes = v => /^(o|ㅇ|○|◯|y|yes|예|네|동의|동의함|v|✓|✔|1)$/i.test(String(v || '').trim());

const COLS = { id: '작품번호', sid: '학번', name: '이름', title: '작품', consent: '전시 동의', link: '링크 공개 동의', by: '보일 이름', check: '살필 것' };
export function readLedger(buf) {
  const [head, ...rows] = parseCsv(decode(buf));
  const at = Object.fromEntries(Object.entries(COLS).map(([k, t]) => [k, head.findIndex(c => c.replace(/\s/g, '') === t.replace(/\s/g, ''))]));
  const lost = Object.entries(at).filter(([, i]) => i < 0).map(([k]) => COLS[k]);
  if (lost.length) throw new Error(`동의대장.csv 첫 줄에 「${lost.join('」, 「')}」 칸이 없습니다.`);
  return rows.map(r => Object.fromEntries(Object.entries(at).map(([k, i]) => [k, r[i] || ''])));
}

// 작품 글 + 대장 → 선생님용 목록(모두) · 공개용 목록(동의한 것만)
export function buildLists(works, ledger, removed = []) {
  const warn = [];
  const ids = new Set([...works, ...removed].map(w => w.id));
  for (const l of ledger) if (!ids.has(l.id)) warn.push(`대장의 「${l.id}」 는 작품 글에 없습니다.`);
  const all = works.map(w => {
    const rows = ledger.filter(l => l.id === w.id);
    if (rows.length !== 1) warn.push(`「${w.title}」 줄이 대장에 ${rows.length}개입니다. 동의하지 않은 것으로 봅니다.`);
    const l = rows.length === 1 ? rows[0] : {};
    let by = l.by || (l.name ? l.name[0] + '**' : '익명');
    // 성을 뺀 이름이나 학번이 「보일 이름」 에 들어가면 가린 뜻이 없다
    if (l.name && (by.includes(l.name) || (l.name.length > 2 && by.includes(l.name.slice(1))) || (l.sid && by.includes(l.sid)))) {
      warn.push(`「${w.title}」 의 보일 이름에 실명이나 학번이 들어 있어 가려서 내보냅니다.`); by = l.name[0] + '**';
    }
    const consent = yes(l.consent); const linkOn = consent && yes(l.link);
    if (!consent && yes(l.link)) warn.push(`「${w.title}」: 링크만 동의되어 있습니다. 전시 동의가 없어 내보내지 않습니다.`);
    if (linkOn && l.check) warn.push(`「${w.title}」 의 링크를 공개합니다. 다시 살필 것: ${l.check}`);
    return { ...w, by, consent, linkOn, check: l.check || '' };
  });
  const open = all.filter(w => w.consent).map(({ consent, linkOn, check, url, closed, ...w }) => (linkOn ? { ...w, url } : closed ? { ...w, closed } : w)); // closed = 링크를 열지 않은 까닭 [짧게, 길게]
  return { all, open, warn };
}

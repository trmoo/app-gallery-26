/*! 앱 전시회 — 화면 만드는 작은 도구 · © 2026 티쳐무 · 모든 권리 보유 */
import { encodeQR } from './qr.js';

// h('p', { class: 'x' }, '글', 다른요소) — 글은 언제나 글자로만 들어간다(태그로 읽히지 않는다)
export function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  return put(el, ...kids);
}
// ⚠ append(null) 은 화면에 「null」 글자를 넣는다 → 빈 값은 건너뛴다
export function put(el, ...kids) {
  for (const k of kids.flat(3)) if (k !== null && k !== undefined && k !== false) el.append(k);
  return el;
}

const NS = 'http://www.w3.org/2000/svg';
// 주소를 QR 코드 그림(SVG)으로. 가장자리 빈칸 4칸이 있어야 휴대폰이 잘 읽는다.
export function qrSvg(text, label) {
  const { modules, size } = encodeQR(text, { ecl: 'M' });
  let d = '';
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (modules[y][x] === 1) d += `M${x + 4} ${y + 4}h1v1h-1z`;
  const svg = document.createElementNS(NS, 'svg');
  const n = size + 8;
  for (const [k, v] of Object.entries({ viewBox: `0 0 ${n} ${n}`, class: 'qr', role: 'img', 'aria-label': label, 'shape-rendering': 'crispEdges' })) svg.setAttribute(k, v);
  const bg = document.createElementNS(NS, 'rect'); bg.setAttribute('width', n); bg.setAttribute('height', n); bg.setAttribute('fill', '#fff');
  const path = document.createElementNS(NS, 'path'); path.setAttribute('d', d); path.setAttribute('fill', '#111');
  svg.append(bg, path);
  return svg;
}

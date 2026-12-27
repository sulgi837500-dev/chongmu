'use strict';
{
/* ───────── 도구 ───────── */
const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const won = n => Number(n || 0).toLocaleString('ko-KR'), num = s => Number(String(s).replace(/\D/g, '')) || 0;
const p2 = n => String(n).padStart(2, '0'), day = (d = new Date()) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const md = d => `${+d.slice(5, 7)}/${+d.slice(8)}`, uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const circ = n => n >= 1 && n <= 20 ? String.fromCharCode(0x2460 + n - 1) : n <= 35 ? String.fromCharCode(0x3251 + n - 21) : `(${n})`;
const uniq = a => [...new Set(a)], sum = (a, f) => a.reduce((s, x) => s + f(x), 0);
/* 금액을 한글로: 531,190 → 오십삼만일천일백구십 */
function han(n) {
  if (!n) return '영'; const D = '영일이삼사오육칠팔구', U = ['', '십', '백', '천'], B = ['', '만', '억', '조']; let out = '';
  for (let g = 0; n; g++, n = Math.floor(n / 10000)) { let q = n % 10000, s = ''; for (let i = 0; q; i++, q = Math.floor(q / 10)) if (q % 10) { s = D[q % 10] + U[i] + s; } if (s) out = s + B[g] + out; }
  return out;
}
let tt; const toast = m => { ($('#dlg').open ? $('#dlg') : document.body).append(tEl); tEl.textContent = m; clearTimeout(tt); tt = setTimeout(() => { tEl.textContent = ''; }, 4000); }, tEl = $('#toast');
const FRAMED = false, use = () => Promise.resolve(null);

/* ───────── 저장: 이 기기의 브라우저 안에만 ───────── */
let db = null; const mem = {};
const open = () => new Promise(r => { try { const q = indexedDB.open('chongmu', 1); q.onupgradeneeded = () => q.result.createObjectStore('kv'); q.onsuccess = () => r(q.result); q.onerror = () => r(null); q.onblocked = () => r(null); } catch { r(null); } });
const tx = (m, f) => new Promise((r, j) => { const t = db.transaction('kv', m), q = f(t.objectStore('kv')); t.oncomplete = () => r(q.result); t.onerror = t.onabort = () => j(Error('이 기기에 저장하지 못했습니다. 저장 공간을 확인해 주세요.')); });
const get = k => db ? tx('readonly', s => s.get(k)) : Promise.resolve(mem[k]);
const put = (k, v) => { if (db) return tx('readwrite', s => s.put(v, k)); mem[k] = v; return Promise.resolve(); };
const del = k => { if (db) return tx('readwrite', s => s.delete(k)); delete mem[k]; return Promise.resolve(); };
const EMPTY = () => ({ v: 1, year: 0, years: {}, entries: [], claims: [], merge: {}, chair: {}, note: {}, bySeq: {}, backup: 0, demo: false });
let D = EMPTY(); const V = { v: 'home' };
const save = () => put('state', JSON.parse(JSON.stringify(D)));

/* ───────── 계산 ───────── */
const cfg = () => D.years[D.year] || {};
const grp = b => { while (b < 12 && D.merge[D.year + '-' + (b + 1)]) b++; return b; };
const ents = () => D.entries.filter(e => e.year === D.year);
const cmp = (a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.seq - b.seq;
const inBook = g => ents().filter(e => grp(e.book) === g).sort(D.bySeq[D.year] ? (a, b) => a.seq - b.seq : cmp);
const books = () => uniq(ents().map(e => grp(e.book))).sort((a, b) => a - b);
const IN = e => e.kind === 'out' ? 0 : e.amount, OUT = e => e.kind === 'in' ? 0 : e.amount;
const months = es => uniq(es.map(e => +e.date.slice(5, 7))).sort((a, b) => a - b).join(', ') + '월';
const spent = () => sum(ents(), OUT);
const open_ = () => ents().filter(e => e.kind === 'both' && !e.claim).sort(cmp);
const claims = () => D.claims.filter(c => c.year === D.year).sort((a, b) => a.seq - b.seq);
const chairOf = g => D.chair[D.year + '-' + g] ?? cfg().chair ?? '';
const nos = es => { let n = 0; const m = new Map(); for (const e of es) if (e.kind !== 'in') m.set(e.id, ++n); return m; };
const nextSeq = a => a.reduce((m, x) => Math.max(m, x.seq || 0), 0) + 1;
const after = c => (cfg().budget || 0) - sum(claims().filter(x => x.id !== c.id && x.seq < c.seq), x => x.amount) - sum(ents().filter(e => e.claim && !D.claims.some(x => x.id === e.claim)), IN) - c.amount;

/* ───────── 종이에 그리기 (단위: 밀리미터) ───────── */
const DPI = 220;
function paper(w, h, scale = DPI / 25.4) {
  const c = document.createElement('canvas'); c.width = Math.round(w * scale); c.height = Math.round(h * scale);
  const g = c.getContext('2d'); g.scale(scale, scale); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = g.strokeStyle = '#000'; g.textBaseline = 'middle';
  const font = (pt, b) => { g.font = `${b ? 700 : 400} ${pt * .3528}px "Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif`; };
  const P = {
    c, g,
    line(x1, y1, x2, y2, t = .2) { g.lineWidth = t; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); },
    box(x, y, w, h, t = .2) { g.lineWidth = t; g.strokeRect(x, y, w, h); },
    fill(x, y, w, h, col) { g.fillStyle = col; g.fillRect(x, y, w, h); g.fillStyle = '#000'; },
    text(s, x, y, { pt = 11, b = false, a = 'left', max = 0 } = {}) { s = String(s ?? ''); font(pt, b); while (max && pt > 6 && g.measureText(s).width > max) font(pt -= .5, b); g.textAlign = a; g.fillText(s, x, y); },
    cell(s, x, y, w, h, { pt = 10, b = false, a = 'center' } = {}) { // 칸 안에서 줄바꿈하고, 넘치면 글씨를 줄입니다
      s = String(s ?? '').trim(); if (!s) return; let ls;
      for (; ; pt -= .5) { font(pt, b); ls = []; for (const para of s.split('\n')) { let cur = ''; for (const word of para.split(/(?<= )/)) { if (g.measureText((cur + word).trimEnd()).width <= w - 2) { cur += word; continue; } if (cur) ls.push(cur.trim()); cur = ''; for (const ch of word) { if (g.measureText(cur + ch).width > w - 2) { ls.push(cur); cur = ''; } cur += ch; } } ls.push(cur.trim()); } if (ls.length * pt * .47 <= h - .6 || pt <= 5.5) break; }
      const lh = pt * .47; g.textAlign = a; ls.forEach((l, i) => g.fillText(l, a === 'center' ? x + w / 2 : a === 'right' ? x + w - 1.2 : x + 1.2, y + h / 2 + (i - (ls.length - 1) / 2) * lh));
    },
  };
  return P;
}
/* 예산청구서: A4 가로, 왼쪽 부서 보관용 / 오른쪽 재정부 제출용 */
function drawClaim(c, scale) {
  const P = paper(297, 210, scale), W = [21.7, 22.7, 22.5, 21.9, 22.1], w = sum(W, x => x), X = i => sum(W.slice(0, i), x => x);
  [[20, '부서 보관용'], [297 - 20 - w, '재정부 제출용']].forEach(([x, tag]) => {
    let y = 29; const H = [8.6, 16.6, 9.6]; P.text(tag, x, y - 4, { pt: 10 });
    P.box(x, y, w, 147.4, .3);
    P.cell(`${c.month}\n예산청구서`, x, y, X(2), 25.2, { pt: 15, b: true }); P.line(x + X(2), y, x + X(2), y + 25.2); P.line(x + X(2), y + 8.6, x + w, y + 8.6);
    ['회계', '담당부장', '담당위원장'].forEach((t, i) => { P.cell(t, x + X(2 + i), y, W[2 + i], 8.6, { pt: 9 }); P.cell([c.treasurer, c.manager, c.chair][i], x + X(2 + i), y + 8.6, W[2 + i], 16.6, { pt: 11 }); if (i) P.line(x + X(2 + i), y, x + X(2 + i), y + 25.2); });
    y += 25.2; P.line(x, y, x + w, y); P.cell('청  구  액', x, y, X(2), H[2], { pt: 11 }); P.line(x + X(2), y, x + X(2), y + H[2]);
    P.cell(`금${han(c.amount)}원정\n(₩${won(c.amount)})`, x + X(2), y, w - X(2), H[2], { pt: 10, b: true, a: 'left' }); y += H[2];
    const top = y; ['예산과목', '예산내역', '청구금액', '청구후잔액', '적요'].forEach((t, i) => P.cell(t, x + X(i), y, W[i], 9, { pt: 10 })); P.line(x, y, x + w, y); y += 9;
    for (let r = 0; r < 7; r++, y += 9) { P.line(x, y, x + w, y); const q = c.rows[r]; if (q) { P.cell(q.subject, x, y, W[0], 9, { pt: 9.5 }); P.cell(q.detail, x + X(1), y, W[1], 9, { pt: 9.5 }); P.cell(won(q.amount), x + X(2), y, W[2], 9, { pt: 10.5 }); P.cell(c.showAfter && r === c.rows.length - 1 ? won(c.after) : '', x + X(3), y, W[3], 9, { pt: 10.5 }); P.cell(q.note, x + X(4), y, W[4], 9, { pt: 9 }); } }
    P.line(x, y, x + w, y); for (let i = 1; i < 5; i++) P.line(x + X(i), top, x + X(i), y);
    const d = c.date ? c.date.split('-').map(Number) : [D.year, '    ', '    '], lx = x + 46;
    P.text(`${d[0]}년   ${d[1]}월   ${d[2]}일`, x + w / 2, y + 6, { pt: 11, a: 'center' });
    [['청구부서:', c.org], ['취 급 자:', c.handler], ['영 수 자:', c.receiver]].forEach(([k, v], i) => { const yy = y + 14 + i * 7.4; P.text(k, lx - (i ? 0 : 6), yy, { pt: 11, a: 'right', max: 34 }); P.text(v, lx + 2 - (i ? 0 : 6), yy, { pt: 11, max: w - 44 }); });
    P.text(c.account, x + w - 2, y + 35, { pt: 9, a: 'right', max: w - 4 });
  });
  const g = P.g; g.setLineDash([1.5, 1.5]); g.strokeStyle = '#999'; P.line(148.5, 8, 148.5, 202, .15); return P.c;
}
/* 지출내역서: 원래 엑셀 양식 */
const DATA_ROWS = 34;
function drawLedger(g, scale) {
  const es = inBook(g), no = nos(es), rows = [], c = cfg();
  for (const e of es) { if (e.kind !== 'out') rows.push([md(e.date), e.title, e.amount, '', '', 0, e.kind === 'both']); if (e.kind !== 'in') rows.push([md(e.date), e.title, '', e.amount, circ(no.get(e.id))]); }
  let bal = sum(ents().filter(e => grp(e.book) < g), e => IN(e) - OUT(e)); for (const r of rows) { bal += (r[2] || 0) - (r[3] || 0); r[5] = bal; }
  const pages = []; for (let i = 0; i < Math.max(1, rows.length); i += DATA_ROWS) pages.push(rows.slice(i, i + DATA_ROWS));
  const past = ents().filter(e => grp(e.book) <= g), W = [20, 60, 27, 27, 25, 21], w = sum(W, x => x), X = i => 15 + sum(W.slice(0, i), x => x);
  return pages.map((rs, pi) => {
    const P = paper(210, 297, scale), last = pi === pages.length - 1, n = Math.max(22, rs.length), rh = Math.min(8.4, 252 / (n + 6)); let y = 14;
    P.text(`${D.year}년 ${months(es)} ${c.dept} 지출내역`, 105, y + 4, { pt: 16, b: true, a: 'center', max: 178 }); if (pages.length > 1) P.text(`${pi + 1} / ${pages.length}`, 195, y - 3, { pt: 9, a: 'right' });
    P.text(`위원장 : ${chairOf(g)}`, 195, y + 14, { a: 'right' }); y += 18; const top = y;
    const line = (v, o = {}) => { if (o.bg) P.fill(15, y, w, rh, o.bg); P.line(15, y, 15 + w, y); v.forEach((t, i) => { if (t === '' || t == null) return; const money = i > 1 && i < 5; P.cell(typeof t === 'number' ? won(t) : t, X(i), y, W[i], rh, { pt: 10.5, b: o.b, a: o.head ? 'center' : money ? 'right' : i === 1 ? 'left' : 'center' }); }); y += rh; };
    line(['날짜(일)', '적      요', '입금', '지출', '잔 액', '영수증'], { bg: '#d9e2f3', head: true });
    for (let i = 0; i < n; i++) { const r = rs[i]; line(r ? [r[0], r[1], r[2], r[3], r[5] && !r[6] ? r[5] : '', r[4]] : []); }
    const mid = y; for (let i = 1; i < 6; i++) P.line(X(i), top, X(i), mid + (last ? rh * 2 : 0));
    if (last) {
      const foot = (k, v, f) => { P.fill(15, y, w, rh, '#d9e2f3'); P.line(15, y, 15 + w, y); P.cell(k, 15, y, W[0] + W[1], rh, { pt: 10.5 }); v.forEach((t, i) => t !== '' && P.cell(f ? f(t) : won(t), X(2 + i), y, W[2 + i], rh, { pt: 10.5, a: 'right' })); P.line(X(2), y, X(2), y + rh); y += rh; };
      foot('월  계', [sum(es, IN), sum(es, OUT)]); foot('누  계', [sum(past, IN), sum(past, OUT), sum(past, e => IN(e) - OUT(e))]);
      for (let i = 3; i < 6; i++) P.line(X(i), mid, X(i), y); 
      foot(`${c.dept} 총예산금액`, [c.budget]); foot('예산집행금액', [sum(past, OUT)]); foot('예산지출비율(예산집행금액/총예산)', [c.budget ? sum(past, OUT) / c.budget : 0], t => (t * 100).toFixed(1) + '%');
    }
    P.line(15, y, 15 + w, y); P.box(15, top, w, y - top, .4); return P.c;
  });
}
function drawYear(scale) {
  const c = cfg(), P = paper(210, 297, scale), W = [20, 70, 27, 27, 27, 9], w = 180, X = i => 15 + sum(W.slice(0, i), x => x), bs = books(), rh = 8.4; let y = 14, left = c.budget || 0;
  P.text(`${D.year}년 ${c.dept} 결산서`, 105, y + 4, { pt: 16, b: true, a: 'center', max: 178 }); P.text(`위원장 : ${c.chair || ''}`, 195, y + 14, { a: 'right' }); y += 18; const top = y;
  const line = (v, bg, head) => { if (bg) P.fill(15, y, w, rh, bg); P.line(15, y, 15 + w, y); v.forEach((t, i) => t !== '' && P.cell(typeof t === 'number' ? won(t) : t, X(i), y, W[i], rh, { pt: 10.5, a: head ? 'center' : i > 1 && i < 5 ? 'right' : i === 1 ? 'left' : 'center' })); y += rh; };
  line(['날짜', '적      요', '입금', '지출', '잔 액', '비고'], '#d9e2f3', true); line(['1월', '예산금액', left, '', '', '']);
  for (const g of bs) { const es = inBook(g), o = sum(es, OUT); left -= o; line([months(es), noteOf(g), '', o, left, '']); }
  for (let i = bs.length; i < 19; i++) line([]); const mid = y;
  line(['연 계', '', c.budget || 0, spent(), '', ''], '#d9e2f3'); for (let i = 1; i < 6; i++) P.line(X(i), top, X(i), y);
  for (const [k, v] of [['예산집행금액', won(spent())], ['잔액', won(left)], ['예산지출비율(예산집행금액/총예산)', c.budget ? (spent() / c.budget * 100).toFixed(1) + '%' : '']]) { P.fill(15, y, w, rh, '#d9e2f3'); P.line(15, y, 15 + w, y); P.cell(k, 15, y, 90, rh, { pt: 10.5 }); P.cell(v, X(2), y, 27, rh, { pt: 10.5, a: 'right' }); P.line(X(2), y, X(2), y + rh); y += rh; }
  P.box(15, top, w, y - top, .4); return [P.c];
}
const noteOf = g => D.note[D.year + '-' + g] ?? '간식비 및 운영비';
/* 영수증 붙임지: 장부의 영수증 번호와 같은 번호를 붙입니다 */
async function drawReceipts(g, per, scale) {
  const es = inBook(g), no = nos(es), list = es.flatMap(e => e.pics.map((id, i) => ({ id, t: `${circ(no.get(e.id) || 0)} ${md(e.date)} ${e.title}`, a: `${won(e.amount)}원${e.pics.length > 1 ? ` (${i + 1}/${e.pics.length})` : ''}` }))), out = [];
  const [nx, ny] = { 2: [2, 1], 4: [2, 2], 6: [3, 2] }[per], cw = 190 / nx, ch = 271 / ny;
  for (let i = 0; i < list.length; i += per) {
    const P = paper(210, 297, scale); P.text(`${D.year}년 ${months(es)} ${cfg().dept} 영수증`, 105, 11, { pt: 12, b: true, a: 'center', max: 180 });
    for (let k = 0; k < per && list[i + k]; k++) { const q = list[i + k], x = 10 + (k % nx) * cw, y = 18 + Math.floor(k / nx) * ch; P.box(x, y, cw, ch, .15); P.text(q.t, x + 2, y + 5, { pt: 10, b: true, max: cw - 4 }); P.text(q.a, x + 2, y + 10, { pt: 10, max: cw - 4 }); const b = await get('img:' + q.id); if (b) { const im = await img(b), r = Math.min((cw - 4) / im.naturalWidth, (ch - 16) / im.naturalHeight), w = im.naturalWidth * r, h = im.naturalHeight * r; P.g.drawImage(im, x + (cw - w) / 2, y + 14, w, h); } }
    out.push(P.c);
  }
  return out;
}
const img = async blob => { const u = URL.createObjectURL(blob), im = new Image(); im.src = u; try { await im.decode(); } finally { setTimeout(() => URL.revokeObjectURL(u), 3000); } return im; };
const jpg = (c, q = .93) => new Promise((r, j) => c.toBlob(b => b ? r(b) : j(Error('그림을 만들지 못했습니다.')), 'image/jpeg', q));

/* ───────── 파일 만들기 ───────── */
async function pdf(cs) {
  const enc = new TextEncoder(), parts = [], off = []; let n = 0; const add = x => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); n += b.length; }, obj = (i, s) => { off[i] = n; add(`${i} 0 obj\n${s}\nendobj\n`); };
  add('%PDF-1.4\n'); obj(1, '<</Type/Catalog/Pages 2 0 R>>'); obj(2, `<</Type/Pages/Count ${cs.length}/Kids[${cs.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}]>>`);
  for (let i = 0; i < cs.length; i++) {
    const c = cs[i], [w, h] = c.width > c.height ? [841.89, 595.28] : [595.28, 841.89], d = new Uint8Array(await (await jpg(c)).arrayBuffer()), k = 3 + i * 3, s = `q ${w} 0 0 ${h} 0 0 cm /I Do Q`;
    obj(k, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${w} ${h}]/Contents ${k + 1} 0 R/Resources<</XObject<</I ${k + 2} 0 R>>>>>>`); obj(k + 1, `<</Length ${s.length}>>stream\n${s}\nendstream`);
    off[k + 2] = n; add(`${k + 2} 0 obj\n<</Type/XObject/Subtype/Image/Width ${c.width}/Height ${c.height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${d.length}>>stream\n`); add(d); add('\nendstream\nendobj\n');
  }
  const x = n; add(`xref\n0 ${off.length}\n0000000000 65535 f \n${off.slice(1).map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<</Size ${off.length}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`);
  return new Blob(parts, { type: 'application/pdf' });
}
const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
function zip(files, type) {
  const enc = new TextEncoder(), out = [], dir = []; let off = 0;
  for (const [name, body] of files) {
    const n = enc.encode(name), d = enc.encode(body); let c = ~0; for (const x of d) c = CRC[(c ^ x) & 255] ^ (c >>> 8); c = ~c >>> 0;
    const h = (sig, len, central) => { const v = new DataView(new ArrayBuffer(len)); let p = 0; const w = (b, x) => { b === 4 ? v.setUint32(p, x, true) : v.setUint16(p, x, true); p += b; }; w(4, sig); if (central) w(2, 20); w(2, 20); w(2, 0x800); w(2, 0); w(2, 0); w(2, 33); w(4, c); w(4, d.length); w(4, d.length); w(2, n.length); w(2, 0); if (central) { w(2, 0); w(2, 0); w(2, 0); w(4, 0); w(4, off); } return v.buffer; };
    dir.push(h(0x02014b50, 46, true), n); out.push(h(0x04034b50, 30), n, d); off += 30 + n.length + d.length;
  }
  const size = sum(dir, x => x.byteLength), e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, size, true); e.setUint32(16, off, true);
  return new Blob([...out, ...dir, e.buffer], { type });
}
/* 엑셀: 월마다 한 장, 마지막에 결산서. 합계는 수식으로 넣어 엑셀에서 이어 쓸 수 있습니다 */
function xlsx() {
  const c = cfg(), sheets = [], T = 1, HD = 2, C = 3, L = 4, N = 5, FT = 6, FN = 7, PC = 8, R = 9, col = 'ABCDEF';
  const cell = (r, i, v, s) => { const a = `${col[i]}${r}`; return v === '' || v == null ? `<c r="${a}" s="${s}"/>` : typeof v === 'number' ? `<c r="${a}" s="${s}"><v>${v}</v></c>` : v.f ? `<c r="${a}" s="${s}"><f>${esc(v.f)}</f><v>${v.v}</v></c>` : `<c r="${a}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`; };
  const row = (r, vs, ss, h = 24) => `<row r="${r}" ht="${h}" customHeight="1">${vs.map((v, i) => cell(r, i, v, Array.isArray(ss) ? ss[i] : ss)).join('')}</row>`;
  const wrap = (rows, merges) => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><cols>${[9, 30, 14, 14, 13, 10].map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${rows.join('')}</sheetData><mergeCells count="${merges.length}">${merges.map(m => `<mergeCell ref="${m}"/>`).join('')}</mergeCells><printOptions horizontalCentered="1"/><pageMargins left="0.5" right="0.5" top="0.6" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="portrait" fitToWidth="1" fitToHeight="0"/></worksheet>`;
  let prev = null, pi = 0, po = 0;
  for (const g of books()) {
    const es = inBook(g), no = nos(es), name = months(es).replace(/ /g, '').replace(/^.*[^\d,월].*$/, g + '월'), rows = [row(1, [`${D.year}년 ${months(es)} ${c.dept} 지출내역`, '', '', '', '', ''], T, 28), row(3, ['', '', '', '', '', `위원장 : ${chairOf(g)}`], [0, 0, 0, 0, 0, R], 18), row(4, ['날짜(일)', '적      요', '입금', '지출', '잔 액', '영수증'], HD)]; let r = 5; const st = [C, L, N, N, N, C];
    for (const e of es) { if (e.kind !== 'out') rows.push(row(r++, [md(e.date), e.title, e.amount, '', '', ''], st)); if (e.kind !== 'in') rows.push(row(r++, [md(e.date), e.title, '', e.amount, '', circ(no.get(e.id))], st)); }
    while (r < 27) rows.push(row(r++, ['', '', '', '', '', ''], st));
    const i = sum(es, IN), o = sum(es, OUT), m = r, end = r - 1; pi += i; po += o; const P = prev ? `'${prev.name}'!` : '';
    rows.push(row(r++, ['월  계', '', { f: `SUM(C5:C${end})`, v: i }, { f: `SUM(D5:D${end})`, v: o }, '', ''], [FT, FT, FN, FN, FN, FN]), row(r++, ['누  계', '', { f: prev ? `${P}C${prev.r}+C${m}` : `C${m}`, v: pi }, { f: prev ? `${P}D${prev.r}+D${m}` : `D${m}`, v: po }, { f: `C${m + 1}-D${m + 1}`, v: pi - po }, ''], [FT, FT, FN, FN, FN, FN]), row(r++, [`${c.dept} 총예산금액`, '', c.budget || 0, '', '', ''], [FT, FT, FN, FN, FN, FN]), row(r++, ['예산집행금액', '', { f: `D${m + 1}`, v: po }, '', '', ''], [FT, FT, FN, FN, FN, FN]), row(r++, ['예산지출비율(예산집행금액/총예산)', '', { f: `IF(C${m + 2}=0,0,C${m + 3}/C${m + 2})`, v: c.budget ? po / c.budget : 0 }, '', '', ''], [FT, FT, PC, FN, FN, FN]));
    prev = { name, r: m + 1 }; sheets.push([name, wrap(rows, ['A1:F1', ...[0, 1, 2, 3, 4].map(k => `A${m + k}:B${m + k}`)]), m]);
  }
  const rows = [row(1, [`${D.year}년 ${c.dept} 결산서`, '', '', '', '', ''], T, 28), row(3, ['', '', '', '', '', `위원장 : ${c.chair || ''}`], [0, 0, 0, 0, 0, R], 18), row(4, ['날짜', '적      요', '입금', '지출', '잔 액', '비 고'], HD), row(5, ['1월', '예산금액', c.budget || 0, '', { f: 'C5', v: c.budget || 0 }, ''], [C, L, N, N, N, C])]; let r = 6, left = c.budget || 0;
  for (const [i, g] of books().entries()) { const o = sum(inBook(g), OUT); left -= o; rows.push(row(r, [months(inBook(g)), noteOf(g), '', { f: `'${sheets[i][0]}'!D${sheets[i][2]}`, v: o }, { f: `E${r - 1}-D${r}`, v: left }, ''], [C, L, N, N, N, C])); r++; }
  while (r < 26) rows.push(row(r++, ['', '', '', '', '', ''], [C, L, N, N, N, C]));
  rows.push(row(r, ['연  계', '', { f: 'SUM(C5:C25)', v: c.budget || 0 }, { f: 'SUM(D5:D25)', v: spent() }, '', ''], [FT, FT, FN, FN, FN, FN]), row(r + 1, ['예산집행금액', '', { f: `D${r}`, v: spent() }, '', '', ''], [FT, FT, FN, FN, FN, FN]), row(r + 2, ['잔액', '', { f: `C${r}-D${r}`, v: left }, '', '', ''], [FT, FT, FN, FN, FN, FN]), row(r + 3, ['예산지출비율(예산집행금액/총예산)', '', { f: `IF(C${r}=0,0,D${r}/C${r})`, v: c.budget ? spent() / c.budget : 0 }, '', '', ''], [FT, FT, PC, FN, FN, FN]));
  sheets.push(['결산서', wrap(rows, ['A1:F1', ...[0, 1, 2, 3].map(k => `A${r + k}:B${r + k}`)])]);
  const xf = (f, b, fi, nf, h, wrapT) => `<xf numFmtId="${nf}" fontId="${f}" fillId="${fi}" borderId="${b}" applyFont="1" applyFill="1" applyBorder="1" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="${h}" vertical="center"${wrapT ? ' shrinkToFit="1"' : ''}/></xf>`, M = 'http://schemas.openxmlformats.org/', head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', side = ['left', 'right', 'top', 'bottom'].map(s => `<${s} style="thin"><color auto="1"/></${s}>`).join('');
  return zip([['[Content_Types].xml', `${head}<Types xmlns="${M}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `${head}<Relationships xmlns="${M}package/2006/relationships"><Relationship Id="rId1" Type="${M}officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${head}<workbook xmlns="${M}spreadsheetml/2006/main" xmlns:r="${M}officeDocument/2006/relationships"><sheets>${sheets.map(([n], i) => `<sheet name="${esc(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${head}<Relationships xmlns="${M}package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${M}officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="${M}officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', `${head}<styleSheet xmlns="${M}spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="맑은 고딕"/></font><font><b/><sz val="16"/><name val="맑은 고딕"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFD9E2F3"/></patternFill></fill></fills><borders count="2"><border/><border>${side}</border></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="10">${xf(0, 0, 0, 0, 'general')}${xf(1, 0, 0, 0, 'center')}${xf(0, 1, 2, 0, 'center')}${xf(0, 1, 0, 49, 'center')}${xf(0, 1, 0, 0, 'left', 1)}${xf(0, 1, 0, 3, 'right')}${xf(0, 1, 2, 0, 'center', 1)}${xf(0, 1, 2, 3, 'right')}${xf(0, 1, 2, 10, 'right')}${xf(0, 0, 0, 0, 'right')}</cellXfs></styleSheet>`],
    ...sheets.map(([, x], i) => [`xl/worksheets/sheet${i + 1}.xml`, x])], 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
}
let dl = null; const dlReady = use('downloads').then(d => { dl = d; });
async function give(blob, name) {
  name = name.replace(/[\\/:*?"<>|]/g, ' ').replace(/\s+/g, '_');
  if (FRAMED) { await Promise.race([dlReady, new Promise(r => setTimeout(r, 5000))]); if (!dl) throw Error('이 화면에서는 파일을 받을 수 없습니다. 설치한 앱에서 해 주세요.'); await dl.save({ filename: name, data: blob }); return toast('파일을 저장했습니다.'); }
  const phone = matchMedia('(pointer:coarse)').matches, f = new File([blob], name, { type: blob.type });
  if (phone && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); toast('파일을 저장했습니다.');
}
async function print(cs) {
  const box = $('#print'), land = cs[0].width > cs[0].height; box.innerHTML = `<style>@page{size:A4 ${land ? 'landscape' : 'portrait'};margin:0}</style>`;
  for (const c of cs) { const i = new Image(); i.src = URL.createObjectURL(await jpg(c)); await i.decode(); box.append(i); } window.print();
}

/* ───────── 화면 ───────── */
const ICON = {
  claim: '<svg viewBox="0 0 52 52" aria-hidden="true"><path d="M3 10h21v32H3zM28 10h21v32H28z" fill="#fff" stroke="#2446b8" stroke-width="2"/><path d="M3 18h21M28 18h21M3 24h21M28 24h21M13 24v11M38 24v11M3 35h21M28 35h21" stroke="#2446b8"/><circle cx="19" cy="15" r="3.6" fill="none" stroke="#c81e2c" stroke-width="1.6"/><circle cx="44" cy="15" r="3.6" fill="none" stroke="#c81e2c" stroke-width="1.6"/></svg>',
  ledger: '<svg viewBox="0 0 52 52" aria-hidden="true"><path d="M9 3h34v46H9z" fill="#fff" stroke="#2446b8" stroke-width="2"/><path d="M9 11h34v5H9zM9 41h34v8H9z" fill="#b9c8f5"/><path d="M9 11h34M9 16h34M9 22h34M9 28h34M9 34h34M9 41h34M17 11v30M29 11v30M36 11v30" stroke="#2446b8"/></svg>',
  rcpt: '<svg viewBox="0 0 52 52" aria-hidden="true"><path d="M6 3h40v46H6z" fill="#fff" stroke="#2446b8" stroke-width="2"/><path d="M11 9h13v32l-3-3-3 3-3-3-4 3zM28 9h13v26l-3-3-3 3-3-3-4 3z" fill="#e4eafc" stroke="#2446b8"/><path d="M14 15h7M14 20h7M31 15h7M31 20h7" stroke="#2446b8"/></svg>',
  year: '<svg viewBox="0 0 52 52" aria-hidden="true"><path d="M9 3h34v46H9z" fill="#fff" stroke="#2446b8" stroke-width="2"/><path d="M15 39V28h6v11zM24 39V20h6v19zM33 39V12h6v27z" fill="#2446b8"/></svg>',
};
const go = (v, o = {}) => { Object.assign(V, { v }, o); try { history.pushState({ v: V.v, g: V.g }, ''); } catch {} draw(); scrollTo(0, 0); };
const back = '<button class="back" data-do="home">처음으로</button>';
const entryRow = e => `<li><button class="row" data-do="edit" data-id="${e.id}"><b>${esc(e.title)}</b><b class="n">${won(e.amount)}원</b><span>${md(e.date)}${e.pics.length ? '' : e.kind === 'in' ? '' : ' · 영수증 없음'}</span><span class="${e.kind === 'both' && !e.claim ? 'red' : ''}">${e.kind === 'in' ? '입금' : e.kind === 'out' ? '부서 통장' : e.claim ? '청구함' : '청구 전'}</span></button></li>`;
function draw() {
  const v = !D.years[D.year] ? 'start' : V.v; $('#app').innerHTML = (D.demo && v !== 'start' ? '<div class="note" style="margin:0;border-radius:0;text-align:center">예시 자료입니다. <button data-do="wipe" style="width:auto;display:inline-block;min-height:44px;padding:4px 12px;margin-left:8px">내 자료로 시작하기</button></div>' : '') + VIEW[v](); after_[v]?.();
}
const setForm = (c, first) => `<form data-form="set">
 <label>연도<input id="s-year" inputmode="numeric" maxlength="4" value="${esc(c.year)}" ${first ? '' : 'readonly'} required></label>
 <label>부서 이름<input id="s-dept" value="${esc(c.dept)}" placeholder="예: 젊은부부공동체" maxlength="30" required></label>
 <label>한 해 총예산<input id="s-budget" class="money" inputmode="numeric" value="${c.budget ? won(c.budget) : ''}" placeholder="0" required></label>
 <label>회계(총무) 이름<input id="s-treasurer" value="${esc(c.treasurer)}" maxlength="20" required></label>
 <label>위원장 이름<input id="s-chair" value="${esc(c.chair)}" maxlength="20"></label>
 <label>담당부장 이름<input id="s-manager" value="${esc(c.manager)}" maxlength="20" placeholder="사인만 받으면 비워 두세요"></label>
 <label>청구부서에 적을 이름<input id="s-org" value="${esc(c.org)}" maxlength="40" placeholder="예: 기관위원회(젊은부부공동체)"></label>
 <label>돈 받을 사람(영수자)<input id="s-receiver" value="${esc(c.receiver)}" maxlength="20" placeholder="비우면 회계 이름"></label>
 <label>돈 받을 통장<input id="s-account" value="${esc(c.account)}" maxlength="60" placeholder="은행과 계좌번호" autocomplete="off"></label>
 <div class="act"><button class="go">${first ? '시작하기' : '저장'}</button></div></form>`;
const VIEW = {
  start: () => `<header><div><h1 style="font-size:32px">총무 서류 도우미</h1><p style="margin-top:8px">지출을 한 번만 적으면 예산청구서, 지출내역서, 영수증 붙임지가 함께 만들어집니다.</p></div></header><main>
   ${V.nw ? '' : `<div class="two"><button data-do="demo">예시로 둘러보기</button><label class="btn" style="margin:0;font-weight:400;cursor:pointer">백업 불러오기<input type="file" id="restore" accept=".json,application/json" hidden></label></div>`}
   <h2>우리 부서 정보</h2><p class="sub">처음 한 번만 적으면 됩니다. 나중에 고칠 수 있습니다.</p>${setForm(V.nw || { year: new Date().getFullYear() }, true)}${V.nw ? '<button style="margin-top:10px" data-do="cancelyear">그만두기</button>' : ''}</main>`,
  home: () => { const c = cfg(), s = spent(), u = open_(), old = D.entries.length && Date.now() - D.backup > 30 * 864e5;
    return `<header><div><div class="top"><span>${D.year}년 ${esc(c.dept)}</span><button data-do="set">설정</button></div><p style="margin-top:14px">남은 예산</p><p class="big">${won(c.budget - s)}<small> 원</small></p><div class="bar"><i style="width:${c.budget ? Math.min(100, s / c.budget * 100) : 0}%"></i></div><p class="n">총예산 ${won(c.budget)}원 중 ${won(s)}원 씀 (${c.budget ? (s / c.budget * 100).toFixed(1) : 0}%)</p></div></header>
   <main>${db ? '' : '<p class="note red">이 브라우저에서는 저장이 되지 않습니다. 닫으면 사라집니다.</p>'}<button class="go" style="min-height:76px;font-size:25px" data-do="add">지출 적기</button>
   <h2>서류 만들기</h2><div class="docs">
   <button data-do="claim">${ICON.claim}<b>예산청구서</b><span class="${u.length ? 'red' : ''}">${u.length ? `청구 안 한 지출 ${u.length}건, ${won(sum(u, e => e.amount))}원` : '청구 안 한 지출이 없습니다'}</span></button>
   <button data-do="ledger">${ICON.ledger}<b>지출내역서</b><span>매달 회계장부에 넣는 표</span></button>
   <button data-do="rcpt">${ICON.rcpt}<b>영수증 붙임지</b><span>사진을 번호 붙여 A4에 정리</span></button>
   <button data-do="year">${ICON.year}<b>결산서</b><span>한 해를 한 장으로</span></button></div>
   ${old ? `<p class="note"><b>백업할 때가 됐습니다.</b> 자료는 이 기기에만 있어서, 휴대폰을 바꾸거나 잃어버리면 사라집니다. <button style="margin-top:10px" data-do="backup">지금 백업하기</button></p>` : ''}
   <h2>최근 지출</h2>${ents().length ? `<ul>${ents().sort((a, b) => cmp(b, a)).slice(0, 5).map(entryRow).join('')}</ul><button style="margin-top:12px" data-do="list">모두 보기</button>` : '<p class="sub">아직 적은 지출이 없습니다. 위의 지출 적기를 눌러 시작하세요.</p>'}</main>`; },
  list: () => `<main>${back}<h1>지출 목록</h1>${books().reverse().map(g => `<h2>${months(inBook(g))} <span class="sub n">${won(sum(inBook(g), OUT))}원</span></h2><ul>${inBook(g).map(entryRow).join('')}</ul>`).join('') || '<p class="sub">아직 없습니다.</p>'}${claims().length ? `<h2>만든 청구서</h2><ul>${claims().reverse().map(c => `<li><button class="row" data-do="openclaim" data-id="${c.id}"><b>${esc(c.month)} 예산청구서</b><b class="n">${won(c.amount)}원</b><span>${c.date ? md(c.date) : '날짜 비움'}</span><span>${c.adv ? '미리 받기' : ''}</span></button></li>`).join('')}</ul>` : ''}</main>`,
  form: () => { const f = V.f, t = uniq([...ents().sort((a, b) => cmp(b, a)).map(e => e.title), '중식비', '간식비', '비품']).slice(0, 6);
    return `<main>${back}<h1>${f.id ? '지출 고치기' : f.kind === 'in' ? '입금 적기' : '지출 적기'}</h1><form data-form="entry">
   ${f.kind === 'in' ? '' : `<label class="up"><b>영수증 사진 넣기</b><br><span class="sub">찍거나 고르세요. PDF도 됩니다. 나중에 넣어도 됩니다.</span><input type="file" id="pick" accept="image/*,application/pdf" multiple></label><div class="pics" id="pics"></div>`}
   <label>금액<input id="f-amount" class="money" inputmode="numeric" placeholder="0" value="${f.amount ? won(f.amount) : ''}" required></label>
   <label>날짜<input id="f-date" type="date" min="${D.year}-01-01" max="${D.year}-12-31" value="${esc(f.date)}" required></label>
   <label>내용<input id="f-title" maxlength="30" placeholder="예: 중식비" value="${esc(f.title)}" required></label><div class="chips">${t.map(x => `<button type="button" data-do="chip">${esc(x)}</button>`).join('')}</div>
   ${f.kind === 'in' ? '' : `<label>어떤 돈으로 썼나요?<select id="f-kind" ${f.claim ? 'disabled' : ''}><option value="both">내 돈으로 먼저 썼어요 (청구할 것)</option><option value="out" ${f.kind === 'out' ? 'selected' : ''}>부서 통장 돈으로 썼어요</option></select></label>`}
   <details ${f.book && f.date && f.book !== +f.date.slice(5, 7) ? 'open' : ''}><summary>다른 달 장부에 넣기</summary><label style="margin-top:0">장부에 넣을 달<select id="f-book"><option value="">날짜와 같은 달</option>${Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}" ${f.book === i + 1 && f.date && f.book !== +f.date.slice(5, 7) ? 'selected' : ''}>${i + 1}월</option>`).join('')}</select></label></details>
   ${f.claim ? '<p class="note">이미 청구서에 들어간 지출입니다. 금액을 고치면 그 청구서는 지우고 다시 만들어야 합니다.</p>' : ''}
   <div class="act"><button class="go">저장</button>${f.id ? '<button type="button" class="red" data-do="delentry">지우기</button>' : ''}</div></form></main>`; },
  claim: () => { const c = V.c, ed = !c.saved, u = open_();
    if (!ed) return `<main>${back}<h1>${esc(c.month)} 예산청구서</h1><p class="sub">왼쪽은 부서 보관용, 오른쪽은 재정부 제출용입니다. 부장님 사인을 받아 제출하세요.</p>${outs()}<div class="act">${c.adv && !D.entries.some(e => e.from === c.id) ? '<button data-do="gotmoney">통장에 돈이 들어왔어요 (장부에 적기)</button>' : ''}<button class="red" data-do="delclaim">청구서 지우고 다시 만들기</button></div></main>`;
    return `<main>${back}<h1>예산청구서 만들기</h1><div class="seg"><button data-do="mode" data-adv="" aria-pressed="${!c.adv}">이미 쓴 돈<br>청구하기</button><button data-do="mode" data-adv="1" aria-pressed="${!!c.adv}">쓸 돈<br>미리 받기</button></div><form data-form="claim">
   ${c.adv ? '' : `<h2>청구할 지출</h2>${u.length ? `<ul>${u.map(e => `<li><label class="chk"><input type="checkbox" class="pickc" value="${e.id}" ${c.ids.includes(e.id) ? 'checked' : ''}><span>${esc(e.title)}<br><span class="sub">${md(e.date)}</span></span><b class="n">${won(e.amount)}원</b></label></li>`).join('')}</ul>` : '<p class="note">청구 안 한 지출이 없습니다. 먼저 지출을 적어 주세요.</p>'}<p class="note">청구할 금액 <b class="n" id="csum" style="font-size:24px"></b></p>`}
   ${c.adv ? `<label>필요한 금액<input id="c-amount" class="money" inputmode="numeric" placeholder="0" value="${c.amount ? won(c.amount) : ''}" required></label>` : `<label>표에 적는 방법<select id="c-split"><option value="">한 줄로 합쳐서</option><option value="1" ${c.split ? 'selected' : ''}>내용별로 나눠서</option></select></label>`}
   <label id="dwrap" ${c.split && !c.adv ? 'hidden' : ''}>예산내역<input id="c-detail" maxlength="40" placeholder="예: 선물 및 간식비" value="${esc(c.detail)}"></label>
   <label>청구 날짜<input id="c-date" type="date" value="${esc(c.date)}"></label><p class="sub">비워 두면 손으로 적을 수 있게 빈칸으로 나옵니다.</p>
   <details><summary>더 고치기</summary><label style="margin-top:0">제목의 달<input id="c-month" maxlength="20" value="${esc(c.month)}" placeholder="저절로 정해집니다"></label><label>예산과목<input id="c-subject" maxlength="20" value="${esc(c.subject)}"></label><label>적요<input id="c-note" maxlength="30" value="${esc(c.note)}"></label><label>취급자<input id="c-handler" maxlength="20" value="${esc(c.handler)}"></label><label class="chk" style="margin-top:12px"><input type="checkbox" id="c-after" ${c.showAfter ? 'checked' : ''}><span>청구후잔액 적기</span></label></details>
   <div class="act"><button class="go">청구서 만들기</button></div></form></main>`; },
  ledger: () => { const bs = books(); if (!bs.length) return none('지출내역서'); if (!bs.includes(V.g)) V.g = bs.at(-1); const g = V.g, prev = [...bs].reverse().find(b => b < g), merged = uniq(inBook(g).map(e => e.book)).length > 1;
    return `<main>${back}<h1>지출내역서</h1>${pickG(bs)}${outs('엑셀로 받기 (한 해 전체)')}<label>위원장 이름<input id="l-chair" maxlength="20" value="${esc(chairOf(g))}"></label>
   ${merged ? '<button style="margin-top:14px" data-do="unmerge">합친 달 나누기</button>' : prev ? `<button style="margin-top:14px" data-do="merge">앞 장(${months(inBook(prev))})과 한 장으로 합치기</button>` : ''}</main>`; },
  rcpt: () => { const bs = books().filter(g => inBook(g).some(e => e.pics.length)); if (!bs.length) return none('영수증 붙임지', '사진을 넣은 지출이 없습니다.'); if (!bs.includes(V.g)) V.g = bs.at(-1); const miss = inBook(V.g).filter(e => e.kind !== 'in' && !e.pics.length);
    return `<main>${back}<h1>영수증 붙임지</h1>${pickG(bs)}<label>한 장에 넣을 개수<select id="per">${[2, 4, 6].map(n => `<option value="${n}" ${n === (V.per || 4) ? 'selected' : ''}>${n}개</option>`).join('')}</select></label>${miss.length ? `<p class="note red">사진이 없는 지출 ${miss.length}건: ${miss.slice(0, 5).map(e => esc(md(e.date) + ' ' + e.title)).join(', ')}${miss.length > 5 ? ' 등' : ''}</p>` : ''}${outs()}</main>`; },
  year: () => { const bs = books(); if (!bs.length) return none('결산서'); return `<main>${back}<h1>결산서</h1>${outs('엑셀로 받기 (한 해 전체)')}<h2>월별 적요</h2>${bs.map(g => `<label>${months(inBook(g))}<input class="ynote" data-g="${g}" maxlength="30" value="${esc(noteOf(g))}"></label>`).join('')}</main>`; },
  set: () => `<main>${back}<h1>설정</h1>${Object.keys(D.years).length > 1 ? `<label>보고 있는 연도<select id="yr">${Object.keys(D.years).map(y => `<option ${+y === D.year ? 'selected' : ''}>${y}</option>`).join('')}</select></label>` : ''}
   <h2>백업</h2><p class="sub">자료는 이 기기의 브라우저에만 있습니다. 오래 쓰려면 이 화면을 휴대폰 홈 화면에 추가해 그 아이콘으로 여세요. 백업 파일을 카카오톡 '나와의 채팅'에 보내 두거나, 컴퓨터에서 불러와 이어서 쓰세요. 계좌번호가 들어 있으니 다른 사람에게는 보내지 마세요.</p><div class="two" style="margin-top:10px"><button data-do="backup">백업하기</button><label class="btn" style="margin:0;font-weight:400;cursor:pointer">불러오기<input type="file" id="restore" accept=".json,application/json" hidden></label></div><p class="sub" style="margin-top:8px">마지막 백업: ${D.backup ? day(new Date(D.backup)) : '없음'}</p>
   <h2>새해</h2><button data-do="newyear">${Math.max(...Object.keys(D.years)) + 1}년 장부 시작하기</button><h2>${D.year}년 부서 정보</h2>${setForm({ ...cfg(), year: D.year })}</main>`,
};
const none = (t, m = '아직 적은 지출이 없습니다.') => `<main>${back}<h1>${t}</h1><p class="note">${m}</p><button class="go" style="margin-top:14px" data-do="add">지출 적기</button></main>`;
const pickG = bs => `<label>달<select id="g">${bs.map(g => `<option value="${g}" ${g === V.g ? 'selected' : ''}>${months(inBook(g))}</option>`).join('')}</select></label>`;
const outs = x => `<div class="paper" id="paper" aria-label="미리보기"></div><div class="act">${FRAMED ? '' : '<button class="go" data-do="print">인쇄하기</button>'}<button class="${FRAMED ? 'go' : ''}" data-do="pdf">PDF로 받기</button>${x ? `<button data-do="xlsx">${x}</button>` : ''}</div>`;
/* 지금 보고 있는 서류 */
const DOC = {
  claim: s => [drawClaim({ ...V.c, after: after(V.c) }, s)], ledger: s => drawLedger(V.g, s), rcpt: s => drawReceipts(V.g, V.per || 4, s), year: s => drawYear(s),
  name: () => ({ claim: () => `${D.year}_${V.c.month}_예산청구서`, ledger: () => `${D.year}_${months(inBook(V.g))}_지출내역서`, rcpt: () => `${D.year}_${months(inBook(V.g))}_영수증`, year: () => `${D.year}_결산서` })[V.v]().replace(/, /g, ','),
};
let pv = 0;
async function preview() { const box = $('#paper'); if (!box) return; const k = ++pv; try { const cs = await DOC[V.v](5.2); if (k === pv && box.isConnected) { box.replaceChildren(...cs); cs.forEach(c => c.classList.toggle('land', c.width > c.height)); }; } catch (e) { toast('미리보기를 만들지 못했습니다.'); } }
const full = async () => { await Promise.all([document.fonts.load('400 12px "Noto Sans KR"', '가'), document.fonts.load('700 12px "Noto Sans KR"', '가')]).catch(() => {}); return DOC[V.v](); };
const autoClaim = () => { const c = V.c, es = open_().filter(e => c.ids.includes(e.id)); if (c.adv) return; c.amount = sum(es, e => e.amount); if (!c.touched) { const by = {}; es.forEach(e => { const t = e.title.replace(/\(.*?\)/g, '').trim(); by[t] = (by[t] || 0) + e.amount; }); const t = Object.entries(by).sort((a, b) => b[1] - a[1]).map(x => x[0]); c.detail = t.length < 3 ? t.join(' 및 ') : `${t[0]}, ${t[1]} 등`; const i = $('#c-detail'); if (i) i.value = c.detail; } const e = $('#csum'); if (e) e.textContent = won(c.amount) + '원'; };
const after_ = { form: () => pics(), claim: () => V.c.saved ? preview() : autoClaim(), ledger: preview, rcpt: preview, year: preview };
async function pics() { const box = $('#pics'); if (!box) return; const f = V.f, us = await Promise.all(f.pics.map(async id => { const b = await get('img:' + id); return b ? URL.createObjectURL(b) : ''; })); if (box.isConnected) box.innerHTML = us.map((u, i) => `<div><img alt="영수증 ${i + 1}" src="${u}"><div><button type="button" data-do="turn" data-i="${i}">돌리기</button><button type="button" data-do="drop" data-i="${i}">빼기</button></div></div>`).join(''); }
const shrink = async (src, w, h, turn = 0) => { const k = Math.min(1, 1700 / Math.max(w, h)), c = document.createElement('canvas'), W = Math.round(w * k), H = Math.round(h * k); [c.width, c.height] = turn ? [H, W] : [W, H]; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); if (turn) { g.translate(H, 0); g.rotate(Math.PI / 2); } g.drawImage(src, 0, 0, W, H); return jpg(c, .82); };
async function pdfPages(file) {
    if (!self.pdfjsLib) await new Promise((r, j) => { const s = document.createElement('script'); s.src = 'pdf.min.js'; s.onload = r; s.onerror = () => j(Error('PDF를 열지 못했습니다. 화면을 사진으로 찍어 넣어 주세요.')); document.head.append(s); });
  pdfjsLib.GlobalWorkerOptions.workerSrc = 'pdf.worker.min.js'; let d; try { d = await pdfjsLib.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false }).promise; } catch { throw Error('이 PDF는 열 수 없습니다. 화면을 사진으로 찍어 넣어 주세요.'); } const out = [];
  for (let i = 1; i <= Math.min(5, d.numPages); i++) { const p = await d.getPage(i), v = p.getViewport({ scale: 2 }), c = document.createElement('canvas'); c.width = v.width; c.height = v.height; await p.render({ canvasContext: c.getContext('2d'), viewport: v }).promise; out.push(await shrink(c, c.width, c.height)); } return out;
}
const keep = () => { const f = V.f; if (V.v !== 'form' || !$('#f-amount')) return; f.amount = num($('#f-amount').value); f.date = $('#f-date').value; f.title = $('#f-title').value; if ($('#f-kind')) f.kind = $('#f-kind').value; f.pickBook = +$('#f-book').value || 0; };
const keepC = () => { const c = V.c; if (!$('#c-date')) return; c.date = $('#c-date').value; c.detail = $('#c-detail').value; c.month = $('#c-month').value; c.subject = $('#c-subject').value; c.note = $('#c-note').value; c.handler = $('#c-handler').value; c.showAfter = $('#c-after').checked; if ($('#c-amount')) c.amount = num($('#c-amount').value); if ($('#c-split')) c.split = !!$('#c-split').value; };

/* ───────── 누름 ───────── */
const dlg = $('#dlg'); let onOk = null;
const ask = (t, m, ok, f) => { onOk = f; dlg.innerHTML = `<h2 style="margin-top:0">${t}</h2><p>${m}</p><div class="act"><button class="go" data-do="ok">${ok}</button><button data-do="no">아니요</button></div>`; dlg.showModal(); };
let busy = false; const job = async (b, f) => { if (busy) return; busy = true; if (b) b.disabled = true; try { await f(); } catch (e) { toast(/[가-힣]/.test(e.message) ? e.message : '문제가 생겼습니다. 다시 해 주세요.'); } finally { busy = false; if (b) b.disabled = false; } };
const newForm = (o = {}) => { const t = day(); V.f = { id: null, kind: 'both', amount: 0, date: t.startsWith(D.year + '-') ? t : `${D.year}-12-31`, title: '', pics: [], book: 0, ...o }; };
const newClaim = adv => { V.c = { id: null, adv, ids: open_().map(e => e.id), amount: 0, detail: '', split: false, date: day(), month: '', subject: '', note: '', handler: '', showAfter: true }; };
const DO = {
  home: () => go('home'), set: () => go('set'), list: () => go('list'), ledger: () => go('ledger', { g: 0 }), rcpt: () => go('rcpt', { g: 0 }), year: () => go('year'),
  add: () => { newForm(); go('form'); }, edit: b => { V.f = JSON.parse(JSON.stringify(D.entries.find(e => e.id === b.dataset.id))); go('form'); },
  chip: b => { $('#f-title').value = b.textContent; }, claim: () => { newClaim(false); go('claim'); }, mode: b => { newClaim(!!b.dataset.adv); draw(); },
  openclaim: b => { V.c = { ...D.claims.find(c => c.id === b.dataset.id), saved: true }; go('claim'); },
  drop: b => { keep(); V.f.pics.splice(b.dataset.i, 1); return pics(); },
  turn: async b => { const id = V.f.pics[b.dataset.i], im = await img(await get('img:' + id)), n = uid(); await put('img:' + n, await shrink(im, im.naturalWidth, im.naturalHeight, 1)); V.f.pics[b.dataset.i] = n; return pics(); },
  delentry: () => ask('이 지출을 지울까요?', V.f.claim ? '청구서에 들어간 지출입니다. 청구서를 먼저 지워 주세요.' : '되돌릴 수 없습니다.', V.f.claim ? '알겠습니다' : '지우기', async () => { if (V.f.claim) return; D.entries = D.entries.filter(e => e.id !== V.f.id); await save(); await sweep(); go('home'); toast('지웠습니다.'); }),
  delclaim: () => ask('이 청구서를 지울까요?', '적어 둔 지출은 그대로 남고, 다시 청구할 수 있습니다.', '지우기', async () => { const id = V.c.id; D.claims = D.claims.filter(c => c.id !== id); D.entries.forEach(e => { if (e.claim === id) e.claim = null; if (e.from === id) e.from = null; }); await save(); newClaim(false); go('claim'); toast('청구서를 지웠습니다.'); }),
  gotmoney: () => { newForm({ kind: 'in', amount: V.c.amount, title: V.c.detail.slice(0, 30), from: V.c.id }); go('form'); },
  merge: async () => { const bs = books(), g = V.g, prev = [...bs].reverse().find(b => b < g); for (let b = prev + 1; b <= g; b++) D.merge[D.year + '-' + b] = true; await save(); draw(); },
  unmerge: async () => { const g = V.g; for (let b = g; b > 1 && D.merge[D.year + '-' + b]; b--) delete D.merge[D.year + '-' + b]; await save(); draw(); },
  pdf: async () => { toast('만드는 중입니다…'); await give(await pdf(await full()), DOC.name() + '.pdf'); }, print: async () => print(await full()), xlsx: async () => give(xlsx(), `${D.year}_월별_${cfg().dept}_지출내역서.xlsx`),
  backup: async () => { const ids = uniq(D.entries.flatMap(e => e.pics)), imgs = {}; for (const id of ids) { const b = await get('img:' + id); if (b) imgs[id] = await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); }); } const t = Date.now(); await give(new Blob([JSON.stringify({ app: 'chongmu', state: { ...D, backup: t }, imgs })], { type: 'application/json' }), `총무서류_백업_${day()}.json`); D.backup = t; await save(); draw(); },
  newyear: () => { const y = Math.max(...Object.keys(D.years)) + 1; V.nw = { ...D.years[y - 1], year: y }; V.was = D.year; D.year = 0; draw(); scrollTo(0, 0); }, cancelyear: () => { D.year = V.was; V.nw = null; draw(); },
  demo: async () => { demo(); await save(); go('home'); }, wipe: async () => { for (const id of uniq(D.entries.flatMap(e => e.pics))) await del('img:' + id); D = EMPTY(); await save(); V.v = 'home'; draw(); scrollTo(0, 0); },
  ok: async () => { dlg.close(); await onOk?.(); }, no: () => dlg.close(),
};
/* 쓰지 않는 사진 치우기 */
async function sweep() { if (!db) return; const used = new Set(D.entries.flatMap(e => e.pics.map(i => 'img:' + i))), ks = await tx('readonly', s => s.getAllKeys()); for (const k of ks) if (String(k).startsWith('img:') && !used.has(k)) await del(k); }
const FORM = {
  set: async () => { const g = k => $('#s-' + k).value.trim(), y = +g('year'), b = num(g('budget')); if (!(y >= 2020 && y < 2100)) throw Error('연도를 네 자리로 적어 주세요.'); if (!b) throw Error('총예산을 적어 주세요.'); const first = !D.years[D.year]; if (first && D.years[y]) throw Error('이미 있는 연도입니다.');
    const c = { dept: g('dept'), budget: b, treasurer: g('treasurer'), chair: g('chair'), manager: g('manager'), org: g('org') || g('dept'), receiver: g('receiver') || g('treasurer'), account: g('account') };
    if (!first) for (const x of books()) D.chair[y + '-' + x] ??= cfg().chair; // 위원장이 바뀌어도 지난 장부의 이름은 그대로
    D.years[y] = c; D.year = y; V.nw = null; await save(); try { await navigator.storage?.persist?.(); } catch {} go('home'); toast('저장했습니다.'); },
  entry: async () => { keep(); const f = V.f; f.title = f.title.trim(); if (!f.amount) throw Error('금액을 적어 주세요.'); if (!f.title) throw Error('내용을 적어 주세요.'); if (!f.date.startsWith(D.year + '-')) throw Error(`${D.year}년 날짜로 적어 주세요.`);
    const e = { id: f.id || uid(), seq: f.seq || nextSeq(D.entries), year: D.year, book: f.pickBook || +f.date.slice(5, 7), date: f.date, title: f.title, amount: f.amount, kind: f.kind, pics: f.pics, claim: f.claim || null, from: f.from || null };
    const dup = !f.id && ents().find(x => x.date === e.date && x.amount === e.amount && x.kind === e.kind);
    const done = async () => { const i = D.entries.findIndex(x => x.id === e.id); if (i < 0) D.entries.push(e); else D.entries[i] = e; await save(); await sweep(); const over = cfg().budget - spent(); if (f.id || f.kind === 'in') { go('home'); toast('저장했습니다.'); } else { go('home'); toast(over < 0 ? `저장했습니다. 예산을 ${won(-over)}원 넘었습니다.` : '저장했습니다.'); } };
    if (dup) return ask('같은 지출이 이미 있습니다', `${md(dup.date)} ${esc(dup.title)} ${won(dup.amount)}원이 이미 적혀 있습니다. 그래도 넣을까요?`, '넣기', done); return done(); },
  claim: async () => { keepC(); const c = V.c; autoClaim(); const es = c.adv ? [] : open_().filter(e => c.ids.includes(e.id)); if (!c.amount) throw Error(c.adv ? '필요한 금액을 적어 주세요.' : '청구할 지출을 골라 주세요.');
    let rows = [{ subject: c.subject, detail: c.detail, amount: c.amount, note: c.note }]; if (c.split && !c.adv) { const m = new Map(); es.forEach(e => m.set(e.title, (m.get(e.title) || 0) + e.amount)); let a = [...m]; if (a.length > 7) a = [...a.slice(0, 6), [`그 밖에 ${a.length - 6}가지`, sum(a.slice(6), x => x[1])]]; rows = a.map(([detail, amount]) => ({ subject: c.subject, detail, amount, note: c.note })); }
    const s = cfg(), n = { id: uid(), seq: nextSeq(D.claims), year: D.year, adv: !!c.adv, date: c.date, month: c.month.trim() || (c.adv ? +(c.date || day()).slice(5, 7) + '월' : months(es)), amount: c.amount, detail: c.detail, rows, showAfter: c.showAfter, handler: c.handler, treasurer: s.treasurer, manager: s.manager, chair: s.chair, org: s.org, receiver: s.receiver, account: s.account };
    D.claims.push(n); es.forEach(e => { e.claim = n.id; }); await save(); V.c = { ...n, saved: true }; go('claim'); toast('청구서를 만들었습니다.'); },
};
function demo() {
  const y = new Date().getFullYear(); D = EMPTY(); D.demo = true; D.year = y; D.backup = Date.now(); D.years[y] = { dept: '새싹공동체', budget: 3000000, treasurer: '김총무', chair: '박위원', manager: '', org: '기관위원회(새싹공동체)', receiver: '김총무', account: '예시은행 000-00-000000' };
  [['01-11', '중식비', 91500], ['01-25', '간식비', 20280], ['02-08', '중식비', 54000], ['02-15', '새가족 선물', 30000], ['02-22', '간식비', 12400]].forEach(([d, title, amount], i) => D.entries.push({ id: 'd' + i, seq: i + 1, year: y, book: +d.slice(0, 2), date: `${y}-${d}`, title, amount, kind: 'both', pics: [], claim: i < 2 ? 'c1' : null, from: null }));
  D.claims.push({ id: 'c1', seq: 1, year: y, adv: false, date: `${y}-01-31`, month: '1월', amount: 111780, detail: '중식비 및 간식비', rows: [{ subject: '', detail: '중식비 및 간식비', amount: 111780, note: '' }], showAfter: true, handler: '', ...D.years[y] });
}
async function restore(file) {
  let j; try { j = JSON.parse(await file.text()); } catch { throw Error('백업 파일이 아닙니다.'); } const s = j.state;
  if (j.app !== 'chongmu' || !s || !Array.isArray(s.entries) || !Array.isArray(s.claims) || typeof s.years !== 'object') throw Error('백업 파일이 아닙니다.');
  const ID = /^[\w-]{1,40}$/, DT = /^\d{4}-\d\d-\d\d$/; for (const e of s.entries) if (!ID.test(e.id) || !DT.test(e.date) || !Number.isFinite(e.amount) || !Array.isArray(e.pics) || !e.pics.every(p => ID.test(p)) || !(e.book >= 1 && e.book <= 12)) throw Error('백업 파일이 손상됐습니다.'); for (const c of s.claims) if (!ID.test(c.id) || !(c.date === '' || DT.test(c.date)) || !Number.isFinite(c.amount) || !Array.isArray(c.rows)) throw Error('백업 파일이 손상됐습니다.');
  const load = async () => { for (const [id, u] of Object.entries(j.imgs || {})) if (ID.test(id) && /^data:image\/jpeg;base64,/.test(u)) { const b = atob(u.slice(23)), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); await put('img:' + id, new Blob([a], { type: 'image/jpeg' })); } D = { ...EMPTY(), ...s, year: +s.year }; await save(); await sweep(); V.nw = null; go('home'); toast('백업을 불러왔습니다.'); };
  if (D.entries.length && !D.demo) ask('백업을 불러올까요?', `지금 이 기기에 있는 지출 ${D.entries.length}건은 사라지고, 백업 파일의 ${s.entries.length}건으로 바뀝니다.`, '불러오기', load); else await load();
}
document.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (!b) return; e.preventDefault(); job(b, async () => DO[b.dataset.do](b)); });
document.addEventListener('submit', e => { e.preventDefault(); job($('.go', e.target), () => FORM[e.target.dataset.form]()); });
document.addEventListener('input', e => { const t = e.target; if (t.classList.contains('money')) t.value = num(t.value) ? won(num(t.value)) : ''; if (t.id === 'c-detail') V.c.touched = true; });
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'g') { V.g = +t.value; draw(); } if (t.id === 'per') { V.per = +t.value; preview(); }
  if (t.classList.contains('pickc')) { V.c.ids = $$('.pickc:checked').map(x => x.value); autoClaim(); } if (t.id === 'c-split') { V.c.split = !!t.value; $('#dwrap').hidden = V.c.split; }
  if (t.id === 'l-chair') job(null, async () => { D.chair[D.year + '-' + V.g] = t.value.trim(); await save(); preview(); }); if (t.classList.contains('ynote')) job(null, async () => { D.note[D.year + '-' + t.dataset.g] = t.value.trim(); await save(); preview(); });
  if (t.id === 'yr') job(null, async () => { D.year = +t.value; await save(); draw(); }); if (t.id === 'restore') { const f = t.files[0]; t.value = ''; if (f) job(null, () => restore(f)); }
  if (t.id === 'pick') { const fs = [...t.files]; t.value = ''; job(null, async () => { const f = V.f; toast('사진을 넣는 중입니다…'); for (const x of fs) { let bs; if (x.type === 'application/pdf') bs = await pdfPages(x); else { let im; try { im = await img(x); } catch { throw Error('이 사진은 열 수 없습니다. 다른 사진으로 해 주세요.'); } bs = [await shrink(im, im.naturalWidth, im.naturalHeight)]; } for (const b of bs) { const id = uid(); await put('img:' + id, b); f.pics.push(id); } } if (V.f === f) await pics(); toast('사진을 넣었습니다.'); }); }
});
addEventListener('popstate', e => { if (dlg.open) dlg.close(); V.v = ['list', 'ledger', 'rcpt', 'year', 'set'].includes(e.state?.v) ? e.state.v : 'home'; V.g = e.state?.g || 0; draw(); });
(async () => { db = await open(); try { const s = await get('state'); if (s) D = { ...EMPTY(), ...s }; } catch {} draw(); document.fonts?.ready.then(() => preview()); })();
}

/* Term one calendar: reads its data from the project files via #term-data (see term.html). */
(() => {
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const mod = (a, n) => ((a % n) + n) % n;
const dataEl = $('term-data'); if (!dataEl) return;
const raw = JSON.parse(dataEl.textContent);
const BASE = (document.documentElement.dataset.base || '').replace(/\/$/, '');
const abs = u => !u ? '' : /^(https?:)?\/\//.test(u) ? u : BASE + (u[0] === '/' ? u : '/' + u);
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI'];
const VER = ((document.querySelector('script[src*="/term.js"]') || {}).src || '').replace(/^[^?]*/, '');
const MODS = {};
const loadMod = name => MODS[name] || (MODS[name] = new Promise(res => {
  const g = name === 'bake' ? 'TermBake' : 'TermLight'; if (window[g]) return res(window[g]);
  let sc = document.querySelector(`script[src*="/term-${name}.js"]`);
  if (!sc) { sc = document.createElement('script'); sc.type = 'module'; sc.src = `/assets/js/term-${name}.js` + VER; document.head.appendChild(sc); }
  const t = setInterval(() => { if (window[g]) { clearInterval(t); res(window[g]); } }, 60);
}));

const ROLES = raw.roles || { rows: [], projects: [], tools: [] };
const PR = raw.projects.map(p => ({
  ...p, study: p.study || {}, hero: abs(p.hero), poster: abs(p.poster), url: abs(p.url),
  video: p.video && !/^https?:/.test(p.video) ? abs(p.video) : p.video,
  lenses: p.lenses.map(l => ({ ...l, entries: [...l.entries.map(e => ({ img: abs(e.img), cap: e.cap })), ...(l.extras || []).map(x => ({ img: abs(x.img), vid: x.vid ? abs(x.vid) : '', glb: x.glb ? abs(x.glb) : '', orbit: x.orbit || '', m3: x.m3 || '', bake: x.bake || '', size: x.size || '', mine: !!x.mine, why: x.why || '', diagram: x.diagram || '', audio: x.audio ? abs(x.audio) : '', still: x.still ? abs(x.still) : '', stillcap: x.stillcap || '', cap: x.cap, note: x.note || '', parts: (x.parts || []).map(q => ({ img: abs(q.img), r: q.r || 1.5, cap: q.cap || '' })) }))] }))
}));
const days = []; PR.forEach((p, pi) => p.lenses.forEach((l, li) => l.entries.forEach((e, ei) => days.push([pi, li, ei]))));
const N = days.length;
const dayIndex = (p, l, e) => days.findIndex(d => d[0] === p && d[1] === l && d[2] === e);
/* ---------- real dates: each project's entries spread across its own weeks (from / to in term.html) ---------- */
const DAY = 864e5, MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const pd = v => { const m = String(v || '').match(/(\d{4})-(\d{2})-(\d{2})/); return m ? Date.UTC(+m[1], m[2] - 1, +m[3]) : null; };
const T0 = Math.min(...PR.map(p => pd(p.from)).filter(x => x !== null), Infinity);
const DOFF = new Array(N).fill(0); {
  let seq = 0;
  PR.forEach((p, pi) => {
    const idx = days.map((d, i) => d[0] === pi ? i : -1).filter(i => i >= 0), a0 = pd(p.from), b0 = pd(p.to);
    const a = a0 !== null && isFinite(T0) ? (a0 - T0) / DAY : seq, b = b0 !== null && isFinite(T0) ? (b0 - T0) / DAY : a + idx.length - 1;
    idx.forEach((i, k) => { DOFF[i] = idx.length > 1 ? a + k * (b - a) / (idx.length - 1) : a; });
    seq = b + 2;
  });
}
const SPAN = Math.ceil(Math.max(...DOFF)) + 1, CYC = SPAN + 5;
const BRK = (raw.breaks || []).map(b => ({ label: b.label, a: (pd(b.from) - T0) / DAY, b: (pd(b.to) - T0) / DAY })).filter(b => isFinite(b.a) && isFinite(b.b));
const dateOf = i => new Date((isFinite(T0) ? T0 : Date.UTC(2026, 9, 2)) + Math.round(DOFF[mod(i, N)]) * DAY);
const dshort = i => { const d = dateOf(i); return `${pad(d.getUTCDate())} ${MON[d.getUTCMonth()]}`; };
const dlong = i => { const d = dateOf(i); return `${WD[d.getUTCDay()]} ${pad(d.getUTCDate())} ${MON[d.getUTCMonth()]}`; };
const absOff = j => Math.floor(j / N) * CYC + DOFF[mod(j, N)];
const xAt = v => { const i0 = Math.floor(v), f = v - i0; return absOff(i0) + (absOff(i0 + 1) - absOff(i0)) * f; };
const nearestIdx = x => { const c = Math.floor(x / CYC); let best = 0, bd = Infinity; for (let cc = c - 1; cc <= c + 1; cc++) for (let i = 0; i < N; i++) { const d = Math.abs(cc * CYC + DOFF[i] - x); if (d < bd) { bd = d; best = cc * N + i; } } return best; };
const near = (to, from, n) => { let d = mod(to - from, n); if (d > n / 2) d -= n; return d; };

/* ---------- state: three wheels, each an unbounded integer position ---------- */
const tgt = [0, 0, 0], pos = [0, 0, 0];
const sel = () => {
  const p = mod(Math.round(tgt[0]), PR.length), L = PR[p].lenses, l = mod(Math.round(tgt[1]), L.length);
  return [p, l, mod(Math.round(tgt[2]), L[l].entries.length)];
};
const cur = (s = sel()) => PR[s[0]].lenses[s[1]].entries[s[2]];
const dayOf = s => dayIndex(s[0], s[1], s[2]);
const labelsFor = k => {
  const s = sel();
  if (k === 0) return PR.map(p => esc(p.name));
  if (k === 1) return PR[s[0]].lenses.map(l => esc(l.label));
  return PR[s[0]].lenses[s[1]].entries.map((e, i) => `<span class="n">${pad(i + 1)}</span>${esc(e.cap)}`);
};

const stage = $('top'), rp = $('rp'), sv = $('sv'), strip = $('strip');
let dtgt = 0, dpos = 0, pitch = 700, TW = 26;                  /* picture strip + day scale: day position */
const pool = [0, 1, 2].map(k => {
  const el = $('wh' + k), nodes = [];
  for (let i = 0; i < 9; i++) { const n = document.createElement('div'); n.className = 'it'; el.appendChild(n); nodes.push({ n, t: null, j: 0 }); }
  return { el, nodes };
});
let slot = 78;
const readSlot = () => {
  const m = innerWidth < 860; slot = Math.round(Math.min(m ? 60 : 64, Math.max(46, innerHeight * (m ? .07 : .072))));
  const H = sv.clientHeight || innerHeight * .6, W = sv.clientWidth || innerWidth * .66;
  let sh = Math.max(170, H * .78); const sw = Math.min(sh * 1.62, W * (m ? .8 : .6)); sh = Math.min(sh, sw / 1.4);
  strip.style.setProperty('--sw', sw.toFixed(0) + 'px'); strip.style.setProperty('--sh', sh.toFixed(0) + 'px');
  pitch = sw + (m ? 18 : 36); TW = m ? 22 : 26; ARC = m ? 7 : 4.6;
};

function paintWheels() {
  const R = slot * 6.2, L = [0, 1, 2].map(labelsFor);
  pool.forEach((w, k) => {
    const base = Math.floor(pos[k]) - 4, size = L[k].length;
    w.nodes.forEach((p, i) => {
      const j = base + i, d = j - pos[k], y = d * slot, f = Math.asin(Math.max(-1, Math.min(1, y / R))), x = R * (1 - Math.cos(f));
      p.j = j;
      p.n.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${(-f * 180 / Math.PI).toFixed(2)}deg)`;
      p.n.style.opacity = Math.exp(-Math.abs(d) * .72).toFixed(3);
      p.n.classList.toggle('act', Math.abs(d) < .5);
      const t = L[k][mod(j, size)];
      if (p.t !== t) { p.n.innerHTML = t; p.t = t; }
    });
  });
}

/* ---------- picture strip: seven pooled slides sliding sideways ---------- */
const dropMv = sl => { if (sl.m && sl.m._dispose) sl.m._dispose(); sl.si.querySelectorAll('.mv,.mvr').forEach(n => n.remove()); sl.m = null; sl.si.classList.remove('has-mv'); };
const SL = 7;
let ARC = 4.6;                                           /* circle radius in slide widths: bigger = gentler curve */
const slides = Array.from({ length: SL }, () => { const el = document.createElement('div'); el.className = 'sl'; el.innerHTML = '<div class="si"></div><div class="sn"></div>'; strip.appendChild(el); return { el, si: el.firstChild, sn: el.lastChild, j: null, v: null }; });
function paintStrip() {
  const c = Math.round(dpos), R = pitch * ARC;               /* frames ride on a very large circle, only a short stretch of it shows */
  for (let k = -3; k <= 3; k++) {
    const j = c + k, sl = slides[mod(j, SL)], d = j - dpos, a = Math.abs(d);
    const [p, l, e] = days[mod(j, N)], it = PR[p].lenses[l].entries[e];
    if (sl.j !== j) {
      sl.j = j; sl.v = null; if (sl.m) dropMv(sl); sl.m = null; sl.si.classList.remove('has-mv');
      sl.si.className = 'si ' + (it.glb ? 'z-g' : it.size === 's' ? 'z-s' : it.mine ? 'z-m' : 'z-n');
      sl.si.innerHTML = slideHTML(it);
      sl.sn.textContent = `${dshort(j)} · ${PR[p].name}`;
    }
    const th = d * pitch / R, x = R * Math.sin(th), y = R * (1 - Math.cos(th)), sc = 1 - Math.min(a, 1.4) * .07;
    sl.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${th.toFixed(4)}rad) scale(${sc.toFixed(3)})`;
    sl.el.style.opacity = Math.max(0, 1 - Math.min(a, 2.4) * .38).toFixed(3);
    sl.el.style.zIndex = 10 - Math.round(a);
    if (it.glb) {                                            /* only the centred day turns into a live model, the same viewer as in the long read */
      if (a < .35 && !sl.m) {
        if (it.m3 === 'bake') { sl.si.insertAdjacentHTML('beforeend', `<div class="bk mv" data-glb="${esc(it.glb)}" data-bake="${esc(it.bake)}"></div>`); const el = sl.si.lastChild; loadMod('bake').then(f => el.isConnected && f(el)); }
        else if (it.m3 === 'fin') { sl.si.insertAdjacentHTML('beforeend', `<div class="lt mv" data-glb="${esc(it.glb)}" data-orbit="${esc(it.orbit)}"></div><span class="lt-read mvr"></span>`); const el = sl.si.querySelector('.lt.mv'); loadMod('light').then(f => el.isConnected && f(el)); }
        else sl.si.insertAdjacentHTML('beforeend', `<model-viewer class="mv" src="${esc(it.glb)}" poster="${esc(it.img)}" ${mva(it)}></model-viewer>`);
        sl.m = sl.si.querySelector('.mv'); sl.si.classList.add('has-mv');
      } else if (a > .6 && sl.m) dropMv(sl);
    } else if (sl.m) dropMv(sl);
    if (it.vid) {                                            /* only the centred film plays */
      if (a < .35 && !sl.v) { const v = document.createElement('video'); v.src = it.vid; v.muted = true; v.loop = true; v.autoplay = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'auto'; sl.si.appendChild(v); sl.v = v; v.play && v.play().catch(() => {}); }
      else if (a > .6 && sl.v) { sl.v.pause(); sl.v.remove(); sl.v = null; }
    }
  }
}

/* ---------- day scale: a real calendar, one tick per day, Mondays taller, entries as dots, breaks as gaps ---------- */
const ticks = [];
function buildRuler() {
  const rt = $('rt'); let h = '';
  const projAt = PR.map((p, pi) => { const o = days.map((d, i) => d[0] === pi ? DOFF[i] : null).filter(x => x !== null); return [Math.min(...o), Math.max(...o)]; });
  for (let c = -1; c <= 1; c++) {
    for (let k = 0; k < SPAN; k++) {
      const g = c * CYC + k, wd = new Date(T0 + k * DAY).getUTCDay(), inBrk = BRK.some(b => k >= b.a && k <= b.b);
      const pj = projAt.some(r => Math.round(r[0]) === k);
      h += `<i class="tk${pj ? ' pj' : wd === 1 ? ' l' : ''}${inBrk ? ' brk' : ''}" data-k="${k}" style="left:${g}px"></i>`;
      if (new Date(T0 + k * DAY).getUTCDate() === 1 || k === 0) h += `<span class="mo" style="left:${g}px">${MON[new Date(T0 + k * DAY).getUTCMonth()]}</span>`;
    }
    days.forEach((d, i) => { h += `<i class="ed" data-i="${i}" style="left:${c * CYC + DOFF[i]}px"></i>`; });
    PR.forEach((p, pi) => { const [a0, b0] = projAt[pi]; h += `<span class="tl pj" style="left:${c * CYC + a0}px;width:${b0 - a0 + 1}px;top:5px">${esc(p.name)}</span>`; });
    BRK.forEach(b => { h += `<span class="tl bk" style="left:${c * CYC + b.a}px;width:${b.b - b.a + 1}px;top:5px">${esc(b.label)}</span>`; });
  }
  rt.innerHTML = h;
  rt.querySelectorAll('.tk,.tl,.ed,.mo').forEach(n => { n._x = parseFloat(n.style.left); if (n.classList.contains('tl')) n._w = parseFloat(n.style.width); });
  ticks.length = 0; rt.querySelectorAll('.ed').forEach(n => ticks.push(n));
  layoutRuler();
}
function layoutRuler() {
  $('rt').querySelectorAll('.tk,.ed,.mo').forEach(n => { n.style.left = n._x * TW + 'px'; });
  $('rt').querySelectorAll('.tl').forEach(n => { n.style.left = n._x * TW + 'px'; n.style.width = Math.max(10, n._w * TW - 6) + 'px'; });
}
let lastTick = -1;
function paintRuler() {
  $('rt').style.transform = `translateX(${(-xAt(dpos) * TW).toFixed(1)}px)`;
  const a = mod(Math.round(dpos), N);
  if (a !== lastTick) { lastTick = a; ticks.forEach(n => n.classList.toggle('on', +n.dataset.i === a)); }
}

/* a picture set is read as one composition: one lead picture, a few supporting ones, the rest folded away */
const teamLine = st => { const t = (st && st.team) || {}, n = (t.members || []).length; return n ? `Team of ${n}${t.studio ? ' · ' + esc(t.studio) : ''}` : ''; };
const STK = ['M2 9C24 1 44 13 94 4C46 10 26 5 2 11Z', 'M2 5C30 12 58 0 94 8C58 5 30 13 2 8Z', 'M2 7C20 3 50 11 94 6C52 12 22 9 2 9Z'];
const stroke = seed => `<svg class="gd" viewBox="0 0 96 14" aria-hidden="true"><path d="${STK[seed % 3]}"/></svg>`;
const pic = (q, c) => `<div class="cp-p ${c || ''}" data-r="${+q.r || 1.4}"><img src="${esc(q.img)}" alt="${esc(q.cap || '')}" loading="lazy" decoding="async">${q.cap ? `<span>${esc(q.cap)}</span>` : ''}</div>`;
const compose = (e, seed, num) => {
  const P = e.parts, hi = Math.min(P.length - 1, e.hero || 0), H = P[hi], rest = P.filter((_, k) => k !== hi), sup = rest.slice(0, 3), more = rest.slice(3);
  const lay = H.r > 1.9 ? 'top' : H.r < .9 ? 'tall' : 'side';
  return `<figure class="cp ${lay}${seed % 2 ? ' fl' : ''} k${sup.length}${e.mine ? ' is-mine' : ''}"><div class="cp-h">${pic(H, 'lead')}</div>
    <div class="cp-r"><figcaption class="cp-t">${e.mine ? '<p class="mn-k"><i></i>My part</p>' : ''}<b>${num}</b><h4>${esc(e.cap)}</h4>${e.note ? `<span class="nt">${esc(e.note)}</span>` : ''}${e.why ? `<span class="why"><em>Why</em>${esc(e.why)}</span>` : ''}</figcaption>
    <div class="cp-s">${sup.map((q, k) => pic(q, 'q' + k)).join('')}</div></div>
    ${more.length ? `<details class="cp-m"><summary>+ ${more.length} more</summary><div class="cp-mg">${more.map(q => pic(q)).join('')}</div></details>` : ''}</figure>`;
};
/* ---------- my part: bigger media, the reasoning, and a diagram where the reasoning has a shape ---------- */
const forkRow = (q, a, b, y) => `<g transform="translate(0,${y})"><text x="0" y="40" class="dq">${esc(q)}</text>
  <path d="M190 36 C 230 36, 236 12, 276 12" class="da"/><path d="M190 36 C 230 36, 236 60, 276 60" class="db"/>
  <circle cx="288" cy="12" r="11" class="ca"/><text x="288" y="16" class="la">A</text><text x="310" y="17" class="ta">${esc(a)}</text>
  <circle cx="288" cy="60" r="11" class="cb"/><text x="288" y="64" class="lb">B</text><text x="310" y="65" class="tb">${esc(b)}</text><text x="${314 + b.length * 7.1}" y="65" class="ch">Chosen</text></g>`;
const DIAG = {
  post: () => {
    const steps = ['Green-screen plate', 'Key', 'Matte + colour', 'Plane in Blender', '3D kitchen + camera', 'Grade'];
    const w = 760, gx = (w - 20) / (steps.length - 1);
    return `<svg class="dg" viewBox="0 0 ${w} 250" role="img" aria-label="Post-production pipeline and the two decisions that shaped it">
      <line x1="10" y1="22" x2="${w - 10}" y2="22" class="dl"/>
      ${steps.map((t, k) => `<rect x="${10 + k * gx - 5}" y="17" width="10" height="10" class="dn"/><text x="${10 + k * gx}" y="48" class="dt" text-anchor="${k === 0 ? 'start' : k === steps.length - 1 ? 'end' : 'middle'}">${esc(t)}</text>`).join('')}
      ${forkRow('Where to key?', 'Inside Blender, on the render', 'Keylight in After Effects, matte as its own pass', 82)}
      ${forkRow('Where to composite?', 'On top of a finished render', 'Inside the 3D scene, on a plane', 166)}
    </svg>`;
  },
  sound: () => {
    const T = 180, w = 760, x0 = 160, sx = (w - x0 - 10) / T, t = v => { const [m, ss] = v.split(':'); return +m * 60 + +ss; };
    const lanes = [
      ['Room', 'kitchen tone', [['0:00', '1:00'], ['1:04', '2:05']]], ['', 'hum', [['0:00', '2:32']], 1],
      ['Action', 'dishes', [['0:45', '1:42']]], ['', 'door', [['0:24', '0:30'], ['0:33', '0:35']]], ['', 'footsteps', [['0:00', '0:13'], ['0:17', '0:27'], ['0:30', '0:47'], ['0:50', '1:03'], ['1:07', '1:20']]],
      ['Body', 'breath', [['0:17', '0:20'], ['0:26', '0:28'], ['1:42', '1:58']]],
      ['Outside', 'crowd', [['0:45', '1:17'], ['1:20', '1:47']]]];
    let y = 34, h = '';
    for (let k = 0; k <= T; k += 20) h += `<line x1="${x0 + k * sx}" y1="18" x2="${x0 + k * sx}" y2="${k % 60 ? 22 : 26}" class="dl"/>${k % 60 ? '' : `<text x="${x0 + k * sx}" y="12" class="dt" text-anchor="middle">${k / 60}:00</text>`}`;
    lanes.forEach(([g, n, segs, hot]) => {
      if (g) { y += 8; h += `<text x="0" y="${y + 9}" class="dg-g">${g}</text>`; }
      h += `<text x="${x0 - 8}" y="${y + 9}" class="dt" text-anchor="end">${n}</text>` + segs.map(([a, b]) => `<rect x="${x0 + t(a) * sx}" y="${y + 2}" width="${Math.max(2, (t(b) - t(a)) * sx)}" height="8" class="${hot ? 'sh' : 'sb'}"/>`).join('');
      y += 16;
    });
    return `<svg class="dg" viewBox="0 0 ${w} ${y + 6}" role="img" aria-label="Sound layers of the first-week test over three minutes"><line x1="${x0}" y1="22" x2="${w - 10}" y2="22" class="dl"/>${h}</svg>`;
  },
};
const mineBlock = (e, num) => {
  const media = e.vid ? `<video src="${esc(e.vid)}" poster="${esc(e.img)}" controls playsinline preload="metadata"></video>`
    : e.audio ? `<img src="${esc(e.img)}" alt="${esc(e.cap)}" loading="lazy"><audio src="${esc(e.audio)}" controls preload="none"></audio>`
    : `<img src="${esc(e.img)}" alt="${esc(e.cap)}" loading="lazy">`;
  return `<figure class="mn"><div class="mn-m">${media}${e.still ? `<div class="mn-s"><img src="${esc(e.still)}" alt="${esc(e.stillcap)}" loading="lazy"><span>${esc(e.stillcap)}</span></div>` : ''}</div>
    <figcaption class="mn-t"><p class="mn-k"><i></i>My part</p><b>${num}</b><h4>${esc(e.cap)}</h4>${e.note ? `<p class="nt">${esc(e.note)}</p>` : ''}${e.why ? `<p class="why"><em>Why</em>${esc(e.why)}</p>` : ''}</figcaption>
    ${e.diagram && DIAG[e.diagram] ? `<div class="mn-d">${DIAG[e.diagram]()}</div>` : ''}</figure>`;
};
/* low-density sets (size: s in term.html): a contact sheet, caption on the left, small pictures in rows */
const sheet = (e, num) => {
  const P = e.parts, show = P.slice(0, 8), more = P.slice(8);
  const th = q => `<div class="sh-p"><img src="${esc(q.img)}" alt="${esc(q.cap || '')}" loading="lazy" decoding="async" style="aspect-ratio:${+q.r || 1.4}">${q.cap ? `<span>${esc(q.cap)}</span>` : ''}</div>`;
  return `<figure class="sht"><figcaption><b>${num}</b><h4>${esc(e.cap)}</h4>${e.note ? `<span class="nt">${esc(e.note)}</span>` : ''}</figcaption>
    <div class="sh-g">${show.map(th).join('')}${more.length ? `<details class="sh-m"><summary>+ ${more.length}</summary><div class="sh-g">${more.map(th).join('')}</div></details>` : ''}</div></figure>`;
};
/* a small picture opens full size; any click or Esc closes it */
document.addEventListener('click', e => {
  const im = e.target.closest && e.target.closest('.sh-p img'); if (!im) return;
  const cap = im.parentElement.querySelector('span');
  const ov = document.createElement('div'); ov.className = 'lbx';
  ov.innerHTML = `<img src="${esc(im.currentSrc || im.src)}" alt=""><p>${cap ? esc(cap.textContent) : ''}</p>`;
  const close = () => { ov.remove(); removeEventListener('keydown', k); }, k = ev => { if (ev.key === 'Escape') close(); };
  ov.addEventListener('click', close); addEventListener('keydown', k); document.body.appendChild(ov);
});
/* the calendar slide: same idea in small, lead picture large, two supporting ones, no frame */
const MVA0 = 'camera-controls disable-zoom tone-mapping="aces" exposure="1" shadow-intensity="0.9" environment-image="legacy" interaction-prompt="none"';
const mva = e => `${MVA0} camera-orbit="${esc(e.orbit || '135deg 64deg auto')}"`;
const slideHTML = it => {
  const P = it.parts; if (!P || P.length < 2) return `<img class="one" src="${esc(it.img)}" alt="${esc(it.cap)}" decoding="async" draggable="false">`;
  if (it.size === 's') return `<div class="sg6 n${Math.min(P.length, 6)}">${P.slice(0, 6).map(q => `<img src="${esc(q.img)}" alt="" decoding="async" draggable="false">`).join('')}</div>`;
  const hi = Math.min(P.length - 1, it.hero || 0), H = P[hi], S = P.filter((_, k) => k !== hi).slice(0, 2);
  const im = (q, c) => `<img class="a ${c}" src="${esc(q.img)}" alt="" decoding="async" draggable="false">`;
  return im(H, 'h ' + (H.r >= 1.2 ? 'hw' : 'ht')) + S.map((q, k) => im(q, 'q q' + k + (S.length === 1 ? ' one' : ''))).join('');
};
/* ---------- info ---------- */
let lastKey = '', lastPL = '0.0', infoOpen = false, lastProj = -1;
const lensLine = (p, li) => p.lenses.map((l, i) => `<b class="${i === li ? 'on' : ''}">${esc(l.label)}</b>`).join(' / ');
function update() {
  const s = sel(), p = PR[s[0]], l = p.lenses[s[1]], it = l.entries[s[2]], n = dayOf(s) + 1;
  lastKey = s.join('.');
  dtgt += near(n - 1, mod(dtgt, N), N);
  $('dn').textContent = dlong(n - 1); $('ctr').textContent = `${dshort(n - 1)} · ${pad(n)}/${N}`;
  $('fm').textContent = `${p.name} × ${l.label} × ${pad(s[2] + 1)} = ${dlong(n - 1)} 2026`;
  $('cap').textContent = (it.vid ? '▶ ' : it.glb ? '3D · ' : '') + it.cap;
  $('kd').textContent = it.note || l.title;
  if (s[0] !== lastProj) {
    lastProj = s[0]; const st = p.study || {}, mine = st.mine || [], tm = (st.team || {}).members || [];
    $('me').innerHTML = `<p class="k">My part · ${esc(p.name)}${tm.length ? ` <span>· ${teamLine(st)}</span>` : ''}</p><p class="mine">${mine.map(x => `<span>${esc(x)}</span>`).join('')}</p>`;
    $('ml').innerHTML = `<b>My part</b> ${mine.map(esc).join(' · ')}${tm.length ? ` <span>· ${teamLine(st)}</span>` : ''}`;
  }
  $('inf').innerHTML = `<p class="t">${esc(l.title)}</p><p>${esc(l.reflection)}</p>${it.note ? `<p class="nt"><b>${it.vid ? 'Process film' : it.glb ? '3D model' : 'Process drawing'}.</b> ${esc(it.note)}</p>` : ''}<p class="pl">${esc(p.name)} / ${lensLine(p, s[1])}</p>`;
}
function commit() {
  const s = sel(), pl = s[0] + '.' + s[1];
  if (pl !== lastPL) { lastPL = pl; tgt[2] = 0; pos[2] = 0; }      /* a new chapter starts its entries at 01 */
  if (sel().join('.') !== lastKey) update();
}

/* ---------- motion ---------- */
let raf = 0, tPrev = 0, dragging = -1, scrub = false;
function frame(t) {
  const dt = Math.min(.05, (t - tPrev) / 1000 || .016); tPrev = t; let moving = false;
  for (let k = 0; k < 3; k++) {
    if (k === dragging) { pos[k] = tgt[k]; continue; }
    const dlt = tgt[k] - pos[k];
    if (Math.abs(dlt) > .002) { pos[k] += dlt * (1 - Math.exp(-dt * 9)); moving = true; } else pos[k] = tgt[k];
  }
  if (!scrub) { const dd = dtgt - dpos; if (Math.abs(dd) > .002) { dpos += dd * (1 - Math.exp(-dt * 7)); moving = true; } else dpos = dtgt; }
  paintWheels(); paintStrip(); paintRuler();
  raf = (moving || dragging >= 0 || scrub) ? requestAnimationFrame(frame) : 0;
}
const kick = () => { if (!raf) { tPrev = performance.now(); raf = requestAnimationFrame(frame); } };
function setWheel(k, v) { tgt[k] = v; commit(); kick(); }
function goDay(n) {
  const [p, l, e] = days[mod(n, N)], s = sel();
  const c0 = Math.round(tgt[0]), c1 = Math.round(tgt[1]), c2 = Math.round(tgt[2]);
  tgt[0] = c0 + near(p, mod(c0, PR.length), PR.length);
  tgt[1] = c1 + near(l, mod(c1, PR[p].lenses.length), PR[p].lenses.length);
  if (p === s[0] && l === s[1]) tgt[2] = c2 + (e - s[2]);
  else { tgt[2] = e; pos[2] = e; lastPL = p + '.' + l; }
  commit(); kick();
}
const step = dir => goDay(dayOf(sel()) + dir);

/* wheel input: drag, wheel, click an item */
pool.forEach((w, k) => {
  let y0 = 0, start = 0, moved = false, id = null;
  w.el.addEventListener('pointerdown', e => { y0 = e.clientY; start = tgt[k]; moved = false; id = e.pointerId; w.el.setPointerCapture(id); dragging = k; kick(); });
  w.el.addEventListener('pointermove', e => { if (dragging !== k) return; const dy = e.clientY - y0; if (Math.abs(dy) > 5) moved = true; if (moved) { tgt[k] = start - dy / slot; commit(); } });
  const up = e => {
    if (dragging !== k) return; dragging = -1;
    if (moved) tgt[k] = Math.round(tgt[k]);
    else { const t = e.target.closest && e.target.closest('.it'); const node = t && w.nodes.find(p => p.n === t); if (node) tgt[k] = node.j; }
    commit(); kick();
  };
  w.el.addEventListener('pointerup', up); w.el.addEventListener('pointercancel', () => { dragging = -1; tgt[k] = Math.round(tgt[k]); commit(); kick(); });
  let acc = 0, last = 0;
  w.el.addEventListener('wheel', e => { e.preventDefault(); acc += e.deltaY; const now = performance.now(); if (Math.abs(acc) > 40 && now - last > 110) { setWheel(k, Math.round(tgt[k]) + Math.sign(acc)); acc = 0; last = now; } }, { passive: false });
});
/* sideways scrubbing: the picture strip and the day scale move the same day position */
function bindScrub(el, tap) {
  let sd = null;
  el.addEventListener('pointerdown', e => { if (e.target.closest('button,.inf,model-viewer,.bk,.lt')) return; sd = { x: e.clientX, base: dpos, moved: false }; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', e => {
    if (!sd) return; const dx = e.clientX - sd.x, sc = el === sv ? pitch : TW;
    if (!sd.moved && Math.abs(dx) > 6) { sd.moved = true; scrub = true; kick(); }
    if (sd.moved) {
      if (el === sv) { dpos = sd.base - dx / sc; const r = Math.round(dpos); if (mod(r, N) !== dayOf(sel())) goDay(r); }
      else { const r = nearestIdx(xAt(sd.base) - dx / TW); dpos = r; if (mod(r, N) !== dayOf(sel())) goDay(r); }
    }
  });
  const end = e => {
    if (!sd) return; const q = sd; sd = null; scrub = false;
    if (q.moved) {
      const dx = e.clientX - q.x;
      if (el === sv) { let t = Math.round(q.base - dx / pitch); if (t === Math.round(q.base) && Math.abs(dx) > 40) t += dx < 0 ? 1 : -1; goDay(t); }
      else goDay(nearestIdx(xAt(q.base) - dx / TW));
      kick(); return;
    }
    if (e.type !== 'pointercancel' && !infoOpen) tap(e);
  };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
}
bindScrub(sv, e => { const n = e.target.closest && e.target.closest('.sl'), node = n && slides.find(x => x.el === n); if (node && node.j !== Math.round(dpos)) goDay(node.j); else step(1); });
bindScrub($('ruler'), e => { const r = $('ruler').getBoundingClientRect(); goDay(nearestIdx(xAt(dpos) + (e.clientX - r.left - r.width / 2) / TW)); });
sv.addEventListener('wheel', e => { if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 30) { e.preventDefault(); step(Math.sign(e.deltaX)); } }, { passive: false });
$('prevBtn').addEventListener('click', () => step(-1)); $('nextBtn').addEventListener('click', () => step(1));
addEventListener('keydown', e => {
  if (e.target.closest && e.target.closest('input,textarea,video')) return;
  const r = stage.getBoundingClientRect(); if (r.bottom < innerHeight * .4 || r.top > innerHeight * .6) return;
  if (e.key === 'ArrowRight') { step(1); e.preventDefault(); } else if (e.key === 'ArrowLeft') { step(-1); e.preventDefault(); }
});
const toggleInfo = () => { infoOpen = !infoOpen; stage.classList.toggle('info-on', infoOpen); $('infoBtn').textContent = infoOpen ? 'Close' : 'Info'; };
$('infoBtn').addEventListener('click', toggleInfo);
$('infoBtn').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleInfo(); } });

/* ---------- index of every day ---------- */
{
  const peek = $('peek'); let h = '';
  days.forEach(([p, l, e], n) => {
    const P = PR[p], L = P.lenses[l], it = L.entries[e];
    h += `<a class="row${e === 0 && l === 0 && p ? ' first' : ''}" href="#top" data-n="${n}" data-img="${esc(it.img)}"><span>${dshort(n)}</span><span>${esc(P.name)}</span><span>${esc(L.label)}</span><span class="t">${esc(it.cap)}</span></a>`;
  });
  $('rows').innerHTML = h;
  $('idxSub').textContent = `${N} days · tap a row to jump the calendar there`;
  document.addEventListener('click', ev => { const r = ev.target.closest('.row,.oc'); if (!r) return; ev.preventDefault(); goDay(+r.dataset.n); scrollTo({ top: 0, behavior: 'smooth' }); });
  $('rows').addEventListener('pointermove', ev => { const r = ev.target.closest('.row'); if (!r || ev.pointerType === 'touch') { peek.style.opacity = 0; return; } if (peek.dataset.s !== r.dataset.img) { peek.src = r.dataset.img; peek.dataset.s = r.dataset.img; } peek.style.opacity = 1; peek.style.transform = `translate(${Math.min(ev.clientX + 24, innerWidth - 250)}px,${Math.max(8, ev.clientY - 80)}px)`; });
  $('rows').addEventListener('pointerleave', () => peek.style.opacity = 0);
}

/* ---------- my role: plain words, one column per project ---------- */
$('rolegrid').innerHTML = PR.map((p, i) => {
  const st = p.study || {}, tm = (st.team || {}).members || [];
  return `<article class="rcol rv"><p class="k">${ROMAN[i] || i + 1} · ${esc(p.category || '')}</p><h3><a href="#${esc(p.key)}">${esc(p.name)}</a></h3>
    <ul class="mine">${(st.mine || []).map(x => `<li>${esc(x)}</li>`).join('')}</ul>
    ${tm.length ? `<p class="nm">${teamLine(st)}</p>` : ''}</article>`;
}).join('');

/* ---------- long read: one board per project ---------- */
const CUBE = '<svg viewBox="0 0 64 64" class="cube" aria-hidden="true"><path d="M32 6 56 19v26L32 58 8 45V19z"/><path d="M8 19l24 13 24-13M32 32v26"/></svg>';
const needsViewer = [];
const ytId = u => { const m = String(u || '').match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([\w-]{6,})/); return m ? m[1] : ''; };
/* a YouTube film plays in place: the still turns into the player on click */
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('button.yt'); if (!b) return;
  const f = document.createElement('iframe');
  f.src = `https://www.youtube-nocookie.com/embed/${b.dataset.yt}?autoplay=1&rel=0&modestbranding=1&playsinline=1`;
  f.title = b.getAttribute('aria-label') || 'Film'; f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; f.allowFullscreen = true; f.className = 'ytf';
  b.replaceWith(f);
});
{
  const list = s => String(s || '').split(',').map(x => x.trim()).filter(Boolean);
  $('pjs').innerHTML = PR.map((p, i) => {
    const st = p.study, yt = /youtu/.test(p.video || ''), mp4 = /\.mp4($|\?)/.test(p.video || '');
    const hero = mp4 ? `<video src="${esc(p.video)}" poster="${esc(p.poster)}" controls playsinline preload="none"></video>`
      : yt ? `<button class="yt" type="button" data-yt="${esc(ytId(p.video))}" aria-label="Play ${esc(p.name)}"><img src="${esc(p.hero)}" alt="${esc(p.name)}" loading="lazy"><i class="yp" aria-hidden="true"></i><span class="lk">Play film</span></button>`
      : `<img src="${esc(p.hero)}" alt="${esc(p.name)}" loading="lazy">`;
    const facts = [['Role', list(p.role).join(' · ')], ['Tools', p.tools], ['Deliverables', p.deliverables]].filter(f => f[1]);
    const team = st.team || { members: [] };
    const pipe = (st.pipeline || []).map(x => { const base = String(x.img || '').split('/').pop(); const d = days.findIndex(([a, b, c]) => a === i && String((PR[a].lenses[b].entries[c].img || '')).split('/').pop() === base); return { ...x, day: d }; });
    const dec = st.decision;
    const models = (st.models || []).map((m, k) => {
      if (m.src) needsViewer.push(1);
      return `<div class="slot ${m.src ? 'on' : ''}">${m.src ? `<model-viewer src="${esc(abs(m.src))}" ${m.poster ? `poster="${esc(abs(m.poster))}"` : ''} alt="${esc(m.title)}" camera-controls auto-rotate shadow-intensity="1" loading="lazy" interaction-prompt="none"></model-viewer>`
        : `<div class="ph3">${CUBE}<span>Model slot ${pad(k + 1)}</span></div>`}<div class="sc"><b>${esc(m.title)}</b><span>${m.src ? 'Drag to orbit' : esc(m.need)}</span></div></div>`;
    }).join('');
    return `<article class="pj" id="${esc(p.key)}">
      <header class="ph rv"><span class="no">${ROMAN[i] || i + 1}.</span><h2>${esc(p.name)}</h2><ul class="meta"><li>${esc(p.category)}</li><li>${esc(p.year)}</li>${st.status ? `<li>${esc(st.status)}</li>` : ''}<li><a class="oc" href="#top" data-n="${dayIndex(i, 0, 0)}">Open in calendar ↑</a></li></ul></header>
      <div class="hero rv">${hero}</div>
      <div class="board rv">
        <div class="bt"><p class="ser">${esc(st.brief || p.summary)}</p>
          <div><p class="k">What I did</p><ul class="mine">${(st.mine || list(p.role)).map(x => `<li>${esc(x)}</li>`).join('')}</ul>
          ${team.members.length ? `<p class="nm">${teamLine(st)}</p>` : ''}</div></div>
        <section class="jr" aria-label="Design journey of ${esc(p.name)}"><nav class="pbar" aria-label="Steps"><span class="pk">Pipeline</span>${pipe.map((x, k) => `<a class="ps ${x.mine ? 'mine' : ''} ${k ? '' : 'on'}" href="#" data-k="${k}"><i></i><span>${esc(x.step)}</span></a>`).join('')}</nav><div class="jr-in">
          <div class="jr-l"><h3 class="jt">Design journey <span class="jk"><i class="sq"></i> my part <i class="sq g"></i> team</span></h3>
            <ol class="st">${pipe.map((x, k) => `<li class="stg ${x.mine ? 'mine' : ''}" data-k="${k}"><figure class="orb"><img src="${esc(abs(x.img))}" alt="${esc(x.step)}" loading="lazy" decoding="async"></figure>
              <div class="stx"><h4><span class="no">Step ${k + 1}${x.day >= 0 ? ` · <a class="oc" href="#top" data-n="${x.day}" title="Open ${dlong(x.day)} in the calendar">${dshort(x.day)}</a>` : ''}</span>${esc(x.step)}</h4><p>${esc(x.text)}</p>${x.mine ? `<em class="mt"><i class="sq"></i>My part${x.tag ? ' · ' + esc(x.tag) : ''}</em>` : ''}</div></li>`).join('')}</ol></div>
          <div class="jr-big" aria-hidden="true">${pipe.map((x, k) => `<figure class="bg${k ? '' : ' on'}"><img src="${esc(abs(x.img))}" alt="" loading="lazy" decoding="async"><figcaption>Step ${k + 1} · ${esc(x.step)}</figcaption></figure>`).join('')}</div>
          <svg class="jr-path" aria-hidden="true"></svg>
        </div></section>
        <div class="endrow">
          ${dec ? `<div class="fk"><p class="k">Key decision</p><h4 class="fq">${esc(dec.q)}</h4>
            <div class="fo"><svg class="fan" viewBox="0 0 60 100" preserveAspectRatio="none" aria-hidden="true">${dec.options.map((o, k) => `<path class="${o.chosen ? 'ch' : ''}" d="M0 50 C30 50 30 ${k ? 75 : 25} 60 ${k ? 75 : 25}" vector-effect="non-scaling-stroke"/>`).join('')}</svg>
              <div class="fb-l">${dec.options.map(o => `<div class="fb ${o.chosen ? 'ch' : ''}"><b>${esc(o.k)}</b><span>${esc(o.t)}</span>${o.chosen ? '<em>chosen</em>' : ''}</div>`).join('')}</div></div>
            <p class="fw"><b>Why.</b> ${esc(dec.why)}</p><p class="fw"><b>Result.</b> ${esc(dec.result)}</p></div>` : ''}
          ${(st.outcome || []).length ? `<div class="oc2"><p class="k">${dec ? 'Where it ends up' : 'Where it stands'}</p><ul class="out">${st.outcome.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
        </div>
      </div>
      ${p.lenses.map(l => `<div class="lens-row spn rv" id="${esc(p.key)}-${esc(l.key)}"><h3>${esc(l.label)} <a class="oc" href="#top" data-n="${dayIndex(i, p.lenses.indexOf(l), 0)}">Open in calendar ↑</a></h3><div class="lh"><p class="stmt">${esc(l.title)}</p><p class="rf">${esc(l.reflection)}</p></div>
        <div class="grid">${(() => { const out = [], buf = [], vbuf = [];
          const vflush = () => { if (vbuf.length === 2) out.push(`<div class="pair vids">${vbuf[0]}${vbuf[1].replace('<i class="sp-n"', '<i class="sp-n lo"').replace('class="oc sp-d"', 'class="oc sp-d lo"').replace('<div class="sp-e">', '<div class="sp-e lo">')}</div>`); else if (vbuf.length) out.push(vbuf[0]); vbuf.length = 0; };
          const flush = () => { if (buf.length === 2) out.push(`<div class="pair">${buf[0]}${buf[1].replace('<i class="sp-n"', '<i class="sp-n lo"').replace('class="oc sp-d"', 'class="oc sp-d lo"').replace('<div class="sp-e">', '<div class="sp-e lo">')}</div>`); else if (buf.length) out.push(buf[0].replace('class="sg ', 'class="sg solo ')); buf.length = 0; };
          l.entries.forEach((e, j) => { const num = pad(j + 1);
          const dn = dayIndex(i, p.lenses.indexOf(l), j), node = `<i class="sp-n" aria-hidden="true"></i><a class="oc sp-d" href="#top" data-n="${dn}" title="Open ${dlong(dn)} in the calendar">${dshort(dn)}</a>`;
          const nodeM = e.mine ? node.replace('class="sp-n"', 'class="sp-n mine"').replace('class="oc sp-d"', 'class="oc sp-d mine"') : node;
          if (e.mine && !(e.parts && e.parts.length > 1)) { flush(); vflush(); out.push(`<div class="sp-e">${nodeM}${mineBlock(e, num)}</div>`); return; }
          if (e.parts && e.parts.length > 1) { flush(); vflush(); out.push(`<div class="sp-e">${nodeM}${e.size === 's' && !e.mine ? sheet(e, num) : compose(e, i * 40 + j, num)}</div>`); return; }
          if (e.size === 's' && !e.vid) { flush(); vflush(); out.push(`<div class="sp-e">${node}<figure class="sg sm"><img src="${esc(e.img)}" alt="${esc(e.cap)}" loading="lazy"><figcaption><b>${num}</b>${esc(e.cap)}${e.note ? `<span class="nt">${esc(e.note)}</span>` : ''}</figcaption></figure></div>`); return; }
          if (e.glb && e.m3 === 'bake') { flush(); out.push(`<div class="sp-e">${node}<figure class="m3 fin baked"><div class="bk" data-glb="${esc(e.glb)}" data-bake="${esc(e.bake)}"><img class="lt-po" src="${esc(e.img)}" alt="${esc(e.cap)}"></div><figcaption><b>${num}</b><h4>${esc(e.cap)}</h4>${e.note ? `<span class="nt">${esc(e.note)}</span>` : ''}<label class="bk-amb"><span>Ambient light</span><input type="range" min="0" max="1.6" step="0.05" aria-label="Ambient light"></label><em class="m3h">Drag to turn · click, then scroll to zoom</em></figcaption></figure></div>`); return; }
          if (e.glb && e.m3 === 'fin') { flush(); out.push(`<div class="sp-e">${node}<figure class="m3 fin lit"><div class="lt" data-glb="${esc(e.glb)}" data-orbit="${esc(e.orbit || '')}"><img class="lt-po" src="${esc(e.img)}" alt="${esc(e.cap)}"></div><figcaption><b>${num}</b><h4>${esc(e.cap)}</h4>${e.note ? `<span class="nt">${esc(e.note)}</span>` : ''}<span class="lt-read">Light</span><em class="m3h">Drag a ring or the sun to move the light · drag elsewhere to turn · <a href="#" class="lt-reset">reset light</a></em></figcaption></figure></div>`); return; }
          if (e.glb) { flush(); needsViewer.push(1); out.push(`<div class="sp-e">${node}<figure class="m3 ${esc(e.m3)}"><model-viewer src="${esc(e.glb)}" poster="${esc(e.img)}" alt="${esc(e.cap)}" ${mva(e)} loading="lazy"></model-viewer><figcaption><b>${num}</b><h4>${esc(e.cap)}</h4>${e.note ? `<span class="nt">${esc(e.note)}</span>` : ''}<em class="m3h">Drag to turn · click, then scroll to zoom</em></figcaption></figure></div>`); return; }
          const big = e.vid || e.note;
          const html = `<div class="sp-e">${node}<figure class="sg ${big ? 'big' : ''}${e.note ? ' proc' : ''}${/\/term\/juan\//.test(e.img) ? ' free' : ''}">${e.vid ? `<video src="${esc(e.vid)}" poster="${esc(e.img)}" controls playsinline preload="none"></video>` : `<img src="${esc(e.img)}" alt="${esc(e.cap)}" loading="lazy">`}<figcaption><b>${num}</b>${esc(e.cap)}${e.note ? `<span class="nt">${esc(e.note)}</span>` : ''}</figcaption></figure></div>`;
          if (e.vid) { flush(); vbuf.push(html); if (vbuf.length === 2) vflush(); return; }    /* devlog films: two to a row */
          if (big) { flush(); vflush(); out.push(html); return; }
          vflush(); buf.push(html); if (buf.length === 2) flush(); });
          flush(); vflush(); return out.join(''); })()}</div></div>`).join('')}
      ${p.bridge ? `<p class="bridge rv">${esc(p.bridge)}</p>` : ''}
    </article>`;
  }).join('');
  if (document.querySelector('.bk[data-glb]')) loadMod('bake');
  if (document.querySelector('.lt[data-glb]')) loadMod('light');
  if (needsViewer.length) { const sc = document.createElement('script'); sc.type = 'module'; sc.src = 'https://cdn.jsdelivr.net/npm/@google/model-viewer@3.5.0/dist/model-viewer.min.js'; document.head.appendChild(sc); }
}

/* ---------- picture sets: packed by the pictures' real shapes so empty space stays under a third and never sits as one block ---------- */
{
  const CPS = [...document.querySelectorAll('.cp')];
  const unpack = el => { el.classList.remove('cpk'); el.style.paddingTop = ''; el.querySelectorAll('.cp-p,.cp-t').forEach(n => { n.style.left = n.style.top = n.style.width = ''; }); };
  const packOne = el => {
    if (innerWidth <= 760) { unpack(el); return; }
    const W = el.clientWidth; if (!W) return;
    const L = el.querySelector('.cp-h .cp-p'), T = el.querySelector('.cp-t'), S = [...el.querySelectorAll('.cp-s .cp-p')];
    const rL = +L.dataset.r || 1.4, rS = S.map(x => +x.dataset.r || 1.4), cL = L.querySelector('span') ? 30 : 0, cS = S.map(x => x.querySelector('span') ? 34 : 0);
    const fl = el.classList.contains('fl'), G = Math.round(Math.min(40, Math.max(18, W * .026))), maxH = innerHeight * .64;
    el.classList.add('cpk');
    const tH = {}, mT = w => { w = Math.round(w); if (!(w in tH)) { T.style.width = w + 'px'; tH[w] = T.offsetHeight; } return tH[w]; };
    /* try every way of sending each supporting picture to the column under the lead or the one under the text, at three sizes; keep the tightest */
    const KS = [1, .78, .58];
    let best = null;
    (rL > 1.6 ? [.56, .62, .68] : rL < .9 ? [.32, .4, .48] : [.44, .52, .6]).forEach(f => {
      const wL = Math.min(f * W, maxH * (rL < .9 ? 1.25 : 1) * rL), hL = wL / rL + cL, wB = W - wL - G, wt = Math.min(wB, 380);
      const wt2 = Math.min(wt, 300), rest = wB - wt2 - G, b2 = rest >= 200, nb = rest >= 2 * 230 + G ? 2 : 1, cw2 = (rest - (nb - 1) * G) / nb;
      /* columns: 0 under the text, 1 under the lead, 2..3 beside the text; an option may span several of them */
      const C = b2 ? [{ x: wL + G, w: wt2 }, { x: 0, w: wL }, ...Array.from({ length: nb }, (_, q) => ({ x: wL + 2 * G + wt2 + q * (cw2 + G), w: cw2 }))] : [{ x: wL + G, w: wB }, { x: 0, w: wL }];
      const O = [[0], [1]]; if (b2) { O.push([2]); if (nb > 1) O.push([3], [2, 3]); O.push(nb > 1 ? [0, 2, 3] : [0, 2]); }
      const OW = O.map(o => C[o[o.length - 1]].x + C[o[o.length - 1]].w - C[o[0]].x);
      const tw = b2 ? wt2 : wt, th = mT(tw), NO = O.length, n = S.length, combos = Math.pow(NO, n) * Math.pow(3, n);
      for (let m = 0; m < combos; m++) {
        let mm = m; const ys = [th + G, hL + G, 0, 0], P = [{ n: L, x: 0, w: wL, cs: null, y: 0 }, { n: T, x: wL + G, w: tw, cs: [0], y: 0, t: 1 }]; let area = wL * hL + tw * th;
        for (let i = 0; i < n; i++) {
          const oi = mm % NO; mm = (mm - oi) / NO; const ki = mm % 3; mm = (mm - ki) / 3;
          const o = O[oi], cw = OW[oi], cx = C[o[0]].x, y = Math.max(...o.map(c => ys[c]));
          const ws = Math.max(Math.min(cw, 200), Math.min(cw * KS[ki], maxH * .95 * rS[i])), hs = ws / rS[i] + cS[i], x = cx + (ws < cw - 4 && (i + oi) % 2 ? cw - ws : 0);
          P.push({ n: S[i], x, y, w: ws, cs: o }); o.forEach(c => { ys[c] = y + hs + G; }); area += ws * hs;
        }
        const bB = Math.max(ys[0], ys[2], ys[3]), H = Math.max(hL, bB - G, ys[1] - G), sc = 1 - area / (W * H) + Math.abs(bB - ys[1]) / H * .2 + H / innerHeight * .04 + Math.abs(f - .5) * .08;
        if (!best || sc < best.sc) best = { P, H, sc };
      }
    });
    /* apply widths, then stack the columns again with the real heights */
    best.P.forEach(q => { q.n.style.width = q.w.toFixed(1) + 'px'; q.n.style.left = (fl ? W - q.x - q.w : q.x).toFixed(1) + 'px'; const im = q.n.querySelector && q.n.querySelector('img'); if (im && !q.t) im.style.setProperty('aspect-ratio', String(q.n.dataset.r), 'important'); });
    const ys = {}; let H = 0;
    best.P.forEach(q => { const y = !q.cs ? 0 : Math.max(q.y, ...q.cs.map(c => ys[c] || 0)); q.n.style.top = y.toFixed(1) + 'px'; const h = q.n.offsetHeight; if (q.cs) q.cs.forEach(c => { ys[c] = y + h + G; }); else ys[1] = y + h + G; H = Math.max(H, y + h); });
    el.style.paddingTop = Math.ceil(H) + 'px';
  };
  const packAll = () => CPS.forEach(packOne);
  packAll(); let rt = 0; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(packAll, 150); });
  document.fonts && document.fonts.ready.then(packAll);
  /* pairs of single pictures share a row at equal height */
  const fit = im => { const pr = im.closest('.pair>.sp-e'); if (pr && im.naturalWidth) pr.style.flexGrow = (im.naturalWidth / im.naturalHeight).toFixed(3); };
  document.querySelectorAll('.pair img').forEach(im => im.complete ? fit(im) : im.addEventListener('load', () => fit(im), { once: true }));
}

document.addEventListener('pointerdown', e => { const m = e.target.closest && e.target.closest('model-viewer'); if (m) m.removeAttribute('disable-zoom'); }, true);
document.addEventListener('pointerout', e => { const m = e.target.closest && e.target.closest('model-viewer'); if (m && !m.contains(e.relatedTarget)) m.setAttribute('disable-zoom', ''); }, true);
/* ---------- journeys: a pipeline bar that follows you, and loose short strokes that trail from one step to the next ---------- */
{
  const J = [...document.querySelectorAll('.jr')].map((el, ji) => ({ el, ji, inn: el.querySelector('.jr-in'), svg: el.querySelector('.jr-path'), li: [...el.querySelectorAll('.stg')], bg: [...el.querySelectorAll('.bg')], ps: [...el.querySelectorAll('.ps')], seg: [], on: -1 }));
  const rng = seed => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const NS = 'http://www.w3.org/2000/svg';
  const build = j => {
    const r0 = j.inn.getBoundingClientRect(); if (!r0.width) return;
    const rnd = rng(7919 * (j.ji + 3)); j.svg.innerHTML = ''; j.seg = [];
    const C = j.li.map(l => { const r = l.querySelector('.orb').getBoundingClientRect(); return { x: r.left - r0.left + r.width / 2, y: r.top - r0.top + r.height / 2, r: r.width / 2 }; });
    const add = (el, y) => { j.svg.appendChild(el); j.seg.push({ ln: el, y, on: false }); };
    /* a brush-like stroke: bends gently, swells and thins along its length */
    const stroke = (a, b, t0, t1, bend, wmax, peak, ph) => {
      const L = Math.hypot(b.x - a.x, b.y - a.y), ux = (b.x - a.x) / L, uy = (b.y - a.y) / L, nx = -uy, ny = ux;
      const P = (t, o) => [a.x + ux * t + nx * o, a.y + uy * t + ny * o];
      const p0 = P(t0, 0), p2 = P(t1, 0), p1 = P((t0 + t1) / 2, bend * 2), n = 26, L1 = [], R1 = [];
      for (let i = 0; i <= n; i++) {
        const s = i / n, q = [(1 - s) * (1 - s) * p0[0] + 2 * (1 - s) * s * p1[0] + s * s * p2[0], (1 - s) * (1 - s) * p0[1] + 2 * (1 - s) * s * p1[1] + s * s * p2[1]];
        const tx = 2 * (1 - s) * (p1[0] - p0[0]) + 2 * s * (p2[0] - p1[0]), ty = 2 * (1 - s) * (p1[1] - p0[1]) + 2 * s * (p2[1] - p1[1]), tl = Math.hypot(tx, ty) || 1;
        const env = Math.pow(Math.sin(Math.PI * Math.pow(s, Math.log(.5) / Math.log(peak))), .9);
        const w = Math.max(.35, wmax * env * (1 + .22 * Math.sin(s * 9 + ph))) / 2;
        L1.push([q[0] - ty / tl * w, q[1] + tx / tl * w]); R1.push([q[0] + ty / tl * w, q[1] - tx / tl * w]);
      }
      const pts = L1.concat(R1.reverse()), el = document.createElementNS(NS, 'path');
      el.setAttribute('d', 'M' + pts.map(q => q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join('L') + 'Z'); return [el, p0[1], p2];
    };
    for (let i = 0; i < C.length - 1; i++) {
      const a = C[i], b = C[i + 1], L = Math.hypot(b.x - a.x, b.y - a.y), free0 = a.r + 14, free1 = L - b.r - 14, span = free1 - free0; if (span < 40) continue;
      const side = rnd() < .5 ? -1 : 1;
      const t0 = free0 + rnd() * span * .12, t1 = free1 - rnd() * span * .22;
      const [m, y0, end] = stroke(a, b, t0, t1, side * (8 + rnd() * 22), 1.1 + rnd() * .9, .3 + rnd() * .4, rnd() * 6); m.setAttribute('class', 'sk'); add(m, y0);
      if (rnd() < .6) { const dot = document.createElementNS(NS, 'circle'); dot.setAttribute('cx', end[0].toFixed(1)); dot.setAttribute('cy', end[1].toFixed(1)); dot.setAttribute('r', (1.4 + rnd() * .8).toFixed(1)); dot.setAttribute('class', 'sk d'); add(dot, end[1]); }
    }
  };
  const tick = () => {
    const vh = innerHeight;
    J.forEach(j => {
      const r = j.el.getBoundingClientRect(); if (r.bottom < -200 || r.top > vh + 200) return;
      const ri = j.inn.getBoundingClientRect(), line = vh * .62;
      j.seg.forEach(s => { const on = ri.top + s.y < line; if (on !== s.on) { s.on = on; s.ln.classList.toggle('v', on); } });
      let best = 0, bd = 1e9; j.li.forEach((l, k) => { const q = l.getBoundingClientRect(), dd = Math.abs(q.top + q.height / 2 - vh * .5); if (dd < bd) { bd = dd; best = k; } });
      if (best !== j.on) { j.on = best; j.li.forEach((l, k) => l.classList.toggle('on', k === best)); j.bg.forEach((b, k) => b.classList.toggle('on', k === best)); j.ps.forEach((b, k) => b.classList.toggle('on', k === best)); }
    });
  };
  J.forEach(j => j.ps.forEach((a, k) => a.addEventListener('click', e => { e.preventDefault(); const q = j.li[k].getBoundingClientRect(); scrollTo({ top: scrollY + q.top + q.height / 2 - innerHeight * .5, behavior: 'smooth' }); })));
  const rebuild = () => { J.forEach(build); J.forEach(j => { j.on = -1; }); tick(); };
  if (window.ResizeObserver) { const ro = new ResizeObserver(rebuild); J.forEach(j => ro.observe(j.inn)); }
  addEventListener('resize', rebuild); addEventListener('load', rebuild); addEventListener('scroll', tick, { passive: true }); rebuild();
}

/* ---------- the three lenses across the term ---------- */
{
  const names = PR[0].lenses.map(l => l.label);
  $('lenses').innerHTML = names.map((nm, li) => `<div><div class="w">${esc(nm)}</div>${PR.map(p => { const l = p.lenses[li]; return l ? `<p><b>${esc(p.name)}.</b> <a href="#${esc(p.key)}-${esc(l.key)}">${esc(l.title)}</a></p>` : ''; }).join('')}</div>`).join('');
}

const navLinks = [...document.querySelectorAll('#nav a[data-s]')], navSecs = navLinks.map(a => $(a.dataset.s));
const markNav = () => { let c = 0; navSecs.forEach((e, i) => { if (e && e.getBoundingClientRect().top < innerHeight * .4) c = i; }); navLinks.forEach((a, i) => a.classList.toggle('cur', i === c)); };
addEventListener('scroll', markNav, { passive: true }); markNav();
const navEl = document.querySelector('.nav'); const onS = () => navEl.classList.toggle('solid', scrollY > innerHeight * .7); addEventListener('scroll', onS, { passive: true }); onS();
/* ---------- boot ---------- */
readSlot(); addEventListener('resize', () => { readSlot(); layoutRuler(); paintWheels(); paintStrip(); paintRuler(); });
buildRuler(); update(); dpos = dtgt; paintWheels(); paintStrip(); paintRuler();
{
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .08 });
  document.querySelectorAll('.rv').forEach(el => io.observe(el));
}
})();

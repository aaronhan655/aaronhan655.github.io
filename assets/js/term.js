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

const PR = raw.projects.map(p => ({
  ...p, hero: abs(p.hero), poster: abs(p.poster), url: abs(p.url),
  video: p.video && !/^https?:/.test(p.video) ? abs(p.video) : p.video,
  lenses: p.lenses.map(l => ({ ...l, entries: [...l.entries.map(e => ({ img: abs(e.img), cap: e.cap })), ...(l.extras || []).map(x => ({ img: abs(x.img), vid: x.vid ? abs(x.vid) : '', cap: x.cap, note: x.note || '' }))] }))
}));
const days = []; PR.forEach((p, pi) => p.lenses.forEach((l, li) => l.entries.forEach((e, ei) => days.push([pi, li, ei]))));
const N = days.length;
const dayIndex = (p, l, e) => days.findIndex(d => d[0] === p && d[1] === l && d[2] === e);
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

const stage = $('top');
const pool = [0, 1, 2].map(k => {
  const el = $('wh' + k), nodes = [];
  for (let i = 0; i < 9; i++) { const n = document.createElement('div'); n.className = 'it'; el.appendChild(n); nodes.push({ n, t: null, j: 0 }); }
  return { el, nodes };
});
let slot = 78;
const readSlot = () => { const m = innerWidth < 860; slot = Math.round(Math.min(m ? 70 : 86, Math.max(m ? 54 : 60, innerHeight * (m ? .085 : .094)))); };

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

/* ---------- picture + info ---------- */
const rp = $('rp'); let lastKey = '', lastPL = '0.0', infoOpen = false;
function showImage(it) {
  const old = [...rp.querySelectorAll('.im')];
  let im;
  if (it.vid) { im = document.createElement('video'); im.className = 'im vid'; im.src = it.vid; im.poster = it.img; im.muted = true; im.loop = true; im.autoplay = true; im.playsInline = true; im.setAttribute('playsinline', ''); im.preload = 'auto'; im.play && im.play().catch(() => {}); }
  else { im = new Image(); im.className = 'im'; im.alt = it.cap || ''; im.src = it.img; im.decoding = 'async'; }
  rp.insertBefore(im, rp.firstChild);
  requestAnimationFrame(() => requestAnimationFrame(() => im.classList.add('in')));
  old.forEach(o => { o.classList.remove('in'); o.classList.add('out'); setTimeout(() => { if (o.pause) o.pause(); o.remove(); }, 900); });
}
const lensLine = (p, li) => p.lenses.map((l, i) => `<b class="${i === li ? 'on' : ''}">${esc(l.label)}</b>`).join(' / ');
function update() {
  const s = sel(), p = PR[s[0]], l = p.lenses[s[1]], it = l.entries[s[2]], n = dayOf(s) + 1;
  const key = s.join('.');
  $('dn').textContent = `[${pad(n)}/${N}]`; $('ctr').textContent = `${pad(n)}/${N}`;
  $('fm').textContent = `${p.name} × ${l.label} × ${pad(s[2] + 1)} = Day ${pad(n)}`;
  $('cap').textContent = (it.vid ? '▶ ' : '') + it.cap;
  $('inf').innerHTML = `<p class="t">${esc(l.title)}</p><p>${esc(l.reflection)}</p>${it.note ? `<p class="nt"><b>${it.vid ? 'Process film' : 'Process drawing'}.</b> ${esc(it.note)}</p>` : ''}<p class="pl">${esc(p.name)} / ${lensLine(p, s[1])}</p>`;
  if (key !== lastKey) { lastKey = key; showImage(it); }
}
function commit() {
  const s = sel(), pl = s[0] + '.' + s[1];
  if (pl !== lastPL) { lastPL = pl; tgt[2] = 0; pos[2] = 0; }      /* a new chapter starts its entries at 01 */
  if (sel().join('.') !== lastKey) update();
}

/* ---------- motion ---------- */
let raf = 0, tPrev = 0, dragging = -1;
function frame(t) {
  const dt = Math.min(.05, (t - tPrev) / 1000 || .016); tPrev = t; let moving = false;
  for (let k = 0; k < 3; k++) {
    if (k === dragging) { pos[k] = tgt[k]; continue; }
    const dlt = tgt[k] - pos[k];
    if (Math.abs(dlt) > .002) { pos[k] += dlt * (1 - Math.exp(-dt * 9)); moving = true; } else pos[k] = tgt[k];
  }
  paintWheels();
  raf = (moving || dragging >= 0) ? requestAnimationFrame(frame) : 0;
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
rp.addEventListener('click', () => step(1));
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
    h += `<a class="row${e === 0 && l === 0 && p ? ' first' : ''}" href="#top" data-n="${n}" data-img="${esc(it.img)}"><span>${pad(n + 1)}</span><span>${esc(P.name)}</span><span>${esc(L.label)}</span><span class="t">${esc(it.cap)}</span></a>`;
  });
  $('rows').innerHTML = h;
  $('idxSub').textContent = `${N} days · tap a row to set the wheels`;
  $('rows').addEventListener('click', ev => { const r = ev.target.closest('.row'); if (!r) return; ev.preventDefault(); goDay(+r.dataset.n); scrollTo({ top: 0, behavior: 'smooth' }); });
  $('rows').addEventListener('pointermove', ev => { const r = ev.target.closest('.row'); if (!r || ev.pointerType === 'touch') { peek.style.opacity = 0; return; } if (peek.dataset.s !== r.dataset.img) { peek.src = r.dataset.img; peek.dataset.s = r.dataset.img; } peek.style.opacity = 1; peek.style.transform = `translate(${Math.min(ev.clientX + 24, innerWidth - 250)}px,${Math.max(8, ev.clientY - 80)}px)`; });
  $('rows').addEventListener('pointerleave', () => peek.style.opacity = 0);
}

/* ---------- long read ---------- */
{
  const list = s => String(s || '').split(',').map(x => x.trim()).filter(Boolean);
  $('pjs').innerHTML = PR.map((p, i) => {
    const yt = /youtu/.test(p.video || ''), mp4 = /\.mp4($|\?)/.test(p.video || '');
    const hero = mp4 ? `<video src="${esc(p.video)}" poster="${esc(p.poster)}" controls playsinline preload="none"></video>`
      : `<img src="${esc(p.hero)}" alt="${esc(p.name)}" loading="lazy">${yt ? `<a class="lk" href="${esc(p.video)}" target="_blank" rel="noopener">Watch on YouTube ↗</a>` : ''}`;
    const facts = [['Role', list(p.role).join(' · ')], ['Tools', p.tools], ['Deliverables', p.deliverables]].filter(f => f[1]);
    return `<article class="pj" id="${esc(p.key)}">
      <header class="ph rv"><span class="no">${ROMAN[i] || i + 1}.</span><h2>${esc(p.name)}</h2><ul class="meta"><li>${esc(p.category)}</li><li>${esc(p.year)}</li></ul></header>
      <div class="hero rv">${hero}</div>
      <div class="cols rv"><div><p class="prem">${esc(p.summary)}</p><p class="prem" style="color:var(--mute);margin-top:10px">${esc(p.tagline)}</p></div>
        <div class="seatbox"><h3>My seat</h3><dl class="facts">${facts.map(f => `<dt>${f[0]}</dt><dd>${esc(f[1])}</dd>`).join('')}</dl><p class="key"><a href="${esc(p.url)}">Full case study ↗</a></p></div></div>
      ${p.lenses.map(l => `<div class="lens-row rv" id="${esc(p.key)}-${esc(l.key)}"><h3>${esc(l.label)}</h3><p class="stmt">${esc(l.title)}</p><p class="rf">${esc(l.reflection)}</p>
        <div class="grid">${l.entries.map((e, j) => `<figure class="${e.note ? 'proc' : ''}">${e.vid ? `<video src="${esc(e.vid)}" poster="${esc(e.img)}" controls playsinline preload="none"></video>` : `<img src="${esc(e.img)}" alt="${esc(e.cap)}" loading="lazy">`}<figcaption><b>${pad(j + 1)}</b>${esc(e.cap)}${e.note ? `<span class="nt">${esc(e.note)}</span>` : ''}</figcaption></figure>`).join('')}</div></div>`).join('')}
      ${p.bridge ? `<p class="bridge rv">${esc(p.bridge)}</p>` : ''}
    </article>`;
  }).join('');
}

/* ---------- the three lenses across the term ---------- */
{
  const names = PR[0].lenses.map(l => l.label);
  $('lenses').innerHTML = names.map((nm, li) => `<div><div class="w">${esc(nm)}</div>${PR.map(p => { const l = p.lenses[li]; return l ? `<p><b>${esc(p.name)}.</b> <a href="#${esc(p.key)}-${esc(l.key)}">${esc(l.title)}</a></p>` : ''; }).join('')}</div>`).join('');
}

const navEl = document.querySelector('.nav'); const onS = () => navEl.classList.toggle('solid', scrollY > innerHeight * .7); addEventListener('scroll', onS, { passive: true }); onS();
/* ---------- boot ---------- */
readSlot(); addEventListener('resize', () => { readSlot(); paintWheels(); });
update(); paintWheels();
{
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .08 });
  document.querySelectorAll('.rv').forEach(el => io.observe(el));
}
})();

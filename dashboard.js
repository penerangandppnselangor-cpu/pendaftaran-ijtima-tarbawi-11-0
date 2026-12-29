(() => {
  const $ = i => document.getElementById(i), API = (window.IT11 || {}).API, KUNCI = 'it11_admin', SELANG = 60000;
  const simpan = v => { try { v === null ? localStorage.removeItem(KUNCI) : localStorage.setItem(KUNCI, v); } catch {} };
  let pin = ''; try { pin = localStorage.getItem(KUNCI) || ''; } catch {}
  const WARNA = ['#8aad14', '#3d7fe0', '#d9682a', '#a65bd0', '#b98f10', '#d14b80'], KELABU = '#737a66', KOSONG = 'Belum diisi', LAIN = 'Lain-lain', SAH = 'Disahkan';
  const TAB = [['Negeri', 1], ['Kategori', 2], ['Jawatan', 3], ['Jantina', 4]], JULAT = [['7 hari', 7], ['30 hari', 30], ['Semua', 0]];
  let D = null, tab = 0, julat = 0, jam, sibuk = false;
  const nf = n => n.toLocaleString('en-MY'), rm = n => 'RM' + nf(n), pct = (a, b) => b ? Math.round(a / b * 100) + '%' : '0%';
  const el = (t, k, x) => { const e = document.createElement(t); if (k) e.className = k; if (x != null) e.textContent = x; return e; };
  const S = (t, a, x) => { const e = document.createElementNS('http://www.w3.org/2000/svg', t); for (const k in a) e.setAttribute(k, a[k]); if (x != null) e.textContent = x; return e; };
  const kot = c => { const w = el('i', 'w'); w.style.background = c; return w; };
  const jumlah = (r, i = 6) => r.reduce((a, x) => a + x[i], 0);
  const pendek = s => s.replace(/ \((DPPM|Ameerah|GAMIS|JIS).*\)/, '');
  const tkh = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const BLN = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogos', 'Sep', 'Okt', 'Nov', 'Dis'], label = s => { const d = tkh(s); return d.getDate() + ' ' + BLN[d.getMonth()]; };

  async function muat() {
    if (sibuk) return; sibuk = true; $('segar').classList.add('pusing');
    try {
      const r = await (await fetch(API, { method: 'POST', body: JSON.stringify({ aksi: 'papan', pin }) })).json();
      if (!r.ok) {
        if (r.kod === 'PIN' || !D) { keluar(); $('ralat').textContent = r.ralat; } else status(false);
        return;
      }
      D = r; simpan(pin); $('masuk').hidden = true; $('papan').hidden = false; status(true); lukis();
      if (!jam) jam = setInterval(() => { if (!document.hidden) muat(); }, SELANG);
    } catch { if (D) status(false); else $('ralat').textContent = 'Sambungan terputus. Sila cuba semula.'; }
    finally { sibuk = false; $('segar').classList.remove('pusing'); }
  }
  function status(ok) { $('live').classList.toggle('putus', !ok); $('liveTeks').textContent = ok ? 'Live' : 'Terputus, data ' + D.masa.slice(11); }
  function keluar() { clearInterval(jam); jam = null; D = null; pin = ''; simpan(null); $('papan').hidden = true; $('masuk').hidden = false; }

  // Warna ikut kumpulan, bukan kedudukan: dikira dari semua data supaya tidak berubah bila ditapis
  function kumpulan(i) {
    const m = new Map(); D.data.forEach(x => m.set(x[i], (m.get(x[i]) || 0) + x[6]));
    const nama = [...m].filter(([k]) => k !== KOSONG).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(x => x[0]);
    const had = nama.length > 6 ? 5 : 6, w = {}; nama.forEach((k, n) => w[k] = n < had ? k : LAIN);
    const senarai = nama.slice(0, had).map((k, n) => [k, WARNA[n]]);
    if (nama.length > had) senarai.push([LAIN, KELABU]);
    if (m.has(KOSONG)) { w[KOSONG] = KOSONG; senarai.push([KOSONG, nama.length > had ? '#4a5040' : KELABU]); }
    return { ke: k => w[k], senarai };
  }
  function hariHari() {
    const akhir = tkh(D.masa.slice(0, 10)), pertama = D.data.length ? tkh(D.data.map(x => x[0]).sort()[0]) : akhir, m = new Date(akhir);
    m.setDate(m.getDate() - (julat || 7) + 1); const mula = !julat && pertama < m ? pertama : m, h = [];
    for (const d = new Date(mula); d <= akhir; d.setDate(d.getDate() + 1)) h.push(iso(d));
    return h;
  }

  function lukis() {
    const A = D.data, n = jumlah(A), kini = D.masa.slice(0, 10), hi = A.filter(x => x[0] === kini), sah = A.filter(x => x[5] === SAH), neg = new Set(A.map(x => x[1]).filter(x => x !== KOSONG)).size;
    $('jPeserta').textContent = nf(n); $('jRM').textContent = nf(jumlah(A, 7)); $('cip').textContent = `+${rm(jumlah(hi, 7))} hari ini`;
    const p = (t, b, s, k, m) => { const d = el('div', k); d.append(el('h2', '', t), el('b', '', b)); if (m != null) { const w = el('div', 'meter'), i = el('i'); i.style.width = m + '%'; w.append(i); d.append(w); } d.append(el('small', '', s)); return d; };
    const sm = A.filter(x => x[5] === 'Perlu pengesahan');
    $('petak').replaceChildren(p('Daftar hari ini', nf(jumlah(hi)), rm(jumlah(hi, 7)), 'l'), p('Resit disahkan', pct(jumlah(sah), n), `${nf(jumlah(sah))} peserta, ${rm(jumlah(sah, 7))}`, 'l', n ? jumlah(sah) / n * 100 : 0),
      p('Belum disahkan', nf(n - jumlah(sah)), `${rm(jumlah(A, 7) - jumlah(sah, 7))}${sm.length ? `, ${nf(jumlah(sm))} meragukan` : ''}`), p('Negeri terlibat', neg + ' / 14', 'negeri dan wilayah'));
    $('terkini').replaceChildren(...(D.terkini.length ? D.terkini.map(x => {
      const l = el('li'), a = el('span', 'av', x.nama.split(' ').map(s => s[0]).join('').slice(0, 2)), t = el('div'), r = el('div'); t.style.minWidth = 0;
      t.append(el('b', '', x.nama.toLowerCase()), el('small', '', x.negeri === KOSONG ? x.no : x.no.replace('IT11-', '#') + ' · ' + x.negeri));
      r.append(el('span', 'rm', rm(x.rm)), el('small', '', (x.masa.slice(0, 10) === kini ? '' : label(x.masa.slice(0, 10)) + ' ') + x.masa.slice(11))); r.style.textAlign = 'right'; l.append(a, t, r); return l;
    }) : [el('li', 'kosong', 'Belum ada pendaftaran')]));
    panel();
  }

  function panel() {
    const [nm, i] = TAB[tab], G = kumpulan(i), H = hariHari(), set = new Set(H), R = D.data.filter(x => set.has(x[0])), n = jumlah(R), t = nm.toLowerCase();
    [...$('tab').children].forEach((b, k) => { b.setAttribute('aria-selected', k === tab); b.tabIndex = k === tab ? 0 : -1; });
    [...$('julat').children].forEach((b, k) => b.setAttribute('aria-pressed', JULAT[k][1] === julat));
    $('tTarikh').textContent = 'Pendaftaran harian ikut ' + t; $('nTarikh').textContent = `${label(H[0])} hingga ${label(H[H.length - 1])}`; $('tPai').textContent = 'Pecahan ' + t; $('tBar').textContent = 'Bilangan ikut ' + t;
    $('nota').textContent = i === 4 ? 'Jantina dikira daripada digit akhir nombor IC: ganjil lelaki, genap perempuan.' : D.data.some(x => x[i] === KOSONG) ? `"Belum diisi" ialah peserta yang mendaftar sebelum medan ${t} ditambah. Lengkapkan dalam Google Sheet dan carta akan dikemas kini.` : '';
    const siri = G.senarai.map(([k, w]) => ({ k, w, h: H.map(d => jumlah(R.filter(x => x[0] === d && G.ke(x[i]) === k))) })).map(s => ({ ...s, n: s.h.reduce((a, b) => a + b, 0) }));
    $('legenda').replaceChildren(...siri.map(s => { const e = el('span'); e.append(kot(s.w), pendek(s.k)); return e; }));
    harian(H, siri); pai(siri, n); bar(R, i, n);
    const T = el('table'), th = el('tr'); th.append(...['Tarikh', ...siri.map(s => pendek(s.k)), 'Jumlah', 'RM'].map(x => el('th', '', x))); T.append(th);
    [...H].reverse().forEach(d => { const q = R.filter(x => x[0] === d), k = H.indexOf(d), tr = el('tr'); tr.append(...[label(d), ...siri.map(s => s.h[k]), nf(jumlah(q)), nf(jumlah(q, 7))].map(x => el('td', '', x))); T.append(tr); });
    $('jadual').replaceChildren(T);
  }

  function harian(H, siri) {
    const c = $('cTarikh'), W = Math.max(280, c.clientWidth), Hh = 270, L = 34, B = 26, A = 22, tot = H.map((_, k) => siri.reduce((a, s) => a + s.h[k], 0)), mx = Math.max(4, ...tot);
    const kasar = mx / 4, p10 = 10 ** Math.floor(Math.log10(kasar)), lk = Math.max(1, [1, 2, 5, 10].map(x => x * p10).find(x => x >= kasar)), atas = Math.ceil(mx / lk) * lk, y = v => Hh - B - v / atas * (Hh - B - A);
    const g = S('svg', { viewBox: `0 0 ${W} ${Hh}`, role: 'img', 'aria-label': 'Carta pendaftaran harian. Angka penuh ada dalam jadual di bawah.' }), jl = (W - L) / H.length, w = Math.min(24, Math.max(3, jl * .62));
    for (let v = 0; v <= atas; v += lk) g.append(S('line', { x1: L, x2: W, y1: y(v), y2: y(v), stroke: '#2b3120' }), S('text', { x: L - 8, y: y(v) + 4, 'text-anchor': 'end' }, nf(v)));
    const tiap = Math.ceil(H.length / Math.max(1, Math.floor((W - L) / 58))), puncak = tot.lastIndexOf(Math.max(...tot));
    H.forEach((d, k) => {
      const cx = L + jl * (k + .5); let b = 0; const ada = siri.filter(s => s.h[k]);
      ada.forEach((s, q) => {
        const y1 = y(b), y2 = y(b + s.h[k]), h = Math.max(1, y1 - y2 - (q < ada.length - 1 ? 2 : 0)), yt = y1 - h, r = q === ada.length - 1 ? Math.min(4, h, w / 2) : 0, x = cx - w / 2;
        g.append(S('path', { d: `M${x} ${y1}V${yt + r}Q${x} ${yt} ${x + r} ${yt}H${x + w - r}Q${x + w} ${yt} ${x + w} ${yt + r}V${y1}Z`, fill: s.w })); b += s.h[k];
      });
      if (tot[k] && (k === puncak || k === H.length - 1)) g.append(S('text', { x: cx, y: y(tot[k]) - 7, 'text-anchor': 'middle', class: 'jum' }, nf(tot[k])));
      if ((H.length - 1 - k) % tiap === 0) g.append(S('text', { x: cx, y: Hh - 7, 'text-anchor': 'middle' }, label(d)));
      const z = S('rect', { x: L + jl * k, y: 0, width: jl, height: Hh - B, class: 'sasar', tabindex: 0, 'aria-label': `${label(d)}: ${tot[k]} peserta` });
      petua(z, label(d) + ': ' + nf(tot[k]) + ' peserta', ada.map(s => [s.w, pendek(s.k), nf(s.h[k])])); g.append(z);
    });
    c.replaceChildren(g);
  }
  function pai(siri, n) {
    const c = $('cPai'); if (!n) { c.replaceChildren(el('p', 'kosong', 'Tiada pendaftaran dalam tempoh ini')); return; }
    const g = S('svg', { viewBox: '0 0 220 220', role: 'img', 'aria-label': 'Carta pai' }), ada = siri.filter(s => s.n), J = 100, d = 64; let a = -Math.PI / 2;
    ada.forEach(s => {
      const e = a + s.n / n * Math.PI * 2, P = (r, t) => `${110 + r * Math.cos(t)} ${110 + r * Math.sin(t)}`, b = e - a > Math.PI ? 1 : 0;
      const z = ada.length === 1 ? S('circle', { cx: 110, cy: 110, r: (J + d) / 2, fill: 'none', stroke: s.w, 'stroke-width': J - d })
        : S('path', { d: `M${P(J, a)}A${J} ${J} 0 ${b} 1 ${P(J, e)}L${P(d, e)}A${d} ${d} 0 ${b} 0 ${P(d, a)}Z`, fill: s.w, stroke: '#11140d', 'stroke-width': 2 });
      petua(z, s.k, [[s.w, nf(s.n) + ' peserta', pct(s.n, n)]]); g.append(z); a = e;
    });
    g.append(S('text', { x: 110, y: 120, 'text-anchor': 'middle', class: 't1' }, nf(n)), S('text', { x: 110, y: 141, 'text-anchor': 'middle', class: 't2' }, 'peserta'));
    const u = el('ul'); ada.forEach(s => { const l = el('li'); l.append(kot(s.w), el('span', '', pendek(s.k)), el('b', '', pct(s.n, n))); u.append(l); }); c.replaceChildren(g, u);
  }
  function bar(R, i, n) {
    const m = new Map(); R.forEach(x => { const v = m.get(x[i]) || [0, 0]; v[0] += x[6]; v[1] += x[7]; m.set(x[i], v); });
    const s = [...m].sort((a, b) => (a[0] === KOSONG) - (b[0] === KOSONG) || b[1][0] - a[1][0] || a[0].localeCompare(b[0])), mx = Math.max(1, ...s.map(x => x[1][0]));
    $('cBar').replaceChildren(...(s.length ? s.map(([k, v]) => {
      const r = el('div', 'r'), j = el('div', 'j'), b = el('i'); b.style.width = `calc((100% - 54px) * ${v[0] / mx})`; if (k === KOSONG) b.style.background = KELABU;
      j.append(b, el('b', '', nf(v[0]))); r.append(el('span', k === KOSONG ? 'k' : '', pendek(k)), j); r.tabIndex = 0; petua(r, k, [[k === KOSONG ? KELABU : '#c4f12d', nf(v[0]) + ' peserta (' + pct(v[0], n) + ')', rm(v[1])]]); return r;
    }) : [el('p', 'kosong', 'Tiada pendaftaran dalam tempoh ini')]));
  }
  function petua(z, tajuk, br) {
    const T = $('tip'), buka = (x, y) => {
      T.replaceChildren(el('b', '', tajuk), ...br.map(([w, a, b]) => { const d = el('div'); d.append(kot(w), el('span', '', a), el('strong', '', b)); return d; })); T.hidden = false;
      const q = T.getBoundingClientRect(); T.style.left = Math.max(8, Math.min(innerWidth - q.width - 8, x + 14)) + 'px'; T.style.top = (y + q.height + 20 > innerHeight ? y - q.height - 12 : y + 14) + 'px';
    };
    z.addEventListener('pointermove', e => buka(e.clientX, e.clientY)); z.addEventListener('pointerdown', e => buka(e.clientX, e.clientY)); z.addEventListener('pointerleave', () => T.hidden = true);
    z.addEventListener('focus', () => { if (z.matches(':focus-visible')) { const q = z.getBoundingClientRect(); buka(q.left + q.width / 2, q.top + 20); } }); z.addEventListener('blur', () => T.hidden = true);
  }

  TAB.forEach(([t], k) => { const b = el('button', '', t); b.setAttribute('role', 'tab'); b.onclick = () => { tab = k; panel(); }; b.onkeydown = e => { const s = { ArrowRight: 1, ArrowLeft: 3 }[e.key]; if (s) { tab = (tab + s) % 4; panel(); $('tab').children[tab].focus(); } }; $('tab').append(b); });
  JULAT.forEach(([t, v]) => { const b = el('button', '', t); b.onclick = () => { julat = v; panel(); }; $('julat').append(b); });
  $('borangPin').addEventListener('submit', async e => { e.preventDefault(); $('ralat').textContent = ''; pin = $('pin').value.trim(); if (!pin) return; const b = e.submitter || e.target.querySelector('button'); b.disabled = true; b.textContent = 'Memuatkan…'; await muat(); b.disabled = false; b.textContent = 'Masuk'; $('pin').value = ''; });
  $('segar').onclick = muat; $('keluar').onclick = keluar;
  if (document.documentElement.requestFullscreen) $('penuh').onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); else $('penuh').hidden = true;
  const detik = () => { const d = new Date(); $('jam').textContent = d.toLocaleTimeString('en-GB', { timeZone: 'Asia/Kuala_Lumpur' }); $('hari').textContent = d.toLocaleDateString('ms-MY', { timeZone: 'Asia/Kuala_Lumpur', weekday: 'long', day: 'numeric', month: 'short' }); };
  detik(); setInterval(detik, 1000); document.addEventListener('visibilitychange', () => { if (!document.hidden && D) muat(); });
  let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => D && panel(), 150); });
  if (pin) muat();
})();

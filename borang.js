(() => {
  const $ = id => document.getElementById(id), f = $('borang'), MAKS = 4 * 1024 * 1024;
  const kawal = $('hantar'), sibuk = { v: false };
  let resit = null;
  const API = (window.IT11 || {}).API;
  const YURAN = 15, MAKS_ORANG = 10, senarai = $('senarai');
  const semakan = {
    nama: v => v.trim().length >= 3 || 'Isi nama penuh seperti dalam IC.',
    ic: v => icSah(v.replace(/\D/g, '')) || 'Masukkan 12 digit nombor IC yang sah.',
    telefon: v => /^(\+?60|0)\d{8,10}$/.test(v.replace(/[^\d+]/g, '')) || 'Contoh: 0123456789',
    emel: v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) || 'Contoh: nama@gmail.com',
    kriteria: v => !!v || 'Pilih kriteria peserta.', negeri: v => !!v || 'Pilih negeri.', jawatan: v => !!v || 'Pilih jawatan.'
  };
  function icSah(s) { const b = +s.slice(2, 4), h = +s.slice(4, 6); return /^\d{12}$/.test(s) && b >= 1 && b <= 12 && h >= 1 && h <= 31; }
  function tunjuk(el, m) {
    const w = el.closest('.medan'); w.classList.toggle('salah', !!m);
    w.querySelector('.ralat').textContent = m || ''; el.setAttribute('aria-invalid', !!m);
  }
  const orang = () => [...senarai.children], medan = o => [...o.querySelectorAll('[data-n]')];
  function uji(el) {
    const n = el.dataset.n, v = el.value, o = el.closest('.orang');
    if (o !== senarai.firstElementChild && !v.trim() && (n === 'telefon' || n === 'emel')) return '';
    const r = semakan[n](v); if (r !== true) return r;
    if (n === 'ic' && orang().some(q => q !== o && q.querySelector('[data-n=ic]').value.replace(/\D/g, '') === v.replace(/\D/g, ''))) return 'Nombor IC ini sudah diisi untuk peserta lain.';
    return '';
  }
  function kemas() { kawal.disabled = !API || sibuk.v || !resit; }
  let kira = 0;
  function susun() {
    orang().forEach((o, i) => {
      o.querySelector('legend').textContent = 'Peserta ' + (i + 1); o.querySelector('.buang').hidden = orang().length === 1;
      for (const n of ['telefon', 'emel']) o.querySelector(`[data-n=${n}]`).closest('.medan').querySelector('label').textContent =
        (n === 'emel' ? 'Emel' : 'No. telefon') + (i ? ' (jika ada)' : '');
    });
    const n = orang().length, rm = 'RM' + (n * YURAN).toFixed(2);
    $('bil').textContent = n; $('rm').textContent = $('rm2').textContent = rm; $('tambah').disabled = n >= MAKS_ORANG;
  }
  function tambah(fokus) {
    const o = $('tpl').content.firstElementChild.cloneNode(true), id = ++kira;
    medan(o).forEach(el => {
      const w = el.closest('.medan'); el.id = `p${id}-${el.dataset.n}`; w.querySelector('label').htmlFor = el.id;
      w.querySelector('.ralat').id = 'r-' + el.id; el.setAttribute('aria-describedby', 'r-' + el.id);
      el.addEventListener('change', () => tunjuk(el, uji(el))); el.addEventListener('input', () => {
        if (!uji(el)) tunjuk(el, '');
        if (el.dataset.n === 'ic') senarai.querySelectorAll('.salah [data-n=ic]').forEach(x => { if (!uji(x)) tunjuk(x, ''); });
      });
    });
    const dulu = senarai.lastElementChild; if (dulu) o.querySelector('[data-n=negeri]').value = dulu.querySelector('[data-n=negeri]').value;
    o.querySelector('.buang').addEventListener('click', () => { o.remove(); susun(); $('tambah').focus(); });
    senarai.append(o); susun(); if (fokus) o.querySelector('[data-n=nama]').focus();
  }
  tambah(); $('tambah').addEventListener('click', () => tambah(true));
  if (!API) $('ralatAm').textContent = 'Pendaftaran belum dibuka. Sila cuba semula nanti.';

  $('salin').addEventListener('click', async e => {
    const b = e.currentTarget;
    try { await navigator.clipboard.writeText('562405682408'); b.textContent = 'Disalin'; }
    catch { b.textContent = 'Tekan lama pada nombor untuk salin'; }
    setTimeout(() => b.textContent = 'Salin nombor akaun', 2500);
  });

  const b64 = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = no; r.readAsDataURL(blob); });
  async function kecil(file) {           // kecilkan gambar supaya cepat dihantar
    const u = URL.createObjectURL(file);
    try {
      const im = new Image(); im.src = u; await im.decode();
      const s = Math.min(1, 2000 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
      c.width = Math.round(im.naturalWidth * s); c.height = Math.round(im.naturalHeight * s);
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
      return await new Promise(r => c.toBlob(r, 'image/jpeg', .85));
    } finally { URL.revokeObjectURL(u); }
  }
  f.elements.resit.addEventListener('change', async e => {
    const file = e.target.files[0], kotak = e.target.closest('.fail'); resit = null; tunjuk(f.elements.resit, ''); kemas();
    kotak.classList.remove('ada'); $('namaFail').textContent = 'Pilih gambar atau PDF resit';
    if (!file) return;
    try {
      let blob = file;
      if (file.type !== 'application/pdf') { $('namaFail').textContent = 'Memproses gambar…'; blob = await kecil(file); }
      if (blob.size > MAKS) throw 'Fail melebihi 4MB. Pilih fail yang lebih kecil.';
      const data = await b64(blob);
      if (e.target.files[0] !== file) return;
      resit = { data }; kotak.classList.add('ada'); $('namaFail').textContent = file.name;
    } catch (x) {
      $('namaFail').textContent = 'Pilih gambar atau PDF resit';
      tunjuk(f.elements.resit, typeof x === 'string' ? x : 'Fail ini tidak dapat dibaca. Guna JPG, PNG atau PDF.');
    }
    kemas();
  });

  f.addEventListener('submit', async e => {
    e.preventDefault(); if (sibuk.v || !resit || !API) return;
    $('ralatAm').textContent = ''; let pertama;
    orang().flatMap(medan).forEach(el => { const m = uji(el); tunjuk(el, m); if (m && !pertama) pertama = el; });
    if (pertama) { pertama.focus(); return; }
    if (!f.elements.setuju.checked) { $('ralatAm').textContent = 'Tandakan kotak persetujuan sebelum menghantar.'; f.elements.setuju.focus(); return; }
    sibuk.v = true; kemas(); kawal.textContent = 'Menghantar… jangan tutup halaman ini';
    try {
      const q = { aksi: 'daftar', resit, setuju: true, laman: f.elements.laman.value };
      q.peserta = orang().map(o => Object.fromEntries(medan(o).map(el => [el.dataset.n, el.value])));
      const r = await (await fetch(API, { method: 'POST', body: JSON.stringify(q) })).json();
      if (!r.ok) {
        $('ralatAm').textContent = r.ralat;
        if (r.kod === 'SUDAH') { const a = document.createElement('a'); a.href = 'semak.html'; a.textContent = ' Semak pendaftaran anda.'; $('ralatAm').append(a); }
        return;
      }
      berjaya(r);
    } catch { $('ralatAm').textContent = 'Sambungan terputus. Semak talian internet, kemudian tekan hantar sekali lagi.'; }
    finally { sibuk.v = false; kawal.textContent = 'Hantar Pendaftaran'; kemas(); }
  });

  function berjaya(r) {
    $('keputusan').classList.toggle('satu', r.peserta.length === 1);
    $('keputusan').replaceChildren(...r.peserta.map(p => { const l = document.createElement('li'), b = document.createElement('b'); b.textContent = p.no; l.append(b, p.nama); return l; }));
    const a = $('muatTurun');
    if (r.pdf) {
      const b = Uint8Array.from(atob(r.pdf), c => c.charCodeAt(0));
      a.href = URL.createObjectURL(new Blob([b], { type: 'application/pdf' })); a.download = r.namaPdf;
    } else { a.hidden = true; $('tiadaPdf').hidden = false; }
    f.hidden = true; $('siap').hidden = false; $('siap').focus(); $('siap').scrollIntoView({ block: 'center' });
  }
})();

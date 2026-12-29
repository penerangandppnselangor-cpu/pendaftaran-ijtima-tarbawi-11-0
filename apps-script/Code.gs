/**
 * Pendaftaran Ijtimak Tarbawi 11.0 — penerima borang, penjana resit & semakan kaunter.
 * Kali pertama: jalankan fungsi `sediakan`, kemudian Deploy > New deployment > Web app
 * (Execute as: Me, Who has access: Anyone) dan salin URL /exec ke config.js.
 */
var TETAPAN = {
  SHEET_ID: 'ID_SHEET',
  FOLDER_BANK: 'ID_FOLDER_BANK',
  FOLDER_RESIT: 'ID_FOLDER_RESIT',
  TAB: 'Pendaftaran',
  AWALAN: 'IT11-',
  YURAN: 15,
  ZON: 'Asia/Kuala_Lumpur',
  MAKS_FAIL: 4 * 1024 * 1024
};
var KRITERIA = ['Pemuda/Muslimin', 'Pemudi/Muslimat', 'Mahasiswa/i (18-25 tahun)', 'Remaja (12-17 tahun)'];
var NEGERI = ['Perlis', 'Kedah', 'Pulau Pinang', 'Perak', 'Selangor', 'Wilayah Persekutuan', 'Negeri Sembilan', 'Melaka',
  'Johor', 'Pahang', 'Kelantan', 'Terengganu', 'Sabah', 'Sarawak'];
var JAWATAN = ['Pimpinan Pemuda (DPPM/DPPN/DPPK)', 'Pimpinan Pemudi (Ameerah/Nusaibah/Briged)',
  'Pimpinan Mahasiswa/i (GAMIS, SISWAPAS)', 'Ahli Biasa', 'Ahli Remaja/Mahasiswa/i (JIS/JIK)'];
var MAKS_PESERTA = 10;
var STATUS = { PROSES: 'Sedang dalam proses', SEMAK: 'Perlu pengesahan', SAH: 'Disahkan' };
var LAJUR = ['No. Pendaftaran', 'Tarikh Daftar', 'Nama Penuh', 'No. IC', 'Telefon', 'Emel', 'Kriteria Peserta', 'Negeri', 'Jawatan',
  'Yuran (RM)', 'Jumlah Dalam Resit (RM)', 'Didaftar Bersama', 'Resit Bank', 'Resit IT11', 'Status', 'Catatan Urusetia', 'Merchandise Diambil'];
var K = { NO: 1, TARIKH: 2, NAMA: 3, IC: 4, TEL: 5, EMEL: 6, KRIT: 7, NEGERI: 8, JAWATAN: 9, YURAN: 10, JUMLAH: 11, KUMPULAN: 12,
  BANK: 13, RESIT: 14, STATUS: 15, NOTA: 16, AMBIL: 17 };

/* ---------- Persediaan (jalankan sekali) ---------- */
function sediakan() {
  var ss = SpreadsheetApp.openById(TETAPAN.SHEET_ID);
  ss.setSpreadsheetTimeZone(TETAPAN.ZON);
  var s = ss.getSheetByName(TETAPAN.TAB);
  if (!s) {
    s = ss.getSheets()[0];
    if (s.getLastRow() > 0) s = ss.insertSheet();
    s.setName(TETAPAN.TAB);
  }
  // Naik taraf susunan lama (13 lajur) tanpa menghilangkan data
  if (s.getRange(1, 8).getDisplayValue() === 'Yuran (RM)') {
    s.insertColumnsAfter(8, 2);   // Jumlah Dalam Resit, Didaftar Bersama
    s.insertColumnsAfter(7, 2);   // Negeri, Jawatan
  }
  s.getRange(1, 1, 1, LAJUR.length).setValues([LAJUR])
    .setFontWeight('bold').setBackground('#0d4a37').setFontColor('#ffffff').setWrap(true);
  s.setFrozenRows(1);
  var n = s.getMaxRows() - 1;
  s.getRange(2, 1, n, 9).setNumberFormat('@');
  s.getRange(2, K.YURAN, n, 2).setNumberFormat('0.00');
  s.getRange(2, K.KUMPULAN, n, 1).setNumberFormat('@');           // IC & telefon kekal sebagai teks
  s.getRange(2, K.AMBIL, n, 1).setNumberFormat('@');
  var st = s.getRange(2, K.STATUS, n, 1);
  st.setDataValidation(SpreadsheetApp.newDataValidation()
    .requireValueInList([STATUS.PROSES, STATUS.SEMAK, STATUS.SAH], true).setAllowInvalid(false).build());
  var warna = [[STATUS.SAH, '#c9ebc0'], [STATUS.SEMAK, '#ffe0a3'], [STATUS.PROSES, '#e3e8e6']];
  s.setConditionalFormatRules(warna.map(function (w) {
    return SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo(w[0]).setBackground(w[1]).setRanges([st]).build();
  }));
  [120, 145, 250, 125, 120, 200, 200, 150, 260, 80, 110, 200, 110, 110, 165, 220, 165].forEach(function (w, i) { s.setColumnWidth(i + 1, w); });
  DriveApp.getFolderById(TETAPAN.FOLDER_BANK).getName();
  DriveApp.getFolderById(TETAPAN.FOLDER_RESIT).getName();
  var p = PropertiesService.getScriptProperties();
  if (!p.getProperty('PIN_URUSETIA')) p.setProperty('PIN_URUSETIA', String(Math.floor(100000 + Math.random() * 900000)));
  if (!p.getProperty('PIN_ADMIN')) p.setProperty('PIN_ADMIN', String(Math.floor(100000 + Math.random() * 900000)));
  // PIN boleh dilihat/ditukar di Project Settings > Script Properties
  Logger.log('Siap. PIN urusetia dan PIN admin ada di Project Settings > Script Properties.');
}

/* ---------- Pintu masuk ---------- */
function doGet() { return json_({ ok: true, sistem: 'IT11' }); }

function doPost(e) {
  try {
    var d = JSON.parse(e.postData.contents);
    if (d.aksi === 'daftar') return json_(daftar_(d));
    if (d.aksi === 'semak') return json_(semak_(d));
    if (d.aksi === 'ambil') return json_(ambil_(d));
    if (d.aksi === 'papan') return json_(papan_(d));
    return json_({ ok: false, ralat: 'Permintaan tidak sah.' });
  } catch (x) {
    if (x && x.mesra) return json_({ ok: false, ralat: x.mesra, kod: x.kod || '' });
    console.error(x && x.stack || x);
    return json_({ ok: false, ralat: 'Sistem sibuk. Sila cuba semula sebentar lagi.' });
  }
}

/* ---------- Daftar ---------- */
function daftar_(d) {
  if (d.laman) throw salah_('Permintaan tidak sah.');     // perangkap bot
  if (!d.peserta || !d.peserta.length) throw salah_('Borang telah dikemas kini. Sila muat semula halaman ini.');
  if (d.peserta.length > MAKS_PESERTA) throw salah_('Maksimum ' + MAKS_PESERTA + ' peserta bagi satu borang.');
  if (d.setuju !== true) throw salah_('Sila tandakan persetujuan.');
  var senarai = [], ada = {};
  d.peserta.forEach(function (x, i) {
    var p = peserta_(x || {}, i, senarai[0]);
    if (ada[p.ic]) throw salah_('Peserta ' + (i + 1) + ': nombor IC sama dengan peserta lain dalam borang ini.');
    ada[p.ic] = true; senarai.push(p);
  });
  var fail = bacaFail_(d.resit), n = senarai.length, jumlah = n * TETAPAN.YURAN;

  var s = helaian_(), kini = new Date(), failBank = null;
  semakBerganda_(s, senarai);
  // Muat naik dahulu; jika gagal, tiada baris separuh siap dalam Sheet
  failBank = DriveApp.getFolderById(TETAPAN.FOLDER_BANK).createFile(fail.blob.setName('SEMENTARA.' + fail.ext));
  var kunci = LockService.getScriptLock();
  try {
    kunci.waitLock(25000);
    semakBerganda_(s, senarai);
    var mula = nomborMula_(s, n);
    senarai.forEach(function (p, i) { p.no = formatNo_(mula + i); });
    var baris = s.getLastRow() + 1, lebih = baris + n - 1 - s.getMaxRows();
    if (lebih > 0) s.insertRowsAfter(s.getMaxRows(), lebih + 200);
    s.getRange(baris, 1, n, 9).setNumberFormat('@');
    s.getRange(baris, K.KUMPULAN, n, 1).setNumberFormat('@');
    s.getRange(baris, 1, n, LAJUR.length).setValues(senarai.map(function (p) {
      var lain = senarai.filter(function (q) { return q !== p; }).map(function (q) { return q.no; }).join(', ');
      return [p.no, tarikh_(kini), p.nama, p.ic, p.tel, p.emel, p.kriteria, p.negeri, p.jawatan,
        TETAPAN.YURAN, jumlah, lain, '', '', STATUS.PROSES, '', ''];
    }));
    SpreadsheetApp.flush();
  } catch (x) {
    failBank.setTrashed(true);
    throw x;
  } finally { kunci.releaseLock(); }

  // Pendaftaran sudah selamat. Kegagalan selepas ini tidak membatalkannya.
  var nos = senarai.map(function (p) { return p.no; }), semuaNo = nos.join(', '), pdf64 = '';
  var namaPdf = semuaNo + ' - ' + senarai[0].nama.replace(/[^A-Z0-9 @'.-]/g, '').trim() + '.pdf';
  try {
    failBank.setName(semuaNo + '.' + fail.ext);
    pautan_(s, nos, K.BANK, failBank.getUrl());
  } catch (x) { console.error('Resit bank ' + semuaNo + ': ' + x); }
  try {
    var pdf = Utilities.newBlob(htmlResit_(senarai, tarikh_(kini), jumlah), 'text/html', 'resit.html')
      .getAs('application/pdf').setName(namaPdf);
    pdf64 = Utilities.base64Encode(pdf.getBytes());
    pautan_(s, nos, K.RESIT, DriveApp.getFolderById(TETAPAN.FOLDER_RESIT).createFile(pdf).getUrl());
  } catch (x) { console.error('Resit IT11 ' + semuaNo + ': ' + x); }
  return { ok: true, jumlah: jumlah, namaPdf: namaPdf, pdf: pdf64,
    peserta: senarai.map(function (p) { return { no: p.no, nama: p.nama, kriteria: p.kriteria }; }) };
}

// Telefon & emel peserta tambahan boleh dikosongkan; ia mengikut peserta pertama
function peserta_(x, i, utama) {
  var siapa = 'Peserta ' + (i + 1) + ': ';
  var p = {
    nama: selamat_(teks_(x.nama, 100)).toUpperCase(), ic: String(x.ic || '').replace(/\D/g, ''),
    tel: String(x.telefon || '').replace(/[^\d+]/g, '').replace(/^\+?60/, '0'),
    emel: selamat_(teks_(x.emel, 120)).toLowerCase(), kriteria: x.kriteria, negeri: x.negeri, jawatan: x.jawatan
  };
  if (utama && !p.tel) p.tel = utama.tel;
  if (utama && !p.emel) p.emel = utama.emel;
  if (p.nama.length < 3) throw salah_(siapa + 'sila isi nama penuh.');
  if (!icSah_(p.ic)) throw salah_(siapa + 'nombor IC tidak sah. Masukkan 12 digit tanpa sengkang.');
  if (!/^0\d{8,10}$/.test(p.tel)) throw salah_(siapa + 'nombor telefon tidak sah.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.emel)) throw salah_(siapa + 'alamat emel tidak sah.');
  if (KRITERIA.indexOf(p.kriteria) < 0) throw salah_(siapa + 'sila pilih kriteria peserta.');
  if (NEGERI.indexOf(p.negeri) < 0) throw salah_(siapa + 'sila pilih negeri.');
  if (JAWATAN.indexOf(p.jawatan) < 0) throw salah_(siapa + 'sila pilih jawatan.');
  return p;
}
function semakBerganda_(s, senarai) {
  senarai.forEach(function (p, i) {
    if (cari_(s, p.ic)) throw salah_('Peserta ' + (i + 1) + ' (' + p.nama + '): nombor IC ini telah berdaftar.', 'SUDAH');
  });
}

/* ---------- Semakan kaunter ---------- */
function semak_(d) {
  var ic = String(d.ic || '').replace(/\D/g, '');
  if (ic.length !== 12) throw salah_('Masukkan 12 digit nombor IC.');
  var s = helaian_(), r = cari_(s, ic);
  if (!r) { Utilities.sleep(1000); return { ok: true, ada: false }; }   // lambatkan cubaan meneka
  return papar_(s, r);
}

function ambil_(d) {
  var c = CacheService.getScriptCache(), gagal = Number(c.get('pin_gagal') || 0);
  if (gagal >= 15) throw salah_('Terlalu banyak PIN salah. Cuba semula dalam 10 minit.');
  var pin = PropertiesService.getScriptProperties().getProperty('PIN_URUSETIA');
  if (!pin || String(d.pin || '') !== pin) {
    c.put('pin_gagal', String(gagal + 1), 600);
    throw salah_('PIN urusetia salah.');
  }
  var kunci = LockService.getScriptLock();
  kunci.waitLock(15000);
  try {
    var s = helaian_(), r = cari_(s, String(d.ic || '').replace(/\D/g, ''));
    if (!r) throw salah_('Rekod tidak dijumpai.');
    var v = s.getRange(r, 1, 1, LAJUR.length).getDisplayValues()[0];
    if (v[K.STATUS - 1] !== STATUS.SAH) throw salah_('Pendaftaran ini belum disahkan.');
    if (v[K.AMBIL - 1]) throw salah_('Merchandise sudah diambil pada ' + v[K.AMBIL - 1] + '.');
    s.getRange(r, K.AMBIL).setNumberFormat('@').setValue(tarikh_(new Date()));
    SpreadsheetApp.flush();
    return papar_(s, r);
  } finally { kunci.releaseLock(); }
}

/* ---------- Dashboard admin (tanpa IC, telefon atau emel) ---------- */
var KRITERIA_LAMA = { 'Pemuda': KRITERIA[0], 'Muslimat': KRITERIA[1], 'Mahasiswa': KRITERIA[2], 'Remaja': KRITERIA[3] };

function papan_(d) {
  var c = CacheService.getScriptCache(), gagal = Number(c.get('papan_gagal') || 0);
  if (gagal >= 15) throw salah_('Terlalu banyak PIN salah. Cuba semula dalam 10 minit.');
  var pin = PropertiesService.getScriptProperties().getProperty('PIN_ADMIN');
  if (!pin || String(d.pin || '') !== pin) {
    c.put('papan_gagal', String(gagal + 1), 600);
    throw salah_('PIN admin salah.', 'PIN');
  }
  return ringkasan_();
}
function ringkasan_() {
  var s = helaian_(), n = s.getLastRow() - 1, kira = {}, terkini = [];
  (n > 0 ? s.getRange(2, 1, n, LAJUR.length).getDisplayValues() : []).forEach(function (v) {
    var t = /^(\d{2})\/(\d{2})\/(\d{4}) (\d{2}:\d{2})/.exec(v[K.TARIKH - 1]), nama = v[K.NAMA - 1].trim();
    if (!v[0] || !t || /^(UJIAN|TEST)/i.test(nama)) return;        // rekod ujian tidak dikira
    var ic = v[K.IC - 1].replace(/\D/g, ''), krit = v[K.KRIT - 1].trim(), kosong = 'Belum diisi';
    var x = [t[3] + '-' + t[2] + '-' + t[1], v[K.NEGERI - 1].trim() || kosong, KRITERIA_LAMA[krit] || krit || kosong,
      v[K.JAWATAN - 1].trim() || kosong, ic.length === 12 ? (Number(ic.slice(-1)) % 2 ? 'Lelaki' : 'Perempuan') : kosong,
      v[K.STATUS - 1] || STATUS.PROSES];
    var kunci = x.join('|');
    if (!kira[kunci]) kira[kunci] = x.concat([0, 0]);
    kira[kunci][6]++; kira[kunci][7] += Number(v[K.YURAN - 1].replace(/[^\d.]/g, '')) || 0;
    terkini.push({ no: v[0], nama: nama.split(/\s+/).slice(0, 2).join(' '), negeri: x[1], status: x[5], masa: x[0] + ' ' + t[4], rm: Number(v[K.YURAN - 1].replace(/[^\d.]/g, '')) || 0 });
  });
  terkini.sort(function (a, b) { return a.masa < b.masa ? 1 : a.masa > b.masa ? -1 : a.no < b.no ? 1 : -1; });
  return { ok: true, masa: Utilities.formatDate(new Date(), TETAPAN.ZON, 'yyyy-MM-dd HH:mm'), data: Object.keys(kira).map(function (k) { return kira[k]; }), terkini: terkini.slice(0, 15) };
}
function ujiPapan() { Logger.log(JSON.stringify(ringkasan_())); }

function papar_(s, r) {
  var v = s.getRange(r, 1, 1, LAJUR.length).getDisplayValues()[0];
  return { ok: true, ada: true, no: v[0], tarikh: v[1], nama: v[2], ic: topeng_(v[3]), kriteria: v[K.KRIT - 1], negeri: v[K.NEGERI - 1], jawatan: v[K.JAWATAN - 1],
    status: v[K.STATUS - 1] || STATUS.PROSES, diambil: v[K.AMBIL - 1] };
}

/* ---------- Bantuan ---------- */
function helaian_() {
  var s = SpreadsheetApp.openById(TETAPAN.SHEET_ID).getSheetByName(TETAPAN.TAB);
  if (!s) throw new Error('Jalankan fungsi sediakan dahulu.');
  return s;
}
function cari_(s, ic) {
  var n = s.getLastRow() - 1;
  if (n < 1 || !ic) return 0;
  var v = s.getRange(2, K.IC, n, 1).getDisplayValues();
  for (var i = 0; i < n; i++) if (v[i][0].replace(/\D/g, '') === ic) return i + 2;
  return 0;
}
// Pembilang kekal: nombor tidak berulang walaupun baris dipadam
function nomborMula_(s, bil) {
  var p = PropertiesService.getScriptProperties(), maks = Number(p.getProperty('PEMBILANG') || 0), n = s.getLastRow() - 1;
  if (n > 0) s.getRange(2, K.NO, n, 1).getDisplayValues().forEach(function (r) {
    var m = /(\d+)$/.exec(r[0]); if (m) maks = Math.max(maks, Number(m[1]));
  });
  p.setProperty('PEMBILANG', String(maks + bil));
  return maks + 1;
}
function formatNo_(n) { return TETAPAN.AWALAN + ('000' + n).slice(-Math.max(4, String(n).length)); }
// Cari semula baris ikut nombor kerana urusetia mungkin menyusun Sheet serentak
function pautan_(s, nos, lajur, url) {
  s.getRange(2, K.NO, s.getLastRow() - 1, 1).getDisplayValues().forEach(function (r, i) {
    if (nos.indexOf(r[0]) >= 0) s.getRange(i + 2, lajur).setFormula('=HYPERLINK("' + url + '","Buka resit")');
  });
}
function bacaFail_(f) {
  if (!f || !f.data) throw salah_('Sila muat naik resit bayaran.');
  if (f.data.length > TETAPAN.MAKS_FAIL * 1.4) throw salah_('Fail resit melebihi 4MB.');
  var b = Utilities.base64Decode(f.data), h = b.slice(0, 4).map(function (x) { return (x + 256) % 256; });
  var jenis = h[0] === 0xFF && h[1] === 0xD8 ? ['jpg', 'image/jpeg'] :
    h[0] === 0x89 && h[1] === 0x50 ? ['png', 'image/png'] :
    h[0] === 0x25 && h[1] === 0x50 && h[2] === 0x44 ? ['pdf', 'application/pdf'] : null;
  if (!jenis) throw salah_('Resit mesti dalam format JPG, PNG atau PDF.');
  return { ext: jenis[0], blob: Utilities.newBlob(b, jenis[1]) };
}
function icSah_(ic) {
  if (!/^\d{12}$/.test(ic)) return false;
  var b = Number(ic.substr(2, 2)), h = Number(ic.substr(4, 2));
  return b >= 1 && b <= 12 && h >= 1 && h <= 31;
}
function topeng_(ic) { ic = String(ic).replace(/\D/g, ''); return '******-**-' + ic.slice(-4); }
function teks_(v, n) { return String(v || '').replace(/\s+/g, ' ').trim().slice(0, n); }
function selamat_(v) { return String(v).replace(/^[=+\-@'\s]+/, ''); }   // elak formula disuntik
function tarikh_(t) { return Utilities.formatDate(t, TETAPAN.ZON, 'dd/MM/yyyy HH:mm'); }
function salah_(m, kod) { return { mesra: m, kod: kod }; }
function esc_(v) { return String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function htmlResit_(ps, tarikh, jumlah) {
  function b(l, v) {
    return '<tr><td style="padding:9px 0;border-bottom:1px solid #d6eadf;color:#5b6d65;width:170px">' + l +
      '</td><td style="padding:9px 0;border-bottom:1px solid #d6eadf;font-weight:bold">' + esc_(v) + '</td></tr>';
  }
  function sel(v, kuat) { return '<td valign="top" style="padding:9px 8px 9px 0;border-bottom:1px solid #d6eadf' + (kuat ? ';font-weight:bold' : '') + '">' + v + '</td>'; }
  function rm(n) { return 'RM' + n.toFixed(2); }
  var p = ps[0], satu = ps.length === 1, isi;
  if (satu) {
    isi = '<div style="margin:24px 0 6px;color:#5b6d65">No. Pendaftaran</div>' +
      '<div style="font-size:32px;font-weight:bold;color:#0b3f2f;margin-bottom:16px">' + p.no + '</div><table width="100%" cellspacing="0">' +
      b('Nama', p.nama) + b('No. IC', topeng_(p.ic)) + b('Kriteria peserta', p.kriteria) + b('Negeri', p.negeri) + b('Jawatan', p.jawatan) + b('Yuran', rm(jumlah));
  } else {
    isi = '<div style="font-size:18px;font-weight:bold;color:#0b3f2f;margin:24px 0 8px">' + ps.length + ' peserta</div>' +
      '<table width="100%" cellspacing="0" style="margin-bottom:18px"><tr style="color:#5b6d65">' + ['No. Pendaftaran', 'Nama dan no. IC', 'Kriteria', 'Negeri'].map(function (t) { return sel(t); }).join('') + '</tr>' +
      ps.map(function (q) {
        return '<tr>' + sel('<span style="white-space:nowrap">' + q.no + '</span>', true) + sel('<b>' + esc_(q.nama) + '</b><br>' + topeng_(q.ic)) + sel(esc_(q.kriteria) + '<br>' + esc_(q.jawatan)) + sel(esc_(q.negeri)) + '</tr>';
      }).join('') + '</table><table width="100%" cellspacing="0">' + b('Jumlah yuran', rm(jumlah) + ' (' + ps.length + ' x ' + rm(TETAPAN.YURAN) + ')');
  }
  return '<html><head><meta charset="utf-8"></head><body style="font-family:Arial,sans-serif;color:#10241c;font-size:13px;margin:24px">' +
    '<table width="100%" cellspacing="0" style="border-bottom:4px solid #8cc63f"><tr>' +
    '<td width="90" style="padding-bottom:14px"><img src="' + LOGO_IT11 + '" width="76" height="76"></td>' +
    '<td style="padding-bottom:14px"><div style="font-size:20px;font-weight:bold;color:#0b3f2f">Ijtimak Tarbawi 11.0</div>' +
    '<div>Dewan Pemuda PAS Malaysia</div></td>' +
    '<td align="right" style="padding-bottom:14px"><div style="font-size:18px;font-weight:bold;color:#17704f">RESIT PENDAFTARAN</div>' +
    '<div>' + esc_(tarikh) + '</div></td></tr></table>' + isi +
    b('Dibayar kepada', 'Pertubuhan Wadah Ilmu (Maybank)') + b('Rujukan', 'IT11') + b('Program', '22 & 23 Januari 2027, MTIS Temerloh, Pahang') + '</table>' +
    '<div style="margin-top:22px;padding:13px 15px;background:#eef7f2;border-left:4px solid #8cc63f">' +
    'Resit bank telah diterima dan akan disemak oleh urusetia. Pendaftaran sah selepas status bertukar kepada <b>Disahkan</b>.</div>' +
    '<p style="color:#5b6d65">Di kaunter pendaftaran, imbas kod QR dan masukkan nombor IC ' + (satu ? 'anda' : 'setiap peserta') + '.</p>' +
    '<p style="color:#5b6d65;font-size:11px;margin-top:26px">Resit ini dijana oleh komputer. Tandatangan tidak diperlukan.</p></body></html>';
}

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
var KATEGORI = ['Remaja', 'Mahasiswa', 'Pemuda', 'Muslimat', 'Dewan Ulama',
  'Dewan Himpunan Penyokong PAS', 'PAS Kawasan', 'Pimpinan Negeri', 'Pimpinan Pusat'];
var STATUS = { PROSES: 'Sedang dalam proses', SEMAK: 'Perlu pengesahan', SAH: 'Disahkan' };
var LAJUR = ['No. Pendaftaran', 'Tarikh Daftar', 'Nama Penuh', 'No. IC', 'Telefon', 'Emel', 'Kategori',
  'Yuran (RM)', 'Resit Bank', 'Resit IT11', 'Status', 'Catatan Urusetia', 'Merchandise Diambil'];
var K = { NO: 1, TARIKH: 2, NAMA: 3, IC: 4, TEL: 5, EMEL: 6, KAT: 7, YURAN: 8, BANK: 9, RESIT: 10, STATUS: 11, NOTA: 12, AMBIL: 13 };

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
  s.getRange(1, 1, 1, LAJUR.length).setValues([LAJUR])
    .setFontWeight('bold').setBackground('#0d4a37').setFontColor('#ffffff').setWrap(true);
  s.setFrozenRows(1);
  var n = s.getMaxRows() - 1;
  s.getRange(2, 1, n, 7).setNumberFormat('@');           // IC & telefon kekal sebagai teks
  s.getRange(2, K.AMBIL, n, 1).setNumberFormat('@');
  var st = s.getRange(2, K.STATUS, n, 1);
  st.setDataValidation(SpreadsheetApp.newDataValidation()
    .requireValueInList([STATUS.PROSES, STATUS.SEMAK, STATUS.SAH], true).setAllowInvalid(false).build());
  var warna = [[STATUS.SAH, '#c9ebc0'], [STATUS.SEMAK, '#ffe0a3'], [STATUS.PROSES, '#e3e8e6']];
  s.setConditionalFormatRules(warna.map(function (w) {
    return SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo(w[0]).setBackground(w[1]).setRanges([st]).build();
  }));
  [120, 145, 250, 125, 120, 200, 200, 80, 110, 110, 165, 220, 165].forEach(function (w, i) { s.setColumnWidth(i + 1, w); });
  DriveApp.getFolderById(TETAPAN.FOLDER_BANK).getName();
  DriveApp.getFolderById(TETAPAN.FOLDER_RESIT).getName();
  var p = PropertiesService.getScriptProperties();
  if (!p.getProperty('PIN_URUSETIA')) p.setProperty('PIN_URUSETIA', String(Math.floor(100000 + Math.random() * 900000)));
  // PIN boleh dilihat/ditukar di Project Settings > Script Properties
  Logger.log('Siap. PIN urusetia ada di Project Settings > Script Properties.');
}

/* ---------- Pintu masuk ---------- */
function doGet() { return json_({ ok: true, sistem: 'IT11' }); }

function doPost(e) {
  try {
    var d = JSON.parse(e.postData.contents);
    if (d.aksi === 'daftar') return json_(daftar_(d));
    if (d.aksi === 'semak') return json_(semak_(d));
    if (d.aksi === 'ambil') return json_(ambil_(d));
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
  var nama = teks_(d.nama, 100).toUpperCase(), ic = String(d.ic || '').replace(/\D/g, '');
  var tel = String(d.telefon || '').replace(/[^\d+]/g, '').replace(/^\+?60/, '0'), emel = teks_(d.emel, 120).toLowerCase();
  if (nama.length < 3) throw salah_('Sila isi nama penuh.');
  if (!icSah_(ic)) throw salah_('Nombor IC tidak sah. Masukkan 12 digit tanpa sengkang.');
  if (!/^0\d{8,10}$/.test(tel)) throw salah_('Nombor telefon tidak sah.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emel)) throw salah_('Alamat emel tidak sah.');
  if (KATEGORI.indexOf(d.kategori) < 0) throw salah_('Sila pilih kategori.');
  if (d.setuju !== true) throw salah_('Sila tandakan persetujuan.');
  var fail = bacaFail_(d.resit);

  var s = helaian_(), no, baris, kini = new Date(), failBank = null;
  if (cari_(s, ic)) throw sudah_();
  // Muat naik dahulu; jika gagal, tiada baris separuh siap dalam Sheet
  failBank = DriveApp.getFolderById(TETAPAN.FOLDER_BANK).createFile(fail.blob.setName('SEMENTARA.' + fail.ext));
  var kunci = LockService.getScriptLock();
  try {
    kunci.waitLock(25000);
    if (cari_(s, ic)) throw sudah_();
    no = nomborBaru_(s);
    baris = s.getLastRow() + 1;
    if (baris > s.getMaxRows()) s.insertRowsAfter(s.getMaxRows(), 200);
    s.getRange(baris, 1, 1, 7).setNumberFormat('@');
    s.getRange(baris, 1, 1, LAJUR.length).setValues([[no, tarikh_(kini), selamat_(nama), ic, selamat_(tel), selamat_(emel),
      d.kategori, TETAPAN.YURAN, '', '', STATUS.PROSES, '', '']]);
    SpreadsheetApp.flush();
  } catch (x) {
    failBank.setTrashed(true);
    throw x;
  } finally { kunci.releaseLock(); }

  // Pendaftaran sudah selamat. Kegagalan selepas ini tidak membatalkannya.
  var pdf64 = '', namaPdf = no + ' - ' + nama.replace(/[^A-Z0-9 @'.-]/g, '').trim() + '.pdf';
  try {
    failBank.setName(no + '.' + fail.ext);
    pautan_(s, no, K.BANK, failBank.getUrl());
  } catch (x) { console.error('Resit bank ' + no + ': ' + x); }
  try {
    var pdf = Utilities.newBlob(htmlResit_({ no: no, nama: nama, ic: topeng_(ic), kategori: d.kategori, tarikh: tarikh_(kini) }),
      'text/html', no + '.html').getAs('application/pdf').setName(namaPdf);
    pdf64 = Utilities.base64Encode(pdf.getBytes());
    pautan_(s, no, K.RESIT, DriveApp.getFolderById(TETAPAN.FOLDER_RESIT).createFile(pdf).getUrl());
  } catch (x) { console.error('Resit IT11 ' + no + ': ' + x); }
  return { ok: true, no: no, nama: nama, ic: topeng_(ic), kategori: d.kategori, tarikh: tarikh_(kini), namaPdf: namaPdf, pdf: pdf64 };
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

function papar_(s, r) {
  var v = s.getRange(r, 1, 1, LAJUR.length).getDisplayValues()[0];
  return { ok: true, ada: true, no: v[0], tarikh: v[1], nama: v[2], ic: topeng_(v[3]), kategori: v[K.KAT - 1],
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
function nomborBaru_(s) {
  var p = PropertiesService.getScriptProperties(), maks = Number(p.getProperty('PEMBILANG') || 0), n = s.getLastRow() - 1;
  if (n > 0) s.getRange(2, K.NO, n, 1).getDisplayValues().forEach(function (r) {
    var m = /(\d+)$/.exec(r[0]); if (m) maks = Math.max(maks, Number(m[1]));
  });
  p.setProperty('PEMBILANG', String(++maks));
  return TETAPAN.AWALAN + ('000' + maks).slice(-Math.max(4, String(maks).length));
}
// Cari semula baris ikut nombor kerana urusetia mungkin menyusun Sheet serentak
function pautan_(s, no, lajur, url) {
  var v = s.getRange(2, K.NO, s.getLastRow() - 1, 1).getDisplayValues();
  for (var i = 0; i < v.length; i++) if (v[i][0] === no) {
    s.getRange(i + 2, lajur).setFormula('=HYPERLINK("' + url + '","Buka resit")'); return;
  }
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
function sudah_() { return salah_('Nombor IC ini telah berdaftar.', 'SUDAH'); }
function esc_(v) { return String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function htmlResit_(r) {
  function b(l, v) {
    return '<tr><td style="padding:9px 0;border-bottom:1px solid #d6eadf;color:#5b6d65;width:170px">' + l +
      '</td><td style="padding:9px 0;border-bottom:1px solid #d6eadf;font-weight:bold">' + esc_(v) + '</td></tr>';
  }
  return '<html><head><meta charset="utf-8"></head><body style="font-family:Arial,sans-serif;color:#10241c;font-size:13px;margin:24px">' +
    '<table width="100%" cellspacing="0" style="border-bottom:4px solid #8cc63f"><tr>' +
    '<td width="90" style="padding-bottom:14px"><img src="' + LOGO_IT11 + '" width="76" height="76"></td>' +
    '<td style="padding-bottom:14px"><div style="font-size:20px;font-weight:bold;color:#0b3f2f">Ijtimak Tarbawi 11.0</div>' +
    '<div>Dewan Pemuda PAS Malaysia</div></td>' +
    '<td align="right" style="padding-bottom:14px"><div style="font-size:18px;font-weight:bold;color:#17704f">RESIT PENDAFTARAN</div>' +
    '<div>' + esc_(r.tarikh) + '</div></td></tr></table>' +
    '<div style="margin:24px 0 6px;color:#5b6d65">No. Pendaftaran</div>' +
    '<div style="font-size:32px;font-weight:bold;color:#0b3f2f;margin-bottom:16px">' + r.no + '</div>' +
    '<table width="100%" cellspacing="0">' + b('Nama', r.nama) + b('No. IC', r.ic) + b('Kategori', r.kategori) +
    b('Yuran', 'RM' + TETAPAN.YURAN.toFixed(2)) + b('Dibayar kepada', 'Pertubuhan Wadah Ilmu (Maybank)') +
    b('Rujukan', 'IT11') + b('Program', '22 & 23 Januari 2027, MTIS Temerloh, Pahang') + '</table>' +
    '<div style="margin-top:22px;padding:13px 15px;background:#eef7f2;border-left:4px solid #8cc63f">' +
    'Resit bank telah diterima dan akan disemak oleh urusetia. Pendaftaran sah selepas status bertukar kepada <b>Disahkan</b>.</div>' +
    '<p style="color:#5b6d65">Di kaunter pendaftaran, imbas kod QR dan masukkan nombor IC anda.</p>' +
    '<p style="color:#5b6d65;font-size:11px;margin-top:26px">Resit ini dijana oleh komputer. Tandatangan tidak diperlukan.</p></body></html>';
}

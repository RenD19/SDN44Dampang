/**
 * Server penerima nilai Kuis PAI SDN 44 Dampang (kelas 4, 5, 6) ke SATU Google Sheet.
 *
 * - Sheet "Pengaturan": token, status (BUKA/TUTUP), "Tampilkan nilai" (YA/TIDAK, bawaan TIDAK = nilai disembunyikan),
 *   dan "Durasi (menit)" (bawaan 90) tiap kuis.
 *   Ubah di sini, tidak perlu deploy ulang.
 * - Tab hasil per paket soal dan kelas, misalnya "4A Soal 1" dan "4A Soal 2": satu baris untuk setiap siswa yang mengirim jawaban.
 *   Soal 1 = folder soal1/, Soal 2 = folder soal2/. Keduanya memakai spreadsheet yang sama.
 * - Tab "Rekap Nilai": dibuat lewat menu Kuis PAI → Rekap nilai (fungsi rekapNilai).
 *
 * Cara pasang: lihat apps-script/README.md.
 */

var KUIS = {
  pai4_1: { judul: 'SAS PAI Kelas IV (Soal 1)', kelas: ['4A'], tokenAwal: 'PAI4', tab: 'Soal 1' },
  pai5_1: { judul: 'SAS PAI Kelas V (Soal 1)', kelas: ['5A', '5B'], tokenAwal: 'PAI5', tab: 'Soal 1' },
  pai6_1: { judul: 'PAS PAI Kelas VI (Soal 1)', kelas: ['6A', '6B'], tokenAwal: 'PAI6', tab: 'Soal 1' },
  pai4_2: { judul: 'SAS PAI Kelas IV (Soal 2)', kelas: ['4A'], tokenAwal: 'PAI4', tab: 'Soal 2' },
  pai5_2: { judul: 'SAS PAI Kelas V (Soal 2)', kelas: ['5A', '5B'], tokenAwal: 'PAI5', tab: 'Soal 2' },
  pai6_2: { judul: 'PAS PAI Kelas VI (Soal 2)', kelas: ['6A', '6B'], tokenAwal: 'PAI6', tab: 'Soal 2' }
};

/** Nama tab hasil untuk satu kelas pada satu paket soal, misalnya "4A Soal 2". */
function tab_(kuisId, kelas) { return kelas + ' ' + KUIS[kuisId].tab; }
var SHEET_PENGATURAN = 'Pengaturan';
var KOLOM_TAMPIL = 'Tampilkan nilai';
var KOLOM_DURASI = 'Durasi (menit)';
var DURASI_AWAL = 90;
var KOLOM_TETAP = ['Waktu kirim', 'Nama', 'Kelas', 'Kuis', 'Nilai otomatis', 'Benar penuh', 'Jumlah soal dinilai', 'Tuntas (KKTP)',
  'Lama mengerjakan (menit)', 'Keluar dari halaman', 'Terkirim otomatis (waktu habis)'];

/** Jalankan dari editor (pilih fungsi "siapkan" lalu Run) untuk membuat sheet Pengaturan dan sheet kelas.
 *  Aman dijalankan ulang: data yang sudah ada tidak diubah, hanya kolom/sheet yang belum ada yang ditambahkan. */
function siapkan() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var p = ss.getSheetByName(SHEET_PENGATURAN) || ss.insertSheet(SHEET_PENGATURAN, 0);
  if (p.getLastRow() === 0) {
    p.appendRow(['Kuis', 'Judul', 'Token', 'Status', 'Catatan', KOLOM_TAMPIL, KOLOM_DURASI]);
    p.getRange('1:1').setFontWeight('bold');
    p.setFrozenRows(1);
  }
  // Sheet lama (dibuat sebelum ada pengaturan ini): tambahkan kolom yang belum ada beserta nilai bawaannya
  tambahKolom_(p, KOLOM_TAMPIL, 'TIDAK');
  tambahKolom_(p, KOLOM_DURASI, DURASI_AWAL);
  // Tambahkan baris kuis yang belum ada (misalnya paket Soal 1/Soal 2 baru); baris yang sudah ada tidak diubah
  var kepala = p.getRange(1, 1, 1, p.getLastColumn()).getValues()[0];
  var ada = p.getLastRow() > 1 ? p.getRange(2, 1, p.getLastRow() - 1, 1).getValues().map(function (r) { return String(r[0]).trim(); }) : [];
  Object.keys(KUIS).forEach(function (id) {
    if (ada.indexOf(id) >= 0) return;
    var isi = { 'Kuis': id, 'Judul': KUIS[id].judul, 'Token': KUIS[id].tokenAwal, 'Status': 'BUKA',
      'Catatan': 'Status BUKA atau TUTUP. Token tidak membedakan huruf besar/kecil.' };
    isi[KOLOM_TAMPIL] = 'TIDAK'; isi[KOLOM_DURASI] = DURASI_AWAL;
    p.appendRow(kepala.map(function (h) { return h in isi ? isi[h] : ''; }));
  });
  Object.keys(KUIS).forEach(function (id) {
    KUIS[id].kelas.forEach(function (k) { if (!ss.getSheetByName(tab_(id, k))) ss.insertSheet(tab_(id, k)); });
  });
}

function tambahKolom_(p, nama, isi) {
  var kepala = p.getRange(1, 1, 1, Math.max(1, p.getLastColumn())).getValues()[0];
  if (kepala.indexOf(nama) >= 0) return;
  var kol = kepala.length + 1;
  while (kol > 1 && kepala[kol - 2] === '') kol--;   // isi kolom kosong di ujung lebih dulu
  p.getRange(1, kol).setValue(nama).setFontWeight('bold');
  for (var r = 2; r <= p.getLastRow(); r++) p.getRange(r, kol).setValue(isi);
}

function doGet() {
  return json_({ ok: true, pesan: 'Server Kuis PAI aktif.' });
}

function doPost(e) {
  var lewatForm = !!(e && e.parameter && e.parameter.payload);
  var d = {}, r;
  try {
    d = JSON.parse(lewatForm ? e.parameter.payload : e.postData.contents);
    r = layani_(d);
  } catch (err) {
    r = { ok: false, pesan: 'Terjadi kesalahan di server. Coba lagi.' };
    console.error(err);
  }
  r.reqId = d.reqId;
  if (lewatForm) {
    var isi = JSON.stringify({ kuisMatriks: true, data: r }).replace(/</g, '\\u003c');
    return HtmlService.createHtmlOutput('<script>window.top.postMessage(' + isi + ', "*");</script>')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  }
  return json_(r);
}

function layani_(d) {
  var kuis = KUIS[d.kuis];
  if (!kuis) return { ok: false, pesan: 'Kuis tidak dikenal.' };
  if (d.aksi === 'info') {   // dibaca saat halaman dibuka, sebelum siswa login (tidak memuat token)
    var info = pengaturan_(d.kuis);
    return { ok: true, durasi: info ? info.durasi : DURASI_AWAL };
  }
  var kelas = String(d.kelas || '');
  if (kuis.kelas.indexOf(kelas) < 0) return { ok: false, pesan: 'Kelas tidak sesuai dengan kuis ini.' };
  var nama = String(d.nama || '').replace(/\s+/g, ' ').trim().slice(0, 60);
  if (nama.length < 3) return { ok: false, pesan: 'Tulis nama lengkap, minimal 3 huruf.' };

  var atur = pengaturan_(d.kuis);
  if (!atur) return { ok: false, pesan: 'Kuis belum diatur. Guru perlu menjalankan fungsi siapkan.' };
  if (String(d.token || '').trim().toUpperCase() !== String(atur.token).trim().toUpperCase())
    return { ok: false, pesan: 'Token salah. Periksa token yang dibacakan guru.' };

  if (d.aksi === 'masuk') {
    if (String(atur.status).trim().toUpperCase() !== 'BUKA') return { ok: false, pesan: 'Kuis belum dibuka. Tunggu aba-aba guru.' };
    if (sudahKirim_(kelas, d.kuis, nama)) return { ok: false, pesan: 'Nama ini sudah mengirim jawaban. Hubungi guru jika perlu mengulang.' };
    return { ok: true, tampilkanNilai: atur.tampilkan, durasi: atur.durasi };
  }

  if (d.aksi === 'kirim') {
    var kunci = LockService.getScriptLock();
    kunci.waitLock(20000);
    try {
      if (sudahKirim_(kelas, d.kuis, nama)) return { ok: true, catatan: 'sudah tercatat', tampilkanNilai: atur.tampilkan };
      var ss = SpreadsheetApp.getActiveSpreadsheet(), namaTab = tab_(d.kuis, kelas);
      var sh = ss.getSheetByName(namaTab) || ss.insertSheet(namaTab);
      var skor = d.skor || {}, uraian = d.uraian || {};
      var noSkor = Object.keys(skor).map(Number).sort(function (a, b) { return a - b; });
      var noUraian = Object.keys(uraian).map(Number).sort(function (a, b) { return a - b; });
      // Pedoman penskoran: skor per soal sudah berbobot (PG 1, PG kompleks/benar-salah 2, menjodohkan 3, isian 2).
      // Guru mengisi kolom "Skor uraian n" (0 sampai bobotnya, bawaan 5); kolom "Nilai akhir" menghitung sendiri
      // = (skor otomatis + skor uraian) ÷ skor maksimal × 100.
      var pakaiBobot = Number(d.skorMaks) > 0, bobotUr = d.bobotUraian || [];
      var kepala = KOLOM_TETAP.concat(noSkor.map(function (n) { return 'Skor ' + n; }), noUraian.map(function (n) { return 'Uraian ' + n; }),
        pakaiBobot ? ['Skor otomatis (maks ' + (Number(d.skorOtomatisMaks) || 0) + ')'].concat(noUraian.map(function (n, i) { return 'Skor uraian ' + n + ' (0-' + (Number(bobotUr[i]) || 5) + ')'; }), ['Nilai akhir (dari ' + Number(d.skorMaks) + ')']) : [],
        ['Jawaban (data)']);
      if (sh.getLastRow() === 0) {
        sh.appendRow(kepala);
        sh.getRange(1, 1, 1, kepala.length).setFontWeight('bold');
        sh.setFrozenRows(1);
      }
      var baris = [new Date(), nama, kelas, kuis.judul, Number(d.nilai) || 0, Number(d.penuh) || 0, Number(d.jumlah) || 0,
        d.tuntas ? 'Ya' : 'Belum', d.lamaMenit === '' ? '' : Number(d.lamaMenit), Number(d.keluar) || 0, d.otomatis ? 'Ya' : 'Tidak']
        .concat(noSkor.map(function (n) { return Number(skor[n]); }), noUraian.map(function (n) { return String(uraian[n] || '').slice(0, 5000); }),
          pakaiBobot ? [Number(d.skorOtomatis) || 0].concat(noUraian.map(function () { return ''; }), ['']) : [],
          [JSON.stringify(d.jawaban || {}).slice(0, 45000)]);
      sh.appendRow(baris.map(aman_));
      if (pakaiBobot) {
        var r = sh.getLastRow(), kOto = KOLOM_TETAP.length + noSkor.length + noUraian.length + 1, kAkhir = kOto + noUraian.length + 1;
        var sel = function (k) { return sh.getRange(r, k).getA1Notation(); };
        var jumlahUr = noUraian.length ? '+SUM(' + sel(kOto + 1) + ':' + sel(kOto + noUraian.length) + ')' : '';
        sh.getRange(r, kAkhir).setFormula('=ROUND((' + sel(kOto) + jumlahUr + ')/' + Number(d.skorMaks) + '*100,1)');
      }
      return { ok: true, tampilkanNilai: atur.tampilkan };
    } finally {
      kunci.releaseLock();
    }
  }
  return { ok: false, pesan: 'Permintaan tidak dikenal.' };
}

function pengaturan_(id) {
  var p = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_PENGATURAN);
  if (!p) return null;
  var v = p.getDataRange().getValues(), kt = v[0].indexOf(KOLOM_TAMPIL), kd = v[0].indexOf(KOLOM_DURASI);
  for (var i = 1; i < v.length; i++) if (String(v[i][0]).trim() === id) {
    var tp = kt < 0 ? '' : String(v[i][kt]).trim().toUpperCase();   // kosong / kolom tidak ada = nilai disembunyikan
    var dr = kd < 0 ? NaN : Number(String(v[i][kd]).replace(',', '.'));   // kosong / tidak valid = 90 menit
    return { token: v[i][2], status: v[i][3], tampilkan: tp === 'YA' || tp === 'Y' || tp === 'ON' || tp === 'TRUE' || tp === '1',
      durasi: dr >= 1 && dr <= 600 ? Math.round(dr) : DURASI_AWAL };
  }
  return null;
}

function sudahKirim_(kelas, kuisId, nama) {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(tab_(kuisId, kelas));
  if (!sh || sh.getLastRow() < 2) return false;
  var judul = KUIS[kuisId].judul, cari = normal_(nama);
  var v = sh.getRange(2, 2, sh.getLastRow() - 1, 3).getValues(); // Nama, Kelas, Kuis
  return v.some(function (r) { return normal_(r[0]) === cari && String(r[2]) === judul; });
}

function normal_(t) { return String(t || '').toLowerCase().replace(/[^a-z0-9]/g, ''); }

/** Cegah teks siswa terbaca sebagai rumus di Sheet. */
function aman_(v) { return typeof v === 'string' && /^[=+\-@]/.test(v) ? "'" + v : v; }

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

/* ===================== Rekap nilai ===================== */
var SHEET_REKAP = 'Rekap Nilai';
var KKTP = 75;
var PAKET = ['Soal 1', 'Soal 2'];

/** Menu "Kuis PAI" muncul otomatis setiap kali spreadsheet dibuka. */
function onOpen() {
  SpreadsheetApp.getUi().createMenu('Kuis PAI')
    .addItem('Rekap nilai', 'rekapNilai')
    .addSeparator()
    .addItem('Siapkan sheet', 'siapkan')
    .addToUi();
}

/** Membuat ulang tab "Rekap Nilai" dari semua tab hasil (Soal 1 dan Soal 2).
 *  Nilai = "Nilai akhir" bila kolomnya ada (sudah termasuk skor uraian yang diisi guru), selain itu "Nilai otomatis".
 *  Aman dijalankan berkali-kali: hanya tab Rekap Nilai yang ditulis ulang, tab hasil tidak diubah. */
function rekapNilai() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var kelasUrut = [], siswa = {}, urutSiswa = [];
  Object.keys(KUIS).forEach(function (id) {
    KUIS[id].kelas.forEach(function (k) { if (kelasUrut.indexOf(k) < 0) kelasUrut.push(k); });
  });
  kelasUrut.sort();

  kelasUrut.forEach(function (kelas) {
    PAKET.forEach(function (paket) {
      var sh = ss.getSheetByName(kelas + ' ' + paket);
      if (!sh || sh.getLastRow() < 2) return;
      var v = sh.getDataRange().getValues(), h = v[0].map(String);
      var kNama = h.indexOf('Nama'), kOto = h.indexOf('Nilai otomatis');
      var kAkhir = -1, kUr = [];
      h.forEach(function (j, i) { if (j.indexOf('Nilai akhir') === 0) kAkhir = i; if (j.indexOf('Skor uraian') === 0) kUr.push(i); });
      if (kNama < 0 || (kOto < 0 && kAkhir < 0)) return;
      for (var r = 1; r < v.length; r++) {
        var nama = String(v[r][kNama]).trim(); if (!nama) continue;
        var kunci = kelas + '|' + normal_(nama);
        if (!siswa[kunci]) { siswa[kunci] = { kelas: kelas, nama: nama, nilai: {}, tunggu: {}, catatan: [] }; urutSiswa.push(kunci); }
        var n = Number(kAkhir >= 0 ? v[r][kAkhir] : v[r][kOto]);
        siswa[kunci].nilai[paket] = isNaN(n) ? '' : Math.round(n * 10) / 10;
        var kosong = kUr.filter(function (i) { return v[r][i] === '' || v[r][i] === null; }).length;
        if (kosong) siswa[kunci].tunggu[paket] = true;
        if (kosong) siswa[kunci].catatan.push(kosong + ' uraian ' + paket + ' belum dinilai');
      }
    });
  });

  urutSiswa.sort(function (a, b) {
    var x = siswa[a], y = siswa[b];
    return x.kelas < y.kelas ? -1 : x.kelas > y.kelas ? 1 : x.nama.toLowerCase() < y.nama.toLowerCase() ? -1 : 1;
  });

  // Ringkasan per kelas dan paket
  var ringkas = [['Kelas', 'Paket', 'Jumlah siswa', 'Rata-rata', 'Tertinggi', 'Terendah', 'Tuntas (≥ ' + KKTP + ')', 'Belum tuntas']];
  kelasUrut.forEach(function (kelas) {
    PAKET.forEach(function (paket) {
      var n = urutSiswa.map(function (k) { return siswa[k]; })
        .filter(function (s) { return s.kelas === kelas && s.nilai[paket] !== undefined && s.nilai[paket] !== ''; })
        .map(function (s) { return s.nilai[paket]; });
      if (!n.length) return;
      var jml = n.reduce(function (a, b) { return a + b; }, 0), tuntas = n.filter(function (x) { return x >= KKTP; }).length;
      ringkas.push([kelas, paket, n.length, Math.round(jml / n.length * 10) / 10, Math.max.apply(null, n), Math.min.apply(null, n), tuntas, n.length - tuntas]);
    });
  });

  // Daftar nilai per siswa
  var daftar = [['No', 'Kelas', 'Nama'].concat(
    PAKET.reduce(function (a, p) { return a.concat(['Nilai ' + p, 'Tuntas ' + p]); }, []), ['Keterangan'])];
  urutSiswa.forEach(function (k, i) {
    var s = siswa[k], baris = [i + 1, s.kelas, s.nama];
    PAKET.forEach(function (p) {
      var x = s.nilai[p];
      if (x === undefined) baris.push('', 'Belum mengerjakan');
      else baris.push(x, x === '' ? '' : x >= KKTP ? 'Ya' : s.tunggu[p] ? 'Menunggu nilai uraian' : 'Belum');
    });
    baris.push(s.catatan.join('; '));
    daftar.push(baris.map(aman_));
  });

  var sh = ss.getSheetByName(SHEET_REKAP) || ss.insertSheet(SHEET_REKAP, 1);
  sh.clear();
  var baris = 1;
  sh.getRange(baris, 1).setValue('Rekap Nilai Ujian PAI').setFontWeight('bold').setFontSize(14);
  sh.getRange(baris + 1, 1).setValue('Diperbarui ' + Utilities.formatDate(new Date(), ss.getSpreadsheetTimeZone(), 'dd/MM/yyyy HH:mm') +
    '. KKTP ' + KKTP + '. Nilai Soal 2 = nilai akhir (termasuk skor uraian yang sudah diisi guru). Jalankan lagi menu Kuis PAI → Rekap nilai setelah ada perubahan.');
  baris += 3;
  sh.getRange(baris, 1).setValue('Ringkasan per kelas').setFontWeight('bold');
  if (ringkas.length > 1) {
    sh.getRange(baris + 1, 1, ringkas.length, ringkas[0].length).setValues(ringkas);
    sh.getRange(baris + 1, 1, 1, ringkas[0].length).setFontWeight('bold').setBackground('#E7ECFA');
  } else sh.getRange(baris + 1, 1).setValue('Belum ada jawaban yang masuk.');
  baris += Math.max(ringkas.length, 1) + 3;
  sh.getRange(baris, 1).setValue('Nilai per siswa').setFontWeight('bold');
  sh.getRange(baris + 1, 1, daftar.length, daftar[0].length).setValues(daftar);
  sh.getRange(baris + 1, 1, 1, daftar[0].length).setFontWeight('bold').setBackground('#E7ECFA');
  sh.setFrozenRows(0);
  sh.autoResizeColumns(1, daftar[0].length);
  ss.setActiveSheet(sh);
  return { siswa: urutSiswa.length };
}

/**
 * Server penerima nilai Kuis PAI SDN 44 Dampang (kelas 4, 5, 6) ke SATU Google Sheet.
 *
 * - Sheet "Pengaturan": token, status (BUKA/TUTUP), "Tampilkan nilai" (YA/TIDAK, bawaan TIDAK = nilai disembunyikan),
 *   dan "Durasi (menit)" (bawaan 90) tiap kuis.
 *   Ubah di sini, tidak perlu deploy ulang.
 * - Sheet per kelas (4A, 5A, 5B, 6A, 6B): satu baris untuk setiap siswa yang mengirim jawaban.
 *
 * Cara pasang: lihat apps-script/README.md.
 */

var KUIS = {
  pai4: { judul: 'SAS PAI Kelas IV', kelas: ['4A'], tokenAwal: 'PAI4' },
  pai5: { judul: 'SAS PAI Kelas V', kelas: ['5A', '5B'], tokenAwal: 'PAI5' },
  pai6: { judul: 'PAS PAI Kelas VI', kelas: ['6A', '6B'], tokenAwal: 'PAI6' }
};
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
    Object.keys(KUIS).forEach(function (id) {
      p.appendRow([id, KUIS[id].judul, KUIS[id].tokenAwal, 'BUKA', 'Status BUKA atau TUTUP. Token tidak membedakan huruf besar/kecil.', 'TIDAK', DURASI_AWAL]);
    });
    p.getRange('1:1').setFontWeight('bold');
    p.setFrozenRows(1);
  }
  // Sheet lama (dibuat sebelum ada pengaturan ini): tambahkan kolom yang belum ada beserta nilai bawaannya
  tambahKolom_(p, KOLOM_TAMPIL, 'TIDAK');
  tambahKolom_(p, KOLOM_DURASI, DURASI_AWAL);
  Object.keys(KUIS).forEach(function (id) {
    KUIS[id].kelas.forEach(function (k) { if (!ss.getSheetByName(k)) ss.insertSheet(k); });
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
      var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(kelas) || SpreadsheetApp.getActiveSpreadsheet().insertSheet(kelas);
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
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(kelas);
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

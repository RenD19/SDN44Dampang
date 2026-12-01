# Menghubungkan kuis PAI ke Google Sheet

Kuis kelas 4, 5, dan 6 mengirim nilai ke **satu** Google Sheet. Ada dua paket soal:

- **Soal 1** (folder `soal1/`): paket soal pertama.
- **Soal 2** (folder `soal2/`): paket soal Bab 1–5 terbaru, dengan pedoman penskoran.

Hasil tiap paket dan kelas masuk ke tab yang terpisah: `4A Soal 1`, `5A Soal 1`, …, `4A Soal 2`, `5A Soal 2`, dan seterusnya. Pemasangan cukup sekali, kira-kira 10 menit.

## 1. Buat Google Sheet dan pasang script
1. Buka [sheets.new](https://sheets.new), lalu beri nama, misalnya **Nilai Ujian Semester PAI**.
2. Buka menu **Ekstensi → Apps Script**.
3. Hapus isi `Code.gs`, lalu tempel seluruh isi [`Kode.gs`](Kode.gs). Simpan dengan menekan ikon disket.
4. Pada daftar fungsi di toolbar, pilih **`siapkan`**, lalu klik **Run**. Izinkan akses saat diminta (pilih akun Anda → *Advanced* → *Go to ... (unsafe)* → *Allow*).
   Script akan membuat tab **Pengaturan** dan tab hasil `4A Soal 1`, `5A Soal 1`, `5B Soal 1`, `6A Soal 1`, `6B Soal 1`, serta `4A Soal 2` sampai `6B Soal 2`.

## 2. Deploy sebagai Web App
1. Klik **Deploy → New deployment**, lalu pilih jenis **Web app**.
2. Isi **Execute as** dengan *Me*, dan **Who has access** dengan *Anyone*.
3. Klik **Deploy**, lalu salin **Web app URL** yang diakhiri `/exec`.

## 3. Tempel URL di repo
Buka `config-kuis.js` di root repo, lalu tempel URL tersebut:

```js
window.KUIS_CONFIG = { ENDPOINT: "https://script.google.com/macros/s/XXXX/exec" };
```

Satu file ini dipakai oleh semua kuis di `soal1/` dan `soal2/`. Setelah di-commit, pita kuning "Mode mandiri" di halaman kuis akan hilang, dan kolom **Token** akan muncul.

## 4. Mengatur token dan membuka atau menutup kuis
Semua diatur di tab **Pengaturan**, tanpa perlu deploy ulang:

| Kuis | Judul | Token | Status | Catatan | Tampilkan nilai | Durasi (menit) |
|---|---|---|---|---|---|---|
| pai4_1 | SAS PAI Kelas IV (Soal 1) | PAI4 | BUKA | … | TIDAK | 90 |
| pai5_1 | SAS PAI Kelas V (Soal 1) | PAI5 | BUKA | … | TIDAK | 90 |
| pai6_1 | PAS PAI Kelas VI (Soal 1) | PAI6 | BUKA | … | TIDAK | 90 |
| pai4_2 | SAS PAI Kelas IV (Soal 2) | PAI4 | BUKA | … | TIDAK | 90 |
| pai5_2 | SAS PAI Kelas V (Soal 2) | PAI5 | BUKA | … | TIDAK | 90 |
| pai6_2 | PAS PAI Kelas VI (Soal 2) | PAI6 | BUKA | … | TIDAK | 90 |

Setiap paket punya baris sendiri, jadi token, status BUKA/TUTUP, tampilkan nilai, dan durasi Soal 1 dan Soal 2 bisa diatur terpisah.

- **Token**: ganti sesuka Anda sebelum ujian, lalu bacakan ke siswa. Huruf besar dan kecil dianggap sama.
- **Status**: isi `TUTUP` supaya siswa tidak bisa mulai. Siswa yang sudah mengerjakan tetap bisa mengirim jawaban.
- **Tampilkan nilai**: bawaannya `TIDAK`, jadi siswa hanya melihat "Jawaban terkirim. Nilai akan diumumkan guru." Isi `YA` jika nilai boleh langsung terlihat di akhir ujian. Nilai tetap tercatat di tab kelas apa pun pilihannya.
- **Durasi (menit)**: lama waktu mengerjakan, bawaannya `90`. Isi angka 1 sampai 600. Jika kosong atau bukan angka, dipakai 90 menit. Perubahan berlaku untuk siswa yang membuka atau masuk ke kuis setelahnya. Siswa yang sudah mengerjakan memakai durasi baru saat masuk lagi, dihitung dari waktu mereka mulai.

### Memperbarui dari versi lama
Setiap kali `Kode.gs` diperbarui (misalnya saat paket Soal 1 dan Soal 2 ditambahkan): tempel ulang isi `Kode.gs` yang baru, simpan, jalankan **`siapkan`** sekali, lalu **Deploy → Manage deployments → Edit → Version: New version → Deploy**. URL web app tetap sama.

`siapkan` hanya menambahkan yang belum ada: kolom **Tampilkan nilai**/**Durasi (menit)**, baris kuis `pai4_1` … `pai6_2` di tab Pengaturan, dan tab hasil `… Soal 1`/`… Soal 2`. Data lain tidak berubah. Baris lama `pai4`, `pai5`, `pai6` dan tab lama `4A`, `5A`, … tidak dipakai lagi dan boleh dihapus.

## Isi tab hasil
Setiap siswa yang mengirim jawaban menjadi satu baris berisi: waktu kirim, nama, kelas, nilai otomatis (soal 1 sampai 16), status tuntas, lama mengerjakan, berapa kali keluar dari halaman, skor per soal, dan jawaban uraian 17 sampai 20 untuk dinilai guru.

Paket **Soal 2** memakai pedoman penskoran dari kunci jawaban: pilihan ganda 1, pilihan ganda kompleks dan benar/salah 2, menjodohkan 3, isian singkat 2, uraian 0 sampai 5 (skor maksimal 52).

- **Skor n**: skor soal nomor n yang sudah berbobot (misalnya menjodohkan 3 × pasangan benar ÷ 4).
- **Nilai otomatis**: skor soal 1 sampai 16 ÷ 32 × 100. Status tuntas memakai nilai ini.
- **Skor uraian 17 sampai 20**: diisi guru (0 sampai 5) sesuai rubrik.
- **Nilai akhir**: dihitung otomatis oleh Sheet = (skor otomatis + skor uraian) ÷ 52 × 100, langsung berubah setelah guru mengisi skor uraian.

Kolom penskoran ini memerlukan `Kode.gs` terbaru: tempel ulang, simpan, lalu **Deploy → Manage deployments → Edit → Version: New version → Deploy** (URL tetap sama). Judul kolom dibuat saat jawaban pertama masuk ke tab hasil.

Paket **Soal 1** memakai cara lama: setiap soal berbobot sama, dan uraian dinilai guru di luar nilai otomatis.

- Satu nama hanya bisa mengirim **sekali** per paket kuis. Siswa yang sudah mengerjakan Soal 1 tetap bisa mengerjakan Soal 2. Jika siswa perlu mengulang, hapus barisnya di tab hasil.
- Jika kode script diubah, deploy ulang lewat **Deploy → Manage deployments → Edit → Version: New version** supaya URL-nya tetap sama.

## Rekap nilai
Setelah `Kode.gs` terbaru dipasang, muat ulang spreadsheet. Menu **Kuis PAI** akan muncul di bilah menu. Pilih **Kuis PAI → Rekap nilai** (atau jalankan fungsi `rekapNilai` dari editor). Saat pertama kali, Google akan meminta izin; setujui seperti pada langkah 1.

Tab **Rekap Nilai** dibuat ulang setiap kali dijalankan dan berisi:

- **Ringkasan per kelas**: untuk tiap kelas dan paket soal, jumlah siswa, rata-rata, nilai tertinggi, terendah, serta jumlah siswa yang tuntas dan belum tuntas (KKTP 75).
- **Nilai per siswa**: satu baris per siswa (urut kelas lalu nama) dengan nilai dan status tuntas untuk Soal 1 dan Soal 2. Siswa yang belum mengerjakan suatu paket ditandai "Belum mengerjakan".

Nilai Soal 2 diambil dari kolom **Nilai akhir**, jadi isi dulu kolom **Skor uraian** lalu jalankan rekap lagi. Selama ada skor uraian yang kosong, kolom Keterangan menuliskannya, dan status tuntas tertulis "Menunggu nilai uraian" bila nilainya belum mencapai KKTP. Nilai Soal 1 diambil dari **Nilai otomatis**. Tab hasil tidak diubah oleh rekap.

## Catatan
- Nilai dihitung di perangkat siswa, dan kunci jawaban ada di dalam file HTML. Siswa yang paham teknis bisa melihat kunci lewat kode sumber halaman.
- Untuk mencoba kuis tanpa mengirim nilai, tambahkan `?pratinjau` di akhir alamat, misalnya `soal2/kuis-pai-kelas4.html?pratinjau`.

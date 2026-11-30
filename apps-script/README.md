# Menghubungkan kuis PAI ke Google Sheet

Kuis kelas 4, 5, dan 6 mengirim nilai ke **satu** Google Sheet. Hasil tiap kelas masuk ke tab yang terpisah: `4A`, `4B`, `5A`, `5B`, `6A`, `6B`. Pemasangan cukup sekali, kira-kira 10 menit.

## 1. Buat Google Sheet dan pasang script
1. Buka [sheets.new](https://sheets.new), lalu beri nama, misalnya **Nilai Ujian Semester PAI**.
2. Buka menu **Ekstensi → Apps Script**.
3. Hapus isi `Code.gs`, lalu tempel seluruh isi [`Kode.gs`](Kode.gs). Simpan dengan menekan ikon disket.
4. Pada daftar fungsi di toolbar, pilih **`siapkan`**, lalu klik **Run**. Izinkan akses saat diminta (pilih akun Anda → *Advanced* → *Go to ... (unsafe)* → *Allow*).
   Script akan membuat tab **Pengaturan** dan tab kelas `4A` sampai `6B`.

## 2. Deploy sebagai Web App
1. Klik **Deploy → New deployment**, lalu pilih jenis **Web app**.
2. Isi **Execute as** dengan *Me*, dan **Who has access** dengan *Anyone*.
3. Klik **Deploy**, lalu salin **Web app URL** yang diakhiri `/exec`.

## 3. Tempel URL di repo
Buka `config-kuis.js` di root repo, lalu tempel URL tersebut:

```js
window.KUIS_CONFIG = { ENDPOINT: "https://script.google.com/macros/s/XXXX/exec" };
```

Satu file ini dipakai oleh ketiga kuis. Setelah di-commit, pita kuning "Mode mandiri" di halaman kuis akan hilang, dan kolom **Token** akan muncul.

## 4. Mengatur token dan membuka atau menutup kuis
Semua diatur di tab **Pengaturan**, tanpa perlu deploy ulang:

| Kuis | Judul | Token | Status |
|---|---|---|---|
| pai4 | SAS PAI Kelas IV | PAI4 | BUKA |
| pai5 | SAS PAI Kelas V | PAI5 | BUKA |
| pai6 | PAS PAI Kelas VI | PAI6 | BUKA |

- **Token**: ganti sesuka Anda sebelum ujian, lalu bacakan ke siswa. Huruf besar dan kecil dianggap sama.
- **Status**: isi `TUTUP` supaya siswa tidak bisa mulai. Siswa yang sudah mengerjakan tetap bisa mengirim jawaban.

## Isi tab kelas
Setiap siswa yang mengirim jawaban menjadi satu baris berisi: waktu kirim, nama, kelas, nilai otomatis (soal 1 sampai 16), status tuntas, lama mengerjakan, berapa kali keluar dari halaman, skor per soal, dan jawaban uraian 17 sampai 20 untuk dinilai guru.

- Satu nama hanya bisa mengirim **sekali** per kuis. Jika siswa perlu mengulang, hapus barisnya di tab kelas.
- Jika kode script diubah, deploy ulang lewat **Deploy → Manage deployments → Edit → Version: New version** supaya URL-nya tetap sama.

## Catatan
- Nilai dihitung di perangkat siswa, dan kunci jawaban ada di dalam file HTML. Siswa yang paham teknis bisa melihat kunci lewat kode sumber halaman.
- Untuk mencoba kuis tanpa mengirim nilai, tambahkan `?pratinjau` di akhir alamat, misalnya `kuis-pai-kelas4.html?pratinjau`.

# e-Rapor Kelas Olahraga — SMP Negeri 1 Tambak

Aplikasi web full-stack pendamping **e-Rapor SMP** khusus untuk **Kelas Khusus Olahraga (KKO)** SMP Negeri 1 Tambak, Kabupaten Banyumas.

## Fitur Utama
- **Multi-Peran & Multi-Semester**: Administrator, Guru Olahraga, Guru Pendamping Cabang Olahraga, dan Wali Kelas (satu pengguna bisa merangkap beberapa peran). Semua data nilai, kehadiran latihan, dan catatan pendamping terikat ke semester aktif.
- **Monitoring Progres Penilaian**: Status kerja per cabor/guru pendamping (keterampilan serta kehadiran latihan & catatan), kebugaran per kelas/wali kelas, serta ekspor daftar rincian ke Excel.
- **Penilaian Keterampilan Cabang Olahraga**: Input manual dan impor Excel (`.xlsx`) dengan penolakan otomatis terhadap sel berisi formula/rumus, perhitungan rata-rata bobot, dan deskripsi capaian otomatis.
- **Penilaian Kebugaran Jasmani (Putra & Putri)**: Lari 600 m (`mm:ss`), Lari 40 m (`detik`), Push Up, Sit Up, dan Back Up menggunakan rubrik terpisah Putra/Putri yang sepenuhnya dapat diedit Admin.
- **Cetak Rapor A4 Portrait**: Selaras dengan format e-Rapor SMP umum (kop identitas, Bagian A keterampilan cabor, Bagian B kebugaran jasmani, Bagian C ketidakhadiran latihan & catatan pendamping cabang olahraga, tanda tangan Kepala Sekolah/Wali/Orang Tua, dan nomor halaman lanjutan mulai dari halaman ke-3 atau tanpa nomor).
## Database & Lokasi Penyimpanan Data
- Seluruh data tersimpan dalam satu file database SQLite: `erapor_kko.db` di dalam folder `DATA_DIR` (default: folder `data/` di dalam direktori aplikasi).
- Server membuat **auto-backup otomatis** saat startup dan setiap 6 jam sekali ke `<DATA_DIR>/backups/erapor_kko_YYYYMMDD_HHmm.db` (menyimpan maksimal 14 backup otomatis terbaru).
- Sebelum proses **Restore** melalui menu Admin, sistem otomatis menyimpan salinan database aktif ke `<DATA_DIR>/backups/sebelum_restore_<timestamp>.db`.

## Cara Menjalankan di Laptop (Windows)

1. **Pasang Node.js** versi 20 LTS atau 22 LTS dari [nodejs.org](https://nodejs.org/).
2. **Ekstrak folder aplikasi**, misalnya ke `C:\Aplikasi\erapor-kko\`.
3. **Konfigurasi penyimpanan permanen (`.env`)**:
   - Salin `.env.example` menjadi `.env`.
   - Atur `DATA_DIR` ke folder khusus di luar folder kode aplikasi agar data aman saat pembaruan kode, misalnya:
     ```env
     PORT=3000
     DATA_DIR=D:\erapor-kko-data
     NODE_ENV=production
     ```
4. **Instal dependensi & bangun aplikasi** (cukup sekali saat pemasangan atau setelah update kode):
   ```cmd
   npm install
   npm run build
   ```
5. **Jalankan aplikasi**:
   - Klik ganda file **`start-kko.bat`** (otomatis membangun `dist` bila belum ada dan menjalankan `npm start`), atau jalankan melalui Command Prompt:
     ```cmd
     set NODE_ENV=production
     npm start
     ```
6. Buka browser (Chrome / Edge) dan akses:
   ```
   http://localhost:3000
   ```

## Menjalankan di Internet dengan Cloudflare Tunnel (`cloudflared`)
1. Pastikan server e-Rapor sudah berjalan di port `3000` (via `start-kko.bat`).
2. Di dashboard **Cloudflare Zero Trust → Networks → Tunnels**, pilih tunnel aktif Anda lalu tambahkan **Public Hostname** (misal `erapor-kko.smpn1tambak.sch.id`):
   - **Type**: `HTTP`
   - **URL**: `localhost:3000` (atau `http://localhost:3000`)
3. Pastikan `cloudflared` aktif sebagai service di Windows sehingga aplikasi dapat diakses dari mana saja dengan HTTPS Cloudflare tanpa membuka port router.

## Akun Bawaan Awal
- **Administrator**: username `administrator`, password `administrator` *(wajib ganti password saat login pertama)*
- **Guru Olahraga**: username `guru.olahraga`, password `guru123`
- **Guru Pendamping**: `pendamping.voli`, `pendamping.bola`, `pendamping.silat`, `pendamping.badminton`, `pendamping.karate` (password: `guru123`)
- **Wali Kelas**: `wali.kelas7`, `wali.kelas8` (password: `guru123`)

## Backup & Pemindahan Data
- **Lewat Aplikasi**: Menu **Backup & Restore → Download Backup Database (.db)** untuk mengunduh salinan kapan saja, dan **Pilih File Backup (.db) & Restore** untuk memulihkan database.
- **Lewat Windows (`backup-kko.bat`)**: Klik ganda **`backup-kko.bat`** untuk menyalin seluruh isi folder `DATA_DIR` ke folder `backup_manual\backup_YYYYMMDD_HHmm\`. Salin folder hasil backup ke Google Drive atau flashdisk sekolah secara berkala.


# e-Rapor Kelas Olahraga — SMP Negeri 1 Tambak

Aplikasi web full-stack pendamping **e-Rapor SMP** khusus untuk **Kelas Khusus Olahraga (KKO)** SMP Negeri 1 Tambak, Kabupaten Banyumas.

## Fitur Utama
- **Multi-Peran & Multi-Semester**: Administrator, Guru Olahraga, Guru Pendamping Cabang Olahraga, dan Wali Kelas (satu pengguna bisa merangkap beberapa peran). Semua data nilai, kehadiran latihan, dan catatan pendamping terikat ke semester aktif.
- **Monitoring Progres Penilaian**: Status kerja per cabor/guru pendamping (keterampilan serta kehadiran latihan & catatan), kebugaran per kelas/wali kelas, serta ekspor daftar rincian ke Excel.
- **Penilaian Keterampilan Cabang Olahraga**: Input manual dan impor Excel (`.xlsx`) dengan penolakan otomatis terhadap sel berisi formula/rumus, perhitungan rata-rata bobot, dan deskripsi capaian otomatis.
- **Penilaian Kebugaran Jasmani (Putra & Putri)**: Lari 600 m (`mm:ss`), Lari 40 m (`detik`), Push Up, Sit Up, dan Back Up menggunakan rubrik terpisah Putra/Putri yang sepenuhnya dapat diedit Admin.
- **Cetak Rapor A4 Portrait**: Selaras dengan format e-Rapor SMP umum (kop identitas, Bagian A keterampilan cabor, Bagian B kebugaran jasmani, Bagian C ketidakhadiran latihan & catatan pendamping cabang olahraga, tanda tangan Kepala Sekolah/Wali/Orang Tua, dan nomor halaman lanjutan mulai dari halaman ke-3 atau tanpa nomor).
- **Database SQLite Satu File**: Tersimpan di `data/erapor_kko.db`, dilengkapi fitur Backup & Restore langsung dari menu Admin.

## Cara Menjalankan di Laptop (Windows)

1. **Pasang Node.js** versi 20 LTS atau 22 LTS dari [nodejs.org](https://nodejs.org/).
2. **Ekstrak folder aplikasi**, lalu buka **Command Prompt / PowerShell** di dalam folder aplikasi.
3. **Instal dependensi**:
   ```cmd
   npm install
   ```
4. **Jalankan aplikasi (mode pengembangan / lokal)**:
   ```cmd
   npm run dev
   ```
   Atau untuk mode produksi:
   ```cmd
   npm run build
   npm start
   ```
5. Buka browser (Chrome / Edge) dan akses:
   ```
   http://localhost:3000
   ```

## Akun Bawaan Awal
- **Administrator**: username `administrator`, password `administrator` *(wajib ganti password saat login pertama)*
- **Guru Olahraga**: username `guru.olahraga`, password `guru123`
- **Guru Pendamping**: `pendamping.voli`, `pendamping.bola`, `pendamping.silat`, `pendamping.badminton`, `pendamping.karate` (password: `guru123`)
- **Wali Kelas**: `wali.kelas7`, `wali.kelas8` (password: `guru123`)

## Backup & Pemindahan Data
File database berada di `data/erapor_kko.db`. Anda dapat mengunduh salinannya kapan saja lewat menu **Backup & Restore → Download Backup Database (.db)** dan memulihkannya di komputer lain.

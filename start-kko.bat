@echo off
cd /d "%~dp0"
set NODE_ENV=production

if not exist "node_modules" (
  echo Menginstal dependensi aplikasi...
  call npm install
  if errorlevel 1 (
    echo Gagal menginstal dependensi.
    pause
    exit /b 1
  )
)

if not exist "dist\index.html" (
  echo Membangun aplikasi untuk mode produksi...
  call npm run build
  if errorlevel 1 (
    echo Gagal membangun aplikasi.
    pause
    exit /b 1
  )
)

echo Menjalankan server e-Rapor Kelas Olahraga...
call npm start
pause

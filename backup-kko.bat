@echo off
setlocal
cd /d "%~dp0"

set "APP_DIR=%~dp0"
set "DATA_DIR=%APP_DIR%data"

if exist ".env" (
  for /f "usebackq tokens=1,* delims==" %%A in (".env") do (
    if /i "%%A"=="DATA_DIR" (
      set "RAW_DATA_DIR=%%B"
    )
  )
)

if defined RAW_DATA_DIR (
  set "RAW_DATA_DIR=%RAW_DATA_DIR:"=%"
  set "RAW_DATA_DIR=%RAW_DATA_DIR:'=%"
  if not "%RAW_DATA_DIR%"=="" set "DATA_DIR=%RAW_DATA_DIR%"
)

for /f %%T in ('powershell -NoProfile -Command "Get-Date -Format yyyyMMdd_HHmm"') do set "STAMP=%%T"
set "DEST_DIR=%APP_DIR%backup_manual\backup_%STAMP%"

if not exist "%DATA_DIR%" (
  echo Folder data tidak ditemukan: "%DATA_DIR%"
  pause
  exit /b 1
)

if not exist "%DEST_DIR%" mkdir "%DEST_DIR%"

echo Menyalin folder data dari "%DATA_DIR%" ke "%DEST_DIR%"...
xcopy "%DATA_DIR%\*" "%DEST_DIR%\" /E /I /Y
if errorlevel 1 (
  echo Backup gagal dijalankan.
  pause
  exit /b 1
)

echo Backup selesai tersimpan di: "%DEST_DIR%"
pause

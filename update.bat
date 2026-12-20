@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"

echo ========================================================
echo   Arsip Ngaji Gus Baha - 1-Klik Build ^& Push ke GitHub
echo ========================================================
echo.

echo [1/4] Menjalankan build ^& validasi XML...
call npm run build
if errorlevel 1 (
  echo.
  echo [GAGAL] Build atau validasi XML gagal. Push dibatalkan agar repo tetap aman.
  pause
  exit /b 1
)

echo.
echo [2/4] Memeriksa perubahan file...
set "HAS_CHANGES="
for /f "delims=" %%i in ('git status --porcelain') do set "HAS_CHANGES=1"

if not defined HAS_CHANGES (
  echo Tidak ada perubahan baru yang perlu diunggah ke GitHub.
  echo.
  pause
  exit /b 0
)

git status -s
echo.
set "COMMIT_MSG="
set /p "COMMIT_MSG=Masukkan catatan update singkat (kosongkan lalu Enter untuk otomatis): "
if "%COMMIT_MSG%"=="" set "COMMIT_MSG=Update Arsip Ngaji Gus Baha"

echo.
echo [3/4] Menyimpan commit...
git add .
git commit -m "%COMMIT_MSG%"
if errorlevel 1 (
  echo.
  echo [GAGAL] Commit gagal. Periksa pesan di atas.
  pause
  exit /b 1
)

echo.
echo [4/4] Mengunggah (push) ke GitHub...
git push -u origin main
if errorlevel 1 (
  echo.
  echo [GAGAL] Push ke GitHub gagal. Periksa koneksi internet atau login GitHub Anda.
  pause
  exit /b 1
)

echo.
echo ========================================================
echo   SELESAI! Perubahan sudah terunggah ke GitHub.
echo   GitHub Pages akan memperbarui CSS/JS dalam 1-2 menit.
echo ========================================================
echo.
pause

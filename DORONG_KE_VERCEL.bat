@echo off
chcp 65001 >nul
title Sinkronisasi Pembaruan ke GitHub & Vercel
color 0B

echo =======================================================
echo    🚀 MENDORONG PEMBARUAN LYNK.ID KE CLOUD VERCEL
echo =======================================================
echo.
cd /d "%~dp0"
echo Sedang melakukan git push origin main...
echo.
git push origin main
echo.
if %errorlevel% equ 0 (
    echo =======================================================
    echo ✅ SUKSES! Pembaruan berhasil terdorong ke GitHub.
    echo ⚡ Vercel otomatis mendistribusikan ke gotongroyong-digital.vercel.app dalam 30 detik!
    echo =======================================================
) else (
    echo ❌ Gagal melakukan push. Pastikan koneksi internet stabil atau login ke GitHub.
)
echo.
pause

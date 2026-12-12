@echo off
chcp 65001 >nul
title AIDO Sunucu (kapatma, calisirken acik kalsin)
cd /d "%~dp0"
where node >nul 2>nul || (echo [HATA] Node.js bulunamadi. https://nodejs.org adresinden kurun. & pause & exit /b)
python -m yt_dlp --version >nul 2>nul || pip install yt-dlp
echo AIDO sunucusu baslatiliyor... Tarayicidan aido-music sitesini acin.
node server.js
pause

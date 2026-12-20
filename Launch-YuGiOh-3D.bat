@echo off
title Yu-Gi-Oh! 3D Card Vault (Pre-2010)
echo Starting Yu-Gi-Oh! 3D Card Vault Application...
cd /d "%~dp0"

REM Release any locked background Electron processes
taskkill /F /IM electron.exe >nul 2>&1

if not exist "dist\index.html" (
    echo Building production assets...
    call npm run build
)

if exist "node_modules\electron\dist\electron.exe" (
    start "" "node_modules\electron\dist\electron.exe" .
) else (
    echo Launching Electron desktop application...
    call npx electron .
)

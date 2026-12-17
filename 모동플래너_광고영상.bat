@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"

set "APP_PROFILE=%~dp0.islandday-browser"
set "HTML_PATH=%~dp0ad_video.html"
set "HTML_URL=file:///%HTML_PATH:\=/%?autoplay=1"
set "EDGE_X86=C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
set "EDGE_X64=C:\Program Files\Microsoft\Edge\Application\msedge.exe"
set "EDGE="
if exist "%EDGE_X86%" set "EDGE=%EDGE_X86%"
if exist "%EDGE_X64%" set "EDGE=%EDGE_X64%"

if defined EDGE (
    start "" "%EDGE%" --new-window --no-first-run --autoplay-policy=no-user-gesture-required --user-data-dir="%APP_PROFILE%" --allow-file-access-from-files "%HTML_URL%"
) else (
    start "" "%HTML_PATH%"
)

exit /b 0

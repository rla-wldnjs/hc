@echo off
setlocal
cd /d "%~dp0"

set "APP_PROFILE=%~dp0.islandday-browser"
set "VIDEO_FILE=%~dp0ad_video.html?autoplay=1"
set "EDGE_X86=C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
set "EDGE_X64=C:\Program Files\Microsoft\Edge\Application\msedge.exe"
set "EDGE="
if exist "%EDGE_X86%" set "EDGE=%EDGE_X86%"
if exist "%EDGE_X64%" set "EDGE=%EDGE_X64%"

if defined EDGE (
    start "" "%EDGE%" --new-window --no-first-run --autoplay-policy=no-user-gesture-required --user-data-dir="%APP_PROFILE%" --allow-file-access-from-files "%VIDEO_FILE%"
) else (
    start "" "%VIDEO_FILE%"
)

exit /b 0

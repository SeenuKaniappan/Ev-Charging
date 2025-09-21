@echo off
setlocal ENABLEDELAYEDEXPANSION
pushd "%~dp0"

REM Start Python HTTP server on port 8081 in a new window
start "EV Charging Tracker Server" cmd /c "py -m http.server 8081"

REM Give the server a moment to start
ping 127.0.0.1 -n 2 >nul

REM Open the app in the default browser
start "" http://localhost:8081/

popd
endlocal

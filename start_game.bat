@echo off
title Blockade 3D Launcher
color 0b

echo ========================================================
echo               BLOCKADE 3D STRATEGY GAME
echo ========================================================
echo.
echo Starting local game server...
echo.

start "" http://localhost:8080

where python >nul 2>&1
if %ERRORLEVEL% EQU 0 (
    echo Starting server with Python on port 8080...
    echo Press Ctrl+C to stop the game server when done.
    echo.
    python -m http.server 8080
    goto :end
)

echo Python was not found in PATH.
echo Opening index.html directly...
start "" "%~dp0index.html"

:end
pause

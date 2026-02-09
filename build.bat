@echo off
echo Building Guest House Manager...

REM Install Dependencies
echo Installing dependencies...
pip install -r requirements.txt

REM Kill running instance if exists (Ignore error if not running)
taskkill /F /IM GuestHouseManager.exe >nul 2>&1

REM Clean previous builds
rmdir /s /q build
if exist "dist\GuestHouseManager.exe" del "dist\GuestHouseManager.exe"
del GuestHouseManager.spec

REM Run PyInstaller
REM --onefile: Create a single executable
REM --noconsole: Hide the console window (optional, remove if you want to see logs)
REM --add-data: Include templates and static files. Format: source;dest
pyinstaller --noconsole --onefile --name GuestHouseManager ^
    --icon "icon.ico" ^
    --add-data "src/templates;templates" ^
    --add-data "src/static;static" ^
    --hidden-import "engineio.async_drivers.threading" ^
    src/app.py

echo Build complete! Executable is in the 'dist' folder.
pause

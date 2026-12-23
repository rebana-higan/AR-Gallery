@echo off
cd /d "%~dp0"
if exist "C:\xampp\php\php.exe" (
  start "" cmd /c "timeout /t 2 /nobreak >nul & start http://localhost:8000"
  "C:\xampp\php\php.exe" -n -S localhost:8000
  goto :end
)
where py >nul 2>&1
if %errorlevel%==0 (
  start "" http://localhost:8000
  py -m http.server 8000
  goto :end
)
where python >nul 2>&1
if %errorlevel%==0 (
  start "" http://localhost:8000
  python -m http.server 8000
  goto :end
)
echo PHP or Python not found. Open using VS Code Live Server.
:end
pause

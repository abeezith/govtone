@echo off
rem Double-click to start the TB review server. The first start sets things up and takes a few minutes.
cd /d "%~dp0"
if not exist .venv (
  py -3 -m venv .venv || goto failed
)
.venv\Scripts\python -m pip install -q -r requirements.txt || goto failed
.venv\Scripts\python server.py
pause
exit /b
:failed
echo.
echo Setup did not finish. Check that Python 3.10 or newer is installed (python.org) and that you are online.
pause

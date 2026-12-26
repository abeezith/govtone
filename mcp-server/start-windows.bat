@echo off
rem Double-click to start the TB review server. The first start sets things up and takes a few minutes.
cd /d "%~dp0"
if not exist .venv (
  echo First start: setting up Python. Please keep this window open.
  py -3 -m venv .venv || goto failed
)
echo Checking packages. The first time this downloads them and can take a few minutes.
.venv\Scripts\python -m pip install --disable-pip-version-check -r requirements.txt || goto failed
echo Starting the server. Keep this window open while you use the agent.
.venv\Scripts\python server.py
pause
exit /b
:failed
echo.
echo Setup did not finish. Check that Python 3.10 or newer is installed (python.org) and that you are online.
pause

@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 goto :node_missing
where npm >nul 2>&1
if errorlevel 1 goto :node_missing
node -e "process.exit(Number(process.versions.node.split('.')[0]) >= 20 ? 0 : 1)"
if errorlevel 1 goto :node_missing

node -e "require('react'); require('react-dom'); require('./server/src/app')" >nul 2>&1
if errorlevel 1 (
  call npm ci --no-audit --no-fund
  if errorlevel 1 goto :failed
)
call npm test
if errorlevel 1 goto :failed
node launch.cjs
if errorlevel 1 goto :failed
exit /b 0

:node_missing
echo Install the Node.js LTS version from nodejs.org and open this file again.
pause
exit /b 1

:failed
echo.
echo The audience could not start. Check the message above.
pause
exit /b 1

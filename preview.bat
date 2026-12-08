@echo off
cd /d "%~dp0"
start "" http://localhost:8000/
node tools\dev-server.js 8000

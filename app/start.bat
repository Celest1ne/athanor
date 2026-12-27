@echo off
title Athanor
start "Athanor server" "C:\Program Files\nodejs\node.exe" "E:\Athanor\app\server.mjs"
timeout /t 1 /nobreak >null
start "" "http://127.0.0.1:1733"

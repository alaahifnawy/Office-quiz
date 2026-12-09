#!/usr/bin/env bash
cd /downloads/quiz
while true; do
  node server.js >> /tmp/app.log 2>&1
  echo "[supervisor] server exited at $(date -Is), restarting" >> /tmp/app.log
  sleep 2
done

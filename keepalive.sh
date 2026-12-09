#!/usr/bin/env bash
# Keeps the node server and the tunnelmole link alive while this machine is awake.
# The public URL changes every time the tunnel restarts; it is written to public-url.txt.
# For a link that survives a restart, deploy to a real host (see README, section النشر).
set -u
cd "$(dirname "$0")"
PORT="${PORT:-3111}"

start_server() {
  if ! curl -s --max-time 2 -o /dev/null "http://localhost:$PORT/api/room/x"; then
    echo "$(date +%H:%M:%S) starting node server"
    nohup setsid node server.js >> /tmp/qsrv.log 2>&1 &
    sleep 3
  fi
}

start_tunnel() {
  : > /tmp/tm.log
  nohup setsid ./node_modules/.bin/tunnelmole "$PORT" > /tmp/tm.log 2>&1 &
  local i url
  for i in $(seq 1 30); do
    url=$(grep -oE "https://[a-z0-9-]+\.tunnelmole\.net" /tmp/tm.log | head -1)
    [ -n "$url" ] && break
    sleep 1
  done
  if [ -n "${url:-}" ]; then
    echo "$url" > public-url.txt
    echo "$(date +%H:%M:%S) public url: $url"
  else
    echo "$(date +%H:%M:%S) tunnel did not produce a url"
  fi
}

start_server
while true; do
  start_tunnel
  # stay here while the tunnel process is alive; restart it when it dies
  while pgrep -f "tunnelmole $PORT" > /dev/null; do sleep 5; done
  echo "$(date +%H:%M:%S) tunnel died, restarting"
  sleep 2
  start_server
done

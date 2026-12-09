#!/usr/bin/env bash
# Start the quiz app and expose it publicly. Prints the public URL at the end.
set -uo pipefail
cd "$(dirname "$0")"
PORT="${PORT:-3111}"

if [ ! -x ./bin/cloudflared ]; then
  mkdir -p bin
  ARCH=$(uname -m)
  [ "$ARCH" = "aarch64" ] && ARCH=arm64 || ARCH=amd64
  echo "downloading cloudflared..."
  curl -sL -o bin/cloudflared "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-$ARCH" && chmod +x bin/cloudflared
fi

if [ ! -d node_modules ]; then
  echo "installing dependencies..."
  npm install --no-audit --no-fund
fi

if ! curl -s --max-time 3 -o /dev/null "http://localhost:$PORT/"; then
  echo "starting server on $PORT..."
  nohup setsid node server.js > /tmp/quiz-server.log 2>&1 &
  sleep 2
fi
curl -s --max-time 5 -o /dev/null -w 'local http://localhost:%{http_code}\n' "http://localhost:$PORT/" || true

# Public URL. cloudflared supports WebSockets (best). tunnelmole has no WebSocket
# support, but the app detects that and falls back to polling, so it still works.
if [ -x ./bin/cloudflared ]; then
  nohup setsid ./bin/cloudflared tunnel --url "http://localhost:$PORT" --no-autoupdate > /tmp/quiz-tunnel.log 2>&1 &
  sleep 12
  URL=$(grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' /tmp/quiz-tunnel.log | head -1)
  if [ -n "${URL:-}" ] && curl -s --max-time 10 -o /dev/null "$URL/"; then
    echo "PUBLIC: $URL"
    exit 0
  fi
  echo "cloudflared did not come up (quick tunnels are rate limited from datacenter IPs). Falling back to tunnelmole."
fi

nohup setsid ./node_modules/.bin/tunnelmole "$PORT" > /tmp/quiz-tunnel.log 2>&1 &
sleep 12
URL=$(grep -oE 'https://[a-z0-9-]+\.tunnelmole\.net' /tmp/quiz-tunnel.log | head -1)
echo "PUBLIC: ${URL:-none - see /tmp/quiz-tunnel.log}"

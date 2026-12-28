#!/bin/zsh
# Pornește serverul intersecției (Node-RED) pe Mac.
# Dublu-click pe fișier în Finder sau, în Terminal: ./porneste.command
# Oprire: Ctrl+C în fereastra de Terminal (sau închide fereastra).

cd "${0:A:h}" || exit 1
export PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js nu este instalat. Instalează versiunea LTS de pe https://nodejs.org și încearcă din nou."
  read -k1 "?Apasă orice tastă pentru a închide."
  exit 1
fi

if lsof -nP -iTCP:1880 -sTCP:LISTEN >/dev/null 2>&1; then
  echo "Serverul rulează deja (portul 1880 este ocupat)."
  echo "Interfața: http://localhost:1880/app/"
  echo "Ca să-l oprești pe cel vechi: kill \$(lsof -t -iTCP:1880 -sTCP:LISTEN)"
  open "http://localhost:1880/app/"
  read -k1 "?Apasă orice tastă pentru a închide."
  exit 1
fi

if [ ! -d node_modules ]; then
  echo "Instalez dependențele (o singură dată)..."
  npm ci || { read -k1 "?Instalarea a eșuat. Apasă orice tastă pentru a închide."; exit 1; }
fi

# Deschide interfața în browser imediat ce serverul răspunde.
( for i in {1..30}; do
    sleep 1
    if curl -s -o /dev/null http://localhost:1880/api/state; then open "http://localhost:1880/app/"; break; fi
  done ) &

echo "Pornesc serverul... Interfața: http://localhost:1880/app/  ·  Oprire: Ctrl+C"
exec node node_modules/node-red/red.js --settings settings.js

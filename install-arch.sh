#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
APP="$HOME/.local/share/claude-web-tts"
mkdir -p "$APP/api" "$HOME/.local/bin"
cp -r "$ROOT/api/." "$APP/api/"
python3 -m venv "$APP/.venv"
"$APP/.venv/bin/python" -m pip install --upgrade pip
"$APP/.venv/bin/pip" install -r "$APP/api/requirements.txt"
cat > "$HOME/.local/bin/claude-web-tts" <<EOF
#!/usr/bin/env bash
exec "$APP/.venv/bin/python" "$APP/api/server.py"
EOF
chmod +x "$HOME/.local/bin/claude-web-tts"
echo "Installed. Start the local API with: ~/.local/bin/claude-web-tts"
echo "Then load this package's extension/ folder at chrome://extensions (Developer mode → Load unpacked)."
echo "The same extension works on Claude.ai and ChatGPT (chatgpt.com)."

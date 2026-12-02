#!/bin/bash
# Double-click to run the Kunz Lab website locally (Mac). Needs Python 3.
# If macOS blocks it the first time: right-click > Open.
cd "$(dirname "$0")/backend" || exit 1
if ! command -v python3 >/dev/null 2>&1; then
  echo "Python 3 was not found. Install it from https://www.python.org/downloads/ and try again."
  read -n 1 -s -r -p "Press any key to close."; exit 1
fi
if ! python3 -c "import flask" 2>/dev/null; then
  echo "Installing Flask (first run only)..."
  python3 -m pip install --user -r requirements.txt || { read -n 1 -s -r -p "Could not install Flask. Press any key."; exit 1; }
fi
python3 app.py

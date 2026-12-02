"""
Lab website server (Flask).

Serves the whole site: the pages in ../frontend, the content API, and uploaded
images. Site content lives in data/content.json; images in uploads/.

Run:  python app.py          (then open http://127.0.0.1:5000)
      or double-click start.bat (Windows) / start.command (Mac) in the repo root.

Endpoints
  GET  /api/content                 public: site content (emails masked, internal links removed);
                                    logged in: everything, unmasked
  PUT  /api/content                 admin: replace content (previous version is backed up)
  POST /api/login                   {username, password}
  POST /api/logout
  GET  /api/session                 {loggedIn, username}
  POST /api/upload                  admin: multipart "file" -> {url}
  POST /api/account                 admin: change username/password
  GET  /api/backups                 admin: list saved versions
  POST /api/backups/<name>/restore  admin: roll back to a saved version
  POST /api/reset                   admin: restore the original demo content
  GET  /uploads/<file>              public: uploaded images
"""
import base64
import json
import os
import threading
import webbrowser
import secrets
import shutil
import time
import uuid
from datetime import datetime, timedelta
from functools import wraps
from pathlib import Path

from flask import Flask, abort, jsonify, redirect, request, send_from_directory, session
from werkzeug.security import check_password_hash, generate_password_hash

BASE = Path(__file__).resolve().parent
DATA = BASE / "data"
CONTENT = DATA / "content.json"
SEED = DATA / "seed_content.json"
AUTH = DATA / "auth.json"
BACKUPS = DATA / "backups"
UPLOADS = BASE / "uploads"
FRONTEND = BASE.parent / "frontend"
MAX_BACKUPS = 30

for d in (DATA, BACKUPS, UPLOADS):
    d.mkdir(parents=True, exist_ok=True)


def _secret_key():
    if os.environ.get("SECRET_KEY"):
        return os.environ["SECRET_KEY"]
    path = DATA / ".secret_key"
    if not path.exists():
        path.write_text(secrets.token_hex(32))
    return path.read_text().strip()


app = Flask(__name__)
app.config.update(
    SECRET_KEY=_secret_key(),
    MAX_CONTENT_LENGTH=10 * 1024 * 1024,  # 10 MB uploads
    SESSION_COOKIE_HTTPONLY=True,
    SESSION_COOKIE_SAMESITE="Lax",
    SESSION_COOKIE_SECURE=os.environ.get("COOKIE_SECURE") == "1",  # set to 1 behind HTTPS
    PERMANENT_SESSION_LIFETIME=timedelta(hours=8),
)


# ---------- storage helpers ----------

def _write_json(path: Path, data):
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(data, indent=2, ensure_ascii=False), encoding="utf-8")
    os.replace(tmp, path)


def load_content():
    if not CONTENT.exists():
        shutil.copy(SEED, CONTENT)
    return json.loads(CONTENT.read_text(encoding="utf-8"))


def backup_current(reason="save"):
    if not CONTENT.exists():
        return
    stamp = datetime.now().strftime("%Y%m%d-%H%M%S-%f")
    shutil.copy(CONTENT, BACKUPS / f"{stamp}_{reason}.json")
    old = sorted(BACKUPS.glob("*.json"))
    for f in old[:-MAX_BACKUPS]:
        f.unlink()


def load_auth():
    if not AUTH.exists():
        user = os.environ.get("ADMIN_USERNAME", "admin")
        pw = os.environ.get("ADMIN_PASSWORD", "longhorns")
        _write_json(AUTH, {"username": user, "password_hash": generate_password_hash(pw)})
    return json.loads(AUTH.read_text(encoding="utf-8"))


# ---------- validation ----------

LIST_KEYS = ("research", "researchSections", "members", "publications", "news", "partners", "internalLinks")
PRIVATE_KEYS = ("internalLinks",)  # only sent to logged-in users
OBJ_KEYS = ("site", "contact")


def validate_content(data):
    if not isinstance(data, dict):
        return "Content must be an object."
    for k in OBJ_KEYS:
        if not isinstance(data.get(k, {}), dict):
            return f"'{k}' must be an object."
    for k in LIST_KEYS:
        v = data.get(k, [])
        if not isinstance(v, list) or not all(isinstance(i, dict) for i in v):
            return f"'{k}' must be a list of objects."

    def check_values(obj, where):
        for key, val in obj.items():
            if not isinstance(val, (str, int, float, bool)) and val is not None:
                return f"Unexpected value for '{where}.{key}'."
            if isinstance(val, str) and len(val) > 20000:
                return f"'{where}.{key}' is too long."
        return None

    for k in OBJ_KEYS:
        err = check_values(data.get(k, {}), k)
        if err:
            return err
    for k in LIST_KEYS:
        for i, item in enumerate(data.get(k, [])):
            err = check_values(item, f"{k}[{i}]")
            if err:
                return err
    return None


# ---------- auth ----------

def login_required(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        if not session.get("user"):
            return jsonify(error="Please log in."), 401
        return fn(*args, **kwargs)
    return wrapper


def json_body():
    # Requiring a JSON content type blocks simple cross-site form posts.
    if not request.is_json:
        abort(415)
    return request.get_json(silent=True) or {}


@app.post("/api/login")
def login():
    body = json_body()
    auth = load_auth()
    ok = (
        secrets.compare_digest(str(body.get("username", "")).encode(), auth["username"].encode())
        and check_password_hash(auth["password_hash"], str(body.get("password", "")))
    )
    if not ok:
        time.sleep(0.7)  # slow down password guessing
        return jsonify(error="Incorrect username or password."), 401
    session.clear()
    session.permanent = True
    session["user"] = auth["username"]
    return jsonify(ok=True, username=auth["username"])


@app.post("/api/logout")
def logout():
    session.clear()
    return jsonify(ok=True)


@app.get("/api/session")
def get_session():
    return jsonify(loggedIn=bool(session.get("user")), username=session.get("user"))


@app.post("/api/account")
@login_required
def change_account():
    body = json_body()
    auth = load_auth()
    if not check_password_hash(auth["password_hash"], str(body.get("currentPassword", ""))):
        return jsonify(error="Current password is incorrect."), 400
    new_user = str(body.get("newUsername") or auth["username"]).strip()
    new_pw = body.get("newPassword") or ""
    if new_pw and len(new_pw) < 8:
        return jsonify(error="New password must be at least 8 characters."), 400
    auth["username"] = new_user
    if new_pw:
        auth["password_hash"] = generate_password_hash(new_pw)
    _write_json(AUTH, auth)
    session["user"] = new_user
    return jsonify(ok=True, username=new_user)


# ---------- content ----------

def mask_email(addr):
    """Reverse + base64 so plain-text scrapers don't find addresses; the page decodes it."""
    if not addr or not isinstance(addr, str) or addr.startswith("enc:"):
        return addr
    return "enc:" + base64.b64encode(addr[::-1].encode()).decode()


def unmask_email(addr):
    if isinstance(addr, str) and addr.startswith("enc:"):
        try:
            return base64.b64decode(addr[4:]).decode()[::-1]
        except ValueError:
            return addr
    return addr


def map_emails(data, fn):
    """Apply fn to every email field (people and the lab contact)."""
    for m in data.get("members", []):
        if "email" in m:
            m["email"] = fn(m.get("email"))
    if isinstance(data.get("contact"), dict):
        data["contact"]["email"] = fn(data["contact"].get("email"))
    return data


def public_content(data):
    # Emails are stored masked on disk (and in git); mask again in case a file was hand-edited.
    data = {k: v for k, v in data.items() if k not in PRIVATE_KEYS}
    return map_emails(data, mask_email)


@app.get("/api/content")
def get_content():
    data = load_content()
    # The admin edits plain addresses; everyone else gets them masked.
    resp = jsonify(map_emails(data, unmask_email) if session.get("user") else public_content(data))
    resp.headers["Cache-Control"] = "no-store"
    return resp


@app.put("/api/content")
@login_required
def put_content():
    data = json_body()
    err = validate_content(data)
    if err:
        return jsonify(error=err), 400
    backup_current("save")
    _write_json(CONTENT, map_emails(data, mask_email))  # never store plain addresses
    return jsonify(ok=True, savedAt=datetime.now().isoformat(timespec="seconds"))


@app.post("/api/reset")
@login_required
def reset_content():
    backup_current("before-reset")
    shutil.copy(SEED, CONTENT)
    return jsonify(ok=True)


@app.get("/api/backups")
@login_required
def list_backups():
    items = []
    for f in sorted(BACKUPS.glob("*.json"), reverse=True):
        stamp, _, reason = f.stem.partition("_")
        try:
            when = datetime.strptime(stamp, "%Y%m%d-%H%M%S-%f").isoformat(timespec="seconds")
        except ValueError:
            when = stamp
        items.append({"name": f.name, "when": when, "reason": reason})
    return jsonify(items)


@app.post("/api/backups/<name>/restore")
@login_required
def restore_backup(name):
    path = (BACKUPS / name).resolve()
    if path.parent != BACKUPS.resolve() or not path.exists():
        abort(404)
    backup_current("before-restore")
    shutil.copy(path, CONTENT)
    return jsonify(ok=True)


# ---------- uploads ----------

ALLOWED = {"png", "jpg", "jpeg", "gif", "webp"}


def _looks_like_image(head: bytes, ext: str) -> bool:
    if ext == "png":
        return head.startswith(b"\x89PNG\r\n\x1a\n")
    if ext in ("jpg", "jpeg"):
        return head.startswith(b"\xff\xd8\xff")
    if ext == "gif":
        return head[:6] in (b"GIF87a", b"GIF89a")
    if ext == "webp":
        return head[:4] == b"RIFF" and head[8:12] == b"WEBP"
    return False


@app.post("/api/upload")
@login_required
def upload():
    f = request.files.get("file")
    if not f or not f.filename:
        return jsonify(error="No file received."), 400
    ext = f.filename.rsplit(".", 1)[-1].lower() if "." in f.filename else ""
    if ext not in ALLOWED:
        return jsonify(error="Please upload a PNG, JPG, GIF or WebP image."), 400
    head = f.stream.read(16)
    f.stream.seek(0)
    if not _looks_like_image(head, ext):
        return jsonify(error="That file doesn't look like a valid image."), 400
    name = f"{uuid.uuid4().hex}.{'jpg' if ext == 'jpeg' else ext}"
    f.save(UPLOADS / name)
    return jsonify(url=f"/uploads/{name}")


@app.get("/uploads/<path:name>")
def uploaded_file(name):
    resp = send_from_directory(UPLOADS, name)
    resp.headers["X-Content-Type-Options"] = "nosniff"
    return resp


# ---------- the site itself ----------

@app.after_request
def security_headers(resp):
    resp.headers.setdefault("X-Content-Type-Options", "nosniff")
    resp.headers.setdefault("Referrer-Policy", "same-origin")
    if request.path.startswith("/admin"):
        resp.headers["X-Frame-Options"] = "DENY"
    # Site files: let browsers cache, but always revalidate, so edits show up on reload.
    if not request.path.startswith(("/api/", "/uploads/")):
        resp.headers["Cache-Control"] = "no-cache"
    return resp


@app.get("/")
def site_index():
    return send_from_directory(FRONTEND, "index.html")


@app.get("/admin")
def admin_redirect():
    return redirect("/admin/")


@app.get("/<path:name>")
def site_file(name):
    if name.startswith("api/"):
        abort(404)
    target = (FRONTEND / name).resolve()
    if FRONTEND.resolve() not in target.parents and target != FRONTEND.resolve():
        abort(404)
    if target.is_dir():
        name = name.rstrip("/") + "/index.html"
    elif not target.exists():
        return send_from_directory(FRONTEND, "404.html"), 404
    return send_from_directory(FRONTEND, name)


@app.errorhandler(413)
def too_large(_):
    return jsonify(error="File is too large (max 10 MB)."), 413


@app.errorhandler(415)
def bad_type(_):
    return jsonify(error="Expected JSON."), 415


if __name__ == "__main__":
    load_auth()
    load_content()
    port = int(os.environ.get("PORT", 5000))
    url = f"http://127.0.0.1:{port}/"
    print(f"\n  Kunz Lab website running at {url}")
    print(f"  Admin editor:  {url}admin/   (views: add ?view=rydberg, field, modern, narrative or minimal)")
    print("  Close this window or press Ctrl+C to stop.\n")
    if os.environ.get("NO_BROWSER") != "1":
        threading.Timer(1.0, lambda: webbrowser.open(url)).start()
    app.run(host="127.0.0.1", port=port, debug=os.environ.get("FLASK_DEBUG") == "1")

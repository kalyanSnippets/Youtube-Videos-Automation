#!/usr/bin/env python3
"""Upload a big file to the Drive "Approved reels" folder through the user's own
Apps Script web app. Usage: drive_up.py <file> [name]
Needs env DRIVE_UP_URL (the /exec link) and DRIVE_UP_KEY (the key in Code.gs).
Never commit the URL or key."""
import base64, json, os, subprocess, sys
url, key = os.environ["DRIVE_UP_URL"], os.environ["DRIVE_UP_KEY"]
path = sys.argv[1]; name = sys.argv[2] if len(sys.argv) > 2 else os.path.basename(path)
import mimetypes
mime = mimetypes.guess_type(name)[0] or "application/octet-stream"
size = os.path.getsize(path); CH = 8 * 1024 * 1024  # multiple of 256 KiB

def post(params, body=b""):
    q = "&".join(f"{k}={v}" for k, v in params.items())
    r = subprocess.run(["curl", "-sSL", "--max-time", "600", "-H", "Content-Type: text/plain",
                        "--data-binary", "@-", f"{url}?{q}"], input=body, capture_output=True)
    try: return json.loads(r.stdout)
    except Exception: sys.exit("bad reply: " + r.stdout[:300].decode(errors="replace") + r.stderr.decode()[:300])

from urllib.parse import quote
s = post({"key": quote(key), "action": "start", "name": quote(name), "size": size, "mime": quote(mime)})
if not s.get("ok"): sys.exit(s)
with open(path, "rb") as f:
    off = 0
    while off < size:
        b = f.read(CH)
        r = post({"key": quote(key), "action": "chunk", "id": s["id"], "offset": off, "size": size, "mime": quote(mime)}, base64.b64encode(b))
        if not r.get("ok"): sys.exit(r)
        off += len(b); print(f"{name}: {off*100//size}%", flush=True)
        if r.get("done"): print("DONE fileId", r["fileId"]); break

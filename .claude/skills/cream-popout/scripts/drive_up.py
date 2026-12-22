#!/usr/bin/env python3
"""Talk to the user's own Apps Script uploader (Drive folder "Approved reels").
  drive_up.py <file> [name] [--folder ID] [--doc]   upload (any size); --doc converts HTML to a Google Doc
  drive_up.py --list | --mkdir NAME | --move FILE_ID FOLDER_ID
Needs env DRIVE_UP_URL (the /exec link) and DRIVE_UP_KEY. Never commit them."""
import base64, json, mimetypes, os, subprocess, sys
from urllib.parse import quote
url, key = os.environ["DRIVE_UP_URL"], os.environ["DRIVE_UP_KEY"]

def post(params, body=b""):
    params = {"key": key, **params}
    q = "&".join(f"{k}={quote(str(v), safe='')}" for k, v in params.items())
    r = subprocess.run(["curl", "-sSL", "--max-time", "600", "-H", "Content-Type: text/plain",
                        "--data-binary", "@-", f"{url}?{q}"], input=body, capture_output=True)
    try: return json.loads(r.stdout)
    except Exception: sys.exit("bad reply: " + r.stdout[:300].decode(errors="replace") + r.stderr.decode()[:300])

a = sys.argv[1:]
if a and a[0] == "--list": print(json.dumps(post({"action": "list"}), indent=1)); sys.exit()
if a and a[0] == "--mkdir": print(json.dumps(post({"action": "mkdir", "name": a[1]}))); sys.exit()
if a and a[0] == "--move": print(json.dumps(post({"action": "move", "fileId": a[1], "folderId": a[2]}))); sys.exit()

folder = a[a.index("--folder") + 1] if "--folder" in a else ""
doc = "--doc" in a
pos = [x for i, x in enumerate(a) if not x.startswith("--") and (i == 0 or a[i - 1] != "--folder")]
path = pos[0]; name = pos[1] if len(pos) > 1 else os.path.basename(path)
mime = mimetypes.guess_type(path)[0] or "application/octet-stream"
size = os.path.getsize(path); CH = 8 * 1024 * 1024  # multiple of 256 KiB
s = post({"action": "start", "name": name, "size": size, "mime": mime, "folderId": folder, "convert": "doc" if doc else ""})
if not s.get("ok"): sys.exit(s)
with open(path, "rb") as f:
    off = 0
    while off < size:
        b = f.read(CH)
        r = post({"action": "chunk", "id": s["id"], "offset": off, "size": size, "mime": mime}, base64.b64encode(b))
        if not r.get("ok"): sys.exit(r)
        off += len(b); print(f"{name}: {off*100//size}%", flush=True)
        if r.get("done"): print("DONE fileId", r["fileId"]); break

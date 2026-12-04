"""Fetch unread letters with thesis files from the conference mailbox.

  python tools/mail_fetch.py fetch <out-dir>   – save new letters, print their IMAP UIDs to a temp file
  python tools/mail_fetch.py seen  <out-dir>   – mark those UIDs as read (run only after the files are pushed)

Env: MAIL_HOST, MAIL_USER, MAIL_PASS, optional MAIL_PORT (default 993, IMAP over SSL).
Each letter goes to <out-dir>/<YYYY-MM-DD>/<id>/ with meta.json and the attachments.
Letters are read with BODY.PEEK, so nothing is marked read until `seen` runs.
"""
import email, email.policy, hashlib, imaplib, json, os, re, sys, tempfile
from email.utils import parseaddr, parsedate_to_datetime

KEEP = (".docx", ".doc", ".pdf", ".odt", ".rtf")
UIDS = os.path.join(tempfile.gettempdir(), "mail_fetch_uids")  # outside the repo, never committed


def connect():
    host, user, pw = os.environ["MAIL_HOST"], os.environ["MAIL_USER"], os.environ["MAIL_PASS"]
    port = int(os.environ.get("MAIL_PORT") or 993)
    m = imaplib.IMAP4_SSL(host, port, timeout=60)
    m.login(user, pw)
    m.select("INBOX")
    return m


def safe_name(name, n):
    base, ext = os.path.splitext(name or f"file{n}")
    base = re.sub(r"[^\w\-. ]+", "_", base, flags=re.UNICODE).strip(" ._")[:80] or f"file{n}"
    return f"{n:02d}_{base}{ext.lower()}"


def fetch(out):
    m = connect()
    typ, data = m.uid("search", None, "UNSEEN")
    uids = data[0].split() if typ == "OK" and data and data[0] else []
    saved = []
    for uid in uids:
        typ, msg_data = m.uid("fetch", uid, "(BODY.PEEK[])")
        if typ != "OK" or not msg_data or not isinstance(msg_data[0], tuple):
            continue
        raw = msg_data[0][1]
        msg = email.message_from_bytes(raw, policy=email.policy.default)
        mid = (msg.get("Message-ID") or "").strip()
        key = hashlib.sha1((mid or raw[:2048].hex()).encode()).hexdigest()[:12]
        try:
            day = parsedate_to_datetime(msg.get("Date")).date().isoformat()
        except Exception:
            day = "undated"
        folder = os.path.join(out, day, key)
        os.makedirs(folder, exist_ok=True)
        files = []
        for part in msg.iter_attachments():
            name = part.get_filename() or ""
            if not name.lower().endswith(KEEP):
                continue
            payload = part.get_payload(decode=True) or b""
            if not payload or len(payload) > 20_000_000:
                continue
            fn = safe_name(name, len(files) + 1)
            with open(os.path.join(folder, fn), "wb") as f:
                f.write(payload)
            files.append({"name": fn, "original": name, "bytes": len(payload)})
        body = msg.get_body(preferencelist=("plain", "html"))
        text = body.get_content() if body else ""
        text = re.sub(r"<[^>]+>", " ", text) if body and body.get_content_type() == "text/html" else text
        name, addr = parseaddr(str(msg.get("From") or ""))
        meta = {
            "uid": uid.decode(), "message_id": mid, "from_name": name, "from": addr,
            "reply_to": parseaddr(str(msg.get("Reply-To") or ""))[1] or addr,
            "subject": str(msg.get("Subject") or ""), "date": str(msg.get("Date") or ""),
            "files": files, "text": re.sub(r"\s+\n", "\n", text).strip()[:4000],
            "status": "new",
        }
        with open(os.path.join(folder, "meta.json"), "w", encoding="utf-8") as f:
            json.dump(meta, f, ensure_ascii=False, indent=1)
        saved.append(uid.decode())
        print(f"saved {day}/{key}: {addr} | {meta['subject'][:60]} | files: {len(files)}")
    with open(UIDS, "w") as f:
        f.write("\n".join(saved))
    m.logout()
    print(f"new letters: {len(saved)}")


def seen(out):
    path = UIDS
    uids = [u for u in open(path).read().split() if u] if os.path.exists(path) else []
    if not uids:
        return
    m = connect()
    for uid in uids:
        m.uid("store", uid, "+FLAGS", "(\\Seen)")
    m.logout()
    os.remove(path)
    print(f"marked read: {len(uids)}")


if __name__ == "__main__":
    cmd, out = sys.argv[1], sys.argv[2]
    {"fetch": fetch, "seen": seen}[cmd](out)

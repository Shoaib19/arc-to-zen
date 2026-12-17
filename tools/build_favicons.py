"""Build data/arc-favicons.json: {page_url: data-URI} for Zen pinned + essential tabs.

Sources (first hit wins):
  1. Arc SidebarItemsFaviconCache/<md5(arc item id)>  (exact icon Arc showed in sidebar)
  2. Arc Chromium Favicons DB, exact page URL
  3. Arc Chromium Favicons DB, any page on the same host
Run with Zen closed or open (reads only). Needs: pip3 install --user lz4
Usage: python3 -I build_favicons.py <out.json>
"""
import base64, hashlib, json, os, shutil, sqlite3, sys, tempfile
from urllib.parse import urlparse
import lz4.block

HOME = os.path.expanduser("~")
ARC = os.path.join(HOME, "Library/Application Support/Arc")
ZEN_DIR = os.path.join(HOME, "Library/Application Support/zen")


def zen_profile():
    """ZEN_PROFILE env var, else Zen's default profile from profiles.ini (same rule as install.sh)."""
    if os.environ.get("ZEN_PROFILE"):
        return os.environ["ZEN_PROFILE"]
    import configparser
    ini = configparser.ConfigParser(strict=False)
    ini.optionxform = str
    ini.read(os.path.join(ZEN_DIR, "profiles.ini"))
    rel = next((ini[s]["Default"] for s in ini.sections() if s.startswith("Install") and "Default" in ini[s]), None)
    rel = rel or next((ini[s]["Path"] for s in ini.sections() if ini[s].get("Default") == "1" and "Path" in ini[s]), None)
    if not rel:
        sys.exit("Couldn't find Zen's default profile; set ZEN_PROFILE=/path/to/profile")
    return rel if os.path.isabs(rel) else os.path.join(ZEN_DIR, rel)


ZEN = zen_profile()


def zen_urls():
    raw = open(os.path.join(ZEN, "zen-sessions.jsonlz4"), "rb").read()
    d = json.loads(lz4.block.decompress(raw[8:]))
    urls = set()
    for t in d["tabs"]:
        if not (t.get("pinned") or t.get("zenEssential")):
            continue
        ents = t.get("entries") or []
        if ents:
            urls.add(ents[max(0, t.get("index", 1) - 1)].get("url", ""))
        init = (t.get("_zenPinnedInitialState") or {}).get("entry") or {}
        if init.get("url"):
            urls.add(init["url"])
    return {u for u in urls if u.startswith("http")}


def arc_sidebar_icons():
    d = json.load(open(os.path.join(ARC, "StorableSidebar.json")))
    c = d["sidebar"]["containers"][1]
    items = {c["items"][i]: c["items"][i + 1] for i in range(0, len(c["items"]), 2)}
    cache = os.path.join(ARC, "SidebarItemsFaviconCache")
    out = {}
    for iid, it in items.items():
        tab = (it.get("data") or {}).get("tab")
        if not tab or not tab.get("savedURL"):
            continue
        f = os.path.join(cache, hashlib.md5(iid.encode()).hexdigest())
        if os.path.exists(f):
            out.setdefault(tab["savedURL"], open(f, "rb").read())
    return out


def arc_db():
    tmp = tempfile.mkdtemp()
    db = os.path.join(tmp, "Favicons")
    shutil.copy(os.path.join(ARC, "User Data/Default/Favicons"), db)
    con = sqlite3.connect(db)
    rows = con.execute(
        """select m.page_url, b.image_data, b.width from icon_mapping m
           join favicon_bitmaps b on b.icon_id = m.icon_id
           where b.image_data is not null and length(b.image_data) > 0"""
    ).fetchall()
    by_url, by_host = {}, {}
    for url, img, w in rows:
        score = (w == 32, w)  # prefer 32px, else largest
        for key, store in ((url, by_url), (urlparse(url).netloc, by_host)):
            if key not in store or score > store[key][1]:
                store[key] = (img, score)
    shutil.rmtree(tmp)
    return {k: v[0] for k, v in by_url.items()}, {k: v[0] for k, v in by_host.items()}


def mime(b):
    if b[:8] == b"\x89PNG\r\n\x1a\n":
        return "image/png"
    if b[:4] == b"\x00\x00\x01\x00":
        return "image/x-icon"
    if b[:3] == b"GIF":
        return "image/gif"
    if b[:2] == b"\xff\xd8":
        return "image/jpeg"
    if b[:4] == b"RIFF":
        return "image/webp"
    return "image/png"


def main(out_path):
    urls = zen_urls()
    side = arc_sidebar_icons()
    by_url, by_host = arc_db()
    out, src = {}, {"sidebar": 0, "db_url": 0, "db_host": 0, "missing": 0}
    for u in sorted(urls):
        b = side.get(u)
        k = "sidebar"
        if b is None:
            b, k = by_url.get(u), "db_url"
        if b is None:
            b, k = by_host.get(urlparse(u).netloc), "db_host"
        if b is None:
            src["missing"] += 1
            continue
        src[k] += 1
        out[u] = f"data:{mime(b)};base64,{base64.b64encode(b).decode()}"
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    json.dump(out, open(out_path, "w"))
    print(f"urls={len(urls)} icons={len(out)} {src}")


if __name__ == "__main__":
    main(sys.argv[1])

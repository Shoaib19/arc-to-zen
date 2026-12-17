"""Build data/arc-order.json: Arc's pinned sidebar order per space.

Format: {"<space name>": [{"u": url} | {"f": folder title, "c": [...]}, ...]}
Usage: python3 -I build_arc_order.py <out.json>
"""
import json, os, sys

ARC = os.path.expanduser("~/Library/Application Support/Arc/StorableSidebar.json")


def main(out_path):
    c = json.load(open(ARC))["sidebar"]["containers"][1]
    pairs = lambda l: {l[i]: l[i + 1] for i in range(0, len(l), 2)}
    items, spaces = pairs(c["items"]), pairs(c["spaces"])

    def tree(item_id):
        out = []
        for cid in items[item_id].get("childrenIds", []):
            it = items[cid]
            tab = (it.get("data") or {}).get("tab")
            if tab:
                out.append({"u": tab.get("savedURL", "")})
            else:
                out.append({"f": it.get("title"), "c": tree(cid)})
        return out

    result = {}
    for sp in spaces.values():
        ids = sp.get("containerIDs", [])
        m = {ids[i]: ids[i + 1] for i in range(0, len(ids), 2)}
        if sp.get("title") and m.get("pinned") in items:
            result[sp["title"]] = tree(m["pinned"])
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    json.dump(result, open(out_path, "w"), ensure_ascii=False)
    print({k: len(v) for k, v in result.items()})


if __name__ == "__main__":
    main(sys.argv[1])

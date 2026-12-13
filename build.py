#!/usr/bin/env python3
"""Copy Claude Code memories of "mo phong" into this public site.

    python3 build.py [--memory-dir DIR]

Writes the 3D office (index.html, office3d.js, vendor/, demo_events.jsonl, replayed in the browser),
memories.html, memories.json and memory/*.md, all taken from agent_office/.
Drops originSessionId lines and IP addresses; everything else in the memory files becomes public.
The live activity log (events.jsonl) is NOT published.
"""
import argparse, json, os, re, shutil

HERE = os.path.dirname(os.path.abspath(__file__))
PROJECT = os.path.expanduser("~/Desktop/mo phong")
DEFAULT_DIR = os.path.join(os.path.expanduser("~"), ".claude", "projects",
                           re.sub(r"[^A-Za-z0-9]", "-", PROJECT), "memory")
OFFICE = os.path.join(PROJECT, "agent_office")
IP = re.compile(r"(\w+@)?\b\d{1,3}(\.\d{1,3}){3}\b")
LOCAL_ONLY = re.compile(r'[ \t]*<a [^>]*class="[^"]*local-only[^"]*"[^>]*>.*?</a>\n?')


def page(name):
    with open(os.path.join(OFFICE, name), encoding="utf-8") as f:
        return LOCAL_ONLY.sub("", f.read())


def write(name, text):
    with open(os.path.join(HERE, name), "w", encoding="utf-8") as f:
        f.write(text)
DROP = re.compile(r"^\s*originSessionId:.*\n", re.M)


def parse(text):
    meta, body = {}, text
    m = re.match(r"^---\n(.*?)\n---\n?(.*)$", text, re.S)
    if m:
        body = m.group(2)
        for line in m.group(1).splitlines():
            k, sep, v = line.strip().partition(":")
            v = v.strip()
            if sep and v:
                if len(v) >= 2 and v[0] == v[-1] and v[0] in "\"'":  # YAML quoted string
                    try:
                        v = json.loads(v) if v[0] == '"' else v[1:-1].replace("''", "'")
                    except ValueError:
                        v = v[1:-1]
                meta[k.strip()] = v
    return meta, body.strip()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--memory-dir", default=DEFAULT_DIR)
    src = ap.parse_args().memory_dir
    out = os.path.join(HERE, "memory")
    shutil.rmtree(out, ignore_errors=True)
    os.makedirs(out)
    index, items = "", []
    for name in sorted(os.listdir(src)):
        path = os.path.join(src, name)
        if not name.endswith(".md") or not os.path.isfile(path):
            continue
        with open(path, encoding="utf-8") as f:
            text = IP.sub("ictu", DROP.sub("", f.read()))
        with open(os.path.join(out, name), "w", encoding="utf-8") as f:
            f.write(text)
        if name == "MEMORY.md":
            index = text
            continue
        meta, body = parse(text)
        items.append({"file": name, "meta": meta, "body": body, "mtime": os.path.getmtime(path)})
    items.sort(key=lambda x: -x["mtime"])
    with open(os.path.join(HERE, "memories.json"), "w", encoding="utf-8") as f:
        json.dump({"dir": "memory/", "index": index, "items": items}, f, ensure_ascii=False, indent=1)
    write("memories.html", page("memories.html"))
    office = page("office3d.html").replace("</head>", "<script>window.OFFICE_STATIC = 1;</script>\n</head>", 1)
    write("index.html", office)
    shutil.copy(os.path.join(OFFICE, "office3d.js"), HERE)
    shutil.rmtree(os.path.join(HERE, "vendor"), ignore_errors=True)
    shutil.copytree(os.path.join(OFFICE, "vendor"), os.path.join(HERE, "vendor"))
    with open(os.path.join(OFFICE, "demo_events.jsonl"), encoding="utf-8") as f:
        write("demo_events.jsonl", IP.sub("ictu", f.read()))
    print(f"{len(items)} memories from {src}")


if __name__ == "__main__":
    main()

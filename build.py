#!/usr/bin/env python3
"""Copy Claude Code memories of "mo phong" into this public site.

    python3 build.py [--memory-dir DIR]

Writes index.html (from agent_office/memories.html), memories.json and memory/*.md.
Drops originSessionId lines; everything else in the memory files becomes public.
"""
import argparse, json, os, re, shutil

HERE = os.path.dirname(os.path.abspath(__file__))
PROJECT = os.path.expanduser("~/Desktop/mo phong")
DEFAULT_DIR = os.path.join(os.path.expanduser("~"), ".claude", "projects",
                           re.sub(r"[^A-Za-z0-9]", "-", PROJECT), "memory")
PAGE = os.path.join(PROJECT, "agent_office", "memories.html")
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
            text = DROP.sub("", f.read())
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
    with open(PAGE, encoding="utf-8") as f:
        page = f.read()
    page = re.sub(r'\s*<a href="/" class="local-only">3D</a> <a href="/2d" class="local-only">2D</a>', "", page)
    with open(os.path.join(HERE, "index.html"), "w", encoding="utf-8") as f:
        f.write(page)
    print(f"{len(items)} memories from {src}")


if __name__ == "__main__":
    main()

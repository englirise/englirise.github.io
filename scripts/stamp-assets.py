#!/usr/bin/env python3
"""يحط نسخة في لينك كل ملف js/css داخل صفحات HTML (?v=<VERSION>) عشان أي تعديل
يوصل للطالب على طول من غير كاش قديم. النسخة بتتقرا من sw.js.
    python3 scripts/stamp-assets.py          # يختم بالنسخة الحالية من sw.js
    python3 scripts/stamp-assets.py 680      # أو برقم صريح
"""
import os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def current_version():
    if len(sys.argv) > 1:
        return sys.argv[1]
    with open(os.path.join(ROOT, "sw.js"), encoding="utf-8") as f:
        m = re.search(r'var VERSION\s*=\s*"englirise-v(\d+)', f.read())
    if not m:
        raise SystemExit("مش لاقي VERSION في sw.js")
    return m.group(1)

VER = current_version()
PAT = re.compile(r'((?:src|href)\s*=\s*["\'])([^"\'>\s]+?\.(?:js|css))(\?[^"\'>]*)?(["\'])', re.I)

def fix(m):
    head, path, _q, tail = m.group(1), m.group(2), m.group(3), m.group(4)
    if path.startswith(("http://", "https://", "//", "data:")):
        return m.group(0)
    return head + path + "?v=" + VER + tail

changed = []
for dirpath, dirnames, filenames in os.walk(ROOT):
    dirnames[:] = [d for d in dirnames if d not in (".git", "node_modules")]
    for name in filenames:
        if not name.endswith(".html"):
            continue
        p = os.path.join(dirpath, name)
        with open(p, encoding="utf-8") as f:
            src = f.read()
        out = PAT.sub(fix, src)
        if out != src:
            with open(p, "w", encoding="utf-8") as f:
                f.write(out)
            changed.append(os.path.relpath(p, ROOT))
print("stamped v%s in %d files" % (VER, len(changed)))
for c in changed[:12]:
    print("  ", c)

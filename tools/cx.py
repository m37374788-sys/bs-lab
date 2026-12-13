import re, sys

try:
    x = open('/tmp/ui.xml', encoding='utf-8', errors='ignore').read()
except Exception:
    raise SystemExit(1)

p = sys.argv[1]
for m in re.finditer(r'<node[^>]*>', x):
    t = m.group(0)
    if p in t:
        b = re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', t)
        if b:
            a = list(map(int, b.groups()))
            print((a[0] + a[2]) // 2, (a[1] + a[3]) // 2)
            break

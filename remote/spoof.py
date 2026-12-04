#!/usr/bin/env python3
# Rewrite redroid prop files so the guest looks like a real Xiaomi phone.
#
# usage: spoof.py FILE...
#
# The Brawl Stars packer (Promon) segfaults the app on redroid before the first
# activity frame.  The most likely reason is the "redroid userdebug test-keys"
# identity it can read from the props, so every partition fingerprint/product
# is replaced with one from a real device.
import sys

# usage: spoof.py [--debuggable N] FILE...
argv = sys.argv[1:]
dbg = None
while argv and argv[0].startswith("--"):
    if argv[0] == "--debuggable":
        dbg = argv[1]
        argv = argv[2:]
    else:
        argv = argv[1:]

FP = "Xiaomi/venus/venus:13/TKQ1.221013.002/V14.0.6.0.TKBEUXM:user/release-keys"
DESC = "venus-user 13 TKQ1.221013.002 V14.0.6.0.TKBEUXM release-keys"
ID = "TKQ1.221013.002"

PARTS = ["system", "vendor", "odm", "product", "system_ext", "system_dlkm"]

vals = {}

for part in PARTS:
    vals["ro.product.%s.brand" % part] = "Xiaomi"
    vals["ro.product.%s.device" % part] = "venus"
    vals["ro.product.%s.manufacturer" % part] = "Xiaomi"
    vals["ro.product.%s.model" % part] = "M2102K1G"
    vals["ro.product.%s.name" % part] = "venus"
    vals["ro.%s.build.fingerprint" % part] = FP
    vals["ro.%s.build.description" % part] = DESC
    vals["ro.%s.build.id" % part] = ID
    vals["ro.%s.build.flavor" % part] = "venus-user"
    vals["ro.%s.build.product" % part] = "venus"
    vals["ro.%s.build.tags" % part] = "release-keys"
    vals["ro.%s.build.type" % part] = "user"

# SoC identity of the venus, plus the launch api level: redroid leaves
# ro.board.platform empty and reports the container's own level otherwise.
vals.update(
    {
        "ro.board.platform": "kona",
        "ro.soc.manufacturer": "QTI",
        "ro.soc.model": "SM8250",
        "ro.product.first_api_level": "30",
        "ro.vendor.api_level": "30",
    }
)

# unprefixed / legacy names
vals.update(
    {
        "ro.build.fingerprint": FP,
        "ro.build.description": DESC,
        "ro.build.id": ID,
        "ro.build.flavor": "venus-user",
        "ro.build.product": "venus",
        "ro.build.tags": "release-keys",
        "ro.build.type": "user",
        "ro.product.brand": "Xiaomi",
        "ro.product.device": "venus",
        "ro.product.manufacturer": "Xiaomi",
        "ro.product.model": "M2102K1G",
        "ro.product.name": "venus",
    }
)

if dbg is not None:
    vals["ro.debuggable"] = dbg

for path in argv:
    lines = open(path, errors="replace").read().splitlines()
    out, seen = [], set()
    for line in lines:
        key = line.split("=", 1)[0]
        if key in vals:
            out.append(key + "=" + vals[key])
            seen.add(key)
        else:
            out.append(line)
    for key, val in vals.items():
        if key not in seen:
            out.append(key + "=" + val)
    open(path, "w").write("\n".join(out) + "\n")
    print("spoofed", path, len(seen), "of", len(vals))

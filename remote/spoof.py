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

# Two profiles: "xiaomi" (a 32+64bit device, for the normal images) and "pixel8"
# (64-bit only, for the *_64only images, whose abilist has no 32-bit entry).
PROFILES = {
    "xiaomi": dict(
        fp="Xiaomi/venus/venus:13/TKQ1.221013.002/V14.0.6.0.TKBEUXM:user/release-keys",
        desc="venus-user 13 TKQ1.221013.002 V14.0.6.0.TKBEUXM release-keys",
        dev="venus", brand="Xiaomi", model="M2102K1G", board="kona",
        socm="QTI", soc="SM8250", api="30",
    ),
    "pixel8": dict(
        fp="google/shiba/shiba:15/AP4A.250105.002/12957676:user/release-keys",
        desc="shiba-user 15 AP4A.250105.002 12957676 release-keys",
        dev="shiba", brand="google", model="Pixel 8", board="zuma",
        socm="Google", soc="Tensor G3", api="34",
    ),
}

prof = PROFILES[sys.argv[1]] if sys.argv[1] in PROFILES else PROFILES["xiaomi"]
FP, DESC = prof["fp"], prof["desc"]
ID = FP.split("/")[3]

PARTS = ["system", "vendor", "odm", "product", "system_ext", "system_dlkm"]

vals = {}

for part in PARTS:
    vals["ro.product.%s.brand" % part] = prof["brand"]
    vals["ro.product.%s.device" % part] = prof["dev"]
    vals["ro.product.%s.manufacturer" % part] = prof["brand"]
    vals["ro.product.%s.model" % part] = prof["model"]
    vals["ro.product.%s.name" % part] = prof["dev"]
    vals["ro.%s.build.fingerprint" % part] = FP
    vals["ro.%s.build.description" % part] = DESC
    vals["ro.%s.build.id" % part] = ID
    vals["ro.%s.build.flavor" % part] = prof["dev"] + "-user"
    vals["ro.%s.build.product" % part] = prof["dev"]
    vals["ro.%s.build.tags" % part] = "release-keys"
    vals["ro.%s.build.type" % part] = "user"

# SoC identity of the venus, plus the launch api level: redroid leaves
# ro.board.platform empty and reports the container's own level otherwise.
vals.update(
    {
        "ro.board.platform": prof["board"],
        "ro.soc.manufacturer": prof["socm"],
        "ro.soc.model": prof["soc"],
        "ro.product.first_api_level": prof["api"],
        "ro.vendor.api_level": prof["api"],
    }
)

# unprefixed / legacy names
vals.update(
    {
        "ro.build.fingerprint": FP,
        "ro.build.description": DESC,
        "ro.build.id": ID,
        "ro.build.flavor": prof["dev"] + "-user",
        "ro.build.product": prof["dev"],
        "ro.build.tags": "release-keys",
        "ro.build.type": "user",
        "ro.product.brand": prof["brand"],
        "ro.product.device": prof["dev"],
        "ro.product.manufacturer": prof["brand"],
        "ro.product.model": prof["model"],
        "ro.product.name": prof["dev"],
    }
)

if dbg is not None:
    vals["ro.debuggable"] = dbg

if argv and argv[0] in PROFILES:
    argv = argv[1:]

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

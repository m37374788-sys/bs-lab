#!/usr/bin/env python3
# Rewrite a redroid build.prop so the guest looks like a real Xiaomi phone.
# Brawl Stars' packer is far less friendly to emulators / userdebug builds.
import sys

p = sys.argv[1]

vals = {
    "ro.product.system.brand": "Xiaomi",
    "ro.product.system.device": "venus",
    "ro.product.system.manufacturer": "Xiaomi",
    "ro.product.system.model": "M2102K1G",
    "ro.product.system.name": "venus",
    "ro.build.tags": "release-keys",
    "ro.build.id": "TKQ1.221013.002",
    "ro.build.flavor": "venus-user",
    "ro.build.product": "venus",
    "ro.build.type": "user",
    "ro.build.description": "venus-user 13 TKQ1.221013.002 V14.0.6.0.TKBEUXM release-keys",
}

lines = open(p).read().splitlines()
out, seen = [], set()
for line in lines:
    k = line.split("=", 1)[0]
    if k in vals:
        out.append(k + "=" + vals[k])
        seen.add(k)
    else:
        out.append(line)

for k, v in vals.items():
    if k not in seen:
        out.append(k + "=" + v)

out.append(
    "ro.build.fingerprint=Xiaomi/venus/venus:13/TKQ1.221013.002/V14.0.6.0.TKBEUXM:user/release-keys"
)
out.append("ro.product.brand=Xiaomi")
out.append("ro.product.model=M2102K1G")
out.append("ro.product.device=venus")
out.append("ro.product.name=venus")
out.append("ro.product.manufacturer=Xiaomi")

open(p, "w").write("\n".join(out) + "\n")
print("spoofed", len(seen))

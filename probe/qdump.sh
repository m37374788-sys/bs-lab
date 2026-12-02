#!/system/bin/sh
# fast repeated page dumps: watch which pages are still ciphertext over time
p=""
for i in $(seq 1 600); do p=$(pidof com.supercell.brawlstars); [ -n "$p" ] && break; done
[ -z "$p" ] && { echo nopid; exit 0; }
b=$(grep libsupercell_brawlstars.so /proc/$p/maps 2>/dev/null | head -1 | cut -d- -f1)
echo "pid=$p base=$b"
[ -z "$b" ] && exit 0
mkdir -p /data/local/tmp/qm
chmod 777 /data/local/tmp/qm
bp=${b%???}
n=0
while [ $n -lt 12 ]; do
  for pair in a:150 b:17c8 c:499000 d:466000 e:400000; do
    nm=${pair%%:*}; op=${pair##*:}
    pp=$(printf '%x' $((0x$op >> 12)))
    sk=$((0x$bp + 0x$pp))
    dd if=/proc/$p/mem of=/data/local/tmp/qm/${nm}_$n.bin bs=4096 count=1 skip=$sk 2>>/data/local/tmp/qm/err.txt
  done
  n=$((n+1))
  sleep 0.1
done
ls -l /data/local/tmp/qm | tail -4

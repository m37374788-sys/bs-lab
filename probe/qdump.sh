#!/system/bin/sh
# fast repeated page dumps: watch which pages are still ciphertext over time
p=""
b=""
i=0
while [ $i -lt 800 ]; do
  p=$(pidof com.supercell.brawlstars)
  if [ -n "$p" ]; then
    b=$(grep libsupercell_brawlstars.so /proc/$p/maps 2>/dev/null | head -1 | cut -d- -f1)
    [ -n "$b" ] && break
  fi
  i=$((i+1))
done
echo "pid=$p base=$b"
[ -z "$b" ] && exit 0
mkdir -p /data/local/tmp/qm
chmod 777 /data/local/tmp/qm
bp=${b%???}
n=0
while [ $n -lt 20 ]; do
  for pair in a:400000 b:416000 c:440000 d:466000 e:499000; do
    nm=${pair%%:*}; op=${pair##*:}
    pp=$(printf '%x' $((0x$op >> 12)))
    sk=$((0x$bp + 0x$pp))
    dd if=/proc/$p/mem of=/data/local/tmp/qm/${nm}_$n.bin bs=4096 count=1 skip=$sk 2>>/data/local/tmp/qm/err.txt
  done
  n=$((n+1))
  sleep 0.05
done
ls -l /data/local/tmp/qm | tail -4

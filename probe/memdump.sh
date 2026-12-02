#!/system/bin/sh
# wait for the app, then dump the mapped lib windows around the cave/hook
for i in $(seq 1 400); do
  p=$(pidof com.supercell.brawlstars)
  if [ -n "$p" ]; then
    b=$(grep libsupercell_brawlstars.so /proc/$p/maps 2>/dev/null | head -1 | cut -d- -f1)
    if [ -n "$b" ]; then
      echo "pid=$p base=$b"
      o=$((0x$b + 0xaa000))
      dd if=/proc/$p/mem of=/data/local/tmp/m_w.bin bs=4096 count=48 skip=$((o/4096)) 2>/dev/null
      o=$((0x$b + 0x499000))
      dd if=/proc/$p/mem of=/data/local/tmp/m_h.bin bs=4096 count=8 skip=$((o/4096)) 2>/dev/null
      ls -l /data/local/tmp/m_w.bin /data/local/tmp/m_h.bin
      exit 0
    fi
  fi
done
echo "no pid"

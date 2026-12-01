#!/system/bin/sh
# copy the mapped libsupercell_brawlstars.so out of the live process
n=0
while [ $n -lt 200 ]; do
  P=$(pidof com.supercell.brawlstars 2>/dev/null)
  [ -z "$P" ] && P=$(ps -A -o PID,NAME 2>/dev/null | awk '/brawlstars/ {print $1; exit}')
  if [ -n "$P" ]; then
    L=$(grep -m1 "libsupercell_brawlstars.so" /proc/$P/maps 2>/dev/null)
    if [ -n "$L" ]; then
      echo "pid=$P line=$L"
      grep "libsupercell_brawlstars" /proc/$P/maps | head -8
      S=$(echo "$L" | cut -d'-' -f1)
      E=$(echo "$L" | cut -d' ' -f1 | cut -d'-' -f2)
      echo "start=$S end=$E"
      dd if=/proc/$P/mem of=/data/local/tmp/libdump.bin bs=4096 skip=$((0x$S/4096)) count=$(( (0x$E-0x$S)/4096 )) 2>&1 | tail -2
      ls -l /data/local/tmp/libdump.bin
      echo "base=0x$S"
      exit 0
    fi
  fi
  sleep 0.2
  n=$((n+1))
done
echo "no lib found"

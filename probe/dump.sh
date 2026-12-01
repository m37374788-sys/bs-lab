#!/system/bin/sh
# copy every mapped segment of libsupercell_brawlstars.so out of the live process
n=0
while [ $n -lt 300 ]; do
  P=$(pidof com.supercell.brawlstars 2>/dev/null)
  [ -z "$P" ] && P=$(ps -A -o PID,NAME 2>/dev/null | awk '/brawlstars/ {print $1; exit}')
  if [ -n "$P" ]; then
    M=$(grep "libsupercell_brawlstars" /proc/$P/maps 2>/dev/null)
    if [ -n "$M" ]; then
      B=$(echo "$M" | head -1 | cut -d'-' -f1)
      B=$((0x$B))
      echo "pid=$P base=0x$B"
      echo "$M" | head -12
      rm -f /data/local/tmp/libdump.bin
      echo "$M" | while read -r line; do
        R=$(echo "$line" | cut -d' ' -f1)
        S=$((0x${R%%-*})); E=$((0x${R##*-}))
        O=$(( (S - B) / 4096 + 1 ))
        dd if=/proc/$P/mem of=/data/local/tmp/libdump.bin bs=4096 skip=$((S/4096)) count=$(( (E-S)/4096 )) seek=$O conv=notrunc 2>/dev/null
        echo "seg $S-$E at page $O"
      done
      # empty first page so offsets line up with base
      ls -l /data/local/tmp/libdump.bin
      echo "base=0x$B"
      exit 0
    fi
  fi
  sleep 0.2
  n=$((n+1))
done
echo "no lib found"

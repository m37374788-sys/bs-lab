#!/system/bin/sh
# wait for the app, then dump its maps + the Promon VM code window
getpid() {
  P=$(pidof com.supercell.brawlstars 2>/dev/null)
  [ -z "$P" ] && P=$(ps -A -o PID,NAME 2>/dev/null | awk '/brawlstars/ {print $1; exit}')
  echo "$P"
}
n=0
while [ $n -lt 1500 ]; do
  P=$(getpid)
  if [ -n "$P" ]; then
    B=$(grep "libsupercell_brawlstars.so" /proc/$P/maps 2>/dev/null | head -1 | cut -d'-' -f1)
    if [ -n "$B" ]; then
      echo "n=$n pid=$P base=0x$B"
      grep "libsupercell_brawlstars" /proc/$P/maps 2>/dev/null | sed 's/ *$//'
      for r in 461000 466000; do
        SK=$(awk -v b=$B -v o=$r 'BEGIN{printf "%d", (b+o)/4096}' 2>/dev/null)
        [ -z "$SK" ] && continue
        dd if=/proc/$P/mem of=/data/local/tmp/code_$r.bin bs=4096 skip=$SK count=3 conv=notrunc 2>/dev/null
        ls -l /data/local/tmp/code_$r.bin 2>/dev/null
      done
      echo "done pid=$P"
      exit 0
    fi
  fi
  sleep 0.05
  n=$((n+1))
done
echo "no lib found"

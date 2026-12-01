#!/system/bin/sh
# dump maps around the app lib at two instants
getpid() {
  P=$(pidof com.supercell.brawlstars 2>/dev/null)
  [ -z "$P" ] && P=$(ps -A -o PID,NAME 2>/dev/null | awk '/brawlstars/ {print $1; exit}')
  echo "$P"
}
n=0
while [ $n -lt 80 ]; do
  P=$(getpid)
  if [ -n "$P" ]; then
    echo "n=$n pid=$P"
    if [ "$n" = "3" ] || [ "$n" = "8" ]; then
      L=$(grep -n "libsupercell_brawlstars.so" /proc/$P/maps 2>/dev/null | head -1 | cut -d: -f1)
      echo "-- maps line $L total $(wc -l < /proc/$P/maps 2>/dev/null)"
      if [ -n "$L" ]; then
        awk -v s=$((L-1)) -v e=$((L+45)) 'NR>=s && NR<=e {print NR": "$0}' /proc/$P/maps 2>/dev/null | sed 's/ *$//'
      fi
    fi
  else
    echo "n=$n alive="
  fi
  sleep 0.3
  n=$((n+1))
done

#!/system/bin/sh
# dump maps around the app lib at two instants
n=0
while [ $n -lt 90 ]; do
  P=$(pidof com.supercell.brawlstars)
  if [ -n "$P" ]; then
    echo "n=$n pid=$P"
    if [ "$n" = "3" ] || [ "$n" = "8" ]; then
      L=$(grep -n "libsupercell_brawlstars.so" /proc/$P/maps 2>/dev/null | head -1 | cut -d: -f1)
      echo "-- maps line $L"
      if [ -n "$L" ]; then
        awk -v s=$((L-1)) -v e=$((L+40)) 'NR>=s && NR<=e {print NR": "$0}' /proc/$P/maps | sed 's/ *$//'
      fi
      echo "-- total maps: $(wc -l < /proc/$P/maps)"
    fi
  else
    echo "n=$n alive="
  fi
  sleep 0.3
  n=$((n+1))
done

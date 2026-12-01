#!/system/bin/sh
# sample app task states repeatedly, tolerate pid churn
n=0
while [ $n -lt 130 ]; do
  P=$(pidof com.supercell.brawlstars)
  if [ -n "$P" ]; then
    echo "n=$n $(date +%H:%M:%S.%N) pid=$P"
    if [ "$n" -ge 3 ]; then
      for t in /proc/$P/task/*; do
        tid=${t##*/}
        st=$(awk '{print $3}' $t/stat 2>/dev/null)
        echo "   T $tid st=$st wchan=$(cat $t/wchan 2>/dev/null) sys=$(cat $t/syscall 2>/dev/null | cut -c1-70) comm=$(cat $t/comm 2>/dev/null)"
      done
    fi
  else
    echo "n=$n $(date +%H:%M:%S.%N) alive="
  fi
  sleep 0.3
  n=$((n+1))
done

#!/system/bin/sh
# sample threads without strace (strace attach triggers the anti-debug kill)
P=
i=0
while [ $i -lt 400 ]; do
  P=$(pidof com.supercell.brawlstars)
  [ -n "$P" ] && break
  sleep 0.05
  i=$((i+1))
done
echo "pid=$P"
[ -z "$P" ] && exit 0
n=0
while [ $n -lt 24 ]; do
  echo "--- n=$n $(date +%H:%M:%S.%N) alive=$(pidof com.supercell.brawlstars)"
  for t in /proc/$P/task/*; do
    [ -d "$t" ] || continue
    n2=${t##*/}
    comm=$(cat $t/comm 2>/dev/null)
    st=$(awk '{print $3}' $t/stat 2>/dev/null)
    wc=$(cat $t/wchan 2>/dev/null)
    stt=$(awk '{print $22}' $t/stat 2>/dev/null)
    echo "  tid=$n2 comm=$comm st=$st start=$stt wchan=$wc"
  done
  sleep 0.15
  n=$((n+1))
done
echo "=== end alive=$(pidof com.supercell.brawlstars)"

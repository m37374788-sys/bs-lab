#!/system/bin/sh
# watch app threads: wchan/syscall of every task at several instants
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
sleep 1
P=$(pidof com.supercell.brawlstars)
echo "pid2=$P"
[ -z "$P" ] && exit 0
n=0
while [ $n -lt 120 ]; do
  al=$(pidof com.supercell.brawlstars)
  echo "n=$n $(date +%H:%M:%S.%N) alive=$al"
  if [ "$n" = "2" ] || [ "$n" = "10" ] || [ "$n" = "30" ]; then
    for t in /proc/$P/task/*; do
      tid=${t##*/}
      st=$(awk '{print $3}' $t/stat 2>/dev/null)
      echo "   T $tid st=$st wchan=$(cat $t/wchan 2>/dev/null) sys=$(cat $t/syscall 2>/dev/null | cut -c1-80) comm=$(cat $t/comm 2>/dev/null)"
    done
  fi
  [ -z "$al" ] && break
  sleep 0.3
  n=$((n+1))
done
echo "=== end alive=$(pidof com.supercell.brawlstars)"

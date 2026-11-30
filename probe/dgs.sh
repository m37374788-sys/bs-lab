#!/system/bin/sh
# wait for the app, then dump all threads ~8.5s and ~9.3s after launch
i=0
P=
while [ $i -lt 60 ]; do
  P=$(pidof com.supercell.brawlstars)
  [ -n "$P" ] && break
  sleep 0.25
  i=$((i+1))
done
echo "pid=$P after $i"
[ -z "$P" ] && exit 0
sleep 8.5
kill -3 $P 2>/dev/null
sleep 0.8
dump() {
  echo "--- dump $1 uptime=$(cat /proc/$P/stat 2>/dev/null | awk '{print $22}')"
  for t in /proc/$P/task/*; do
    echo "=== ${t##*/}"
    echo "comm: $(cat $t/comm 2>/dev/null)"
    echo "wchan: $(cat $t/wchan 2>/dev/null)"
    echo "syscall: $(cat $t/syscall 2>/dev/null)"
  done
}
dump A
sleep 0.8
dump B
sleep 1.5
dump C
echo "=== alive: $(pidof com.supercell.brawlstars)"

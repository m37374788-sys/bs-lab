#!/system/bin/sh
# dump all threads of the target app ~9s after launch: comm/wchan/syscall/state
P=$(pidof com.supercell.brawlstars)
echo "pid=$P"
sleep 6
kill -3 $P 2>/dev/null
sleep 3
for t in /proc/$P/task/*; do
  echo "=== $t"
  echo "comm: $(cat $t/comm 2>/dev/null)"
  echo "wchan: $(cat $t/wchan 2>/dev/null)"
  echo "syscall: $(cat $t/syscall 2>/dev/null)"
  awk '{print "state=" $3 " utime=" $14 " stime=" $15}' $t/stat 2>/dev/null
done
echo "=== alive: $(pidof com.supercell.brawlstars)"

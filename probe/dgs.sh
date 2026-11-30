#!/system/bin/sh
# wait for the app, then dump all threads ~6s and ~8s after launch (no signals)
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
dump() {
  echo "--- dump $1 at $(date +%H:%M:%S)"
  for t in /proc/$P/task/* ; do
    n=${t##*/}
    echo "=== tid=$n comm=$(cat $t/comm 2>/dev/null) wchan=$(cat $t/wchan 2>/dev/null) syscall=$(cat $t/syscall 2>/dev/null | cut -d' ' -f1) state=$(awk '{print $3}' $t/stat 2>/dev/null)"
  done
}
sleep 6
dump A
sleep 2
dump B
sleep 0.5
for t in /proc/$P/task/*; do echo "T $t $(cat $t/comm 2>/dev/null)"; done
echo "=== alive: $(pidof com.supercell.brawlstars)"

#!/system/bin/sh
# catch who aborts: strace attach on the app as early as possible + fine /proc sampling
i=0
P=
while [ $i -lt 400 ]; do
  P=$(pidof com.supercell.brawlstars)
  [ -n "$P" ] && break
  sleep 0.05
  i=$((i+1))
done
echo "pid=$P after $i ticks"
[ -z "$P" ] && exit 0
strace -f -tt -o /data/local/tmp/sa.txt -e trace=tgkill,kill,exit_group,exit -p $P >/data/local/tmp/sa.err 2>&1 &
SP=$!
dump() {
  echo "--- t=$1 $(date +%H:%M:%S.%N)"
  for t in /proc/$P/task/* ; do
    n=${t##*/}
    c=$(cat $t/comm 2>/dev/null)
    w=$(cat $t/wchan 2>/dev/null)
    s=$(awk '{print $3}' $t/stat 2>/dev/null)
    case "$s" in Z) ;; *) echo "  tid=$n st=$s wchan=$w comm=$c";; esac
  done
  echo "  alive=$(pidof com.supercell.brawlstars)"
}
n=0
while [ $n -lt 14 ]; do
  dump "0.4x$n"
  sleep 0.4
  n=$((n+1))
  [ -z "$(pidof com.supercell.brawlstars)" ] && break
done
sleep 1
kill $SP 2>/dev/null
echo "=== strace ==="
cat /data/local/tmp/sa.txt 2>/dev/null
echo "=== strace err ==="
cat /data/local/tmp/sa.err 2>/dev/null | head -5
echo "=== alive: $(pidof com.supercell.brawlstars)"

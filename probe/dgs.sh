#!/system/bin/sh
# watch for child processes of the app (fork-based watchdog?) and thread states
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
while [ $n -lt 120 ]; do
  kids=$(ps -A -o PID,PPID,STAT,NAME 2>/dev/null | awk -v p="$P" '$2==p {print $1":"$3":"$4}')
  al=$(pidof com.supercell.brawlstars)
  echo "n=$n $(date +%H:%M:%S.%N) alive=$al kids=[$kids]"
  if [ -n "$kids" ]; then
    for k in $kids; do
      kp=${k%%:*}
      echo "   kid $kp: $(cat /proc/$kp/cmdline 2>/dev/null | tr '\0' ' ') wchan=$(cat /proc/$kp/wchan 2>/dev/null)"
      cat /proc/$kp/maps 2>/dev/null | grep -c "supercell" | sed "s/^/   kid $kp supercell_maps=/"
    done
  fi
  [ -z "$al" ] && break
  sleep 0.3
  n=$((n+1))
done
echo "=== end alive=$(pidof com.supercell.brawlstars)"

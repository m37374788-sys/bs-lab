#!/system/bin/sh
# heavy-filtered, fast sampler: only packer-looking threads, prints syscall nr + wchan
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
while [ $n -lt 200 ]; do
  out=""
  for t in /proc/$P/task/*; do
    [ -d "$t" ] || continue
    c=$(cat $t/comm 2>/dev/null)
    case "$c" in
      cell.brawlstars|Thread-*|*abort*|*ignal*) ;;
      *) continue;;
    esac
    n2=${t##*/}
    sc=$(cat $t/syscall 2>/dev/null | cut -d' ' -f1)
    wc=$(cat $t/wchan 2>/dev/null)
    st=$(awk '{print $3}' $t/stat 2>/dev/null)
    out="$out $n2:$c:$st:$sc:$wc"
  done
  al=$(pidof com.supercell.brawlstars)
  echo "n=$n $(date +%H:%M:%S.%N) alive=$al |$out"
  [ -z "$al" ] && break
  sleep 0.1
  n=$((n+1))
done
echo "=== end alive=$(pidof com.supercell.brawlstars)"

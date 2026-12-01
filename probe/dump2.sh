#!/system/bin/sh
# find where the game lib lands: big exec mappings + app data files
n=0
while [ $n -lt 200 ]; do
  P=$(pidof com.supercell.brawlstars 2>/dev/null)
  [ -z "$P" ] && P=$(ps -A -o PID,NAME 2>/dev/null | awk '/brawlstars/ {print $1; exit}')
  [ -n "$P" ] && break
  sleep 0.2; n=$((n+1))
done
[ -z "$P" ] && { echo "no pid"; exit 0; }
echo "pid=$P"
sleep 45
echo "== big exec maps"
grep -E "r-xp" /proc/$P/maps | awk '{split($1,a,"-"); s=strtonum("0x" a[1]); e=strtonum("0x" a[2]); if (e-s>262144) print s, e, e-s, $6}' | head -40
i=0
grep -E "r-xp" /proc/$P/maps | while read -r line; do
  R=$(echo "$line" | cut -d' ' -f1); NM=$(echo "$line" | awk '{print $6}')
  S=$((0x${R%%-*})); E=$((0x${R##*-}))
  [ $((E-S)) -lt 262144 ] && continue
  i=$((i+1)); [ $i -gt 12 ] && break
  O=/data/local/tmp/blk_$i.bin
  dd if=/proc/$P/mem of=$O bs=4096 skip=$((S/4096)) count=$(( (E-S)/4096 )) 2>/dev/null
  echo "blk $i $S $E $(echo "$NM" | cut -c1-40) $(ls -l $O | awk '{print $5}')"
done
echo "== app files"
ls -lR /data/data/com.supercell.brawlstars/files /data/data/com.supercell.brawlstars/cache /data/data/com.supercell.brawlstars/code_cache 2>/dev/null | head -60
find /data/data/com.supercell.brawlstars /data/app -size +200k -type f 2>/dev/null | head -30
echo "== done"

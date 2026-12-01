#!/system/bin/sh
n=0
while [ $n -lt 200 ]; do
  P=$(pidof com.supercell.brawlstars 2>/dev/null)
  [ -z "$P" ] && P=$(ps -A -o PID,NAME 2>/dev/null | awk '/brawlstars/ {print $1; exit}')
  [ -n "$P" ] && break
  sleep 0.2; n=$((n+1))
done
[ -z "$P" ] && { echo "no pid"; exit 0; }
echo "pid=$P"
sleep 40
echo "== maps (full)"
cat /proc/$P/maps
echo "== app lib dir"
D=$(ls -d /data/app/*/com.supercell.brawlstars*/lib/arm64-v8a 2>/dev/null | head -1)
echo "dir=$D"
ls -l $D 2>/dev/null
for f in $(ls $D 2>/dev/null); do cp $D/$f /data/local/tmp/app_$f 2>/dev/null || dd if=$D/$f of=/data/local/tmp/app_$f 2>/dev/null; done
ls -l /data/local/tmp/app_* 2>/dev/null
echo "== update dir"
ls -lR /data/data/com.supercell.brawlstars/files 2>/dev/null | head -40
for f in $(find /data/data/com.supercell.brawlstars -name "libduckclient*" -o -name "*.so" 2>/dev/null | head -10); do cp $f /data/local/tmp/upd_$(basename $f) 2>/dev/null; done
ls -l /data/local/tmp/upd_* 2>/dev/null
echo "== done"

#!/system/bin/sh
# scrambles to catch a native backtrace of a short-lived crash
i=0
while [ $i -lt 120 ]; do
  i=$((i+1))
  p=$(pidof com.supercell.brawlstars)
  if [ -z "$p" ]; then
    sleep 0.2
    continue
  fi
  echo "=== $i pid $p"
  debuggerd -b $p
  sleep 0.25
done
echo done

#!/system/bin/sh
# Catch a native backtrace of a short-lived crash.
# `pidof` also lists tids, and debuggerd on a tid dumps only that thread, so the
# pid is resolved through ps instead.
PKG=com.supercell.brawlstars
n=0
while [ $n -lt 600 ]; do
  n=$((n+1))
  p=$(ps -A -o PID,NAME 2>/dev/null | awk -v k="$PKG" '$2 == k {print $1; exit}')
  if [ -z "$p" ] || [ ! -d /proc/$p ]; then
    sleep 0.1
    continue
  fi
  echo "=== $n pid $p"
  debuggerd -b $p
  if [ $n -lt 200 ]; then sleep 0.25; else sleep 2; fi
done
echo done

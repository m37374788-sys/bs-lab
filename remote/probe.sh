#!/system/bin/sh
# Catch a native backtrace of a short-lived crash: poll for the pid, then dump
# backtraces for as long as it lives.  `pidof` lists a pid per thread, so take
# the first one only.
PKG=com.supercell.brawlstars
n=0
prev=""
while [ $n -lt 400 ]; do
  n=$((n+1))
  p=$(pidof $PKG | cut -d' ' -f1)
  if [ -z "$p" ]; then
    sleep 0.1
    continue
  fi
  if [ ! -d /proc/$p ]; then
    sleep 0.1
    continue
  fi
  echo "=== $n pid $p"
  debuggerd -b $p
  if [ "$p" != "$prev" ]; then
    echo "=== new pid $p (was $prev)"
    prev=$p
  fi
  sleep 0.15
done
echo done

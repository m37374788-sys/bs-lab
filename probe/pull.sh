#!/bin/sh
A="timeout 400 adb -s 127.0.0.1:5555"
set +e
{ ls -l /tmp/frida.out; ls /tmp/*.png; } > ../out/early_ls.txt 2>&1
cp /tmp/frida.out ../out/frida_partial.out 2>/dev/null
$A shell 'su 0 cp /data/local/tmp/pfx/bs.log /data/local/tmp/b1' >/dev/null 2>&1
$A shell 'su 0 chmod 644 /data/local/tmp/b1' >/dev/null 2>&1
$A pull /data/local/tmp/b1 ../out/bs.log >/dev/null 2>&1 || true
$A shell 'su 0 cp /data/local/tmp/pfx/maps.txt /data/local/tmp/b3' >/dev/null 2>&1
$A shell 'su 0 chmod 644 /data/local/tmp/b3' >/dev/null 2>&1
$A pull /data/local/tmp/b3 ../out/maps.txt >/dev/null 2>&1 || true
$A shell 'su 0 cp /data/local/tmp/pfx/pf.bin /data/local/tmp/b2' >/dev/null 2>&1
$A shell 'su 0 chmod 644 /data/local/tmp/b2' >/dev/null 2>&1
$A pull /data/local/tmp/b2 ../out/pf2.bin >/dev/null 2>&1 || true
$A shell 'su 0 ls -l /data/local/tmp/pfx/' > ../out/pfls.txt 2>&1 || true
$A shell 'logcat -d' > ../out/logcat_early.txt || true
for k in 1 2 3 5; do sleep 1; $A shell "pidof com.supercell.brawlstars; ps -A 2>&1 | grep -i brawl" > ../out/ps$k.txt 2>&1 || true; done
$A shell 'command -v strace; command -v toybox; ls /system/bin | grep -i -E "strace|gdb|ll?db"' > ../out/tools.txt 2>&1 || true
for k in 20 40 60; do
  sleep 20
  $A exec-out screencap -p > /tmp/s$k.png || true
done
sleep 30
sleep ${{ inputs.extra }}
$A exec-out screencap -p > /tmp/sE.png || true
cp /tmp/sE.png ../out/ 2>/dev/null || true
$A shell 'ls -l /data/data/com.supercell.brawlstars/cache/.*bin /data/data/com.supercell.brawlstars/cache/*.bin 2>/dev/null' > ../out/alist.txt || true
for f in $($A shell 'ls /data/data/com.supercell.brawlstars/cache/[ab][0-9]*_*.bin /data/data/com.supercell.brawlstars/cache/tin.bin 2>/dev/null' | tr -d '\r'); do $A pull "$f" ../out/ >>../out/alist.txt 2>&1 || true; done
$A pull /data/local/tmp/tin.bin ../out/ >/dev/null 2>&1 || true
$A shell am force-stop com.supercell.brawlstars || true
$A shell 'ls -lt /data/anr' > ../out/anr_ls.txt 2>&1 || true
for f in $($A shell 'ls -t /data/anr/anr_* 2>/dev/null | head -3' | tr -d '\r'); do $A pull "$f" ../out/ >/dev/null 2>&1; done
cp /tmp/frida.out ../out/frida.out 2>/dev/null || true
for k in 20 40 60 E; do cp /tmp/s$k.png ../out/ 2>/dev/null || true; done
for k in 5 10 15 30; do cp /tmp/e$k.png ../out/early$k.png 2>/dev/null || true; done
$A logcat -d > ../out/logcat.txt || true
$A shell 'logcat -b crash -d' > ../out/crash.txt || true
$A shell 'ls -lt /data/tombstones 2>/dev/null | head -5' > ../out/tomb.txt || true
for f in $($A shell 'ls -t /data/tombstones/tombstone_* 2>/dev/null | grep -v "\.pb$" | head -2' | tr -d '\r'); do $A pull "$f" ../out/ >/dev/null 2>&1; done
$A shell 'dmesg | tail -30' > ../out/dmesg.txt || true
$A pull /data/data/com.supercell.brawlstars/cache/sc_dump.bin ../out/ >/dev/null 2>&1 || true
$A shell 'su 0 cp /data/local/tmp/pfx/pf.bin /data/local/tmp/pf.bin; su 0 chmod 644 /data/local/tmp/pf.bin' >/dev/null 2>&1 || true
$A pull /data/local/tmp/pf.bin ../out/ >/dev/null 2>&1 || true
$A pull /data/local/tmp/m_w.bin ../out/ >/dev/null 2>&1 || true
$A pull /data/local/tmp/full.bin ../out/ >/dev/null 2>&1 || true
$A pull /data/local/tmp/m_h.bin ../out/ >/dev/null 2>&1 || true
$A pull /data/data/com.supercell.brawlstars/cache/hook.log ../out/ >/dev/null 2>&1 || true
$A pull /sdcard/pc3.log ../out/ >/dev/null 2>&1 || true
cp /tmp/ths.txt ../out/ 2>/dev/null || true
$A shell 'cat /data/local/tmp/st.txt /data/local/tmp/st2.txt /data/local/tmp/st2.err' > ../out/st.txt 2>&1 || true
for f in $($A shell 'ls /data/local/tmp/an_*.bin 2>/dev/null' | tr -d '\r'); do $A pull "$f" ../out/ >/dev/null 2>&1; done
$A shell 'logcat -b events -d | grep -i "am_proc_died\|am_crash\|am_kill" | tail -10' > ../out/events.txt || true
$A exec-out screencap -p > ../out/final.png || true
head -40 ../out/frida.out

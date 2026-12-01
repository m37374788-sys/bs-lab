#!/system/bin/sh
# Poll the protection + content of the page holding the VM handler entry (base+0x466c04).
# Logs a line only when something changes (prot or first 16 bytes).
PIDF() { pidof com.supercell.brawlstars 2>/dev/null; }
n=0; last=""
while [ $n -lt 1200 ]; do
  P=$(PIDF)
  if [ -n "$P" ]; then
    B=$(grep "libsupercell_brawlstars.so" /proc/$P/maps 2>/dev/null | head -1 | cut -d'-' -f1)
    if [ -n "$B" ]; then
      A=$((0x$B + 0x466c04))
      PROT="?"
      while read -r line; do
        r=${line%% *}
        s=${r%-*}; e=${r#*-}
        if [ "$A" -ge $((0x$s)) ] && [ "$A" -lt $((0x$e)) ]; then
          PROT=$(echo "$line" | cut -d' ' -f2)
          break
        fi
      done < /proc/$P/maps 2>/dev/null
      BYTES=$(dd if=/proc/$P/mem bs=1 skip=$A count=16 2>/dev/null | od -An -tx1 | tr -d ' \n')
      CUR="$PROT|$BYTES"
      if [ "$CUR" != "$last" ]; then
        echo "t=$n pid=$P base=0x$B prot=$PROT b=$BYTES"
        last="$CUR"
      fi
    fi
  fi
  n=$((n+1))
  sleep 0.004
done
echo "end n=$n"

#!/system/bin/sh
# Poll the page holding the VM handler entry (base+0x466c04): protection + whole-page content.
# Logs a line only when the protection or the page bytes change.
# Entry word sits at in-page offset 0xc04.
PIDF() { pidof com.supercell.brawlstars 2>/dev/null; }
n=0; last=""
while [ $n -lt 1500 ]; do
  P=$(PIDF)
  if [ -n "$P" ]; then
    B=$(grep "libsupercell_brawlstars.so" /proc/$P/maps 2>/dev/null | head -1 | cut -d'-' -f1)
    if [ -n "$B" ]; then
      A=$((0x$B + 0x466c04))
      PG=$((A / 4096))
      PROT="?"
      while read -r line; do
        r=${line%% *}
        s=${r%-*}; e=${r#*-}
        if [ "$A" -ge $((0x$s)) ] && [ "$A" -lt $((0x$e)) ]; then
          PROT=$(echo "$line" | cut -d' ' -f2)
          break
        fi
      done < /proc/$P/maps 2>/dev/null
      if [ $n -lt 400 ]; then
        B64=$(toybox dd if=/proc/$P/mem bs=4096 skip=$PG count=1 2>/tmp/pmerr | toybox base64 | tr -d '\n')
      else
        B64=$(toybox dd if=/proc/$P/mem bs=4096 skip=$PG count=1 2>/dev/null | toybox base64 | tr -d '\n')
      fi
      CUR="$PROT|$B64"
      if [ "$CUR" != "$last" ]; then
        echo "t=$n pid=$P base=0x$B prot=$PROT n=${#B64} err=$(cat /tmp/pmerr 2>/dev/null | tr '\n' ';') b64=$B64"
        last="$CUR"
      fi
    fi
  fi
  n=$((n+1))
  sleep 0.004
done
echo "end n=$n"

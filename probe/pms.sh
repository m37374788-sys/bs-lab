#!/system/bin/sh
# Poll the page holding the VM handler entry (base+0x466c04): protection + whole-page bytes.
# Logs a line only when protection or content changes. All math in awk (mksh has 32-bit longs).
# Entry word sits at in-page offset 0xc04.
E=/data/local/tmp/pmerr

hex2dec() {
  echo "$1" | awk '{ h=$0; d=0; for(i=1;i<=length(h);i++){ c=index("0123456789abcdef", substr(h,i,1))-1; if(c<0) c=0; d=d*16+c } printf "%.0f", d }'
}

PIDF() { pidof com.supercell.brawlstars 2>/dev/null; }
n=0; last=""
while [ $n -lt 1500 ]; do
  P=$(PIDF)
  if [ -n "$P" ]; then
    B=$(grep "libsupercell_brawlstars.so" /proc/$P/maps 2>/dev/null | head -1 | cut -d'-' -f1)
    if [ -n "$B" ]; then
      pre=${B%???}
      PGHEX=${pre}466c
      AHEX=${pre}66c04
      PG=$(hex2dec "$PGHEX")
      A=$(hex2dec "$AHEX")
      PROT="?"
      while read -r line; do
        r=${line%% *}
        s=${r%-*}; e=${r#*-}
        SD=$(hex2dec "$s"); ED=$(hex2dec "$e")
        if [ "$A" -ge $((SD)) ] 2>/dev/null; then
          if [ "$A" -lt $((ED)) ] 2>/dev/null; then
            PROT=$(echo "$line" | cut -d' ' -f2); break
          fi
        fi
      done < /proc/$P/maps 2>/dev/null
      B64=$(toybox dd if=/proc/$P/mem bs=4096 skip=$PG count=1 2>$E | toybox base64 | tr -d '\n')
      CUR="$PROT|$B64"
      if [ "$CUR" != "$last" ]; then
        echo "t=$n pid=$P base=0x$B pg=$PG prot=$PROT n=${#B64} err=$(cat $E 2>/dev/null | tr '\n' ';') b64=$B64"
        last="$CUR"
      fi
    fi
  fi
  n=$((n+1))
  sleep 0.004
done
echo "end n=$n"

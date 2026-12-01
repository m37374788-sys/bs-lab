#!/system/bin/sh
# Poll the page holding the VM handler entry (base+0x466c04): protection + whole-page bytes.
# Logs a line only when protection or content changes.
# All arithmetic in awk (mksh longs are 32-bit and the addresses exceed 2^31).
# Entry word sits at in-page offset 0xc04 (3076).
E=/data/local/tmp/pmerr
PIDF() { pidof com.supercell.brawlstars 2>/dev/null; }
n=0; last=""; seen=""; gone=0
while [ $n -lt 1500 ]; do
  P=$(PIDF)
  if [ -n "$P" ]; then
    [ -z "$seen" ] && { seen=$P; echo "UP t=$n pid=$P"; }
    B=$(grep "libsupercell_brawlstars.so" /proc/$P/maps 2>/dev/null | head -1 | cut -d'-' -f1)
    if [ -n "$B" ]; then
      A=$(echo "$B" | awk 'function hx(h, d,i,c){ d=0; for(i=1;i<=length(h);i++){ c=index("0123456789abcdef", substr(h,i,1))-1; if(c<0)c=0; d=d*16+c } return d } { printf "%.0f", hx($0)+4615172 }')
      PG=$(echo "$A" | awk '{ printf "%.0f", int($1/4096) }')
      PROT=$(awk -v a="$A" 'function hx(h, d,i,c){ d=0; for(i=1;i<=length(h);i++){ c=index("0123456789abcdef", substr(h,i,1))-1; if(c<0)c=0; d=d*16+c } return d } { split($1,r,"-"); if (a+0>=hx(r[1]) && a+0<hx(r[2])) { print $2; exit } }' /proc/$P/maps 2>/dev/null)
      [ -z "$PROT" ] && PROT="?"
      B64=$(toybox dd if=/proc/$P/mem bs=4096 skip=$PG count=1 2>$E | toybox base64 | tr -d '\n')
      CUR="$PROT|$B64"
      if [ "$CUR" != "$last" ]; then
        echo "t=$n pid=$P base=0x$B pg=$PG prot=$PROT n=${#B64} err=$(cat $E 2>/dev/null | tr '\n' ';') b64=$B64"
        last="$CUR"
      fi
    fi
  elif [ -n "$seen" ] && [ $gone -eq 0 ]; then
    echo "GONE t=$n"; gone=1
    last=""
  fi
  n=$((n+1))
  sleep 0.004
done
echo "end n=$n"

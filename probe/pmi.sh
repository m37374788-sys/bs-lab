#!/system/bin/sh
# On lib load: report base, the lib's maps, and prot/mapped state for base+0x46bb1c.
n=0; seen=""; gone=0
while [ $n -lt 800 ]; do
  P=$(pidof com.supercell.brawlstars 2>/dev/null)
  if [ -n "$P" ]; then
    [ -z "$seen" ] && { seen=$P; echo "UP t=$n pid=$P"; }
    B=$(grep "libsupercell_brawlstars.so" /proc/$P/maps 2>/dev/null | head -1 | cut -d'-' -f1)
    if [ -n "$B" ]; then
      [ -f /data/local/tmp/pi.done ] || { touch /data/local/tmp/pi.done; echo "base=0x$B"; grep -n "libsupercell_brawlstars" /proc/$P/maps 2>/dev/null; }
      A=$(echo "$B" | awk 'function hx(h, d,i,c){ d=0; for(i=1;i<=length(h);i++){ c=index("0123456789abcdef", substr(h,i,1))-1; if(c<0)c=0; d=d*16+c } return d } { printf "%.0f", hx($0)+4614940 }')
      PROT=$(awk -v a="$A" 'function hx(h, d,i,c){ d=0; for(i=1;i<=length(h);i++){ c=index("0123456789abcdef", substr(h,i,1))-1; if(c<0)c=0; d=d*16+c } return d } { split($1,r,"-"); if (a+0>=hx(r[1]) && a+0<hx(r[2])) { print $2; exit } }' /proc/$P/maps 2>/dev/null)
      echo "t=$n prot=${PROT:-NOMAP}"
    fi
  elif [ -n "$seen" ] && [ $gone -eq 0 ]; then
    echo "GONE t=$n"; gone=1; break
  fi
  n=$((n+1))
  sleep 0.006
done
echo end n=$n

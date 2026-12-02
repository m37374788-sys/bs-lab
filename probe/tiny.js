(function(){
  function W(t){ try{ var f=new File('/data/data/com.supercell.brawlstars/cache/hook.log','a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
  W('TINY load');
  setTimeout(function(){ W('TINY alive1s'); }, 1000);
  setTimeout(function(){ W('TINY alive3s'); }, 3000);
  setTimeout(function(){ W('TINY alive6s'); }, 6000);
})();

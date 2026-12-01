          setInterval(function(){ if(Process.findModuleByName && Process.findModuleByName('libg.so')) console.log('alive'); }, 5000);
          var ranges = [];
          function refresh(){ ranges=[]; Process.enumerateModules().forEach(function(m){
            if(/libg\.so|libsupercell_brawlstars\.so/.test(m.name)) ranges.push([m.base, m.base.add(m.size), m.name]); }); }
          setInterval(refresh, 1000); refresh();
          function inside(p){ for(var i=0;i<ranges.length;i++){ if(p.compare(ranges[i][0])>=0 && p.compare(ranges[i][1])<0) return ranges[i][2]; } return null; }
          function bt(ctx){ try { return Thread.backtrace(ctx, Backtracer.ACCURATE).slice(0,6).map(function(x){
            var mm = Process.findModuleByAddress(x); return mm ? mm.name+'!'+x.sub(mm.base) : x; }).join(' < '); } catch(e){ return '?'; } }
          function E(n){ try{ var p = Module.findGlobalExportByName(n); if(p) return p; }catch(e){}
            try{ return Module.load('liblog.so').findExportByName(n); }catch(e){}
            try{ return Module.load('libc.so').findExportByName(n); }catch(e){}
            try{ return Module.load('libart.so').findExportByName(n); }catch(e){}
            return null; }
          function sx(p){ try { return p.readCString(); } catch(e){ return p.toString(); } }
          var cnt = 0;
          if(MODE == 'mem'){
            Interceptor.attach(E('memcmp'), { onEnter: function(a){
              if(a[2].toInt32() !== 32) return;
              var m = inside(this.returnAddress); if(!m) return;
              if(cnt++ > 40) return;
              console.log('MEM32 in='+m+' bt='+bt(this.context));
              try{ console.log('  A '+Array.from(new Uint8Array(a[0].readByteArray(32))).map(function(x){return ('0'+x.toString(16)).slice(-2);}).join('')+'  B '+Array.from(new Uint8Array(a[1].readByteArray(32))).map(function(x){return ('0'+x.toString(16)).slice(-2);}).join('')); }catch(e){}
            }});
          }
          if(MODE == 'mem2'){
            function hx(p,n){ var b=new Uint8Array(p.readByteArray(n)); var o=[]; for(var i=0;i<b.length;i++) o.push(('0'+b[i].toString(16)).slice(-2)); return o.join(''); }
            var ec=E('memcmp'); console.log('memcmp='+ec);
            if(ec) Interceptor.attach(ec,{onEnter:function(a){
              var n=a[2].toInt32(); if(n<8||n>4096) return;
              var m=inside(this.returnAddress); if(!m) return;
              if(cnt++>300) return;
              var A='',B=''; try{ A=hx(a[0],Math.min(n,96)); }catch(x){} try{ B=hx(a[1],Math.min(n,96)); }catch(x){}
              console.log('MEMCMP n='+n+' '+m);
              console.log('  A '+A);
              console.log('  B '+B);
            }});
            setInterval(function(){console.log('hb');},500);
          }
          if(MODE == 'java'){
            var done = {};
            var jt = setInterval(function(){
              try {
                Java.perform(function(){
                  ['tlb.z','tlb.A','tlb.ar','tlb.i'].forEach(function(cn){
                    if(done[cn]) return;
                    var C; try { C = Java.use(cn); } catch(e){ if(!done['x'+cn]){ console.log('nojava '+cn+' '+e); done['x'+cn]=1; } return; }
                    done[cn] = 1;
                    C.class.getDeclaredMethods().forEach(function(mm){
                      var nm = mm.getName();
                      try {
                        C[nm].overloads.forEach(function(ov){
                          ov.implementation = function(){
                            var ret = ov.apply(this, arguments);
                            console.log('J '+cn+'.'+nm+' args='+Array.prototype.join.call(arguments,',')+' ret='+ret+' @@ '+bt(this.context));
                            return ret;
                          };
                        });
                      } catch(e){}
                    });
                  });
                  if(done['tlb.z'] && done['tlb.ar']) clearInterval(jt);
                });
              } catch(e){}
            }, 20);
          }
          if(MODE == 'exit'){
            ['exit','_exit','abort','__cxa_throw','android_set_abort_message'].forEach(function(n){
              var e = E(n); if(!e){ console.log('nohook '+n); return; }
              Interceptor.attach(e, { onEnter: function(a){
                console.log('EXIT '+n+' arg='+a[0]+' caller='+this.returnAddress.sub(Process.findModuleByAddress(this.returnAddress)?Process.findModuleByAddress(this.returnAddress).base:ptr(0))+' bt='+bt(this.context));
              }});
            });
          }
          if(MODE == 'open'){
            var oc = 0;
            ['open','openat','fopen','stat','access'].forEach(function(n){
              var e = E(n); if(!e) return;
              Interceptor.attach(e, { onEnter: function(a){
                var i = (n=='openat'||n=='fopen') ? 1 : 0;
                var s1 = sx(a[i]); if(!/\.apk|\.dat|\.ecc|libg|\.so$/.test(s1)) return;
                if(oc++ > 120) return;
                console.log('OPEN '+n+' '+s1+' @@ '+bt(this.context));
              }});
            });
          }
          console.log('dbg arch='+Process.arch+' pid='+Process.pid+' java='+(typeof Java));
          (function(){
            var e = E('open'); console.log('open hook '+e);
            var c = 0;
            if(e) Interceptor.attach(e, { onEnter: function(a){ c++; var p=sx(a[0]); if(c<30 && !/libsupercell/.test(p)) return; console.log('OPEN '+p+' @@ '+bt(this.context)); }});
            var w = E('write'); console.log('write hook '+w);
            var c2 = 0;
            if(w) Interceptor.attach(w, { onEnter: function(a){ if(c2++ > 40) return; console.log('WR '+a[0]+' n='+a[2]); }});
            var x = E('exit'); console.log('exit hook '+x);
            if(x) Interceptor.attach(x, { onEnter: function(a){ console.log('EXIT '+a[0]+' @@ '+bt(this.context)); }});
            var y = E('_exit'); if(y) Interceptor.attach(y, { onEnter: function(a){ console.log('_EXIT '+a[0]+' @@ '+bt(this.context)); }});
            var z = E('abort'); if(z) Interceptor.attach(z, { onEnter: function(){ console.log('ABORT @@ '+bt(this.context)); }});
            ['dlopen','android_dlopen_ext','__system_property_get','kill','pthread_exit'].forEach(function(n){
              var e = E(n); if(!e){ console.log('nohook '+n); return; }
              Interceptor.attach(e, { onEnter: function(a){ console.log('CALL '+n+' '+sx(a[0])+' @@ '+bt(this.context)); }});
            });
            setInterval(function(){ console.log('hb open='+c+' write='+c2); }, 1000);
            setTimeout(function(){ console.log('=== stage2 bt ==='); }, 1);
            setInterval(function(){ console.log('hb open='+c+' write='+c2); }, 1000);
          })();
          if(MODE == 'wr'){
            console.log('wr mode arch='+Process.arch);
            var pp = E('pipe2') || E('pipe');
            if(pp) Interceptor.attach(pp, { onEnter: function(a){ this.p=a[0]; }, onExit: function(){
              try{ console.log('PIPE fds '+this.p.readInt()+' '+this.p.add(4).readInt()); }catch(e){} }});
            var w = E('write');
            if(w) Interceptor.attach(w, { onEnter: function(a){
              var fd=a[0].toInt32(); var n=a[2].toInt32();
              if(fd<3 || n>64) return;
              var r=this.returnAddress; var m=Process.findModuleByAddress(r); if(!m||!/supercell|libg/.test(m.name)) return;
              try{ var b=new Uint8Array(a[1].readByteArray(n)); console.log('WR fd='+fd+' n='+n+' '+Array.from(b).map(function(x){return ('0'+x.toString(16)).slice(-2);}).join('')+' |'+(new TextDecoder()).decode(b)+'| @@ '+bt(this.context)); }catch(e){}
            }});
            var cl = E('close'); if(cl) Interceptor.attach(cl,{ onEnter:function(a){ if(a[0].toInt32()>2) console.log('CLOSE '+a[0].toInt32()+' @@ '+bt(this.context)); }});
            setInterval(function(){ console.log('hb'); }, 1000);
          }
          if(MODE == 'scan'){
            var pats = ['ro.build.version.sdk','Signer #1 Verification','Stamp Signer Verification','APK too small for EOCD','Report'];
            setTimeout(function(){
              var r = Process.enumerateRanges('r--');
              r = r.concat(Process.enumerateRanges('rw-')).concat(Process.enumerateRanges('r-x'));
              r.forEach(function(rg){
                pats.forEach(function(pt){
                  try{
                    var hits = Memory.scanSync(rg.base, rg.size, pt.split('').map(function(c){return ('0'+c.charCodeAt(0).toString(16)).slice(-2);}).join(''));
                    hits.forEach(function(h){
                      var mod = Process.findModuleByAddress(h.address);
                      console.log('HIT "'+pt+'" @ '+h.address+' in '+(mod?mod.name+'!0x'+h.address.sub(mod.base).toString(16):'anon'));
                    });
                  }catch(e){}
                });
              });
            }, 2500);
            setInterval(function(){ console.log('hb'); }, 1000);
          }
          if(MODE == 'auto'){
            var done=false;
            var pg = E('__system_property_get');
            if(pg) Interceptor.attach(pg, { onEnter: function(a){
              if(done) return;
              var m=Process.findModuleByAddress(this.returnAddress);
              if(!m || !/supercell/.test(m.name)) return;
              done=true;
              var pats=['Signer','Stamp','EOCD','ro.build.version.sdk','cert'];
              var rgs=Process.enumerateRanges('r-x');
              console.log('SCAN ranges='+rgs.length);
              var idx=0;
              rgs.forEach(function(rg){
                var hexs=pats.map(function(pt){return pt.split('').map(function(c){return ('0'+c.charCodeAt(0).toString(16)).slice(-2);}).join('');});
                var hits=Memory.scanSync(rg.base, rg.size, hexs.join(' '));
                if(!hits.length) return;
                var mod=Process.findModuleByAddress(rg.base);
                if(mod && /supercell|libg/.test(mod.name)){ console.log('HIT in '+mod.name+' n='+hits.length+' first='+hits[0].address.sub(mod.base)); }
                else {
                  idx++;
                  var st=rg.base.sub(0x100000), sz=rg.size+0x200000;
                  try{ File.writeAllBytes('/data/local/tmp/an_'+idx+'.bin', st.readByteArray(sz)); console.log('DUMP anon_'+idx+' base='+rg.base+' size='+rg.size+' hits='+hits.length); }catch(e){ console.log('dumpfail '+e); }
                }
              });
              console.log('SCAN end');
            }});
            setInterval(function(){ console.log('hb'); }, 500);
          }
          if(MODE == 'sk'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function off(a){ try{ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }catch(e){ return String(a); } }
            var t0=Date.now(), done=false, sk=0;
            setInterval(function(){ if(done) return; var m=null; try{ m=Process.findModuleByName('libsupercell_brawlstars.so'); }catch(e){} if(!m) return; done=true;
              try{ var f=Module.load('libc.so').findExportByName('syscall');
                Interceptor.replace(f, new NativeCallback(function(a,b,c,d,e,f2,g){
                  var nr=a.toInt32();
                  if(nr===248||nr===1||nr===37||nr===38){
                    sk++;
                    L('SK syscall nr='+nr+' a1='+b+' a2='+c+' bt='+Thread.backtrace(null,Backtracer.FUZZY).slice(1,14).map(off).join(' < '));
                    return 0;
                  }
                  return f(a,b,c,d,e,f2,g);
                },'int',['int','int','int','int','int','int','int']));
                L('h syscall(replace)');
              }catch(e){ L('f '+e); }
            },50);
            setInterval(function(){ L('hb +'+(Date.now()-t0)+' sk='+sk); },3000);
          }
          if(MODE == 'xg'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            L('xg enter');
            var hooked=false, nck=0, nreg=0;
            function tryHook(){
              if(hooked) return;
              var m=null; try{ m=Process.findModuleByName('libsupercell_brawlstars.so'); }catch(e){}
              if(!m) return; hooked=true; L('MOD '+m.base+' size='+m.size);
              var B=m.base;
              function H(offv,name,fn){ try{ Interceptor.attach(B.add(offv+1), fn); L('h '+name); }catch(e){ L('f '+name+' '+e); } }
              H(0x462758,'ck',{ onEnter:function(){ var c=this.context; nck++; if(c.r1.toUInt32()==0xe1 && nreg++<200) L('REG '+c.r7.sub(B).toUInt32().toString(16)); } });
              H(0x4616f4,'nam',{ onEnter:function(){ this.b=this.context.r1.toInt32(); }, onLeave:function(){ L('NAM idx='+this.b+' ret=0x'+this.context.r0.toString(16)); } });
              H(0x466ca4,'find',{ onEnter:function(){ L('FIND name=0x'+this.context.r0.toString(16)); } });
              H(0x15edbe,'code1',{ onEnter:function(){ L('CODE1'); } });
              H(0x15ee22,'code2',{ onEnter:function(){ L('CODE2'); } });
              H(0x15edca,'code3',{ onEnter:function(){ L('CODE3'); } });
              H(0x1f85a8,'ok',{ onEnter:function(){ L('VOK'); } });
              H(0x1f85ae,'fail',{ onEnter:function(){ L('VFAIL'); } });
              H(0x1916cc,'rep',{ onEnter:function(){ L('REP id='+this.context.r0); } });
              H(0x499860,'abort',{ onEnter:function(){ L('ABORT'); } });
            }
            ['dlopen','android_dlopen_ext'].forEach(function(fn){
              try{ var f=Module.getExportByName(null,fn); Interceptor.attach(f,{ onLeave:function(){ tryHook(); } }); }catch(e){}
            });
            setInterval(function(){ tryHook(); }, 100);
          }
          if(MODE == 'xf'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            L('xf enter');
            var hooked=false, nc=0, nw=0;
            function tryHook(){
              if(hooked) return;
              var m=null; try{ m=Process.findModuleByName('libsupercell_brawlstars.so'); }catch(e){}
              if(!m) return; hooked=true; L('MOD');
              var B=m.base;
              function H(offv,name,fn){ try{ Interceptor.attach(B.add(offv+1), fn); L('h '+name); }catch(e){ L('f '+name+' '+e); } }
              H(0x15edbe,'code1',{ onEnter:function(){ L('CODE1 mismatch w1'); } });
              H(0x15ee22,'code2',{ onEnter:function(){ L('CODE2 mismatch digest'); } });
              H(0x15edca,'code3',{ onEnter:function(){ L('CODE3 no descriptor'); } });
              H(0x15ee2a,'store',{ onEnter:function(){ L('STORE code='+this.context.r0+' flag='+this.context.fp.add(4).readU8()); } });
              H(0x15ee6a,'stage2',{ onEnter:function(){ L('STAGE2 w1 ok'); } });
              H(0x15ee3e,'cont',{ onEnter:function(){ L('CONT'); } });
              H(0x325bbc,'hash',{ onEnter:function(){ if(nw++<6) L('HASH enter'); }, onLeave:function(){ L('HASH ret='+this.returnValue); } });
              H(0x325b60,'next',{ onEnter:function(){ if(nc++<6) L('NEXT enter'); }, onLeave:function(){ L('NEXT ret='+this.returnValue); } });
              H(0x1f85a8,'ok',{ onEnter:function(){ L('VERIFY OK path'); } });
              H(0x1f85ae,'fail',{ onEnter:function(){ L('VERIFY FAIL path'); } });
              H(0x160246,'stub',{ onEnter:function(){ L('STUB16 code='+this.context.r0); } });
            }
            ['dlopen','android_dlopen_ext'].forEach(function(fn){
              try{ var f=Module.getExportByName(null,fn); Interceptor.attach(f,{ onLeave:function(){ tryHook(); } }); }catch(e){}
            });
            setInterval(function(){ tryHook(); }, 100);
          }
          if(MODE == 'xe'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function off(a){ try{ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }catch(e){ return String(a); } }
            L('xe enter');
            var hooked=false, on=false, fin=false, acc=[], tid=0, ticks=0, phase=0, ct=0;
            function tryHook(){
              if(hooked) return;
              var m=null; try{ m=Process.findModuleByName('libsupercell_brawlstars.so'); }catch(e){}
              if(!m) return; hooked=true; L('MOD');
              var B=m.base;
              function H(offv,name,fn){ try{ Interceptor.attach(B.add(offv+1), fn); L('h '+name); }catch(e){ L('f '+name+' '+e); } }
              H(0x4616f4,'argfn',{
                onEnter:function(){
                  if(on) return; on=true; fin=false; acc=[]; tid=this.threadId;
                  L('STALK start tid='+tid);
                  try{ Stalker.follow(tid, { events:{ call:true }, onCallSummary:function(sm){ for(var k in sm) acc.push(k+':'+sm[k]); } }); }catch(e){ L('stalkerr '+e); }
                },
                onLeave:function(){ fin=true; L('STALK leave ret='+this.context.r0); }
              });
            }
            var iv = setInterval(function(){
              ticks++;
              if(ticks%20==0) L('TICK '+ticks);
              if(fin && phase==0){ phase=1; ct=0; try{ Stalker.unfollow(tid); }catch(e){} L('UNFOLLOW n='+acc.length); return; }
              if(phase==1){ ct++; if(ct>3){ phase=2;
                var out=[]; for(var i=0;i<acc.length && i<150;i++){ var pp=acc[i].split(':'); out.push(off(ptr(parseInt(pp[0])))+'x'+pp[1]); }
                L('CALLS '+out.join(' '));
              } }
            }, 50);
            ['dlopen','android_dlopen_ext'].forEach(function(fn){
              try{ var f=Module.getExportByName(null,fn); Interceptor.attach(f,{ onLeave:function(){ tryHook(); } }); }catch(e){}
            });
            setInterval(function(){ tryHook(); }, 100);
          }
          if(MODE == 'xd'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function off(a){ try{ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }catch(e){ return String(a); } }
            L('xd enter');
            var hooked=false, on=false, acc=[], cnt={};
            function tryHook(){
              if(hooked) return;
              var m=null; try{ m=Process.findModuleByName('libsupercell_brawlstars.so'); }catch(e){}
              if(!m) return; hooked=true; L('MOD');
              var B=m.base;
              function H(offv,name,fn){ try{ Interceptor.attach(B.add(offv+1), fn); L('h '+name); }catch(e){ L('f '+name+' '+e); } }
              H(0x4616f4,'argfn',{
                onEnter:function(){
                  if(on) return; on=true; this.tid=this.threadId; acc=[];
                  L('STALK start tid='+this.threadId);
                  try{ Stalker.follow(this.threadId, { events:{ call:true }, onCallSummary:function(sm){ for(var k in sm) acc.push(k+':'+sm[k]); } }); }catch(e){ L('stalkerr '+e); }
                },
                onLeave:function(){
                  var r=this.context.r0, tid=this.tid;
                  try{ Stalker.unfollow(tid); }catch(e){}
                  L('STALK end ret='+r+' n='+acc.length);
                  setTimeout(function(){
                    var out=[]; for(var i=0;i<acc.length && i<200;i++){ var p=acc[i].split(':'); out.push(off(ptr(parseInt(p[0])))+'x'+p[1]); }
                    L('CALLS '+out.join(' '));
                  }, 2500);
                  on=false;
                }
              });
            }
            ['dlopen','android_dlopen_ext'].forEach(function(fn){
              try{ var f=Module.getExportByName(null,fn); Interceptor.attach(f,{ onLeave:function(){ tryHook(); } }); }catch(e){}
            });
            setInterval(function(){ tryHook(); }, 100);
          }
          if(MODE == 'xc'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function off(a){ try{ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }catch(e){ return String(a); } }
            L('xc enter');
            var hooked=false, on=false, fin=false, n=0, acc=[];
            function tryHook(){
              if(hooked) return;
              var m=null; try{ m=Process.findModuleByName('libsupercell_brawlstars.so'); }catch(e){}
              if(!m) return; hooked=true; L('MOD');
              var B=m.base;
              function H(offv,name,fn){ try{ Interceptor.attach(B.add(offv+1), fn); L('h '+name); }catch(e){ L('f '+name+' '+e); } }
              H(0x4616f4,'argfn',{
                onEnter:function(){
                  if(on) return; on=true; n=0; acc=[]; fin=false; this.tid=this.threadId;
                  L('STALK start tid='+this.threadId);
                  try{ Stalker.follow(this.threadId, { events:{ call:true }, onCallSummary:function(sm){ for(var k in sm) acc.push(off(ptr(parseInt(k)))+'x'+sm[k]); } }); }catch(e){ L('stalkerr '+e); }
                },
                onLeave:function(){ fin=true; this.ret=this.context.r0; }
              });
              setInterval(function(){
                if(!fin) return; fin=false; on=false;
                try{ Stalker.unfollow(this.tid); }catch(e){}
                setInterval(function(){
                  L('STALK end n='+n);
                  L('CALLS '+acc.slice(0,120).join(' '));
                }, 300);
              }, 60);
            }
            ['dlopen','android_dlopen_ext'].forEach(function(fn){
              try{ var f=Module.getExportByName(null,fn); Interceptor.attach(f,{ onLeave:function(){ tryHook(); } }); }catch(e){}
            });
            setInterval(function(){ tryHook(); }, 100);
          }
          if(MODE == 'xa'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function hx(a,n){ try{ var b=a.readByteArray(n), u=new Uint8Array(b), o=''; for(var i=0;i<u.length;i++){ if(u[i]) o+=String.fromCharCode(u[i]); else o+='.'; } return o; }catch(e){ return 'ERR'; } }
            L('xa enter');
            var hooked=false, n=0;
            function tryHook(){
              if(hooked) return;
              var m=null; try{ m=Process.findModuleByName('libsupercell_brawlstars.so'); }catch(e){}
              if(!m) return; hooked=true; L('MOD');
              var B=m.base, base=0;
              function H(offv,name,fn){ try{ Interceptor.attach(B.add(offv+1), fn); L('h '+name); }catch(e){ L('f '+name+' '+e); } }
              H(0x466ca4,'name',{ onEnter:function(){ var c=this.context; if(n++<10) L('FIND name='+c.r0+' env='+c.r2+' sp='+c.sp+' a='+hx(c.r0,40)); } });
              H(0x466cb0,'vcall',{ onEnter:function(){ var c=this.context; if(n<10) L('VCALL r0='+c.r0+' r1='+c.r1+' r2='+c.r2+' r1blob='+hx(c.r1,32)); } });
              H(0x4616f4,'argfn',{ onLeave:function(){ if(n<10) L('ARGFN out='+this.context.r0); } });
            }
            ['dlopen','android_dlopen_ext'].forEach(function(fn){
              try{ var f=Module.getExportByName(null,fn); Interceptor.attach(f,{ onLeave:function(){ tryHook(); } }); }catch(e){}
            });
            setInterval(function(){ tryHook(); }, 100);
          }
          if(MODE == 'x9'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function cstr(a){ try{ var b=a.readByteArray(64), u=new Uint8Array(b), o=''; for(var i=0;i<u.length&&u[i];i++) o+=String.fromCharCode(u[i]); return '"'+o+'"'; }catch(e){ return '?'; } }
            L('x9 enter');
            var hooked=false, n=0, d=0;
            function tryHook(){
              if(hooked) return;
              var m=null; try{ m=Process.findModuleByName('libsupercell_brawlstars.so'); }catch(e){}
              if(!m) return; hooked=true; L('MOD');
              var B=m.base;
              function H(offv,name,fn){ try{ Interceptor.attach(B.add(offv+1), fn); L('h '+name); }catch(e){ L('f '+name+' '+e); } }
              H(0x466ca4,'name',{ onEnter:function(){ var t=this.threadId; if(n++<12) L('FIND tid='+t+' name='+cstr(this.context.r0)); } });
              H(0x466cb0,'vcall',{ onEnter:function(){ if(d++<12) L('VCALL tid='+this.threadId); }, onLeave:function(){ L('VCALL ret='+this.returnValue); } });
              H(0x4616f4,'argfn',{ onEnter:function(){ if(n<6) L('ARGFN a0='+this.context.r0+' a1='+this.context.r1); }, onLeave:function(){ L('ARGFN ret='+this.returnValue+' str='+cstr(this.returnValue)); } });
              H(0x466cd4,'setm1',{ onEnter:function(){ L('SET -1'); } });
              H(0x466ce8,'epi',{ onEnter:function(){ L('EPI r0='+this.context.sp.add(8).readU32()+' tid='+this.threadId); } });
            }
            ['dlopen','android_dlopen_ext'].forEach(function(fn){
              try{ var f=Module.getExportByName(null,fn); Interceptor.attach(f,{ onLeave:function(){ tryHook(); } }); }catch(e){}
            });
            setInterval(function(){ tryHook(); }, 100);
          }
          if(MODE == 'x8'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function hex32(p){ try{ return '0x'+p.toString(16); }catch(e){ return '?'+p; } }
            L('x8 enter');
            var hooked=false;
            function tryHook(){
              if(hooked) return;
              var m=null; try{ m=Process.findModuleByName('libsupercell_brawlstars.so'); }catch(e){}
              if(!m) return; hooked=true; L('MOD');
              var B=m.base;
              function H(offv,name,fn){ try{ Interceptor.attach(B.add(offv+1), fn); L('h '+name); }catch(e){ L('f '+name+' '+e); } }
              H(0x466cb0,'vcall',{ onEnter:function(){
                var c=this.context;
                var vt=ptr(c.r0).readPointer();
                var fn=vt.add(0x18).readPointer();
                var penv=ptr(c.r1);
                L('GETENV vm='+c.r0+' reserved='+c.r1+' version='+c.r2+' penv='+hex32(penv)+' fn='+fn+' outval='+hex32(penv.readU32()));
                this.p=penv;
              }, onLeave:function(){ try{ L('GETENV ret='+this.returnValue+' out='+hex32(this.p.readU32())); }catch(e){ L('GETENV ret='+this.returnValue); } } });
              H(0x4616f4,'argfn',{ onLeave:function(){ L('ARGFN ret='+this.returnValue); } });
            }
            ['dlopen','android_dlopen_ext'].forEach(function(fn){
              try{ var f=Module.getExportByName(null,fn); Interceptor.attach(f,{ onLeave:function(){ tryHook(); } }); }catch(e){}
            });
            setInterval(function(){ tryHook(); }, 100);
          }
          if(MODE == 'x7'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function off(a){ try{ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }catch(e){ return String(a); } }
            L('x7 enter');
            var hooked=false, n=0;
            function tryHook(){
              if(hooked) return;
              var m=null; try{ m=Process.findModuleByName('libsupercell_brawlstars.so'); }catch(e){}
              if(!m) return; hooked=true; L('MOD');
              var B=m.base;
              function H(offv,name,fn){ try{ Interceptor.attach(B.add(offv+1), fn); L('h '+name); }catch(e){ L('f '+name+' '+e); } }
              H(0x466c04,'probe',{ onEnter:function(){
                if(n++ > 30) return;
                var a=this.context.r1, s='?';
                try{ var b=a.readByteArray(60), u=new Uint8Array(b), o=''; for(var i=0;i<u.length&&u[i];i++) o+=String.fromCharCode(u[i]); s=o; }catch(e){}
                this.a=a; L('PROBE tgt='+off(a)+' name="'+s+'" tid='+this.threadId);
              }, onLeave:function(){ L('PROBE ret='+this.returnValue); } });
              H(0x466cb0,'vcall',{ onLeave:function(){ L('FC ret='+this.returnValue); } });
            }
            ['dlopen','android_dlopen_ext'].forEach(function(fn){
              try{ var f=Module.getExportByName(null,fn); Interceptor.attach(f,{ onLeave:function(){ tryHook(); } }); }catch(e){}
            });
            setInterval(function(){ tryHook(); }, 100);
          }
          if(MODE == 'x6'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function off(a){ try{ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }catch(e){ return String(a); } }
            L('x6 enter');
            var hooked=false, nv=0;
            function tryHook(){
              if(hooked) return;
              var m=null; try{ m=Process.findModuleByName('libsupercell_brawlstars.so'); }catch(e){}
              if(!m) return; hooked=true; L('MOD');
              var B=m.base;
              function H(off,name,fn){ try{ Interceptor.attach(B.add(off+1), fn); L('h '+name); }catch(e){ L('f '+name+' '+e); } }
              H(0x466cb0,'vcall',{ onEnter:function(){ this.t=this.context.r3; if(nv++<8) L('VCALL tgt='+off(this.t)+' tid='+this.threadId); }, onLeave:function(){ L('VCALL ret='+this.returnValue+' tgt='+off(this.t)); } });
              H(0x466cd4,'setm1',{ onEnter:function(){ L('SET -1'); } });
              H(0x466ce8,'epi',{ onEnter:function(){ L('EPI r0='+this.context.sp.add(8).readU32()); } });
              H(0x1916cc,'rep',{ onEnter:function(){ L('REPORT16? id='+this.context.r0); } });
              H(0x160246,'stub',{ onEnter:function(){ L('STUB16 code='+this.context.r0); } });
              H(0x3205a4,'sm',{ onEnter:function(){ L('SM enter'); }, onLeave:function(){ L('SM leave'); } });
            }
            ['dlopen','android_dlopen_ext'].forEach(function(fn){
              try{ var f=Module.getExportByName(null,fn); Interceptor.attach(f,{ onLeave:function(){ tryHook(); } }); }catch(e){}
            });
            setInterval(function(){ tryHook(); }, 100);
          }
          if(MODE == 'x5'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function off(a){ try{ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }catch(e){ return String(a); } }
            L('x5 enter');
            var hooked=false, done=false;
            function tryHook(){
              if(hooked) return;
              var m=null; try{ m=Process.findModuleByName('libsupercell_brawlstars.so'); }catch(e){}
              if(!m) return; hooked=true; L('MOD');
              var B=m.base;
              try{ Interceptor.attach(B.add(0x462758+1),{ onEnter:function(){
                if(done) return; done=true;
                L('CK1 tid='+this.threadId+' bt='+Thread.backtrace(this.context,Backtracer.FUZZY).slice(0,18).map(off).join(' < '));
                var r=this.context.r7.sub(B).toUInt32();
                try{ var w=ptr(this.context.r7).readByteArray(0x100); var u=new Uint8Array(w), o=[]; for(var i=0;i<0x100;i+=4){ o.push(('0000000'+((u[i]|(u[i+1]<<8)|(u[i+2]<<16)|(u[i+3]<<24))>>>0).toString(16)).slice(-8)); } L('FRAME '+o.join(',')); }catch(e){}
              } }); L('h ck'); }catch(e){ L('f ck '+e); }
            }
            ['dlopen','android_dlopen_ext'].forEach(function(fn){
              try{ var f=Module.getExportByName(null,fn); Interceptor.attach(f,{ onLeave:function(){ tryHook(); } }); }catch(e){}
            });
            setInterval(function(){ tryHook(); }, 100);
          }
          if(MODE == 'x4'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            L('x4 enter');
            var hooked=false, nrep=0;
            function tryHook(){
              if(hooked) return;
              var m=null; try{ m=Process.findModuleByName('libsupercell_brawlstars.so'); }catch(e){}
              if(!m) return; hooked=true; L('MOD');
              var B=m.base;
              function H(off,name,fn){ try{ Interceptor.attach(B.add(off+1), fn); L('h '+name); }catch(e){ L('f '+name+' '+e); } }
              H(0x15ed8a,'desc',{ onEnter:function(){ L('DESC r1='+this.context.r1); } });
              H(0x15edba,'cmp1',{ onEnter:function(){ L('CMP1 a='+this.context.r1+' b='+this.context.r6); } });
              H(0x15edbe,'cmp1fail',{ onEnter:function(){ L('CMP1 FAIL'); } });
              H(0x15ee1e,'cmp2',{ onEnter:function(){ L('CMP2 a='+this.context.r0+' b='+this.context.r6); } });
              H(0x15ee22,'cmp2fail',{ onEnter:function(){ L('CMP2 FAIL'); } });
              H(0x15ee80,'sig',{ onEnter:function(){ this.r=this.context.r0; }, onLeave:function(){ L('SIGCHECK ret='+this.r); } });
              H(0x15ee8c,'post',{ onEnter:function(){ L('POST pb4='+this.context.fp.add(4).readU8()); } });
              H(0x15edc0,'code1',{ onEnter:function(){ L('CODE 1'); } });
              H(0x15edca,'code3',{ onEnter:function(){ L('CODE 3'); } });
              H(0x160246,'stub',{ onEnter:function(){ L('STUB16 code='+this.context.r0); } });
            }
            ['dlopen','android_dlopen_ext'].forEach(function(fn){
              try{ var f=Module.getExportByName(null,fn); Interceptor.attach(f,{ onLeave:function(){ tryHook(); } }); }catch(e){}
            });
            setInterval(function(){ tryHook(); }, 100);
          }
          if(MODE == 'x3'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function off(a){ try{ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }catch(e){ return String(a); } }
            L('x3 enter');
            var n=0, nl=0, prev=-1, hooked=false, t0=Date.now();
            function tryHook(){
              if(hooked) return;
              var m=null; try{ m=Process.findModuleByName('libsupercell_brawlstars.so'); }catch(e){}
              if(!m) return; hooked=true; L('MOD');
              var B=m.base;
              try{ Interceptor.attach(B.add(0x462758+1),{ onEnter:function(){
                var c=this.context, v=c.r0.toInt32();
                if(v === prev + 0x384){ prev = v; return; }
                prev = v; n++;
                L('CK n='+n+' t='+(Date.now()-t0)+' off=0x'+((v>>>0)-B.toUInt32()).toString(16)+' r1='+c.r1);
              } }); L('h ck'); }catch(e){ L('f ck '+e); }
              try{ Interceptor.attach(B.add(0x4627d2+1),{ onEnter:function(){
                if(nl++ > 14) return;
                L('FIN lr=0x'+this.context.lr.sub(B).toString(16)+' bt='+Thread.backtrace(this.context,Backtracer.FUZZY).slice(0,6).map(off).join(' < '));
              } }); L('h fin'); }catch(e){ L('f fin '+e); }
              try{ Interceptor.attach(B.add(0x325bbc+1),{ onEnter:function(){ this.t=Date.now()-t0; }, onLeave:function(r){ L('W ret='+r+' t='+this.t+' n='+n); } }); L('h w'); }catch(e){ L('f w '+e); }
              try{ Interceptor.attach(B.add(0x160246+1),{ onEnter:function(){ L('STUB16 code='+this.context.r0); } }); L('h stub'); }catch(e){ L('f stub '+e); }
              try{ Interceptor.attach(B.add(0x3205a4+1),{ onEnter:function(){ L('SM enter'); }, onLeave:function(){ L('SM leave'); } }); L('h sm'); }catch(e){ L('f sm '+e); }
            }
            ['dlopen','android_dlopen_ext'].forEach(function(fn){
              try{ var f=Module.getExportByName(null,fn); Interceptor.attach(f,{ onLeave:function(){ tryHook(); } }); }catch(e){}
            });
            setInterval(function(){ tryHook(); }, 100);
          }
          if(MODE == 'x2'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            L('x2 enter');
            var t0=Date.now(), n=0, prev=-1, hooked=false;
            function tryHook(){
              if(hooked) return;
              var m=null; try{ m=Process.findModuleByName('libsupercell_brawlstars.so'); }catch(e){}
              if(!m) return; hooked=true; L('MOD');
              var B=m.base;
              try{ Interceptor.attach(B.add(0x462758+1),{ onEnter:function(){
                var c=this.context, v=c.r0.toInt32();
                if(v === prev + 4){ prev = v; return; }
                prev = v; n++;
                if((n % 400) === 0) L('CK n='+n+' t='+(Date.now()-t0)+'ms off=0x'+((v>>>0)-B.toUInt32()).toString(16)+' r1='+c.r1+' r6='+c.r6);
              } }); L('h ck'); }catch(e){ L('f ck '+e); }
              try{ Interceptor.attach(B.add(0x4627d2+1),{ onEnter:function(){
                L('FINAL n='+n+' t='+(Date.now()-t0)+'ms r6='+this.context.r6+' r1='+this.context.r1);
              } }); L('h fin'); }catch(e){ L('f fin '+e); }
              try{ Interceptor.attach(B.add(0x325968+1),{ onLeave:function(r){
                L('HASH ret='+r+' n='+n+' t='+(Date.now()-t0)+'ms');
              } }); L('h hash'); }catch(e){ L('f hash '+e); }
              try{ Interceptor.attach(B.add(0x3205a4+1),{ onLeave:function(){ L('SM ret'); } }); L('h sm'); }catch(e){ L('f sm '+e); }
            }
            ['dlopen','android_dlopen_ext'].forEach(function(fn){
              try{ var f=Module.getExportByName(null,fn); Interceptor.attach(f,{ onLeave:function(){ tryHook(); } }); }catch(e){}
            });
            setInterval(function(){ tryHook(); }, 100);
          }
          if(MODE == 'x1'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function off(a){ try{ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }catch(e){ return String(a); } }
            L('x1 enter');
            var hooked=false, nex=0;
            function tryHook(){
              if(hooked) return;
              var m=null; try{ m=Process.findModuleByName('libsupercell_brawlstars.so'); }catch(e){}
              if(!m) return; hooked=true; L('MOD');
              var B=m.base;
              try{ Interceptor.attach(B.add(0x456650),{ onEnter:function(){
                if(this.context.r7.toInt32() !== 0xf8) return;
                if(nex++ > 40) return;
                L('EXIT st='+this.context.r0+' tid='+this.threadId+' bt='+Thread.backtrace(this.context,Backtracer.FUZZY).slice(0,10).map(off).join(' < '));
              } }); L('h exit'); }catch(e){ L('f exit '+e); }
              try{ Interceptor.attach(B.add(0x15ed54),{ onEnter:function(){ this.o=this.context.r0; },
                onLeave:function(){ try{ var o=this.o; L('VFY code='+o.readU8()+' match='+o.add(4).readU8()+' tid='+this.threadId); }catch(e){} } }); L('h vfy'); }catch(e){ L('f vfy '+e); }
              try{ Interceptor.attach(B.add(0x160246+1),{ onEnter:function(){ L('STUB16 code='+this.context.r0+' tid='+this.threadId+' bt='+Thread.backtrace(this.context,Backtracer.FUZZY).slice(0,8).map(off).join(' < ')); } }); L('h stub'); }catch(e){ L('f stub '+e); }
              try{ Interceptor.attach(B.add(0x3205a4+1),{ onEnter:function(){ L('SM enter'); }, onLeave:function(){ try{ L('SM leave state='+this.context.r0+' sp8='+this.context.sp.add(8).readU8()); }catch(e){ L('SM leave'); } } }); L('h sm'); }catch(e){ L('f sm '+e); }
            }
            ['dlopen','android_dlopen_ext'].forEach(function(fn){
              try{ var f=Module.getExportByName(null,fn); Interceptor.attach(f,{ onLeave:function(){ tryHook(); } }); }catch(e){}
            });
            setInterval(function(){ tryHook(); }, 100);
          }
          if(MODE == 'rb'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function off(a){ try{ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }catch(e){ return String(a); } }
            L('rb enter');
            var hooked=false;
            function tryHook(){
              if(hooked) return;
              var m=null; try{ m=Process.findModuleByName('libsupercell_brawlstars.so'); }catch(e){}
              if(!m) return; hooked=true; L('MOD');
              [0x1916cc,0x191808].forEach(function(o){
                try{ Interceptor.attach(m.base.add(o+1),{ onEnter:function(){
                  L('REP@'+o.toString(16)+' type='+this.context.r0+' tid='+this.threadId+' bt='+Thread.backtrace(this.context,Backtracer.FUZZY).slice(0,12).map(off).join(' < '));
                } }); L('h '+o.toString(16)); }catch(e){ L('f '+o.toString(16)+' '+e); }
              });
            }
            ['dlopen','android_dlopen_ext'].forEach(function(fn){
              try{ var f=Module.getExportByName(null,fn); Interceptor.attach(f,{ onLeave:function(){ tryHook(); } }); }catch(e){}
            });
            setInterval(function(){ tryHook(); }, 100);
          }
          if(MODE == 'h5'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            L('h5 enter');
            var last=-1, cnt=0, started=false;
            var hooked=false;
            function tryHook(){
              if(hooked) return;
              var m=null; try{ m=Process.findModuleByName('libsupercell_brawlstars.so'); }catch(e){}
              if(!m) return; hooked=true; L('MOD base='+m.base);
              Interceptor.attach(m.base.add(0x462758+1),{ onEnter:function(){
                var v=this.context.r0.toInt32();
                if(v === last + 4){ last = v; return; }
                last = v; cnt++;
                var r=null; try{ var rg=Process.findRangeByAddress(ptr(v)); r=rg?'MAP':'UNMAPPED'; }catch(e){ r='rerr'; }
                L('RG '+cnt+' off=0x'+((v>>>0)-m.base.toUInt32()).toString(16)+' r1='+this.context.r1+' '+r);
              } });
            }
            ['dlopen','android_dlopen_ext'].forEach(function(fn){
              try{ var f=Module.getExportByName(null,fn); Interceptor.attach(f,{ onLeave:function(){ tryHook(); } }); }catch(e){}
            });
            setInterval(function(){ tryHook(); }, 100);
          }
          if(MODE == 'h4'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            L('h4 enter');
            var N=0;
            ['mmap','mmap2','munmap','mprotect','madvise','mremap','memfd_create'].forEach(function(fn){
              try{ var f=Module.getExportByName('libc.so',fn); Interceptor.attach(f,{
                onEnter:function(a){ N++; var s=''+a[0]; if(fn.indexOf('map')>=0) s='p='+a[0]+' len='+a[1]+' prot='+a[2]+' fl='+a[3]+' fd='+a[4]+' off='+a[5];
                  L('#'+N+' '+fn+' '+s); },
                onLeave:function(r){ if(fn.indexOf('map')>=0) L('#'+N+' '+fn+' -> '+r); } }); }catch(e){}
            });
            var hooked=false;
            function tryHook(){
              if(hooked) return;
              var m=null; try{ m=Process.findModuleByName('libsupercell_brawlstars.so'); }catch(e){}
              if(!m) return; hooked=true; L('MOD base='+m.base);
              Interceptor.attach(m.base.add(0x462758+1),{ onEnter:function(){
                if(this.context.r1.toInt32()!==0xe1) return;
                var v=this.context.r0.toInt32();
                var line=''; if(v<0){ line=' (off=0x'+((v>>>0)-m.base.toUInt32()).toString(16)+')'; }
                L('REG n='+N+' r0='+v+line);
              } });
            }
            ['dlopen','android_dlopen_ext'].forEach(function(fn){
              try{ var f=Module.getExportByName(null,fn); Interceptor.attach(f,{ onLeave:function(){ tryHook(); } }); }catch(e){}
            });
            setInterval(function(){ tryHook(); }, 100);
          }
          if(MODE == 'h3'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            L('h3 enter');
            var last=-1;
            function hx(a,n){ try{ var b=ptr(a).readByteArray(n), u=new Uint8Array(b), o=[]; for(var i=0;i<u.length;i++) o.push(('0'+u[i].toString(16)).slice(-2)); return o.join(''); }catch(e){ return 'unk'; } }
            var hooked=false;
            function tryHook(){
              if(hooked) return;
              var m=null; try{ m=Process.findModuleByName('libsupercell_brawlstars.so'); }catch(e){}
              if(!m) return; hooked=true; L('MOD base='+m.base);
              Interceptor.attach(m.base.add(0x462758+1),{ onEnter:function(){
                var c=this.context, v=c.r0.toInt32();
                if(v === last + 0x384){ last = v; return; }
                last = v;
                var r=null; try{ var rg=Process.findRangeByAddress(ptr(v)); r=rg?('rg '+rg.base+'+'+rg.size+' '+rg.protection):'UNMAPPED'; }catch(e){ r='rerr'; }
                var slot=ptr(c.r7).sub(0xf8).readU32();
                L('DISC r0='+v+' r1='+c.r1+' slot='+slot+' slotbytes='+hx(slot,0x20)+' '+r);
              } });
            }
            ['dlopen','android_dlopen_ext'].forEach(function(fn){
              try{ var f=Module.getExportByName(null,fn); Interceptor.attach(f,{ onLeave:function(){ tryHook(); } }); }catch(e){}
            });
            setInterval(function(){ tryHook(); }, 100);
          }
          if(MODE == 'h2'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            L('h2 enter');
            function d(a,n){ try{ return hexdump(ptr(a),{length:n,ansi:false,header:false,offset:0}).replace(/\n/g,'|'); }catch(e){ return 'unk'; } }
            var hooked=false;
            function tryHook(){
              if(hooked) return;
              var m=null; try{ m=Process.findModuleByName('libsupercell_brawlstars.so'); }catch(e){}
              if(!m) return; hooked=true; L('MOD');
              Interceptor.attach(m.base.add(0x462758+1),{ onEnter:function(){
                var c=this.context;
                if(c.r1.toInt32()!==0xe1) return;
                var b=c.r7;
                var a1=ptr(b).sub(0xf8).readU32(), b1=ptr(b).sub(0xb4).readU32();
                var pv=-1; try{ pv=ptr(a1).readU32(); }catch(e){ pv=-2; }
                L('CH r0='+c.r0+' slotF8='+a1+' *slot='+pv+' cntB4='+b1);
              } });
            }
            ['dlopen','android_dlopen_ext'].forEach(function(fn){
              try{ var f=Module.getExportByName(null,fn); Interceptor.attach(f,{ onLeave:function(){ tryHook(); } }); }catch(e){}
            });
            setInterval(function(){ tryHook(); }, 100);
          }
          if(MODE == 'hm'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function off(a){ try{ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }catch(e){ return String(a); } }
            function cstr(a){ try{ return a.readCString(160); }catch(e){ return '?'; } }
            L('hm enter');
            var BASE=null;
            try{
              ['open','openat','mmap','mmap64','munmap','close','lseek','fstat','fstat64','read'].forEach(function(fn){
                var f=null; try{ f=Module.getExportByName('libc.so',fn); }catch(e){ return; }
                try{ Interceptor.attach(f,{
                  onEnter:function(a){
                    if(fn=='openat'){ var s=cstr(a[1]); if(s.indexOf('apk')>=0||s.indexOf('libsuper')>=0||s.indexOf('base.apk')>=0) L('openat '+a[0]+' '+s); }
                    else if(fn=='open'){ var s2=cstr(a[0]); if(s2.indexOf('apk')>=0||s2.indexOf('libsuper')>=0) L('open '+s2); }
                    else if(fn.indexOf('mmap')==0) L('mmap len='+a[1]+' fd='+a[4]+' off='+a[5]+' flags='+a[3]);
                    else if(fn=='munmap') L('munmap p='+a[0]+' len='+a[1]);
                    else if(fn=='close'||fn=='read'||fn=='lseek') this.mem=1;
                  },
                  onLeave:function(r){ if(fn.indexOf('mmap')==0) L('  -> '+r); if(fn=='close'&&this.mem&&r.toInt32()==0){ } }
                }); }catch(e){}
              });
            }catch(e){ L('flibc '+e); }
            var hooked=false;
            function tryHook(){
              if(hooked) return;
              var m=null; try{ m=Process.findModuleByName('libsupercell_brawlstars.so'); }catch(e){}
              if(!m) return; hooked=true; BASE=m.base; L('MOD base='+BASE);
              Interceptor.attach(m.base.add(0x462758+1),{ onEnter:function(){
                L('HASH r0='+this.context.r0+' ('+off(ptr(this.context.r0))+') r1='+this.context.r1+' sl='+this.context.sl+' sb='+this.context.sb+' r7='+this.context.r7);
              } });
            }
            ['dlopen','android_dlopen_ext'].forEach(function(fn){
              try{ var f=Module.getExportByName(null,fn); Interceptor.attach(f,{ onLeave:function(){ tryHook(); } }); }catch(e){}
            });
            setInterval(function(){ tryHook(); }, 100);
          }
          if(MODE == 'xt2'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function off(a){ try{ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }catch(e){ return String(a); } }
            L('xt2 enter');
            function bt(c){ try{ return Thread.backtrace(c,Backtracer.FUZZY).slice(0,10).map(off).join(' < '); }catch(e){ return 'bt?'; } }
            ['exit','_exit','exit_group'].forEach(function(fn){
              try{ var f=Module.getExportByName('libc.so',fn); Interceptor.attach(f,{
                onEnter:function(a){ L('>> '+fn+' r0='+a[0]+' bt='+bt(this.context)); } }); L('h '+fn); }catch(e){ L('f '+fn+' '+e); }
            });
            var hooked=false;
            function tryHook(){
              if(hooked) return;
              var m=null; try{ m=Process.findModuleByName('libsupercell_brawlstars.so'); }catch(e){}
              if(!m) return; hooked=true; L('MOD');
              [[0x456650,0],[0x456670,0],[0x316060,1]].forEach(function(pair){
                var o=pair[0];
                try{ Interceptor.attach(m.base.add(o+(pair[1]?1:0)),{ onEnter:function(){ L('at '+o.toString(16)+' r0='+this.context.r0+' bt='+bt(this.context)); } }); L('h '+o.toString(16)); }catch(e){ L('f '+o.toString(16)+' '+e); }
              });
            }
            ['dlopen','android_dlopen_ext'].forEach(function(fn){
              try{ var f=Module.getExportByName(null,fn); Interceptor.attach(f,{ onLeave:function(){ tryHook(); } }); }catch(e){}
            });
            setInterval(function(){ tryHook(); }, 100);
          }
          if(MODE == 'xt'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function off(a){ try{ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }catch(e){ return String(a); } }
            L('xt enter');
            function bt(c){ try{ return Thread.backtrace(c,Backtracer.FUZZY).slice(0,10).map(off).join(' < '); }catch(e){ return 'bt?'; } }
            ['exit','_exit','exit_group','abort','kill','raise'].forEach(function(fn){
              try{ var f=Module.getExportByName('libc.so',fn); Interceptor.attach(f,{
                onEnter:function(a){ L('>> '+fn+' r0='+a[0]+' bt='+bt(this.context)); } }); L('h '+fn); }catch(e){ L('f '+fn+' '+e); }
            });
            try{ var p2=Module.getExportByName(null,'syscall'); Interceptor.attach(p2,{
              onEnter:function(a){ if(a[0].toInt32()==248||a[0].toInt32()==1||a[0].toInt32()==252) L('>> syscall '+a[0]); } }); L('h syscall'); }catch(e){ L('f syscall '+e); }
            var hooked=false;
            function tryHook(){
              if(hooked) return;
              var m=null; try{ m=Process.findModuleByName('libsupercell_brawlstars.so'); }catch(e){}
              if(!m) return; hooked=true; L('MOD');
              [0x456650,0x457888,0x41b0c8,0x41b110].forEach(function(o){
                try{ Interceptor.attach(m.base.add(o+1),{ onEnter:function(){ L('at '+o.toString(16)+' bt='+bt(this.context)); } }); L('h '+o.toString(16)); }catch(e){ L('f '+o.toString(16)+' '+e); }
              });
            }
            ['dlopen','android_dlopen_ext'].forEach(function(fn){
              try{ var f=Module.getExportByName(null,fn); Interceptor.attach(f,{ onLeave:function(){ tryHook(); } }); }catch(e){}
            });
            setInterval(function(){ tryHook(); }, 100);
          }
          if(MODE == 'rh'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            L('rh enter');
            var ADD=[0x499580,0x1f8530,0x3205a4,0x3e2de4,0x45788a,0x462e1c,0x45a5c0];
            var base=null, hit={}, lis={};
            function inst(){
              if(!base) return;
              ADD.forEach(function(o){
                if(hit[o]) return;
                try{ if(lis[o]){ lis[o].detach(); } }catch(e){}
                try{
                  lis[o]=Interceptor.attach(base.add(o+1),{
                    onEnter:function(){ if(!hit[o]){ hit[o]=1; L('HIT '+o.toString(16)); } },
                    onLeave:function(){ } });
                }catch(e){}
              });
            }
            var hooked=false;
            function tryHook(){
              if(hooked) return;
              var m=null; try{ m=Process.findModuleByName('libsupercell_brawlstars.so'); }catch(e){}
              if(!m) return; hooked=true; base=m.base; L('MOD');
              setInterval(inst, 100);
            }
            ['dlopen','android_dlopen_ext'].forEach(function(fn){
              try{ var f=Module.getExportByName(null,fn); Interceptor.attach(f,{ onLeave:function(){ tryHook(); } }); }catch(e){}
            });
            setInterval(function(){ tryHook(); }, 100);
          }
          if(MODE == 'cw'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function off(a){ try{ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }catch(e){ return String(a); } }
            L('cw enter');
            var N=0;
            ['pthread_cond_signal','pthread_cond_broadcast','pthread_cond_wait','pthread_cond_timedwait'].forEach(function(fn){
              try{ var f=Module.getExportByName('libc.so',fn); Interceptor.attach(f,{
                onEnter:function(a){ if(N>300) return; N++;
                  L(fn+' tid='+this.threadId+' c='+a[0]+' bt='+Thread.backtrace(this.context,Backtracer.FUZZY).slice(0,9).map(off).join('<')); } }); }catch(e){}
            });
            var hooked=false;
            function tryHook(){
              if(hooked) return;
              var m=null; try{ m=Process.findModuleByName('libsupercell_brawlstars.so'); }catch(e){}
              if(!m) return; hooked=true; L('MOD');
              try{ Interceptor.attach(m.base.add(0x499580+1),{ onEnter:function(){ L('JOL IN tid='+this.threadId); },
                onLeave:function(r){ L('JOL OUT '+r); } }); }catch(e){ L('fJOL '+e); }
            }
            ['dlopen','android_dlopen_ext'].forEach(function(fn){
              try{ var f=Module.getExportByName(null,fn); Interceptor.attach(f,{ onLeave:function(){ tryHook(); } }); }catch(e){}
            });
            setInterval(function(){ tryHook(); }, 100);
          }
          if(MODE == 'lk'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function off(a){ try{ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }catch(e){ return String(a); } }
            L('lk enter');
            var MAIN=null, N=0;
            function lk(t){ if(N>250) return; if(MAIN===null) return; N++; L(t); }
            ['pthread_mutex_lock','pthread_cond_wait','pthread_cond_timedwait','poll','__poll_chk','usleep','nanosleep','clock_nanosleep','pthread_join','read','__read_chk'].forEach(function(fn){
              try{ var f=Module.getExportByName('libc.so',fn); Interceptor.attach(f,{
                onEnter:function(a){ if(this.threadId!==MAIN) return; lk('> '+fn+' a0='+a[0]+' bt='+Thread.backtrace(this.context,Backtracer.FUZZY).slice(0,8).map(off).join('<')); },
                onLeave:function(){ if(this.threadId!==MAIN) return; lk('< '+fn); } }); }catch(e){}
            });
            var hooked=false;
            function tryHook(){
              if(hooked) return;
              var m=null; try{ m=Process.findModuleByName('libsupercell_brawlstars.so'); }catch(e){}
              if(!m) return; hooked=true; L('MOD');
              try{ Interceptor.attach(m.base.add(0x499580+1),{ onEnter:function(){ MAIN=this.threadId; L('JOL IN tid='+MAIN); },
                onLeave:function(r){ L('JOL OUT '+r); } }); L('hJOL'); }catch(e){ L('fJOL '+e); }
            }
            ['dlopen','android_dlopen_ext'].forEach(function(fn){
              try{ var f=Module.getExportByName(null,fn); Interceptor.attach(f,{ onLeave:function(){ tryHook(); } }); }catch(e){}
            });
            setInterval(function(){ tryHook(); }, 100);
          }
          if(MODE == 'ok'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            L('ok enter');
            var hooked=false;
            function tryHook(){
              if(hooked) return;
              var m=null; try{ m=Process.findModuleByName('libsupercell_brawlstars.so'); }catch(e){}
              if(!m) return; hooked=true; L('MOD');
              [0x499580,0x1f8530,0x3205a4,0x3f382c,0xf7ffc,0x32e230,0x32e24a,0x3f3860,0x3f386e,0x3f3876,0x3f3880].forEach(function(o){
                try{ Interceptor.attach(m.base.add(o+1),{
                  onEnter:function(){ L('> '+o.toString(16)); },
                  onLeave:function(){ L('< '+o.toString(16)); } }); }catch(e){ L('f '+o.toString(16)+' '+e); }
              });
              L('done');
            }
            ['dlopen','android_dlopen_ext'].forEach(function(fn){
              try{ var f=Module.getExportByName(null,fn); Interceptor.attach(f,{ onLeave:function(){ tryHook(); } }); }catch(e){}
            });
            setInterval(function(){ tryHook(); }, 100);
          }
          if(MODE == 'wm'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function off(a){ try{ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }catch(e){ return String(a); } }
            L('wm enter');
            var hooked=false, done=false;
            function tryHook(){
              if(hooked) return;
              var m=null; try{ m=Process.findModuleByName('libsupercell_brawlstars.so'); }catch(e){}
              if(!m) return; hooked=true; L('MOD');
              try{ Interceptor.attach(m.base.add(0x29cac8+1),{ onEnter:function(a){
                var ctx=a[0]; L('VERIFY ctx='+ctx);
                if(done) return; done=true;
                setTimeout(function(){
                  try{ MemoryAccessMonitor.enable({base:ctx.add(0x80), size:0x40}, {onAccess:function(d){
                    if(d.operation!=='write') return; L('W80 @'+(d.address-ctx)+' sz='+d.size);
                  }}); L('mam80'); }catch(e){ L('f80 '+e); }
                  try{ MemoryAccessMonitor.enable({base:ctx.add(0xb80), size:0x10}, {onAccess:function(d){
                    L('WBC @'+(d.address-ctx)+' '+(d.operation)+' sz='+d.size);
                  }}); L('mambc'); }catch(e){ L('fbc '+e); }
                }, 0);
              } }); L('hV'); }catch(e){ L('fV '+e); }
            }
            ['dlopen','android_dlopen_ext'].forEach(function(fn){
              try{ var f=Module.getExportByName(null,fn); Interceptor.attach(f,{ onLeave:function(){ tryHook(); } }); }catch(e){}
            });
            setInterval(function(){ tryHook(); }, 200);
          }
          if(MODE == 'dl2'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function off(a){ try{ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }catch(e){ return String(a); } }
            function u32(a){ try{ return ptr(a).readU32(); }catch(e){ return -1; } }
            function att(m,th,o,cb){ var a=m.base.add(o); if(th) a=a.add(1); return Interceptor.attach(a,cb); }
            L('dl2 enter');
            var hooked=false;
            function tryHook(){
              if(hooked) return;
              var m=null; try{ m=Process.findModuleByName('libsupercell_brawlstars.so'); }catch(e){}
              if(!m) return; hooked=true; L('MOD base='+m.base);
              try{ att(m,1,0x499580,{ onEnter:function(){
                var a=u32(m.base.add(0x4c2910)); L('abortslot='+a+' ('+off(ptr(a))+')');
                try{ L('site='+m.base.add(0x12fca4).readByteArray(6).readByteArray); }catch(e){}
                try{ var s2=m.base.add(0x12fca4).readByteArray(6); var u=new Uint8Array(s2); var o=[]; for(var i=0;i<u.length;i++) o.push(('0'+u[i].toString(16)).slice(-2)); L('site='+o.join(' ')); }catch(e){ L('siterr '+e); }
              }, onLeave:function(r){ L('JOL OUT '+r); } }); L('hJOL'); }catch(e){ L('fJOL '+e); }
              try{ att(m,1,0x191808,{ onEnter:function(a){
                L('REP '+a[0]+' bt='+Thread.backtrace(this.context,Backtracer.FUZZY).slice(0,12).map(off).join(' < '));
              } }); L('hREP'); }catch(e){ L('fREP '+e); }
              var ap=u32(m.base.add(0x4c2910));
              if(ap>0){ try{ Interceptor.attach(ptr((ap|1)>>>0),{ onEnter:function(){
                L('ABORT bt='+Thread.backtrace(this.context,Backtracer.FUZZY).slice(0,12).map(off).join(' < '));
              } }); L('hAB'); }catch(e){ L('fAB '+e); } }
            }
            ['dlopen','android_dlopen_ext'].forEach(function(fn){
              try{ var f=Module.getExportByName(null,fn); Interceptor.attach(f,{ onLeave:function(){ tryHook(); } }); L('h '+fn); }catch(e){ L('f '+fn+' '+e); }
            });
            setInterval(function(){ tryHook(); }, 200);
          }
          if(MODE == 'dl'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function off(a){ try{ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }catch(e){ return String(a); } }
            function u32(a){ try{ return ptr(a).readU32(); }catch(e){ return -1; } }
            L('dl enter');
            var hooked=false;
            function tryHook(){
              if(hooked) return;
              var m=null; try{ m=Process.findModuleByName('libsupercell_brawlstars.so'); }catch(e){}
              if(!m) return; hooked=true; L('MOD base='+m.base);
              try{ Interceptor.attach(m.base.add(0x499580),{ onEnter:function(){
                var a=u32(m.base.add(0x4c2910)); L('abortslot='+a+' ('+off(ptr(a))+')');
                [0x12fca4].forEach(function(o){ try{ L('site='+m.base.add(o).readByteArray(4)); }catch(e){} });
              }, onLeave:function(r){ L('JOL OUT '+r); } }); L('hJOL'); }catch(e){ L('fJOL '+e); }
              try{ Interceptor.attach(m.base.add(0x191808),{ onEnter:function(a){
                L('REP '+a[0]+' bt='+Thread.backtrace(this.context,Backtracer.FUZZY).slice(0,12).map(off).join(' < '));
              } }); L('hREP'); }catch(e){ L('fREP '+e); }
              var ap=u32(m.base.add(0x4c2910));
              if(ap>0){ try{ Interceptor.attach(ptr(ap),{ onEnter:function(){
                L('ABORT bt='+Thread.backtrace(this.context,Backtracer.FUZZY).slice(0,12).map(off).join(' < '));
              } }); L('hAB'); }catch(e){ L('fAB '+e); } }
            }
            ['dlopen','android_dlopen_ext'].forEach(function(fn){
              try{ var f=Module.getExportByName(null,fn); Interceptor.attach(f,{ onLeave:function(){ tryHook(); } }); L('h '+fn); }catch(e){ L('f '+fn+' '+e); }
            });
            setInterval(function(){ tryHook(); }, 200);
          }
          if(MODE == 'j6'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            var N=0;
            function L(t){ if(N>80) return; N++; try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function off(a){ try{ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }catch(e){ return String(a); } }
            L('j6 enter');
            function hookMod(m){
              try{ Interceptor.attach(m.base.add(0x499580),{
                onEnter:function(){ L('JOL IN'); }, onLeave:function(r){ L('JOL OUT '+r); } }); L('hJOL'); }catch(e){ L('fJOL '+e); }
              try{ Interceptor.attach(m.base.add(0x191808),{ onEnter:function(a){
                L('REP '+a[0]+' bt='+Thread.backtrace(this.context,Backtracer.FUZZY).slice(0,12).map(off).join(' < '));
              } }); L('hREP'); }catch(e){ L('fREP '+e); }
            }
            try{
              Process.attachModuleObserver({ onAdded: function(m){
                var nm=''; try{ nm=String(m.name); }catch(e){ nm='?'; }
                L('ADD '+nm);
                if(nm.indexOf('supercell_brawlstars')>=0) hookMod(m);
              }});
              L('observer ok');
            }catch(e){ L('fObs '+e); }
            setInterval(function(){ L('hb'); },1500);
          }
          if(MODE == 'j5'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function off(a){ try{ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }catch(e){ return String(a); } }
            function u32(a){ try{ return ptr(a).readU32(); }catch(e){ return -1; } }
            L('j5 enter');
            var done=false;
            function tick(){
              try{
                if(!m){ try{ m=Process.findModuleByName('libsupercell_brawlstars.so'); }catch(e){ L('FE '+e); } }
                if(m){
                  if(!hooked) L('MOD '+m.base);
                  go();
                  var s2=hx(m.base.add(0x466c04),16);
                  if(s2!==last){ last=s2; L('C t='+(Date.now()-t0)+' '+s2); }
                }
              }catch(e){ L('IV '+e); }
              if(Date.now()-t0<12000) setTimeout(tick,8);
            }
            setTimeout(tick,1);
            L('armed');
          }

          setInterval(function(){ if(Process.findModuleByName && Process.findModuleByName('libg.so')) console.log('alive'); }, 5000);
          if(MODE == 'pc3'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function where(a){ try{ var m=Process.findModuleByAddress(a); return m?(m.name+'!0x'+a.sub(m.base).toString(16)):String(a); }catch(e){ return '?'+a; } }
            var n=0; L('=== pc3');
            function M(t){ try{ var f=new File('/sdcard/pc3.log','a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            M('=== pc3');
            setInterval(function(){
              if(n++>12000) return;
              Process.enumerateThreads().forEach(function(t){
                if((t.name||'').indexOf('brawlstars')<0) return;
                var c=t.context; var z='S'+t.id+' pc='+where(c.pc)+' lr='+where(c.lr); L(z); M(z);
              });
            }, 20);
          }

          try{ var _F=new File('/data/data/com.supercell.brawlstars/cache/hook.log','a'); _F.write('BOOT MODE='+MODE+'\n'); _F.flush(); _F.close(); }catch(e){}
          try{ var _G=new File('/sdcard/boot.txt','a'); _G.write('BOOT MODE='+MODE+'\n'); _G.flush(); _G.close(); }catch(e){}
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
          if(MODE == 'ex' || MODE == 'ex2'){
            ['exit','_exit','kill','abort','tgkill','syscall'].forEach(function(n){
              var q = E(n); if(!q){ console.log('no '+n); return; }
              Interceptor.attach(q, { onEnter: function(a){
                var m = inside(this.returnAddress);
                if(n=='syscall' && !m) return;
                console.log('CALL '+n+' a0='+a[0]+' a1='+a[1]+' from='+(m||'ext')+' ret='+this.returnAddress+' bt='+bt(this.context));
              }});
            });
            function hx(p,n){ try{ var b=new Uint8Array(p.readByteArray(n)); var o=[]; for(var i=0;i<b.length;i++) o.push(('0'+b[i].toString(16)).slice(-2)); return o.join(''); }catch(e){ return '?'; } }
            ['memcmp','CRYPTO_memcmp','bcmp','strcmp','strncmp'].forEach(function(n){
              var q = E(n); if(!q) return;
              Interceptor.attach(q,{onEnter:function(a){
                var m = inside(this.returnAddress); if(!m) return;
                var n3 = (n=='strcmp'||n=='strncmp') ? 0 : a[2].toInt32();
                if(n3 && (n3<8||n3>8192)) return;
                if(cnt++>200) return;
                console.log('CMP '+n+' n='+n3+' in='+m+' ret='+this.returnAddress);
                console.log('  A '+hx(a[0], n3?Math.min(n3,64):48));
                console.log('  B '+hx(a[1], n3?Math.min(n3,64):48));
              }});
            });
            ['open','openat','fopen'].forEach(function(n){
              var q = E(n); if(!q) return;
              Interceptor.attach(q,{onEnter:function(a){
                var m = inside(this.returnAddress); if(!m) return;
                var s2 = (n=='openat'||n=='fopen') ? a[1] : a[0];
                var v = sx(s2); if(v.indexOf('apk')<0 && v.indexOf('libsuper')<0 && v.indexOf('assets')<0) return;
                console.log('OPEN '+n+' '+v+' in='+m);
              }});
            });
            try{ Java.perform(function(){
              var z = Java.use('tlb.z');
              z.a.overload('java.lang.String').implementation = function(s){
                console.log('REPORT '+s+' bt='+bt(this.context));
                return this.a(s);
              };
              var A = Java.use('tlb.A');
              A.a.overload().implementation = function(){
                console.log('LOADLIB call bt='+bt(this.context));
                return this.a();
              };
            }); }catch(e){ console.log('javaerr '+e); }
          }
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
          if(MODE == 'rt'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function where(a){ try{ var m=Process.findModuleByAddress(a); return m?(m.name+'!0x'+a.sub(m.base).toString(16)):('0x'+a.toString(16)); }catch(e){ return '?'; } }
            function bt(c){ try{ return Thread.backtrace(c, Backtracer.FUZZY).slice(0,8).map(where).join(' < '); }catch(e){ return 'nobt'; } }
            L('=== rt');
            var n=0, na=0, hooked=null, armed=false;
            function go(){
              if(armed) return;
              var m=null; try{ m=Process.findModuleByName('libsupercell_brawlstars.so'); }catch(e){}
              if(!m) return; armed=true; L('arm base='+m.base);
              setInterval(function(){ L('STAT head='+n+' calls='+na); }, 3000);
              Interceptor.attach(m.base.add(0x4995d1),{onEnter:function(){
              var c=this.context; n++;
              try{
                var r9=c.r9;
                var p=ptr(r9).readByteArray(0x40);
                var w0=ptr(r9).readPointer();
                var t1=ptr(c.r7).sub(40).readPointer();
                var t2=ptr(c.r7).sub(36).readPointer();
                var d1=null, d2=null;
                try{ d1=where(ptr(t1).readPointer()); }catch(e){ d1='E'; }
                try{ d2=where(ptr(t2).readPointer()); }catch(e){ d2='E'; }
                if(n<=20) L('RT n='+n+' r9=0x'+r9.toString(16)+' callee='+where(w0)+' A='+where(t1)+'/'+d1+' B='+where(t2)+'/'+d2);
                if(n===3) L('MEM r9='+(p?Array.from(new Uint8Array(p)).map(function(b){return ('0'+b.toString(16)).slice(-2);}).join(''):'null')+' bt='+bt(c));
                if(!hooked && w0 && w0.toInt32()!==0){
                  hooked=w0;
                  try{
                    Interceptor.attach(ptr(w0),{
                      onEnter:function(){ na++; if(na<=8) L('CALL callee a0=0x'+this.context.r0.toString(16)+' a1=0x'+this.context.r1.toString(16)+' callee='+where(ptr(w0))); },
                      onLeave:function(r){ if(na<=8) L('RET 0x'+r.toInt32().toString(16)+' callee='+where(ptr(w0))+' bt='+bt(this.context)); }
                    });
                    L('hooked callee '+where(ptr(w0)));
                  }catch(e){ L('HOOKERR '+e); }
                }
              }catch(e){ if(n<5) L('RTERR '+e); }
            }});
            }
            ['dlopen','android_dlopen_ext'].forEach(function(fn){
              try{ var f=Module.getExportByName(null,fn); Interceptor.attach(f,{ onLeave:function(){ try{ go(); }catch(e){} } }); }catch(e){}
            });
            setInterval(go, 100);
          }
          if(MODE == 'psm'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function where(a){ try{ var m=Process.findModuleByAddress(a); return m?(m.name+'!0x'+a.sub(m.base).toString(16)):('0x'+a.toString(16)); }catch(e){ return '?'; } }
            var f=new File(P,'a');
            function W(t){ try{ f.write(t+"\n"); f.flush(); }catch(e){} }
            W('=== psm');
            var t0=Date.now();
            setInterval(function(){
              var ts=Process.enumerateThreads();
              for(var i=0;i<ts.length;i++){
                var nm=ts[i].name||'';
                if(nm.indexOf('brawlstars')<0) continue;
                var c=ts[i].context;
                if(!c){ W('p t='+(Date.now()-t0)+' noctx'); continue; }
                W('p t='+(Date.now()-t0)+' pc='+where(c.pc)+' lr='+where(c.lr)+' sp=0x'+c.sp.toString(16));
              }
            }, 3);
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
            var iv=setInterval(function(){ if(done) return; var m=null;
              try{ m=Process.findModuleByName('libsupercell_brawlstars.so'); }catch(e){ L('mf '+e); }
              if(!m) return; done=true; clearInterval(iv); L('MOD base='+m.base);
              try{ Interceptor.attach(m.base.add(0x499580),{ onEnter:function(){
                var a=u32(m.base.add(0x4c2910)); L('abortslot='+a+' ('+off(ptr(a))+')');
              }, onLeave:function(r){ L('JOL out '+r); } }); L('hJOL'); }catch(e){ L('fJOL '+e); }
              try{ Interceptor.attach(m.base.add(0x191808),{ onEnter:function(a){
                L('REP type='+a[0]+' bt='+Thread.backtrace(this.context,Backtracer.FUZZY).slice(0,14).map(off).join(' < '));
              } }); L('hREP'); }catch(e){ L('fREP '+e); }
            },50);
            setInterval(function(){ L('hb'); },1500);
          }
          if(MODE == 'r5'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function off(a){ try{ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }catch(e){ return String(a); } }
            function u32(a){ try{ return ptr(a).readU32(); }catch(e){ return -1; } }
            L('r5 enter');
            Process.attachModuleObserver({ onAdded: function(m){
              if(!m || m.name.indexOf('libsupercell_brawlstars.so') < 0) return;
              L('MODADD');
              try{ Interceptor.attach(m.base.add(0x499580),{ onEnter:function(){
                var p1=u32(m.base.add(0x4c2910));
                L('abortslot='+p1+' ('+off(ptr(p1))+')');
                L('mutexlock slot='+u32(m.base.add(0x4c2994)));
              }}); }catch(e){ L('fJOL '+e); }
              try{ Interceptor.attach(m.base.add(0x191808),{ onEnter:function(a){
                L('REP type='+a[0]+' msg='+a[1]+' bt='+Thread.backtrace(this.context,Backtracer.FUZZY).slice(0,14).map(off).join(' < '));
              }, onLeave:function(r){ L('REP out '+r); } }); L('hREP'); }catch(e){ L('fREP '+e); }
            }});
            setInterval(function(){ L('hb'); }, 1500);
          }
          if(MODE == 'j4'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function off(a){ try{ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }catch(e){ return String(a); } }
            function u32(a){ try{ return ptr(a).readU32(); }catch(e){ return -1; } }
            L('j4 enter');
            Process.attachModuleObserver({ onAdded: function(m){
              if(!m || m.name.indexOf('libsupercell_brawlstars.so') < 0) return;
              L('MODADD base='+m.base);
              var lit=u32(m.base.add(0x499724));
              var g=m.base.add(0x499594).add(lit).and(0xffffffff);
              var tbl=u32(g), tgt=u32(tbl), w1=u32(tbl+4);
              L('RES lit='+lit+' g='+g+' tbl='+tbl+' tgt='+tgt+' ('+off(ptr(tgt))+') w1='+w1);
              try{ Interceptor.attach(m.base.add(0x499580),{ onEnter:function(){ L('JOL in'); },
                onLeave:function(r){ L('JOL out '+r); } }); L('hJOL'); }catch(e){ L('fJOL '+e); }
              try{ Interceptor.attach(ptr(tgt),{ onEnter:function(a){ L('TGT in a0='+a[0]+' a1='+a[1]); },
                onLeave:function(r){ L('TGT out '+r); } }); L('hTGT'); }catch(e){ L('fTGT '+e); }
            }});
            setInterval(function(){ L('hb'); }, 1500);
          }
          if(MODE == 'j3'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function off(a){ try{ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }catch(e){ return String(a); } }
            function u32(a){ try{ return ptr(a).readU32(); }catch(e){ return -1; } }
            L('j3 enter');
            var iv=setInterval(function(){
              var m=null; try{ m=Process.findModuleByName('libsupercell_brawlstars.so'); }catch(e){}
              if(!m) return; clearInterval(iv);
              try{ Interceptor.attach(m.base.add(0x499580),{ onEnter:function(){
                var lit=u32(m.base.add(0x499724));
                var g=(m.base.add(0x499594).add(lit)).and(0xffffffff);
                var tbl=u32(g), tgt=u32(tbl), w1=u32(tbl+4);
                L('RES lit='+lit+' g='+g+' tbl='+tbl+' tgt='+tgt+' ('+off(ptr(tgt))+') w1='+w1);
                try{ Interceptor.attach(ptr(tgt),{ onEnter:function(a){ L('TGT in a0='+a[0]+' a1='+a[1]); },
                  onLeave:function(r){ L('TGT out r='+r); } }); L('tgt hooked'); }catch(e){ L('ftgt '+e); }
              }, onLeave:function(r){ L('JOL out '+r); } }); L('h JOL'); }catch(e){ L('fJOL '+e); }
            },5);
            setInterval(function(){ L('hb'); },3000);
          }
          if(MODE == 'vn3'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            var N=0, MAIN=null;
            function L(t){ if(N>400) return; N++; try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function off(a){ try{ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }catch(e){ return String(a); } }
            L('vn3 enter');
            var iv=setInterval(function(){
              var m=null; try{ m=Process.findModuleByName('libsupercell_brawlstars.so'); }catch(e){}
              if(!m) return; clearInterval(iv); L('mod ok');
              try{ Interceptor.attach(m.base.add(0x499580),{ onEnter:function(){ MAIN=this.threadId; L('JOL tid='+MAIN); },
                onLeave:function(){ L('JOL ret'); } }); }catch(e){ L('fJOL '+e); }
              for(var i=0;i<0x4a;i++){ var o=0x499820+i*0x10;
                (function(o){
                  try{ Interceptor.attach(m.base.add(o),{
                    onEnter:function(a){ if(MAIN!==null && this.threadId===MAIN) L('> '+off(m.base.add(o))+' a0='+a[0]+' a1='+a[1]); },
                    onLeave:function(r){ if(MAIN!==null && this.threadId===MAIN) L('< '+off(m.base.add(o))+' r='+r); }
                  }); }catch(e){}
                })(o);
              }
              L('hooks done');
            },5);
          }
          if(MODE == 'j2'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function off(a){ try{ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }catch(e){ return String(a); } }
            var t0=Date.now(), done=false;
            L('j2 enter');
            setInterval(function(){ if(done) return; var m=null; try{ m=Process.findModuleByName('libsupercell_brawlstars.so'); }catch(e){ L('mf '+e); }
              if(!m) return; done=true;
              [0x49967c].forEach(function(o){
                try{ Interceptor.attach(m.base.add(o),{onEnter:function(a){
                  L('BLX @0x'+o.toString(16)+' r2='+off(this.context.r2)+' r0='+a[0]+' r1='+a[1]+' bt='+Thread.backtrace(this.context,Backtracer.FUZZY).slice(0,10).map(off).join(' < '));
                }}); L('h 0x'+o.toString(16)); }catch(e){ L('f '+e); }
              });
            },5);
            setInterval(function(){ L('hb +'+(Date.now()-t0)); },2000);
          }
          if(MODE == 'mlb'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function off(a){ try{ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }catch(e){ return String(a); } }
            var t0=Date.now(), done=false, seen={};
            L('pid='+Process.id);
            setInterval(function(){ if(done) return; var m=null; try{ m=Process.findModuleByName('libsupercell_brawlstars.so'); }catch(e){} if(!m) return; done=true;
              try{ Interceptor.attach(m.base.add(0x499a70),{onEnter:function(a){
                if(Date.now()-t0<5000) return;
                var t=this.threadId.toString(); if(seen[t]) return; seen[t]=1;
                L('ML tid='+t+(t==String(Process.id)?' MAIN':'')+' mtx='+a[0]+' bt='+Thread.backtrace(this.context,Backtracer.FUZZY).slice(0,16).map(off).join(' < '));
              }}); L('h mlb'); }catch(e){ L('f mlb '+e); }
            },50);
            setInterval(function(){ L('hb +'+(Date.now()-t0)+' seen='+Object.keys(seen).length); },2000);
          }
          if(MODE == 'ml'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function off(a){ try{ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }catch(e){ return String(a); } }
            var t0=Date.now(), done=false, n=0;
            setInterval(function(){ if(done) return; var m=null; try{ m=Process.findModuleByName('libsupercell_brawlstars.so'); }catch(e){} if(!m) return; done=true;
              try{ Interceptor.attach(m.base.add(0x499a70),{onEnter:function(a){
                if(Date.now()-t0<5000) return; if(n>60) return; n++;
                L('ML tid='+this.threadId+' mtx='+a[0]+' +'+(Date.now()-t0)+' bt='+Thread.backtrace(this.context,Backtracer.FUZZY).slice(0,14).map(off).join(' < '));
              }}); L('h ml'); }catch(e){ L('f ml '+e); }
            },50);
            setInterval(function(){ L('hb +'+(Date.now()-t0)+' n='+n); },2000);
          }
          if(MODE == 'pc'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function off(a){ try{ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }catch(e){ return String(a); } }
            var t0=Date.now(), done=false;
            setInterval(function(){ if(done) return; if(Date.now()-t0<6000) return; done=true;
              var pid=Process.id;
              [pid].forEach(function(tid){
                var st=''; try{ st=File.readAllText('/proc/'+pid+'/stat'); }catch(e){ L('rd err '+e); return; }
                var rp=st.lastIndexOf(')'); var f=st.slice(rp+2).split(' ');
                var pc=parseInt(f[27],16), sp=parseInt(f[26],16), kst=parseInt(f[28],16);
                L('main state='+f[0]+' st='+f[2]+' pc='+(pc?off(ptr(pc)):'0')+' sp=0x'+sp.toString(16)+' kst=0x'+kst.toString(16));
                if(pc){ try{ var m=Process.findModuleByAddress(ptr(pc)); if(m){ var d=ptr(pc).sub(24).readByteArray(64); L('bytes@-24='+Array.from(new Uint8Array(d)).map(function(b){return ('0'+b.toString(16)).slice(-2);}).join(' ')); } }catch(e){ L('byterr '+e); } }
              });
            },200);
            setInterval(function(){ L('hb +'+(Date.now()-t0)); },2000);
          }
          if(MODE == 'qa'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function off(a){ try{ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }catch(e){ return String(a); } }
            function rd(p){ try{ return File.readAllText(p); }catch(e){ return ''; } }
            var t0=Date.now(), done=false;
            setInterval(function(){ if(done) return; if(Date.now()-t0<6000) return; done=true;
              var m=null; try{ m=Process.findModuleByName('libsupercell_brawlstars.so'); }catch(e){}
              var pid=Process.id;
              try{
                Java.performNow(function(){
                  var T=Java.use('java.lang.Thread');
                  var arr=T.getAllStackTraces().keySet().toArray();
                  L('nth='+arr.length);
                  for(var i=0;i<arr.length;i++){
                    var th=arr[i]; var nm=String(th); var tid='';
                    try{ tid=String(th.getId()); }catch(e){ tid='id:'+e; }
                    if(!tid || /id:/.test(tid)){ try{ tid=String(th.getId.call(th)); }catch(e2){ tid='id2:'+e2; } }
                    var st=rd('/proc/'+pid+'/task/'+tid+'/stat');
                    var tail=st.lastIndexOf(')')>=0?st.slice(st.lastIndexOf(')')+2).split(' '):[];
                    var pc=tail[27], state=tail[0];
                    var pcn=null; try{ pcn=ptr(parseInt(pc,16)); }catch(e){}
                    var inM=false; if(pcn&&m){ try{ inM=pcn.compare(m.base)>=0&&pcn.compare(m.base.add(m.size))<0; }catch(e){} }
                    L('T '+tid+' '+nm+' '+state+' pc='+(pcn?off(pcn):pc)+' slen='+st.length+(inM?' INLIB':''));
                  }
                });
              }catch(e){ L('dump fail '+e); }
            },200);
            setInterval(function(){ L('hb +'+(Date.now()-t0)); },2000);
          }
          if(MODE == 'ab'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function off(a){ try{ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }catch(e){ return String(a); } }
            var t0=Date.now(), done=false;
            setInterval(function(){ if(done) return; var m=null; try{ m=Process.findModuleByName('libsupercell_brawlstars.so'); }catch(e){} if(!m) return; done=true;
              try{ Interceptor.attach(m.base.add(0x499860),{onEnter:function(a){
                L('AB +'+(Date.now()-t0)+' ra='+off(this.returnAddress)+' bt='+Thread.backtrace(this.context,Backtracer.ACCURATE).slice(0,12).map(off).join(' < '));
              }}); L('h ab'); }catch(e){ L('f ab '+e); }
            },50);
            setInterval(function(){ L('hb +'+(Date.now()-t0)); },2000);
          }
          if(MODE == 'tt'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            L('load pid='+Process.id);
            try{ L('thr0='+Process.enumerateThreads().length); }catch(e){ L('thr0 err '+e); }
            try{ L('st='+File.readAllText('/proc/'+Process.id+'/stat').slice(0,50)); }catch(e){ L('st err '+e); }
            try{ L('st2='+File.readAllText('/proc/self/stat').slice(0,50)); }catch(e){ L('st2 err '+e); }
            setInterval(function(){
              try{ var n=Process.enumerateThreads().length; L('thr='+n); }catch(e){ L('thr err '+e); }
              try{ var d=File.readAllText('/proc/'+Process.id+'/stat'); L('slen='+d.length); }catch(e){ L('serr '+e); }
            },2500);
          }
          if(MODE == 'py'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function off(a){ try{ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }catch(e){ return String(a); } }
            function rd(p){ try{ return File.readAllText(p); }catch(e){ return ''; } }
            var t0=Date.now(), done=false;
            setInterval(function(){ if(done) return; if(Date.now()-t0<6000) return; done=true;
              var m=null; try{ m=Process.findModuleByName('libsupercell_brawlstars.so'); }catch(e){}
              var pid=Process.id; try{ L('cmdline='+File.readAllText('/proc/'+pid+'/cmdline')); }catch(e){ L('cmderr '+e); }
              var tids=[];
              for(var i=1;i<400;i++){ var rr=rd('/proc/'+pid+'/task/'+i+'/stat'); if(rr) tids.push(String(i)); }
              L('pid='+pid+' nthreads='+tids.length);
              tids.forEach(function(tid){
                var st=rd('/proc/'+pid+'/task/'+tid+'/stat');
                var rp=st.lastIndexOf(')'); var f=st.slice(rp+2).split(' ');
                var state=f[0], pc=f[27];
                var wch=rd('/proc/'+pid+'/task/'+tid+'/wchan').trim();
                var pcn=null; try{ pcn=ptr(parseInt(pc,16)); }catch(e){}
                var inM=false; if(pcn && m){ try{ inM = pcn.compare(m.base)>=0 && pcn.compare(m.base.add(m.size))<0; }catch(e){} }
                L('T '+tid+' '+state+' pc='+(pcn?off(pcn):pc)+' wchan='+wch+(inM?' INLIB':''));
              });
            },200);
            setInterval(function(){ L('hb +'+(Date.now()-t0)); },2000);
          }
          if(MODE == 'px'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function off(a){ try{ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }catch(e){ return String(a); } }
            function rd(p){ try{ return File.readAllText(p); }catch(e){ return ''; } }
            var t0=Date.now(), done=false;
            setInterval(function(){ if(done) return; if(Date.now()-t0<6000) return; done=true;
              var m=null; try{ m=Process.findModuleByName('libsupercell_brawlstars.so'); }catch(e){}
              var tids=[];
              try{ L('selfstat='+File.readAllText('/proc/self/stat').slice(0,60)); }catch(e){ L('selfstat err '+e); }
              try{ L('pidstat='+File.readAllText('/proc/'+Process.id+'/stat').slice(0,40)); }catch(e){ L('pidstat err '+e); }
              try{ var bb=File.readAllBytes('/proc/'+Process.id+'/task'); L('taskdir bytes='+bb.length); }catch(e){ L('taskdir err '+e); }
              for(var i=1;i<300;i++){ var rr=rd('/proc/self/task/'+i+'/stat'); if(rr) tids.push(String(i)); }
              L('nthreads='+tids.length);
              tids.forEach(function(tid){
                var st=rd('/proc/self/task/'+tid+'/stat');
                if(!st){ L(tid+' nostat'); return; }
                var rp=st.lastIndexOf(')'); var f=st.slice(rp+2).split(' ');
                var state=f[0], sp=f[26], pc=f[27];
                var wch=rd('/proc/self/task/'+tid+'/wchan').trim();
                var sysc=rd('/proc/self/task/'+tid+'/syscall').trim();
                var pcn=null; try{ pcn=ptr(parseInt(pc,16)); }catch(e){}
                var inM=false; if(pcn && m){ try{ inM = pcn.compare(m.base)>=0 && pcn.compare(m.base.add(m.size))<0; }catch(e){} }
                L('T '+tid+' '+state+' pc='+(pcn?off(pcn):pc)+' sp='+sp+' wchan='+wch+' sys='+sysc.slice(0,40)+(inM?' INLIB':''));
              });
            },200);
            setInterval(function(){ L('hb +'+(Date.now()-t0)); },2000);
          }
          if(MODE == 'mt'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function off(a){ try{ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }catch(e){ return String(a); } }
            var t0=Date.now(), done=false;
            setInterval(function(){ if(done) return; if(Date.now()-t0<6000) return; done=true;
              var m=null; try{ m=Process.findModuleByName('libsupercell_brawlstars.so'); }catch(e){ L('mf '+e); }
              if(!m){ L('nomod'); return; }
              var ths=null; try{ ths=Process.enumerateThreads(); L('ths='+ths.length); }catch(e){ L('enum err '+e); return; }
              ths.forEach(function(t){
                var pc=null; try{ pc=t.context.pc; }catch(e){}
                if(!pc) return;
                var inM=false; try{ inM = pc.compare(m.base)>=0 && pc.compare(m.base.add(m.size))<0; }catch(e){}
                L('T id='+t.id+' state='+t.state+' pc='+off(pc)+(inM?' INLIB':''));
                if(inM){ try{ L('  bt='+Thread.backtrace(t.context,Backtracer.ACCURATE).slice(0,18).map(off).join(' < ')); }catch(e){ L('  bterr '+e); } }
              });
            },200);
            setInterval(function(){ L('hb +'+(Date.now()-t0)); },2000);
          }
          if(MODE == 'qs'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            var t0=Date.now(), sent=false;
            function dumpAt(tag){
              try{ Java.performNow(function(){
                var Lo=Java.use('android.os.Looper');
                var mt=Lo.getMainLooper().getThread();
                L(tag+' main state='+mt.getState());
                var arr=mt.getStackTrace();
                for(var i=0;i<arr.length && i<20;i++) L(tag+'   '+arr[i].toString());
              }); }catch(e){ L(tag+' dump fail '+e); }
            }
            setInterval(function(){ if(sent) return; if(Date.now()-t0<7000) return; sent=true; dumpAt('S7'); L('dumped'); },200);
            setInterval(function(){ L('hb +'+(Date.now()-t0)); },2000);
          }
          if(MODE == 'qd'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            var t0=Date.now(), sent=false;
            setInterval(function(){ if(sent) return; if(Date.now()-t0<7000) return; sent=true;
              try{ Java.performNow(function(){ var ok=Java.use('android.os.Process').sendSignal(Java.use('android.os.Process').myPid(), 3); L('quit sent '+ok); }); }catch(e){ L('qerr '+e); }
            },200);
            setInterval(function(){ L('hb +'+(Date.now()-t0)); },2000);
          }
          if(MODE == 'ex4'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function off(a){ try{ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }catch(e){ return String(a); } }
            var t0=Date.now(), done=false;
            function mk(nm,addr){ try{ Interceptor.attach(addr,{onEnter:function(a){
              L('X '+nm+' r0='+a[0]+' +'+(Date.now()-t0)+' bt='+Thread.backtrace(this.context,Backtracer.FUZZY).slice(0,16).map(off).join(' < '));
              try{ Thread.sleep(1.5); }catch(e){}
            }}); L('h '+nm); }catch(e){ L('f '+nm+' '+e); } }
            setInterval(function(){ if(done) return; var m=null; try{ m=Process.findModuleByName('libsupercell_brawlstars.so'); }catch(e){} if(!m) return; done=true;
              mk('stub_exit_group', m.base.add(0x456650));
              ['exit','_exit','abort','raise','kill','tgkill','killpg'].forEach(function(n){
                var f=Module.findExportByName(null,n); if(f) mk(n+'@libc', f); else L('miss '+n);
              });
            },50);
            setInterval(function(){ L('hb +'+(Date.now()-t0)); },3000);
          }
          if(MODE == 'js2'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            var t0=Date.now();
            function st(){ try{ return Java.use('android.util.Log').getStackTraceString(Java.use('java.lang.Throwable').$new()); }catch(e){ return ' sterr '+e; } }
            try{ Java.performNow(function(){
              L('js2 ready');
              try{ var R=Java.use('java.lang.Runtime');
                R.exit.implementation=function(a){ L('J Runtime.exit('+a+') +'+(Date.now()-t0)+st()); return this.exit(a); };
                L('h Runtime.exit'); }catch(e){ L('f Runtime.exit '+e); }
              try{ var G=Java.use('com.supercell.titan.GameApp');
                G.killGame.implementation=function(){ L('J killGame +'+(Date.now()-t0)+st()); return this.killGame(); };
                L('h killGame'); }catch(e){ L('f killGame '+e); }
              try{ var PR=Java.use('android.os.Process');
                PR.killProcess.implementation=function(a){ L('J killProcess('+a+') +'+(Date.now()-t0)+st()); return this.killProcess(a); };
                L('h killProcess'); }catch(e){ L('f killProcess '+e); }
              try{ var T=Java.use('java.lang.Thread'); var D=Java.use('java.lang.Thread$UncaughtExceptionHandler');
                L('ok'); }catch(e){ L('f thread '+e); }
            }); }catch(e){ L('perform fail '+e); }
            setInterval(function(){ L('hb +'+(Date.now()-t0)); },3000);
          }
          if(MODE == 'ex3'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function off(a){ try{ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }catch(e){ return String(a); } }
            var t0=Date.now(), done=false;
            L('ex3 entered');
            ['/data/data/com.supercell.brawlstars/cache','/data/local/tmp'].forEach(function(dir){ try{ var f=new File(dir+'/hook.log','a'); f.write('probe-'+dir+'\n'); f.flush(); f.close(); }catch(e){} });
            setInterval(function(){ if(done) return; var m=null; try{ m=Process.findModuleByName('libsupercell_brawlstars.so'); }catch(e){} if(!m){ if(Date.now()-t0>4000) L('nomod'); return; } done=true; L('mod '+m.base);
              try{ Interceptor.attach(m.base.add(0x456650),{onEnter:function(a){
                L('STUB exit_group r0='+a[0]+' +'+(Date.now()-t0)+' bt='+Thread.backtrace(this.context,Backtracer.FUZZY).slice(0,14).map(off).join(' < '));
              }}); L('h stub'); }catch(e){ L('f stub '+e); }
              ['exit','_exit','exit_group','kill','tgkill','abort','raise','killpg'].forEach(function(n){
                try{ var f=Module.findExportByName(null,n); if(!f){ L('miss '+n); return; }
                  Interceptor.attach(f,{onEnter:function(a){
                    L('LIB '+n+' r0='+a[0]+' r1='+a[1]+' +'+(Date.now()-t0)+' bt='+Thread.backtrace(this.context,Backtracer.FUZZY).slice(0,14).map(off).join(' < '));
                  }}); L('h '+n+' @'+off(f)); }catch(e){ L('f '+n+' '+e); }
              });
            },50);
            setInterval(function(){ L('hb +'+(Date.now()-t0)); },3000);
          }
          if(MODE == 'sx'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function off(a){ try{ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }catch(e){ return String(a); } }
            var t0=Date.now(), done=false;
            setInterval(function(){ if(done) return; var m=null; try{ m=Process.findModuleByName('libsupercell_brawlstars.so'); }catch(e){} if(!m) return; done=true;
              try{ Interceptor.attach(m.base.add(0x499ac0),{onEnter:function(a){
                L('PC r0(task)='+a[0]+' r1='+a[1]+' start='+off(a[2])+' arg='+a[3]+' bt='+Thread.backtrace(this.context,Backtracer.FUZZY).slice(0,10).map(off).join(' < '));
              }}); L('h pc'); }catch(e){ L('f pc '+e); }
              try{ Interceptor.attach(m.base.add(0x499bc0),{onEnter:function(a){
                var nr=a[0].toInt32();
                this.nr=nr;
                if(nr===248||nr===1||nr===37||nr===38||nr===162||nr===263||nr===20){
                  L('SC nr='+nr+' a1='+a[1]+' a2='+a[2]+' +'+(Date.now()-t0)+' bt='+Thread.backtrace(this.context,Backtracer.FUZZY).slice(0,12).map(off).join(' < '));
                }
              }}); L('h sc'); }catch(e){ L('f sc '+e); }
            },50);
            setInterval(function(){ L('hb +'+(Date.now()-t0)); },3000);
          }
          if(MODE == 'ex2'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function off(a){ try{ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }catch(e){ return String(a); } }
            var t0=Date.now();
            ['exit','_exit','exit_group','kill','killpg','abort'].forEach(function(n){
              try{ var f=E(n); if(f) Interceptor.attach(f,{onEnter:function(a){ L('X '+n+' +'+(Date.now()-t0)+' a0='+a[0]+' bt='+Thread.backtrace(this.context,Backtracer.FUZZY).slice(0,14).map(off).join(' < ')); }}); L('h '+n); }catch(e){ L('f '+n+' '+e); }
            });
            setInterval(function(){ L('hb +'+(Date.now()-t0)); },3000);
          }
          if(MODE == 'sys2'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function off(a){ try{ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }catch(e){ return String(a); } }
            var t0=Date.now(), done=false;
            setInterval(function(){ if(done) return; var m=null; try{ m=Process.findModuleByName('libsupercell_brawlstars.so'); }catch(e){} if(!m) return; done=true;
              [['abort',0x499860],['killpg',0x499ba0],['syscall',0x499bc0],['raise',0x499c90]].forEach(function(v){
                try{ Interceptor.attach(m.base.add(v[1]),{onEnter:function(a){
                  L('V '+v[0]+' +'+(Date.now()-t0)+' a0='+a[0]+' a1='+a[1]+' a2='+a[2]+' bt='+Thread.backtrace(this.context,Backtracer.FUZZY).slice(0,12).map(off).join(' < '));
                }}); L('h '+v[0]); }catch(e){ L('f '+v[0]+' '+e); }
              });
            },50);
            setInterval(function(){ L('hb +'+(Date.now()-t0)); },3000);
          }
          if(MODE == 'js'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            L('block js entered avail='+Java.available); console.log('block js entered');
            function go(){
              L('js ready');
              try{
                var P2=Java.use('android.os.Process');
                P2.sendSignal.implementation=function(a,b){
                  L('SEND pid='+a+' sig='+b+' from '+this.__class__);
                  try{ L(' jstack\n'+Java.use('android.util.Log').getStackTraceString(Java.use('java.lang.Throwable').$new())); }catch(e){ L(' jst '+e); }
                  return this.sendSignal(a,b);
                };
                L('h sendSignal');
              }catch(e){ L('f sendSignal '+e); }
              try{
                var R=Java.use('java.lang.Runtime');
                R.exit.implementation=function(a){ L('RUNTIME.exit '+a); try{ L(' jstack'+Java.use('android.util.Log').getStackTraceString(Java.use('java.lang.Throwable').$new())); }catch(e){} return this.exit(a); };
                L('h exit');
              }catch(e){ L('f exit '+e); }
              try{
                var PR=Java.use('android.os.Process');
                PR.killProcess.implementation=function(a){ L('KILLPROC '+a); try{ L(' jstack'+Java.use('android.util.Log').getStackTraceString(Java.use('java.lang.Throwable').$new())); }catch(e){} return this.killProcess(a); };
              }catch(e){ L('f killProcess '+e); }
            }
            var tried=false;
            setInterval(function(){ if(tried) return; try{ if(Java.available){ tried=true; Java.performNow(go); console.log('performNow returned'); L('now returned'); } }catch(e){ L('perform fail '+e); console.log('perform fail '+e); } },100);
            setInterval(function(){ L('hb avail='+Java.available); },2000);
          }
          if(MODE == 'vn'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function off(a){ try{ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }catch(e){ return String(a); } }
            var EX={};
            ['libc.so','libdl.so','libm.so','liblog.so','libz.so'].forEach(function(n){
              try{ var mm=Process.getModuleByName(n); mm.enumerateExports().forEach(function(e){ EX[e.address.toString()]=e.name+'@'+n; }); }catch(e){}
            });
            function name(a){ return EX[a.toString()]||off(a); }
            var t0=Date.now(), done=false, skipped=0;
            setInterval(function(){ if(done) return; var m=null; try{ m=Process.findModuleByName('libsupercell_brawlstars.so'); }catch(e){} if(!m) return; done=true;
              var n=0;
              for(var o=0x499820; o<0x499cc0; o+=16){
                try{
                  var b=new Uint8Array(m.base.add(o).readByteArray(16));
                  if(b[0]!=0x00||b[1]!=0xc6) continue;
                  var ip=(m.base.add(o).toUInt32()+8)|0;
                  var imm=(b[4]|(b[5]<<8)|(b[6]<<16)|(b[7]<<24))>>>0;
                  var rot=((imm>>>8)&0xf)*2; var val=imm&0xff;
                  var add=val!==0?(((val>>>rot)|(val<<(32-rot)))>>>0):0;
                  ip=(ip+add)>>>0;
                  var ldr=(b[8]|(b[9]<<8)|(b[10]<<16)|(b[11]<<24))>>>0;
                  var laddr=(ip+(ldr&0xfff))>>>0;
                  var t=ptr(laddr).readPointer();
                  var nm=name(t);
                  L('V +0x'+o.toString(16)+' -> '+nm);
                  if(/^(kill|tgkill|exit|_exit|exit_group|syscall|abort|pthread_exit)@/.test(nm)){
                    (function(oo,nm2){
                      try{ Interceptor.attach(m.base.add(oo),{onEnter:function(a){
                        L('HIT '+nm2+' +'+(Date.now()-t0)+' r0='+a[0]+' r1='+a[1]+' bt='+Thread.backtrace(this.context,Backtracer.FUZZY).slice(0,12).map(off).join(' < '));
                        skipped++;
                      }}); L('hook @0x'+oo.toString(16)+' '+nm2); }catch(e){ L('hookerr '+nm2+' '+e); }
                    })(o,nm);
                  }
                  n++;
                }catch(e){}
              }
              L('vn total '+n);
            },60);
            setInterval(function(){ L('hb +'+(Date.now()-t0)+' hits='+skipped); },1500);
          }
          if(MODE == 'ven'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function off(a){ try{ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }catch(e){ return String(a); } }
            var t0=Date.now(), done=false;
            setInterval(function(){ if(done) return; var m=null; try{ m=Process.findModuleByName('libsupercell_brawlstars.so'); }catch(e){} if(!m) return; done=true;
              var n=0;
              for(var o=0x499820; o<0x499cc0; o+=16){
                try{
                  var b=new Uint8Array(m.base.add(o).readByteArray(16));
                  if(b[0]!=0x00||b[1]!=0xc6) continue;
                  var ip=(m.base.add(o).toUInt32()+8)|0;
                  var imm=(b[4]|(b[5]<<8)|(b[6]<<16)|(b[7]<<24))>>>0;
                  var rot=((imm>>>8)&0xf)*2; var val=imm&0xff;
                  var add=val!==0?(((val>>>rot)|(val<<(32-rot)))>>>0):0;
                  ip=(ip+add)>>>0;
                  var ldr=(b[8]|(b[9]<<8)|(b[10]<<16)|(b[11]<<24))>>>0;
                  var loff=(ldr&0xfff);
                  var laddr=(ip+loff)>>>0;
                  var tgt='?'; try{ tgt=off(ptr(laddr).readPointer()); }catch(e){ tgt='unread'; }
                  L('V +0x'+o.toString(16)+' slot=0x'+laddr.toString(16)+' -> '+tgt);
                  n++;
                }catch(e){}
              }
              L('ventotal '+n);
            },60);
            setInterval(function(){ L('hb +'+(Date.now()-t0)); },2000);
          }
          if(MODE == 'kp2'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function off(a){ try{ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }catch(e){ return String(a); } }
            var t0=Date.now(), n=0, skipped=0;
            function mk(nm){
              try{
                var f=E(nm); if(!f) return;
                Interceptor.replace(f, new NativeCallback(function(a,b,c){
                  var acc=Thread.backtrace(null,Backtracer.ACCURATE).slice(1,3).map(off).join(' < ');
                  var fz=Thread.backtrace(null,Backtracer.FUZZY).slice(1,9).map(off).join(' < ');
                  var fromlib=(acc.indexOf('libsupercell')>=0)||(fz.indexOf('libsupercell')>=0);
                  if(n++<40) L('K '+nm+' pid='+a+' sig='+b+' fromlib='+fromlib+' +'+(Date.now()-t0)+' acc='+acc+' fz='+fz);
                  if(fromlib || a==Process.id){ skipped++; return 0; }
                  return f(a,b,c);
                },'int',['int','int','int']));
                L('h '+nm);
              }catch(e){ L('f '+nm+' '+e); }
            }
            mk('kill'); mk('tgkill'); mk('exit'); mk('_exit');
            setInterval(function(){ L('hb +'+(Date.now()-t0)+' skipped='+skipped); },2000);
          }
          if(MODE == 'c5'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function off(a){ try{ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }catch(e){ return String(a); } }
            function hx(p,n){ try{ var u=new Uint8Array(ptr(p).readByteArray(n)); var h=''; for(var i=0;i<u.length;i++) h+=('0'+u[i].toString(16)).slice(-2); return h; }catch(e){ return '?' } }
            var t0=Date.now(), n=0;
            var TGT=[0x30,0x82,0x02,0xca,0x30,0x82,0x01,0xb2];
            var hooked=false;
            setInterval(function(){ if(hooked) return; var m=null; try{ m=Process.findModuleByName('libsupercell_brawlstars.so'); }catch(e){} if(!m) return; hooked=true;
              try{ Interceptor.attach(m.base.add(0x13c59c).or(1),{onEnter:function(a){
                if(++n>30) return;
                var r0=a[0], r1=a[1], r2=a[2];
                L('C5 r0='+r0+' r1='+r1+' r2='+r2+' tid='+Process.getCurrentThreadId());
                var b1=null,b2=null; try{ b1=ptr(r0).readPointer(); }catch(e){}
                if(b1){ try{ b2=ptr(b1).readPointer(); }catch(e){} }
                L('  [r0]='+b1+' [[r0]]='+b2);
                L('  d0 '+hx(r0,0x30)); if(b1) L('  d1 '+hx(b1,0x40)); if(b2) L('  d2 '+hx(b2,0x40));
                L('  bt '+Thread.backtrace(this.context,Backtracer.FUZZY).slice(0,10).map(off).join(' < '));
              }}); L('h c59c'); }catch(e){ L('f '+e); }
              try{
                var ranges=Process.enumerateRanges('rw-'); var hits=[];
                ranges.forEach(function(r){
                  if(r.size>0x2000000) return;
                  try{ var u=new Uint8Array(r.base.readByteArray(Math.min(r.size,0x100000)));
                    for(var i=0;i+8<=u.length;i++){ if(u[i]==TGT[0]&&u[i+1]==TGT[1]&&u[i+2]==TGT[2]&&u[i+3]==TGT[3]&&u[i+4]==TGT[4]) { hits.push(r.base.add(i)+' '+hx(r.base.add(i),24)); if(hits.length>6) return; } }
                  }catch(e){}
                });
                L('CERTHITS '+hits.length); hits.forEach(function(h){ L('  hit '+h); });
              }catch(e){ L('scan fail '+e); }
            },60);
            setInterval(function(){ L('hb +'+(Date.now()-t0)); },2000);
          }
          if(MODE == 'mc'){
            var k=0;
            ['memcmp','strcmp','strncmp','bcmp','strncmp'].forEach(function(n){
              var e=E(n); if(!e) return;
              Interceptor.attach(e,{ onEnter:function(a){
                var m=Process.findModuleByAddress(this.returnAddress);
                if(!m||!/supercell|libg/.test(m.name)) return;
                var ln=a[2].toInt32(); if(ln<8||ln>80) return;
                if(k++>50) return;
                var A='',B='';
                try{ A=Array.from(new Uint8Array(a[0].readByteArray(Math.min(ln,48)))).map(function(x){return ('0'+x.toString(16)).slice(-2);}).join(''); }catch(e){}
                try{ B=Array.from(new Uint8Array(a[1].readByteArray(Math.min(ln,48)))).map(function(x){return ('0'+x.toString(16)).slice(-2);}).join(''); }catch(e){}
                console.log('MC '+n+' n='+ln+' in='+this.returnAddress.sub(m.base)+' A='+A+' B='+B+' @@ '+bt(this.context));
              }});
            });
            setInterval(function(){ console.log('hb '+k); }, 500);
          }
          if(MODE == 'p2'){
            var pg=E('__system_property_get');
            if(pg) Interceptor.attach(pg,{onEnter:function(a){
              var m=Process.findModuleByAddress(this.returnAddress);
              var code='?'; try{ code=Array.from(new Uint8Array(this.returnAddress.readByteArray(16))).map(function(x){return ('0'+x.toString(16)).slice(-2);}).join(''); }catch(e){}
              console.log('PROP '+sx(a[0])+' ra='+this.returnAddress+' ('+(m?m.name+'!0x'+this.returnAddress.sub(m.base).toString(16):'anon')+') code='+code);
            }});
            ['memcmp','__aeabi_memcmp','__memcmp_a15','bcmp','strcmp','strncmp','__aeabi_strncmp'].forEach(function(n){
              var e=E(n); if(!e){ console.log('noh '+n); return; }
              Interceptor.attach(e,{onEnter:function(a){
                var m=Process.findModuleByAddress(this.returnAddress);
                var nm=m?m.name:''; if(!/supercell|libg/.test(nm)) return;
                var ln=a[2].toInt32(); if(ln<6) return;
                var A='',B=''; try{A=a[0].readCString().slice(0,60);}catch(e){} try{B=a[1].readCString().slice(0,60);}catch(e){}
                console.log('CMP '+n+' n='+ln+' A='+JSON.stringify(A)+' B='+JSON.stringify(B)+' @@ '+bt(this.context));
              }});
            });
            setInterval(function(){console.log('hb');},500);
          }
          if(MODE == 'du'){
            var done=false;
            var pg=E('__system_property_get');
            if(pg) Interceptor.attach(pg,{onEnter:function(a){
              if(done) return;
              var m=Process.findModuleByAddress(this.returnAddress);
              if(!m||!/supercell/.test(m.name)) return;
              done=true;
              var f=null;
              try{ f=new File('/data/data/com.supercell.brawlstars/cache/sc_dump.bin','wb'); }catch(e){ console.log('open fail '+e); return; }
              var start=m.base.add(0x1e0000), total=0x40000, cur=0, chunk=0x8000;
              while(cur<total){
                try{ f.write(start.add(cur).readByteArray(Math.min(chunk,total-cur))); }catch(e){ console.log('wr fail at '+cur); break; }
                cur+=chunk;
              }
              try{ f.flush(); f.close(); }catch(e){ console.log('close fail '+e); }
              console.log('DUMPED '+cur+' of '+total+' base='+m.base);
            }});
            setInterval(function(){console.log('hb');},500);
          }
          if(MODE == 'kill'){
            ['kill','tgkill','_exit','exit','syscall'].forEach(function(n){
              var e=E(n); if(!e){ console.log('noh '+n); return; }
              Interceptor.attach(e,{onEnter:function(a){
                var m=Process.findModuleByAddress(this.returnAddress);
                console.log('K '+n+' a0='+a[0]+' a1='+a[1]+' from '+(m?m.name+'!0x'+this.returnAddress.sub(m.base).toString(16):this.returnAddress)+' @@ '+bt(this.context));
              }});
            });
            setInterval(function(){console.log('hb');},300);
          }
          if(MODE == 'sk'){
            var N={1:'exit',37:'kill',248:'exit_group',268:'tgkill',269:'tkill',2:'fork',248:'exit_group',114:'wait4',7:'setuid',20:'getpid',241:'sched_yield',175:'rt_sigreturn',67:'sigaction',126:'sigprocmask',6:'close',5:'open'};
            var e=E('syscall'); var c=0;
            if(e) Interceptor.attach(e,{onEnter:function(a){
              var n=a[0].toInt32(); var nm=N[n]||'';
              if(/^(exit|kill|tgkill|tkill|exit_group|rt_sigreturn|sigaction|sigprocmask|fork|wait4|setuid)$/.test(nm)){
                var m=Process.findModuleByAddress(this.returnAddress);
                console.log('SK '+n+' '+nm+' a1='+a[1]+' from '+(m?m.name+'!0x'+this.returnAddress.sub(m.base).toString(16):this.returnAddress)+' @@ '+bt(this.context));
              } else if(c++<120){ console.log('S '+n+' '+nm); }
            }});
            setInterval(function(){console.log('hb');},300);
          }
          if(MODE == 'tg'){
            ['tgkill','raise'].forEach(function(n){
              var e=E(n); console.log('hook '+n+' = '+e);
              if(!e) return;
              Interceptor.attach(e,{onEnter:function(a){
                var m=Process.findModuleByAddress(this.returnAddress);
                console.log('TG '+n+' a0='+a[0]+' a1='+a[1]+' a2='+a[2]+' from '+(m?m.name+'!0x'+this.returnAddress.sub(m.base).toString(16):this.returnAddress)+' @@ '+bt(this.context));
              }});
            });
            setTimeout(function(){ console.log('=== 3s alive'); }, 3000);
            setInterval(function(){console.log('hb');},1000);
          }
          if(MODE == 's2'){
            var e=E('syscall'); console.log('syscall='+e);
            if(e) Interceptor.attach(e,{onEnter:function(a){
              var n=a[0].toInt32();
              if(n!=1&&n!=37&&n!=248&&n!=268&&n!=269&&n!=113) return;
              var m=Process.findModuleByAddress(this.returnAddress);
              console.log('SYS '+n+' a1='+a[1]+' a2='+a[2]+' from '+(m?m.name+'!0x'+this.returnAddress.sub(m.base).toString(16):this.returnAddress)+' @@ '+bt(this.context));
            }});
            setInterval(function(){console.log('hb');},1000);
          }
          if(MODE == 'kk'){
            var e=E('kill'); console.log('kill='+e);
            if(e) Interceptor.attach(e,{onEnter:function(a){
              var m=Process.findModuleByAddress(this.returnAddress);
              console.log('KILL pid='+a[0]+' sig='+a[1]+' from '+(m?m.name+'!0x'+this.returnAddress.sub(m.base).toString(16):this.returnAddress)+' @@ '+bt(this.context));
            }});
            setInterval(function(){console.log('hb');},1000);
          }
          if(MODE == 'za'){
            setTimeout(function(){
              Java.perform(function(){
                try{
                  var z=Java.use('tlb.z');
                  z.a.overload('java.lang.String').implementation=function(a){
                    console.log('ZA code='+a+' bt='+Thread.backtrace(null, Backtracer.FUZZY).map(function(x){var m=Process.findModuleByAddress(x);return m?m.name+'!0x'+x.sub(m.base).toString(16):String(x);}).join(' < '));
                  };
                  console.log('za hooked');
                }catch(e){ console.log('za fail '+e); }
              });
            }, 300);
            setInterval(function(){console.log('hb');},1000);
          }
          if(MODE == 'fl'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function bts(c){ try{ return Thread.backtrace(c, Backtracer.FUZZY).map(function(x){var m=Process.findModuleByAddress(x);return m?m.name+'!0x'+x.sub(m.base).toString(16):String(x);}).join(' < '); }catch(e){ return 'nobt'; } }
            L('=== fl start');
            ['kill','tgkill','exit','_exit','abort','raise'].forEach(function(n){
              var e=E(n); L('hook '+n+'='+e);
              if(!e) return;
              Interceptor.attach(e,{onEnter:function(a){ var m=Process.findModuleByAddress(this.returnAddress); L('CALL '+n+' a0='+a[0]+' a1='+a[1]+' from '+(m?m.name+'!0x'+this.returnAddress.sub(m.base).toString(16):this.returnAddress)+' bt '+bts(this.context)); }});
            });
            var sc=E('syscall');
            if(sc) Interceptor.attach(sc,{onEnter:function(a){ var n=a[0].toInt32(); if([1,37,248,268,269,113].indexOf(n)<0) return; var m=Process.findModuleByAddress(this.returnAddress); L('SYS '+n+' a1='+a[1]+' from '+(m?m.name+'!0x'+this.returnAddress.sub(m.base).toString(16):this.returnAddress)+' bt '+bts(this.context)); }});
            setTimeout(function(){
              Java.perform(function(){
                try{ Java.use('tlb.z').a.overload('java.lang.String').implementation=function(a){ L('ZACODE '+a+' bt '+bts(null)); }; L('za ok'); }catch(e){ L('za fail '+e); }
              });
            }, 400);
            setInterval(function(){ L('hb'); }, 1000);
          }
          if(MODE == 'tk'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function where(a){ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }
            L('=== tk start');
            var m=Process.findModuleByName('libsupercell_brawlstars.so');
            L('mod '+(m?m.base:'null'));
            if(m){
              var p=m.base.add(0x34be72);
              L('hook '+p);
              Interceptor.attach(p,{onEnter:function(a){
                L('TK tgid='+a[0].toInt32()+' tid='+a[1].toInt32()+' sig='+a[2].toInt32()+' self='+Process.getCurrentThreadId());
                L('TK bt '+Thread.backtrace(this.context, Backtracer.FUZZY).map(where).join(' < '));
              },onLeave:function(r){ L('TK ret '+r); }});
            }
            ['tgkill','kill','exit','_exit','abort'].forEach(function(n){
              var e=E(n); if(!e) return;
              Interceptor.attach(e,{onEnter:function(a){ L('LIB '+n+' a0='+a[0]+' a1='+a[1]+' a2='+a[2]+' from '+where(this.returnAddress)); }});
            });
            var tries=0;
            var t=setInterval(function(){
              tries++;
              try{ Java.performNow(function(){ try{ Java.use('tlb.z'); Java.use('tlb.z').a.overload('java.lang.String').implementation=function(a){ L('ZACODE '+a+' bt '+Thread.backtrace(null, Backtracer.FUZZY).map(where).join(' < ')); }; L('za ok attempt='+tries); clearInterval(t);}catch(e){} }); }catch(e){}
              if(tries>60) clearInterval(t);
            }, 20);
            setInterval(function(){ L('hb'); }, 300);
          }
          if(MODE == 'tk2'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function where(a){ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }
            function comm(tid){ try{ var f=new File('/proc/self/task/'+tid+'/comm','r'); var s=f.readLine(); f.close(); return s; }catch(e){ return '?'; } }
            L('=== tk2');
            var iv=setInterval(function(){
              var m=Process.findModuleByName('libsupercell_brawlstars.so');
              if(!m) return;
              clearInterval(iv);
              L('mod '+m.base+' self='+Process.getCurrentThreadId()+' comm='+comm(Process.getCurrentThreadId()));
              Interceptor.attach(m.base.add(0x34be72),{onEnter:function(a){
                var tg=a[0].toInt32(), td=a[1].toInt32(), sg=a[2].toInt32();
                L('TK tgid='+tg+' tid='+td+' sig='+sg+' self='+Process.getCurrentThreadId()+' comm_self='+comm(Process.getCurrentThreadId())+' comm_tgt='+comm(td));
                L('TK bt '+Thread.backtrace(this.context, Backtracer.FUZZY).map(where).join(' < '));
              },onLeave:function(r){ L('TK ret '+r); }});
              L('hooked');
            }, 2);
            ['tgkill','kill','exit_group'].forEach(function(n){
              var e=E(n); if(!e) return;
              Interceptor.attach(e,{onEnter:function(a){ L('LIB '+n+' a0='+a[0]+' a1='+a[1]+' a2='+a[2]+' from '+where(this.returnAddress)); }});
            });
            setInterval(function(){ L('hb'); }, 300);
          }
          if(MODE == 'p3'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function where(a){ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }
            L('=== p3 nop 0x34be72');
            var iv=setInterval(function(){
              var m=Process.findModuleByName('libsupercell_brawlstars.so');
              if(!m) return;
              clearInterval(iv);
              var p=m.base.add(0x34be72);
              var old=Array.from(new Uint8Array(p.readByteArray(4)));
              L('old '+old.map(function(x){return ('0'+x.toString(16)).slice(-2);}).join(''));
              Memory.patchCode(p, 4, function(c){ c.writeU8(0x00); c.writeU8(0xBF); c.writeU8(0x00); c.writeU8(0xBF); });
              L('new '+Array.from(new Uint8Array(p.readByteArray(4))).map(function(x){return ('0'+x.toString(16)).slice(-2);}).join(''));
              ['tgkill','kill','exit_group'].forEach(function(n){ var e=E(n); if(!e) return;
                Interceptor.attach(e,{onEnter:function(a){ L('LIB '+n+' a0='+a[0]+' a1='+a[1]+' a2='+a[2]+' from '+where(this.returnAddress)); }}); });
              var t2=setInterval(function(){
                try{ Java.performNow(function(){ try{ Java.use('tlb.z').a.overload('java.lang.String').implementation=function(a){ L('ZACODE '+a); }; L('za ok'); clearInterval(t2);}catch(e){} }); }catch(e){}
              }, 50);
            }, 2);
            setInterval(function(){ L('hb'); }, 500);
          }
          if(MODE == 'p4'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function where(a){ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }
            function patch(){ var m=Process.findModuleByName('libsupercell_brawlstars.so'); if(!m){ L('no mod'); return; }
              var p=m.base.add(0x34be72); var old=Array.from(new Uint8Array(p.readByteArray(4)));
              L('old '+old.map(function(x){return ('0'+x.toString(16)).slice(-2);}).join(''));
              Memory.patchCode(p, 4, function(c){ c.writeU8(0x00); c.writeU8(0xBF); c.writeU8(0x00); c.writeU8(0xBF); });
              L('new '+Array.from(new Uint8Array(p.readByteArray(4))).map(function(x){return ('0'+x.toString(16)).slice(-2);}).join('')); }
            L('=== p4 dlopen-hook patch');
            ['android_dlopen_ext','dlopen'].forEach(function(n){
              var e=E(n); L('hook '+n+'='+e); if(!e) return;
              Interceptor.attach(e,{onEnter:function(a){ try{ this.nm=a[0].readCString(); }catch(e){ this.nm='?'; } },
                onLeave:function(r){ if(this.nm && /libsupercell|libg\.so/.test(this.nm)) { L('loaded '+this.nm+' h='+r); try{ patch(); }catch(e){ L('patch fail '+e); } } }});
            });
            ['tgkill','kill','exit_group'].forEach(function(n){ var e=E(n); if(!e) return;
              Interceptor.attach(e,{onEnter:function(a){ L('LIB '+n+' a0='+a[0]+' a1='+a[1]+' a2='+a[2]+' from '+where(this.returnAddress)); }}); });
            setInterval(function(){ L('hb'); }, 500);
            setTimeout(function(){ try{ patch(); }catch(e){} }, 800);
          }
          if(MODE == 'tq'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function hex4(p){ try{ return Array.from(new Uint8Array(p.readByteArray(4))).map(function(x){return ('0'+x.toString(16)).slice(-2);}).join(''); }catch(e){ return 'err'; } }
            function where(a){ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }
            L('=== tq poll-decrypt');
            var done=0;
            ['android_dlopen_ext','dlopen'].forEach(function(n){
              var e=E(n); if(!e) return;
              Interceptor.attach(e,{onEnter:function(a){ try{ this.nm=a[0].readCString(); }catch(e){ this.nm='?'; } },
                onLeave:function(r){
                  if(!this.nm || !/libsupercell/.test(this.nm) || done) return;
                  done=1;
                  var m=Process.findModuleByName('libsupercell_brawlstars.so');
                  L('loaded '+(m?m.base:'nul')+' h='+r);
                  if(!m) return;
                  var site=m.base.add(0x34be72); var i=0; var prev='';
                  var iv=setInterval(function(){
                    i++;
                    var cur=hex4(site);
                    if(cur!==prev){ L('t'+i+' '+cur); prev=cur; }
                    if(cur.slice(0,2)==='47' && cur.slice(2,4)==='1d'){ L('plain at t'+i);
                      Memory.patchCode(site, 4, function(c){ c.writeU8(0x00); c.writeU8(0xBF); c.writeU8(0x00); c.writeU8(0xBF); });
                      L('patched -> '+hex4(site)); clearInterval(iv); }
                    if(i>400) clearInterval(iv);
                  }, 1);
                }});
            });
            ['tgkill','kill','exit_group'].forEach(function(n){ var e=E(n); if(!e) return;
              Interceptor.attach(e,{onEnter:function(a){ L('LIB '+n+' a0='+a[0]+' a1='+a[1]+' a2='+a[2]+' from '+where(this.returnAddress)); }}); });
            setInterval(function(){ L('hb'); }, 400);
          }
          if(MODE == 'sk3'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function where(a){ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }
            L('=== sk3 skip tgkill sig9 at PLT');
            ['android_dlopen_ext','dlopen'].forEach(function(n){
              var e=E(n); if(!e) return;
              Interceptor.attach(e,{onEnter:function(a){ try{ this.nm=a[0].readCString(); }catch(e){ this.nm='?'; } },
                onLeave:function(r){
                  if(!this.nm || !/libsupercell/.test(this.nm)) return;
                  var m=Process.findModuleByName('libsupercell_brawlstars.so'); if(!m) { L('no mod'); return; }
                  var st=m.base.add(0x49a3a0);
                  L('stub '+st+' bytes '+Array.from(new Uint8Array(st.readByteArray(12))).map(function(x){return ('0'+x.toString(16)).slice(-2);}).join(''));
                  Interceptor.attach(st,{onEnter:function(a){
                    var sg=a[2].toInt32();
                    L('PLT tgid='+a[0].toInt32()+' tid='+a[1].toInt32()+' sig='+sg+' self='+Process.getCurrentThreadId());
                    if(sg===9){ L(' skip'); this.skip=1; this.context.r0=ptr(0); this.context.pc=this.returnAddress; }
                  }});
                }});
            });
            ['tgkill','kill','exit_group'].forEach(function(n){ var e=E(n); if(!e) return;
              Interceptor.attach(e,{onEnter:function(a){ L('LIB '+n+' a0='+a[0]+' a1='+a[1]+' a2='+a[2]+' from '+where(this.returnAddress)); }}); });
            setInterval(function(){ L('hb'); }, 400);
          }
          if(MODE == 'bt9'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function where(a){ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }
            L('=== bt9');
            var names={};
            ['android_dlopen_ext','dlopen'].forEach(function(n){
              var e=E(n); if(!e) return;
              Interceptor.attach(e,{onEnter:function(a){ try{ this.nm=a[0].readCString(); }catch(e){ this.nm='?'; } },
                onLeave:function(r){
                  if(!this.nm || !/libsupercell/.test(this.nm)) return;
                  var m=Process.findModuleByName('libsupercell_brawlstars.so'); if(!m) return;
                  Interceptor.attach(m.base.add(0x49a3a0),{onEnter:function(a){
                    var sg=a[2].toInt32(); var td=a[1].toInt32();
                    L('PLT tid='+td+' sig='+sg+' self='+Process.getCurrentThreadId());
                    if(names[td]===undefined && sg===9){ try{ names[td]=new File('/proc/self/task/'+td+'/comm','r').readLine(); }catch(e){ names[td]='?'; } }
                    L(' bt '+Thread.backtrace(this.context, Backtracer.FUZZY).map(where).join(' < '));
                    if(sg===9){ this.context.r0=ptr(0); this.context.pc=this.returnAddress; }
                  },onLeave:function(){ }});
                  L('hooked plt');
                }});
            });
            ['exit_group','exit','_exit','kill','tgkill'].forEach(function(n){ var e=E(n); if(!e) return;
              Interceptor.attach(e,{onEnter:function(a){ L('LIB '+n+' a0='+a[0]+' a1='+a[1]+' a2='+a[2]+' bt '+Thread.backtrace(this.context, Backtracer.FUZZY).map(where).join(' < ')); }}); });
            setInterval(function(){ L('hb'); }, 400);
          }
          if(MODE == 'z9'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function where(a){ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }
            L('=== z9');
            var done=0;
            ['android_dlopen_ext','dlopen'].forEach(function(n){
              var e=E(n); if(!e) return;
              Interceptor.attach(e,{onEnter:function(a){ try{ this.nm=a[0].readCString(); }catch(e){ this.nm='?'; } },
                onLeave:function(r){
                  if(!this.nm || !/libsupercell/.test(this.nm) || done) return;
                  done=1;
                  var m=Process.findModuleByName('libsupercell_brawlstars.so'); if(!m) return;
                  L('base '+m.base);
                  try{
                    var imp=Module.enumerateImports('libsupercell_brawlstars.so');
                    L('imports '+imp.length);
                    imp.forEach(function(x){ L('IMP '+x.name+' '+x.address+' slot='+(x.slot?x.slot.sub(m.base).toString(16):'-')+' type='+x.type); });
                  }catch(e){ L('imp fail '+e); }
                }});
            });
            setTimeout(function(){
              try{
                Java.perform(function(){
                  try{ Java.use('tlb.z').a.overload('java.lang.String').implementation=function(a){
                    L('ZACODE '+a);
                    L('ZABT '+Thread.backtrace(this.context, Backtracer.FUZZY).map(where).join(' < '));
                  }; L('za hooked'); }catch(e){ L('za fail '+e); }
                });
              }catch(e){ L('jp fail '+e); }
            }, 2500);
            ['tgkill','_exit','exit','abort'].forEach(function(n){ var e=E(n); if(!e) return;
              Interceptor.attach(e,{onEnter:function(a){ L('LIB '+n+' a0='+a[0]+' a1='+a[1]+' a2='+a[2]+' from '+where(this.returnAddress)); }}); });
            setInterval(function(){ L('hb'); }, 500);
          }
          if(MODE == 'sk5'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function where(a){ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }
            L('=== sk5 skip tgkill9 + skip 0x4999b0');
            ['android_dlopen_ext','dlopen'].forEach(function(n){
              var e=E(n); if(!e) return;
              Interceptor.attach(e,{onEnter:function(a){ try{ this.nm=a[0].readCString(); }catch(e){ this.nm='?'; } },
                onLeave:function(r){
                  if(!this.nm || !/libsupercell/.test(this.nm)) return;
                  var m=Process.findModuleByName('libsupercell_brawlstars.so'); if(!m) { L('no mod'); return; }
                  var st=m.base.add(0x49a3a0);
                  Interceptor.attach(st,{onEnter:function(a){
                    var sg=a[2].toInt32();
                    if(sg===9){ this.context.r0=ptr(0); this.context.pc=this.returnAddress; }
                  }});
                  Interceptor.attach(m.base.add(0x4999b0),{onEnter:function(a){
                    L('EXITCALL r0='+a[0]+' ret='+where(this.returnAddress)+' bt '+Thread.backtrace(this.context, Backtracer.FUZZY).map(where).join(' < '));
                    this.context.pc=this.returnAddress;
                  }});
                  L('hooked both');
                }});
            });
            ['tgkill','exit','abort'].forEach(function(n){ var e=E(n); if(!e) return;
              Interceptor.attach(e,{onEnter:function(a){ L('LIB '+n+' a0='+a[0]+' from '+where(this.returnAddress)); }}); });
            setInterval(function(){ L('hb'); }, 400);
          }
          if(MODE == 'sk6'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function where(a){ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }
            L('=== sk6 skip sig9 inside libc tgkill');
            var e=E('tgkill');
            if(e) Interceptor.attach(e,{onEnter:function(a){
              var sg=a[2].toInt32();
              L('TG tgid='+a[0]+' tid='+a[1]+' sig='+sg+' from '+where(this.returnAddress));
              if(sg===9){ this.context.r0=ptr(0); this.context.pc=this.returnAddress; }
            }});
            var got=0;
            ['android_dlopen_ext','dlopen'].forEach(function(n){
              var e2=E(n); if(!e2) return;
              Interceptor.attach(e2,{onEnter:function(a){ try{ this.nm=a[0].readCString(); }catch(e){ this.nm='?'; } },
                onLeave:function(r){
                  if(got || !this.nm || !/libsupercell/.test(this.nm)) return; got=1;
                  var m=Process.findModuleByName('libsupercell_brawlstars.so'); if(!m) return;
                  L('bytes@34be72 '+Array.from(new Uint8Array(m.base.add(0x34be72).readByteArray(4))).map(function(x){return('0'+x.toString(16)).slice(-2);}).join(''));
                  Interceptor.attach(m.base.add(0x4999b0),{onEnter:function(a){
                    L('S4999b0 r0='+a[0]+' ret='+where(this.returnAddress));
                    L(' bt '+Thread.backtrace(this.context, Backtracer.FUZZY).map(where).join(' < '));
                    this.context.pc=this.returnAddress;
                  }});
                  Interceptor.attach(m.base.add(0x34bb34),{onEnter:function(){ L('PANIC-START 34bb34'); }});
                  L('hooked');
                }});
            });
            ['exit','abort','_exit'].forEach(function(n){ var x=E(n); if(!x) return;
              Interceptor.attach(x,{onEnter:function(a){ L('LIB '+n+' r0='+a[0]+' from '+where(this.returnAddress)); }}); });
            setInterval(function(){ L('hb'); }, 400);
          }
          if(MODE == 'sk7'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function where(a){ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }
            L('=== sk7 tgkill skip only');
            var e=E('tgkill'); L('tgkill='+e+' in '+where(e));
            if(e) Interceptor.attach(e,{onEnter:function(a){
              var sg=a[2].toInt32();
              L('TG tid='+a[1]+' sig='+sg+' from '+where(this.returnAddress));
              if(sg===9){ this.context.r0=ptr(0); this.context.pc=this.returnAddress; }
            }});
            setInterval(function(){ L('hb'); }, 400);
          }
          if(MODE == 'za3'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function where(a){ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }
            function bts(c){ try{ return Thread.backtrace(c, Backtracer.FUZZY).map(where).join(' < '); }catch(e){ return 'nobt'; } }
            L('=== za3');
            Java.perform(function(){
              try{ Java.use('tlb.z').a.overload('java.lang.String').implementation=function(a){
                L('ZACODE ['+a+'] from '+where(this.context ? this.context.pc : ptr(0)));
                L(' ZABT '+bts(this.context));
              }; L('za ok'); }catch(e){ L('za fail '+e); }
            });
            setInterval(function(){ L('hb'); }, 700);
          }
          if(MODE == 'za4'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function where(a){ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }
            L('=== za4');
            var n=0;
            var iv=setInterval(function(){
              n++;
              try{ Java.performNow(function(){
                try{
                  Java.use('tlb.z').a.overload('java.lang.String').implementation=function(a){
                    L('ZACODE ['+a+']');
                    try{ L(' ZABT '+Thread.backtrace(this.context, Backtracer.FUZZY).map(where).join(' < ')); }catch(e){ L(' nobt '+e); }
                  };
                  L('za ok at '+n); clearInterval(iv);
                }catch(e){}
              }); }catch(e){}
              if(n>150) clearInterval(iv);
            }, 20);
            setInterval(function(){ L('hb'); }, 600);
          }
          if(MODE == 'mm'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function where(a){ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }
            function hx(p,n){ try{ return Array.from(new Uint8Array(p.readByteArray(Math.min(n,64)))).map(function(x){return('0'+x.toString(16)).slice(-2);}).join(''); }catch(e){ return 'err'; } }
            function printable(p,n){ try{ var b=new Uint8Array(p.readByteArray(Math.min(n,64))); var o=''; for(var i=0;i<b.length;i++){ o+= (b[i]>=32&&b[i]<127)?String.fromCharCode(b[i]):'.'; } return o; }catch(e){ return 'err'; } }
            L('=== mm memcmp');
            var n=0;
            ['memcmp','bcmp','strncmp','strcmp'].forEach(function(fn){
              var e=E(fn); if(!e) return;
              Interceptor.attach(e,{onEnter:function(a){
                var r=this.returnAddress; var m=Process.findModuleByAddress(r);
                if(!m || !/libsupercell/.test(m.name)) return;
                var sz = fn.indexOf('str')===0 ? 32 : a[2].toInt32();
                if(n++>120) return;
                L('CMP '+fn+' n='+sz+' from '+where(r));
                L('  A '+hx(a[0],sz)+' |'+printable(a[0],sz)+'|');
                L('  B '+hx(a[1],sz)+' |'+printable(a[1],sz)+'|');
                this.a0=a[0]; this.a1=a[1]; this.sz=sz;
              },onLeave:function(r){ if(this.a0) L('  ret '+r.toInt32()); }});
            });
            setInterval(function(){ L('hb'); }, 600);
          }
          if(MODE == 'ck'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function where(a){ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }
            function hx(p,n){ try{ return Array.from(new Uint8Array(p.readByteArray(Math.min(n,96)))).map(function(x){return('0'+x.toString(16)).slice(-2);}).join(''); }catch(e){ return 'err'; } }
            function pr(p,n){ try{ var b=new Uint8Array(p.readByteArray(Math.min(n,96))); var o=''; for(var i=0;i<b.length;i++){o+=(b[i]>=32&&b[i]<127)?String.fromCharCode(b[i]):'.';} return o; }catch(e){ return 'err'; } }
            L('=== ck');
            var got=0;
            ['android_dlopen_ext','dlopen'].forEach(function(n){
              var e2=E(n); if(!e2) return;
              Interceptor.attach(e2,{onEnter:function(a){ try{ this.nm=a[0].readCString(); }catch(e){ this.nm='?'; } },
                onLeave:function(r){
                  if(got || !this.nm || !/libsupercell/.test(this.nm)) return;
                  var m=Process.findModuleByName('libsupercell_brawlstars.so'); if(!m) return; got=1;
                  function at(off,label){ return function(){
                    var r0=this.context.r0, r1=this.context.r1, r2=this.context.r2, r3=this.context.r3;
                    L(label+' r0='+r0+' r1='+r1+' r2='+r2+' r3='+r3+' pc ret='+where(this.returnAddress));
                    try{ if(r0.compare(0x10000)>0) L('  r0: '+hx(r0,96)+' |'+pr(r0,96)+'|'); }catch(e){}
                    try{ if(r1.compare(0x10000)>0) L('  r1: '+hx(r1,96)+' |'+pr(r1,96)+'|'); }catch(e){}
                    try{ L('  bt '+Thread.backtrace(this.context, Backtracer.FUZZY).map(where).join(' < ')); }catch(e){}
                  }; }
                  [[0x1f8594,'BEFORE'],[0x1f859e,'CMP'],[0x1f85b2,'ABORTSITE'],[0x1f85b6,'AFTERAB']].forEach(function(x){
                    try{ Interceptor.attach(m.base.add(x[0]),{onEnter:at(x[0],x[1])}); }catch(e){ L('hook fail '+x[1]+' '+e); }
                  });
                  L('hooked ck');
                }});
            });
            setInterval(function(){ L('hb'); }, 500);
          }
          if(MODE == 'ck2'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function where(a){ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }
            function hx(p,n){ try{ return Array.from(new Uint8Array(p.readByteArray(Math.min(n,96)))).map(function(x){return('0'+x.toString(16)).slice(-2);}).join(''); }catch(e){ return 'err'; } }
            function pr(p,n){ try{ var b=new Uint8Array(p.readByteArray(Math.min(n,96))); var o=''; for(var i=0;i<b.length;i++){o+=(b[i]>=32&&b[i]<127)?String.fromCharCode(b[i]):'.';} return o; }catch(e){ return 'err'; } }
            function dumpmem(p,lbl){ try{ if(p.compare(0x10000)>0){ L('  '+lbl+'@'+p+': '+hx(p,96)+' |'+pr(p,96)+'|'); } }catch(e){} }
            L('=== ck2');
            var e=E('abort'); L('abort='+e);
            if(e) Interceptor.attach(e,{onEnter:function(a){
              var ra=this.returnAddress; var mm=Process.findModuleByAddress(ra);
              var off = mm && /libsupercell/.test(mm.name) ? ra.sub(mm.base).toInt32() : -1;
              L('ABORT off='+off+' r0='+this.context.r0+' r1='+this.context.r1+' r2='+this.context.r2+' r3='+this.context.r3);
              if(off===0x1f85b7){
                var sp=this.context.sp, r7=this.context.r7;
                L(' sp='+sp+' r7='+r7);
                try{ L(' sp54='+sp.add(0x54).readPointer()+' sp58='+sp.add(0x58).readPointer()+' sp10='+sp.add(0x10).readPointer()); }catch(x){}
                dumpmem(this.context.r0,'r0');
                try{ dumpmem(sp.add(0x54).readPointer(),'sp54'); }catch(x){}
                try{ dumpmem(sp.add(0x58).readPointer(),'sp58'); }catch(x){}
                try{ dumpmem(r7.sub(0x59),'r7-59'); }catch(x){}
                try{ L(' bt '+Thread.backtrace(this.context, Backtracer.FUZZY).map(where).join(' < ')); }catch(x){}
              }
            }});
            setInterval(function(){ L('hb'); }, 500);
          }
          if(MODE == 'ck3'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function where(a){ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }
            function hx(p,n){ try{ return Array.from(new Uint8Array(p.readByteArray(Math.min(n,64)))).map(function(x){return('0'+x.toString(16)).slice(-2);}).join(''); }catch(e){ return 'err'; } }
            function pr(p,n){ try{ var b=new Uint8Array(p.readByteArray(Math.min(n,64))); var o=''; for(var i=0;i<b.length;i++){o+=(b[i]>=32&&b[i]<127)?String.fromCharCode(b[i]):'.';} return o; }catch(e){ return 'err'; } }
            L('=== ck3');
            var e=E('abort');
            if(e) Interceptor.attach(e,{onEnter:function(a){
              var ra=this.returnAddress; var mm=Process.findModuleByAddress(ra);
              var off = mm && /libsupercell/.test(mm.name) ? ra.sub(mm.base).toInt32() : -1;
              if(off!==0x1f85b7) return;
              var m=mm; var sp=this.context.sp;
              L('ABORT at'+off);
              var act=ptr(0), exp=ptr(0);
              try{ act=sp.add(0x54).readPointer(); }catch(x){ L(' act err'); }
              L(' actual(sp54)='+act+' -> '+where(act));
              try{
                var lit=ptr(m.base.add(0x1f8614).readU32());
                var gaddr=m.base.add(0x1f8598).add(lit);
                L(' lit='+lit+' global='+gaddr+' gval='+gaddr.readPointer());
                var g2=gaddr.readPointer();
                exp=g2.readPointer();
                L(' expected(**g)='+exp+' -> '+where(exp));
              }catch(x){ L(' exp err '+x); }
              try{ L(' act mem '+hx(act,32)+' |'+pr(act,32)+'|'); }catch(x){}
              try{ L(' exp mem '+hx(exp,32)+' |'+pr(exp,32)+'|'); }catch(x){}
              try{ L(' sp58='+sp.add(0x58).readPointer()+' -> '+where(sp.add(0x58).readPointer())); }catch(x){}
              try{ L(' bt '+Thread.backtrace(this.context, Backtracer.FUZZY).map(where).slice(0,10).join(' < ')); }catch(x){}
            }});
            setInterval(function(){ L('hb'); }, 500);
          }
          if(MODE == 'ck4'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function where(a){ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }
            function hx(p,n){ try{ return Array.from(new Uint8Array(p.readByteArray(Math.min(n,64)))).map(function(x){return('0'+x.toString(16)).slice(-2);}).join(''); }catch(e){ return 'err'; } }
            L('=== ck4');
            var e=E('abort');
            if(e) Interceptor.attach(e,{onEnter:function(a){
              var ra=this.returnAddress; var mm=Process.findModuleByAddress(ra);
              var off = mm && /libsupercell/.test(mm.name) ? ra.sub(mm.base).toInt32() : -1;
              if(off!==0x1f85b7) return;
              var m=mm;
              var gA=m.base.add(0x4b30d8), gB=m.base.add(0x4b30da);
              L('TABLE gA='+gA+' valA(raw u32)='+gA.readU32().toString(16)+' gB valB(raw u32)='+gB.readU32().toString(16));
              var pA=ptr(gA.readU32()), pB=ptr(gB.readU32());
              L(' ptrA='+pA+' -> '+where(pA));
              L(' ptrB='+pB+' -> '+where(pB));
              try{ L(' A mem: '+hx(pA,48)); }catch(x){ L(' A mem err'); }
              try{ L(' B mem: '+hx(pB,48)); }catch(x){ L(' B mem err'); }
              try{ var t=pA.sub(0x20); L(' A-0x20: '+hx(t,0x60)); }catch(x){}
              try{ L(' act='+m.base.add(0x1f860c).readU32()+' exp='+m.base.add(0x1f8614).readU32()); }catch(x){}
              try{ L(' vals: '+hx(gA,8)+' / '+hx(gB,8)); }catch(x){}
            }});
            setInterval(function(){ L('hb'); }, 500);
          }
          if(MODE == 'ck5'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function where(a){ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }
            function hx(p,n){ try{ return Array.from(new Uint8Array(p.readByteArray(Math.min(n,64)))).map(function(x){return('0'+x.toString(16)).slice(-2);}).join(''); }catch(e){ return 'err'; } }
            L('=== ck5');
            var e=E('abort');
            if(e) Interceptor.attach(e,{onEnter:function(a){
              var ra=this.returnAddress; var mm=Process.findModuleByAddress(ra);
              var off = mm && /libsupercell/.test(mm.name) ? ra.sub(mm.base).toInt32() : -1;
              if(off!==0x1f85b7) return;
              var m=mm;
              try{ L('reloc area: '+hx(m.base.add(0x4b3080),0x40)); }catch(x){}
              for(var o=0x4b30c0;o<=0x4b3100;o+=4){
                try{ var v=m.base.add(o).readU32(); var pv=ptr(v);
                  L(' ['+o.toString(16)+']='+v.toString(16)+' -> '+where(pv)+'  mem '+hx(pv,16)); }catch(x){}
              }
              try{ L(' slotA@1f860c='+m.base.add(0x1f860c).readU32().toString(16)+' slotB@1f8614='+m.base.add(0x1f8614).readU32().toString(16)); }catch(x){}
              var sp=this.context.sp;
              try{ var act=sp.add(0x54).readPointer(); L(' act='+act+' -> '+where(act)+' mem '+hx(act,24)); }catch(x){}
            }});
            setInterval(function(){ L('hb'); }, 500);
          }
          if(MODE == 'na'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function where(a){ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }
            L('=== na');
            var n=0;
            [['libart.so','_ZN3art3JNI12NewStringUTFEP7_JNIEnvPKc'],['libart.so','_ZN3art3JNI18NewStringUTFLengthEP7_JNIEnvPKc']].forEach(function(x){
              var e=Module.findExportByName(x[0],x[1]); L(x[1]+'='+e);
              if(!e) return;
              Interceptor.attach(e,{onEnter:function(a){
                try{
                  var str=a[1].readCString();
                  if(str && str.length<=4){
                    L('STR ['+str+'] from '+where(this.returnAddress));
                    L('  bt '+Thread.backtrace(this.context,Backtracer.FUZZY).slice(0,12).map(where).join(' < '));
                  }
                }catch(e){}
              }});
            });
            setInterval(function(){ L('hb'); }, 500);
          }
          if(MODE == 'za7'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function where(a){ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }
            L('=== za7');
            try{ var ex=Module.enumerateExports('libart.so').filter(function(x){return /NewStringUTF/.test(x.name);});
              L('exports '+ex.map(function(x){return x.name;}).join(','));
              ex.forEach(function(x){ Interceptor.attach(x.address,{onEnter:function(a){
                try{ var st=a[1].readCString(); if(st&&st.length<=4){ L('NSTR ['+st+'] from '+where(this.returnAddress)); L(' bt '+Thread.backtrace(this.context,Backtracer.FUZZY).slice(0,14).map(where).join(' < ')); } }catch(e){}
              }}); });
            }catch(e){ L('enum fail '+e); }
            Java.perform(function(){
              try{ Java.use('tlb.z').a.overload('java.lang.String').implementation=function(a){
                L('ZACODE ['+a+']');
                try{ L(' ZBT '+Thread.backtrace(this.context, Backtracer.FUZZY).slice(0,16).map(where).join(' < ')); }catch(e){ L(' nobt'); }
              }; L('za ok'); }catch(e){ L('za fail '+e); }
            });
            setInterval(function(){ L('hb'); }, 500);
          }
          if(MODE == 'na2'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function where(a){ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }
            L('=== na2');
            function install(){
              try{
                var env=null;
                try{ env=Java.vm.getEnv(); }catch(e){ L('getEnv fail '+e); }
                if(!env){ try{ env=Java.vm.tryGetEnv(); }catch(e){ L('tryGetEnv fail '+e); } }
                if(!env){ L('no env'); return false; }
                var tbl=env.readPointer();
                L('env='+env+' tbl='+tbl+' NewStringUTF='+tbl.add(167*4).readPointer()+' CallStaticVoidMethod='+tbl.add(113*4).readPointer());
                [167,168].forEach(function(i){
                  var fn=tbl.add(i*4).readPointer();
                  Interceptor.attach(fn,{onEnter:function(a){
                    try{ var st=a[1].readCString(); if(st&&st.length<=4){ L('NSTR['+i+'] ['+st+'] from '+where(this.returnAddress)); L(' bt '+Thread.backtrace(this.context,Backtracer.FUZZY).slice(0,14).map(where).join(' < ')); } }catch(e){}
                  }});
                });
                return true;
              }catch(e){ L('install fail '+e); return false; }
            }
            var iv=setInterval(function(){ if(install()) clearInterval(iv); }, 50);
            setInterval(function(){ L('hb'); }, 500);
          }
          if(MODE == 'na3'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function where(a){ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }
            L('=== na3');
            Java.perform(function(){
              try{
                L('vm props: '+Object.getOwnPropertyNames(Java.vm).join(','));
                var vm=Java.vm.handle;
                L('vm='+vm);
                var vtbl=vm.readPointer();
                var getEnv=new NativeFunction(vtbl.add(6*4).readPointer(),'int',['pointer','pointer','int']);
                var envp=Memory.alloc(4);
                var rc=getEnv(vm,envp,0x10006);
                var env=envp.readPointer();
                L('rc='+rc+' env='+env);
                if(rc!=0 || !env) return;
                var tbl=env.readPointer();
                L('nstr='+tbl.add(167*4).readPointer());
                [167,168].forEach(function(i){
                  var fn=tbl.add(i*4).readPointer();
                  Interceptor.attach(fn,{onEnter:function(a){
                    try{ var st=a[1].readCString(); if(st&&st.length<=4){ L('NSTR['+i+'] ['+st+'] from '+where(this.returnAddress)); L(' bt '+Thread.backtrace(this.context,Backtracer.FUZZY).slice(0,14).map(where).join(' < ')); } }catch(e){}
                  }});
                });
                L('installed');
              }catch(e){ L('fail '+e); }
            });
            setInterval(function(){ L('hb'); }, 500);
          }
          if(MODE == 'jn'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function where(a){ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }
            L('=== jn');
            Java.perform(function(){
              try{
                var vm=Java.vm.handle; var vtbl=vm.readPointer();
                var getEnv=new NativeFunction(vtbl.add(6*4).readPointer(),'int',['pointer','pointer','int']);
                var envp=Memory.alloc(4); var rc=getEnv(vm,envp,0x10006); var env=envp.readPointer();
                L('rc='+rc+' env='+env);
                if(rc!=0||!env) return;
                var tbl=env.readPointer();
                var gstr=new NativeFunction(tbl.add(169*4).readPointer(),'pointer',['pointer','pointer','pointer']);
                var rstr=new NativeFunction(tbl.add(170*4).readPointer(),'void',['pointer','pointer','pointer']);
                function trystr(p){
                  try{ if(p.compare(0x10000)<0) return null; var cp=gstr(env,p,null); if(!cp||cp.isNull()) return null;
                    var s=cp.readCString(); rstr(env,p,cp); return s; }catch(e){ return null; }
                }
                var seen={};
                for(var i=100;i<=190;i++){
                  (function(i){
                    var fn=ptr(tbl.add(i*4).readPointer());
                    if(fn.isNull()) return;
                    try{ Interceptor.attach(fn,{onEnter:function(a){
                      var mm=Process.findModuleByAddress(this.returnAddress);
                      if(!mm || !/libsupercell/.test(mm.name)) return;
                      var key=i+'@'+mm.name+'!0x'+this.returnAddress.sub(mm.base).toString(16);
                      var cnt=(seen[key]=(seen[key]||0)+1);
                      if(cnt>6) return;
                      var args=[]; for(var k=0;k<6;k++){ args.push(String(a[k])); }
                      var strs=[]; for(var k=1;k<6;k++){ var s=trystr(a[k]); if(s) strs.push(k+':['+(s.length>40?s.slice(0,40):s)+']'); }
                      L('JNI['+i+'] from '+key+' args='+args.join(',')+' str='+strs.join(' ')+' cnt='+cnt);
                    },onLeave:function(r){ }});
                    }catch(e){}
                  })(i);
                }
                L('installed');
              }catch(e){ L('fail '+e); }
            });
            setInterval(function(){ L('hb'); }, 500);
          }
          if(MODE == 'jn2'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function where(a){ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }
            L('=== jn2');
            Java.perform(function(){
              try{
                var vm=Java.vm.handle; var vtbl=vm.readPointer();
                var getEnv=new NativeFunction(vtbl.add(6*4).readPointer(),'int',['pointer','pointer','int']);
                var envp=Memory.alloc(4); var rc=getEnv(vm,envp,0x10006); var env=envp.readPointer();
                if(rc!=0||!env) { L('noenv'); return; }
                var tbl=env.readPointer();
                [166,167,168,169,170].forEach(function(i){
                  var fn=tbl.add(i*4).readPointer();
                  Interceptor.attach(fn,{onEnter:function(a){
                    var mm=Process.findModuleByAddress(this.returnAddress);
                    if(!mm || !/libsupercell/.test(mm.name)) return;
                    var s='';
                    if(i===167){ try{ s=a[1].readCString(); }catch(e){ s='?'; } }
                    L('JNI['+i+'] from '+where(this.returnAddress)+' s=['+s+']');
                    try{ L(' bt '+Thread.backtrace(this.context,Backtracer.FUZZY).slice(0,10).map(where).join(' < ')); }catch(e){}
                  }});
                });
                L('installed');
              }catch(e){ L('fail '+e); }
            });
            setInterval(function(){ L('hb'); }, 600);
          }
          if(MODE == 'ck6'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function where(a){ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }
            function hx(p,n){ try{ return Array.from(new Uint8Array(p.readByteArray(Math.min(n,64)))).map(function(x){return('0'+x.toString(16)).slice(-2);}).join(' '); }catch(e){ return 'err'; } }
            function u32(a){ try{ return String(a.readU32()); }catch(e){ return 'err'; } }
            L('=== ck6');
            var e=E('abort');
            if(e) Interceptor.attach(e,{onEnter:function(a){
              var ra=this.returnAddress; var mm=Process.findModuleByAddress(ra);
              var off = mm && /libsupercell/.test(mm.name) ? ra.sub(mm.base).toInt32() : -1;
              if(off!==0x1f85b7) return;
              var m=mm, sp=this.context.sp;
              L('--- abort hit');
              try{ L(' litA@1f860c='+u32(m.base.add(0x1f860c))+' litB@1f8614='+u32(m.base.add(0x1f8614)));
                   var a1=m.base.add(0x1f84f4).add(m.base.add(0x1f860c).readU32());
                   var b1=m.base.add(0x1f859c).add(m.base.add(0x1f8614).readU32());
                   L(' computedA='+where(a1)+' computedB='+where(b1));
              }catch(x){ L(' calc err '+x); }
              for(var o=0x4b30c8;o<=0x4b30e0;o+=4){
                try{ var v=m.base.add(o).readU32(); var pv=ptr(v);
                  L(' ['+o.toString(16)+']='+v.toString(16)+' -> '+where(pv)+' mem '+hx(pv,8)); }catch(x){ L(' ['+o.toString(16)+'] err'); }
              }
              try{ var ua=m.base.add(0x4b30d6).readU32(); L(' unaligned@d6='+ua.toString(16)+' -> '+where(ptr(ua))+' mem '+hx(ptr(ua),8)); }catch(x){ L(' ua err '+x); }
              try{ var ub=m.base.add(0x4b30da).readU32(); L(' unaligned@da='+ub.toString(16)+' -> '+where(ptr(ub))); }catch(x){}
              try{ var s54=sp.add(0x54).readPointer(); L(' sp54='+s54+' -> '+where(s54)+' mem '+hx(s54,8)); }catch(x){ L(' sp54 err '+x); }
              try{ L(' sp frame: '+hx(sp,0x58)); }catch(x){}
              try{ var v3=m.base.add(0x499850); L(' veneer3='+hx(v3,12)); var v4=m.base.add(0x499860); L(' veneer4='+hx(v4,12)); }catch(x){}
              try{ var r0v=m.base.add(0xf11f4); L(' f11f4 mem '+hx(r0v,8)); }catch(x){}
              try{ L(' bt '+Thread.backtrace(this.context, Backtracer.FUZZY).slice(0,8).map(where).join(' < ')); }catch(x){}
            }});
            setInterval(function(){ L('hb'); }, 600);
          }
          if(MODE == 'ck7'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function where(a){ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }
            function hx(p,n){ try{ return Array.from(new Uint8Array(p.readByteArray(Math.min(n,64)))).map(function(x){return('0'+x.toString(16)).slice(-2);}).join(' '); }catch(e){ return 'err'; } }
            L('=== ck7');
            var e=E('abort');
            if(e) Interceptor.attach(e,{onEnter:function(a){
              var ra=this.returnAddress; var mm=Process.findModuleByAddress(ra);
              var off = mm && /libsupercell/.test(mm.name) ? ra.sub(mm.base).toInt32() : -1;
              if(off!==0x1f85b7) return;
              var m=mm, sp=this.context.sp;
              try{ L(' state='+m.base.add(0x4c621e).readU32()+' struct@4c569e: '+hx(m.base.add(0x4c569e),0x20)); }catch(x){ L(' st err '+x); }
              try{ L(' out(sp+0x10): '+hx(sp.add(0x10),0x38)); }catch(x){}
              try{ L(' in(sp+0x48): '+hx(sp.add(0x48),0x20)); }catch(x){}
              try{ L(' r6(in ptr)='+this.context.r6+' -> '+where(this.context.r6)+' mem '+hx(this.context.r6,0x20)); }catch(x){}
              try{ L(' r4='+this.context.r4+' r5='+this.context.r5+' r0='+this.context.r0); }catch(x){}
            }});
            setInterval(function(){ L('hb'); }, 600);
          }
          if(MODE == 'na5'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function where(a){ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }
            L('=== na5');
            Java.perform(function(){
              try{
                var vm=Java.vm.handle; var vtbl=vm.readPointer();
                var getEnv=new NativeFunction(vtbl.add(6*4).readPointer(),'int',['pointer','pointer','int']);
                var envp=Memory.alloc(4); var rc=getEnv(vm,envp,0x10006); var env=envp.readPointer();
                if(rc!=0||!env){ L('noenv'); return; }
                var tbl=env.readPointer();
                var gstr=new NativeFunction(tbl.add(169*4).readPointer(),'pointer',['pointer','pointer','pointer']);
                var rstr=new NativeFunction(tbl.add(170*4).readPointer(),'void',['pointer','pointer','pointer']);
                function trystr(p){
                  try{ if(p.compare(0x10000)<0) return null; var cp=gstr(env,p,null); if(!cp||cp.isNull()) return null;
                    var s=cp.readCString(); rstr(env,p,cp); return s; }catch(e){ return null; }
                }
                [141,142,143].forEach(function(i){
                  var fn=ptr(tbl.add(i*4).readPointer());
                  if(fn.isNull()) { L('slot '+i+' null'); return; }
                  Interceptor.attach(fn,{onEnter:function(a){
                    var mm=Process.findModuleByAddress(this.returnAddress);
                    if(!mm || !/libsupercell/.test(mm.name)) return;
                    var strs=[];
                    for(var k=2;k<6;k++){ var s=trystr(a[k]); if(s!==null) strs.push(k+':['+(s.length>40?s.slice(0,40):s)+']'); }
                    L('CSVM['+i+'] from '+where(this.returnAddress)+' '+strs.join(' '));
                    if(strs.length) { try{ L(' bt '+Thread.backtrace(this.context,Backtracer.FUZZY).slice(0,10).map(where).join(' < ')); }catch(e){} }
                  }});
                });
                L('installed');
              }catch(e){ L('fail '+e); }
            });
            setInterval(function(){ L('hb'); }, 600);
          }
          if(MODE == 'na6'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function where(a){ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }
            L('=== na6');
            Java.perform(function(){
              try{
                var vm=Java.vm.handle; var vtbl=vm.readPointer();
                var getEnv=new NativeFunction(vtbl.add(6*4).readPointer(),'int',['pointer','pointer','int']);
                var envp=Memory.alloc(4); var rc=getEnv(vm,envp,0x10006); var env=envp.readPointer();
                if(rc!=0||!env){ L('noenv'); return; }
                var tbl=env.readPointer();
                var gstr=new NativeFunction(tbl.add(169*4).readPointer(),'pointer',['pointer','pointer','pointer']);
                var rstr=new NativeFunction(tbl.add(170*4).readPointer(),'void',['pointer','pointer','pointer']);
                function trystr(p){
                  try{ if(p.compare(0x10000)<0) return null; var cp=gstr(env,p,null); if(!cp||cp.isNull()) return null;
                    var t=cp.readCString(); rstr(env,p,cp); return t; }catch(e){ return null; }
                }
                var seen={};
                var n=0;
                for(var i=4;i<=200;i++){
                  var fn=ptr(tbl.add(i*4).readPointer());
                  if(fn.isNull()) continue;
                  (function(i,fn){
                    try{ Interceptor.attach(fn,{onEnter:function(a){
                      var mm=Process.findModuleByAddress(this.returnAddress);
                      if(!mm || !/libsupercell/.test(mm.name)) return;
                      var key=i+'@'+mm.name+'!0x'+this.returnAddress.sub(mm.base).toString(16);
                      var c=(seen[key]=(seen[key]||0)+1);
                      if(c>2) return;
                      var strs=[];
                      for(var k=1;k<7;k++){ var t=trystr(a[k]); if(t!==null) strs.push(k+':['+(t.length>36?t.slice(0,36):t)+']'); }
                      L('J['+i+'] '+key+' '+strs.join(' '));
                      if(strs.length) { try{ L(' bt '+Thread.backtrace(this.context,Backtracer.FUZZY).slice(0,8).map(where).join(' < ')); }catch(e){} }
                    }}); n++; }catch(e){}
                  })(i,fn);
                }
                L('installed '+n);
              }catch(e){ L('fail '+e); }
            });
            setInterval(function(){ L('hb'); }, 700);
          }
          if(MODE == 'lg2'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function where(a){ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }
            L('=== lg2');
            Java.perform(function(){
              try{
                var Log=Java.use('android.util.Log');
                ['e','w','i','d'].forEach(function(k){
                  Log[k].overloads.forEach(function(ov){
                    try{ ov.implementation=function(a,b,c){
                      var r=ov.call(this,a,b,c);
                      try{
                        var tag=String(a);
                        if(/Report|SHIELD|Promon|tlb/i.test(tag)){
                          L('LOG['+k+'] tag='+tag+' msg='+String(b));
                          var th=Java.use('java.lang.Thread').currentThread();
                          var st=th.getStackTrace();
                          for(var i=0;i<Math.min(st.length,14);i++) L('   at '+st[i].toString());
                        }
                      }catch(e){}
                      return r;
                    }; }catch(e){}
                  });
                });
                L('log hooked');
                var cl=Java.enumerateLoadedClassesSync();
                var cands=cl.filter(function(n){ return /^tlb\./.test(n); });
                L('tlb classes: '+cands.join(','));
                cands.forEach(function(n){
                  try{ var C=Java.use(n);
                    ['a','b'].forEach(function(m){
                      if(!C[m]) return;
                      C[m].overloads.forEach(function(ov){ try{
                        ov.implementation=function(){ var args=Array.prototype.slice.call(arguments).map(String).join('|');
                          L('CALL '+n+'.'+m+'('+args+')');
                          try{ var th=Java.use('java.lang.Thread').currentThread(); var st=th.getStackTrace();
                            for(var i=0;i<Math.min(st.length,12);i++) L('    j '+st[i].toString()); }catch(e){}
                          return ov.apply(this, arguments); }; }catch(e){} });
                    });
                  }catch(e){}
                });
              }catch(e){ L('fail '+e); }
            });
            setInterval(function(){ L('hb'); }, 900);
          }
          if(MODE == 'rn'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function where(a){ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }
            L('=== rn');
            Java.perform(function(){
              try{
                var vm=Java.vm.handle; var vtbl=vm.readPointer();
                var getEnv=new NativeFunction(vtbl.add(6*4).readPointer(),'int',['pointer','pointer','int']);
                var envp=Memory.alloc(4); var rc=getEnv(vm,envp,0x10006); var env=envp.readPointer();
                if(rc!=0||!env){ L('noenv'); return; }
                var tbl=env.readPointer();
                var gstr=new NativeFunction(tbl.add(169*4).readPointer(),'pointer',['pointer','pointer','pointer']);
                var clsName=new NativeFunction(tbl.add(31*4).readPointer(),'pointer',['pointer','pointer']);
                var getName=new NativeFunction(tbl.add(33*4).readPointer(),'pointer',['pointer','pointer','pointer']);
                var callStr=new NativeFunction(tbl.add(34*4).readPointer(),'pointer',['pointer','pointer','pointer','pointer','pointer','pointer']);
                function sOf(p){ try{ if(p.isNull()||p.compare(0x10000)<0) return null; var cp=gstr(env,p,null); if(cp.isNull()) return null; var t=cp.readCString(); return t; }catch(e){ return null; } }
                function nameOf(cl){ try{ var c=clsName(env,cl); if(c.isNull()) return '?';
                    var mid=getName(env,c,Memory.allocUtf8String('getName'),Memory.allocUtf8String('()Ljava/lang/String;'));
                    if(mid.isNull()) return '?';
                    var s=callStr(env,c,mid,null,null,null); return sOf(s)||'?'; }catch(e){ return '?'; } }
                var rn=ptr(tbl.add(209*4).readPointer());
                Interceptor.attach(rn,{onEnter:function(a){
                  var cl=a[1], arr=a[2], n=a[3].toInt32();
                  var cn=nameOf(cl);
                  L('RN '+cn+' n='+n);
                  for(var i=0;i<n && i<200;i++){
                    var e=arr.add(i*12);
                    var nm=sOf(e.readPointer()), sg=sOf(e.add(4).readPointer());
                    L('   '+cn+'.'+nm+sg+' -> '+where(e.add(8).readPointer()));
                  }
                }});
                L('rn hooked');
              }catch(e){ L('fail '+e); }
            });
            setInterval(function(){ L('hb'); }, 900);
          }
          if(MODE == 'rn2'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function where(a){ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }
            L('=== rn2');
            Java.perform(function(){
              try{
                var vm=Java.vm.handle; var vtbl=vm.readPointer();
                var getEnv=new NativeFunction(vtbl.add(6*4).readPointer(),'int',['pointer','pointer','int']);
                var envp=Memory.alloc(4); var rc=getEnv(vm,envp,0x10006); var env=envp.readPointer();
                if(rc!=0||!env){ L('noenv'); return; }
                var tbl=env.readPointer();
                var gstr=new NativeFunction(tbl.add(169*4).readPointer(),'pointer',['pointer','pointer','pointer']);
                var ver=new NativeFunction(tbl.add(4*4).readPointer(),'int',['pointer']);
                L('GetVersion='+ver(env));
                function sOf(p){ try{ if(p.isNull()||p.compare(0x10000)<0) return null; var cp=gstr(env,p,null); if(cp.isNull()) return null; return cp.readCString(); }catch(e){ return null; } }
                for(var i=200;i<=230;i++){
                  var fn=ptr(tbl.add(i*4).readPointer());
                  (function(i,fn){ try{ Interceptor.attach(fn,{onEnter:function(a){
                    var mm=Process.findModuleByAddress(this.returnAddress);
                    var loc = mm?mm.name+'!0x'+this.returnAddress.sub(mm.base).toString(16):'?';
                    var extra='';
                    if(i>=205 && i<=220){ var c=a[3]; if(c && c.toInt32()>0 && c.toInt32()<100){ var nm=sOf(a[2].readPointer()); var sg=sOf(a[2].add(4).readPointer()); extra=' name='+nm+' sig='+sg+' fn='+where(a[2].add(8).readPointer()); } }
                    L('J['+i+'] '+loc+' a1='+a[1]+' a2='+a[2]+' a3='+a[3]+extra);
                  }}); }catch(e){} })(i,fn);
                }
                L('hooked range');
              }catch(e){ L('fail '+e); }
            });
            setInterval(function(){ L('hb'); }, 900);
          }
          if(MODE == 'ab'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function where(a){ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }
            function hx(p,n){ try{ return Array.from(new Uint8Array(p.readByteArray(Math.min(n,48)))).map(function(x){return('0'+x.toString(16)).slice(-2);}).join(' '); }catch(e){ return 'err'; } }
            L('=== ab');
            var done=false, hits=0;
            function install(){
              try{
                var txt=new File('/proc/self/maps','r').readAll().toString();
                var re=/^([0-9a-f]+)-[0-9a-f]+ .*\/libsupercell_brawlstars\.so$/m;
                var m=re.exec(txt);
                if(!m){ L('no base'); return; }
                var base=ptr('0x'+m[1]);
                L('base='+base);
                Interceptor.attach(base.add(0x1f84e0),{onEnter:function(a){
                  hits++;
                  L('ENTRY hit='+hits+' r0='+a[0]+' r1='+a[1]+' r2='+a[2]+' r3='+a[3]);
                  try{ var th=Java.use('java.lang.Thread').currentThread(); var st=th.getStackTrace();
                    for(var i=0;i<Math.min(st.length,8);i++) L('   j '+st[i].toString()); }catch(e){}
                  try{ Interceptor.attach(Thread.backtrace(this.context,Backtracer.FUZZY)[0]||ptr(0),{}); }catch(e){}
                }});
                L('attached entry');
              }catch(e){ L('inst err '+e); }
            }
            Java.perform(function(){
              try{
                var A=Java.use('tlb.A');
                L('A.b overloads: '+A.b.overloads.length);
                A.b.overload('tlb.q').implementation=function(app){
                  L('A.b java call');
                  if(!done){ done=true; install(); }
                  return this.b(app);
                };
                L('A.b hooked');
              }catch(e){ L('hook fail '+e); }
            });
            setInterval(function(){ L('hb'); }, 900);
          }
          if(MODE == 'ab2'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function off(a){ try{ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }catch(e){ return String(a); } }
            var t0=Date.now();
            var t=setInterval(function(){
              var mods=Process.enumerateModules().filter(function(m){ return /libsupercell_brawlstars/.test(m.name); });
              if(!mods.length) return; clearInterval(t);
              var base=mods[0].base; L('=== ab2 base='+base);
              try{ Interceptor.attach(base.add(0x499860),{onEnter:function(){ L('ABORT +'+(Date.now()-t0)+'ms callerspc='+off(this.returnAddress)+' tid='+Process.getCurrentThreadId()); }}); L('hooked abort veneer'); }catch(e){ L('fail '+e); }
              try{ Interceptor.attach(base.add(0x4999b0),{onEnter:function(){ L('IDX25 +'+(Date.now()-t0)+'ms caller='+off(this.returnAddress)+' r0='+this.context.r0+' tid='+Process.getCurrentThreadId()); }}); L('hooked idx25'); }catch(e){ L('fail25 '+e); }
            },100);
            setInterval(function(){ L('hb +'+(Date.now()-t0)+'ms'); },2000);
          }
          if(MODE == 'vh'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function hx(p,n){ try{ var b=new Uint8Array(p.readByteArray(n)), o=''; for(var i=0;i<b.length;i++) o+=('0'+b[i].toString(16)).slice(-2); return o; }catch(e){ return 'ERR'; } }
            var t=setInterval(function(){
              var mods=Process.enumerateModules().filter(function(m){ return /libsupercell_brawlstars/.test(m.name); });
              if(!mods.length) return; clearInterval(t);
              var base=mods[0].base; L('=== vh base='+base);
              try{ Interceptor.attach(base.add(0x325968).or(1),{
                onEnter:function(a){
                  var n=a[1].toInt32(); if(n<0||n>0x4000) n=0x100;
                  L('HASH in len='+n+' ptr='+a[0]+' flag='+a[3]+' ctx='+a[2]+' data='+hx(a[0],Math.min(n,0x180)));
                  this.ctx=a[2];
                },
                onLeave:function(r){ L('HASH ret='+r+' ctx='+hx(this.ctx,0x80)); }
              }); L('hooked hash'); }catch(e){ L('fail '+e); }
            },100);
          }
          if(MODE == 'mem4'){
            var modsRange=null;
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function hx(ab){ var b=new Uint8Array(ab), o=''; for(var i=0;i<b.length;i++) o+=('0'+b[i].toString(16)).slice(-2); return o; }
            var t=setInterval(function(){
              var mods=Process.enumerateModules().filter(function(m){ return /libsupercell_brawlstars/.test(m.name); });
              if(!mods.length) return; clearInterval(t);
              var base=mods[0].base; L('=== mem4 base='+base); modsRange=[base, base.add(mods[0].size)];
              L('dump 1f8580: '+hx(base.add(0x1f8580).readByteArray(0x40)));
              L('dump 41b024: '+hx(base.add(0x41b024).readByteArray(0x10)));
              [[0x1f84e0,'bridge-entry'],[0x1f8594,'epilogue'],[0x1f85b2,'abort'],[0x41b024,'abortwrap']].forEach(function(pa){
                try{ Interceptor.attach(base.add(pa[0]).or(1),{onEnter:function(a){
                  L('HIT '+pa[1]+' tid='+Process.getCurrentThreadId()+' r0='+a[0]+' lr='+this.returnAddress+' sp='+this.context.sp);
                  if(pa[1]=='abort'){
                    try{ L('  btA '+Thread.backtrace(this.context, Backtracer.ACCURATE).map(function(a){ return where(a); }).join(' < ')); }catch(e){ L('  btA fail '+e); }
                    try{ L('  btF '+Thread.backtrace(this.context, Backtracer.FUZZY).map(function(a){ return where(a); }).join(' < ')); }catch(e){ L('  btF fail '+e); }
                    try{ var sp=this.context.sp, n=0x300/4, out=[];
                      for(var i=0;i<n;i++){ var v=sp.add(i*4).readU32(); if(v>modsRange[0] && v<modsRange[1]) out.push('sp+0x'+(i*4).toString(16)+'=0x'+(v-modsRange[0]).toString(16)); }
                      L('  stackcands '+out.join(' ')); }catch(e){ L('  scanfail '+e); }
                  }
                }}); L('hooked '+pa[1]); }catch(e){ L('fail '+pa[1]+' '+e); }
              });
            },100);
          }
          if(MODE == 'mem3'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function where(a){ try{ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }catch(e){ return String(a); } }
            var t=setInterval(function(){
              var mods=Process.enumerateModules().filter(function(m){ return /libsupercell_brawlstars/.test(m.name); });
              if(!mods.length) return; clearInterval(t);
              var base=mods[0].base; L('=== mem3 base='+base);
              [0x1f8590,0x3205e0,0x34bbe0].forEach(function(o){
                L('mem @'+o.toString(16)+': '+base.add(o).readByteArray(24));
              });
              [[0x1f8594,'epilogue'],[0x1f85b2,'abortsite'],[0x3205ea,'stateforce'],[0x34bb34,'panicentry']].forEach(function(pa){
                try{ Interceptor.attach(base.add(pa[0]).or(1),{onEnter:function(){ L('HIT '+pa[1]+' tid='+Process.getCurrentThreadId()+' lr='+where(this.returnAddress)+' bt '+bt(this.context)); }}); L('hooked '+pa[1]); }catch(e){ L('fail '+pa[1]+' '+e); }
              });
              setInterval(function(){ L('mem recheck 1f8594: '+base.add(0x1f8594).readByteArray(12)); },2000);
            },100);
          }
          if(MODE == 'fk'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function where(a){ try{ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }catch(e){ return String(a); } }
            L('=== fk');
            ['fork','vfork','clone','__clone','pthread_create','waitpid'].forEach(function(n){
              var f=E(n); L(n+'='+f);
              if(!f) return;
              try{
                Interceptor.attach(f,{onEnter:function(a){ L('CALL '+n+' r0='+a[0]+' r1='+a[1]+' lr='+where(this.returnAddress)+' bt '+bt(this.context)); },
                                     onLeave:function(r){ L('RET  '+n+' -> '+r+' bt0='+where(this.context.lr)); }});
              }catch(e){ L('attach fail '+n+' '+e); }
            });
            setInterval(function(){ L('hb'); },3000);
          }
          if(MODE == 'sv'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function comm(tid){ try{ return new File('/proc/self/task/'+tid+'/comm','r').readAll().toString().trim(); }catch(e){ return '?'; } }
            function where(a){ try{ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }catch(e){ return String(a); } }
            var base=null;
            var t=setInterval(function(){
              var mods=Process.enumerateModules().filter(function(m){ return /libsupercell_brawlstars/.test(m.name); });
              if(!mods.length) return; clearInterval(t);
              base=mods[0].base; L('=== sv base='+base);
              [[0x465c50,'killstub'],[0x465c58,'killsvc']].forEach(function(pa){
                try{ Interceptor.attach(base.add(pa[0]),{onEnter:function(a){
                  var tid=Process.getCurrentThreadId();
                  L(pa[1]+' r0='+a[0]+' r1='+a[1]+' tid='+tid+' comm='+comm(tid)+' lr='+where(this.returnAddress)+' bt '+bt(this.context));
                  try{ var st=Java.use('java.lang.Thread').currentThread().getStackTrace(); for(var i=0;i<Math.min(st.length,7);i++) L('  j '+st[i]); }catch(e){}
                }}); L('hooked '+pa[1]); }catch(e){ L('fail '+pa[1]+' '+e); }
              });
            },100);
            setInterval(function(){ L('hb'); },3000);
          }
          if(MODE == 'kl'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function comm(tid){ try{ return new File('/proc/self/task/'+tid+'/comm','r').readAll().toString().trim(); }catch(e){ return '?'; } }
            function where(a){ try{ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }catch(e){ return String(a); } }
            function id(){ var t=Process.getCurrentThreadId(); return 'tid='+t+' comm='+comm(t); }
            ['kill','raise','pthread_kill','abort'].forEach(function(n){
              var f=E(n); L('sym '+n+'='+f);
              if(f) Interceptor.attach(f,{onEnter:function(a){
                L(n+'('+a[0]+','+a[1]+') '+id()+' lr='+where(this.returnAddress)+' bt '+bt(this.context));
                try{ var st=Java.use('java.lang.Thread').currentThread().getStackTrace(); for(var i=0;i<Math.min(st.length,7);i++) L('  j '+st[i]); }catch(e){}
              }});
            });
            ['sinkA:0x1916cc','sinkB:0x191ab0'].forEach(function(sp){
              var n=sp.split(':')[0], off=parseInt(sp.split(':')[1]);
              var base=null;
              var t=setInterval(function(){
                var mods=Process.enumerateModules().filter(function(m){ return /libsupercell_brawlstars/.test(m.name); });
                if(!mods.length) return; clearInterval(t);
                base=mods[0].base; L('base='+base);
                Interceptor.attach(base.add(off).or(1),{onEnter:function(a){ L(n+' r0='+a[0]+' r1='+a[1]+' r2='+a[2]+' '+id()+' bt '+bt(this.context)); }});
                L('hooked '+n);
              },100);
            });
            setInterval(function(){ L('hb'); },3000);
          }
          if(MODE == 've'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function comm(tid){ try{ return new File('/proc/self/task/'+tid+'/comm','r').readAll().toString().trim(); }catch(e){ return '?'; } }
            function where(a){ try{ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }catch(e){ return String(a); } }
            var base=null;
            function install(){
              var mods=Process.enumerateModules().filter(function(m){ return /libsupercell_brawlstars/.test(m.name); });
              if(!mods.length){ L('no base'); return false; }
              base=mods[0].base; L('=== ve base='+base);
              [['abort',0x499860,0],['exit',0x499e30,0],['idx25',0x4999b0,0],['state',0x3205a5,0],['bridge',0x1f84e1,0]].forEach(function(pair){
                try{ Interceptor.attach(base.add(pair[1]),{onEnter:function(a){
                  var tid=Process.getCurrentThreadId();
                  L(pair[0]+' tid='+tid+' comm='+comm(tid)+' r0='+a[0]+' lr='+where(this.returnAddress)+' bt '+bt(this.context));
                  if(pair[0]==='abort'||pair[0]==='exit'){ try{ var st=Java.use('java.lang.Thread').currentThread().getStackTrace(); for(var i=0;i<Math.min(st.length,8);i++) L('  j '+st[i]); }catch(e){} }
                }}); L('hooked '+pair[0]); }catch(e){ L('fail '+pair[0]+' '+e); }
              });
              return true;
            }
            var t=setInterval(function(){ if(install()) clearInterval(t); },100);
            setInterval(function(){ L('hb'); },3000);
          }
          if(MODE == 'vs2'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            var t0=Date.now(), getc=null;
            function st(){ try{ return getc().add(0xb80).readU32(); }catch(e){ return 'e'; } }
            var t=setInterval(function(){
              var mods=Process.enumerateModules().filter(function(m){ return /libsupercell_brawlstars/.test(m.name); });
              if(!mods.length) return; clearInterval(t);
              var base=mods[0].base; L('=== vs2 base='+base);
              getc = new NativeFunction(base.add(0xf11f4).or(1), 'pointer', []);
              try{ Interceptor.attach(base.add(0x3205a4).or(1),{onEnter:function(){ L('VFY enter +'+(Date.now()-t0)+' st='+st()); },onLeave:function(){ L('VFY leave st='+st()); }}); L('h vfy'); }catch(e){ L('f '+e); }
              try{ Interceptor.attach(base.add(0x15ed3c).or(1),{onEnter:function(a){ try{ L('  res val='+a[1].readPointer()); }catch(e){ L('  res '+e); } }}); L('h res'); }catch(e){ L('f '+e); }
              try{ Interceptor.attach(base.add(0x1f84e0).or(1),{onEnter:function(a){ L('BRIDGE id='+a[2].toInt32()+' +'+(Date.now()-t0)+' st='+st()); }}); L('h bridge'); }catch(e){ L('f '+e); }
              try{ Interceptor.attach(base.add(0x13c744).or(1),{onEnter:function(){ L('DISPATCH-VFY +'+(Date.now()-t0)+' st='+st()); }}); L('h disp'); }catch(e){ L('f '+e); }
            },100);
            setInterval(function(){ L('hb +'+(Date.now()-t0)+' st='+st()); },1500);
          }
          if(MODE == 'vs'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function off(a){ try{ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }catch(e){ return String(a); } }
            var t0=Date.now();
            var t=setInterval(function(){
              var mods=Process.enumerateModules().filter(function(m){ return /libsupercell_brawlstars/.test(m.name); });
              if(!mods.length) return; clearInterval(t);
              var base=mods[0].base; L('=== vs base='+base);
              var ctx=null;
              try{ Interceptor.attach(base.add(0xf11f4).or(1),{onEnter:function(){},onLeave:function(r){ ctx=r; }}); L('h f11f4'); }catch(e){ L('f '+e); }
              try{ Interceptor.attach(base.add(0x3205a4).or(1),{onEnter:function(){ L('VFY enter +'+(Date.now()-t0)+' tid='+Process.getCurrentThreadId()+' ctx='+ctx+' st='+(ctx?ctx.add(0xb80).readU32():'?')); },onLeave:function(){ L('VFY leave st='+(ctx?ctx.add(0xb80).readU32():'?')+' out='+ctx.add(0x80).readPointer()); }}); L('h vfy'); }catch(e){ L('f '+e); }
              try{ Interceptor.attach(base.add(0x15ed3c).or(1),{onEnter:function(a){ var f=a[1]; L('  res field='+f+' val='+f.readPointer()); },onLeave:function(r){ L('  res out0='+this.o0.readByteArray(4)); }}); L('h res'); }catch(e){ L('f '+e); }
              try{ Interceptor.attach(base.add(0x1f84e0).or(1),{onEnter:function(a){ L('BRIDGE id='+a[2].toInt32()+' +'+(Date.now()-t0)+' st='+(ctx?ctx.add(0xb80).readU32():'?')); }}); L('h bridge'); }catch(e){ L('f '+e); }
              try{ Interceptor.attach(base.add(0x13c744).or(1),{onEnter:function(){ L('DISPATCH-VFY +'+(Date.now()-t0)+' st='+(ctx?ctx.add(0xb80).readU32():'?')); }}); L('h disp'); }catch(e){ L('f '+e); }
            },100);
            setInterval(function(){ L('hb +'+(Date.now()-t0)+' st='+(ctx?ctx.add(0xb80).readU32():'?')); },1500);
          }
          if(MODE == 'exc'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function off(a){ try{ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }catch(e){ return String(a); } }
            L('=== exc');
            Process.setExceptionHandler(function(d){
              try{
                L('EXC sig='+d.signal+' addr='+d.address+' pc='+off(d.context.pc)+' sp='+d.context.sp+' tid='+Process.getCurrentThreadId());
                L(' btA '+Thread.backtrace(d.context, Backtracer.ACCURATE).map(off).join(' < '));
                L(' btF '+Thread.backtrace(d.context, Backtracer.FUZZY).map(off).join(' < '));
                L(' regs r0='+d.context.r0+' r1='+d.context.r1+' r2='+d.context.r2+' r3='+d.context.r3+' r4='+d.context.r4+' r5='+d.context.r5);
              }catch(e){}
              return false;
            });
            setInterval(function(){ L('hb'); },3000);
          }
          if(MODE == 'mc'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function off(a){ try{ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }catch(e){ return String(a); } }
            function hex(p,n){ try{ var u=new Uint8Array(p.readByteArray(n)); var h=''; for(var i=0;i<u.length;i++) h+=('0'+u[i].toString(16)).slice(-2); return h; }catch(e){ return '?' } }
            var t0=Date.now();
            var TGT=[0x98,0x19,0xad,0xb5,0x6b,0xa1,0x8f,0xac];
            function hookm(n){
              try{ var f=E(n); if(!f) return; Interceptor.attach(f,{onEnter:function(a){
                var l=a[2].toInt32(); if(l<16||l>64) return;
                L('MC '+n+' len='+l+' a='+hex(a[0],Math.min(l,32))+' b='+hex(a[1],Math.min(l,32))+' bt='+Thread.backtrace(this.context,Backtracer.FUZZY).slice(0,6).map(off).join(' < '));
              }}); L('h '+n); }catch(e){ L('f '+n+' '+e); }
            }
            hookm('memcmp'); hookm('strncmp'); hookm('strcmp');
            var scanned=false;
            setInterval(function(){
              L('hb +'+(Date.now()-t0));
              if(scanned) return;
              try{
                var m=Process.findModuleByName('libsupercell_brawlstars.so');
                if(!m) return;
                var r=Process.findRangeByAddress(m.base.add(0x49a000));
                if(!r) return;
                scanned=true;
                var data=new Uint8Array(r.base.readByteArray(Math.min(r.size,0x40000)));
                var hits=[];
                for(var i=0;i+8<=data.length;i++){ if(data[i]==TGT[0]&&data[i+1]==TGT[1]&&data[i+2]==TGT[2]&&data[i+3]==TGT[3]) hits.push(i); }
                L('SCAN len='+data.length+' hits='+hits.length+' at='+hits.slice(0,8).map(function(x){return '0x'+x.toString(16);}).join(','));
              }catch(e){ L('scan fail '+e); }
            },150);
          }
          if(MODE == 'mp2'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function off(a){ try{ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }catch(e){ return String(a); } }
            var t0=Date.now(), n=0;
            try{ var m=E('mprotect'); Interceptor.attach(m,{onEnter:function(a){ var c=off(this.returnAddress); if(c.indexOf('libsupercell')<0) return; if(n++>400) return; L('MPROT '+a[0]+' len='+a[1].toInt32()+' prot='+a[2].toInt32()+' +'+(Date.now()-t0)+' call='+c); }}); L('h mp'); }catch(e){ L('f '+e); }
            
            setInterval(function(){ L('hb +'+(Date.now()-t0)); },2000);
          }
          if(MODE == 'rwx'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function off(a){ try{ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }catch(e){ return String(a); } }
            var t0=Date.now(), done=false;
            try{ var o=E('android_dlopen_ext'); Interceptor.attach(o,{onEnter:function(a){ try{ L('DLOPEN '+a[0].readCString()); }catch(e){} },onLeave:function(){ if(done) return; try{ var m=Process.findModuleByName('libsupercell_brawlstars.so'); if(!m) return; Memory.protect(m.base, 0x49a000, 'rwx'); done=true; L('RWX done base='+m.base); }catch(e){ L('rwx fail '+e); } }}); L('h dlopen'); }catch(e){ L('f '+e); }
            try{ var g=Process.findModuleByName('libsupercell_brawlstars.so'); }catch(e){}
            var hooked=false;
            setInterval(function(){ if(hooked) return; var m=null; try{ m=Process.findModuleByName('libsupercell_brawlstars.so'); }catch(e){} if(!m) return; hooked=true; try{ Interceptor.attach(m.base.add(0x4616f4).or(1),{onEnter:function(a){ L('W4616f4 r0='+a[0]+' r1='+a[1]+' r2='+a[2]+' tid='+Process.getCurrentThreadId()); }}); L('h 4616f4'); }catch(e){ L('f '+e); } },50);
            Process.setExceptionHandler(function(d){ try{
              var pc=d.context.pc;
              L('EXC addr='+d.address+' pc='+off(pc)+' lr='+off(d.context.lr)+' r0='+d.context.r0+' r2='+d.context.r2);
              L('  mempc '+pc.readByteArray(24).__proto__ ? '' : '');
              var m=Process.findModuleByName('libsupercell_brawlstars.so');
              var st=m.base.add(0x466b00);
              for(var k=0;k<4;k++){ var p2=st.add(k*0x40); var u2=new Uint8Array(p2.readByteArray(0x40)); var h2=''; for(var i=0;i<u2.length;i++) h2+=('0'+u2[i].toString(16)).slice(-2)+' '; L('  '+p2.sub(m.base)+' '+h2); }
            }catch(e){ L('exc err '+e); } return false; });
            setInterval(function(){ L('hb +'+(Date.now()-t0)); },2000);
          }
          if(MODE == 'mp'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function off(a){ try{ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }catch(e){ return String(a); } }
            var t0=Date.now();
            try{ var m=E('mprotect'); if(m) Interceptor.attach(m,{onEnter:function(a){ L('MPROT '+a[0]+' len='+a[1].toInt32()+' prot='+a[2].toInt32()+' +'+(Date.now()-t0)+' call='+off(this.returnAddress)); }}); L('h mp'); }catch(e){ L('f '+e); }
            try{ var m2=E('mmap'); if(m2) Interceptor.attach(m2,{onEnter:function(a){ this.l=a[1].toInt32(); this.p=a[2].toInt32(); },onLeave:function(r){ if(this.p&4||this.p&2) L('MMAP len='+this.l+' prot='+this.p+' -> '+r+' call='+off(this.returnAddress)); }}); L('h mmap'); }catch(e){ L('f '+e); }
            Process.setExceptionHandler(function(d){
              try{ L('EXC sig='+d.signal+' addr='+d.address+' pc='+off(d.context.pc)+' lr='+off(d.context.lr)+' sp='+d.context.sp);
                L(' btA '+Thread.backtrace(d.context,Backtracer.ACCURATE).slice(0,12).map(off).join(' < '));
              }catch(e){}
              return false;
            });
            setInterval(function(){ L('hb +'+(Date.now()-t0)); },2000);
          }
          if(MODE == 'dsym'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function off(a){ try{ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }catch(e){ return String(a); } }
            var t0=Date.now();
            try{ var d=E('dlsym'); if(d) Interceptor.attach(d,{onEnter:function(a){ this.n=a[1]; this.h=a[0]; },onLeave:function(r){ try{ var n=this.n.readCString(); if(/JNI|Java_/.test(n)) L('DLSYM '+n+' -> '+r+' ('+(r.isNull()?'null':off(r))+')'); }catch(e){} }}); L('h dlsym'); }catch(e){ L('f '+e); }
            try{ var o=E('android_dlopen_ext'); if(o) Interceptor.attach(o,{onEnter:function(a){ try{ L('DLOPEN '+a[0].readCString()); }catch(e){} }}); L('h dlopen'); }catch(e){ L('f '+e); }
            try{ var f2=E('__loader_dlopen'); if(f2) Interceptor.attach(f2,{onEnter:function(a){ try{ L('LDLOPEN '+a[0].readCString()); }catch(e){} }}); }catch(e){}
            setInterval(function(){ L('hb +'+(Date.now()-t0)); },2000);
          }
          if(MODE == 'kp'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function off(a){ try{ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }catch(e){ return String(a); } }
            var t0=Date.now();
            try{ var k=E('kill'); if(k) Interceptor.attach(k,{onEnter:function(a){ L('KILL '+a[0].toInt32()+' sig='+a[1].toInt32()+' +'+(Date.now()-t0)+' bt='+Thread.backtrace(this.context,Backtracer.ACCURATE).slice(0,12).map(off).join(' < ')); }}); }catch(e){ L('fk '+e); }
            try{ var g=E('tgkill'); if(g) Interceptor.attach(g,{onEnter:function(a){ L('TGKILL '+a[1].toInt32()+' sig='+a[2].toInt32()+' bt='+Thread.backtrace(this.context,Backtracer.ACCURATE).slice(0,12).map(off).join(' < ')); }}); }catch(e){ L('fg '+e); }
            try{
              Java.perform(function(){
                var P2 = Java.use('android.os.Process');
                P2.sendSignal.implementation = function(pid, sig){ L('JsendSignal pid='+pid+' sig='+sig+'\n'+Java.use('android.util.Log').getStackTraceString(Java.use('java.lang.Throwable').$new())); return this.sendSignal(pid,sig); };
                P2.killProcess.implementation = function(pid){ L('JkillProcess pid='+pid+'\n'+Java.use('android.util.Log').getStackTraceString(Java.use('java.lang.Throwable').$new())); return this.killProcess(pid); };
                L('java hooks ok');
              });
            }catch(e){ L('fjava '+e); }
            setInterval(function(){ L('hb +'+(Date.now()-t0)); },2000);
          }
          if(MODE == 'rep2'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function off(a){ try{ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }catch(e){ return String(a); } }
            var t0=Date.now();
            var t=setInterval(function(){
              var mods=Process.enumerateModules().filter(function(m){ return /libsupercell_brawlstars/.test(m.name); });
              if(!mods.length) return; clearInterval(t);
              var base=mods[0].base; L('=== rep2 base='+base);
              try{ Interceptor.attach(base.add(0x2bb46c).or(1),{onEnter:function(a){ L('PUSH r0='+a[0]+' +'+(Date.now()-t0)+' bt='+Thread.backtrace(this.context,Backtracer.ACCURATE).slice(0,14).map(off).join(' < ')); }}); L('h push'); }catch(e){ L('f '+e); }
              try{ Interceptor.attach(base.add(0x191808).or(1),{onEnter:function(a){ L('REPORT code='+a[0].toInt32()+' +'+(Date.now()-t0)+' bt='+Thread.backtrace(this.context,Backtracer.ACCURATE).slice(0,14).map(off).join(' < ')); }}); L('h rep'); }catch(e){ L('f '+e); }
              try{ Interceptor.attach(base.add(0x12f758).or(1),{onEnter:function(a){ L('DISP r0='+a[0]+' r1='+a[1]+' bt='+Thread.backtrace(this.context,Backtracer.ACCURATE).slice(0,10).map(off).join(' < ')); }}); L('h disp'); }catch(e){ L('f '+e); }
              try{ Interceptor.attach(base.add(0x4644dd).or(1),{onEnter:function(){ L('F4644dd ENTER'); }}); L('h 4644dd'); }catch(e){ L('f '+e); }
              try{ Interceptor.attach(base.add(0x409165).or(1),{onEnter:function(){ L('F409165 ENTER bt='+Thread.backtrace(this.context,Backtracer.ACCURATE).slice(0,10).map(off).join(' < ')); }}); L('h 409165'); }catch(e){ L('f '+e); }
            },50);
            setInterval(function(){ L('hb +'+(Date.now()-t0)); },2000);
          }
          if(MODE == 'rep'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function off(a){ try{ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }catch(e){ return String(a); } }
            var t0=Date.now();
            var t=setInterval(function(){
              var mods=Process.enumerateModules().filter(function(m){ return /libsupercell_brawlstars/.test(m.name); });
              if(!mods.length) return; clearInterval(t);
              var base=mods[0].base; L('=== rep base='+base);
              try{ Interceptor.attach(base.add(0x191808).or(1),{onEnter:function(a){ var m=''; try{ m=a[1].readCString(); }catch(e){} L('REPORT code='+a[0].toInt32()+' msg='+m+' caller='+off(this.returnAddress)+' bt='+Thread.backtrace(this.context,Backtracer.ACCURATE).slice(0,10).map(off).join(' < ')); }}); L('h rep808'); }catch(e){ L('f '+e); }
              try{ Interceptor.attach(base.add(0x1916cc).or(1),{onEnter:function(a){ L('SETCODE '+a[0].toInt32()+' caller='+off(this.returnAddress)); }}); L('h repcc'); }catch(e){ L('f '+e); }
              try{ Interceptor.attach(base.add(0x2bb46c).or(1),{onEnter:function(a){ L('THROW2bb4 r0='+a[0].toInt32()+' caller='+off(this.returnAddress)); }}); L('h exc'); }catch(e){ L('f '+e); }
              try{ Interceptor.attach(base.add(0x499860),{onEnter:function(){ L('ABORT caller='+off(this.returnAddress)); }}); L('h abort'); }catch(e){ L('f '+e); }
              try{ Interceptor.attach(base.add(0x1f84e0).or(1),{onEnter:function(a){ L('BRIDGE id='+a[2].toInt32()+' +'+(Date.now()-t0)+' st='+(function(){try{return new NativeFunction(base.add(0xf11f4).or(1),'pointer',[])().add(0xb80).readU32();}catch(e){return 'e';}})()); }}); L('h bridge'); }catch(e){ L('f '+e); }
            },50);
            setInterval(function(){ L('hb +'+(Date.now()-t0)); },2000);
          }
          if(MODE == 'ab4'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function off(a){ try{ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }catch(e){ return String(a); } }
            var t0=Date.now();
            var t=setInterval(function(){
              var mods=Process.enumerateModules().filter(function(m){ return /libsupercell_brawlstars/.test(m.name); });
              if(!mods.length) return; clearInterval(t);
              var base=mods[0].base; L('=== ab4 base='+base);
              try{ Interceptor.attach(base.add(0x499860),{onEnter:function(){ L('ABORT +'+(Date.now()-t0)+' caller='+off(this.returnAddress)+' tid='+Process.getCurrentThreadId()); }}); L('hooked veneer'); }catch(e){ L('fail '+e); }
            },100);
            setInterval(function(){ L('hb +'+(Date.now()-t0)); },2000);
          }
          if(MODE == 'ab3'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function tasks(){ try{ var d=new File('/proc/self/task','r'); }catch(e){}
              var out='';
              try{ var ls=File.readAllText ? null : null; }catch(e){}
              try{ var f=new File('/proc/self/task','r'); }catch(e){}
              try{
                var fd=File.opendir ? null : null;
              }catch(e){}
              return out; }
            function comm(tid){ try{ return new File('/proc/self/task/'+tid+'/comm','r').readAll().toString().trim(); }catch(e){ return '?'; } }
            var a=E('abort');
            L('=== ab3 abort='+a);
            if(a) Interceptor.attach(a,{onEnter:function(){
              var tid=Process.getCurrentThreadId();
              L('ABORT tid='+tid+' comm='+comm(tid)+' lr='+where(this.returnAddress)+' ctxpc='+where(this.context.pc));
              L('  bt '+bt(this.context));
              try{ var st=Java.use('java.lang.Thread').currentThread().getStackTrace(); for(var i=0;i<Math.min(st.length,6);i++) L('  j '+st[i]); }catch(e){ L('  jfail '+e); }
            }});
            var x=E('exit'); L('exit='+x);
            if(x) Interceptor.attach(x,{onEnter:function(o){ L('EXIT code='+o[0]+' tid='+Process.getCurrentThreadId()+' bt '+bt(this.context)); }});
            var xd=E('_exit'); L('_exit='+xd);
            if(xd) Interceptor.attach(xd,{onEnter:function(o){ L('_EXIT code='+o[0]+' tid='+Process.getCurrentThreadId()+' bt '+bt(this.context)); }});
            setInterval(function(){ L('hb '+Process.getCurrentThreadId()); },2000);
          }
          if(MODE == 'ab2'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function where(a){ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }
            L('=== ab2');
            var done=false, hits=0;
            function install(){
              try{
                var mods=Process.enumerateModules().filter(function(m){ return /libsupercell_brawlstars/.test(m.name); });
                if(!mods.length){ L('no base'); return; }
                var base=mods[0].base;
                L('base='+base+' size='+mods[0].size);
                Interceptor.attach(base.add(0x1f84e0),{onEnter:function(a){
                  hits++; if(hits>15) return;
                  L('ENTRY hit='+hits+' r0='+a[0]+' r1='+a[1]+' r2='+a[2]+' r3='+a[3]);
                  try{ var th=Java.use('java.lang.Thread').currentThread(); var st=th.getStackTrace();
                    for(var i=0;i<Math.min(st.length,8);i++) L('   j '+st[i].toString()); }catch(e){}
                }});
                L('attached entry');
              }catch(e){ L('inst err '+e); }
            }
            Java.perform(function(){
              try{
                var A=Java.use('tlb.A');
                A.b.overloads.forEach(function(ov,k){
                  ov.implementation=function(){ var args=Array.prototype.slice.call(arguments);
                    L('A.b call ov'+k+' n='+args.length);
                    if(!done){ done=true; install(); }
                    return ov.apply(this, args); };
                });
                L('A.b hooked n='+A.b.overloads.length);
              }catch(e){ L('hook fail '+e); }
            });
            setInterval(function(){ L('hb'); }, 900);
          }
          if(MODE == 'pre'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function where(a){ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }
            function hx(p,n){ try{ return Array.from(new Uint8Array(p.readByteArray(Math.min(n,32)))).map(function(x){return('0'+x.toString(16)).slice(-2);}).join(' '); }catch(e){ return 'err'; } }
            L('=== pre');
            Java.perform(function(){
              try{
                var ctx=Java.use('android.app.ActivityThread').currentApplication().getApplicationContext();
                var dir=ctx.getApplicationInfo().nativeLibraryDir.value;
                var p=dir+'/libsupercell_brawlstars.so';
                L('path='+p);
                var h=Module.load(p);
                L('loaded '+h.name+' base='+h.base+' size='+h.size);
                var e=Module.findExportByName(h.name,'JNI_OnLoad');
                L('JNI_OnLoad='+e);
                if(e) Interceptor.attach(e,{onEnter:function(a){ L('JOL enter vm='+a[0]+' env='+a[1]); try{ L(' bt '+Thread.backtrace(this.context,Backtracer.FUZZY).slice(0,6).map(where).join(' < ')); }catch(x){} },
                  onLeave:function(r){ L('JOL ret='+r); }});
                var rep=h.base.add(0xe41a0);
                Interceptor.attach(rep,{onEnter:function(a){
                  var mm=Process.findModuleByAddress(this.returnAddress);
                  var off = mm && /libsupercell/.test(mm.name) ? this.returnAddress.sub(mm.base).toInt32() : -1;
                  if(off<0) return;
                  var s='';
                  try{ s=a[1].readCString(); }catch(x){ s='?'; }
                  L('REPORT str=['+s+'] len='+a[3]+' from '+where(this.returnAddress));
                  try{ L(' bt '+Thread.backtrace(this.context,Backtracer.FUZZY).slice(0,10).map(where).join(' < ')); }catch(x){}
                }});
                L('report hooked');
              }catch(err){ L('pre fail '+err); }
            });
            setInterval(function(){ L('hb'); }, 900);
          }
          if(MODE == 'dl1'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function where(a){ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }
            function hx(p,n){ try{ return Array.from(new Uint8Array(p.readByteArray(Math.min(n,32)))).map(function(x){return('0'+x.toString(16)).slice(-2);}).join(' '); }catch(e){ return 'err'; } }
            L('=== dl1');
            var armed=false;
            function attachAll(name){
              if(armed) return; armed=true;
              try{
                var mod=Process.findModuleByName(name);
                if(!mod){ L('no mod'); return; }
                L('module base='+mod.base);
                var e=Module.findExportByName(name,'JNI_OnLoad');
                if(e) Interceptor.attach(e,{onEnter:function(a){ L('JOL enter vm='+a[0]+' env='+a[1]);
                    try{ L(' bt '+Thread.backtrace(this.context,Backtracer.FUZZY).slice(0,8).map(where).join(' < ')); }catch(x){} },
                  onLeave:function(r){ L('JOL ret='+r); }});
                Interceptor.attach(mod.base.add(0xe41a0),{onEnter:function(a){
                  var mm=Process.findModuleByAddress(this.returnAddress);
                  var off = mm && /libsupercell/.test(mm.name) ? this.returnAddress.sub(mm.base).toInt32() : -1;
                  if(off<0) return;
                  var s=''; try{ s=a[1].readCString(); }catch(x){ s='?'; }
                  L('REPORT ['+s+'] len='+a[3]+' from 0x'+off.toString(16));
                  try{ L(' bt '+Thread.backtrace(this.context,Backtracer.FUZZY).slice(0,12).map(where).join(' < ')); }catch(x){}
                }});
                var st=mod.base.add(0x4c621e);
                Interceptor.attach(mod.base.add(0x3205a4),{onEnter:function(a){ this.st=st; L('VERIFY enter r0='+a[0]+' state='+st.readU32()); },
                  onLeave:function(r){ L('VERIFY leave ret='+r+' state='+this.st.readU32()); }});
                var ab=E('abort');
                if(ab) Interceptor.attach(ab,{onEnter:function(){ var ra=this.returnAddress; var mm=Process.findModuleByAddress(ra);
                  if(mm && /libsupercell/.test(mm.name)) L('ABORT from '+where(ra)+' state='+st.readU32()); }});
                L('attached all');
              }catch(err){ L('attach err '+err); }
            }
            ['android_dlopen_ext','dlopen'].forEach(function(fn){
              var f=Module.findExportByName(null,fn);
              if(!f) { L('no '+fn); return; }
              Interceptor.attach(f,{onEnter:function(a){ try{ this.p=a[0].readCString(); }catch(e){ this.p=null; } },
                onLeave:function(){ if(this.p && /libsupercell_brawlstars/.test(this.p)) { L('dlopen done '+this.p); attachAll('libsupercell_brawlstars.so'); } }});
            });
            setInterval(function(){ L('hb'); }, 900);
          }
          if(MODE == 'dl3'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function where(a){ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }
            L('=== dl2');
            var mod=null, pend=[], iv=null, armed=false;
            function tryAttach(name, addr, hooks){
              if(!hooks[name]) return;
              try{ Interceptor.attach(addr, hooks[name]); L('ok '+name); delete hooks[name]; }catch(e){}
            }
            function start(){
              if(iv) return;
              var hooks={
                rep:{onEnter:function(a){ var mm=Process.findModuleByAddress(this.returnAddress);
                    var off = mm && /libsupercell/.test(mm.name) ? this.returnAddress.sub(mm.base).toInt32() : -1;
                    if(off<0) return;
                    var s=''; try{ s=a[1].readCString(); }catch(x){ s='?'; }
                    L('REPORT ['+s+'] from 0x'+off.toString(16));
                    try{ L(' bt '+Thread.backtrace(this.context,Backtracer.FUZZY).slice(0,12).map(where).join(' < ')); }catch(x){}
                  }},
                fmt:{onEnter:function(a){ var mm=Process.findModuleByAddress(this.returnAddress);
                    var off = mm && /libsupercell/.test(mm.name) ? this.returnAddress.sub(mm.base).toInt32() : -1;
                    if(off<0) return; L('FMT from 0x'+off.toString(16)+' r0='+a[0]+' r1='+a[1]+' r2='+a[2]);
                  }},
                ver:{onEnter:function(a){ this.st=mod.base.add(0x4c621e); L('VERIFY enter state='+this.st.readU32()); },
                     onLeave:function(r){ L('VERIFY leave ret='+r+' state='+this.st.readU32()); }},
                ab:{onEnter:function(){ var ra=this.returnAddress; var mm=Process.findModuleByAddress(ra);
                     if(mm && /libsupercell/.test(mm.name)) L('ABORT from '+where(ra)+' state='+mod.base.add(0x4c621e).readU32()); }}
              };
              var ab=E('abort'); if(ab) hooks.ab.ptr=ab;
              iv=setInterval(function(){
                try{ tryAttach('rep', mod.base.add(0xffe38), hooks);
                     tryAttach('fmt', mod.base.add(0xffce4), hooks);
                     tryAttach('ver', mod.base.add(0x3205a4), hooks);
                     if(ab && !armed){ try{ Interceptor.attach(ab,hooks.ab); armed=true; L('ok abort'); }catch(x){} }
                     if(!hooks.rep && !hooks.fmt && !hooks.ver && armed) clearInterval(iv);
                }catch(x){}
              }, 3);
            }
            ['android_dlopen_ext','dlopen'].forEach(function(fn){
              var f=Module.findExportByName(null,fn); if(!f) return;
              Interceptor.attach(f,{onEnter:function(a){ try{ this.p=a[0].readCString(); }catch(e){ this.p=null; } },
                onLeave:function(){ if(this.p && /libsupercell_brawlstars/.test(this.p)) {
                  mod=Process.findModuleByName('libsupercell_brawlstars.so'); L('loaded base='+(mod&&mod.base)); if(mod) start(); } }});
            });
            setInterval(function(){ L('hb'); }, 900);
          }
          if(MODE == 'ex1'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function where(a){ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }
            L('=== ex1');
            var mod=null;
            function armAll(){
              if(!mod) return;
              var st=mod.base.add(0x4c621e);
              ['exit','_exit','__exit','exit_group','__exit_group','_Exit'].forEach(function(n){
                var f=Module.findExportByName(null,n);
                if(!f){ L('nf '+n); return; }
                try{ Interceptor.attach(f,{onEnter:function(a){
                  L('EXIT['+n+'] code='+a[0]+' state='+st.readU32()+' ret='+where(this.returnAddress));
                  try{ L(' bt '+Thread.backtrace(this.context,Backtracer.FUZZY).slice(0,14).map(where).join(' < ')); }catch(x){}
                }}); L('ok '+n); }catch(e){ L('f '+n+' '+e); }
              });
              ['abort','__stack_chk_fail'].forEach(function(n){
                var f=Module.findExportByName(null,n); if(!f) return;
                try{ Interceptor.attach(f,{onEnter:function(){ L('ABORTFN '+n+' from '+where(this.returnAddress)+' state='+st.readU32()); }}); }catch(e){}
              });
              L('armed');
            }
            ['android_dlopen_ext','dlopen'].forEach(function(fn){
              var f=Module.findExportByName(null,fn); if(!f) return;
              Interceptor.attach(f,{onEnter:function(a){ try{ this.p=a[0].readCString(); }catch(e){ this.p=null; } },
                onLeave:function(){ if(this.p && /libsupercell_brawlstars/.test(this.p)) { mod=Process.findModuleByName('libsupercell_brawlstars.so'); L('loaded '+(mod&&mod.base)); armAll(); } }});
            });
            setInterval(function(){ L('hb'); }, 900);
          }
          if(MODE == 'ex2'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function where(a){ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }
            function ds(a){ try{ var d=DebugSymbol.fromAddress(a); return (d.name||'?')+'@'+(d.moduleName||'?'); }catch(e){ return '?'; } }
            L('=== ex2');
            var mod=null, n=0;
            function arm(){
              if(!mod) return;
              var f=Module.findExportByName(null,'__exit');
              if(!f){ L('nf __exit'); return; }
              Interceptor.attach(f,{onEnter:function(a){
                n++; L('EXIT#'+n+' code='+a[0]+' ret='+where(this.returnAddress)+' sym='+ds(this.returnAddress));
                try{
                  var sp=this.context.sp;
                  for(var k=0;k<0x80;k+=4){
                    var v=sp.add(k).readPointer();
                    var m=Process.findModuleByAddress(v);
                    if(m) L('  stk+'+k.toString(16)+' '+m.name+'!0x'+v.sub(m.base).toString(16)+' '+ds(v));
                  }
                }catch(x){}
                try{ L(' acc '+Thread.backtrace(this.context,Backtracer.ACCURATE).slice(0,12).map(function(x){return where(x)+' '+ds(x);}).join(' < ')); }catch(x){}
                if(n<4) { var m2=this.returnAddress.sub(0x40); try{ L(' bytes '+Array.from(new Uint8Array(m2.readByteArray(0x60))).map(function(x){return('0'+x.toString(16)).slice(-2);}).join(' ')); }catch(x){} }
              }});
              L('armed');
            }
            ['android_dlopen_ext','dlopen'].forEach(function(fn){
              var f=Module.findExportByName(null,fn); if(!f) return;
              Interceptor.attach(f,{onEnter:function(a){ try{ this.p=a[0].readCString(); }catch(e){ this.p=null; } },
                onLeave:function(){ if(this.p && /libsupercell_brawlstars/.test(this.p)) { mod=Process.findModuleByName('libsupercell_brawlstars.so'); L('loaded '+(mod&&mod.base)); arm(); } }});
            });
            setInterval(function(){ L('hb'); }, 900);
          }
          if(MODE == 'th1'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function where(a){ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }
            function comm(t){ try{ return new File('/proc/self/task/'+t+'/comm','r').readAll().toString().trim(); }catch(e){ return '?'; } }
            L('=== th1');
            var mod=null, done=false;
            function arm(){
              if(!mod||done) return; done=true;
              [0x4999b0,0x499e30,0x49a3a0].forEach(function(o){
                try{ Interceptor.attach(mod.base.add(o),{onEnter:function(a){
                  L('VENEER 0x'+o.toString(16)+' r0='+a[0]+' tid='+Process.getCurrentThreadId()+' comm='+comm(Process.getCurrentThreadId()));
                  try{ L(' bt '+Thread.backtrace(this.context,Backtracer.ACCURATE).slice(0,10).map(where).join(' < ')); }catch(x){}
                }}); L('ok veneer 0x'+o.toString(16)); }catch(e){ L('f 0x'+o.toString(16)+' '+e); }
              });
              try{ Interceptor.attach(mod.base.add(0x499ac0),{onEnter:function(a){
                L('PTHREAD_CREATE entry='+where(a[2])+' arg='+a[3]);
                try{ L(' bt '+Thread.backtrace(this.context,Backtracer.ACCURATE).slice(0,10).map(where).join(' < ')); }catch(x){}
              }}); L('ok pcreate'); }catch(e){ L('f pcreate '+e); }
              try{
                var f=Module.findExportByName(null,'syscall');
                if(f) Interceptor.attach(f,{onEnter:function(a){ var nr=a[0].toInt32(); if(nr==1||nr==248||nr==94||nr==113) L('SYSCALL nr='+nr+' arg='+a[1]+' comm='+comm(Process.getCurrentThreadId())); }});
                L('ok syscall');
              }catch(e){ L('f syscall '+e); }
            }
            ['android_dlopen_ext','dlopen'].forEach(function(fn){
              var f=Module.findExportByName(null,fn); if(!f) return;
              Interceptor.attach(f,{onEnter:function(a){ try{ this.p=a[0].readCString(); }catch(e){ this.p=null; } },
                onLeave:function(){ if(this.p && /libsupercell_brawlstars/.test(this.p)) { mod=Process.findModuleByName('libsupercell_brawlstars.so'); L('loaded '+(mod&&mod.base)); arm(); } }});
            });
            setInterval(function(){ L('hb'); }, 900);
          }
          if(MODE == 'ex' || MODE == 'ex2'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function where(a){ var m=Process.findModuleByAddress(a); return m?m.name+'!0x'+a.sub(m.base).toString(16):String(a); }
            L('=== ex start');
            ['fork','vfork','clone','clone3','posix_spawn','kill','tgkill','tkill','exit','_exit','_Exit','exit_group','abort','raise','pthread_exit','sigqueue'].forEach(function(n){
              var e=E(n); L('hook '+n+'='+e);
              if(!e) return;
              Interceptor.attach(e,{onEnter:function(a){ L('E '+n+' a0='+a[0]+' a1='+a[1]+' a2='+a[2]+' ra='+where(this.returnAddress)); L('Ebt '+Thread.backtrace(this.context, Backtracer.FUZZY).map(where).join(' < ')); },
                                onLeave:function(r){ if(/fork|clone/.test(n)) L('L '+n+' ret='+r); }});
            });
            var sc=E('syscall');
            if(sc) Interceptor.attach(sc,{onEnter:function(a){ var n=a[0].toInt32(); L('SYS '+n+' ra='+where(this.returnAddress)); }});
            setInterval(function(){ L('hb'); }, 300);
          }
          if(MODE == 'stk'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            var B=null,E=null,n=0,tid=null,stopped=false;
            L('=== stk');
            function where(a){ try{ var m=Process.findModuleByAddress(a); return m?(m.name+'!0x'+a.sub(m.base).toString(16)):String(a); }catch(e){ return String(a); } }
            function stop(){ if(stopped) return; stopped=true; try{ Stalker.unfollow(tid); Stalker.flush(); }catch(e){ L('unf '+e); } L('stopped n='+n); }
            function begin(){
              Process.enumerateModules().forEach(function(x){ if(x.name.indexOf('supercell_brawlstars')>=0){ B=x.base; E=x.base.add(x.size); } });
              if(!B) return;
              L('base '+B+' end '+E);
              var ts=Process.enumerateThreads(); ts.forEach(function(t){ if((t.name||'').indexOf('brawlstars')>=0) tid=t.id; });
              L('tid '+tid);
              if(!tid) return;
              Stalker.follow(tid,{ transform: function(it){
                var c=it.next();
                it.putCallout(function(ctx){
                  var pc=ctx.pc;
                  if(pc.compare(B)<0||pc.compare(E)>0) return;
                  if(n++>6000){ stop(); return; }
                  L('P '+where(pc)+' r0='+ctx.r0+' r1='+ctx.r1+' r2='+ctx.r2+' r3='+ctx.r3+' lr='+where(ctx.lr));
                });
                while(c!==null) c=it.next();
              }});
              L('following');
            }
            var dl=Module.findExportByName(null,'android_dlopen_ext');
            if(dl) Interceptor.attach(dl,{onLeave:function(){ setTimeout(begin,300); }});
          }
          if(MODE == 'pth'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            var B=null, n=0, on=false;
            L('=== pth');
            function install(){
              if(B) return;
              Process.enumerateModules().forEach(function(x){ if(x.name.indexOf('supercell_brawlstars')>=0) B=x.base; });
              if(!B) return;
              [[0x4995d1,'DISP'],[0x4995d5,'bgt_d5d4'],[0x4995d7,'cmp_lr'],[0x4995db,'cmp_r4'],[0x4995df,'mov_2a39'],[0x4995ff,'cmp_r2'],[0x49963b,'r63a'],[0x49964f,'r64e'],[0x499705,'r704'],[0x499715,'EXIT'],[0x499649,'succ_mov']].forEach(function(q){
                Interceptor.attach(B.add(q[0]),{onEnter:function(){ if(!on) return; if(n++>400) return; L(q[1]+' r0=0x'+this.context.r0.toString(16)+' r1=0x'+this.context.r1.toString(16)); }});
              });
              L('hooked');
            }
            var dl=Module.findExportByName(null,'android_dlopen_ext');
            if(dl) Interceptor.attach(dl,{onLeave:function(){ try{ install(); }catch(e){ L('IE '+e); } }});
            setTimeout(function(){ on=true; L('GO'); }, 9000);
          }
          if(MODE == 'dis' || MODE == 'dis2' || MODE == 'tr'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            var B=null, n=0;
            L('=== dis');
            function install(){
              if(B) return;
              Process.enumerateModules().forEach(function(x){ if(x.name.indexOf('supercell_brawlstars')>=0) B=x.base; });
              if(!B) return;
              L('base '+B);
              var buf=[];
              function F(){ if(!buf.length) return; try{ var f=new File(P,'a'); f.write(buf.join('\n')+'\n'); f.flush(); f.close(); }catch(e){} buf=[]; }
              setInterval(F,1500);
              Interceptor.attach(B.add(0x4995d1),{onEnter:function(){ var c=this.context; n++; if(n>3000000) return;
                var h=c.r0.toString(16), fv='?';
                try{ fv='0x'+ptr(c.fp).readU32().toString(16); }catch(e){}
                if(h!='c5e173c'){ buf.push('CHG i='+n+' r0=0x'+h+' fpv='+fv+' lr=0x'+c.lr.toString(16)); F(); return; }
                if(snap[n]){ delete snap[n]; dumpit('SNP',c); return; }
                if(MODE=='dis2' && (n<=40 || n%5000==0)){ buf.push('HB t='+Date.now()+' i='+n+' sp=0x'+c.sp.toString(16)+' fpv='+fv); }
                if(buf.length>=200) F(); }});

              Interceptor.attach(B.add(0x499715),{onEnter:function(){ L('EXIT r0=0x'+this.context.r0.toString(16)+' r7='+this.context.r7); }});
              if(MODE == 'tr'){
                var cn=0;
                function W(a){ try{ var mm=Process.findModuleByAddress(a); return mm?(mm.name+'!0x'+a.sub(mm.base).toString(16)):('0x'+a.toString(16)); }catch(e){ return '?'; } }
                Interceptor.attach(B.add(0x49967d),{
                  onEnter:function(){ cn++; this.c=cn; if(cn>20000) return; L('CALL i='+cn+' tgt='+W(this.context.r2)+' a0='+W(this.context.r0)); },
                  onLeave:function(rv){ if(this.c>20000) return; L('RET i='+this.c+' v='+rv+' a0='+W(this.context.r0)); }
                });
              }
              if(MODE=='mm' || MODE=='dis'){
                var mm=0, ck=Module.findGlobalExportByName('memcmp');
                L('mm hook '+ck);
                if(ck) Interceptor.attach(ck,{onEnter:function(a){
                  var sz=a[2].toInt32(); if(sz<20||sz>64) return; if(mm++>600) return;
                  var s1='',s2='';
                  try{ s1=hexdump(a[0],{length:sz,header:false,ansi:false}).replace(/\s+/g,' '); }catch(e){}
                  try{ s2=hexdump(a[1],{length:sz,header:false,ansi:false}).replace(/\s+/g,' '); }catch(e){}
                  L('MM sz='+sz+' ra=0x'+this.returnAddress.toString(16));
                  L('  A '+s1); L('  B '+s2);
                }});
              }
              var snap={20000:1,100000:1};
              function R(c,k){ try{ var v=c[k]; return v===undefined?'u':('0x'+v.toString(16)); }catch(e){ return 'E'; } }
              function dumpit(tag,c){
                try{
                  var out=[tag+' t='+Date.now()+' n='+n+' r0='+R(c,'r0')+' r1='+R(c,'r1')+' r2='+R(c,'r2')+' r3='+R(c,'r3')+' r4='+R(c,'r4')+' r5='+R(c,'r5')+' r6='+R(c,'r6')+' r7='+R(c,'r7')+' r8='+R(c,'r8')+' r9='+R(c,'r9')+' sl='+R(c,'sl')+' fp='+R(c,'fp')+' ip='+R(c,'ip')+' sp='+R(c,'sp')+' lr='+R(c,'lr')];
                  [['F7',c.r7,-0x60,0xa0],['F9',c.r9,-0x40,0x80],['SP',c.sp,0,0x40],['FP',c.fp,-0x20,0x40],['LR',c.lr,-0x60,0xc0]].forEach(function(q){
                    try{ out.push(q[0]+' '+hexdump(ptr(q[1]).add(q[2]),{length:q[3],header:false,ansi:false}).replace(/\s+/g,' ')); }catch(e){ out.push(q[0]+' ERR'); }
                  });
                  buf.push(out.join('\n')); F();
                }catch(e){ buf.push('SNPERR '+e); F(); }
              }
              var an=0;
              [[0x499637,'G636'],[0x4995d9,'BLE-TAKEN'],[0x499665,'DISP664'],[0x49969d,'ST69C'],[0x49968f,'ST68E'],[0x49964d,'G648'],[0x499705,'G704'],[0x4995ff,'UPPER'],[0x49967f,'POST-RT'],[0x49967c,'CALL'],[0x499619,'AT618'],[0x49964b,'B648']].forEach(function(q){
                try{ Interceptor.attach(B.add(q[0]),{onEnter:function(){ if(an++>3000) return; L(q[1]+' r0=0x'+this.context.r0.toString(16)+' r1=0x'+this.context.r1.toString(16)+' r2=0x'+this.context.r2.toString(16)+' lr=0x'+this.context.lr.toString(16)); }}); }catch(e){ L('AE 0x'+q[0].toString(16)+' '+e); }
              });
            }
            var dl=Module.findExportByName(null,'android_dlopen_ext');
            if(dl) Interceptor.attach(dl,{onLeave:function(){ try{ install(); }catch(e){ L('IE '+e); } }});
            var _ip=setInterval(function(){ try{ install(); }catch(e){ L('IE '+e); } if(B) clearInterval(_ip); }, 100);
              function put(path, buf){ try{ var f=new File(path,'wb'); f.write(buf); f.flush(); f.close(); return 'ok'; }catch(e){ return 'E:'+e; } }
              function dumpAnon(tag){
                try{
                  var idx=[], i=0;
                  idx.push('tiny_cache='+put('/data/data/com.supercell.brawlstars/cache/tin.bin', ptr(0x41424344).readByteArray(4)));
                  idx.push('tiny_tmp='+put('/data/local/tmp/tin.bin', ptr(0x41424344).readByteArray(4)));
                  Process.enumerateRanges('---').forEach(function(r){
                    if(r.protection.indexOf('x')<0) return;
                    if(r.file && r.file.path) return;
                    if(i>3) return;
                    var CH=0x400000, done=0, k=0;
                    while(done<r.size && done<0x2000000 && k<8){
                      var n2=Math.min(CH, r.size-done);
                      var d=null;
                      try{ d=ptr(r.base).add(done).readByteArray(n2); }catch(e){ idx.push(i+'/'+k+' RDERR'); break; }
                      var st=put('/data/data/com.supercell.brawlstars/cache/'+tag+i+'_'+k+'.bin', d);
                      idx.push(i+'/'+k+' 0x'+r.base.add(done).toString(16)+' n=0x'+n2.toString(16)+' '+st);
                      done+=n2; k++;
                    }
                    i++;
                  });
                  L('ANON '+tag+' '+' | '.join(idx));
                }catch(e){ L('ANONERR '+e); }
              }
              setTimeout(function(){ dumpAnon('a'); }, 1200);
          }
          if(MODE == 'pc2'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function where(a){ var m=Process.findModuleByAddress(ptr(a)); return m?m.name+'!0x'+ptr(a).sub(m.base).toString(16):String(a); }
            function bts(c){ try{ return Thread.backtrace(c, Backtracer.FUZZY).slice(0,8).map(function(x){return where(x);}).join(' < '); }catch(e){ return 'nobt'; } }
            L('=== pc2');
            var n=0;
            setInterval(function(){
              if(n++>60) return;
              var t=Process.enumerateThreads();
              for(var i=0;i<t.length;i++){
                var nm = t[i].name||'';
                if(!/brawlstars|main/i.test(nm)) continue;
                var c=t[i].context;
                L('T'+t[i].id+' '+nm+' pc='+where(c.pc)+' lr='+where(c.lr));
                L('  bt '+bts(c));
              }
            }, 400);
          }
          if(MODE == 'zb'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function bts(c){ try{ return Thread.backtrace(c, Backtracer.FUZZY).map(function(x){var m=Process.findModuleByAddress(x);return m?m.name+'!0x'+x.sub(m.base).toString(16):String(x);}).join(' < '); }catch(e){ return 'nobt'; } }
            L('=== zb');
            ['kill','tgkill','exit','_exit','abort','raise'].forEach(function(n){
              var e=E(n); if(!e) return;
              Interceptor.attach(e,{onEnter:function(a){ var m=Process.findModuleByAddress(this.returnAddress); L('CALL '+n+' a0='+a[0]+' a1='+a[1]+' from '+(m?m.name+'!0x'+this.returnAddress.sub(m.base).toString(16):this.returnAddress)); }});
            });
            Java.perform(function(){
              try{ Java.use('tlb.z').a.overload('java.lang.String').implementation=function(a){ L('ZACODE '+a+' bt '+bts(null)); }; L('za ok'); }catch(e){ L('za fail '+e); }
            });
            setInterval(function(){ L('hb'); }, 700);
          }
          function loghook(name, isPrint){
            var p = E(name);
            if(!p){ console.log('nohook '+name); return; }
            attach(p);
            function attach(p){
            Interceptor.attach(p, { onEnter: function(a){
              try{
                if(isPrint){
                  var f = sx(a[2]); if(!/Signer|Stamp|EOCD|Report|Promon|SIG|hash|integrit/i.test(f)) return;
                  var vals=[]; for(var i=3;i<7;i++){ vals.push(sx(a[i])); }
                  console.log('LOGP '+f+' | '+vals.join(' , ')+' @@ '+bt(this.context));
                } else {
                  var t = sx(a[1]), m = sx(a[2]); if(!/Signer|Stamp|EOCD|Report|Promon|SIG|hash|integrit|libg|Load/i.test(t+' '+m)) return;
                  console.log('LOGC ['+t+'] '+m+' @@ '+bt(this.context));
                }
              }catch(e){}
            }});
            }
          }
          loghook('__android_log_write', false);
          loghook('__android_log_print', true);
          console.log('script ready');
          if(MODE == 'xm'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            L('xm enter');
            var m=null; var hooked=false;
            var offs=[0x3205a4,0x1f84e0,0x447000,0x466c04,0x49a000];
            var last={}; var t0=Date.now();
            function tryHook(){
              if(hooked||!m) return; hooked=true;
              var B=m.base;
              [0x466c05,0x1f84e1,0x3205a5,0x499719].forEach(function(a){
                try{ Interceptor.attach(B.add(a),{onEnter:function(){ L('HIT '+a.toString(16)+' t='+(Date.now()-t0)); }}); L('h '+a.toString(16)); }
                catch(e){ L('hf '+a.toString(16)+' '+e); }
              });
            }
            var iv=setInterval(function(){
              if(!m){ try{ m=Process.findModuleByName('libsupercell_brawlstars.so'); }catch(e){} if(!m) return; L('MOD '+m.base); }
              tryHook();
              var B=m.base, line=[];
              for(var i=0;i<offs.length;i++){ var o=offs[i];
                try{ var u=new Uint8Array(B.add(o).readByteArray(4)); var h='';
                  for(var k=0;k<4;k++) h+=('0'+u[k].toString(16)).slice(-2);
                  if(last[o]!==h){ last[o]=h; line.push(o.toString(16)+'='+h);
                    try{ var w=new Uint8Array(B.add(o).readByteArray(16)); var hh=''; for(var k=0;k<16;k++) hh+=('0'+w[k].toString(16)).slice(-2); L('W '+o.toString(16)+' '+hh); }catch(e){}
                  }
                }catch(e){ if(last[o]!=='ERR'){ last[o]='ERR'; line.push(o.toString(16)+'=ERR'); } }
              }
              if(line.length) L('t='+(Date.now()-t0)+' '+line.join(' '));
              if(Date.now()-t0>45000) clearInterval(iv);
            }, 8);
          }
          if(MODE == 'xp'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function hx(p,n){ try{ var u=new Uint8Array(p.readByteArray(n)); var h=''; for(var i=0;i<u.length;i++) h+=('0'+u[i].toString(16)).slice(-2); return h; }catch(e){ return 'ERR '+e; } }
            L('xp enter');
            var m=null, t0=Date.now();
            function poll(){
              if(!m){ try{ m=Process.findModuleByName('libsupercell_brawlstars.so'); }catch(e){} if(!m) return; L('MOD '+m.base); }
              var B=m.base;
              var o=[0x4c10f800,0x4c10f802,0x4c10f900,0x4c110000];
              var s='t='+(Date.now()-t0);
              o.forEach(function(a){ s+=' ['+a.toString(16)+']'+hx(ptr(a),24); });
              ['73000','1f84e0','3205a4','447000','466c04','490000','49a000','4b2000','4c0000','4ce000'].forEach(function(a){ s+=' p'+a+'='+hx(B.add(parseInt(a,16)),8); });
              L(s);
            }
            [60,120,200,300,450,650,900,1300,1800,2500,3500].forEach(function(d){ setTimeout(poll,d); });
            setInterval(function(){ if(!m){ try{ m=Process.findModuleByName('libsupercell_brawlstars.so'); }catch(e){} } },20);
          }
          if(MODE == 'xq'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function hx(p,n){ try{ var u=new Uint8Array(p.readByteArray(n)); var h=''; for(var i=0;i<u.length;i++) h+=('0'+u[i].toString(16)).slice(-2); return h; }catch(e){ return 'ERR'; } }
            L('xq enter');
            var m=null,t0=Date.now(),hooked=false,last='';
            function go(){
              if(hooked||!m) return; hooked=true; var B=m.base;
              try{ Interceptor.attach(B.add(0x499665),{onEnter:function(){ try{ L('DISP t='+(Date.now()-t0)+' r0='+this.context.r0+' r1='+this.context.r1+' r2='+this.context.r2+' code='+hx(B.add(0x466c04),8)); }catch(e){ L('DE '+e); } } }); L('h DISP'); }catch(e){ L('hf DISP '+e); }
              try{ Interceptor.attach(B.add(0x499719),{onEnter:function(){ try{ L('RET t='+(Date.now()-t0)+' r0='+this.context.r0+' code='+hx(B.add(0x466c04),8)); }catch(e){ L('RE '+e); } } }); L('h RET'); }catch(e){ L('hf RET '+e); }
            }
            var iv=setInterval(function(){
              try{
                if(!m){ try{ m=Process.findModuleByName('libsupercell_brawlstars.so'); }catch(e){ L('FE '+e); } if(!m) return; L('MOD '+m.base); }
                go();
                var s=hx(m.base.add(0x466c04),16);
                if(s!==last){ last=s; L('C t='+(Date.now()-t0)+' '+s); }
              }catch(e){ L('IV '+e); }
              if(Date.now()-t0>20000) clearInterval(iv);
            },10);
          }
          if(MODE == 'xq2'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function hx(p,n){ try{ var u=new Uint8Array(p.readByteArray(n)); var h=''; for(var i=0;i<u.length;i++) h+=('0'+u[i].toString(16)).slice(-2); return h; }catch(e){ return 'ERR'; } }
            L('xq2 enter');
            var m=null,t0=Date.now(),done=false,last='';
            var n=0;
            function tick(){
              if(n<90){ n++; if(n%5==1){ var nm=''; try{ Process.enumerateModules().forEach(function(x){ if(x.name.indexOf('super')>=0||x.name.indexOf('brawl')>=0) nm+=x.name+'@'+x.base+' '; }); }catch(e){ nm='E'+e; } L('tk'+n+' m='+m+' cands='+nm); } }
              if(!m){ try{ m=Process.findModuleByName('libsupercell_brawlstars.so'); }catch(e){ if(n<5) L('fmE '+e); } }
              if(m){
                if(!done){ done=true; L('MOD '+m.base);
                  var B=m.base;
                  try{ Interceptor.attach(B.add(0x499665),{onEnter:function(){ try{ L('DISP t='+(Date.now()-t0)+' r0='+this.context.r0+' r1='+this.context.r1+' r2='+this.context.r2+' code='+hx(B.add(0x466c04),8)); }catch(e){ L('DE '+e); } } }); L('hD'); }catch(e){ L('hfD '+e); }
                  try{ Interceptor.attach(B.add(0x499719),{onEnter:function(){ try{ L('RET t='+(Date.now()-t0)+' r0='+this.context.r0+' code='+hx(B.add(0x466c04),8)); }catch(e){ L('RE '+e); } } }); L('hR'); }catch(e){ L('hfR '+e); }
                }
                var s2=hx(m.base.add(0x466c04),16);
                if(s2!==last){ last=s2; L('C t='+(Date.now()-t0)+' '+s2); }
              }
              if(Date.now()-t0<12000) setTimeout(tick,8);
            }
            setTimeout(tick,1);
          }
          if(MODE == 'xq3'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function hx(p,n){ try{ var u=new Uint8Array(p.readByteArray(n)); var h=''; for(var i=0;i<u.length;i++) h+=('0'+u[i].toString(16)).slice(-2); return h; }catch(e){ return 'ERR'; } }
            var t0=Date.now(),installed=false;
            L('xq3 enter');
            function install(){
              if(installed) return;
              var B=null;
              Process.enumerateModules().forEach(function(x){ if(x.name.indexOf('supercell_brawlstars')>=0) B=x.base; });
              if(!B) return;
              installed=true; L('MOD '+B);
              try{ Interceptor.attach(B.add(0x499665),{onEnter:function(){ try{ L('DISP t='+(Date.now()-t0)+' r0='+this.context.r0+' r1='+this.context.r1+' r2='+this.context.r2+' code='+hx(B.add(0x466c04),8)+' sp='+this.context.sp); }catch(e){ L('DE '+e); } } }); L('hD'); }catch(e){ L('hfD '+e); }
              try{ Interceptor.attach(B.add(0x499719),{onEnter:function(){ try{ L('RET t='+(Date.now()-t0)+' r0='+this.context.r0+' code='+hx(B.add(0x466c04),8)); }catch(e){ L('RE '+e); } } }); L('hR'); }catch(e){ L('hfR '+e); }
            }
            var dl=Module.findExportByName(null,'android_dlopen_ext');
            L('dl '+dl);
            if(dl) Interceptor.attach(dl,{ onLeave:function(){ try{ install(); }catch(e){ L('IE '+e); } } });
          }
          if(MODE == 'xs'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function modof(a){ try{ var m=Process.findModuleByAddress(a); return m? m.name+'@'+m.base : 'no'; }catch(e){ return 'E'; } }
            L('xs enter');
            var sa=Module.findExportByName(null,'sigaction');
            L('sigaction '+sa);
            var hooked={};
            if(sa) Interceptor.attach(sa,{ onEnter:function(a){
              try{
                var sig=a[0].toInt32(); var act=a[1]; if(act.isNull()) { L('SA sig='+sig+' null'); return; }
                var h=act.readPointer(); var fl=act.add(8).readU32();
                L('SA sig='+sig+' h='+h+' flags=0x'+fl.toString(16)+' mod='+modof(h));
                if(!h.isNull() && !hooked[h.toString()]){
                  hooked[h.toString()]=1;
                  try{ Interceptor.attach(h,{ onEnter:function(){
                    try{ var si=this.context.r1; var addr=si.add(12).readPointer();
                      L('SEGV pc='+this.context.pc+' si='+addr+' mod='+modof(this.context.pc)); }catch(e){ L('SE '+e); }
                  }}); L('hooked handler '+h); }catch(e){ L('hh '+e); }
                }
              }catch(e){ L('SAE '+e); }
            }});
            var mp=Module.findExportByName(null,'mprotect');
            L('mprotect '+mp);
            if(mp) Interceptor.attach(mp,{ onEnter:function(a){
              try{ var ad=a[0]; var m=Process.findModuleByAddress(ad);
                if(m && m.name.indexOf('supercell')>=0) L('MP '+ad+' len='+a[1].toInt32()+' prot='+a[2].toInt32()); }catch(e){}
            }});
            var mm=Module.findExportByName(null,'mmap') || Module.findExportByName(null,'mmap64');
            L('mmap '+mm);
            if(mm) Interceptor.attach(mm,{ onEnter:function(){ this.ra=Date.now(); }, onLeave:function(r){
              try{ var m=Process.findModuleByAddress(r); if(!m) L('MM ret='+r); }catch(e){}
            }});
          }
          if(MODE == 'xm2'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            function hx(p,n){ try{ var u=new Uint8Array(p.readByteArray(n)); var h=''; for(var i=0;i<u.length;i++) h+=('0'+u[i].toString(16)).slice(-2); return h; }catch(e){ return 'ERR'; } }
            function pr(p){ try{ return Process.findRangeByAddress(p)? Process.findRangeByAddress(p).protection : '?'; }catch(e){ return 'E'; } }
            var t0=Date.now(), done=false;
            L('xm2 enter');
            var dl=Module.findExportByName(null,'android_dlopen_ext');
            if(dl) Interceptor.attach(dl,{ onLeave:function(){ try{
              if(done) return; var B=null;
              Process.enumerateModules().forEach(function(x){ if(x.name.indexOf('supercell_brawlstars')>=0) B=x.base; });
              if(!B) return; done=true; L('MOD '+B);
              var pg=B.add(0x466000);
              Interceptor.attach(B.add(0x499665),{ onEnter:function(){
                try{
                  L('DISP t='+(Date.now()-t0)+' code='+hx(B.add(0x466c04),8)+' prot='+pr(B.add(0x466c04)));
                  Memory.protect(pg, 4096, '---');
                  L('PROTnone prot='+pr(B.add(0x466c04)));
                  setTimeout(function(){ L('later code='+hx(B.add(0x466c04),8)+' prot='+pr(B.add(0x466c04))); }, 30);
                }catch(e){ L('DE '+e); }
              }});
              L('installed');
            }catch(e){ L('IE '+e); } } });
          }
          if(MODE == 'xl'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            var PG=[[0x74000,'62657220'],[0x120000,'cf2a41f9'],[0x200000,'82b00446'],[0x300000,'c6f2db31'],[0x440000,'42546269'],[0x466000,'00900846'],[0x470000,'c0f20124'],[0x490000,'d6f8d800'],[0x49a000,'00c68fe2'],[0x49b000,'18000000'],[0x49c000,'3108b2be']];
            function hx4(a){ var u=new Uint8Array(a.readByteArray(4)); var h=''; for(var i=0;i<u.length;i++) h+=('0'+u[i].toString(16)).slice(-2); return h; }
            var t0=Date.now(), last='', done=false, n=0;
            L('xl enter');
            var dl=Module.findExportByName(null,'android_dlopen_ext');
            if(dl) Interceptor.attach(dl,{ onLeave:function(){ try{
              if(done) return; var B=null;
              Process.enumerateModules().forEach(function(x){ if(x.name.indexOf('supercell_brawlstars')>=0) B=x.base; });
              if(!B) return; done=true; L('MOD '+B);
              Interceptor.attach(B.add(0x499581),{ onEnter:function(){ try{
                L('JOL entry t='+(Date.now()-t0));
                var iv=setInterval(function(){
                  try{
                    var s='';
                    for(var i=0;i<PG.length;i++){ s+= (hx4(B.add(PG[i][0]))==PG[i][1]) ? 'P' : 'C'; }
                    if(s!=last){ last=s; L('t='+(Date.now()-t0)+' '+s); }
                    if(++n>600) clearInterval(iv);
                  }catch(e){ L('IV '+e); }
                },1);
              }catch(e){ L('JOL '+e); } } });
              Interceptor.attach(B.add(0x499665),{ onEnter:function(){ L('DISP t='+(Date.now()-t0)); } });
              L('installed');
            }catch(e){ L('IE '+e); } } });
          }
          if(MODE == 'xm3'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            var PG=[0x74000,0x120000,0x200000,0x300000,0x41d000,0x440000,0x466000,0x470000,0x490000,0x49a000,0x49b000,0x49c000];
            function hx4(a){ try{ var u=new Uint8Array(a.readByteArray(4)); var h=''; for(var i=0;i<u.length;i++) h+=('0'+u[i].toString(16)).slice(-2); return h; }catch(e){ return 'XX'; } }
            function prot(a){ try{ var r=Process.findRangeByAddress(a); return r? r.protection : 'none'; }catch(e){ return 'E'; } }
            function status(){ try{ var f=new File('/proc/self/status','r'); f.seek(0); var t=f.readAll().toString(); f.close();
              var o=[]; t.split('\n').forEach(function(l){ if(/^Sig(Cgt|Blk|Ign)|^Threads/.test(l)) o.push(l.replace(/\s+/g,' ')); }); return o.join('; '); }catch(e){ return 'E'; } }
            var t0=Date.now(), done=false;
            L('xm3 enter');
            var dl=Module.findExportByName(null,'android_dlopen_ext');
            if(dl) Interceptor.attach(dl,{ onLeave:function(){ try{
              if(done) return; var B=null;
              Process.enumerateModules().forEach(function(x){ if(x.name.indexOf('supercell_brawlstars')>=0) B=x.base; });
              if(!B) return; done=true; L('MOD '+B);
              Interceptor.attach(B.add(0x499665),{ onEnter:function(){
                try{
                  L('DISP t='+(Date.now()-t0)+' '+status());
                  var s='';
                  for(var i=0;i<PG.length;i++) s+=' '+PG[i].toString(16)+':'+prot(B.add(PG[i]))+'/'+hx4(B.add(PG[i]));
                  L('PGS'+s);
                }catch(e){ L('DE '+e); }
              }});
              L('installed');
            }catch(e){ L('IE '+e); } } });
          }
          if(MODE == 'xw'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            var LO=0x73000, HI=0x49a000, ST=0x1000, N=((HI-LO)/ST)|0;
            var prev=null, t0=Date.now(), done=false, tick=0;
            L('xw enter N='+N);
            var dl=Module.findExportByName(null,'android_dlopen_ext');
            if(dl) Interceptor.attach(dl,{ onLeave:function(){ try{
              if(done) return; var B=null;
              Process.enumerateModules().forEach(function(x){ if(x.name.indexOf('supercell_brawlstars')>=0) B=x.base; });
              if(!B) return; done=true; L('MOD '+B);
              Interceptor.attach(B.add(0x499581),{ onEnter:function(){ try{
                L('JOL t='+(Date.now()-t0));
                var iv=setInterval(function(){
                  tick++;
                  try{
                    var buf=new Uint8Array(B.add(LO).readByteArray(HI-LO));
                    var cur=new Uint8Array(N*4);
                    for(var i=0;i<N;i++){ var o=i*ST; cur[i*4]=buf[o]; cur[i*4+1]=buf[o+1]; cur[i*4+2]=buf[o+2]; cur[i*4+3]=buf[o+3]; }
                    if(!prev){ prev=cur; L('t='+(Date.now()-t0)+' tick='+tick+' snapshot'); }
                    else{
                      var fl=[], c=0;
                      for(var i=0;i<N;i++){ if(cur[i*4]!=prev[i*4]||cur[i*4+1]!=prev[i*4+1]||cur[i*4+2]!=prev[i*4+2]||cur[i*4+3]!=prev[i*4+3]){ c++; if(fl.length<8) fl.push((LO+i*ST).toString(16)); } }
                      prev=cur;
                      if(c) L('t='+(Date.now()-t0)+' flips='+c+' '+fl.join(','));
                    }
                    if(tick>120) clearInterval(iv);
                  }catch(e){ L('T '+e); }
                },15);
              }catch(e){ L('JOL '+e); } } });
              L('installed');
            }catch(e){ L('IE '+e); } } });
          }
          if(MODE == 'xv'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            var PG=[[0x74000,'62657220'],[0x200000,'82b00446'],[0x41d000,'28468847'],[0x466000,'00900846'],[0x49a000,'00c68fe2']];
            function w4(a){ try{ var u=new Uint8Array(a.readByteArray(4)); var h=''; for(var i=0;i<u.length;i++) h+=('0'+u[i].toString(16)).slice(-2); return h; }catch(e){ return 'XX'; } }
            var t0=Date.now(), done=false, last='', n=0;
            L('xv enter');
            var dl=Module.findExportByName(null,'android_dlopen_ext');
            if(dl) Interceptor.attach(dl,{ onLeave:function(){ try{
              if(done) return; var B=null;
              Process.enumerateModules().forEach(function(x){ if(x.name.indexOf('supercell_brawlstars')>=0) B=x.base; });
              if(!B) return; done=true; L('MOD '+B);
              Interceptor.attach(B.add(0x499581),{ onEnter:function(){ try{
                L('JOL t='+(Date.now()-t0));
                var iv=setInterval(function(){
                  var s='';
                  for(var i=0;i<PG.length;i++) s+=(w4(B.add(PG[i][0]))==PG[i][1])?'P':'C';
                  if(s!=last){ last=s; L('t='+(Date.now()-t0)+' '+s); }
                  if(++n>1500) clearInterval(iv);
                },2);
                setTimeout(function(){ try{
                  var u=new Uint8Array(B.add(0x466c04).readByteArray(32)); var h=''; for(var i=0;i<u.length;i++) h+=('0'+u[i].toString(16)).slice(-2);
                  L('DUMP t='+(Date.now()-t0)+' '+h);
                }catch(e){ L('DU '+e); } }, 2500);
              }catch(e){ L('JOL '+e); } } });
              L('installed');
            }catch(e){ L('IE '+e); } } });
          }
          if(MODE == 'xf'){
            var P='/data/data/com.supercell.brawlstars/cache/hook.log';
            function L(t){ try{ var f=new File(P,'a'); f.write(t+"\n"); f.flush(); f.close(); }catch(e){} }
            var t0=Date.now(), done=false, B=null, plain=null, served={}, nlog=0;
            L('xf enter');
            try{ plain=File.readAllBytes('/data/local/tmp/plain.bin'); L('plain '+plain.byteLength); }catch(e){ L('PLAIN '+e); }
            if(plain){
              Process.setExceptionHandler(function(ex){
                try{
                  var pc=ptr(ex.context.pc); nlog++;
                  var off=pc.sub(B).toInt32()>>>0;
                  var start=off & ~0xffff;
                  var s=served[start]|0; served[start]=s+1;
                  if(s<4 && nlog<3000 && start<plain.byteLength){
                    var size=Math.min(0x10000, plain.byteLength-start);
                    Memory.protect(B.add(start), size, 'rwx');
                    Memory.writeByteArray(B.add(start), new Uint8Array(plain, start, size));
                    if(nlog<900) L('S '+off.toString(16)+' pc='+pc+' start='+start.toString(16)+' n='+s);
                  }else if(nlog<900) L('R '+off.toString(16)+' pc='+pc+' n='+s);
                  return true;
                }catch(e){ L('XE '+e); return false; }
              });
              L('handler set');
            }
            var dl=Module.findExportByName(null,'android_dlopen_ext');
            if(dl) Interceptor.attach(dl,{ onLeave:function(){ try{
              if(done) return; var b=null;
              Process.enumerateModules().forEach(function(x){ if(x.name.indexOf('supercell_brawlstars')>=0) b=x.base; });
              if(!b) return; done=true; B=b; L('MOD '+B);
              Interceptor.attach(B.add(0x499665),{ onEnter:function(){
                try{ if(nlog<900) L('D t='+(Date.now()-t0)+' r0='+this.context.r0+' r1='+this.context.r1+' r2='+this.context.r2); }catch(e){}
              }});
              Interceptor.attach(B.add(0x499715),{ onEnter:function(){
                try{ var v=this.context.r7.sub(0x38).readPointer(); L('EXIT t='+(Date.now()-t0)+' r0_in='+this.context.r0+' ver='+v); }catch(e){ L('EE '+e); }
              }});
              L('installed');
            }catch(e){ L('IE '+e); } } });
          }

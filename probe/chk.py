import re, sys, subprocess
nm = {}
for line in subprocess.run(['arm-linux-gnueabihf-nm','/tmp/opencode/blob.elf'],capture_output=True,text=True).stdout.split('\n'):
    f = line.split()
    if len(f) == 3: nm[f[2]] = int(f[0], 16)
src = open('/home/boxd/bs-work/bsmod/patch.c').read()
defs = dict((k, int(v,16)) for k,v in re.findall(r'#define (\w+) (0x[0-9a-fA-F]+)', src))
alias = {'CAVE_OFF':'caveA','CAVE_BASE_SLOT':'lit','LITP':'litp','LITP2':'litp2','LITP2B':'litp2b',
         'FD_SLOT':'fdslot','LOGB':'logb','LG3':'lg3','TGTH':'tgth','KITH':'kith','SIGH':'sgh',
         'EXTH':'exth','ABTH':'abth','PATCH8':'patch8','REST':'rest','CHS':'chs','CHP':'chp',
         'SIGHAND':'sigh','SIGH2':'sigh2','DBGOPEN':'dbgopen','LITP3':'litp3','SITESLOT':'siteslot','STUB':'stub','ENTBUF':'entbuf'}
bad = 0
for k, sym in alias.items():
    if k not in defs: print('missing define', k); bad += 1; continue
    if defs[k] != nm.get(sym):
        print('MISMATCH %s define %#x nm %s' % (k, defs[k], hex(nm[sym]) if sym in nm else 'ABSENT')); bad += 1
print('checked %d, bad %d' % (len(alias), bad))
sys.exit(1 if bad else 0)

/* libbsmod: runtime patcher for libsupercell_brawlstars.so
 * freestanding: raw syscalls only */
typedef unsigned int u32;
typedef unsigned short u16;
typedef unsigned char u8;
typedef long s32;

#define SYS_write 4
#define SYS_openat 322
#define SYS_close 6
#define SYS_mmap2 192
#define SYS_sigaltstack 186
#define SYS_pread 180
#define SYS_read 3
#define SYS_mprotect 125
#define SYS_cacheflush 0x0f0002
#define SYS_sched_yield 158
#define SYS_clock_gettime 263
#define SYS_nanosleep 162
#define SYS_getpid 20
#define SYS_tgkill 268
#define SYS_clone 120
#define SYS_rt_sigaction 67

static inline long sys1(long n, long a) {
    register long r0 asm("r0") = a;
    register long r7 asm("r7") = n;
    asm volatile("svc 0" : "+r"(r0) : "r"(r7) : "memory");
    return r0;
}
static inline long sys3(long n, long a, long b, long c) {
    register long r0 asm("r0") = a;
    register long r1 asm("r1") = b;
    register long r2 asm("r2") = c;
    register long r7 asm("r7") = n;
    asm volatile("svc 0" : "+r"(r0) : "r"(r1), "r"(r2), "r"(r7) : "memory");
    return r0;
}
static inline long sys4(long n, long a, long b, long c, long d) {
    register long r0 asm("r0") = a;
    register long r1 asm("r1") = b;
    register long r2 asm("r2") = c;
    register long r3 asm("r3") = d;
    register long r7 asm("r7") = n;
    asm volatile("svc 0" : "+r"(r0) : "r"(r1), "r"(r2), "r"(r3), "r"(r7) : "memory");
    return r0;
}
static inline long sys5(long n, long a, long b, long c, long d, long e) {
    register long r0 asm("r0") = a;
    register long r1 asm("r1") = b;
    register long r2 asm("r2") = c;
    register long r3 asm("r3") = d;
    register long r4 asm("r4") = e;
    register long r7 asm("r7") = n;
    asm volatile("svc 0" : "+r"(r0) : "r"(r1), "r"(r2), "r"(r3), "r"(r4), "r"(r7) : "memory");
    return r0;
}
static inline long sys6(long n, long a, long b, long c, long d, long e, long f) {
    register long r0 asm("r0") = a;
    register long r1 asm("r1") = b;
    register long r2 asm("r2") = c;
    register long r3 asm("r3") = d;
    register long r4 asm("r4") = e;
    register long r5 asm("r5") = f;
    register long r7 asm("r7") = n;
    asm volatile("svc 0" : "+r"(r0) : "r"(r1), "r"(r2), "r"(r3), "r"(r4), "r"(r5), "r"(r7) : "memory");
    return r0;
}

static void *bmemcpy(void *d, const void *s, unsigned n) {
    u8 *p = d; const u8 *q = s;
    while (n--) *p++ = *q++;
    return d;
}

extern const u8 _binary_blob_bin_start[];
extern const u8 _binary_blob_bin_end[];

/* blob layout (secs/lb.ld) */
#define WANT_HANDLER 1
#define WANT_HOOK 1
#define WANT_CALL 0
#define WANT_TEST 0
#define WCALL 0xf58
#define CAVE_OFF 0x0
#define CAVE_BASE_SLOT 0x3c0
#define CAVE_LOG_SLOT 0x3d0
#define LITP 0x3c4
#define LITP2 0x3c8
#define LITP2B 0x3cc
#define LITP3 0x3d0
#define SITESLOT 0x3d4
#define ENTBUF 0xe00
#define STAGE 0xee0
#define FD_SLOT 0x3e0
#define SKIP 0xee4
#define SKIPN 0xee8
#define CHS 0x680
#define CHP 0x68c
#define LOGB 0x3e4
#define TGTH 0x480
#define KITH 0x4c0
#define SIGH 0x500
#define SIGH2 0x814
#define EXTH 0x540
#define ABTH 0x580
#define LG3 0x440
#define DBGOPEN 0x930
#define STUB 0x900
#define CAVE_W0 0xc3c4f8dfu
#define PATCH8 0x5c0
#define REST 0x640
#define PAGESLOT 0x690
#define SIGHAND 0x694
#define GUARD 0x3d8
#define ECOUNT 0x3dc

#define HOOK_OFF 0x499674
#define SENTINEL_OFF 0x73228
#define SENTINEL_VAL 0xcf
#define SENT2_OFF 0x4bd7d0
#define SENT2_VAL 0x00

static const char *LOG_PATHS[3] = {
    "/data/local/tmp/pfx/bs.log",
    "/data/local/tmp/bs.log",
    "/sdcard/bs.log",
};
static int logfd_hint = 0;
static long g_logfd = -1;

static void logrec(u32 tag, u32 val, u32 arg) {
    u32 rec[3];
    rec[0] = tag; rec[1] = val; rec[2] = arg;
    if (g_logfd < 0) {
        for (int i = logfd_hint; i < 3; i++) {
            long fd = sys4(SYS_openat, -100, (long)LOG_PATHS[i], 0x441, 0666);
            if (fd < 0) continue;
            g_logfd = fd;
            logfd_hint = i;
            break;
        }
        if (g_logfd < 0) return;
    }
    if (sys3(SYS_write, g_logfd, (long)rec, 12) != 12) {
        sys1(SYS_close, g_logfd);
        g_logfd = -1;
    }
}

__attribute__((constructor)) static void early(void) {
    sys4(34 /* mkdirat */, -100, (long)"/data/local/tmp/pfx", 0777, 0);
    logrec(0xdddd0001, 0, 0);
}

static int endswith(const char *s, const char *t) {
    int n = 0, m = 0;
    while (s[n] && s[n] != '\n') n++;
    while (t[m]) m++;
    if (m > n) return 0;
    while (m > 0) { if (s[n - 1] != t[m - 1]) return 0; n--; m--; }
    return 1;
}

static char mbuf[262144];
static long mlen;

static int maps_load(void) {
    long fd = sys4(SYS_openat, -100, (long)"/proc/self/maps", 0, 0);
    if (fd < 0) { logrec(0xcccc0031, fd, 0); return 0; }
    long n = 0, r;
    while (n < (long)sizeof mbuf - 1) {
        r = sys3(SYS_read, fd, (long)(mbuf + n), 8192);
        if (r <= 0) break;
        n += r;
    }
    sys1(SYS_close, fd);
    mlen = n;
    if (n > 0) mbuf[n] = 0;
    if ((n & 0x3f) == 0) logrec(0xcccc0033, n, (u32)(u8)mbuf[0] << 24 | (u32)(u8)mbuf[1] << 16);
    return n > 0;
}

static u32 g_mape;

/* returns min mapping start of the given library, 0 if not found */
static u32 find_map_named(const char *suffix) {
    if (!mlen && !maps_load()) return 0;
    u32 best = 0;
    char *p = mbuf;
    while (*p) {
        char *eol = p;
        while (*eol && *eol != '\n') eol++;
        u32 start = 0;
        char *q = p;
        while (*q && *q != '-') {
            u32 c = (u8)*q++;
            if (c >= '0' && c <= '9') c -= '0';
            else if (c >= 'a' && c <= 'f') c = c - 'a' + 10;
            else break;
            start = start * 16 + c;
        }
        u32 end = 0;
        if (*q == '-') {
            q++;
            while (*q && *q != ' ') {
                u32 c = (u8)*q++;
                if (c >= '0' && c <= '9') c -= '0';
                else if (c >= 'a' && c <= 'f') c = c - 'a' + 10;
                else break;
                end = end * 16 + c;
            }
        }
        char *sp = eol;
        while (sp > p && sp[-1] != ' ') sp--;
        if (endswith(sp, suffix)) {
            if (!best || (start && start < best)) best = start;
            if (end > g_mape) g_mape = end;
        }
        p = *eol ? eol + 1 : eol;
    }
    return best;
}

static u32 find_lib(void) {
    g_mape = 0;
    u32 b = find_map_named("libsupercell_brawlstars.so");
    if (!b || b + HOOK_OFF + 8 > g_mape) return 0;
    return b;
}

static int slen(const char *s) { int n = 0; while (s[n]) n++; return n; }

/* ELF32 dynsym lookup inside a mapped library */
static u32 find_sym(u32 base, const char *name) {
    if (!base) return 0;
    if (*(volatile u32 *)base != 0x464c457f) return 0;
    u32 phoff = *(volatile u32 *)(base + 0x1c);
    u32 phentsz = *(volatile u16 *)(base + 0x2a);
    u32 phnum = *(volatile u16 *)(base + 0x2c);
    if (!phoff || !phnum || phentsz < 32) return 0;
    u32 dyn = 0;
    for (u32 i = 0; i < phnum; i++) {
        u32 p = base + phoff + i * phentsz;
        if (*(volatile u32 *)p == 2) { dyn = base + *(volatile u32 *)(p + 8); break; }
    }
    if (!dyn) return 0;
    u32 strtab = 0, symtab = 0, strsz = 0, count = 0, gnu = 0;
    for (u32 d = dyn; ; d += 8) {
        u32 tag = *(volatile u32 *)d, val = *(volatile u32 *)(d + 4);
        if (tag == 0) break;
        if (tag == 5) strtab = base + val;
        else if (tag == 6) symtab = base + val;
        else if (tag == 10) strsz = val;
        else if (tag == 4) count = *(volatile u32 *)(base + val + 4);
        else if (tag == 0x6ffffef5) gnu = base + val;
    }
    if (!strtab || !symtab || !strsz) return 0;
    if (!count && gnu) {
        u32 nb = *(volatile u32 *)gnu;
        u32 so = *(volatile u32 *)(gnu + 4);
        u32 bs = *(volatile u32 *)(gnu + 8);
        if (nb && nb < 65536 && bs && bs < 65536) {
            u32 maxb = 0;
            for (u32 i = 0; i < nb; i++) {
                u32 b = *(volatile u32 *)(gnu + 16 + bs * 4 + i * 4);
                if (b > maxb) maxb = b;
            }
            if (maxb >= so) {
                u32 ch = gnu + 16 + bs * 4 + nb * 4;
                u32 i = maxb;
                while (i < 200000) {
                    u32 c = *(volatile u32 *)(ch + (i - so) * 4);
                    i++;
                    if (c & 1) break;
                }
                count = i;
            }
        }
    }
    int nl = slen(name);
    u32 off = 0;
    for (u32 i = 0; i + nl < strsz; i++) {
        const char *c = (const char *)(strtab + i);
        int k = 0;
        while (k < nl && c[k] == name[k]) k++;
        if (k == nl && c[nl] == 0) { off = i; break; }
    }
    if (!off) return 0;
    if (!count) count = 60000;
    for (u32 i = 1; i < count; i++) {
        u32 sym = symtab + i * 16;
        if (*(volatile u32 *)sym == off) {
            u32 v = *(volatile u32 *)(sym + 4);
            if (!v) continue;
            u32 a = base + v;
            if (a < base || a > base + 0x600000) continue;
            return a;
        }
    }
    return 0;
}

static void emit_bl(u32 from, u32 to) {
    s32 d = (s32)(to - (from + 4));
    u32 s = (d >> 24) & 1;
    u32 i1 = (d >> 23) & 1;
    u32 i2 = (d >> 22) & 1;
    u32 j1 = (~(i1 ^ s)) & 1;
    u32 j2 = (~(i2 ^ s)) & 1;
    u32 imm10 = (d >> 12) & 0x3ff;
    u32 imm11 = (d >> 1) & 0x7ff;
    u32 w0 = 0xf000 | (s << 10) | imm10;
    u32 w1 = 0xd000 | (j1 << 13) | (j2 << 11) | imm11;
    volatile u16 *p = (volatile u16 *)from;
    p[0] = (u16)w0;
    p[1] = (u16)w1;
}

static u32 now_ms(void) {
    u32 ts[2];
    sys3(SYS_clock_gettime, 1, (long)ts, 0);
    return ts[0] * 1000 + ts[1] / 1000000;
}

/* ---------------- */

static u32 g_page;

static u32 g_libc;

static void hook_sym(const char *name, u32 thunk, u32 tag) {
    u32 addr = find_sym(g_libc, name);
    logrec(tag, addr, g_libc);
    if (!addr) return;
    u32 pg = addr & ~0xfffu;
    sys3(SYS_mprotect, pg, 0x2000, 7);
    ((void (*)(u32, u32))((u32)g_page + PATCH8 + 1))(addr, (u32)g_page + thunk);
    sys3(SYS_cacheflush, pg, pg + 0x2000, 0);
}

static int blob_ready(void) {
    if (g_page) return 1;
    long page = sys6(SYS_mmap2, 0, 4096, 7, 0x22, -1, 0);
    if (page < 0 && page > -4096) { logrec(0xcccc0004, page, 0); return 0; }
    u32 len = (u32)(_binary_blob_bin_end - _binary_blob_bin_start);
    bmemcpy((void *)page, _binary_blob_bin_start, len);
    g_page = (u32)page;
    return 1;
}

static volatile int g_hooked;
static volatile int g_patching;
static volatile int g_sampled;
static u32 g_ts[2] = { 20u * 1000000u, 0 };
static u32 g_old[4][5];
static u8 tstack[32768];
static u8 tstack2[16384];
static u8 *tstack3;
static u32 g_base;

static void install_handlers(void) {
    u32 act[5];
    u32 ss[3];
    long stk = sys6(SYS_mmap2, 0, 12288, 3, 0x22, -1, 0);
    if (stk < 0 && stk > -4096) { logrec(0xcccc0003, stk, 0); return; }
    tstack3 = (u8 *)stk;
    /* top of the last page: 0x120-byte frames land in their own page, the
       cave page (and STAGE/SKIP/SKIPN/HIT) is never touched */
    ss[0] = (u32)tstack3 + 12288;
    ss[1] = 0;
    ss[2] = 12288;
    long rs = sys4(SYS_sigaltstack, (long)ss, 0, 0, 0);
    logrec(0xcccc0006, rs, (u32)ss[0]);
    /* Two layouts at once: the ARM kernel wants {handler, mask[2], flags,
       restorer}, qemu-user wants {handler, mask[1], flags, restorer}. So the
       flags word goes into both slots 2 and 3. SA_RESTORER is left out
       because under qemu slot 3 is the restorer: we always end with a raw
       rt_sigreturn, so nothing ever jumps to a restorer. */
    act[0] = g_page + SIGHAND + 1;      /* handler */
    act[1] = 0;                         /* mask (word 0) */
    act[2] = 0x08000004;                /* flags: SA_SIGINFO | SA_ONSTACK */
    act[3] = 0x08000004;                /* flags (kernel slot) */
    act[4] = g_page + REST + 1;         /* restorer (kernel slot, unused) */
    long r1 = sys4(SYS_rt_sigaction, 11, (long)act, (long)g_old[0], 8);
    long r2 = sys4(SYS_rt_sigaction, 7, (long)act, (long)g_old[1], 8);
    long r3 = sys4(SYS_rt_sigaction, 4, (long)act, (long)g_old[2], 8);
    act[0] = g_page + SIGH2 + 1;
    long r4 = sys4(SYS_rt_sigaction, 23, (long)act, (long)g_old[3], 8);
    *(volatile u32 *)(g_page + CHS) = g_old[0][0];
    *(volatile u32 *)(g_page + CHS + 4) = g_old[1][0];
    *(volatile u32 *)(g_page + CHS + 8) = g_old[2][0];
    *(volatile u32 *)(g_page + CHP) = g_page + CHS;
    *(volatile u32 *)(g_page + PAGESLOT) = g_page;
    logrec(0xcccc0007, r1, (u32)r2);
    logrec(0xcccc0008, (u32)r3, (u32)r4);
    logrec(0xcccc000c, g_old[0][0], g_old[0][1]);
    {   /* who else owns these signals? (query only, we do not replace 5) */
        u32 o5[5], o23[5];
        u32 open_ = 0;
        sys4(SYS_rt_sigaction, 5, open_, (long)o5, 8);
        sys4(SYS_rt_sigaction, 23, open_, (long)o23, 8);
        logrec(0xcccc006f, o5[0], o5[3]);
        logrec(0xcccc0070, o23[0], o23[3]);
        logrec(0xcccc0071, g_old[1][0], g_old[2][0]);
    }
}

static void st_flags(u32 flags) {
    u32 act[5];
    act[0] = g_page + SIGHAND + 1;
    act[1] = 0;
    act[2] = flags;
    act[3] = flags;
    act[4] = g_page + REST + 1;
    long r = sys4(SYS_rt_sigaction, 11, (long)act, 0, 8);
    logrec(0xcccc004f, flags, r);
}

static void st_fault(void) {
    __asm__ volatile(
        "mov r3, #0\n\t"
        "str r3, [r3]\n\t"
        ::: "r3", "memory");
}

static void selftest_fault(void) {
    u32 cur[3];
    u32 q[5];
    logrec(0xcccc004a, 0, 0);
    long ra = sys4(SYS_sigaltstack, 0, (long)cur, 0, 0);
    logrec(0xcccc004c, cur[0], cur[2]);
    logrec(0xcccc004d, ra, cur[1]);
    sys4(SYS_rt_sigaction, 11, 0, (long)q, 8);
    logrec(0xcccc004e, q[0], q[1]);
    st_flags(0x04000004); st_fault(); logrec(0xcccc0050, 0, 0);
    st_flags(0x0c000004); st_fault(); logrec(0xcccc0051, 0, 0);
    st_flags(0x00000004); st_fault(); logrec(0xcccc0052, 0, 0);
    st_flags(0x08000004); st_fault(); logrec(0xcccc0053, 0, 0);
}

static void dump_buf(const char *path, const void *buf, u32 len) {
    long fd = sys4(SYS_openat, -100, (long)path, 0x441, 0666);
    if (fd < 0) { logrec(0xcccc0034, fd, 0); return; }
    sys3(SYS_write, fd, (long)buf, len);
    sys1(SYS_close, fd);
}

static void probe(u32 tag, u32 addr) {
    logrec(tag, *(volatile u32 *)addr, addr);
}

static void do_patch(u32 base) {
    if (!blob_ready() || g_patching) return;
    g_patching = 1;
    *(volatile u32 *)(g_page + CAVE_BASE_SLOT) = base;
    *(volatile u32 *)(g_page + LITP) = g_page;
    *(volatile u32 *)(g_page + LITP2) = g_page + ENTBUF;
    *(volatile u32 *)(g_page + LITP2B) = g_page + 0xe80;
    *(volatile u32 *)(g_page + LITP3) = g_page + SITESLOT;
    *(volatile u32 *)(g_page + SITESLOT) = (base + HOOK_OFF + 0x1a) | 1; /* 0x49968e: str.w r0,[fp], after the blx r2 we performed */
    *(volatile u32 *)(g_page + ECOUNT) = 0;
    *(volatile u32 *)(g_page + GUARD) = 0;
    *(volatile u32 *)(g_page + SKIP) = 1;
    *(volatile u32 *)(g_page + SKIPN) = 0;
    *(volatile u32 *)(g_page + STAGE) = 0;
    *(volatile u32 *)(g_page + WCALL) = WANT_CALL;
    *(volatile u32 *)(g_page + FD_SLOT) = (u32)&g_logfd;
    if (WANT_HANDLER) install_handlers();
    if (!g_hooked) {
        int i;
        for (i = 0; i < 40; i++) {
            u32 o = HOOK_OFF - 0x20 + i * 4;
            logrec(0xcccc0060 + i, *(volatile u32 *)(base + o), o);
        }
        logrec(0xcccc008f, 0, 0);
        probe(0xcccc0072, base + 0x466c04);
        probe(0xcccc0073, base + 0x46bb1d);
        probe(0xcccc0074, base + HOOK_OFF - 0x10);
        probe(0xcccc0075, base + 0x466c04 + 4);
    }
    sys3(SYS_mprotect, (base + HOOK_OFF) & ~0xfffu, 0x1000, 7);
    bmemcpy((void *)(g_page + STUB), _binary_blob_bin_start + STUB, 8);
    *(volatile u32 *)(g_page + STUB + 4) = (u32)g_page + CAVE_OFF + 1;
    ((void (*)(u32, u32))((u32)g_page + PATCH8 + 1))(base + HOOK_OFF + 1, (u32)g_page + STUB);
    sys3(SYS_cacheflush, g_page, g_page + 0x1000, 0);
    sys3(SYS_cacheflush, base + HOOK_OFF, base + HOOK_OFF + 8, 0);
    logrec(g_hooked ? 0xcccc0009 : 0xcccc0005, *(volatile u32 *)(base + HOOK_OFF), base);
    logrec(0xcccc0040, *(volatile u32 *)(base + HOOK_OFF + 4), g_page);
    logrec(0xcccc0041, *(volatile u32 *)(g_page + LITP2), *(volatile u32 *)(g_page + FD_SLOT));
    if (*(volatile u32 *)g_page != CAVE_W0) logrec(0xcccc0035, *(volatile u32 *)g_page, CAVE_W0);
    logrec(0xcccc0043, 0, 0);
    long dfd = ((long (*)(void))((u32)g_page + DBGOPEN + 1))();
    logrec(0xcccc0055, (u32)dfd, 0);
    if (dfd >= 3) sys1(SYS_close, dfd);
    logrec(0xcccc0044, 0, 0);
    ((void (*)(u32, u32, u32))((u32)g_page + LG3 + 1))(0xcccc0050, 0x11, 0x22);
    logrec(0xcccc0045, 0, 0);
    if (!g_hooked) {
        if (g_logfd < 0) g_logfd = sys4(SYS_openat, -100, (long)"/data/local/tmp/pfx/pf.bin", 0x441, 0666);
        logrec(0xcccc001d, mlen, find_map_named("libsupercell_brawlstars.so"));
        dump_buf("/data/local/tmp/pfx/maps.txt", mbuf, (u32)mlen);
        probe(0xcccc001e, base + 0x499724);   /* literal the entry loads */
        probe(0xcccc001f, base + 0x4b59ca);   /* slot the entry reads r9 from */
        probe(0xcccc0021, base + 0x4bd7d0);   /* vaddr candidate for r9 */
        probe(0xcccc0022, base + 0x466c04);   /* callee prologue at patch time */
        probe(0xcccc0023, base + 0x499674);   /* hook site before patch */
        probe(0xcccc0024, base + 0x41c760);   /* SIGILL site */
        probe(0xcccc0025, base + 0x41c740);
        probe(0xcccc0026, base + 0x41c000);   /* page head */
        probe(0xcccc0027, base + 0x466c20);   /* 0x1c into callee */
        {
            int i;
            for (i = 0; i < 12; i++) probe(0xcccc00a0 + i, base + 0x466c04 + i * 4);
        }
    }
    if (!g_hooked) {
        int i;
        for (i = 0; i < 16; i++) {
            u32 off = 0x499640 + i * 4;
            logrec(0xd000 + i, *(volatile u32 *)(base + off), off);
        }
    }
    g_base = base;
    g_hooked = 1;
    g_patching = 0;
    logrec(0xcccc0047, 0, 0);
}

static void __attribute__((noreturn)) watcher(void *arg) {
    (void)arg;
    u32 last = 0, seq = 0, lastc = 0, lasts = 0xffffffffu;
    int tests = 0;
    for (;;) {
        if (!g_hooked) {
            mlen = 0;
            u32 b = find_lib();
            if (b) do_patch(b);
        } else {
            u32 w = *(volatile u32 *)(g_base + HOOK_OFF);
            if (w != last) { logrec(0xcccc000a, w, g_base); last = w; }
            logrec(0xcccc0048, ++seq, 0);
            logrec(0xcccc000e, *(volatile u8 *)(g_base + SENTINEL_OFF), *(volatile u8 *)(g_base + SENT2_OFF));
            {
                u32 hc = *(volatile u32 *)(g_page + 0xef0);
                if (hc != lastc) { logrec(0xcccc0056, hc, 0); lastc = hc; }
                u32 sg = *(volatile u32 *)(g_page + 0xee0);
                if (sg != lasts) { logrec(0xcccc0055, sg, 0); lasts = sg; }
            }
            if (!g_sampled) {
                g_sampled = 1;
                long pid = sys4(SYS_getpid, 0, 0, 0, 0);
                logrec(0xcccc005d, (u32)pid, *(volatile u32 *)(g_base + HOOK_OFF));
                for (int i = 0; i < 100; i++) {
                    u32 tz[2] = { 0, 20000000u };
                    sys3(SYS_nanosleep, (long)tz, 0, 0);
                    long rr = sys4(SYS_tgkill, pid, pid, 23, 0);
                    if (i == 0) logrec(0xcccc005e, (u32)rr, 0);
                }
                logrec(0xcccc005f, 0, 0);
            }
            if (!tests && WANT_TEST) {
                tests = 1;
                {
                long tt = sys5(SYS_clone, 0x00000f11, (long)(tstack2 + sizeof tstack2), 0, 0, 0);
                if (tt == 0) {
                    logrec(0xcccc0046, g_base, 0);
                    long v = ((long (*)(void *, void *))((u32)g_base + 0x499581))(0, 0);
                    logrec(0xcccc0049, (u32)v, 0);
                    logrec(0xcccc0057, *(volatile u32 *)(g_page + 0x3d8), 0);
                    *(volatile u32 *)(g_page + 0x3d8) = 0;
                    logrec(0xcccc0058, 0, 0);
                    *(volatile u32 *)(g_page + 0x3d8) = 0;
                    v = ((long (*)(void *, void *, u32))((u32)g_base + 0x466c04 + 1))((void *)0, (void *)0, 0);
                    logrec(0xcccc0059, (u32)v, 0);
                    for (;;) sys3(SYS_nanosleep, (long)g_ts, 0, 0);
                } else {
                    /* parent: sample the test thread's pc every 3 ms */
                    long pid = sys4(SYS_getpid, 0, 0, 0, 0);
                    logrec(0xcccc005a, (u32)tt, (u32)pid);
                    for (int i = 0; i < 64; i++) {
                        u32 ts2[2] = { 0, 3000000u };
                        sys3(SYS_nanosleep, (long)ts2, 0, 0);
                        long rr = sys4(SYS_tgkill, pid, tt, 23, 0);
                        if (i == 0) logrec(0xcccc005b, (u32)rr, 0);
                    }
                    logrec(0xcccc005c, 0, 0);
                }
                }
            }
        }
        long ts[2];
        ts[0] = 0; ts[1] = 10000000;
        sys3(SYS_nanosleep, (long)ts, 0, 0);
    }
}

__attribute__((visibility("default")))
long JNI_OnLoad(void *vm, void *res) {
    (void)vm; (void)res;
    logrec(0xcccc0000, 0, 0);
    if (!g_libc) { maps_load(); g_libc = find_map_named("libc.so"); }
    logrec(0xcccc0010, g_libc, 0);
    if (!blob_ready() || !g_libc) return 0x00010006;
    hook_sym("tgkill", TGTH, 0xcccc0011);
    hook_sym("kill", KITH, 0xcccc0012);
    hook_sym("raise", SIGH, 0xcccc0013);
    hook_sym("abort", ABTH, 0xcccc0014);
    hook_sym("exit", EXTH, 0xcccc0015);
    hook_sym("_exit", EXTH, 0xcccc0016);
    logrec(0xcccc0017, 0, 0);
    long tid = sys5(SYS_clone, 0x00000f11, (long)(tstack + sizeof tstack), 0, 0, 0);
    logrec(0xcccc0018, tid, 0);
    if (tid == 0) watcher(0);
    return 0x00010006;
}

__attribute__((visibility("default")))
long Java_com_bsmod_Patcher_fix(void *env, void *cls) {
    (void)env; (void)cls;
    u32 t0 = now_ms();
    logrec(0xcccc0020, 0, t0);
    u32 spin = 0;
    u32 base = 0;
    while (!base && now_ms() - t0 < 1500u) {
        spin++;
        base = find_lib();
        if (!base) sys1(SYS_sched_yield, 0);
    }
    logrec(0xcccc0021, spin, g_hooked);
    if (g_hooked) return 0;
    mlen = 0;
    if (!base) { logrec(0xcccc0001, 0, t0); return 0; }
    logrec(0xcccc0002, base, t0);
    if (!WANT_HOOK) { logrec(0xcccc0003, base, spin); return 0; }
    do_patch(base);
    return 0;
}

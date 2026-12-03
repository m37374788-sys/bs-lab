/* exact redo test for THIS build: 8-byte hook over
   ldr r1,[r0]; ldr.w r0,[r7,#-36]; ldr r0,[r0]; blx r2
   The cave must redo all three instructions, hand the callee the r1 the original
   would have produced, and resume at the slot with the callee's r0. */
#include <stdio.h>
#include <string.h>
#include <fcntl.h>
#include <sys/mman.h>
#include <unistd.h>

extern const unsigned char _binary_blob_bin_start[];
extern const unsigned char _binary_blob_bin_end[];

unsigned g_r1, g_r0, g_r0arg;
static unsigned structA = 0xaaaa1111, structB = 0xbbbb2222;
unsigned slotA, slotB;
unsigned big[0x1000 / 4];
unsigned refptr;
unsigned *lit_after;
unsigned calslotv;

void site(void);
void callsite(void);
void resume_here(void);

/* r7 = big+0x100; [r7-36] = big+0xdc = &slotB (what the original loads).
   big+0xc24 is poisoned with &structB so a [r7,#+0xc24] redo is visible. */
__asm__(
    ".thumb\n"
    ".globl site\n"
    ".thumb_func\n"
    "site:\n"
    " push {lr}\n"
    " ldr  r7, =big\n"
    " add  r7, r7, #256\n"
    " ldr  r0, =refptr\n"
    " ldr  r0, [r0]\n"
    " ldr  r2, =calslotv\n"
    " ldr  r2, [r2]\n"
    " sub  sp, sp, #16\n"
    " ldr  r3, =slotB\n"
    " str  r3, [sp, #4]\n"
    " ldr  r3, =after_call\n"
    " orr  r3, r3, #1\n"
    " mov  sl, r3\n"
    " bl   callsite\n"
    ".globl after_call\n"
    ".thumb_func\n"
    "after_call:\n"
    " add  sp, sp, #16\n"
    " pop  {pc}\n"
    ".balign 4\n"
    ".globl callsite\n"
    ".thumb_func\n"
    "callsite:\n"
    " ldr  r1, [r0]\n"
    " ldr.w r0, [r7, #-36]\n"
    " ldr  r0, [r0]\n"
    " blx  r2\n"
    ".globl resume_here\n"
    ".thumb_func\n"
    "resume_here:\n"
    " ldr  r3, =g_r0\n"
    " str  r0, [r3]\n"
    " bx   lr\n");

static long raw_rt_sigaction(int sig, void *act) {
    register long r0 asm("r0") = sig;
    register long r1 asm("r1") = (long)act;
    register long r2 asm("r2") = 0;
    register long r3 asm("r3") = 8;
    register long r7 asm("r7") = 67;
    asm volatile("svc 0" : "+r"(r0) : "r"(r1), "r"(r2), "r"(r3), "r"(r7) : "memory");
    return r0;
}

static int hfd = -1;
static unsigned wantB;
int main(void) {
    setbuf(stdout, 0);
    hfd = open("/tmp/h8.log", O_WRONLY | O_CREAT | O_TRUNC, 0644);
    unsigned char *pg = mmap(0, 0x2000, PROT_READ | PROT_WRITE | PROT_EXEC,
                             MAP_PRIVATE | MAP_ANONYMOUS, -1, 0);
    unsigned len = (unsigned)(_binary_blob_bin_end - _binary_blob_bin_start);
    memcpy(pg, _binary_blob_bin_start, len);
    *(unsigned *)(pg + 0x3e0) = (unsigned)&hfd;
    *(unsigned *)(pg + 0x3c0) = (unsigned)pg;               /* "lib" base (lit) */
    *(unsigned *)(pg + 0x3c4) = (unsigned)pg;               /* litp -> page */
    *(unsigned *)(pg + 0x3c8) = (unsigned)(pg + 0xe00);
    *(unsigned *)(pg + 0x3cc) = (unsigned)(pg + 0xe80);
    *(unsigned *)(pg + 0x3d0) = (unsigned)(pg + 0x3d4);
    *(unsigned *)(pg + 0x3d4) = (unsigned)&resume_here | 1; /* resume slot (thumb) */
    *(unsigned *)(pg + 0x690) = (unsigned)pg;
    *(unsigned *)(pg + 0xee4) = 1;

    *(unsigned *)(pg + 0x900) = 0xf000f8df;                 /* stub: ldr.w pc,[pc] */
    *(unsigned *)(pg + 0x904) = (unsigned)pg + 1;

    mprotect((void *)((unsigned)callsite & ~0xfffu), 0x1000,
             PROT_READ | PROT_WRITE | PROT_EXEC);
    memcpy((void *)((unsigned)callsite & ~1u), pg + 0x900, 8);
    __builtin___clear_cache((char *)((unsigned)callsite & ~1u), (char *)((unsigned)callsite & ~1u) + 8);

    wantB = (unsigned)&structB;
    refptr = (unsigned)&slotA;
    *(unsigned *)((unsigned char *)big + 0xdc) = (unsigned)&slotB;
    *(unsigned *)((unsigned char *)big + 0xc24) = (unsigned)&structB;  /* poison */
    slotA = (unsigned)&structA;
    slotB = (unsigned)&structB;
    calslotv = 0;
    {
        /* callee: store r1 into g_r1, return 0x77 */
        unsigned char *c = pg + 0x1800;
        c[0] = 0x03; c[1] = 0x4b;   /* ldr r3,[pc,#12] */
        c[2] = 0x19; c[3] = 0x60;   /* str r1,[r3]     */
        c[4] = 0x04; c[5] = 0x4b;   /* ldr r3,[pc,#16] */
        c[6] = 0x18; c[7] = 0x60;   /* str r0,[r3]     */
        c[8] = 0x77; c[9] = 0x20;   /* movs r0,#0x77   */
        c[10] = 0x70; c[11] = 0x47; /* bx lr           */
        *(unsigned *)(c + 16) = (unsigned)&g_r1;
        *(unsigned *)(c + 24) = (unsigned)&g_r0arg;
        calslotv = (unsigned)c + 1;
    }

    unsigned act[5];
    act[0] = (unsigned)(pg + 0x694) + 1;
    act[1] = 0;
    act[2] = 0x08000004;
    act[3] = 0x08000004;
    act[4] = (unsigned)(pg + 0x640) + 1;
    printf("rt_sigaction(11) = %ld\n", raw_rt_sigaction(11, act));
    printf("DBGVAL big=%p [big+dc]=%08x slotB=%08x [slotB]=%08x slotA=%08x [slotA]=%08x\n",
           (void*)big, *(unsigned *)((unsigned char*)big+0xdc), slotB, *(unsigned*)slotB, slotA, *(unsigned*)slotA);
    printf("DBGADR &structA=%p &structB=%p &slotA=%p &slotB=%p\n", (void*)&structA,(void*)&structB,(void*)&slotA,(void*)&slotB);
    { unsigned char *q=(unsigned char*)callsite; printf("DBGHEX callsite=%p ", (void*)callsite);
      for (int i=-4;i<12;i++) printf("%02x ", q[i]); printf("\n"); }

    site();
    printf("DBGPOST &structB=%p &slotB=%p [big+dc]=%08x slotB=%08x\n",(void*)&structB,(void*)&slotB,*(unsigned *)((unsigned char*)big+0xdc),slotB);
    printf("r1=%08x want=%08x r0arg=%08x want=%08x r0=%08x stage=%u skip=%u\n",
           g_r1, (unsigned)slotA, g_r0arg, (unsigned)&structB, g_r0,
           *(unsigned *)(pg + 0xee0), *(unsigned *)(pg + 0xee4));
    printf("COND %d %d %d wantB=%08x\n", g_r0 == 0x77, g_r1 == (unsigned)slotA, g_r0arg == wantB, wantB);
    fflush(stdout);
    return !(g_r0 == 0x77 && g_r1 == (unsigned)slotA && g_r0arg == wantB);
}

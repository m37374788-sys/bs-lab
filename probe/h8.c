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
    " bl   callsite\n"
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
int main(void) {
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
    memcpy((void *)callsite, pg + 0x900, 8);
    __builtin___clear_cache((char *)callsite, (char *)callsite + 8);

    refptr = (unsigned)&slotA;
    *(unsigned *)((unsigned char *)big + 0xdc) = (unsigned)&slotB;
    *(unsigned *)((unsigned char *)big + 0xc24) = (unsigned)&structB;  /* poison */
    slotA = (unsigned)&structA;
    slotB = (unsigned)&structB;
    calslotv = 0;
    {
        /* callee: store r1 into g_r1, return 0x77 */
        unsigned char *c = pg + 0x1800;
        c[0] = 0x02; c[1] = 0x4b;   /* ldr r3,[pc,#8] */
        c[2] = 0x19; c[3] = 0x60;   /* str r1,[r3]    */
        c[4] = 0x58; c[5] = 0x60;   /* str r0,[r3,#4] */
        c[6] = 0x77; c[7] = 0x20;   /* movs r0,#0x77  */
        c[8] = 0x70; c[9] = 0x47;   /* bx lr          */
        *(unsigned *)(c + 12) = (unsigned)&g_r1;
        calslotv = (unsigned)c + 1;
    }

    unsigned act[5];
    act[0] = (unsigned)(pg + 0x694) + 1;
    act[1] = 0x04000004;
    act[2] = (unsigned)(pg + 0x640) + 1;
    act[3] = 0; act[4] = 0;
    printf("rt_sigaction(11) = %ld\n", raw_rt_sigaction(11, act));

    site();
    printf("r1=%08x want=%08x r0arg=%08x want=%08x r0=%08x stage=%u skip=%u\n",
           g_r1, (unsigned)slotA, g_r0arg, (unsigned)&structB, g_r0,
           *(unsigned *)(pg + 0xee0), *(unsigned *)(pg + 0xee4));
    return !(g_r0 == 0x77 && g_r1 == (unsigned)slotA && g_r0arg == (unsigned)&structB);
}

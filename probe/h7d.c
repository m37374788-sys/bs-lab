#include <stdio.h>
#include <string.h>
#include <signal.h>
#include <fcntl.h>
#include <ucontext.h>
#include <sys/mman.h>
#include <unistd.h>

extern const unsigned char _binary_blob_bin_start[];
extern const unsigned char _binary_blob_bin_end[];

static long raw_rt_sigaction(int sig, void *act) {
    register long r0 asm("r0") = sig;
    register long r1 asm("r1") = (long)act;
    register long r2 asm("r2") = 0;
    register long r3 asm("r3") = 8;
    register long r7 asm("r7") = 67;
    asm volatile("svc 0" : "+r"(r0) : "r"(r1), "r"(r2), "r"(r3), "r"(r7) : "memory");
    return r0;
}

static int hfd = 1;
static void setfd(void){ hfd = open("/tmp/h7d.log", O_WRONLY|O_CREAT|O_TRUNC, 0644); }
int main(void) {
    __label__ after;
    unsigned char *pg = mmap(0, 0x1000, PROT_READ | PROT_WRITE | PROT_EXEC,
                             MAP_PRIVATE | MAP_ANONYMOUS, -1, 0);
    unsigned len = (unsigned)(_binary_blob_bin_end - _binary_blob_bin_start);
    memcpy(pg, _binary_blob_bin_start, len);
    *(unsigned *)(pg + 0x3e0) = (unsigned)&hfd;
    *(unsigned *)(pg + 0xf58) = 1;
    *(unsigned *)(pg + 0x3c0) = 0x400000;
    *(unsigned *)(pg + 0x3c4) = (unsigned)pg;
    *(unsigned *)(pg + 0x3c8) = (unsigned)(pg + 0xe00);
    *(unsigned *)(pg + 0x3cc) = (unsigned)(pg + 0xe80);
    *(unsigned *)(pg + 0x68c) = (unsigned)(pg + 0x680);
    *(unsigned *)(pg + 0x690) = (unsigned)pg;
    *(unsigned *)(pg + 0xee4) = 1;   /* skip enabled */
    setfd();
    printf("blob %u at %p\n", len, pg);
    unsigned act[5];
    act[0] = (unsigned)(pg + 0x694) + 1;
    act[1] = 0;
    act[2] = 0x08000004;
    act[3] = 0x08000004;
    act[4] = (unsigned)(pg + 0x640) + 1;
    printf("rt_sigaction(11) = %ld\n", raw_rt_sigaction(11, act));
    unsigned char *p = pg + 0xe60;
    p[0] = 0x58; p[1] = 0xf8; p[2] = 0x00; p[3] = 0x00;  /* ldr.w r0,[r8,#0] */
    p[4] = 0x70; p[5] = 0x47;                            /* bx lr right after the 4-byte insn */
    fflush(stdout);
    int ok = 0;
    unsigned s0, s1;
    asm volatile("mov %0, sp" : "=r"(s0));
    { unsigned r[3] = {0xaaaa0090, s0, (unsigned)&&after}; if (hfd > 1) { ssize_t n = write(hfd, r, 12); (void)n; } }
    asm volatile("mov r8, #0\n\tmov r0, #0\n\tmov lr, %0\n\torr lr, lr, #1\n\tmov %2, sp\n\tbx %1" :: "r"(&&after), "r"(p + 1), "r"(s1) : "r0", "lr", "memory");
after:
    { unsigned r[3] = {0xaaaa0091, s1, 0}; asm volatile("mov %0, sp" : "=r"(r[2])); if (hfd > 1) { ssize_t n = write(hfd, r, 12); (void)n; } }
    ok = 1;
    printf("survived 4byte\n");
    return ok;
}

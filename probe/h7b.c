#include <stdio.h>
#include <string.h>
#include <signal.h>
#include <ucontext.h>
#include <sys/mman.h>
#include <unistd.h>
#include <fcntl.h>

extern const unsigned char _binary_blob_bin_start[];
extern const unsigned char _binary_blob_bin_end[];

static int called;

static void onsegv(int sig, void *si, void *uc) {
    ucontext_t *u = uc;
    printf("HANDLER sig=%d si=%p uc=%p pc=%08x lr=%08x sp=%08x\n", sig, si, uc,
           (unsigned)u->uc_mcontext.arm_pc, (unsigned)u->uc_mcontext.arm_lr,
           (unsigned)u->uc_mcontext.arm_sp);
    fflush(stdout);
    called = 1;
    _exit(3);
}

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
static void setfd(void){ hfd = open("/tmp/h7b.log", O_WRONLY|O_CREAT|O_TRUNC, 0644); }
int main(void) {
    unsigned char *pg = mmap(0, 0x1000, PROT_READ | PROT_WRITE | PROT_EXEC,
                             MAP_PRIVATE | MAP_ANONYMOUS, -1, 0);
    unsigned len = (unsigned)(_binary_blob_bin_end - _binary_blob_bin_start);
    memcpy(pg, _binary_blob_bin_start, len);
    *(unsigned *)(pg + 0x3e0) = (unsigned)&hfd;
    *(unsigned *)(pg + 0xf58) = 1;
    *(unsigned *)(pg + 0x3c0) = 0x10000;
    *(unsigned *)(pg + 0x3c4) = (unsigned)pg;
    *(unsigned *)(pg + 0x3c8) = (unsigned)(pg + 0xe00);
    *(unsigned *)(pg + 0x3cc) = (unsigned)(pg + 0xe80);
    *(unsigned *)(pg + 0x68c) = (unsigned)(pg + 0x680);
    *(unsigned *)(pg + 0x690) = (unsigned)pg;
    *(unsigned *)(pg + 0xee4) = 1;
    setfd();
    printf("blob %u bytes at %p sigh@%p rest@%p\n", len, pg, pg + 0x694, pg + 0x640);

    unsigned act[5];
    act[0] = (unsigned)(pg + 0x694) + 1;
    act[1] = 0;
    act[2] = 0x08000004;
    act[3] = 0x08000004;
    act[4] = (unsigned)(pg + 0x640) + 1;
    printf("rt_sigaction(11) = %ld\n", raw_rt_sigaction(11, act));
    act[0] = (unsigned)(pg + 0x694) + 1;
    printf("faulting now\n");
    fflush(stdout);
    *(volatile unsigned *)0x2000;
    *(volatile unsigned *)0x2000;
    printf("survived? called=%d\n", called);
    return 0;
}

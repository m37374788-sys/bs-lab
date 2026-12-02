/* samp <outfile> : find com.supercell.brawlstars, find lib base, sample pages fast */
#define _GNU_SOURCE
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
#include <fcntl.h>
#include <dirent.h>
#include <time.h>

static const unsigned offs[] = {0x154, 0x400000, 0x416940, 0x440000, 0x466be0, 0x499670, 0x4b2000};
#define NOFF (sizeof(offs)/sizeof(offs[0]))

static long nowus(void) {
    struct timespec ts; clock_gettime(CLOCK_MONOTONIC, &ts);
    return ts.tv_sec * 1000000L + ts.tv_nsec / 1000;
}

static pid_t findpid(void) {
    DIR *d = opendir("/proc"); if (!d) return 0;
    struct dirent *e; pid_t p = 0;
    while ((e = readdir(d))) {
        if (e->d_name[0] < '0' || e->d_name[0] > '9') continue;
        char path[64], buf[256]; int fd, n;
        snprintf(path, sizeof path, "/proc/%s/cmdline", e->d_name);
        fd = open(path, O_RDONLY); if (fd < 0) continue;
        n = read(fd, buf, sizeof buf - 1); close(fd);
        if (n <= 0) continue;
        buf[n] = 0;
        if (strstr(buf, "com.supercell.brawlstars")) { p = atoi(e->d_name); break; }
    }
    closedir(d);
    return p;
}

static unsigned long findbase(pid_t p) {
    char path[64], line[512];
    snprintf(path, sizeof path, "/proc/%d/maps", (int)p);
    FILE *f = fopen(path, "r"); if (!f) return 0;
    unsigned long b = 0;
    while (fgets(line, sizeof line, f)) {
        if (!strstr(line, "libsupercell_brawlstars.so")) continue;
        if (!strstr(line, "r-x")) continue;
        b = strtoul(line, NULL, 16); break;
    }
    fclose(f);
    return b;
}

int main(int argc, char **argv) {
    const char *out = argc > 1 ? argv[1] : "/data/local/tmp/samp.txt";
    long t0 = nowus();
    pid_t p = 0; unsigned long base = 0;
    for (int i = 0; i < 4000 && !base; i++) {
        p = findpid();
        if (p) base = findbase(p);
        if (!base) usleep(2000);
    }
    FILE *o = fopen(out, "w"); if (!o) return 1;
    fprintf(o, "pid=%d base=%lx t=%ld\n", (int)p, base, nowus() - t0);
    if (!base) { fclose(o); return 1; }
    char path[64]; snprintf(path, sizeof path, "/proc/%d/mem", (int)p);
    int fd = open(path, O_RDONLY);
    if (fd < 0) { fprintf(o, "open mem failed\n"); fclose(o); return 1; }
    for (int r = 0; r < 3000; r++) {
        fprintf(o, "%ld", nowus() - t0);
        for (unsigned i = 0; i < NOFF; i++) {
            unsigned char b[8];
            ssize_t n = pread(fd, b, 8, (off_t)(base + offs[i]));
            if (n == 8) fprintf(o, " %lx=%02x%02x%02x%02x%02x%02x%02x%02x", offs[i],
                                b[0],b[1],b[2],b[3],b[4],b[5],b[6],b[7]);
            else fprintf(o, " %lx=XXXX", offs[i]);
        }
        fprintf(o, "\n");
        usleep(2000);
        if (kill(p, 0) != 0 && r > 50) break;
    }
    fclose(o); close(fd);
    return 0;
}

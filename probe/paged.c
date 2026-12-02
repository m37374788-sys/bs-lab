/* paged <outdir> : find app, then repeatedly copy whole pages of .text */
#define _GNU_SOURCE
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
#include <fcntl.h>
#include <dirent.h>
#include <time.h>

#define MAXP 400
static unsigned pages[MAXP]; static int np;
static unsigned long base; static pid_t pid;
static int fd;

static long nowus(void){struct timespec t;clock_gettime(CLOCK_MONOTONIC,&t);return t.tv_sec*1000000L+t.tv_nsec/1000;}
static pid_t findpid(void){DIR*d=opendir("/proc");struct dirent*e;pid_t p=0;if(!d)return 0;
 while((e=readdir(d))){if(e->d_name[0]<'0'||e->d_name[0]>'9')continue;char f[64],b[256];int g,n;
  snprintf(f,sizeof f,"/proc/%s/cmdline",e->d_name);g=open(f,O_RDONLY);if(g<0)continue;
  n=read(g,b,255);close(g);if(n<=0)continue;b[n]=0;
  if(strstr(b,"com.supercell.brawlstars")){p=atoi(e->d_name);break;}}
 closedir(d);return p;}
static unsigned long findbase(pid_t p){char f[64],l[512];snprintf(f,sizeof f,"/proc/%d/maps",(int)p);
 FILE*x=fopen(f,"r");unsigned long v=0;if(!x)return 0;
 while(fgets(l,sizeof l,x)){if(!strstr(l,"libsupercell_brawlstars.so"))continue;if(!strstr(l,"r-x"))continue;v=strtoul(l,NULL,16);break;}
 fclose(x);return v;}

int main(int argc,char**argv){
  const char*outd=argc>1?argv[1]:"/data/local/tmp/pg";
  long t0=nowus(); pid=0; base=0;
  for(int i=0;i<4000&&!base;i++){pid=findpid();if(pid)base=findbase(pid);if(!base)usleep(2000);}
  char p[64];snprintf(p,sizeof p,"/proc/%d/mem",(int)pid);fd=open(p,O_RDONLY);
  printf("pid=%d base=%lx fd=%d\n",(int)pid,base,fd);fflush(stdout);
  if(fd<0||!base)return 1;
  /* .text pages */
  for(unsigned a=0xcb000;a<0x44a000;a+=0x1000)pages[np++]=a;
  /* sample the first pages quickly, then sweep */
  char path[128]; int round=0;
  for(int sweep=0;sweep<2;sweep++){
    for(int i=0;i<np;i++){
      unsigned char buf[4096];
      ssize_t n=pread(fd,buf,sizeof buf,(off_t)(base+pages[i]));
      snprintf(path,sizeof path,"%s/p%05x_%d.bin",outd,pages[i],sweep);
      if(n==4096){int g=open(path,O_WRONLY|O_CREAT|O_TRUNC,0666);if(g>=0){write(g,buf,4096);close(g);}}
      if(i==0)round=1;
    }
    fprintf(stderr,"sweep %d done t=%ld\n",sweep,nowus()-t0);
    if(sweep==0) usleep(300000);
  }
  fprintf(stderr,"end t=%ld\n",nowus()-t0);
  return 0;
}

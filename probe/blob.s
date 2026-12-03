.syntax unified
.thumb

.macro STAGE n
    ldr  r12, litp
    movs r3, #\n
    str  r3, [r12, #0xee0]
.endm

.macro LOGTHUNK tag
    push {r0,r1,r2,r3,r4,lr}
    ldr  r2, [sp, #20]
    mov  r1, r0
    movw r0, #:lower16:(\tag)
    movt r0, #:upper16:(\tag)
    bl   lg3
    pop  {r0,r1,r2,r3,r4,lr}
    movs r0, #0
    bx   lr
.endm

/* entry: r2 = callee, on return r0 must be callee's value at [fp] */
.section .ca,"ax"
.thumb
.thumb_func
caveA:
    ldr  r12, litp2
    stmia.w r12, {r0-r11}
    str  sp, [r12, #48]
    str  lr, [r12, #52]
    str  r12, [r12, #56]
    STAGE 1
    ldr  ip, litp2
    ldr  r3, litp2b
    movw r1, #0x0039
    movt r1, #0xaaaa
    str  r1, [r3]
    movw r1, #0xca7e
    movt r1, #0xca7e
    str  r1, [r3, #4]
    ldr  r0, lit
    str  r0, [r3, #8]
    movw r1, #0x0030
    movt r1, #0xaaaa
    str  r1, [r3, #12]
    sub  r2, r2, r0
    str  r2, [r3, #16]
    ldr  r1, litp
    ldr  r2, [r1, #0xef0]
    adds r2, #1
    str  r2, [r1, #0xef0]
    str  r2, [r3, #20]
    movw r1, #0x0031
    movt r1, #0xaaaa
    str  r1, [r3, #24]
    ldr  r2, [ip, #0]
    str  r2, [r3, #28]
    ldr  r2, [ip, #4]
    str  r2, [r3, #32]
    movw r1, #0x0032
    movt r1, #0xaaaa
    str  r1, [r3, #36]
    ldr  r2, [ip, #28]
    str  r2, [r3, #40]
    ldr  r2, [ip, #48]
    str  r2, [r3, #44]
    movw r1, #0x0033
    movt r1, #0xaaaa
    str  r1, [r3, #48]
    ldr  r2, [ip, #52]
    str  r2, [r3, #52]
    ldr  r2, [ip, #16]
    str  r2, [r3, #56]
    movw r1, #0x0034
    movt r1, #0xaaaa
    str  r1, [r3, #60]
    ldr  r2, [ip, #20]
    str  r2, [r3, #64]
    ldr  r2, [ip, #24]
    str  r2, [r3, #68]
    movw r1, #0x0035
    movt r1, #0xaaaa
    str  r1, [r3, #72]
    ldr  r2, [ip, #32]
    str  r2, [r3, #76]
    ldr  r2, [ip, #36]
    str  r2, [r3, #80]
    movw r1, #0x0036
    movt r1, #0xaaaa
    str  r1, [r3, #84]
    ldr  r2, [ip, #40]
    str  r2, [r3, #88]
    ldr  r2, [ip, #44]
    str  r2, [r3, #92]
    ldr  r1, litp
    ldr  r1, [r1, #0x3e0]
    ldr  r1, [r1]
    cmp  r1, #0
    blt  9f
    mov  r0, r1
    ldr  r1, litp2b
    movs r2, #96
    movs r7, #4
    svc  #0
9:
    ldr  r12, litp2
    ldmia.w r12!, {r0-r11}
    ldr  sp, [r12]
    ldr  lr, [r12, #4]
    push {r0, r1, r2, r3, r4, r5, r6, r7, lr}
    ldr  r5, [r2, #-1]
    ldr  r4, [r7, #-36]
    ldr  r3, [r7, #-40]
    mov  r6, sp
    ldr  r1, litp
    movw r2, #0xf00
    add  r1, r2
    movw r2, #0x003b
    movt r2, #0xaaaa
    str  r2, [r1]
    str  r0, [r1, #4]
    str  r5, [r1, #8]
    str  r4, [r1, #12]
    str  r3, [r1, #16]
    ldr  r2, [r12, #52]
    str  r2, [r1, #20]
    ldr  r2, litp
    ldr  r2, [r2, #0x3e0]
    ldr  r2, [r2]
    cmp  r2, #0
    blt  4f
    mov  r0, r2
    ldr  r1, litp
    movw r2, #0xf00
    add  r1, r2
    movs r2, #24
    movs r7, #4
    svc  #0
4:  STAGE 2
    movs r5, #0
5:  ldr  r2, [r6, r5, lsl #2]
    movs r0, #0x54
    lsls r0, r0, #8
    add  r0, r5
    bl   rec3
    adds r5, #1
    cmp  r5, #32
    blt  5b
    STAGE 3
    ldr  r2, [r4]
    ldr  r1, litp
    movw r3, #0xf20
    add  r1, r3
    movw r3, #0x003e
    movt r3, #0xaaaa
    str  r3, [r1]
    str  r2, [r1, #4]
    movs r2, #0
    str  r2, [r1, #8]
    ldr  r2, litp
    ldr  r2, [r2, #0x3e0]
    ldr  r2, [r2]
    cmp  r2, #0
    blt  6f
    mov  r0, r2
    ldr  r1, litp
    movw r3, #0xf20
    add  r1, r3
    movs r2, #12
    movs r7, #4
    svc  #0
    STAGE 4
    ldr  r1, litp2
    ldr  r2, [r1, #8]
    ldr  r6, litp
    movw r0, #0xf60
    add  r0, r6
    movs r1, #0
    str  r1, [r0]
    movw r1, #:lower16:2000000
    movt r1, #:upper16:2000000
    str  r1, [r0, #4]
    movs r5, #0
    movw r4, #0xb5f0
    movt r4, #0xaf03
9:  STAGE 5
    ldr  r3, [r2, #-1]
    cmp  r3, r4
    beq  8f
    adds r5, #1
    cmp  r5, #200
    bge  8f
    movw r0, #0xf60
    add  r0, r6
    movs r1, #0
    movs r7, #162
    svc  #0
    b    9b
8:  mov  r0, r6
    movw r1, #0xf30
    add  r0, r1
    stmia.w r0, {r3, r5}
    movw r0, #0x003f
    movt r0, #0xaaaa
    ldr  r1, [r2, #-1]
    mov  r2, r5
    bl   rec3
8:  STAGE 7
    ldr  r1, litp2
    movs r0, #0
    cmp  r3, r4
    beq  7f
    movs r0, #1
7:  str  r0, [r1, #24]
    STAGE 8
    movs r0, #0x3d
    movt r0, #0xaaaa
    mov  r1, r3
    mov  r2, r5
    bl   rec3
    ldr  r1, litp2
    ldr  r2, [r1, #8]
6:  STAGE 9
    pop  {r0, r1, r2, r3, r4, r5, r6, r7, lr}
    ldr  r12, litp2
    ldr  r4, [r12, #28]      /* fp */
    ldr  r5, [r12, #0]       /* state ptr (stub r0) */
    movw r0, #0x0040
    movt r0, #0xaaaa
    mov  r1, r4
    mov  r2, r5
    bl   rec3
    ldr  r3, [r5]
    movw r0, #0x0041
    movt r0, #0xaaaa
    mov  r1, r3
    ldr  r2, [r5, #4]
    bl   rec3
    ldr  r3, [r4, #-36]
    movw r0, #0x0042
    movt r0, #0xaaaa
    mov  r1, r3
    mov  r2, r7
    bl   rec3
    ldr  r3, [r4, #-36]
    ldr  r3, [r3]
    movw r0, #0x0043
    movt r0, #0xaaaa
    mov  r1, r3
    ldr  r2, [sl]
    bl   rec3
    movw r0, #0x0044
    movt r0, #0xaaaa
    mov  r1, sl
    ldr  r2, [sl]
    bl   rec3
    ldr  ip, litp2
    ldr  r4, [ip, #28]       /* entry r7 (the redo needs it; rec3 clobbered the live r7) */
    ldr  r5, [ip, #0]        /* entry r0 */
    STAGE 10
    ldr  r1, [r5]            /* redo: ldr r1,[r0] */
    STAGE 11
    /* r4 still holds the entry r7 (loaded above, rec3 preserves r4) */
    ldr.w r0, [r4, #-36]     /* redo: f857 0c24 ldr.w r0,[r7,#-36] with r7 */
    STAGE 12
    ldr  r0, [r0]            /* redo: ldr r0,[r0] */
    STAGE 13
    ldr  ip, litp2
    ldr  r2, [ip, #8]        /* restore entry r2 for the blx */
    adds ip, #12
    ldmia.w ip, {r3-r11}
    STAGE 14
    blx  r2                  /* eaten by the hook; resume at 0x49967c */
4:
    ldr  r1, litp2b
    movw r12, #0x003c
    movt r12, #0xaaaa
    stmia.w r1, {r0, r7, r12}
    ldr  r2, litp
    ldr  r2, [r2, #0x3e0]
    ldr  r2, [r2]
    cmp  r2, #0
    blt  3f
    mov  r0, r2
    movs r2, #12
    movs r7, #4
    svc  #0
3:  ldr  r0, [r1]
    ldr  r7, [r1, #4]
    ldr  ip, litp2           /* blx r2 clobbered lr; take the entry lr back */
    ldr  lr, [ip, #52]       /* ...from the entry dump, not the live stack */
    ldr  ip, litp3
    ldr  ip, [ip]
    bx   ip

.ltorg
.balign 4
rec3:
    ldr  r12, litp2b
    stmia.w r12, {r0, r1, r2}
    ldr  r3, litp
    ldr  r3, [r3, #0x3e0]
    ldr  r3, [r3]
    cmp  r3, #0
    blt  1f
    push {r0, r1, lr}
    mov  r0, r3
    mov  r1, r12
    movs r2, #12
    movs r7, #4
    svc  #0
    pop  {r0, r1, lr}
1:  bx   lr

.org 0x3c0
lit:
    .word 0
litp:
    .word 0
litp2:
    .word 0
litp2b:
    .word 0
litp3:
    .word 0
siteslot:
    .word 0

.org 0x3d8
guard:
    .word 0
ecount:
    .word 0

.section .cg,"ax"
.balign 4
entbuf:
    .space 96
.org 0x80
buf2:
    .space 0x78





.section .cb,"ax"
.thumb
.thumb_func
.balign 4
fdslot:
    .word 0
.thumb_func
logb:
    push {r0,r1,r2,r3,r4,r5,r7,lr}
    mov  r4, r0
    mvns r0, #99
    adr  r1, path
    movw r2, #0x441
    movw r3, #0x1b6
    movw r7, #322
    svc  #0
    cmp  r0, #0
    blt  1f
    mov  r5, r0
    mov  r0, r5
    mov  r1, r4
    movs r2, #12
    movs r7, #4
    svc  #0
    mov  r0, r5
    movs r7, #6
    svc  #0
1:
    pop  {r0,r1,r2,r3,r4,r5,r7,lr}
    bx   lr

.balign 4
path:
    .asciz "/data/local/tmp/pfx/pf.bin"

/* generic logger: r0=tag r1=val r2=arg */
.section .cl,"ax"
.thumb
.thumb_func
.thumb_func
lg3:
    push {r1,r2,r3,lr}
    sub  sp, #12
    str  r0, [sp, #0]
    str  r1, [sp, #4]
    str  r2, [sp, #8]
    mov  r0, sp
    movs r1, #12
    bl   logb
    add  sp, #12
    pop  {r1,r2,r3,lr}
    bx   lr

/* tgkill(pid, tid, sig) */
/* dbg: openat(AT_FDCWD, dbgpath, O_WRONLY|O_CREAT|O_APPEND, 0666) -> fd */
.section .cd,"ax"
.thumb
.thumb_func
.balign 4
dbgopen:
    push {r4, lr}
    mvns r0, #99
    adr  r1, dbgpath
    movw r2, #0x441
    movw r3, #0x1b6
    movw r7, #322
    svc  #0
    pop  {r4, pc}

.balign 4
dbgpath:
    .asciz "/data/local/tmp/pfx/dbg.bin"


.section .ct,"ax"
.thumb
.thumb_func
tgth:
    push {r0,r1,r2,r3,r4,lr}
    mov  r3, r2
    mov  r2, r0
    lsl  r2, r2, #16
    orr  r2, r2, r1
    ldr  r4, [sp, #20]
    mov  r1, r2
    mov  r2, r4
    movw r0, #:lower16:(0xEEEE0001)
    movt r0, #:upper16:(0xEEEE0001)
    bl   lg3
    pop  {r0,r1,r2,r3,r4,lr}
    movs r0, #0
    bx   lr

/* kill(pid, sig) */
.section .cr,"ax"
.thumb
.thumb_func
kith:
    push {r0,r1,r2,r3,r4,lr}
    ldr  r2, [sp, #20]
    mov  r1, r0
    movw r0, #:lower16:(0xEEEE0004)
    movt r0, #:upper16:(0xEEEE0004)
    bl   lg3
    pop  {r0,r1,r2,r3,r4,lr}
    movs r0, #0
    bx   lr

.section .cs,"ax"
.thumb
.thumb_func
sgh:
    LOGTHUNK 0xEEEE0005

.section .ce,"ax"
.thumb
.thumb_func
exth:
    LOGTHUNK 0xEEEE0002

.section .cab,"ax"
.thumb
.thumb_func
abth:
    LOGTHUNK 0xEEEE0003

/* patch8: r0=target (bit0 = thumb form) r1=dest -> 8-byte absolute jump */
.section .cp,"ax"
.thumb
.thumb_func
patch8:
    tst  r0, #1
    bne  3f
    ldr  r3, [r0]
    lsrs r3, r3, #16
    movw r12, #0xe92d
    cmp  r3, r12
    beq  1f
    movw r12, #0xe52d
    cmp  r3, r12
    beq  1f
    movw r12, #0xe1a0
    cmp  r3, r12
    beq  1f
    orr  r0, r0, #1
    b    3f
1:
    movw r3, #0x04
    movt r3, #0xe51f
    str  r3, [r0]
    str  r1, [r0, #4]
    b    2f
3:
    bic  r2, r0, #1
    movw r3, #0xf8df
    strh r3, [r2]
    movw r3, #0xf000
    strh r3, [r2, #2]
    orr  r1, r1, #1
    str  r1, [r2, #4]
2:
    bx   lr

/* crash handler: log sig + pc + lr, then spin (debug builds only)
   uc_mcontext: arm_pc at uc+92, arm_lr at uc+56 (bionic arm ucontext) */
.section .crst,"ax"
.thumb_func
rest:
    movs r7, #173
    svc  #0


.section .ch,"ax"
.thumb
.balign 4
chs:
    .word 0, 0, 0
chp:
    .word 0
pageslot:
    .word 0
.thumb_func
sigh:
    push {r0,r1,r2,r3,r4,r5,r6,lr}
    ldr  r6, pageslot
    add  r4, sp, #0x20       /* entry sp == frame (device: uc first) */
    /* A fault in the game lib is Promon decrypting a page on demand; it must
       go back to the app's own handler or the page stays ciphertext. Only
       faults elsewhere (our own page, our module) are ours to diagnose. */
    ldr  r3, [r4, #0xdc]     /* faulting pc */
    ldr  r1, [r6, #0x3c0]   /* game lib base (lit slot) */
    subs r3, r3, r1
    cmp  r3, #0x800000
    bhs.w 30f
    b.w  chain
30:
    movw r0, #0x5007
    mov  r1, r4
    ldr  r2, [sp, #0]
    bl   rec3
    movw r0, #0x5008
    ldr  r1, [sp, #4]
    ldr  r2, [sp, #8]
    bl   rec3
    movw r0, #0x5006
    ldr  r1, [r6, #0xee0]
    mov  r2, r4
    bl   rec3
    movw r0, #0x5010
    ldr  r1, [r4, #0x5c]
    ldr  r2, [r4, #0x60]
    bl   rec3
    subs r5, r4, #0x120      /* dump window: info area + mcontext */
    ldr  r4, [r6, #0x3d8]
    movw r0, #0x500f
    mov  r1, r4
    mov  r2, r6
    bl   rec3
    cmp  r4, #4
    bge  5f
    adds r4, #1
    str  r4, [r6, #0x3d8]
    movs r4, #0
7:  movw r0, #0x5200
    add  r0, r4
    lsls r1, r4, #2
    add  r1, r5
    ldr  r2, [r1]
    bl   rec3
    adds r4, #1
    cmp  r4, #0x100
    blt  7b
    add  r4, sp, #0x20       /* rec3 clobbers r3/r4; rebuild */
5:  movw r0, #0x500d      /* which kind of frame is this? */
    ldr  r1, [r4]
    mov  r2, r4
    bl   rec3
    /* kernel arm sigframe (bionic and qemu agree): arm_pc at entry_sp+0xdc,
       arm_cpsr right behind it. The sigmask magic is not checked any more. */
    add  r5, r4, #0xdc
    ldr  r0, [r5]
    cmp  r0, #0x1000
    blo  qscan
    ldr  r3, [r5, #4]       /* arm_cpsr must say user mode + thumb */
    ands r3, r3, #0x3f
    cmp  r3, #0x30
    bne  qscan
qscan:
    /* qemu builds its own frame: arm_pc sits at no fixed offset. Scan the
       frame for the first (pc, cpsr) pair: pc >= 0x1000 and the word behind
       it a user-mode thumb cpsr (low 6 bits == 0x30). A pc inside our own
       windows wins at once, anything else is only a fallback. */
    movs r2, #8            /* word index: entry frame +0x20 .. +0x11c */
    movs r8, #0            /* fallback slot */
    mov  r5, r4
1:  lsls r1, r2, #2
    add  r1, r5
    ldr  r0, [r1]
    mov  r12, r0
    bics r12, r12, #1
    cmp  r12, #0x1000
    blo  2f
    ldr  r3, [r1, #4]
    ands r3, r3, #0x3f
    cmp  r3, #0x30
    bne  2f
    mov  r3, r12
    subs r3, r3, r6
    cmp  r3, #0x1000
    blo  4f
    ldr  r3, [r6, #0x3c0]
    subs r3, r12, r3
    movw r7, #0x9000
    movt r7, #0x0049
    subs r3, r3, r7
    cmp  r3, #0x1000
    blo  4f
    cmp  r8, #0
    bne  2f
    mov  r8, r1
2:  adds r2, #1
    cmp  r2, #0x48
    blt  1b
    cmp  r8, #0
    beq  6f
    mov  r1, r8
4:  mov  r5, r1
    movw r0, #0x500e
    ldr  r1, [r5]
    mov  r2, r5
    bl   rec3
    ldr  r0, [r5]
    mov  r1, #0
    cmp  r0, #0x1000
    blo  8f
    mov  r1, r0
    bics r1, r1, #1
    ldrh r1, [r1]
8:  movw r0, #0x500b
    bl   rec3
    ldr  r3, [r6, #0xee8]
    cmp  r3, #8
    bge  6f
    ldr  r3, [r6, #0xee4]
    cmp  r3, #0
    beq  6f
    adds r3, #1
    str  r3, [r6, #0xee8]
    ldr  r0, [r5]
    cmp  r0, #0x1000
    blo  6f
    bics r0, r0, #1
    mov  r1, r0
    ldrh r1, [r1]
    lsrs r1, r1, #11
    cmp  r1, #0x1d
    blt  0f
    adds r0, #4
    b    1f
0:  adds r0, #2
1:  str  r0, [r5]
    mov  r2, r0
    mov  r1, r5
    movw r0, #0x500c
    bl   rec3
6:  pop  {r0,r1,r2,r3,r4,r5,r6,lr}
    movs r7, #173
    svc  #0

.thumb_func
sigh2:
    push {r0,r1,r2,r3,r4,r5,r6,lr}
    movs r7, #224            /* gettid */
    svc  #0
    mov  r5, r0
    ldr  r6, pageslot
    add  r4, sp, #0x20
    movw r0, #0x5a00
    ldr  r1, [r4, #0x5c]
    mov  r2, r5
    bl   rec3
    movw r0, #0x5a02
    ldr  r1, [r4, #0xdc]
    ldr  r2, [r4, #0xe0]
    bl   rec3
    movw r0, #0x5a01
    ldr  r1, [r4, #0x58]
    ldr  r2, [r4, #0x54]
    bl   rec3
    pop  {r0,r1,r2,r3,r4,r5,r6,lr}
    movs r7, #173
    svc  #0

chain:
    /* hand the fault to the handler the app had installed for this signal,
       with the frame on the stack and lr untouched by us: its own restorer
       runs rt_sigreturn. A null old handler falls back to the local resume. */
    ldr  r3, [sp, #0]        /* sig */
    movs r1, #0
    cmp  r3, #11
    beq  32f
    movs r1, #1
    cmp  r3, #7
    beq  32f
    movs r1, #2
32: ldr  r12, chp
    ldr  r12, [r12, r1, lsl #2]
    cmp  r12, #2
    blo.w 30b               /* no old handler: diagnose locally */
    ldr  r1, [sp, #4]        /* si */
    ldr  r2, [sp, #8]        /* uc */
    mov  r0, r3
    mov  sp, r4
    bx   r12

.thumb
.section .cy,"ax"
.thumb
.thumb_func
stub:
    ldr.w pc, [pc, #0]
    .word 1

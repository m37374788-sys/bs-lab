SECTIONS {
  . = 0x0;   .ca  : { *(.ca) }

  . = 0x3e0; .cb  : { *(.cb) }
  . = 0x440; .cl  : { *(.cl) }
  . = 0x480; .ct  : { *(.ct) }
  . = 0x4c0; .cr  : { *(.cr) }
  . = 0x500; .cs  : { *(.cs) }
  . = 0x540; .ce  : { *(.ce) }
  . = 0x580; .cab : { *(.cab) }
  . = 0x5c0; .cp  : { *(.cp) }
  . = 0x640; .crst : { *(.crst) }
  . = 0x680; .ch  : { *(.ch) }
  . = 0x880; .cy  : { *(.cy) }
  . = 0x8a0; .cd  : { *(.cd) }
  . = 0xe00; .cg  : { *(.cg) }
}

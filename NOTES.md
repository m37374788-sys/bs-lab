
## 2026-12-01 23:10 — BREAKTHROUGH: `adb root` is what trips Promon

All runs so far started the app with adbd running **as root** (the harness does
`adb root` for `/proc` dumps). Promon detects that and aborts JNI_OnLoad with
report id `0x16` (class `tlb.i`) — for the *stock, stock-signed* APK too, so it
was never a re-sign / digest / decryption problem.

Ground truth: stock-signed APK + `adb unroot` before launch → app survives,
reaches the game's own startup ("Played before?" dialog). pid alive for minutes.

Consequences
- Rig procedure must `adb unroot` before `am start`. Attach/root after startup.
- `base-p0` etc. are still stock libs; the mod failure signature was identical
  to stock because of this.
- Verified: a plaintext-on-disk lib *is* re-XORed at runtime (init_array
  constructor at 0x46bb1d self-decrypts) → keep on-disk ciphertext, don't ship
  plaintext unless the decrypt step is neutered.
- split-plain3/plain.bin work: plain.bin is shifted vs p0.so in the tail and
  breaks the .dynamic section header lookup ("... .dynamic section header was
  not found"). plain3.bin = p0.so with only the keystream-nonzero spans
  (0x73228-0x46b440, 0x49a6f1-0x4b5d70, 0x4b7d8d-0x4bd670) replaced; it loads,
  then dies in the init constructor (double-decrypt) — as expected.

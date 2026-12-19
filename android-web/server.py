#!/usr/bin/env python3
import asyncio
import base64
import json
import re
import struct
import sys
import time
from pathlib import Path

from aiohttp import WSMsgType, web

VIDEO_PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 27183
HTTP_PORT = int(sys.argv[2]) if len(sys.argv) > 2 else 8080
ROOT = Path(__file__).resolve().parent

START_RE = re.compile(b"\x00\x00(?:\x00)?\x01")

clients = {}
state = {
    "ready": False,
    "w": 0,
    "h": 0,
    "codec": None,
    "description": None,
    "meta_msg": None,
    "last_key": None,
    "sps": None,
    "pps": None,
}
control_writer = None
video_writer = None


def split_nals(data):
    matches = list(START_RE.finditer(data))
    if matches:
        nals = []
        for i, m in enumerate(matches):
            s = m.end()
            e = matches[i + 1].start() if i + 1 < len(matches) else len(data)
            nal = data[s:e].rstrip(b"\x00")
            if nal:
                nals.append(nal)
        return nals
    # Fallback: already length-prefixed (AVCC)
    nals = []
    pos = 0
    n = len(data)
    while pos + 4 <= n:
        length = int.from_bytes(data[pos:pos + 4], "big")
        if length <= 0 or pos + 4 + length > n:
            return []
        nals.append(data[pos + 4:pos + 4 + length])
        pos += 4 + length
    if pos == n:
        return nals
    return []


def make_avcc(sps, pps):
    out = bytearray()
    out += bytes([1, sps[1], sps[2], sps[3], 0xFF, 0xE1])
    out += len(sps).to_bytes(2, "big") + sps
    out.append(1)
    out += len(pps).to_bytes(2, "big") + pps
    return bytes(out)


def update_config(nals):
    changed = False
    for nal in nals:
        t = nal[0] & 0x1F
        if t == 7:
            if state["sps"] != nal:
                state["sps"] = nal
                changed = True
        elif t == 8:
            if state["pps"] != nal:
                state["pps"] = nal
                changed = True
    sps, pps = state["sps"], state["pps"]
    if not sps or not pps or not changed:
        return False
    desc = make_avcc(sps, pps)
    codec = "avc1.%02x%02x%02x" % (sps[1], sps[2], sps[3])
    state["description"] = desc
    state["codec"] = codec
    state["meta_msg"] = json.dumps({
        "type": "meta",
        "width": state["w"],
        "height": state["h"],
        "codec": codec,
        "description": base64.b64encode(desc).decode("ascii"),
    })
    state["ready"] = True
    state["last_key"] = None
    print("config ready:", state["w"], state["h"], codec, flush=True)
    return True


async def broadcast_meta():
    if not state["meta_msg"]:
        return
    for ws, cli in list(clients.items()):
        cli["need_key"] = True
        try:
            async with cli["lock"]:
                await ws.send_str(state["meta_msg"])
        except Exception:
            clients.pop(ws, None)


async def connect_scrcpy():
    global control_writer, video_writer
    last_err = None
    for _ in range(150):
        vr = vw = cr = cw = None
        try:
            vr, vw = await asyncio.wait_for(asyncio.open_connection("127.0.0.1", VIDEO_PORT), 3)
            dummy = await asyncio.wait_for(vr.readexactly(1), 3)
            cr, cw = await asyncio.wait_for(asyncio.open_connection("127.0.0.1", VIDEO_PORT), 3)
            video_writer = vw
            control_writer = cw
            device_raw = await asyncio.wait_for(vr.readexactly(64), 5)
            codec_id, w, h = struct.unpack(">III", await asyncio.wait_for(vr.readexactly(12), 10))
            name = device_raw.split(b"\x00", 1)[0].decode("utf-8", "replace")
            print(f"scrcpy connected: device={name!r} codec_id={codec_id:#x} size={w}x{h}", flush=True)
            state["w"], state["h"] = w, h
            return vr, cr
        except Exception as e:
            last_err = e
            for w in (vw, cw):
                if w is not None:
                    try:
                        w.close()
                    except Exception:
                        pass
            await asyncio.sleep(0.2)
    raise RuntimeError(f"could not connect to scrcpy server: {last_err}")


async def video_loop():
    vr, cr = await connect_scrcpy()
    last_ts = 0
    while True:
        try:
            hdr = await vr.readexactly(12)
        except asyncio.IncompleteReadError:
            raise RuntimeError("scrcpy video socket closed")
        pts_flags, size = struct.unpack(">QI", hdr)
        payload = await vr.readexactly(size)
        is_config = bool(pts_flags & (1 << 63))
        is_key = bool(pts_flags & (1 << 62))
        nals = split_nals(payload)
        if not nals:
            continue
        if is_config:
            if update_config(nals):
                await broadcast_meta()
            continue
        # Some encoders repeat SPS/PPS in-band; keep them out of AVCC samples.
        clean_nals = []
        for nal in nals:
            t = nal[0] & 0x1F
            if t in (7, 8):
                if update_config([nal]):
                    await broadcast_meta()
            else:
                clean_nals.append(nal)
        if not clean_nals:
            continue
        types = {nal[0] & 0x1F for nal in clean_nals}
        if 5 in types:
            is_key = True
        if not state["ready"]:
            continue
        avcc = b"".join(len(nal).to_bytes(4, "big") + nal for nal in clean_nals)
        now_us = int(time.monotonic() * 1_000_000)
        if now_us <= last_ts:
            now_us = last_ts + 1
        last_ts = now_us
        packet = bytes([1 if is_key else 0]) + struct.pack(">Q", now_us) + avcc
        if is_key:
            state["last_key"] = packet
        for ws, cli in list(clients.items()):
            if cli["need_key"]:
                if not is_key:
                    continue
                cli["need_key"] = False
            try:
                async with cli["lock"]:
                    if cli["need_key"]:
                        continue
                    # If the network/browser cannot keep up, drop the connection
                    # instead of building an ever-growing delay. The page reconnects
                    # and immediately receives a fresh keyframe.
                    writer = getattr(ws, "_writer", None)
                    transport = getattr(writer, "transport", None) or getattr(writer, "_transport", None)
                    if transport is not None and transport.get_write_buffer_size() > 262144:
                        clients.pop(ws, None)
                        await ws.close()
                        continue
                    await ws.send_bytes(packet)
            except Exception:
                clients.pop(ws, None)


async def send_control(data):
    if control_writer is None or control_writer.is_closing():
        return
    try:
        control_writer.write(data)
        await control_writer.drain()
    except Exception as e:
        print("control write error:", e, flush=True)


async def handle_control(obj):
    t = obj.get("t")
    w = state["w"]
    h = state["h"]
    if not w or not h:
        return
    if t == "touch":
        action = int(obj.get("action", 0)) & 0xFF
        if action not in (0, 1, 2, 3):
            return
        x = max(0, min(w - 1, int(obj.get("x", 0))))
        y = max(0, min(h - 1, int(obj.get("y", 0))))
        pid = int(obj.get("id", 10))
        pressure = 0 if action in (1, 3) else 0xFFFF
        pkt = struct.pack(">BBqiiHHHII", 2, action, pid, x, y, w, h, pressure, 0, 0)
        await send_control(pkt)
    elif t == "key":
        keycode = int(obj.get("keycode", 0))
        down = struct.pack(">BBIII", 0, 0, keycode, 0, 0)
        up = struct.pack(">BBIII", 0, 1, keycode, 0, 0)
        await send_control(down + up)
    elif t == "text":
        text = str(obj.get("text", ""))
        if not text:
            return
        data = text.encode("utf-8")[:262000]
        seq = int(time.time() * 1000) & 0xFFFFFFFFFFFFFFFF
        # Clipboard + paste works with non-ASCII text and emoji.
        pkt = struct.pack(">BQBI", 9, seq, 1, len(data)) + data
        await send_control(pkt)
    elif t == "inject_text":
        text = str(obj.get("text", ""))
        if not text:
            return
        data = text.encode("utf-8")[:300]
        pkt = struct.pack(">BI", 1, len(data)) + data
        await send_control(pkt)
    elif t == "scroll":
        x = max(0, min(w - 1, int(obj.get("x", 0))))
        y = max(0, min(h - 1, int(obj.get("y", 0))))
        hs = max(-1.0, min(1.0, float(obj.get("h", 0))))
        vs = max(-1.0, min(1.0, float(obj.get("v", 0))))
        hi = int(hs * 32768)
        vi = int(vs * 32768)
        hi = max(-32768, min(32767, hi))
        vi = max(-32768, min(32767, vi))
        pkt = struct.pack(">BiiHHhhI", 3, x, y, w, h, hi, vi, 0)
        await send_control(pkt)


async def ws_handler(request):
    ws = web.WebSocketResponse(heartbeat=20, max_msg_size=1 << 20)
    await ws.prepare(request)
    cli = {"need_key": True, "lock": asyncio.Lock()}
    clients[ws] = cli
    try:
        async with cli["lock"]:
            if state["meta_msg"]:
                await ws.send_str(state["meta_msg"])
                if state["last_key"]:
                    await ws.send_bytes(state["last_key"])
                    cli["need_key"] = False
        async for msg in ws:
            if msg.type == WSMsgType.TEXT:
                try:
                    obj = json.loads(msg.data)
                except Exception:
                    continue
                await handle_control(obj)
            elif msg.type == WSMsgType.ERROR:
                break
    except Exception:
        pass
    finally:
        clients.pop(ws, None)
    return ws


async def index_handler(request):
    resp = web.FileResponse(ROOT / "index.html")
    resp.headers["Cache-Control"] = "no-store, max-age=0"
    return resp


async def health_handler(request):
    return web.json_response({
        "ok": True,
        "ready": bool(state["ready"]),
        "width": state["w"],
        "height": state["h"],
        "codec": state["codec"],
        "clients": len(clients),
    }, headers={"Cache-Control": "no-store"})


async def main():
    app = web.Application()
    app.router.add_get("/", index_handler)
    app.router.add_get("/health", health_handler)
    app.router.add_get("/ws", ws_handler)
    runner = web.AppRunner(app, access_log=None)
    await runner.setup()
    site = web.TCPSite(runner, "127.0.0.1", HTTP_PORT, reuse_address=True)
    await site.start()
    print(f"http listening on {HTTP_PORT}, video port {VIDEO_PORT}", flush=True)
    try:
        await video_loop()
    finally:
        await runner.cleanup()


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        pass
    except Exception as e:
        print("fatal:", repr(e), flush=True)
        raise

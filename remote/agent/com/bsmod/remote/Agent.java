package com.bsmod.remote;

/*
 * On-device agent. Runs under app_process as the shell user (uid 2000) and
 * bridges a TCP-like byte stream to the framebuffer, the touchscreen and the
 * audio mixer. No MediaProjection, no setup wizard: the shell uid is allowed
 * to mirror the display and to inject input directly.
 *
 * Wire format (little endian):
 *   client -> agent : "BSR1" then [type:1][len:2][payload]
 *     1 pointer batch : [action:1][count:1]{[id:2][x:f][y:f][pressure:2]}[BUTTON_STATE?]
 *     2 key           : [code:4][meta:4]
 *     3 text          : utf8 (injected as key events)
 *     4 scroll        : [x:f][y:f][h:f][v:f]
 *     5 set bitrate   : [bps:4]
 *     9 ping          : empty
 *   agent -> client : "BSR1" [w:2][h:2][rot:1][audio:1] then
 *     1 video : [pts:8][flags:1][len:4] annex-b (flags 1=key, 2=csd)
 *     2 audio : [len:4] ADTS/AAC
 *     3 log   : utf8
 *     4 audio-off : empty
 */

import android.hardware.display.VirtualDisplay;
import android.media.AudioFormat;
import android.media.AudioRecord;
import android.media.MediaCodec;
import android.media.MediaCodecInfo;
import android.media.MediaFormat;
import android.media.MediaRecorder;
import android.net.LocalServerSocket;
import android.net.LocalSocket;
import android.os.Build;
import android.os.SystemClock;
import android.view.InputDevice;
import android.view.KeyEvent;
import android.view.MotionEvent;

import java.io.DataInputStream;
import java.io.EOFException;
import java.io.IOException;
import java.io.OutputStream;
import java.lang.reflect.Method;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.concurrent.locks.ReentrantLock;

public class Agent {

    static final int T_HELLO = 0x48, T_VIDEO = 1, T_AUDIO = 2, T_LOG = 3, T_AUDOFF = 4;
    static final int C_POINTER = 1, C_KEY = 2, C_TEXT = 3, C_SCROLL = 4, C_BITRATE = 5, C_PING = 9;

    static final int W = 1280, H = 720, DPI = 240;
    static final int FPS = 30;

    static volatile OutputStream out;
    static final ReentrantLock wlock = new ReentrantLock();
    static volatile boolean alive = true;

    static int bitrate = 4_000_000;
    static boolean wantAudio = true;

    static Encoder enc;
    static Audio audio;
    static Injector inj;
    static VirtualDisplay vd;

    public static void main(String[] args) {
        String sock = args.length > 0 ? args[0] : "bsagent";
        if (args.length > 1) bitrate = Integer.parseInt(args[1]);
        if (args.length > 2) wantAudio = !"0".equals(args[2]);
        try {
            LocalServerSocket srv = new LocalServerSocket(sock);
            log("agent up " + Build.VERSION.RELEASE + " " + W + "x" + H);
            while (true) {
                LocalSocket s = srv.accept();
                try {
                    serve(s);
                } catch (Throwable t) {
                    log("session end: " + t);
                } finally {
                    stopAll();
                    try { s.close(); } catch (IOException ignored) { }
                }
            }
        } catch (Throwable t) {
            log("fatal " + t);
            System.exit(1);
        }
    }

    static void serve(LocalSocket s) throws Exception {
        s.setReceiveBufferSize(1 << 20);        s.setSendBufferSize(1 << 20);
        DataInputStream in = new DataInputStream(s.getInputStream());
        OutputStream o = s.getOutputStream();
        out = o;

        alive = true;
        byte[] magic = new byte[4];
        in.readFully(magic);
        if (!Arrays.equals(magic, "BSR1".getBytes())) {
            log("bad magic " + Arrays.toString(magic));
            return;
        }

        enc = new Encoder();
        enc.start();
        inj = new Injector();
        boolean audioOk = false;
        if (wantAudio) {
            audio = new Audio();
            audioOk = audio.start();
        }

        wlock.lock();
        try {
            ByteBuffer h = ByteBuffer.allocate(12).order(ByteOrder.LITTLE_ENDIAN);
            h.put("BSR1".getBytes()).putShort((short) W).putShort((short) H).put((byte) 0)
                    .put((byte) (audioOk ? 1 : 0));
            o.write(h.array());
            o.flush();
        } finally {
            wlock.unlock();
        }

        readLoop(in);
    }

    static void readLoop(DataInputStream in) throws IOException {
        while (alive) {
            int type = in.readUnsignedByte();
            in.readUnsignedByte();
            int len = in.readInt();
            byte[] p = new byte[len];
            in.readFully(p);
            ByteBuffer b = ByteBuffer.wrap(p).order(ByteOrder.LITTLE_ENDIAN);
            switch (type) {
                case C_POINTER: inj.pointer(b); break;
                case C_KEY: inj.key(b.getInt(), b.getInt()); break;
                case C_TEXT: inj.text(new String(p, "UTF-8")); break;
                case C_SCROLL: inj.scroll(b.getFloat(), b.getFloat(), b.getFloat(), b.getFloat()); break;
                case C_BITRATE: {
                    int v = b.getInt();
                    if (v >= 200_000 && v <= 30_000_000) {
                        bitrate = v;
                        if (enc != null) enc.setBitrate(v);
                    }
                    break;
                }
                case C_PING: sendFrame(T_LOG, 0, "pong".getBytes()); break;
                default: log("unknown msg " + type);
            }
        }
    }

    /** header: [type:1][flags:1][len:4] (+ [pts:8] for video) */
    static void sendFrame(int type, int flags, byte[] data) {
        if (out == null) return;
        boolean vid = type == T_VIDEO;
        wlock.lock();
        try {
            ByteBuffer b = ByteBuffer.allocate(6 + (vid ? 8 : 0) + data.length).order(ByteOrder.LITTLE_ENDIAN);
            b.put((byte) type).put((byte) flags).putInt(data.length);
            if (vid) b.putLong(SystemClock.elapsedRealtimeNanos());
            b.put(data);
            out.write(b.array());
        } catch (IOException ignored) {
            alive = false;
        } finally {
            wlock.unlock();
        }
    }

    static void video(boolean key, byte[] data) {
        sendFrame(T_VIDEO, key ? 1 : 0, data);
    }

    static void audio(byte[] data, boolean config) {
        sendFrame(T_AUDIO, config ? 2 : 0, data);
    }

    static void log(String s) {
        try { sendFrame(T_LOG, 0, s.getBytes("UTF-8")); } catch (Exception ignored) { }
    }

    static void stopAll() {
        alive = false;
        if (enc != null) { enc.stop(); enc = null; }
        if (audio != null) { audio.stop(); audio = null; }
        if (vd != null) { try { vd.release(); } catch (Throwable ignored) { } vd = null; }
        out = null;
    }

    /* ---------------- video ---------------- */

    static class Encoder implements Runnable {
        MediaCodec codec;
        Thread th;
        volatile boolean run = true;
        volatile boolean wantCsd;

        void start() throws Exception {
            MediaFormat f = MediaFormat.createVideoFormat("video/avc", W, H);
            f.setInteger(MediaFormat.KEY_COLOR_FORMAT, MediaCodecInfo.CodecCapabilities.COLOR_FormatSurface);
            f.setInteger(MediaFormat.KEY_BIT_RATE, bitrate);
            f.setInteger(MediaFormat.KEY_FRAME_RATE, FPS);
            f.setInteger(MediaFormat.KEY_I_FRAME_INTERVAL, 2);
            f.setInteger(MediaFormat.KEY_PROFILE, MediaCodecInfo.CodecProfileLevel.AVCProfileBaseline);
            f.setInteger(MediaFormat.KEY_LEVEL, MediaCodecInfo.CodecProfileLevel.AVCLevel41);
            codec = MediaCodec.createEncoderByType("video/avc");
            codec.configure(f, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE);
            vd = createDisplay(codec.createInputSurface());
            codec.start();
            th = new Thread(this, "venc");
            th.start();
        }

        static VirtualDisplay createDisplay(android.view.Surface surface) throws Exception {
            Class<?> dm = Class.forName("android.hardware.display.DisplayManagerGlobal");
            Object g = dm.getMethod("getInstance").invoke(null);
            Method m = dm.getMethod("createVirtualDisplay", String.class, int.class, int.class, int.class,
                    android.view.Surface.class, int.class, android.hardware.display.VirtualDisplay.Callback.class,
                    android.os.Handler.class, String.class);
            int flags = android.hardware.display.DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR
                    | android.hardware.display.DisplayManager.VIRTUAL_DISPLAY_FLAG_PUBLIC;
            return (VirtualDisplay) m.invoke(g, "bsagent", W, H, DPI, surface, flags, null, null, null);
        }

        void setBitrate(int v) {
            try {
                android.os.Bundle b = new android.os.Bundle();
                b.putInt(MediaFormat.KEY_BIT_RATE, v);
                codec.setParameters(b);
            } catch (Throwable t) { log("bitrate " + t); }
        }

        @Override
        public void run() {
            MediaCodec.BufferInfo bi = new MediaCodec.BufferInfo();
            int n = 0;
            while (run) {
                try {
                    int idx = codec.dequeueOutputBuffer(bi, 10000);
                    if (idx == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
                        wantCsd = true;
                        continue;
                    }
                    if (idx < 0) continue;
                    ByteBuffer buf = codec.getOutputBuffer(idx);
                    byte[] data = new byte[bi.size];
                    buf.position(bi.offset);
                    buf.get(data);
                    boolean cfg = (bi.flags & MediaCodec.BUFFER_FLAG_CODEC_CONFIG) != 0;
                    boolean key = (bi.flags & MediaCodec.BUFFER_FLAG_KEY_FRAME) != 0 || cfg;
                    if (data.length > 0) {
                        video(key, data);
                        if (++n % 60 == 0) log("frames " + n);
                    }
                    codec.releaseOutputBuffer(idx, false);
                } catch (Throwable t) {
                    if (run) log("venc " + t);
                    break;
                }
            }
        }

        void stop() {
            run = false;
            try { if (th != null) th.join(500); } catch (InterruptedException ignored) { }
            try { codec.stop(); } catch (Throwable ignored) { }
            try { codec.release(); } catch (Throwable ignored) { }
        }
    }

    /* ---------------- audio ---------------- */

    static class Audio implements Runnable {
        static final int RATE = 48000;
        AudioRecord rec;
        MediaCodec enc;
        Thread th;
        volatile boolean run = true;

        boolean start() {
            for (int src : new int[]{MediaRecorder.AudioSource.REMOTE_SUBMIX, MediaRecorder.AudioSource.MIC,
                    MediaRecorder.AudioSource.DEFAULT}) {
                try {
                    int min = AudioRecord.getMinBufferSize(RATE, AudioFormat.CHANNEL_IN_MONO,
                            AudioFormat.ENCODING_PCM_16BIT);
                    if (min <= 0) min = 8192;
                    AudioRecord r = new AudioRecord(src, RATE, AudioFormat.CHANNEL_IN_MONO,
                            AudioFormat.ENCODING_PCM_16BIT, min * 4);
                    if (r.getState() != AudioRecord.STATE_INITIALIZED) { r.release(); continue; }
                    MediaFormat f = MediaFormat.createAudioFormat("audio/mp4a-latm", RATE, 1);
                    f.setInteger(MediaFormat.KEY_AAC_PROFILE, MediaCodecInfo.CodecProfileLevel.AACObjectLC);
                    f.setInteger(MediaFormat.KEY_BIT_RATE, 96000);
                    f.setInteger(MediaFormat.KEY_MAX_INPUT_SIZE, 16384);
                    MediaCodec c = MediaCodec.createEncoderByType("audio/mp4a-latm");
                    c.configure(f, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE);
                    c.start();
                    r.startRecording();
                    rec = r;
                    enc = c;
                    th = new Thread(this, "aenc");
                    th.start();
                    log("audio src " + src);
                    return true;
                } catch (Throwable t) {
                    log("audio " + src + " " + t);
                }
            }
            log("audio unavailable");
            return false;
        }

        @Override
        public void run() {
            byte[] pcm = new byte[4096];
            MediaCodec.BufferInfo bi = new MediaCodec.BufferInfo();

            while (run) {
                try {
                    int n = rec.read(pcm, 0, pcm.length);
                    if (n <= 0) { sleep(10); continue; }
                    int idx = enc.dequeueInputBuffer(10000);
                    if (idx >= 0) {
                        ByteBuffer ib = enc.getInputBuffer(idx);
                        ib.clear();
                        ib.put(pcm, 0, n);
                        enc.queueInputBuffer(idx, 0, n, System.nanoTime() / 1000, 0);
                    }
                    while (true) {
                        int o = enc.dequeueOutputBuffer(bi, 0);
                        if (o < 0) break;
                        if (bi.size > 0 && bi.presentationTimeUs > 0) {
                            ByteBuffer ob = enc.getOutputBuffer(o);
                            byte[] d = new byte[bi.size];
                            ob.position(bi.offset);
                            ob.get(d);
                            boolean cfg = (bi.flags & MediaCodec.BUFFER_FLAG_CODEC_CONFIG) != 0;
                            if (cfg) {
                                audio(d, true);
                            } else {
                                audio(d, false);
                            }
                        }
                        enc.releaseOutputBuffer(o, false);
                    }
                } catch (Throwable t) {
                    if (run) log("aenc " + t);
                    break;
                }
            }
        }

        static void sleep(int ms) {
            try { Thread.sleep(ms); } catch (InterruptedException ignored) { }
        }

        void stop() {
            run = false;
            try { if (th != null) th.join(400); } catch (InterruptedException ignored) { }
            try { rec.stop(); } catch (Throwable ignored) { }
            try { rec.release(); } catch (Throwable ignored) { }
            try { enc.stop(); enc.release(); } catch (Throwable ignored) { }
        }
    }

    /* ---------------- input ---------------- */

    static class Injector {
        static Method inject;
        static Object im;
        long downTime = 0;
        final List<int[]> cur = new ArrayList<>();

        Injector() {
            try {
                Class<?> c = Class.forName("android.hardware.input.InputManager");
                im = c.getMethod("getInstance").invoke(null);
                inject = c.getMethod("injectInputEvent", android.view.InputEvent.class, int.class);
            } catch (Throwable t) {
                log("inject init " + t);
            }
        }

        void send(android.view.InputEvent e) {
            try {
                inject.invoke(im, e, 2 /* INJECT_INPUT_EVENT_MODE_WAIT_FOR_FINISH */);
            } catch (Throwable t) {
                log("inject " + t);
            }
        }

        void pointer(ByteBuffer b) throws IOException {
            int action = b.get() & 0xFF;
            int n = b.get() & 0xFF;
            int[] ids = new int[n];
            float[] xs = new float[n], ys = new float[n], ps = new float[n];
            for (int i = 0; i < n; i++) {
                ids[i] = b.getShort() & 0xFFFF;
                xs[i] = b.getFloat();
                ys[i] = b.getFloat();
                ps[i] = (b.getShort() & 0xFFFF) / 65535f;
            }
            long now = SystemClock.uptimeMillis();
            if (action == MotionEvent.ACTION_DOWN) downTime = now;

            MotionEvent.PointerProperties[] pp = new MotionEvent.PointerProperties[n];
            MotionEvent.PointerCoords[] pc = new MotionEvent.PointerCoords[n];
            for (int i = 0; i < n; i++) {
                MotionEvent.PointerProperties p = new MotionEvent.PointerProperties();
                p.id = ids[i];
                p.toolType = MotionEvent.TOOL_TYPE_FINGER;
                pp[i] = p;
                MotionEvent.PointerCoords c = new MotionEvent.PointerCoords();
                c.x = xs[i];
                c.y = ys[i];
                c.pressure = ps[i] <= 0 ? 1f : ps[i];
                c.size = 1f;
                pc[i] = c;
            }
            int act = action;
            if (action == MotionEvent.ACTION_POINTER_UP || action == MotionEvent.ACTION_POINTER_DOWN) {
                // client sends the index of the pointer that changed
                int idx = ids.length > 0 ? ids[0] : 0;
                act = action | (idx << MotionEvent.ACTION_POINTER_INDEX_SHIFT);
            }
            float off = 0, voff = 0, hoff = 0, voff2 = 0;
            MotionEvent e = MotionEvent.obtain(downTime, now, act, n, pp, pc, 0, 0, 1f, 1f, 0, 0,
                    InputDevice.SOURCE_TOUCHSCREEN, 0);
            if (e != null) {
                send(e);
                e.recycle();
            }
            if (action == MotionEvent.ACTION_UP || action == MotionEvent.ACTION_CANCEL) downTime = 0;
        }

        void key(int code, int meta) {
            long now = SystemClock.uptimeMillis();
            send(new KeyEvent(now, now, KeyEvent.ACTION_DOWN, code, 0, meta));
            send(new KeyEvent(now, now, KeyEvent.ACTION_UP, code, 0, meta));
        }

        void text(String s) {
            for (int i = 0; i < s.length(); i++) {
                char ch = s.charAt(i);
                int code = KeyCharacterMapShim.keyCode(ch);
                if (code > 0) {
                    int meta = Character.isUpperCase(ch) ? KeyEvent.META_SHIFT_ON : 0;
                    key(code, meta);
                }
            }
        }

        void scroll(float x, float y, float h, float v) {
            long now = SystemClock.uptimeMillis();
            MotionEvent.PointerProperties p = new MotionEvent.PointerProperties();
            p.id = 0;
            p.toolType = MotionEvent.TOOL_TYPE_FINGER;
            MotionEvent.PointerCoords c = new MotionEvent.PointerCoords();
            c.x = x;
            c.y = y;
            c.setAxisValue(MotionEvent.AXIS_HSCROLL, h);
            c.setAxisValue(MotionEvent.AXIS_VSCROLL, v);
            MotionEvent e = MotionEvent.obtain(now, now, MotionEvent.ACTION_SCROLL, 1,
                    new MotionEvent.PointerProperties[]{p}, new MotionEvent.PointerCoords[]{c},
                    0, 0, 1f, 1f, 0, 0, InputDevice.SOURCE_TOUCHSCREEN, 0);
            if (e != null) {
                send(e);
                e.recycle();
            }
        }
    }

    static class KeyCharacterMapShim {
        static int keyCode(char ch) {
            switch (ch) {
                case ' ': return KeyEvent.KEYCODE_SPACE;
                case '\n': return KeyEvent.KEYCODE_ENTER;
                case '.': return KeyEvent.KEYCODE_PERIOD;
                case ',': return KeyEvent.KEYCODE_COMMA;
                case '-': return KeyEvent.KEYCODE_MINUS;
                default: break;
            }
            if (ch >= '0' && ch <= '9') return KeyEvent.KEYCODE_0 + (ch - '0');
            char up = Character.toUpperCase(ch);
            if (up >= 'A' && up <= 'Z') return KeyEvent.KEYCODE_A + (up - 'A');
            return 0;
        }
    }
}

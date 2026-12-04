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
import android.media.Image;
import android.graphics.Bitmap;
import android.graphics.ImageFormat;
import android.media.ImageReader;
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
    static final int C_POINTER = 1, C_KEY = 2, C_TEXT = 3, C_SCROLL = 4, C_BITRATE = 5, C_QUALITY = 6, C_FPS = 7, C_PING = 9;

    // the display the session actually has: compositing cost scales with it, so
    // a smaller screen is the cheapest way to buy frame rate
    static int W = 1280, H = 720, DPI = 240;
    static int fps = 30;

    static volatile OutputStream out;
    static final ReentrantLock wlock = new ReentrantLock();
    static volatile boolean alive = true;

    static int bitrate = 4_000_000;
    static boolean wantAudio = true;

    static Encoder enc;
    static Audio audio;
    static Injector inj;
    static VirtualDisplay vd;
    static int vdId = 0;
    static boolean jpeg = true;
    static int quality = 60;
    static String component = "com.android.launcher3/.uioverrides.QuickstepLauncher";

    public static void main(String[] args) {
        android.os.Looper.prepareMainLooper();
        if (args.length > 1 && "dectest".equals(args[0])) {
            decodeTest(args[1]);
            return;
        }
        String sock = args.length > 0 ? args[0] : "bsagent";
        if (args.length > 1) bitrate = Integer.parseInt(args[1]);
        if (args.length > 2) wantAudio = !"0".equals(args[2]);
        if (args.length > 3 && !args[3].isEmpty()) component = args[3];
        if (args.length > 4) jpeg = !"0".equals(args[4]);
        if (args.length > 5) quality = Integer.parseInt(args[5]);
        if (args.length > 6) fps = Math.max(10, Math.min(60, Integer.parseInt(args[6])));
        try {
            // the display the session actually has, including a wm size override:
            // compositing cost scales with it, so a smaller screen buys frame rate
            try {
                java.io.InputStream in = Runtime.getRuntime().exec(new String[]{"/system/bin/wm", "size"}).getInputStream();
                java.util.Scanner sc = new java.util.Scanner(in).useDelimiter("\\A");
                String txt = sc.hasNext() ? sc.next() : "";
                java.util.regex.Matcher m = java.util.regex.Pattern
                        .compile("(?:Override|Physical) size: (\\d+)x(\\d+)").matcher(txt);
                int overW = 0, overH = 0, physW = 0, physH = 0;
                while (m.find()) {
                    if (m.group().startsWith("Override")) {
                        overW = Integer.parseInt(m.group(1));
                        overH = Integer.parseInt(m.group(2));
                    } else {
                        physW = Integer.parseInt(m.group(1));
                        physH = Integer.parseInt(m.group(2));
                    }
                }
                if (overW > 0) { W = overW; H = overH; }
                else if (physW > 0) { W = physW; H = physH; }
                log("size " + W + "x" + H);
            } catch (Throwable t) {
                log("size " + t);
            }
            LocalServerSocket srv = new LocalServerSocket(sock);
            log("agent up " + Build.VERSION.RELEASE + " " + W + "x" + H);
            while (true) {
                LocalSocket s = srv.accept();
                try {
                    serve(s);
                } catch (Throwable t) {
                    log("session end: " + t + "\n" + trace(t));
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

        // hello must be the first thing on the wire: nothing else may write before it
        wlock.lock();
        try {
            ByteBuffer h = ByteBuffer.allocate(11).order(ByteOrder.LITTLE_ENDIAN);
            h.put("BSR1".getBytes()).putShort((short) W).putShort((short) H).put((byte) 0)
                    .put((byte) (wantAudio ? 1 : 0)).put((byte) (jpeg ? 1 : 0));
            o.write(h.array());
            o.flush();
        } finally {
            wlock.unlock();
        }

        enc = new Encoder();
        enc.start();
        inj = new Injector();
        if (wantAudio) {
            audio = new Audio();
            if (!audio.start()) {
                sendFrame(T_AUDOFF, 0, new byte[0]);
                audio = null;
            }
        }
        log("ready");

        readLoop(in);
    }

    static void readLoop(DataInputStream in) throws IOException {
        while (alive) {
            int type = in.readUnsignedByte();
            in.readUnsignedByte();
            // little endian on the wire, DataInputStream is big endian
            int len = Integer.reverseBytes(in.readInt());
            if (len < 0 || len > (8 << 20)) throw new IOException("bad len " + len);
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
                case C_QUALITY: {
                    // [preset 0..5][jpeg quality 30..95] - the stream is scaled on
                    // the device so small frames also cost less to decode
                    int preset = b.getInt();
                    int q = b.getInt();
                    if (enc != null) enc.setQuality(preset, q);
                    break;
                }
                case C_FPS: {
                    int v = Math.max(10, Math.min(60, b.getInt()));
                    if (v != fps) {
                        fps = v;
                        if (enc != null && !jpeg) enc.restart(enc.outH);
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

    static void video(int flags, byte[] data) {
        sendFrame(T_VIDEO, flags, data);
    }

    static void audio(byte[] data, boolean config) {
        sendFrame(T_AUDIO, config ? 2 : 0, data);
    }

    /** decodes a local annex-b file into byte buffers and reports how many frames came out */
    static void decodeTest(String path) {
        try {
            byte[] all = java.nio.file.Files.readAllBytes(java.nio.file.Paths.get(path));
            MediaCodec c = MediaCodec.createByCodecName("OMX.google.h264.decoder");
            MediaFormat f = MediaFormat.createVideoFormat("video/avc", 1280, 720);
            f.setInteger(MediaFormat.KEY_COLOR_FORMAT,
                    MediaCodecInfo.CodecCapabilities.COLOR_FormatYUV420Flexible);
            c.configure(f, null, null, 0);
            c.start();
            log("dectest start " + all.length);
            int nals = 0, out = 0, queued = 0;
            MediaCodec.BufferInfo bi = new MediaCodec.BufferInfo();
            java.io.ByteArrayOutputStream au = new java.io.ByteArrayOutputStream();
            int i = 0;
            while (i < all.length - 4 && queued < 400) {
                if (all[i] == 0 && all[i + 1] == 0 && all[i + 2] == 1) {
                    int start = i + 3, j = start;
                    while (j < all.length - 4 && !(all[j] == 0 && all[j + 1] == 0 && all[j + 2] == 1)) j++;
                    int t = all[start] & 0x1F;
                    if (t == 7 || t == 8) {
                        i = j;
                        continue;
                    }
                    au.write(0); au.write(0); au.write(0); au.write(1);
                    au.write(all, start, j - start);
                    nals++;
                    // one slice per picture in this stream, so queue right away
                    byte[] d = au.toByteArray();
                    au.reset();
                    int idx = c.dequeueInputBuffer(20000);
                    if (idx >= 0) {
                        java.nio.ByteBuffer ib = c.getInputBuffer(idx);
                        ib.clear();
                        ib.put(d);
                        c.queueInputBuffer(idx, 0, d.length, queued * 33333L,
                                t == 5 ? MediaCodec.BUFFER_FLAG_KEY_FRAME : 0);
                        queued++;
                    }
                    i = j;
                } else {
                    i++;
                }
            }
            long until = System.currentTimeMillis() + 5000;
            while (System.currentTimeMillis() < until) {
                int o = c.dequeueOutputBuffer(bi, 100);
                if (o == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
                    log("dectest format " + c.getOutputFormat());
                    continue;
                }
                if (o >= 0) {
                    out++;
                    c.releaseOutputBuffer(o, false);
                }
            }
            log("dectest nal " + nals + " queued " + queued + " out " + out);
            c.stop();
            c.release();
        } catch (Throwable t) {
            log("dectest fail " + t);
        }
    }

    static String trace(Throwable t) {
        java.io.StringWriter w = new java.io.StringWriter();
        t.printStackTrace(new java.io.PrintWriter(w));
        return w.toString();
    }

    static void log(String s) {
        android.util.Log.println(android.util.Log.INFO, "BSagentRaw", s);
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
        volatile MediaCodec codec;
        int encW = W, encH = H;
        Thread th;
        volatile boolean run = true;
        volatile boolean wantCsd;
        volatile byte[] csd;

        ImageReader reader;
        volatile android.view.Surface inSurface;

        static final int[] PRESET_H = {144, 240, 360, 480, 720, 1080};
        volatile int outH;
        volatile int jq = 60;

        // h264 has no per-frame scaling here, so a preset maps to a bitrate step
        static final int[] PRESET_BPS = {150_000, 400_000, 800_000, 1_500_000, 3_000_000, 6_000_000};

        void setQuality(int preset, int q) {
            int h = (preset >= 0 && preset < PRESET_H.length) ? PRESET_H[preset] : 0;
            jq = Math.max(30, Math.min(95, q));
            if (!jpeg) {
                int p = (preset >= 0 && preset < PRESET_BPS.length) ? PRESET_BPS[preset] : 3_000_000;
                setBitrate((int) (p * (fps / 30.0) * (jq / 62.0)));
                if (h != outH) {
                    outH = h;
                    restart(h);
                }
            } else {
                outH = h;
            }
            log("quality " + outH + "p jq " + jq);
        }

        /** annex-b SPS+PPS from the output format, so an IDR always has them */
        void grabCsd(MediaFormat f) {
            if (csd != null) return;
            try {
                ByteBuffer a = f.getByteBuffer("csd-0");
                ByteBuffer b = f.getByteBuffer("csd-1");
                if (a == null) return;
                java.io.ByteArrayOutputStream o = new java.io.ByteArrayOutputStream();
                for (ByteBuffer x : new ByteBuffer[]{a, b}) {
                    if (x == null) continue;
                    byte[] d = new byte[x.remaining()];
                    x.duplicate().get(d);
                    o.write(new byte[]{0, 0, 0, 1});
                    o.write(d);
                }
                csd = o.toByteArray();
                log("csd " + csd.length);
            } catch (Throwable t) {
                log("csd " + t);
            }
        }

        /** build the format and configure; drop the inline-parameter key if rejected */
        MediaCodec configure(MediaCodec c, int w, int h, boolean inline) throws Exception {
            MediaFormat f = MediaFormat.createVideoFormat("video/avc", w, h);
            f.setInteger(MediaFormat.KEY_COLOR_FORMAT, MediaCodecInfo.CodecCapabilities.COLOR_FormatSurface);
            f.setInteger(MediaFormat.KEY_BIT_RATE, bitrate);
            f.setInteger(MediaFormat.KEY_FRAME_RATE, fps);
            f.setInteger(MediaFormat.KEY_I_FRAME_INTERVAL, 2);
            try {
                f.setInteger(MediaFormat.KEY_PROFILE, MediaCodecInfo.CodecProfileLevel.AVCProfileBaseline);
                f.setInteger(MediaFormat.KEY_LEVEL, MediaCodecInfo.CodecProfileLevel.AVCLevel41);
            } catch (Throwable ignored) { }
            if (inline) wantInlineParams(f);
            try {
                c.configure(f, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE);
                if (inline) log("cfg inline ok");
            } catch (android.media.MediaCodec.CodecException e) {
                if (!inline) throw e;
                log("cfg inline rejected, retrying plain");
                c.reset();
                return configure(c, w, h, false);
            }
            return c;
        }

        /** the encoder must inline the parameter sets in every IDR */
        void wantInlineParams(MediaFormat f) {
            try {
                f.setInteger(MediaFormat.KEY_PREPEND_HEADER_TO_SYNC_FRAMES, 1);
            } catch (Throwable t) {
                try { f.setInteger("prepend-sps-pps-to-idr-frames", 1); } catch (Throwable ignored) { }
            }
        }

        /** a first frame that is not an IDR leaves the client black: ask again */
        void kickStart() {
            new Thread(() -> {
                for (int i = 0; i < 6; i++) {
                    try { Thread.sleep(400); } catch (InterruptedException e) { return; }
                    if (csd != null) return;
                    syncFrame();
                }
            }, "kick").start();
        }

        void syncFrame() {
            try {
                android.os.Bundle b = new android.os.Bundle();
                b.putInt(MediaCodec.PARAMETER_KEY_REQUEST_SYNC_FRAME, 0);
                codec.setParameters(b);
            } catch (Throwable t) { log("sync " + t); }
        }

        void csdOut() {
            byte[] c = csd;
            if (c == null) return;
            ByteBuffer b = ByteBuffer.allocate(4 + c.length).order(ByteOrder.LITTLE_ENDIAN);
            b.putShort((short) encW).putShort((short) encH).put(c);
            video(2, b.array());
        }

        /** re-encode at another height; the display keeps its layout and scales */
        synchronized void restart(int h) {
            if (vd == null || codec == null) return;
            int nh = h > 0 ? h : H;
            int nw = Math.max(2, (Math.round(W * (nh / (float) H)) + 1) & ~1);
            if (nw == encW && nh == encH) return;
            log("resize " + nw + "x" + nh);
            try {
                vd.setSurface(null);
                MediaCodec old = codec;
                codec = null;
                try { old.stop(); } catch (Throwable ignored) { }
                old.release();
                MediaCodec c = MediaCodec.createEncoderByType("video/avc");
                configure(c, nw, nh, true);
                android.view.Surface in = c.createInputSurface();
                c.start();
                encW = nw;
                encH = nh;
                csd = null;
                inSurface = in;
                codec = c;
                vd.setSurface(in);
                lastFrameAt = 0;
                syncFrame();
                kickStart();
            } catch (Throwable t) {
                log("resize " + t);
            }
        }

        void start() throws Exception {
            if (jpeg) {
                // the main looper never runs, so the reader needs a thread of its own
                android.os.HandlerThread ht = new android.os.HandlerThread("jpeg");
                ht.start();
                reader = ImageReader.newInstance(W, H, android.graphics.PixelFormat.RGBA_8888, 3);
                reader.setOnImageAvailableListener(this::onImage, new android.os.Handler(ht.getLooper()));
                vd = createDisplay(reader.getSurface());
                vdId = vd.getDisplay().getDisplayId();
                log("display " + vdId);
                startGame(vdId);
                log("jpeg " + quality);
                idleWatch();
                return;
            }
            codec = MediaCodec.createEncoderByType("video/avc");
            log("enc " + codec.getName() + " cfg");
            configure(codec, W, H, true);
            // the input surface only exists at configured state, and the codec must be
            // running before the display renders into it
            android.view.Surface input = codec.createInputSurface();
            inSurface = input;
            log("enc start");
            codec.start();
            log("enc started");
            vd = createDisplay(input);
            try {
                vdId = vd.getDisplay().getDisplayId();
                setDensity(vd, DPI);
                log("display " + vdId);
                startGame(vdId);
            } catch (Throwable t) {
                log("display post " + t);
            }
            th = new Thread(this, "venc");
            th.start();
            syncFrame();
            kickStart();
            idleWatch();
        }

        static android.content.Context context() throws Exception {
            Class<?> at = Class.forName("android.app.ActivityThread");
            Object cur = null;
            try {
                cur = at.getMethod("currentActivityThread").invoke(null);
            } catch (Throwable ignored) {
            }
            if (cur == null) cur = at.getMethod("systemMain").invoke(null);
            final android.content.Context sys =
                    (android.content.Context) at.getMethod("getSystemContext").invoke(cur);
            // the display owner string must match our uid, the system context says "android"
            int uid = android.os.Process.myUid();
            String pkg = "com.android.shell";
            try {
                String[] ps = sys.getPackageManager().getPackagesForUid(uid);
                if (ps != null && ps.length > 0) pkg = ps[0];
            } catch (Throwable ignored) {
            }
            final String owner = pkg;
            return new android.content.ContextWrapper(sys) {
                @Override
                public String getPackageName() {
                    return owner;
                }

                @Override
                public String getOpPackageName() {
                    return owner;
                }

                @Override
                public String getAttributionTag() {
                    return null;
                }
            };
        }

        static VirtualDisplay createDisplay(android.view.Surface surface) throws Exception {
            // a brand new display that the game is launched on (not a mirror of display 0)
            int flags = 1                        // PUBLIC
                    | 1 << 3                     // OWN_CONTENT_ONLY
                    | 1 << 6                     // SUPPORTS_TOUCH
                    | 1 << 7                     // ROTATES_WITH_CONTENT
                    | 1 << 10                    // TRUSTED
                    | 1 << 11                    // OWN_DISPLAY_GROUP
                    | 1 << 12                    // ALWAYS_UNLOCKED
                    | 1 << 13                    // TOUCH_FEEDBACK_DISABLED
                    | 1 << 14                    // OWN_FOCUS
                    | 1 << 15;                   // DEVICE_DISPLAY_GROUP
            try {
                android.content.Context ctx = context();
                java.lang.reflect.Constructor<?> ctor = android.hardware.display.DisplayManager.class
                        .getDeclaredConstructor(android.content.Context.class);
                ctor.setAccessible(true);
                android.hardware.display.DisplayManager dm =
                        (android.hardware.display.DisplayManager) ctor.newInstance(ctx);
                Method m = android.hardware.display.DisplayManager.class.getMethod("createVirtualDisplay",
                        String.class, int.class, int.class, int.class, android.view.Surface.class, int.class);
                log("display new");
                return (VirtualDisplay) m.invoke(dm, "bsagent", W, H, DPI, surface, flags);
            } catch (Throwable t) {
                log("display new failed " + t.getCause() + ", mirror instead");
                Method m = android.hardware.display.DisplayManager.class.getMethod("createVirtualDisplay",
                        String.class, int.class, int.class, int.class, android.view.Surface.class);
                return (VirtualDisplay) m.invoke(null, "bsagent", W, H, 0, surface);
            }
        }

        static void setDensity(VirtualDisplay d, int dpi) {
            try {
                Class<?> g = Class.forName("android.hardware.display.DisplayManagerGlobal");
                Object inst = g.getMethod("getInstance").invoke(null);
                Object token = d.getClass().getMethod("getToken").invoke(d);
                for (Method m : g.getDeclaredMethods()) {
                    Class<?>[] ts = m.getParameterTypes();
                    if (!m.getName().equals("resizeVirtualDisplay") || ts.length != 4) continue;
                    if (!ts[0].isAssignableFrom(token.getClass())) continue;
                    m.setAccessible(true);
                    m.invoke(inst, token, W, H, dpi);
                    return;
                }
            } catch (Throwable t) {
                log("density " + t);
            }
        }

        static void startGame(int displayId) {
            try {
                String pkg = component.substring(0, Math.max(0, component.indexOf('/')));
                Process p = Runtime.getRuntime().exec(new String[]{"sh", "-c",
                        "am force-stop " + pkg + "; am start --display " + displayId
                                + " -n " + component + " 2>&1"});
                java.io.BufferedReader r = new java.io.BufferedReader(
                        new java.io.InputStreamReader(p.getInputStream()));
                String line;
                while ((line = r.readLine()) != null) log("am: " + line);
                log("am rc " + p.waitFor());
            } catch (Throwable t) {
                log("am " + t);
            }
        }

        void setBitrate(int v) {
            try {
                android.os.Bundle b = new android.os.Bundle();
                b.putInt(MediaFormat.KEY_BIT_RATE, v);
                codec.setParameters(b);
            } catch (Throwable t) { log("bitrate " + t); }
        }

        long lastSent;
        int skipped;
        int imgCount;

        volatile long lastFrameAt;

        void nudge() {
            if (vd == null) return;
            try {
                android.view.Surface s = jpeg ? reader.getSurface() : null;
                if (jpeg) {
                    vd.setSurface(null);
                    try { Thread.sleep(30); } catch (InterruptedException ignored) { }
                    vd.setSurface(s);
                } else {
                    android.view.Surface in = inSurface;
                    if (in == null) return;
                    vd.setSurface(null);
                    try { Thread.sleep(30); } catch (InterruptedException ignored) { }
                    vd.setSurface(in);
                }
            } catch (Throwable t) {
                log("nudge " + t);
            }
        }

        void idleWatch() {
            new Thread(() -> {
                while (run) {
                    // a static screen must still produce a couple of frames a second,
                    // otherwise the client shows a frozen picture and 0 fps
                    try { Thread.sleep(300); } catch (InterruptedException e) { return; }
                    if (System.currentTimeMillis() - lastFrameAt > 320) nudge();
                }
            }, "nudge").start();
        }

        void onImage(ImageReader r) {
            Image img = null;
            try {
                img = r.acquireLatestImage();
                if (img == null) return;
                long now = System.currentTimeMillis();
                if (now - lastSent < 1000 / fps) {
                    skipped++;
                    return;
                }
                lastSent = now;
                lastFrameAt = now;
                byte[] jpg = Jpeg.encode(img, jq, outH);
                if (imgCount++ % 30 == 0) log("jpeg frame " + imgCount + " " + jpg.length);
                if (jpg != null && jpg.length > 0) video(4, jpg);
            } catch (Throwable t) {
                log("jpeg " + t);
            } finally {
                if (img != null) img.close();
            }
        }

        public void run() {
            MediaCodec.BufferInfo bi = new MediaCodec.BufferInfo();
            int n = 0;
            while (run) {
                MediaCodec c = codec;
                try {
                    int idx = c.dequeueOutputBuffer(bi, 10000);
                    if (idx == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
                        wantCsd = true;
                        // some encoders never hand out a CODEC_CONFIG buffer: the
                        // parameter sets are only in the output format
                        grabCsd(c.getOutputFormat());
                        continue;
                    }
                    if (idx < 0) continue;
                    lastFrameAt = System.currentTimeMillis();
                    ByteBuffer buf = c.getOutputBuffer(idx);
                    byte[] data = new byte[bi.size];
                    buf.position(bi.offset);
                    buf.get(data);
                    boolean cfg = (bi.flags & MediaCodec.BUFFER_FLAG_CODEC_CONFIG) != 0;
                    boolean key = (bi.flags & MediaCodec.BUFFER_FLAG_KEY_FRAME) != 0 || cfg;
                    if (cfg) csd = data;
                    if (data.length > 0) {
                        // a client may attach after the config buffer went out, and a
                        // decoder that never sees SPS/PPS waits forever: repeat it
                        if (key && !cfg && csd != null) csdOut();
                        if (cfg) csdOut();
                        else video(key ? 1 : 0, data);
                        if (++n % 60 == 0) log("frames " + n);
                    }
                    c.releaseOutputBuffer(idx, false);
                } catch (Throwable t) {
                    if (!run) break;
                    // a codec swap mid-flight is expected, keep the loop alive
                    if (!(t instanceof IllegalStateException)) log("venc " + t);
                    try { Thread.sleep(10); } catch (InterruptedException e) { break; }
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

    /* ---------------- jpeg ---------------- */

    static class Jpeg {
        static byte[] encode(Image img, int q, int outH) throws Exception {
            int w = img.getWidth(), h = img.getHeight();
            if (img.getFormat() == android.graphics.PixelFormat.RGBA_8888) {
                Bitmap b = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
                java.nio.ByteBuffer buf = img.getPlanes()[0].getBuffer();
                int row = img.getPlanes()[0].getRowStride();
                if (row == w * 4) {
                    b.copyPixelsFromBuffer(buf);
                } else {
                    byte[] px = new byte[w * 4];
                    for (int r = 0; r < h; r++) {
                        buf.position(r * row);
                        buf.get(px, 0, w * 4);
                        b.copyPixelsFromBuffer(java.nio.ByteBuffer.wrap(px));
                    }
                }
                if (outH > 0 && outH < h) {
                    int nw = Math.max(2, Math.round(w * (outH / (float) h)) & ~1);
                    Bitmap s = Bitmap.createScaledBitmap(b, nw, outH, true);
                    if (s != b) {
                        b.recycle();
                        b = s;
                    }
                }
                java.io.ByteArrayOutputStream bos = new java.io.ByteArrayOutputStream(1 << 16);
                b.compress(Bitmap.CompressFormat.JPEG, q, bos);
                b.recycle();
                return bos.toByteArray();
            }
            byte[] nv = toNv21(img);
            java.io.ByteArrayOutputStream bos = new java.io.ByteArrayOutputStream(1 << 16);
            new android.graphics.YuvImage(nv, android.graphics.ImageFormat.NV21, w, h, null)
                    .compressToJpeg(new android.graphics.Rect(0, 0, w, h), q, bos);
            return bos.toByteArray();
        }

        static byte[] toNv21(Image img) {
            int w = img.getWidth(), h = img.getHeight();
            byte[] out = new byte[w * h * 3 / 2];
            Image.Plane[] ps = img.getPlanes();
            copy(ps[0].getBuffer(), ps[0].getRowStride(), ps[0].getPixelStride(), out, 0, w, h, 1);
            copy(ps[2].getBuffer(), ps[2].getRowStride(), ps[2].getPixelStride(), out,
                    w * h, w / 2, h / 2, 2);
            copy(ps[1].getBuffer(), ps[1].getRowStride(), ps[1].getPixelStride(), out,
                    w * h + 1, w / 2, h / 2, 2);
            return out;
        }

        static void copy(java.nio.ByteBuffer src, int rowStride, int pixelStride, byte[] dst,
                int offset, int w, int h, int step) {
            int pos = src.position();
            int rowBytes = w * step;
            for (int r = 0; r < h; r++) {
                int base = offset + r * rowBytes;
                int line = pos + r * rowStride;
                for (int c = 0; c < w; c++) dst[base + c * step] = src.get(line + c * pixelStride);
            }
        }
    }

    /* ---------------- input ---------------- */

    static class Injector {
        static int nInj;
        static Method inject;
        static Method setDisplay;
        static Object im;
        long downTime = 0;
        final List<int[]> cur = new ArrayList<>();

        Injector() {
            for (String cn : new String[]{"android.hardware.input.InputManagerGlobal",
                    "android.hardware.input.InputManager"}) {
                try {
                    Class<?> c = Class.forName(cn);
                    im = c.getMethod("getInstance").invoke(null);
                    inject = c.getMethod("injectInputEvent", android.view.InputEvent.class, int.class);
                    log("inject via " + cn);
                    return;
                } catch (Throwable t) {
                    log("inject init " + cn + " " + t.getCause());
                }
            }
        }

        void send(android.view.InputEvent e) {
            try {
                if (setDisplay == null) setDisplay = android.view.InputEvent.class.getMethod("setDisplayId", int.class);
                setDisplay.invoke(e, vdId);
                if (nInj++ % 20 == 0) log("inj vd " + vdId);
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

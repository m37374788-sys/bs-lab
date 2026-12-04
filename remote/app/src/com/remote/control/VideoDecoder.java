package com.remote.control;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.ImageFormat;
import android.graphics.Rect;
import android.graphics.YuvImage;
import android.media.Image;
import android.media.MediaCodec;
import android.media.MediaFormat;
import android.view.Surface;
import android.util.Log;

import java.io.ByteArrayOutputStream;
import java.nio.ByteBuffer;
import java.util.ArrayList;
import java.util.List;

/** H.264 decoder fed by annex-b access units straight off the socket. */
public class VideoDecoder {

    public interface Stats {
        void onFrame(int w, int h, long ptsUs);
    }

    public interface Sink {
        void frame(Bitmap b);
    }

    Sink sink;
    Surface surface;
    boolean surfaceMode;
    int sw = 1280, sh = 720;
    MediaCodec codec;
    byte[] sps, pps;
    boolean configured;
    boolean releaseOnCsd = true;
    volatile boolean running = true;
    Stats stats;
    long lastPts;
    int out;
    final ByteArrayOutputStream au = new ByteArrayOutputStream(1 << 16);
    boolean keyAu;

    public void setStats(Stats s) {
        stats = s;
    }

    public void setSink(Sink s) {
        sink = s;
    }

    /** render straight into this surface instead of producing bitmaps */
    public void setSurface(Surface s) {
        surface = s;
        surfaceMode = s != null;
    }

    public void setSize(int w, int h) {
        sw = Math.max(2, w);
        sh = Math.max(2, h);
    }

    /** flags: 1 = keyframe, 2 = csd (SPS/PPS in annex-b) */
    public synchronized void feed(byte[] data, int flags) {
        if (!running) return;
        if ((flags & 2) != 0) {
            collectCsd(data);
            return;
        }
        if (!configured) {
            // some encoders inline SPS/PPS in the IDR instead of a config buffer
            if (sps == null || pps == null) collectCsd(data);
            if (sps == null || pps == null) {
                Log.i("BSagent", "dec waiting csd len " + data.length + " flags " + flags);
                return;
            }
            if (!configure()) return;
        }
        // the encoder emits slices as separate buffers, but the decoder wants
        // complete access units: regroup them and queue one buffer per picture
        for (byte[] nal : split(data)) {
            if (nal.length == 0) continue;
            int t = nal[0] & 0x1F;
            boolean vcl = t == 1 || t == 5;
            if (vcl && firstMb(nal) == 0 && au.size() > 0) flushAu();
            if (t == 5) keyAu = true;
            au.write(0);
            au.write(0);
            au.write(0);
            au.write(1);
            au.write(nal, 0, nal.length);
        }
    }

    /** first_mb_in_slice is the first ue(v) of the slice header */
    static int firstMb(byte[] nal) {
        int limit = nal.length * 8;
        int bit = 8;
        int zeros = 0;
        while (bit < limit) {
            if (((nal[bit >> 3] >> (7 - (bit & 7))) & 1) == 1) {
                bit++;
                int val = 0;
                for (int i = 0; i < zeros && bit < limit; i++) {
                    val = (val << 1) | ((nal[bit >> 3] >> (7 - (bit++ & 7))) & 1);
                }
                return (1 << zeros) - 1 + val;
            }
            zeros++;
            bit++;
            if (zeros > 31) return 0;
        }
        return 0;
    }

    void flushAu() {
        byte[] d = au.toByteArray();
        au.reset();
        boolean key = keyAu;
        keyAu = false;
        if (d.length == 0) return;
        try {
            int idx = codec.dequeueInputBuffer(20000);
            if (idx < 0) {
                Log.i("BSagent", "dec no inbuf");
                return;
            }
            ByteBuffer in = codec.getInputBuffer(idx);
            in.clear();
            in.put(d);
            codec.queueInputBuffer(idx, 0, d.length, lastPts, key
                    ? MediaCodec.BUFFER_FLAG_KEY_FRAME : 0);
        } catch (Throwable t) {
            Log.w("BSagent", "dec feed", t);
        }
        drain();
    }

    void drain() {
        MediaCodec.BufferInfo bi = new MediaCodec.BufferInfo();
        while (true) {
            try {
                int o = codec.dequeueOutputBuffer(bi, 0);
                if (o < 0) {
                    if (o != MediaCodec.INFO_TRY_AGAIN_LATER && o != MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
                        Log.i("BSagent", "dec out " + o);
                    }
                    return;
                }
                boolean render = bi.size > 0;
                out++;
                lastPts = bi.presentationTimeUs + 16666;
                if (render && surfaceMode) {
                    codec.releaseOutputBuffer(o, true);
                    if (stats != null) stats.onFrame(sw, sh, bi.presentationTimeUs);
                    continue;
                }
                if (render && sink != null) {
                    Bitmap b = toBitmap(codec.getOutputImage(o), bi.presentationTimeUs);
                    if (b != null) sink.frame(b);
                }
                codec.releaseOutputBuffer(o, false);
                if (render && stats != null && out == 1) {
                    stats.onFrame(sw, sh, bi.presentationTimeUs);
                }
                if (out % 30 == 0) Log.i("BSagent", "decoded " + out);
            } catch (Throwable t) {
                Log.w("BSagent", "dec drain", t);
                return;
            }
        }
    }

    /** nv21 -> jpeg -> bitmap; the jpeg step is native and fast enough at 720p */
    static Bitmap toBitmap(Image img, long pts) {
        if (img == null) return null;
        try {
            int w = img.getWidth(), h = img.getHeight();
            byte[] nv = toNv21(img);
            YuvImage yuv = new YuvImage(nv, ImageFormat.NV21, w, h, null);
            ByteArrayOutputStream bos = new ByteArrayOutputStream(1 << 16);
            yuv.compressToJpeg(new Rect(0, 0, w, h), 78, bos);
            byte[] jpg = bos.toByteArray();
            return BitmapFactory.decodeByteArray(jpg, 0, jpg.length);
        } catch (Throwable t) {
            Log.w("BSagent", "convert", t);
            return null;
        } finally {
            img.close();
        }
    }

    static byte[] toNv21(Image img) {
        int w = img.getWidth(), h = img.getHeight();
        byte[] out = new byte[w * h * 3 / 2];
        Image.Plane[] ps = img.getPlanes();
        copyPlane(ps[0].getBuffer(), ps[0].getRowStride(), ps[0].getPixelStride(), out, 0, w, h, 1);
        // nv21 wants v then u, interleaved
        copyPlane(ps[2].getBuffer(), ps[2].getRowStride(), ps[2].getPixelStride(), out,
                w * h, w / 2, h / 2, 2);
        copyPlane(ps[1].getBuffer(), ps[1].getRowStride(), ps[1].getPixelStride(), out,
                w * h + 1, w / 2, h / 2, 2);
        return out;
    }

    /** dst gets one byte per pixel (or one sample every <step> bytes when step is 2) */
    static void copyPlane(ByteBuffer src, int rowStride, int pixelStride, byte[] dst, int offset,
            int w, int h, int step) {
        int pos = src.position();
        int rowBytes = w * step;
        for (int r = 0; r < h; r++) {
            int base = offset + r * rowBytes;
            int line = pos + r * rowStride;
            for (int c = 0; c < w; c++) {
                dst[base + c * step] = src.get(line + c * pixelStride);
            }
        }
    }

    void collectCsd(byte[] data) {
        byte[] oldSps = sps;
        for (byte[] nal : split(data)) {
            if (nal.length == 0) continue;
            int t = nal[0] & 0x1F;
            if (t == 7) sps = nal;
            else if (t == 8) pps = nal;
        }
        if (sps != null && pps != null) {
            // the agent repeats the parameter sets before every IDR; only rebuild
            // the decoder when they actually changed (resolution switch)
            boolean same = configured && oldSps != null && java.util.Arrays.equals(oldSps, sps);
            if (configured && releaseOnCsd && !same) {
                release();
                configured = false;
            }
            if (!configured) configure();
        }
    }

    boolean configure() {
        MediaFormat f = MediaFormat.createVideoFormat("video/avc", sw, sh);
        f.setByteBuffer("csd-0", ByteBuffer.wrap(sps));
        f.setByteBuffer("csd-1", ByteBuffer.wrap(pps));
        if (surfaceMode) {
            try {
                codec = MediaCodec.createDecoderByType("video/avc");
                codec.configure(f, surface, null, 0);
                codec.start();
                configured = true;
                Log.i("BSagent", "dec surface " + f.getString(MediaFormat.KEY_MIME));
                return true;
            } catch (Throwable t) {
                Log.w("BSagent", "dec surface failed, bitmap path", t);
                release();
                surfaceMode = false;
            }
        }
        try {
            f.setInteger(MediaFormat.KEY_COLOR_FORMAT,
                    android.media.MediaCodecInfo.CodecCapabilities.COLOR_FormatYUV420Flexible);
            codec = MediaCodec.createByCodecName("OMX.google.h264.decoder");
            Log.i("BSagent", "dec codec " + codec.getName());
            // byte buffers: the omx software decoder cannot render into a surface
            // on this image (setPortMode DynamicANWBuffer fails), so we convert here
            codec.configure(f, null, null, 0);
            codec.start();
            configured = true;
            Log.i("BSagent", "dec configured sps " + sps.length + " pps " + pps.length);
            return true;
        } catch (Throwable t) {
            Log.e("BSagent", "dec configure", t);
            return false;
        }
    }

    void release() {
        try {
            if (codec != null) {
                codec.stop();
                codec.release();
            }
        } catch (Throwable ignored) {
        }
        codec = null;
    }

    static List<byte[]> split(byte[] d) {
        List<byte[]> out = new ArrayList<>();
        int i = 0, start = -1;
        while (i + 3 < d.length) {
            if (d[i] == 0 && d[i + 1] == 0 && (d[i + 2] == 1 || (d[i + 2] == 0 && i + 3 < d.length && d[i + 3] == 1))) {
                int sc = d[i + 2] == 1 ? 3 : 4;
                if (start >= 0) {
                    byte[] n = new byte[i - start];
                    System.arraycopy(d, start, n, 0, n.length);
                    out.add(n);
                }
                i += sc;
                start = i;
            } else {
                i++;
            }
        }
        if (start >= 0 && start < d.length) {
            byte[] n = new byte[d.length - start];
            System.arraycopy(d, start, n, 0, n.length);
            out.add(n);
        }
        return out;
    }

    public void stop() {
        running = false;
        release();
    }
}

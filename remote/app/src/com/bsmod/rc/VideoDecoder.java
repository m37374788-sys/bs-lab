package com.bsmod.rc;

import android.media.MediaCodec;
import android.media.MediaFormat;
import android.view.Surface;

import java.io.ByteArrayOutputStream;
import java.nio.ByteBuffer;
import java.util.ArrayList;
import java.util.List;

/** H.264 decoder fed by annex-b access units straight off the socket. */
public class VideoDecoder {

    public interface Stats {
        void onFrame(int w, int h, long ptsUs);
    }

    final Surface surface;
    MediaCodec codec;
    byte[] sps, pps;
    boolean configured;
    volatile boolean running = true;
    Stats stats;
    long lastPts;

    public VideoDecoder(Surface surface) {
        this.surface = surface;
    }

    public void setStats(Stats s) {
        stats = s;
    }

    /** flags: 1 = keyframe, 2 = csd (SPS/PPS in annex-b) */
    public synchronized void feed(byte[] data, int flags) {
        if (!running) return;
        if ((flags & 2) != 0) {
            collectCsd(data);
            return;
        }
        if (!configured) {
            if (sps == null || pps == null) return; // wait for csd
            if (!configure()) return;
        }
        try {
            int idx = codec.dequeueInputBuffer(20000);
            if (idx < 0) return;
            ByteBuffer in = codec.getInputBuffer(idx);
            in.clear();
            in.put(data);
            codec.queueInputBuffer(idx, 0, data.length, lastPts, (flags & 1) != 0
                    ? MediaCodec.BUFFER_FLAG_KEY_FRAME : 0);
        } catch (Throwable ignored) {
        }
        drain();
    }

    void drain() {
        MediaCodec.BufferInfo bi = new MediaCodec.BufferInfo();
        while (true) {
            try {
                int o = codec.dequeueOutputBuffer(bi, 0);
                if (o < 0) return;
                boolean render = bi.size > 0;
                lastPts = bi.presentationTimeUs + 16666;
                codec.releaseOutputBuffer(o, render);
                if (render && stats != null) {
                    MediaFormat f = codec.getOutputFormat();
                    stats.onFrame(f.getInteger("width", 0), f.getInteger("height", 0), bi.presentationTimeUs);
                }
            } catch (Throwable t) {
                return;
            }
        }
    }

    void collectCsd(byte[] data) {
        for (byte[] nal : split(data)) {
            if (nal.length == 0) continue;
            int t = nal[0] & 0x1F;
            if (t == 7) sps = nal;
            else if (t == 8) pps = nal;
        }
        if (sps != null && pps != null) {
            if (!configured) configure();
        }
    }

    boolean configure() {
        try {
            MediaFormat f = MediaFormat.createVideoFormat("video/avc", 1280, 720);
            f.setByteBuffer("csd-0", ByteBuffer.wrap(sps));
            f.setByteBuffer("csd-1", ByteBuffer.wrap(pps));
            codec = MediaCodec.createDecoderByType("video/avc");
            codec.configure(f, surface, null, 0);
            codec.start();
            configured = true;
            return true;
        } catch (Throwable t) {
            return false;
        }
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
        try {
            if (codec != null) {
                codec.stop();
                codec.release();
            }
        } catch (Throwable ignored) {
        }
        codec = null;
    }
}

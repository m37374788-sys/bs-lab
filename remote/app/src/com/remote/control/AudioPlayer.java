package com.remote.control;

import android.media.AudioAttributes;
import android.media.AudioFormat;
import android.media.AudioManager;
import android.media.AudioTrack;
import android.media.MediaCodec;
import android.media.MediaFormat;

import java.nio.ByteBuffer;

/** AAC decoder + AudioTrack sink. */
public class AudioPlayer {

    static final int RATE = 48000;

    MediaCodec codec;
    AudioTrack track;
    volatile boolean running = true;
    boolean configured;

    public synchronized void feed(byte[] data, int flags) {
        if (!running) return;
        if ((flags & 2) != 0) {
            configure(data);
            return;
        }
        if (!configured) return;
        try {
            int idx = codec.dequeueInputBuffer(20000);
            if (idx < 0) return;
            ByteBuffer in = codec.getInputBuffer(idx);
            in.clear();
            in.put(data);
            codec.queueInputBuffer(idx, 0, data.length, 0, 0);
            drain();
        } catch (Throwable ignored) {
        }
    }

    void drain() {
        MediaCodec.BufferInfo bi = new MediaCodec.BufferInfo();
        while (true) {
            try {
                int o = codec.dequeueOutputBuffer(bi, 0);
                if (o < 0) return;
                if (bi.size > 0 && track != null) {
                    ByteBuffer ob = codec.getOutputBuffer(o);
                    byte[] pcm = new byte[bi.size];
                    ob.position(bi.offset);
                    ob.get(pcm);
                    track.write(pcm, 0, pcm.length);
                }
                codec.releaseOutputBuffer(o, false);
            } catch (Throwable t) {
                return;
            }
        }
    }

    synchronized void configure(byte[] csd) {
        if (configured) return;
        try {
            MediaFormat f = MediaFormat.createAudioFormat("audio/mp4a-latm", RATE, 1);
            f.setByteBuffer("csd-0", ByteBuffer.wrap(csd));
            codec = MediaCodec.createDecoderByType("audio/mp4a-latm");
            codec.configure(f, null, null, 0);
            codec.start();

            int min = AudioTrack.getMinBufferSize(RATE, AudioFormat.CHANNEL_OUT_MONO,
                    AudioFormat.ENCODING_PCM_16BIT);
            track = new AudioTrack.Builder()
                    .setAudioAttributes(new AudioAttributes.Builder()
                            .setUsage(AudioAttributes.USAGE_MEDIA)
                            .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build())
                    .setAudioFormat(new AudioFormat.Builder().setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                            .setSampleRate(RATE).setChannelMask(AudioFormat.CHANNEL_OUT_MONO).build())
                    .setBufferSizeInBytes(Math.max(min, 16384) * 2)
                    .setTransferMode(AudioTrack.MODE_STREAM)
                    .build();
            track.play();
            configured = true;
        } catch (Throwable ignored) {
        }
    }

    public void stop() {
        running = false;
        try {
            if (track != null) {
                track.stop();
                track.release();
            }
        } catch (Throwable ignored) {
        }
        try {
            if (codec != null) {
                codec.stop();
                codec.release();
            }
        } catch (Throwable ignored) {
        }
    }
}

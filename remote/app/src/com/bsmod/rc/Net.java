package com.bsmod.rc;

import java.io.DataInputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;

/** Wire protocol client. Mirrors the agent side, see Agent.java. */
public class Net {

    public interface Listener {
        void onHello(int w, int h, int rot, boolean audio) throws IOException;

        void onVideo(byte[] data, int flags) throws IOException;

        void onAudio(byte[] data, int flags) throws IOException;

        void onLog(String s);
    }

    public static final int T_VIDEO = 1, T_AUDIO = 2, T_LOG = 3, T_AUDOFF = 4;
    public static final int C_POINTER = 1, C_KEY = 2, C_TEXT = 3, C_SCROLL = 4, C_BITRATE = 5, C_PING = 9;

    final Socket socket;
    final DataInputStream in;
    final OutputStream out;

    public Net(String host, int port, int timeoutMs) throws IOException {
        socket = new Socket();
        socket.setTcpNoDelay(true);
        socket.setReceiveBufferSize(1 << 20);
        socket.setSendBufferSize(1 << 20);
        socket.connect(new InetSocketAddress(host, port), timeoutMs);
        in = new DataInputStream(socket.getInputStream());
        out = socket.getOutputStream();
    }

    public void handshake() throws IOException {
        out.write("BSR1".getBytes());
        out.flush();
    }

    public int[] readHello() throws IOException {
        byte[] m = new byte[4];
        in.readFully(m);
        if (m[0] != 'B' || m[1] != 'S' || m[2] != 'R' || m[3] != '1') {
            throw new IOException("bad magic");
        }
        int w = in.readUnsignedShort();
        int h = in.readUnsignedShort();
        int rot = in.readUnsignedByte();
        int audio = in.readUnsignedByte();
        return new int[]{w, h, rot, audio};
    }

    public void loop(Listener l) throws IOException {
        while (true) {
            int type = in.readUnsignedByte();
            int flags = in.readUnsignedByte();
            int len = in.readInt();
            if (len < 0 || len > (8 << 20)) throw new IOException("bad len " + len);
            if (type == T_VIDEO) {
                long pts = in.readLong();
                byte[] d = new byte[len];
                in.readFully(d);
                l.onVideo(d, flags);
            } else {
                byte[] p = new byte[len];
                in.readFully(p);
                switch (type) {
                    case T_AUDIO:
                        l.onAudio(p, flags);
                        break;
                    case T_LOG:
                        l.onLog(new String(p, "UTF-8"));
                        break;
                    default:
                        break;
                }
            }
        }
    }

    public void send(int type, byte[] payload) {
        try {
            ByteBuffer b = ByteBuffer.allocate(6 + payload.length).order(ByteOrder.LITTLE_ENDIAN);
            b.put((byte) type).put((byte) 0).putInt(payload.length).put(payload);
            out.write(b.array());
        } catch (IOException ignored) {
        }
    }

    public void setBitrate(int bps) {
        ByteBuffer b = ByteBuffer.allocate(4).order(ByteOrder.LITTLE_ENDIAN);
        b.putInt(bps);
        send(C_BITRATE, b.array());
    }

    public void key(int code, int meta) {
        ByteBuffer b = ByteBuffer.allocate(8).order(ByteOrder.LITTLE_ENDIAN);
        b.putInt(code).putInt(meta);
        send(C_KEY, b.array());
    }

    public void text(String s) {
        try {
            send(C_TEXT, s.getBytes("UTF-8"));
        } catch (Exception ignored) {
        }
    }

    public void pointer(int action, int[] ids, float[] xs, float[] ys, float[] ps) {
        int n = ids.length;
        ByteBuffer b = ByteBuffer.allocate(2 + n * 12).order(ByteOrder.LITTLE_ENDIAN);
        b.put((byte) action).put((byte) n);
        for (int i = 0; i < n; i++) {
            b.putShort((short) ids[i]).putFloat(xs[i]).putFloat(ys[i])
                    .putShort((short) Math.max(1, Math.min(65535, (int) (ps[i] * 65535f))));
        }
        send(C_POINTER, b.array());
    }

    public void close() {
        try {
            socket.close();
        } catch (IOException ignored) {
        }
    }
}

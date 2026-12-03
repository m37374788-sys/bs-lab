package com.bsmod.rc;

import android.app.Activity;
import android.content.pm.ActivityInfo;
import android.graphics.Color;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.Surface;
import android.view.SurfaceHolder;
import android.view.SurfaceView;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

public class MirrorActivity extends Activity implements SurfaceHolder.Callback {

    FrameLayout root;
    SurfaceView view;
    TextView status;
    TextView log;
    LinearLayout bar;
    Net net;
    VideoDecoder video;
    AudioPlayer audio;
    Handler ui = new Handler(Looper.getMainLooper());

    int streamW = 1280, streamH = 720;
    volatile boolean ready;
    boolean audioWanted;
    long frames;
    long lastFpsAt;
    double fps;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        setupUi();

        String host = getIntent().getStringExtra("host");
        int port = getIntent().getIntExtra("port", 0);
        int br = getIntent().getIntExtra("br", 4_000_000);
        audioWanted = getIntent().getBooleanExtra("audio", true);

        status.setText("Соединение " + host + ":" + port + " …");
        new Thread(() -> run(host, port, br), "net").start();
    }

    void setupUi() {
        root = new FrameLayout(this);
        root.setBackgroundColor(Color.BLACK);

        view = new SurfaceView(this);
        view.getHolder().addCallback(this);
        root.addView(view, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        status = new TextView(this);
        status.setTextColor(Color.WHITE);
        status.setTextSize(12);
        status.setBackgroundColor(0x99000000);
        status.setPadding(16, 8, 16, 8);
        FrameLayout.LayoutParams slp = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        slp.gravity = Gravity.TOP | Gravity.START;
        slp.topMargin = 12;
        root.addView(status, slp);

        log = new TextView(this);
        log.setTextColor(0xFFB0FFB0);
        log.setTextSize(10);
        log.setBackgroundColor(0x99000000);
        log.setPadding(16, 8, 16, 8);
        log.setVisibility(View.GONE);
        FrameLayout.LayoutParams llp = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, 240);
        llp.gravity = Gravity.BOTTOM;
        llp.bottomMargin = 110;
        root.addView(log, llp);

        bar = new LinearLayout(this);
        bar.setOrientation(LinearLayout.HORIZONTAL);
        bar.setBackgroundColor(0xAA000000);
        bar.addView(btn("◀", () -> sendKey(KeyEvent.KEYCODE_BACK)));
        bar.addView(btn("⌂", () -> sendKey(KeyEvent.KEYCODE_HOME)));
        bar.addView(btn("≡", () -> sendKey(KeyEvent.KEYCODE_APP_SWITCH)));
        bar.addView(btn("log", () -> log.setVisibility(
                log.getVisibility() == View.VISIBLE ? View.GONE : View.VISIBLE)));
        bar.addView(btn("✕", () -> finish()));
        FrameLayout.LayoutParams blp = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, 84);
        blp.gravity = Gravity.BOTTOM;
        root.addView(bar, blp);

        root.setOnTouchListener(null);
        setContentView(root);
    }

    Button btn(String text, Runnable r) {
        Button b = new Button(this);
        b.setText(text);
        b.setTextSize(16);
        b.setTextColor(Color.WHITE);
        b.setBackgroundColor(0x33FFFFFF);
        b.setOnClickListener(v -> r.run());
        b.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1f));
        return b;
    }

    void sendKey(int code) {
        if (net != null) net.key(code, 0);
    }

    void run(String host, int port, int br) {
        try {
            net = new Net(host, port, 10000);
            net.handshake();
            int[] hello = net.readHello();
            streamW = hello[0];
            streamH = hello[1];
            boolean hasAudio = hello[3] == 1;
            ui.post(() -> {
                if (streamW > streamH) {
                    setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE);
                }
                if (hasAudio && audioWanted) {
                    audio = new AudioPlayer();
                }
                status.setText(streamW + "x" + streamH + (hasAudio ? " 🔊" : " 🔇")
                        + " · ждём кадр");
            });
            net.setBitrate(br);
            net.loop(new Net.Listener() {
                @Override
                public void onHello(int w, int h, int rot, boolean a) { }

                @Override
                public void onVideo(byte[] data, int flags) {
                    if (video != null) video.feed(data, flags);
                    frames++;
                }

                @Override
                public void onAudio(byte[] data, int flags) {
                    if (audio != null) audio.feed(data, flags);
                }

                @Override
                public void onLog(String s) {
                    ui.post(() -> {
                        log.append(s + "\n");
                        if (log.getLineCount() > 14) {
                            CharSequence t = log.getText();
                            log.setText(t.subSequence(t.length() / 3, t.length()));
                        }
                    });
                }
            });
        } catch (Throwable t) {
            ui.post(() -> {
                status.setText("Ошибка: " + t);
                log.setVisibility(View.VISIBLE);
                log.append(t + "\n");
            });
        }
    }

    @Override
    public void surfaceCreated(SurfaceHolder h) {
        video = new VideoDecoder(h.getSurface());
        video.setStats((w, hh, pts) -> {
            if (frames == 1) {
                ui.post(() -> status.setText(streamW + "x" + streamH));
            }
        });
        ready = true;
    }

    @Override
    public void surfaceChanged(SurfaceHolder h, int f, int w, int hh) { }

    @Override
    public void surfaceDestroyed(SurfaceHolder h) {
        ready = false;
        if (video != null) {
            video.stop();
            video = null;
        }
    }

    int lastAction = -1;

    @Override
    public boolean onTouchEvent(MotionEvent e) {
        if (net == null || !ready) return true;
        int action = e.getActionMasked();
        int n = e.getPointerCount();
        int[] ids = new int[n];
        float[] xs = new float[n], ys = new float[n], ps = new float[n];

        int first = 0;
        if (action == MotionEvent.ACTION_POINTER_DOWN || action == MotionEvent.ACTION_POINTER_UP) {
            first = e.getActionIndex();
        }
        int k = 0;
        for (int i = 0; i < n; i++) {
            int src = (i + first) % n;
            ids[k] = e.getPointerId(src);
            xs[k] = e.getX(src) * streamW / Math.max(1, view.getWidth());
            ys[k] = e.getY(src) * streamH / Math.max(1, view.getHeight());
            ps[k] = 0.5f;
            k++;
        }

        int code;
        switch (action) {
            case MotionEvent.ACTION_DOWN: code = 0; break;
            case MotionEvent.ACTION_UP: code = 1; break;
            case MotionEvent.ACTION_MOVE: code = 2; break;
            case MotionEvent.ACTION_POINTER_DOWN: code = 5; break;
            case MotionEvent.ACTION_POINTER_UP: code = 6; break;
            case MotionEvent.ACTION_CANCEL: code = 3; break;
            default: return true;
        }
        net.pointer(code, ids, xs, ys, ps);
        lastAction = action;
        return true;
    }

    @Override
    public void onBackPressed() {
        sendKey(KeyEvent.KEYCODE_BACK);
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        if (net != null) net.close();
        if (video != null) video.stop();
        if (audio != null) audio.stop();
    }
}

package com.remote.control;

import android.app.Activity;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.content.pm.ActivityInfo;
import android.os.Bundle;
import android.os.Handler;
import android.util.Log;
import android.os.Looper;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;

public class MirrorActivity extends Activity {

    FrameLayout root;
    VideoView view;
    TextView status;
    View dot;
    TextView log;
    LinearLayout bar;
    LinearLayout bannerBox;
    TextView banner;
    ProgressBar spinner;
    Net net;
    VideoDecoder video;
    Renderer renderer;
    AudioPlayer audio;
    Ui ui;
    Handler uiHandler = new Handler(Looper.getMainLooper());

    int streamW = 1280, streamH = 720;
    volatile boolean ready;
    /** set in onDestroy so the reconnect loop stops */
    volatile boolean dead;
    /** consecutive failed connects, drives the backoff */
    int attempt;
    /** true when injected events should be echoed back to the agent */
    boolean forwardInjected;
    boolean audioWanted;
    long frames;
    long lastFpsAt;
    double fps;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        ui = new Ui(this);
        ui.statusBar(getWindow(), false);
        renderer = new Renderer();
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        // the whole point is the picture: keep the system bars out of the way
        getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                        | View.SYSTEM_UI_FLAG_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        setupUi();

        String host = getIntent().getStringExtra("host");
        int port = getIntent().getIntExtra("port", 0);
        int br = getIntent().getIntExtra("br", 4_000_000);
        audioWanted = getIntent().getBooleanExtra("audio", true);

        status.setText("Подключение");
        showBanner("Соединяемся с " + host + ":" + port + " …", true);
        new Thread(() -> run(host, port, br), "net").start();
    }

    void setupUi() {
        root = new FrameLayout(this);
        root.setBackgroundColor(Color.BLACK);

        view = new VideoView(this);
        root.addView(view, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        // live indicator, top left
        LinearLayout chip = new LinearLayout(this);
        chip.setOrientation(LinearLayout.HORIZONTAL);
        chip.setGravity(Gravity.CENTER_VERTICAL);
        chip.setPadding(ui.dp(12), ui.dp(7), ui.dp(14), ui.dp(7));
        chip.setBackground(Ui.round(ui.dp(20), 0xB3000000));

        dot = new View(this);
        GradientDrawable circle = new GradientDrawable();
        circle.setShape(GradientDrawable.OVAL);
        circle.setColor(Ui.WARN);
        dot.setBackground(circle);
        LinearLayout.LayoutParams dlp = new LinearLayout.LayoutParams(ui.dp(8), ui.dp(8));
        dlp.rightMargin = ui.dp(8);
        chip.addView(dot, dlp);

        status = ui.text("", 12, Color.WHITE);
        status.setTypeface(Typeface.DEFAULT_BOLD);
        chip.addView(status);
        FrameLayout.LayoutParams clp = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        clp.gravity = Gravity.TOP | Gravity.START;
        clp.setMargins(ui.dp(12), ui.dp(14), 0, 0);
        root.addView(chip, clp);

        // reconnect banner, centered
        bannerBox = new LinearLayout(this);
        bannerBox.setOrientation(LinearLayout.VERTICAL);
        bannerBox.setGravity(Gravity.CENTER_HORIZONTAL);
        bannerBox.setPadding(ui.dp(20), ui.dp(18), ui.dp(20), ui.dp(18));
        bannerBox.setBackground(Ui.round(ui.dp(18), 0xD9000000));
        bannerBox.setVisibility(View.GONE);

        spinner = new ProgressBar(this);
        spinner.setIndeterminate(true);
        spinner.getIndeterminateDrawable().setTint(Color.WHITE);
        bannerBox.addView(spinner, new LinearLayout.LayoutParams(ui.dp(28), ui.dp(28)));

        banner = ui.text("", 13, Color.WHITE);
        banner.setGravity(Gravity.CENTER);
        banner.setPadding(0, ui.dp(10), 0, 0);
        banner.setLineSpacing(ui.dp(2), 1f);
        banner.setMinWidth(ui.dp(260));
        banner.setMaxWidth(ui.dp(260));
        banner.setLineSpacing(ui.dp(2), 1f);
        bannerBox.addView(banner);

        FrameLayout.LayoutParams blp2 = new FrameLayout.LayoutParams(
                ui.dp(300), ViewGroup.LayoutParams.WRAP_CONTENT);
        blp2.gravity = Gravity.CENTER;
        blp2.leftMargin = ui.dp(24);
        blp2.rightMargin = ui.dp(24);
        root.addView(bannerBox, blp2);

        // log console, above the bar
        log = ui.text("", 10, 0xFFB0FFB0);
        log.setBackgroundColor(0x99000000);
        log.setPadding(ui.dp(14), ui.dp(8), ui.dp(14), ui.dp(8));
        log.setVisibility(View.GONE);
        FrameLayout.LayoutParams llp = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ui.dp(200));
        llp.gravity = Gravity.BOTTOM;
        llp.bottomMargin = ui.dp(96);
        root.addView(log, llp);

        // control bar: a translucent pill
        bar = new LinearLayout(this);
        bar.setOrientation(LinearLayout.HORIZONTAL);
        bar.setGravity(Gravity.CENTER_VERTICAL);
        bar.setPadding(ui.dp(7), ui.dp(7), ui.dp(7), ui.dp(7));
        bar.setBackground(Ui.round(ui.dp(26), 0xCC000000));
        bar.setElevation(ui.dp(6));
        bar.addView(icon("←", () -> sendKey(KeyEvent.KEYCODE_BACK)));
        bar.addView(icon("⌂", () -> sendKey(KeyEvent.KEYCODE_HOME)));
        bar.addView(icon("▣", () -> sendKey(KeyEvent.KEYCODE_APP_SWITCH)));
        bar.addView(icon("≡", () -> log.setVisibility(
                log.getVisibility() == View.VISIBLE ? View.GONE : View.VISIBLE)));
        bar.addView(icon("✕", () -> finish()));
        FrameLayout.LayoutParams blp = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ui.dp(50));
        blp.gravity = Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL;
        blp.setMargins(ui.dp(12), 0, ui.dp(12), ui.dp(16));
        root.addView(bar, blp);
        root.setOnApplyWindowInsetsListener((v, ins) -> {
            int bottom = ins == null ? 0 : ins.getSystemWindowInsetBottom();
            blp.setMargins(ui.dp(12), 0, ui.dp(12), ui.dp(16) + bottom);
            return ins;
        });

        setContentView(root);
    }

    Button icon(String text, Runnable r) {
        Button b = new Button(this);
        b.setText(text);
        b.setTextSize(15);
        b.setTextColor(Color.WHITE);
        b.setAllCaps(false);
        b.setBackground(ui.pressable(ui.dp(19), 0x1AFFFFFF, 0x33FFFFFF));
        b.setOnClickListener(v -> r.run());
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ui.dp(46), ViewGroup.LayoutParams.MATCH_PARENT);
        lp.setMargins(ui.dp(2), 0, ui.dp(2), 0);
        b.setLayoutParams(lp);
        return b;
    }

    void showBanner(String text, boolean wait) {
        uiHandler.post(() -> {
            banner.setText(text);
            spinner.setVisibility(wait ? View.VISIBLE : View.GONE);
            if (bannerBox.getVisibility() != View.VISIBLE) {
                bannerBox.setVisibility(View.VISIBLE);
                bannerBox.requestLayout();
                banner.requestLayout();
            } else {
                banner.requestLayout();
            }
        });
    }

    void hideBanner() {
        uiHandler.post(() -> bannerBox.setVisibility(View.GONE));
    }

    void setLive(boolean live) {
        uiHandler.post(() -> {
            GradientDrawable c = new GradientDrawable();
            c.setShape(GradientDrawable.OVAL);
            c.setColor(live ? Ui.OK : Ui.WARN);
            dot.setBackground(c);
        });
    }

    void uiTick() {
        if (dead) return;
        long now = System.currentTimeMillis();
        if (lastFpsAt > 0) fps = frames * 1000.0 / (now - lastFpsAt);
        lastFpsAt = now;
        frames = 0;
        status.setText(streamW + "×" + streamH + " · " + String.format("%.0f", fps) + " fps");
        uiHandler.postDelayed(this::uiTick, 1000);
    }

    void sendKey(int code) {
        Net n = net;
        if (n != null) n.key(code, 0);
    }

    /** one session: connect, then stay until the socket dies; retries forever. */
    void run(String host, int port, int br) {
        String err = "";
        while (!dead) {
            try {
                net = new Net(host, port, 10000);
                net.handshake();
                int[] hello = net.readHello();
                streamW = hello[0];
                streamH = hello[1];
                boolean hasAudio = hello[3] == 1;
                attempt = 0;
                err = "";
                uiHandler.post(() -> {
                    if (streamW > streamH) {
                        setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE);
                    }
                    if (hasAudio && audioWanted) {
                        audio = new AudioPlayer();
                    }
                });
                setLive(true);
                hideBanner();
                net.setBitrate(br);
                uiHandler.post(this::uiTick);
                uiHandler.post(this::startDecoder);
                uiHandler.postDelayed(() -> showBanner("Ждём первый кадр…", true), 1200);

                net.loop(new Net.Listener() {
                    @Override
                    public void onHello(int w, int h, int rot, boolean a) { }

                    @Override
                    public void onVideo(byte[] data, int flags) {
                        frames++;
                        if (bannerBox.getVisibility() == View.VISIBLE && frames == 1) hideBanner();
                        if (frames == 1) hideBanner();
                        if ((flags & 4) != 0) {
                            // jpeg frame: no decoder involved
                            Bitmap b = BitmapFactory.decodeByteArray(data, 0, data.length);
                            if (b != null) view.push(b);
                        } else if (video != null) {
                            video.feed(data, flags);
                        }
                    }

                    @Override
                    public void onAudio(byte[] data, int flags) {
                        if (audio != null) audio.feed(data, flags);
                    }

                    @Override
                    public void onAudoff() {
                        uiHandler.post(() -> {
                            if (audio != null) {
                                audio.stop();
                                audio = null;
                            }
                            Log.i("BSagent", "audio off");
                        });
                    }

                    @Override
                    public void onLog(String s) {
                        Log.i("BSagent", s);
                        uiHandler.post(() -> {
                            log.append(s + "\n");
                            if (log.getLineCount() > 14) {
                                CharSequence t = log.getText();
                                log.setText(t.subSequence(t.length() / 3, t.length()));
                            }
                        });
                    }
                });
            } catch (Throwable t) {
                Log.e("BSagent", "session failed", t);
                err = String.valueOf(t);
                final String e2 = err;
                uiHandler.post(() -> log.append(e2 + "\n"));
            } finally {
                setLive(false);
                if (net != null) {
                    net.close();
                    net = null;
                }
                if (video != null) {
                    video.stop();
                    video = null;
                }
                if (audio != null) {
                    audio.stop();
                    audio = null;
                }
                ready = false;
                frames = 0;
            }
            if (dead) break;
            // nothing answers while the phone is between sessions: retry with a
            // growing pause instead of dying with one error screen
            attempt = Math.min(attempt + 1, 4);
            int wait = 1 << attempt;
            status.setText("Нет связи");
            final String e1 = err;
            showBanner("Нет связи с телефоном\nповтор через " + wait + " с" + (e1.isEmpty() ? "" : "\n" + e1), true);
            try {
                Thread.sleep(wait * 1000L);
            } catch (InterruptedException e) {
                break;
            }
        }
    }

    java.io.FileOutputStream dump;

    static String hex(byte[] d) {
        StringBuilder b = new StringBuilder();
        for (int i = 0; i < Math.min(8, d.length); i++) b.append(String.format("%02x", d[i]));
        return b.toString();
    }

    void unusedDump(byte[] d) {
        if (dump == null) {
            try {
                dump = new java.io.FileOutputStream(new java.io.File(getCacheDir(), "client.h264"));
            } catch (Throwable t) {
                dump = null;
                Log.w("BSagent", "dump", t);
                return;
            }
        }
        try {
            if (frames < 120) dump.write(d);
        } catch (Throwable ignored) {
        }
    }

    void startDecoder() {
        if (video != null) video.stop();
        video = new VideoDecoder();
        video.setSink(view::push);
        video.setStats((w, hh, pts) -> uiHandler.post(() -> status.setText(streamW + "x" + streamH)));
        view.setStream(streamW, streamH);
        ready = true;
    }

    float[] fit(int w, int h) {
        float s = Math.min((float) w / streamW, (float) h / streamH);
        return new float[]{(w - streamW * s) / 2f, (h - streamH * s) / 2f, s};
    }

    int lastAction = -1;

    @Override
    public boolean onTouchEvent(MotionEvent e) {
        Net n = net;
        if (n == null || !ready) return true;

        int action = e.getActionMasked();
        int count = e.getPointerCount();
        int[] ids = new int[count];
        float[] xs = new float[count], ys = new float[count], ps = new float[count];

        int first = 0;
        if (action == MotionEvent.ACTION_POINTER_DOWN || action == MotionEvent.ACTION_POINTER_UP) {
            first = e.getActionIndex();
        }
        int k = 0;
        for (int i = 0; i < count; i++) {
            int src = (i + first) % count;
            ids[k] = e.getPointerId(src);
            float[] f = fit(view.getWidth(), view.getHeight());
            xs[k] = clamp((e.getX(src) - f[0]) / f[2], streamW);
            ys[k] = clamp((e.getY(src) - f[1]) / f[2], streamH);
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
        n.pointer(code, ids, xs, ys, ps);
        lastAction = action;
        return true;
    }

    static float clamp(float v, int max) {
        return v < 0 ? 0 : (v > max ? max : v);
    }

    @Override
    public void onBackPressed() {
        sendKey(KeyEvent.KEYCODE_BACK);
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        dead = true;
        if (net != null) net.close();
        if (video != null) video.stop();
        if (audio != null) audio.stop();
    }
}

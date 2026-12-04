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
import android.os.Looper;
import android.util.Log;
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
import android.widget.SeekBar;
import android.widget.TextView;

public class MirrorActivity extends Activity {

    static final String[] QLABEL = {"144p", "240p", "360p", "480p", "720p", "1080p"};
    static final int[] FR = {30, 60};

    FrameLayout root;
    VideoView view;
    VideoSurface surface;
    boolean h264;
    byte[] csd;
    LinearLayout chip;
    TextView status;
    View dot;
    TextView log;
    LinearLayout panel;
    LinearLayout qrow;
    LinearLayout bannerBox;
    TextView banner;
    ProgressBar spinner;
    TextView jqLabel;
    SeekBar jqBar;
    Net net;
    VideoDecoder video;
    Renderer renderer;
    AudioPlayer audio;
    Ui ui;
    Handler uiHandler = new Handler(Looper.getMainLooper());

    int streamW = 1280, streamH = 720;
    volatile boolean ready;
    volatile boolean dead;
    int attempt;
    boolean audioWanted;
    boolean panelOpen;
    int qSel = 4;
    int jq = 70;
    int fpsSel = 0;
    LinearLayout frow;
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
        if (android.os.Build.VERSION.SDK_INT >= 28) {
            getWindow().getAttributes().layoutInDisplayCutoutMode =
                    WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        }
        immersive();
        setupUi();
        panel(false);

        String host = getIntent().getStringExtra("host");
        int port = getIntent().getIntExtra("port", 0);
        audioWanted = getIntent().getBooleanExtra("audio", true);
        qSel = getIntent().getIntExtra("q", 4);
        jq = getIntent().getIntExtra("jq", 70);
        fpsSel = getIntent().getIntExtra("fps", 0);

        status.setText("0 fps");
        showBanner("Соединяемся с " + host + ":" + port + " …", true);
        new Thread(() -> run(host, port), "net").start();
    }

    void immersive() {
        getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                        | View.SYSTEM_UI_FLAG_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    @Override
    public void onWindowFocusChanged(boolean has) {
        super.onWindowFocusChanged(has);
        if (has) immersive();
    }

    void setupUi() {
        root = new FrameLayout(this);
        root.setBackgroundColor(Color.BLACK);

        // h264 renders into a surface, jpeg frames into a bitmap view above it
        surface = new VideoSurface(this);
        surface.onReady(s -> {
            VideoDecoder d = video;
            if (d != null) d.setSurface(s);
        });
        root.addView(surface, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        view = new VideoView(this);
        view.setBackgroundColor(0);
        view.setOnTouchListener((v, e) -> {
            touch(e);
            return true;
        });
        root.addView(view, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        // live indicator: a dot and the frame rate, nothing else
        chip = new LinearLayout(this);
        chip.setOrientation(LinearLayout.HORIZONTAL);
        chip.setGravity(Gravity.CENTER_VERTICAL);
        chip.setPadding(ui.dp(13), ui.dp(8), ui.dp(15), ui.dp(8));
        chip.setBackground(Ui.round(ui.dp(20), 0xB3000000));
        chip.setElevation(ui.dp(4));

        dot = new View(this);
        GradientDrawable circle = new GradientDrawable();
        circle.setShape(GradientDrawable.OVAL);
        circle.setColor(Ui.WARN);
        dot.setBackground(circle);
        LinearLayout.LayoutParams dlp = new LinearLayout.LayoutParams(ui.dp(9), ui.dp(9));
        dlp.rightMargin = ui.dp(9);
        chip.addView(dot, dlp);

        status = ui.text("0 fps", 13, Color.WHITE);
        status.setTypeface(Typeface.DEFAULT_BOLD);
        chip.addView(status);

        FrameLayout.LayoutParams clp = chipParams(ui.dp(12), ui.dp(14));
        root.addView(chip, clp);
        chip.setOnTouchListener(this::chipTouch);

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
        bannerBox.addView(banner);

        FrameLayout.LayoutParams blp2 = new FrameLayout.LayoutParams(
                ui.dp(300), ViewGroup.LayoutParams.WRAP_CONTENT);
        blp2.gravity = Gravity.CENTER;
        blp2.leftMargin = ui.dp(24);
        blp2.rightMargin = ui.dp(24);
        root.addView(bannerBox, blp2);

        // log console, above the panel
        log = ui.text("", 10, 0xFFB0FFB0);
        log.setBackgroundColor(0x99000000);
        log.setPadding(ui.dp(14), ui.dp(8), ui.dp(14), ui.dp(8));
        log.setVisibility(View.GONE);
        FrameLayout.LayoutParams llp = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ui.dp(160));
        llp.gravity = Gravity.BOTTOM;
        llp.bottomMargin = ui.dp(170);
        root.addView(log, llp);

        // control + settings panel, opened from the chip
        panel = new LinearLayout(this);
        panel.setOrientation(LinearLayout.VERTICAL);
        panel.setPadding(ui.dp(10), ui.dp(10), ui.dp(10), ui.dp(10));
        panel.setBackground(Ui.round(ui.dp(22), 0xF2101418));
        panel.setElevation(ui.dp(8));

        TextView fcap = ui.text("ЧАСТОТА", 10, 0xFFB9C2CC);
        fcap.setTypeface(Typeface.DEFAULT_BOLD);
        fcap.setLetterSpacing(0.12f);
        fcap.setPadding(ui.dp(4), 0, 0, ui.dp(6));
        panel.addView(fcap);

        frow = new LinearLayout(this);
        frow.setOrientation(LinearLayout.HORIZONTAL);
        for (int i = 0; i < FR.length; i++) {
            final int idx = i;
            TextView c = chipButton(FR[i] + " fps");
            c.setOnClickListener(v -> pickFps(idx));
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                    0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
            lp.setMargins(ui.dp(2), 0, ui.dp(2), ui.dp(8));
            frow.addView(c, lp);
        }
        panel.addView(frow);

        TextView qcap = ui.text("КАЧЕСТВО", 10, 0xFFB9C2CC);
        qcap.setTypeface(Typeface.DEFAULT_BOLD);
        qcap.setLetterSpacing(0.12f);
        qcap.setPadding(ui.dp(4), 0, 0, ui.dp(6));
        panel.addView(qcap);

        qrow = new LinearLayout(this);
        qrow.setOrientation(LinearLayout.HORIZONTAL);
        for (int i = 0; i < QLABEL.length; i++) {
            final int idx = i;
            TextView c = chipButton(QLABEL[i]);
            c.setOnClickListener(v -> pick(idx));
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                    0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
            lp.setMargins(ui.dp(2), 0, ui.dp(2), 0);
            qrow.addView(c, lp);
        }
        panel.addView(qrow);

        LinearLayout jrow = new LinearLayout(this);
        jrow.setOrientation(LinearLayout.HORIZONTAL);
        jrow.setGravity(Gravity.CENTER_VERTICAL);
        jrow.setPadding(ui.dp(4), ui.dp(12), ui.dp(4), 0);
        TextView jlab = ui.text("Детализация", 12, Color.WHITE);
        jrow.addView(jlab, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        jqLabel = ui.text("", 12, 0xFF9DB0FF);
        jqLabel.setTypeface(Typeface.DEFAULT_BOLD);
        jrow.addView(jqLabel);
        panel.addView(jrow);

        jqBar = new SeekBar(this);
        jqBar.setMax(65);
        jqBar.setPadding(ui.dp(4), ui.dp(4), ui.dp(4), 0);
        jqBar.getProgressDrawable().setTint(0xFF9DB0FF);
        jqBar.getThumb().setTint(0xFF9DB0FF);
        jqBar.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener() {
            public void onProgressChanged(SeekBar s, int p, boolean user) {
                jq = 30 + p;
                jqLabel.setText(jq + "%");
                if (user) apply();
            }

            public void onStartTrackingTouch(SeekBar s) { }

            public void onStopTrackingTouch(SeekBar s) { }
        });
        panel.addView(jqBar);

        LinearLayout nav = new LinearLayout(this);
        nav.setOrientation(LinearLayout.HORIZONTAL);
        nav.setPadding(0, ui.dp(10), 0, 0);
        nav.addView(icon("←", () -> sendKey(KeyEvent.KEYCODE_BACK)));
        nav.addView(icon("○", () -> sendKey(KeyEvent.KEYCODE_HOME)));
        nav.addView(icon("□", () -> sendKey(KeyEvent.KEYCODE_APP_SWITCH)));
        nav.addView(icon("≡", () -> log.setVisibility(
                log.getVisibility() == View.VISIBLE ? View.GONE : View.VISIBLE)));
        nav.addView(icon("✕", () -> finish()));
        panel.addView(nav);

        FrameLayout.LayoutParams plp = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        plp.gravity = Gravity.BOTTOM;
        plp.setMargins(ui.dp(12), 0, ui.dp(12), ui.dp(14));
        root.addView(panel, plp);

        root.setOnApplyWindowInsetsListener((v, ins) -> {
            if (ins == null) return ins;
            int l = 0, top = 0, r = 0, b = 0;
            if (android.os.Build.VERSION.SDK_INT >= 28 && ins.getDisplayCutout() != null) {
                android.view.DisplayCutout c = ins.getDisplayCutout();
                l = c.getSafeInsetLeft();
                top = c.getSafeInsetTop();
                r = c.getSafeInsetRight();
                b = c.getSafeInsetBottom();
            }
            root.setPadding(l, top, r, b);
            int nav2 = ins.getSystemWindowInsetBottom();
            plp.setMargins(ui.dp(12), 0, ui.dp(12), ui.dp(14) + Math.max(nav2, b));
            llp.bottomMargin = ui.dp(170) + Math.max(nav2, b);
            return ins;
        });

        setContentView(root);
        jqBar.setProgress(Math.max(0, Math.min(65, jq - 30)));
        jqLabel.setText(jq + "%");
        paintQuality();
    }

    FrameLayout.LayoutParams chipParams(int left, int top) {
        FrameLayout.LayoutParams p = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        p.gravity = Gravity.TOP | Gravity.START;
        p.leftMargin = left;
        p.topMargin = top;
        return p;
    }

    /** The chip is the handle: drag it around, tap it to open or close the panel. */
    boolean chipTouch(View v, MotionEvent e) {
        FrameLayout.LayoutParams lp = (FrameLayout.LayoutParams) chip.getLayoutParams();
        switch (e.getActionMasked()) {
            case MotionEvent.ACTION_DOWN:
                dragX = e.getRawX();
                dragY = e.getRawY();
                startX = lp.leftMargin;
                startY = lp.topMargin;
                dragged = false;
                return true;
            case MotionEvent.ACTION_MOVE: {
                float dx = e.getRawX() - dragX, dy = e.getRawY() - dragY;
                if (!dragged && dx * dx + dy * dy < ui.dp(9) * ui.dp(9)) return true;
                dragged = true;
                int maxX = Math.max(0, root.getWidth() - chip.getWidth());
                int maxY = Math.max(0, root.getHeight() - chip.getHeight());
                lp.leftMargin = (int) Math.max(0, Math.min(maxX, startX + dx));
                lp.topMargin = (int) Math.max(0, Math.min(maxY, startY + dy));
                chip.setLayoutParams(lp);
                return true;
            }
            case MotionEvent.ACTION_UP:
                if (!dragged) panel(!panelOpen);
                return true;
        }
        return false;
    }

    float dragX, dragY;
    int startX, startY;
    boolean dragged;

    void panel(boolean show) {
        panelOpen = show;
        if (show) {
            panel.setVisibility(View.VISIBLE);
            panel.setAlpha(0f);
            panel.setTranslationY(ui.dp(36));
            panel.setScaleX(0.98f);
            panel.animate().alpha(1f).translationY(0f).scaleX(1f)
                    .setDuration(190).start();
            // the panel carries the live settings, so sync it to what is running
            jqBar.setProgress(Math.max(0, Math.min(65, jq - 30)));
            paintQuality();
            paintFps();
        } else {
            panel.animate().alpha(0f).translationY(ui.dp(36)).scaleX(0.98f)
                    .setDuration(150)
                    .withEndAction(() -> panel.setVisibility(View.GONE)).start();
        }
    }

    void pick(int idx) {
        qSel = idx;
        paintQuality();
        apply();
    }

    void paintQuality() {
        if (qrow == null) return;
        for (int i = 0; i < qrow.getChildCount(); i++) {
            TextView c = (TextView) qrow.getChildAt(i);
            boolean on = i == qSel;
            c.setTextColor(on ? Color.WHITE : 0xFFAAB2FF);
            c.setBackground(ui.pressable(ui.dp(14), on ? Ui.ACCENT : 0x1FFFFFFF, 0x33FFFFFF));
        }
    }

    void pickFps(int idx) {
        fpsSel = idx;
        getPreferences(0).edit().putInt("fps", idx).apply();
        paintFps();
        Net n = net;
        if (n != null) n.fps(FR[idx]);
    }

    void paintFps() {
        if (frow == null) return;
        for (int i = 0; i < frow.getChildCount(); i++) {
            TextView c = (TextView) frow.getChildAt(i);
            boolean on = i == fpsSel;
            c.setTextColor(on ? Color.WHITE : 0xFFAAB2FF);
            c.setBackground(ui.pressable(ui.dp(14), on ? Ui.ACCENT : 0x1FFFFFFF, 0x33FFFFFF));
        }
    }

    void apply() {
        Net n = net;
        if (n != null) n.quality(qSel, jq);
    }

    TextView chipButton(String text) {
        TextView t = ui.text(text, 11, 0xFFAAB2FF);
        t.setTypeface(Typeface.DEFAULT_BOLD);
        t.setGravity(Gravity.CENTER);
        t.setPadding(0, ui.dp(7), 0, ui.dp(7));
        t.setBackground(ui.pressable(ui.dp(14), 0x1FFFFFFF, 0x33FFFFFF));
        return t;
    }

    Button icon(String text, Runnable r) {
        Button b = new Button(this);
        b.setText(text);
        b.setTextSize(15);
        b.setTextColor(Color.WHITE);
        b.setAllCaps(false);
        b.setBackground(ui.pressable(ui.dp(17), 0x1AFFFFFF, 0x33FFFFFF));
        b.setOnClickListener(v -> r.run());
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                0, ui.dp(42), 1f);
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
        status.setText(String.format("%.0f fps", fps));
        uiHandler.postDelayed(this::uiTick, 1000);
    }

    void sendKey(int code) {
        Net n = net;
        if (n != null) n.key(code, 0);
    }

    void run(String host, int port) {
        String err = "";
        while (!dead) {
            try {
                net = new Net(host, port, 10000);
                net.handshake();
                int[] hello = net.readHello();
                streamW = hello[0];
                streamH = hello[1];
                boolean hasAudio = hello[3] == 1;
                h264 = hello[4] == 0;
                attempt = 0;
                err = "";
                net.fps(FR[fpsSel]);
                net.quality(qSel, jq);
                uiHandler.post(() -> {
                    if (streamW > streamH) {
                        setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE);
                    }
                    if (hasAudio && audioWanted) audio = new AudioPlayer();
                    chipParams(ui.dp(12), ui.dp(14));
                    chip.setLayoutParams(chipParams(ui.dp(12), ui.dp(14)));
                });
                setLive(true);
                hideBanner();
                uiHandler.post(this::uiTick);
                uiHandler.post(this::startDecoder);
                uiHandler.postDelayed(() -> {
                    if (frames == 0) showBanner("Ждём первый кадр…", true);
                }, 1800);

                net.loop(new Net.Listener() {
                    @Override
                    public void onHello(int w, int h, int rot, boolean a) { }

                    @Override
                    public void onVideo(byte[] data, int flags) {
                        frames++;
                        if (frames == 1) hideBanner();
                        if ((flags & 4) != 0) {
                            Bitmap b = BitmapFactory.decodeByteArray(data, 0, data.length);
                            if (b != null) view.push(b);
                        } else if ((flags & 2) != 0 && data.length > 4) {
                            int nw = (data[0] & 0xFF) | (data[1] & 0xFF) << 8;
                            int nh = (data[2] & 0xFF) | (data[3] & 0xFF) << 8;
                            if (nw > 0 && nh > 0 && (nw != streamW || nh != streamH)) {
                                streamW = nw;
                                streamH = nh;
                                surface.setStream(nw, nh);
                                view.setStream(nw, nh);
                                if (video != null) video.setSize(nw, nh);
                            }
                            csd = java.util.Arrays.copyOfRange(data, 4, data.length);
                            if (video != null) video.feed(csd, 2);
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
                err = t instanceof java.net.ConnectException ? "сервер недоступен"
                        : t instanceof java.net.SocketTimeoutException ? "таймаут соединения"
                        : t instanceof java.io.EOFException ? "сессия закрыта"
                        : t.getClass().getSimpleName();
                final String full = String.valueOf(t);
                uiHandler.post(() -> log.append(full + "\n"));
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
                fps = 0;
            }
            if (dead) break;
            attempt = Math.min(attempt + 1, 3);
            final String e1 = err;
            uiHandler.post(() -> status.setText("0 fps"));
            showBanner("Нет связи с телефоном\nповтор через " + (1 << attempt) + " с"
                    + (e1.isEmpty() ? "" : "\n" + e1), true);
            try {
                Thread.sleep((1 << attempt) * 1000L);
            } catch (InterruptedException e) {
                break;
            }
        }
    }

    void startDecoder() {
        if (video != null) video.stop();
        video = new VideoDecoder();
        video.setSize(streamW, streamH);
        if (h264) {
            surface.setStream(streamW, streamH);
            android.view.Surface s = surface.getHolder().getSurface();
            if (s != null && s.isValid()) video.setSurface(s);
        } else {
            video.setSink(view::push);
            view.setStream(streamW, streamH);
        }
        video.setStats((w, hh, pts) -> uiHandler.post(() -> status.setText(String.format("%.0f fps", fps))));
        if (csd != null) video.feed(csd, 2);
        ready = true;
    }

    float[] fit(int w, int h) {
        if (h264 && surface.getWidth() > 0) {
            // the surface is already aspect fit, so it is the video rect
            float s = (float) surface.getWidth() / streamW;
            return new float[]{surface.getX(), surface.getY(), s};
        }
        float s = Math.min((float) w / streamW, (float) h / streamH);
        return new float[]{(w - streamW * s) / 2f, (h - streamH * s) / 2f, s};
    }

    int lastAction = -1;

    void touch(MotionEvent e) {
        Net n = net;
        if (n == null || !ready) return;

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
            default: return;
        }
        n.pointer(code, ids, xs, ys, ps);
        lastAction = action;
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

package com.remote.control;

import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.Typeface;
import android.os.Build;
import android.os.Bundle;
import android.text.InputType;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.SeekBar;
import android.widget.Switch;
import android.widget.TextView;

public class MainActivity extends Activity {

    static final String[] QLABEL = {"144p", "240p", "360p", "480p", "720p", "1080p"};
    static final String[] QHINT = {"минимум трафика", "очень легко", "легко", "средне",
            "обычное", "максимум деталей"};

    SharedPreferences prefs;
    Ui ui;
    EditText host, port;
    TextView updateLabel;
    static final String BASE = "https://dl.weak-elm.boxd.sh/";

    SeekBar detail;
    TextView detailValue;
    LinearLayout qrow;
    TextView qhint;
    int qSel;
    Switch audio;
    TextView slotA, slotB;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        ui = new Ui(this);
        ui.statusBar(getWindow(), true);
        prefs = getSharedPreferences("cfg", MODE_PRIVATE);

        ScrollView scroll = new ScrollView(this);
        scroll.setBackgroundColor(Ui.BG);
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        int pad = ui.dp(20);
        root.setPadding(pad, ui.dp(28), pad, ui.dp(28));
        scroll.addView(root, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        scroll.setClipToPadding(false);
        // the system navigation bar is drawn over us: keep the last card reachable
        scroll.setOnApplyWindowInsetsListener((v, ins) -> {
            int bottom = ins == null ? 0 : ins.getSystemWindowInsetBottom();
            int top = ins == null ? 0 : ins.getSystemWindowInsetTop();
            root.setPadding(pad, ui.dp(28) + top, pad, ui.dp(28) + bottom);
            return ins;
        });

        root.addView(header());

        LinearLayout card = card();
        card.addView(caption("ПОДКЛЮЧЕНИЕ"));
        host = field("Хост", prefs.getString("host", "weak-elm.boxd.sh"), InputType.TYPE_TEXT_VARIATION_URI);
        card.addView(host);
        port = field("Порт", prefs.getString("port", "42118"), InputType.TYPE_CLASS_NUMBER);
        card.addView(port);

        LinearLayout slots = new LinearLayout(this);
        slots.setOrientation(LinearLayout.HORIZONTAL);
        slots.setPadding(0, ui.dp(2), 0, 0);
        slotA = chip("Слот 1 · 42118");
        slotB = chip("Слот 2 · 56164");
        slots.addView(slotA);
        slots.addView(space(ui.dp(8)));
        slots.addView(slotB);
        card.addView(slots);
        root.addView(card);

        LinearLayout q = card();
        q.addView(caption("КАЧЕСТВО"));
        qSel = prefs.getInt("q", 4);

        qrow = new LinearLayout(this);
        qrow.setOrientation(LinearLayout.HORIZONTAL);
        for (int i = 0; i < QLABEL.length; i++) {
            final int idx = i;
            TextView c = ui.text(QLABEL[i], 12, 0xFFAAB2FF);
            c.setTypeface(Typeface.DEFAULT_BOLD);
            c.setGravity(Gravity.CENTER);
            c.setPadding(0, ui.dp(9), 0, ui.dp(9));
            c.setOnClickListener(v -> pick(idx));
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                    0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
            lp.setMargins(ui.dp(2), 0, ui.dp(2), 0);
            qrow.addView(c, lp);
        }
        q.addView(qrow);

        qhint = ui.text("", 12, Ui.MUTED);
        qhint.setPadding(ui.dp(2), ui.dp(8), 0, ui.dp(2));
        q.addView(qhint);

        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(Gravity.CENTER_VERTICAL);
        row.setPadding(0, ui.dp(10), 0, 0);
        TextView lab = ui.text("Детализация", 14, Ui.TEXT);
        row.addView(lab, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        detailValue = ui.text("", 14, Ui.ACCENT);
        detailValue.setTypeface(Typeface.DEFAULT_BOLD);
        row.addView(detailValue);
        q.addView(row);

        detail = new SeekBar(this);
        detail.setMax(65);
        detail.setProgress(Math.max(0, Math.min(65, prefs.getInt("jq", 70) - 30)));
        detail.setPadding(0, ui.dp(6), 0, ui.dp(2));
        detail.getProgressDrawable().setTint(Ui.ACCENT);
        detail.getThumb().setTint(Ui.ACCENT);
        detail.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener() {
            public void onProgressChanged(SeekBar s, int p, boolean u) { label(); }
            public void onStartTrackingTouch(SeekBar s) { }
            public void onStopTrackingTouch(SeekBar s) { }
        });
        q.addView(detail);

        LinearLayout arow = new LinearLayout(this);
        arow.setOrientation(LinearLayout.HORIZONTAL);
        arow.setGravity(Gravity.CENTER_VERTICAL);
        arow.setPadding(0, ui.dp(12), 0, 0);
        TextView alab = ui.text("Звук с телефона", 14, Ui.TEXT);
        arow.addView(alab, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        audio = new Switch(this);
        audio.setChecked(prefs.getBoolean("audio", true));
        android.content.res.ColorStateList accent =
                android.content.res.ColorStateList.valueOf(Ui.ACCENT);
        audio.setThumbTintList(accent);
        audio.setTrackTintList(android.content.res.ColorStateList.valueOf(0x553550F4));
        arow.addView(audio);
        q.addView(arow);
        root.addView(q);
        label();

        Button go = new Button(this);
        go.setText("Подключиться");
        go.setTextColor(Color.WHITE);
        go.setTextSize(16);
        go.setTypeface(Typeface.DEFAULT_BOLD);
        go.setAllCaps(false);
        go.setBackground(ui.pressable(ui.dp(16), Ui.ACCENT, 0x66FFFFFF));
        go.setOnClickListener(v -> connect());
        LinearLayout.LayoutParams glp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ui.dp(54));
        glp.topMargin = ui.dp(18);
        root.addView(go, glp);

        // update happens from the menu only, never mid-session
        LinearLayout ucard = card();
        ucard.addView(caption("ОБНОВЛЕНИЕ"));
        updateLabel = ui.text("", 13, Ui.MUTED);
        updateLabel.setPadding(0, ui.dp(2), 0, ui.dp(10));
        ucard.addView(updateLabel);

        TextView ubtn = ui.text("Скачать новую версию", 15, Color.WHITE);
        ubtn.setTypeface(Typeface.DEFAULT_BOLD);
        ubtn.setGravity(Gravity.CENTER);
        ubtn.setPadding(0, ui.dp(12), 0, ui.dp(12));
        ubtn.setBackground(ui.pressable(ui.dp(16), Ui.ACCENT, 0xFF2F45C8));
        ubtn.setOnClickListener(v -> update(ubtn));
        ucard.addView(ubtn);
        root.addView(ucard);
        updateLabel.setText("Сборка " + version() + " · " + (Build.SUPPORTED_ABIS[0]));

        TextView hint = ui.text("Адрес и порт выдаёт сессия в GitHub Actions. Тап по счётчику fps открывает "
                + "панель: качество, детализация и кнопки Back / Home / Меню. Счётчик "
                + "можно перетащить. Если сессии нет, приложение само повторяет подключение.", 12, Ui.MUTED);
        hint.setLineSpacing(ui.dp(3), 1f);
        hint.setPadding(ui.dp(2), ui.dp(16), ui.dp(2), 0);
        root.addView(hint);
        pick(qSel);

        setContentView(scroll);
        slot(null);
    }

    String version() {
        try {
            return getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
        } catch (Throwable t) {
            return "?";
        }
    }

    String url() {
        // arm64 phones get the 64-bit build, everything else the 32-bit one
        for (String a : Build.SUPPORTED_ABIS) {
            if ("arm64-v8a".equals(a)) return BASE + "bsremote-arm64-v8a.apk";
        }
        return BASE + "bsremote-armeabi-v7a.apk";
    }

    void update(TextView btn) {
        btn.setEnabled(false);
        updateLabel.setText("Скачиваем…");
        new Thread(() -> {
            java.io.File f = ApkProvider.file(this);
            try (java.io.InputStream in = new java.net.URL(url()).openStream();
                 java.io.OutputStream out = new java.io.FileOutputStream(f)) {
                byte[] b = new byte[1 << 16];
                long total = 0;
                int n;
                while ((n = in.read(b)) > 0) {
                    out.write(b, 0, n);
                    total += n;
                }
                final long size = total;
                runOnUiThread(() -> {
                    updateLabel.setText("Скачано " + (size / 1024) + " КБ, запускаем установку");
                    install();
                    btn.setEnabled(true);
                });
            } catch (Throwable t) {
                runOnUiThread(() -> {
                    updateLabel.setText("Не скачалось: " + t);
                    btn.setEnabled(true);
                });
            }
        }, "upd").start();
    }

    void install() {
        try {
            Intent i = new Intent(Intent.ACTION_VIEW);
            i.setDataAndType(ApkProvider.uri(this), "application/vnd.android.package-archive");
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(i);
        } catch (Throwable t) {
            updateLabel.setText("Нет установщика: " + t);
        }
    }

    View header() {
        LinearLayout h = new LinearLayout(this);
        h.setOrientation(LinearLayout.HORIZONTAL);
        h.setGravity(Gravity.CENTER_VERTICAL);
        h.setPadding(0, 0, 0, ui.dp(22));

        android.widget.ImageView mark = new android.widget.ImageView(this);
        mark.setImageResource(R.drawable.logo);
        mark.setScaleType(android.widget.ImageView.ScaleType.FIT_CENTER);
        mark.setContentDescription("Remote Control");
        h.addView(mark, new LinearLayout.LayoutParams(ui.dp(56), ui.dp(56)));

        LinearLayout titles = new LinearLayout(this);
        titles.setOrientation(LinearLayout.VERTICAL);
        titles.setPadding(ui.dp(14), 0, 0, 0);
        TextView t = ui.text("Remote Control", 24, Ui.TEXT);
        t.setTypeface(Typeface.DEFAULT_BOLD);
        titles.addView(t);
        titles.addView(ui.text("Удалённый телефон в GitHub Actions", 13, Ui.MUTED));
        h.addView(titles);
        return h;
    }

    LinearLayout card() {
        LinearLayout c = new LinearLayout(this);
        c.setOrientation(LinearLayout.VERTICAL);
        c.setBackground(Ui.round(ui.dp(18), Ui.CARD));
        c.setPadding(ui.dp(16), ui.dp(14), ui.dp(16), ui.dp(16));
        c.setElevation(ui.dp(1));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.bottomMargin = ui.dp(14);
        c.setLayoutParams(lp);
        return c;
    }

    TextView caption(String s) {
        TextView t = ui.text(s, 11, Ui.MUTED);
        t.setLetterSpacing(0.12f);
        t.setTypeface(Typeface.DEFAULT_BOLD);
        t.setPadding(ui.dp(2), 0, 0, ui.dp(10));
        return t;
    }

    View space(int w) {
        View v = new View(this);
        v.setLayoutParams(new LinearLayout.LayoutParams(w, 1));
        return v;
    }

    EditText field(String hint, String value, int type) {
        EditText e = new EditText(this);
        e.setHint(hint);
        e.setText(value);
        e.setInputType(type);
        e.setTextSize(15);
        e.setSingleLine(true);
        e.setTextColor(Ui.TEXT);
        e.setHintTextColor(Ui.MUTED);
        e.setTypeface(Typeface.MONOSPACE);
        e.setBackground(Ui.round(ui.dp(12), Ui.FIELD));
        e.setPadding(ui.dp(14), ui.dp(12), ui.dp(14), ui.dp(12));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.bottomMargin = ui.dp(10);
        e.setLayoutParams(lp);
        return e;
    }

    TextView chip(String text) {
        TextView t = ui.text(text, 12, Ui.ACCENT);
        t.setTypeface(Typeface.DEFAULT_BOLD);
        t.setGravity(Gravity.CENTER);
        t.setPadding(ui.dp(12), ui.dp(8), ui.dp(12), ui.dp(8));
        t.setBackground(ui.pressable(ui.dp(20), 0x143550F4, 0x223550F4));
        t.setOnClickListener(v -> slot(t));
        return t;
    }

    /** Highlights the chosen chip and prefills the port. */
    void slot(TextView chosen) {
        for (TextView c : new TextView[]{slotA, slotB}) {
            if (c == null) continue;
            boolean on = c == chosen;
            c.setTextColor(on ? Color.WHITE : Ui.ACCENT);
            c.setBackground(ui.pressable(ui.dp(20), on ? Ui.ACCENT : 0x143550F4, 0x223550F4));
        }
        if (chosen == slotA) port.setText("42118");
        if (chosen == slotB) port.setText("56164");
    }

    void pick(int idx) {
        qSel = idx;
        for (int i = 0; i < qrow.getChildCount(); i++) {
            TextView c = (TextView) qrow.getChildAt(i);
            boolean on = i == idx;
            c.setTextColor(on ? Color.WHITE : 0xFFAAB2FF);
            c.setBackground(ui.pressable(ui.dp(14), on ? Ui.ACCENT : 0x1A3550F4, 0x333550F4));
        }
        qhint.setText(QHINT[idx]);
    }

    void label() {
        detailValue.setText((30 + detail.getProgress()) + "%");
    }

    void connect() {
        String h = host.getText().toString().trim();
        String p = port.getText().toString().trim();
        if (h.isEmpty() || p.isEmpty()) return;
        int jq = 30 + detail.getProgress();
        prefs.edit().putString("host", h).putString("port", p)
                .putInt("q", qSel).putInt("jq", jq).putBoolean("audio", audio.isChecked()).apply();
        Intent i = new Intent(this, MirrorActivity.class);
        i.putExtra("host", h).putExtra("port", Integer.parseInt(p))
                .putExtra("q", qSel).putExtra("jq", jq).putExtra("audio", audio.isChecked())
                .putExtra("fps", getPreferences(0).getInt("fps", 0));
        startActivity(i);
    }
}

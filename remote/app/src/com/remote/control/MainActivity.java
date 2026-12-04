package com.remote.control;

import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.Typeface;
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

    static final String[] MBPS = {"1", "2", "4", "6", "8", "12"};
    static final int[] MBPS_VAL = {1_000_000, 2_000_000, 4_000_000, 6_000_000, 8_000_000, 12_000_000};

    SharedPreferences prefs;
    Ui ui;
    EditText host, port;
    SeekBar bitrate;
    TextView bitrateValue;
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
            root.setPadding(pad, ui.dp(28), pad, ui.dp(28) + bottom);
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
        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(Gravity.CENTER_VERTICAL);
        TextView lab = ui.text("Битрейт видео", 14, Ui.TEXT);
        row.addView(lab, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        bitrateValue = ui.text("", 14, Ui.ACCENT);
        bitrateValue.setTypeface(Typeface.DEFAULT_BOLD);
        row.addView(bitrateValue);
        q.addView(row);

        bitrate = new SeekBar(this);
        bitrate.setMax(MBPS.length - 1);
        bitrate.setProgress(prefs.getInt("br", 2));
        bitrate.setPadding(0, ui.dp(6), 0, ui.dp(2));
        bitrate.getProgressDrawable().setTint(Ui.ACCENT);
        bitrate.getThumb().setTint(Ui.ACCENT);
        bitrate.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener() {
            public void onProgressChanged(SeekBar s, int p, boolean u) { label(); }
            public void onStartTrackingTouch(SeekBar s) { }
            public void onStopTrackingTouch(SeekBar s) { }
        });
        q.addView(bitrate);

        LinearLayout arow = new LinearLayout(this);
        arow.setOrientation(LinearLayout.HORIZONTAL);
        arow.setGravity(Gravity.CENTER_VERTICAL);
        arow.setPadding(0, ui.dp(10), 0, 0);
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

        TextView hint = ui.text("Адрес и порт выдаёт сессия в GitHub Actions. Управление: тап, свайп, "
                + "мультитач; кнопки Back / Home / Меню — на панели снизу. Если сессии нет, "
                + "приложение само повторяет подключение.", 12, Ui.MUTED);
        hint.setLineSpacing(ui.dp(3), 1f);
        hint.setPadding(ui.dp(2), ui.dp(16), ui.dp(2), 0);
        root.addView(hint);

        setContentView(scroll);
        slot(null);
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

    void label() {
        bitrateValue.setText(MBPS[bitrate.getProgress()] + " Мбит/с");
    }

    void connect() {
        String h = host.getText().toString().trim();
        String p = port.getText().toString().trim();
        if (h.isEmpty() || p.isEmpty()) return;
        int br = MBPS_VAL[bitrate.getProgress()];
        prefs.edit().putString("host", h).putString("port", p)
                .putInt("br", bitrate.getProgress()).putBoolean("audio", audio.isChecked()).apply();
        Intent i = new Intent(this, MirrorActivity.class);
        i.putExtra("host", h).putExtra("port", Integer.parseInt(p))
                .putExtra("br", br).putExtra("audio", audio.isChecked());
        startActivity(i);
    }
}

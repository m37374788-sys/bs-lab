package com.bsmod.rc;

import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.os.Bundle;
import android.text.InputType;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.CheckBox;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.SeekBar;
import android.widget.TextView;

public class MainActivity extends Activity {

    static final String[] MBPS = {"1", "2", "4", "6", "8", "12"};
    static final int[] MBPS_VAL = {1_000_000, 2_000_000, 4_000_000, 6_000_000, 8_000_000, 12_000_000};

    SharedPreferences prefs;
    EditText host, port;
    SeekBar bitrate;
    TextView bitrateLabel;
    CheckBox audio;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        prefs = getSharedPreferences("cfg", MODE_PRIVATE);

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(Color.parseColor("#111318"));
        int pad = dp(20);
        root.setPadding(pad, pad, pad, pad);

        TextView title = new TextView(this);
        title.setText("BS Remote");
        title.setTextColor(Color.WHITE);
        title.setTextSize(26);
        root.addView(title);

        TextView sub = new TextView(this);
        sub.setText("Подключение к удалённому телефону");
        sub.setTextColor(Color.parseColor("#8b93a7"));
        sub.setTextSize(14);
        sub.setPadding(0, dp(4), 0, dp(20));
        root.addView(sub);

        host = field("Хост", prefs.getString("host", "weak-elm.boxd.sh"), InputType.TYPE_TEXT_VARIATION_URI);
        root.addView(host);
        port = field("Порт", prefs.getString("port", "42118"), InputType.TYPE_CLASS_NUMBER);
        root.addView(port);

        bitrateLabel = new TextView(this);
        bitrateLabel.setTextColor(Color.WHITE);
        bitrateLabel.setTextSize(14);
        bitrateLabel.setPadding(0, dp(16), 0, dp(4));
        root.addView(bitrateLabel);

        bitrate = new SeekBar(this);
        bitrate.setMax(MBPS.length - 1);
        int saved = prefs.getInt("br", 2);
        bitrate.setProgress(saved);
        bitrate.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener() {
            public void onProgressChanged(SeekBar s, int p, boolean u) { label(); }
            public void onStartTrackingTouch(SeekBar s) { }
            public void onStopTrackingTouch(SeekBar s) { }
        });
        root.addView(bitrate);
        label();

        audio = new CheckBox(this);
        audio.setText("Звук");
        audio.setTextColor(Color.WHITE);
        audio.setChecked(prefs.getBoolean("audio", true));
        audio.setPadding(0, dp(8), 0, dp(16));
        root.addView(audio);

        Button go = new Button(this);
        go.setText("Подключиться");
        go.setOnClickListener(v -> connect());
        root.addView(go);

        TextView hint = new TextView(this);
        hint.setText("Хост и порт выдаёт сессия в GitHub Actions. Управление: тапы, свайпы, "
                + "мультитач; кнопки Back/Home на панели во время игры.");
        hint.setTextColor(Color.parseColor("#6f7688"));
        hint.setTextSize(12);
        hint.setPadding(0, dp(18), 0, 0);
        root.addView(hint);

        setContentView(root);
    }

    void label() {
        bitrateLabel.setText("Битрейт: " + MBPS[bitrate.getProgress()] + " Мбит/с");
    }

    EditText field(String hint, String value, int type) {
        EditText e = new EditText(this);
        e.setHint(hint);
        e.setText(value);
        e.setInputType(type);
        e.setTextColor(Color.WHITE);
        e.setHintTextColor(Color.parseColor("#6f7688"));
        e.setBackgroundColor(Color.parseColor("#1d2029"));
        e.setPadding(dp(12), dp(10), dp(12), dp(10));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.bottomMargin = dp(8);
        e.setLayoutParams(lp);
        return e;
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

    int dp(int v) {
        return Math.round(getResources().getDisplayMetrics().density * v);
    }
}

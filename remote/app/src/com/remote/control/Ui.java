package com.remote.control;

import android.content.Context;
import android.content.res.ColorStateList;
import android.graphics.Color;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.view.View;
import android.view.Window;
import android.widget.TextView;

/** Small styling helpers: the app is built without resources, so every shape is code. */
public final class Ui {

    public static final int BG = Color.parseColor("#F4F5F8");
    public static final int CARD = Color.WHITE;
    public static final int FIELD = Color.parseColor("#EEF0F4");
    public static final int TEXT = Color.parseColor("#0E1116");
    public static final int MUTED = Color.parseColor("#6B7280");
    public static final int LINE = Color.parseColor("#E3E6EC");
    public static final int ACCENT = Color.parseColor("#3550F4");
    public static final int ACCENT_DARK = Color.parseColor("#2740D8");
    public static final int OK = Color.parseColor("#16A34A");
    public static final int WARN = Color.parseColor("#DC2626");

    private final Context ctx;

    public Ui(Context c) {
        ctx = c;
    }

    public int dp(float v) {
        return Math.round(ctx.getResources().getDisplayMetrics().density * v);
    }

    public static GradientDrawable round(float r, int fill) {
        GradientDrawable d = new GradientDrawable();
        d.setShape(GradientDrawable.RECTANGLE);
        d.setCornerRadius(r);
        d.setColor(fill);
        return d;
    }

    public static GradientDrawable roundStroke(float r, int fill, int stroke, float w) {
        GradientDrawable d = round(r, fill);
        d.setStroke(Math.max(1, Math.round(w)), stroke);
        return d;
    }

    /** Rounded background with a touch ripple on top. */
    public Drawable pressable(float radiusDp, int fill, int ripple) {
        GradientDrawable base = round(radiusDp, fill);
        return new RippleDrawable(ColorStateList.valueOf(ripple), base, null);
    }

    public TextView text(String s, float sizeSp, int color) {
        TextView t = new TextView(ctx);
        t.setText(s);
        t.setTextSize(sizeSp);
        t.setTextColor(color);
        return t;
    }

    public void statusBar(Window w, boolean light) {
        w.setStatusBarColor(light ? BG : Color.BLACK);
        w.setNavigationBarColor(light ? BG : Color.BLACK);
        if (light) {
            // dark icons on a light bar
            w.getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR);
        }
    }

    public void tint(View v, int color) {
        if (v.getBackground() != null) v.getBackground().setTint(color);
    }
}

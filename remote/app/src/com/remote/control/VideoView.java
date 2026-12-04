package com.remote.control;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Rect;
import android.view.View;

/** Draws the newest decoded bitmap, aspect fit, black bars. */
public class VideoView extends View {

    Bitmap frame;
    final Paint paint = new Paint(Paint.FILTER_BITMAP_FLAG);
    final Rect dst = new Rect();
    int sw = 1280, sh = 720;
    int shown;

    public VideoView(Context c) {
        super(c);
        setBackgroundColor(Color.BLACK);
    }

    public void setStream(int w, int h) {
        sw = Math.max(1, w);
        sh = Math.max(1, h);
    }

    public int shown() {
        return shown;
    }

    public void push(Bitmap b) {
        Bitmap old;
        synchronized (this) {
            old = frame;
            frame = b;
            shown++;
        }
        if (old != null && old != b) old.recycle();
        postInvalidateOnAnimation();
    }

    @Override
    protected void onDraw(Canvas c) {
        Bitmap b;
        synchronized (this) {
            b = frame;
        }
        if (b == null || b.isRecycled()) return;
        float s = Math.min((float) getWidth() / sw, (float) getHeight() / sh);
        float w = sw * s, h = sh * s;
        float ox = (getWidth() - w) / 2f, oy = (getHeight() - h) / 2f;
        dst.set((int) ox, (int) oy, (int) (ox + w), (int) (oy + h));
        c.drawBitmap(b, null, dst, paint);
    }

    @Override
    protected void onSizeChanged(int w, int h, int ow, int oh) {
        super.onSizeChanged(w, h, ow, oh);
        postInvalidateOnAnimation();
    }
}

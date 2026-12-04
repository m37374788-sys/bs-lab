package com.remote.control;

import android.content.Context;
import android.util.Log;
import android.view.Surface;
import android.view.SurfaceHolder;
import android.view.SurfaceView;
import android.widget.FrameLayout;

/**
 * Aspect-fit SurfaceView for the H.264 path: the decoder renders straight into
 * the surface, the phone only composites. No YUV/Bitmap conversion on the CPU.
 */
public class VideoSurface extends SurfaceView implements SurfaceHolder.Callback {

    public interface Ready {
        void surfaceReady(Surface s);
    }

    public interface Size {
        void videoSize(int w, int h);
    }

    int sw = 1280, sh = 720;
    Ready ready;
    Size sizeCb;

    public VideoSurface(Context c) {
        super(c);
        getHolder().addCallback(this);
        getHolder().setFormat(android.graphics.PixelFormat.RGBA_8888);
    }

    public void onReady(Ready r) {
        ready = r;
    }

    public void onSize(Size s) {
        sizeCb = s;
    }

    public void setStream(int w, int h) {
        sw = Math.max(2, w);
        sh = Math.max(2, h);
        requestLayout();
    }

    @Override
    public void surfaceCreated(SurfaceHolder h) {
        Log.i("BSagent", "surface created");
        if (ready != null) ready.surfaceReady(h.getSurface());
    }

    @Override
    public void surfaceChanged(SurfaceHolder h, int f, int w, int hh) { }

    @Override
    public void surfaceDestroyed(SurfaceHolder h) { }

    @Override
    protected void onMeasure(int wSpec, int hSpec) {
        // keep the stream aspect inside the parent box so nothing is stretched
        int aw = MeasureSpec.getSize(wSpec), ah = MeasureSpec.getSize(hSpec);
        float s = Math.min((float) aw / sw, (float) ah / sh);
        setMeasuredDimension(Math.max(1, Math.round(sw * s)), Math.max(1, Math.round(sh * s)));
    }

    @Override
    protected void onSizeChanged(int w, int h, int ow, int oh) {
        super.onSizeChanged(w, h, ow, oh);
        setX((getParentWidth() - w) / 2f);
        setY((getParentHeight() - h) / 2f);
        if (sizeCb != null) sizeCb.videoSize(w, h);
    }

    int getParentWidth() {
        return getParent() == null ? getWidth() : ((FrameLayout.LayoutParams) getLayoutParams()).width == -1
                ? getRootView().getWidth() : getWidth();
    }

    int getParentHeight() {
        return getParent() == null ? getHeight() : getRootView().getHeight();
    }
}

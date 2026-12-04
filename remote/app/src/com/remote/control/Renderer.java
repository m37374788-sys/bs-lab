package com.remote.control;

import android.graphics.SurfaceTexture;
import android.opengl.EGL14;
import android.opengl.EGLConfig;
import android.opengl.EGLContext;
import android.opengl.EGLDisplay;
import android.opengl.EGLSurface;
import android.opengl.GLES11Ext;
import android.opengl.GLES20;
import android.opengl.Matrix;
import android.os.Handler;
import android.os.HandlerThread;
import android.util.Log;
import android.view.Surface;

import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.FloatBuffer;

/**
 * Decoded frames go into a SurfaceTexture; this draws them onto whatever window
 * surface is currently attached. The activity may sit in the background while
 * the game runs on the remote display, so decoding keeps going with no window.
 */
public class Renderer implements SurfaceTexture.OnFrameAvailableListener {

    static final String TAG = "BSagent";

    static final int FLOAT = 4;
    static final int VERT = FLOAT * 4;
    static final int TEX = FLOAT * 2;
    static final int TRI = FLOAT * 6;

    final HandlerThread thread = new HandlerThread("gl");
    Handler gl;

    EGLDisplay egl;
    EGLConfig cfg;
    EGLContext ctx;
    EGLSurface pbuffer;
    EGLSurface window;
    int vw = 1, vh = 1;

    int tex = 0;
    SurfaceTexture st;
    Surface decodeSurface;

    int prog;
    int aPos, aTex, uTex, uScale, uMatrix;
    FloatBuffer quad;
    FloatBuffer uv;
    final float[] mtx = new float[16];

    volatile int streamW = 1280, streamH = 720;

    public Renderer() {
        thread.start();
        gl = new Handler(thread.getLooper());
    }

    public Surface begin() {
        final Object done = new Object();
        gl.post(() -> {
            try {
                init();
            } catch (Throwable t) {
                Log.e(TAG, "gl init", t);
            }
            synchronized (done) {
                done.notify();
            }
        });
        synchronized (done) {
            try {
                done.wait(4000);
            } catch (InterruptedException ignored) {
            }
        }
        return decodeSurface;
    }

    void init() {
        egl = EGL14.eglGetDisplay(EGL14.EGL_DEFAULT_DISPLAY);
        int[] v = new int[2];
        EGL14.eglInitialize(egl, v, 0, v, 1);
        int[] attr = new int[]{
                EGL14.EGL_RENDERABLE_TYPE, EGL14.EGL_OPENGL_ES2_BIT,
                EGL14.EGL_SURFACE_TYPE, EGL14.EGL_WINDOW_BIT | EGL14.EGL_PBUFFER_BIT,
                EGL14.EGL_RED_SIZE, 8, EGL14.EGL_GREEN_SIZE, 8, EGL14.EGL_BLUE_SIZE, 8,
                EGL14.EGL_NONE};
        EGLConfig[] cfgs = new EGLConfig[1];
        int[] n = new int[1];
        EGL14.eglChooseConfig(egl, attr, 0, cfgs, 0, 1, n, 0);
        cfg = cfgs[0];
        ctx = EGL14.eglCreateContext(egl, cfg, EGL14.EGL_NO_CONTEXT,
                new int[]{EGL14.EGL_CONTEXT_CLIENT_VERSION, 2, EGL14.EGL_NONE}, 0);
        pbuffer = EGL14.eglCreatePbufferSurface(egl, cfg,
                new int[]{EGL14.EGL_WIDTH, 1, EGL14.EGL_HEIGHT, 1, EGL14.EGL_NONE}, 0);
        EGL14.eglMakeCurrent(egl, pbuffer, pbuffer, ctx);

        int[] t = new int[1];
        GLES20.glGenTextures(1, t, 0);
        tex = t[0];
        GLES20.glBindTexture(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, tex);
        GLES20.glTexParameterf(GLES11Ext.GL_TEXTURE_EXTERNAL_OES,
                GLES20.GL_TEXTURE_MIN_FILTER, GLES20.GL_LINEAR);
        GLES20.glTexParameterf(GLES11Ext.GL_TEXTURE_EXTERNAL_OES,
                GLES20.GL_TEXTURE_MAG_FILTER, GLES20.GL_LINEAR);
        GLES20.glTexParameteri(GLES11Ext.GL_TEXTURE_EXTERNAL_OES,
                GLES20.GL_TEXTURE_WRAP_S, GLES20.GL_CLAMP_TO_EDGE);
        GLES20.glTexParameteri(GLES11Ext.GL_TEXTURE_EXTERNAL_OES,
                GLES20.GL_TEXTURE_WRAP_T, GLES20.GL_CLAMP_TO_EDGE);

        st = new SurfaceTexture(tex);
        st.setOnFrameAvailableListener(this);
        decodeSurface = new Surface(st);

        String vs = "attribute vec4 p; attribute vec2 t; uniform vec2 s; uniform mat4 m;"
                + "varying vec2 v;"
                + "void main(){ v = (m * vec4(t,0.,1.)).xy; gl_Position = vec4(p.xy * s, 0., 1.); }";
        String fs = "#extension GL_OES_EGL_image_external : require\n"
                + "precision mediump float; uniform samplerExternalOES u; varying vec2 v;"
                + "void main(){ gl_FragColor = texture2D(u, v); }";
        int vsh = GLES20.glCreateShader(GLES20.GL_VERTEX_SHADER);
        GLES20.glShaderSource(vsh, vs);
        GLES20.glCompileShader(vsh);
        int fsh = GLES20.glCreateShader(GLES20.GL_FRAGMENT_SHADER);
        GLES20.glShaderSource(fsh, fs);
        GLES20.glCompileShader(fsh);
        prog = GLES20.glCreateProgram();
        GLES20.glAttachShader(prog, vsh);
        GLES20.glAttachShader(prog, fsh);
        GLES20.glLinkProgram(prog);
        aPos = GLES20.glGetAttribLocation(prog, "p");
        aTex = GLES20.glGetAttribLocation(prog, "t");
        uTex = GLES20.glGetUniformLocation(prog, "u");
        uScale = GLES20.glGetUniformLocation(prog, "s");
        uMatrix = GLES20.glGetUniformLocation(prog, "m");
        int[] link = new int[1];
        GLES20.glGetProgramiv(prog, GLES20.GL_LINK_STATUS, link, 0);
        Log.i(TAG, "program " + link[0] + " err " + GLES20.glGetError()
                + " at " + aPos + "/" + aTex + "/" + uScale + "/" + uMatrix);

        quad = floats(new float[]{-1, -1, 1, -1, -1, 1, 1, 1});
        uv = floats(new float[]{0, 1, 1, 1, 0, 0, 1, 0});
        Log.i(TAG, "gl ready");
    }

    static FloatBuffer floats(float[] a) {
        FloatBuffer b = ByteBuffer.allocateDirect(a.length * FLOAT).order(ByteOrder.nativeOrder())
                .asFloatBuffer();
        b.put(a).position(0);
        return b;
    }

    public void setStream(int w, int h) {
        streamW = w;
        streamH = h;
    }

    public void attach(final Surface s, final int w, final int h) {
        attach(s, w, h, 0);
    }

    void attach(final Surface s, final int w, final int h, final int tries) {
        gl.post(() -> {
            if (s == null || !s.isValid()) {
                if (tries < 20) gl.postDelayed(() -> attach(s, w, h, tries + 1), 50);
                else Log.w(TAG, "surface never became valid");
                return;
            }
            vw = Math.max(1, w);
            vh = Math.max(1, h);
            if (window != null) {
                EGL14.eglDestroySurface(egl, window);
                window = null;
            }
            int[] attr = new int[]{EGL14.EGL_NONE};
            try {
                window = EGL14.eglCreateWindowSurface(egl, cfg, s, attr, 0);
            } catch (Throwable t) {
                Log.w(TAG, "window surface " + tries, t);
                window = null;
                if (tries < 20) gl.postDelayed(() -> attach(s, w, h, tries + 1), 50);
                return;
            }
            EGL14.eglMakeCurrent(egl, window, window, ctx);
            GLES20.glViewport(0, 0, vw, vh);
            draw();
        });
    }

    public void detach() {
        gl.post(() -> {
            if (window != null) {
                EGL14.eglDestroySurface(egl, window);
                window = null;
            }
            EGL14.eglMakeCurrent(egl, pbuffer, pbuffer, ctx);
        });
    }

    @Override
    public void onFrameAvailable(SurfaceTexture s) {
        gl.post(this::draw);
    }

    int drawn;

    void draw() {
        if (st == null) return;
        try {
            st.updateTexImage();
            if (window == null) {
                if (++drawn % 30 == 0) Log.i(TAG, "no window, dropped " + drawn);
                return;
            }
            if (!EGL14.eglMakeCurrent(egl, window, window, ctx)) {
                Log.w(TAG, "makeCurrent failed " + EGL14.eglGetError());
                return;
            }
            st.getTransformMatrix(mtx);
            GLES20.glViewport(0, 0, vw, vh);
            GLES20.glClearColor(0, 0, 0, 1);
            GLES20.glClear(GLES20.GL_COLOR_BUFFER_BIT);
            GLES20.glUseProgram(prog);
            float sx = 1, sy = 1;
            if (streamW * vh > streamH * vw) {
                sy = (float) (streamH * vw) / (streamW * vh);
            } else {
                sx = (float) (streamW * vh) / (streamH * vw);
            }
            GLES20.glUniform2f(uScale, sx, sy);
            GLES20.glUniformMatrix4fv(uMatrix, 1, false, mtx, 0);
            GLES20.glUniform1i(uTex, 0);
            GLES20.glActiveTexture(GLES20.GL_TEXTURE0);
            GLES20.glBindTexture(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, tex);
            GLES20.glEnableVertexAttribArray(aPos);
            GLES20.glVertexAttribPointer(aPos, 2, GLES20.GL_FLOAT, false, 0, quad);
            GLES20.glEnableVertexAttribArray(aTex);
            GLES20.glVertexAttribPointer(aTex, 2, GLES20.GL_FLOAT, false, 0, uv);
            GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP, 0, 4);
            GLES20.glDisableVertexAttribArray(aPos);
            GLES20.glDisableVertexAttribArray(aTex);
            EGL14.eglSwapBuffers(egl, window);
            if (++drawn % 30 == 0) Log.i(TAG, "drawn " + drawn + " err " + GLES20.glGetError());
        } catch (Throwable t) {
            Log.w(TAG, "draw", t);
        }
    }

    /** aspect-fit rectangle of the stream inside the view */
    public float[] fit(int w, int h) {
        float s = Math.min((float) w / streamW, (float) h / streamH);
        float dw = streamW * s, dh = streamH * s;
        return new float[]{(w - dw) / 2f, (h - dh) / 2f, s};
    }

    public void release() {
        if (gl == null) return;
        gl.post(() -> {
            try {
                if (decodeSurface != null) decodeSurface.release();
                if (st != null) st.release();
            } catch (Throwable ignored) {
            }
            try {
                if (window != null) EGL14.eglDestroySurface(egl, window);
                if (pbuffer != null) EGL14.eglDestroySurface(egl, pbuffer);
                EGL14.eglDestroyContext(egl, ctx);
                EGL14.eglTerminate(egl);
            } catch (Throwable ignored) {
            }
        });
        thread.quitSafely();
    }
}

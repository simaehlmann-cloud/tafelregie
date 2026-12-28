package de.wisdompeak.tafelregie.display;

import android.app.Activity;
import android.app.Presentation;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.RadialGradient;
import android.graphics.Shader;
import android.graphics.drawable.Drawable;
import android.hardware.display.DisplayManager;
import android.net.Uri;
import android.os.Bundle;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyPermanentlyInvalidatedException;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import android.view.Display;
import android.view.WindowManager;
import android.widget.ImageView;

import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import org.apache.cordova.CallbackContext;
import org.apache.cordova.CordovaPlugin;
import org.apache.cordova.PluginResult;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.File;
import java.io.IOException;
import java.io.OutputStream;
import java.security.GeneralSecurityException;
import java.security.Key;
import java.security.KeyStore;
import java.security.SecureRandom;
import java.util.Arrays;

import javax.crypto.AEADBadTagException;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.spec.GCMParameterSpec;

/** Versuch: zeigt fertige Bilder über android.app.Presentation auf einem zweiten Bildschirm. */
public class TafelRegieDisplay extends CordovaPlugin {
    private static final int SAVE = 7301;
    private static final String KEYSTORE = "AndroidKeyStore", ALIAS = "tafelregie_stunden";
    private static final int NEUTRAL = Color.rgb(29, 66, 55);
    private ClassScreen screen;
    private CallbackContext events;
    private int last;
    private CallbackContext saving;
    private byte[] document;

    // Reste einer abgebrochenen Aufnahme beim Start entfernen.
    @Override protected void pluginInitialize() { cordova.getThreadPool().execute(this::forgetPhotos); }

    @Override
    public boolean execute(String action, JSONArray args, CallbackContext cb) throws JSONException {
        switch (action) {
            case "connect":
                cordova.getActivity().runOnUiThread(() -> connect(cb));
                return true;
            case "frame": {
                final int seq = args.getInt(1);
                final byte[] jpeg = Base64.decode(args.getString(0), Base64.DEFAULT);
                final Bitmap bmp = BitmapFactory.decodeByteArray(jpeg, 0, jpeg.length);
                cordova.getActivity().runOnUiThread(() -> show(bmp, seq));
                break;
            }
            case "laser": {
                final float x = (float) args.getDouble(0), y = (float) args.getDouble(1);
                cordova.getActivity().runOnUiThread(() -> { if (screen != null) screen.image.laser(x, y); });
                break;
            }
            case "neutral": {
                final int seq = args.getInt(0);
                cordova.getActivity().runOnUiThread(() -> show(null, seq));
                break;
            }
            case "save":
                save(args.getString(0), Base64.decode(args.getString(1), Base64.DEFAULT), cb);
                return true;
            case "forgetPhotos":
                cordova.getThreadPool().execute(this::forgetPhotos);
                break;
            case "key": {
                final boolean reset = args.getBoolean(0);
                cordova.getThreadPool().execute(() -> key(reset, cb));
                return true;
            }
            case "fullscreen": {
                final boolean on = args.getBoolean(0);
                cordova.getActivity().runOnUiThread(() -> fullscreen(on));
                break;
            }
            case "close":
                cordova.getActivity().runOnUiThread(() -> { events = null; dismiss(); });
                break;
            default:
                return false;
        }
        cb.success();
        return true;
    }

    /* Schlüssel für gespeicherte Stunden: 32 Zufallsbytes, abgelegt nur in einer Fassung, die ein Schlüssel aus dem
       Android Keystore verschlüsselt. Der verlässt das Gerät nicht. Ein neuer Schlüssel macht alte Stunden unlesbar,
       deshalb entsteht er nur beim ersten Mal oder auf ausdrücklichen Wunsch, nie nach einem Fehler. */
    private synchronized void key(boolean reset, CallbackContext cb) {
        byte[] plain = null;
        try {
            SharedPreferences prefs = cordova.getActivity().getSharedPreferences("tafelregie_schluessel", Context.MODE_PRIVATE);
            String kept = prefs.getString("stunden", null);
            KeyStore store = KeyStore.getInstance(KEYSTORE);
            store.load(null);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            if (kept != null && !reset) {
                String[] part = kept.split(":");
                Key wrap = store.getKey(ALIAS, null);
                if (wrap == null) { cb.error("lost"); return; }
                cipher.init(Cipher.DECRYPT_MODE, wrap, new GCMParameterSpec(128, Base64.decode(part[0], Base64.NO_WRAP)));
                plain = cipher.doFinal(Base64.decode(part[1], Base64.NO_WRAP));
                cb.success("ok:" + Base64.encodeToString(plain, Base64.NO_WRAP));
                return;
            }
            KeyGenerator maker = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, KEYSTORE);
            maker.init(new KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).setKeySize(256).build());
            cipher.init(Cipher.ENCRYPT_MODE, maker.generateKey());
            plain = new byte[32];
            new SecureRandom().nextBytes(plain);
            String wrapped = Base64.encodeToString(cipher.getIV(), Base64.NO_WRAP) + ":" + Base64.encodeToString(cipher.doFinal(plain), Base64.NO_WRAP);
            // Erst herausgeben, wenn er sicher abgelegt ist
            if (!prefs.edit().putString("stunden", wrapped).commit()) { cb.error("unavailable"); return; }
            cb.success("new:" + Base64.encodeToString(plain, Base64.NO_WRAP));
        } catch (KeyPermanentlyInvalidatedException | AEADBadTagException e) {
            cb.error("lost");
        } catch (GeneralSecurityException | IOException | RuntimeException e) {
            cb.error("unavailable");
        } finally {
            if (plain != null) Arrays.fill(plain, (byte) 0);
        }
    }

    // Leisten ausblenden. Wischen vom Rand holt sie kurz zurück.
    private void fullscreen(boolean on) {
        android.view.Window window = cordova.getActivity().getWindow();
        WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(window, window.getDecorView());
        bars.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        if (on) bars.hide(WindowInsetsCompat.Type.systemBars()); else bars.show(WindowInsetsCompat.Type.systemBars());
    }

    private void save(String name, byte[] bytes, CallbackContext cb) {
        if (saving != null) { cb.success("declined"); return; }
        Intent pick = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/pdf").putExtra(Intent.EXTRA_TITLE, name);
        saving = cb;
        document = bytes;
        try {
            cordova.startActivityForResult(this, pick, SAVE);
        } catch (ActivityNotFoundException e) {
            finishSave("none");
        }
    }

    @Override
    public void onActivityResult(int request, int result, Intent data) {
        if (request != SAVE || saving == null) return;
        final Uri uri = result == Activity.RESULT_OK && data != null ? data.getData() : null;
        if (uri == null) { finishSave("declined"); return; }
        cordova.getThreadPool().execute(() -> {
            String state = "none";
            try (OutputStream out = cordova.getActivity().getContentResolver().openOutputStream(uri, "w")) {
                if (out != null) { out.write(document); out.flush(); state = "ok"; }
            } catch (IOException | SecurityException e) { state = "none"; }
            final String done = state;
            cordova.getActivity().runOnUiThread(() -> finishSave(done));
        });
    }

    private void finishSave(String state) {
        CallbackContext cb = saving;
        saving = null;
        document = null;
        if (cb != null) cb.success(state);
    }

    // Cordova legt Kameraaufnahmen als temp*.jpg im Zwischenspeicher ab und räumt sie nicht auf.
    private void forgetPhotos() {
        File[] left = cordova.getActivity().getCacheDir().listFiles((dir, n) -> n.startsWith("temp") && n.endsWith(".jpg"));
        if (left != null) for (File f : left) f.delete();
    }

    private void connect(CallbackContext cb) {
        events = null;
        dismiss();
        events = cb;
        last = 0;
        DisplayManager dm = (DisplayManager) cordova.getActivity().getSystemService(Context.DISPLAY_SERVICE);
        Display[] found = dm.getDisplays(DisplayManager.DISPLAY_CATEGORY_PRESENTATION);
        if (found.length == 0) { tell("nodisplay"); return; }
        try {
            screen = new ClassScreen(cordova.getActivity(), found[0]);
            // Wird auch ausgelöst, wenn der Bildschirm abgezogen wird.
            screen.setOnDismissListener(d -> { if (d == screen) { screen = null; tell("disconnected"); } });
            screen.show();
            tell("connected");
        } catch (WindowManager.InvalidDisplayException e) {
            screen = null;
            tell("nodisplay");
        }
    }

    private void show(Bitmap bmp, int seq) {
        if (screen == null || seq <= last) return;
        last = seq;
        screen.image.setImageBitmap(bmp);
        if (bmp == null) screen.image.laser(-1, -1);
    }

    private void dismiss() {
        ClassScreen old = screen;
        screen = null;
        if (old != null) old.dismiss();
    }

    private void tell(String state) {
        if (events == null) return;
        try {
            PluginResult r = new PluginResult(PluginResult.Status.OK, new JSONObject().put("state", state));
            r.setKeepCallback("connected".equals(state));
            events.sendPluginResult(r);
        } catch (JSONException ignored) { /* kann mit festen Schlüsseln nicht auftreten */ }
    }

    // Hintergrund: sofort neutral, ohne auf die Weboberfläche zu warten.
    @Override public void onPause(boolean multitasking) { if (screen != null) { screen.image.setImageBitmap(null); screen.image.laser(-1, -1); } }
    @Override public void onReset() { events = null; dismiss(); }
    @Override public void onDestroy() { events = null; dismiss(); }

    /** Fertiges Bild, darüber auf Wunsch der Laserpunkt. Lage als Anteil des Bildes, negativ heißt aus. */
    private static final class ClassImage extends ImageView {
        private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private float px = -1, py = -1;
        ClassImage(Context context) { super(context); }
        void laser(float x, float y) { px = x; py = y; invalidate(); }
        @Override protected void onDraw(Canvas canvas) {
            super.onDraw(canvas);
            Drawable d = getDrawable();
            if (px < 0 || d == null || d.getIntrinsicWidth() <= 0) return;
            float k = Math.min(getWidth() / (float) d.getIntrinsicWidth(), getHeight() / (float) d.getIntrinsicHeight());
            float x = getWidth() / 2f + (px - 0.5f) * d.getIntrinsicWidth() * k, y = getHeight() / 2f + (py - 0.5f) * d.getIntrinsicHeight() * k;
            float r = Math.min(getWidth(), getHeight()) * 0.025f;
            if (r <= 0) return;
            paint.setShader(new RadialGradient(x, y, r, new int[]{Color.WHITE, 0xffff1f1f, 0xffff1f1f, 0x55ff1f1f, 0x00ff1f1f}, new float[]{0.15f, 0.35f, 0.62f, 0.78f, 1f}, Shader.TileMode.CLAMP));
            canvas.drawCircle(x, y, r, paint);
        }
    }

    private static final class ClassScreen extends Presentation {
        final ClassImage image;
        ClassScreen(Context context, Display display) { super(context, display); image = new ClassImage(getContext()); }
        @Override protected void onCreate(Bundle state) {
            super.onCreate(state);
            image.setBackgroundColor(NEUTRAL);
            image.setScaleType(ImageView.ScaleType.FIT_CENTER);
            setContentView(image);
        }
    }
}

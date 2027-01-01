package cn.zhakawang.neon;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.util.Log;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.window.OnBackInvokedDispatcher;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.Collections;

/** Offline portrait game. Only packaged resources can be served to the renderer. */
public final class GameActivity extends Activity {
    private static final String TAG = "ZhakaNeon";
    private static final String HOST = "appassets.androidplatform.net";
    private static final String START = "https://" + HOST + "/index.html";
    private WebView game;

    @Override @SuppressLint("SetJavaScriptEnabled")
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        game = new WebView(this);
        game.setBackgroundColor(Color.rgb(9, 35, 52));
        game.setOverScrollMode(View.OVER_SCROLL_NEVER);
        game.setHorizontalScrollBarEnabled(false);
        game.setVerticalScrollBarEnabled(false);
        game.setHapticFeedbackEnabled(false);
        game.setLongClickable(false);
        game.setOnLongClickListener(v -> true);
        WebSettings settings = game.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(false);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setBlockNetworkLoads(true);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setSupportMultipleWindows(false);
        settings.setTextZoom(100);
        settings.setSupportZoom(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setMediaPlaybackRequiresUserGesture(false);
        game.addJavascriptInterface(new GameDevice(), "GameDevice");
        game.setWebViewClient(new LocalContent());
        game.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onConsoleMessage(ConsoleMessage m) {
                if (m.messageLevel() == ConsoleMessage.MessageLevel.ERROR ||
                    m.messageLevel() == ConsoleMessage.MessageLevel.WARNING) {
                    Log.w(TAG, "WebView line " + m.lineNumber() + " " + m.message());
                }
                return true;
            }
        });
        setContentView(game);
        immersive();
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::handleBack);
        }
        game.loadUrl(START);
    }

    private final class LocalContent extends WebViewClient {
        @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
            return !START.equals(req.getUrl().toString());
        }

        @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
            Uri uri = req.getUrl();
            String path = uri.getPath();
            if (!"https".equals(uri.getScheme()) || !HOST.equals(uri.getHost()) ||
                !"GET".equals(req.getMethod()) || !"/index.html".equals(path)) {
                return denied();
            }
            String mime = "text/html";
            try {
                InputStream stream = getAssets().open(path.substring(1));
                return new WebResourceResponse(mime, mime.startsWith("text/") ? "UTF-8" : null, stream);
            } catch (IOException e) {
                Log.e(TAG, "Missing asset " + path, e);
                return denied();
            }
        }

        private WebResourceResponse denied() {
            return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found",
                Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
        }
    }

    private final class GameDevice {
        private final android.content.SharedPreferences notebook =
            GameActivity.this.getSharedPreferences("neon", MODE_PRIVATE);

        @JavascriptInterface public String readSave() {
            return notebook.getString("game", null);
        }

        @JavascriptInterface public boolean writeSave(String json) {
            if (json == null || json.length() > 524288 || !json.startsWith("{") || !json.endsWith("}")) {
                return false;
            }
            return notebook.edit().putString("game", json).commit();
        }

        @JavascriptInterface @SuppressWarnings("deprecation")
        public void pulse(int millis) {
            if (millis < 1 || millis > 60) return;
            Vibrator motor;
            if (Build.VERSION.SDK_INT >= 31) {
                VibratorManager service = getSystemService(VibratorManager.class);
                motor = service == null ? null : service.getDefaultVibrator();
            } else {
                motor = getSystemService(Vibrator.class);
            }
            if (motor != null && motor.hasVibrator()) {
                motor.vibrate(VibrationEffect.createOneShot(millis, VibrationEffect.DEFAULT_AMPLITUDE));
            }
        }
    }

    @SuppressWarnings("deprecation")
    private void immersive() {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) {
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                c.hide(WindowInsets.Type.systemBars());
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY |
                View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION |
                View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_STABLE |
                View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }

    @Override public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused) immersive();
    }

    private void handleBack() {
        game.evaluateJavascript("!!(window.gameBack && window.gameBack())", taken -> {
            if (!"true".equals(taken)) moveTaskToBack(true);
        });
    }

    @Override @SuppressWarnings("deprecation") public void onBackPressed() { handleBack(); }
    @Override protected void onPause() {
        game.evaluateJavascript("window.gameSuspend && window.gameSuspend(true)", null);
        game.onPause();
        super.onPause();
    }
    @Override protected void onResume() {
        super.onResume();
        game.onResume();
        game.evaluateJavascript("window.gameSuspend && window.gameSuspend(false)", null);
        immersive();
    }
    @Override protected void onDestroy() {
        game.removeJavascriptInterface("GameDevice");
        game.destroy();
        super.onDestroy();
    }
}

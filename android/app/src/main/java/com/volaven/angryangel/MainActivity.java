package com.volaven.angryangel;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.JavascriptInterface;
import android.webkit.MimeTypeMap;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public final class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final int EXPORT = 20;
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private WebView browser;
    private String pendingExport;

    @Override protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        browser = new WebView(this);
        browser.setBackgroundColor(Color.rgb(23, 30, 44));
        FrameLayout frame = new FrameLayout(this);
        frame.setBackgroundColor(Color.rgb(23, 30, 44));
        frame.addView(browser);
        setContentView(frame);
        frame.setOnApplyWindowInsetsListener((view, insets) -> {
            if (Build.VERSION.SDK_INT >= 28) {
                var cutout = insets.getDisplayCutout();
                if (cutout == null) view.setPadding(0, 0, 0, 0);
                else view.setPadding(cutout.getSafeInsetLeft(), cutout.getSafeInsetTop(),
                        cutout.getSafeInsetRight(), cutout.getSafeInsetBottom());
            }
            return insets;
        });
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(0, this::goBack);
        }
        WebSettings settings = browser.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        settings.setTextZoom(100);
        // Only packaged HTML is ever loaded in the bridge-enabled WebView.
        browser.setWebViewClient(new Assets());
        browser.setWebChromeClient(new WebChromeClient()); // native confirm dialogs
        browser.addJavascriptInterface(new ExportBridge(), "SiyeonExport");
        browser.loadUrl("https://" + HOST + "/index.html");
    }

    @Override public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (!focused) return;
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            var controller = getWindow().getInsetsController();
            if (controller != null) {
                controller.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                controller.hide(WindowInsets.Type.systemBars());
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
        }
    }

    // API 26–32 compatibility. Newer systems use OnBackInvokedDispatcher above.
    @android.annotation.SuppressLint("GestureBackNavigation")
    @Override public void onBackPressed() { goBack(); }

    private void goBack() {
        browser.evaluateJavascript(
                "(()=>{const b=document.querySelector('dialog [data-action=zoom-close]')"
                + "||document.querySelector('.cutin [data-action=close]')"
                + "||document.querySelector('[data-action=back]');if(!b)return false;b.click();return true})()",
                handled -> { if (!"true".equals(handled)) moveTaskToBack(true); });
    }

    @Override protected void onPause() {
        browser.onPause();
        super.onPause();
    }

    @Override protected void onResume() {
        super.onResume();
        browser.onResume();
    }

    @Override protected void onDestroy() {
        browser.removeJavascriptInterface("SiyeonExport");
        ((FrameLayout) browser.getParent()).removeView(browser);
        browser.destroy();
        io.shutdown();
        super.onDestroy();
    }

    private void toast(String text) {
        Toast.makeText(this, text, Toast.LENGTH_SHORT).show();
    }

    public final class ExportBridge {
        @JavascriptInterface public void save(String name, String json) {
            if (!"siyeon-study.json".equals(name) && !"siyeon-recovery.json".equals(name)) return;
            runOnUiThread(() -> {
                if (isFinishing() || isDestroyed() || pendingExport != null) return;
                pendingExport = json;
                try {
                    startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT)
                            .addCategory(Intent.CATEGORY_OPENABLE).setType("application/json")
                            .putExtra(Intent.EXTRA_TITLE, name), EXPORT);
                } catch (ActivityNotFoundException e) {
                    pendingExport = null;
                    toast("파일 저장 앱을 열 수 없습니다.");
                }
            });
        }
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request != EXPORT) return;
        String json = pendingExport;
        pendingExport = null;
        if (result != RESULT_OK || data == null || data.getData() == null) return;
        if (json == null) { toast("저장을 다시 시도해 주세요."); return; }
        Uri uri = data.getData();
        io.execute(() -> {
            try {
                try (OutputStream stream = getContentResolver().openOutputStream(uri, "wt")) {
                    if (stream == null) throw new IOException();
                    stream.write(json.getBytes(StandardCharsets.UTF_8));
                }
                runOnUiThread(() -> toast("학습 기록을 저장했습니다."));
            } catch (IOException | SecurityException e) {
                runOnUiThread(() -> toast("저장할 위치를 다시 선택해 주세요."));
            }
        });
    }

    private static boolean local(Uri url) {
        return "https".equals(url.getScheme()) && HOST.equals(url.getAuthority());
    }

    private final class Assets extends WebViewClient {
        @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri url = request.getUrl();
            if (!request.isForMainFrame()) return true;
            if (local(url)) {
                String path = url.getPath();
                if (path != null && path.matches("/exams/[a-zA-Z0-9-]+[.]pdf")) {
                    startActivity(new Intent(MainActivity.this, SourceActivity.class).setData(url));
                }
            } else if ("https".equals(url.getScheme()) && url.getHost() != null) {
                try { startActivity(new Intent(Intent.ACTION_VIEW, url)); }
                catch (ActivityNotFoundException e) { toast("링크를 열 브라우저가 없습니다."); }
            }
            return true;
        }

        @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri url = request.getUrl();
            String path = url.getPath();
            if (local(url) && "GET".equals(request.getMethod()) && path != null
                    && path.startsWith("/") && !path.contains("..") && !path.contains("\\")) {
                String asset = path.substring(1);
                String ext = asset.substring(asset.lastIndexOf('.') + 1);
                String mime = switch (ext) {
                    case "js", "mjs" -> "text/javascript";
                    case "css" -> "text/css";
                    case "webmanifest" -> "application/manifest+json";
                    case "svg" -> "image/svg+xml";
                    case "wasm" -> "application/wasm";
                    case "moc3" -> "application/octet-stream";
                    case "webp" -> "image/webp";
                    case "json" -> "application/json";
                    case "ttf" -> "font/ttf";
                    case "woff2" -> "font/woff2";
                    default -> MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext);
                };
                try {
                    return new WebResourceResponse(mime == null ? "application/octet-stream" : mime,
                            mime != null && mime.startsWith("text/") ? "UTF-8" : null, getAssets().open(asset));
                } catch (IOException ignored) { /* Missing local file. Never fall through to network. */ }
            }
            return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", Collections.emptyMap(), null);
        }
    }
}

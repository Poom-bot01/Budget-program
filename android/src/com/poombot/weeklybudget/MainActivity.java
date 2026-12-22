package com.poombot.weeklybudget;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/** Shows the weekly budget pages, which are packed inside the app, so it needs no internet. */
public class MainActivity extends Activity {
    // Never change this address: the saved spending belongs to it.
    private static final String HOST = "budget.invalid";
    private static final int SAVE = 1;
    private static final int OPEN = 2;

    private WebView web;
    private String backupText;
    private ValueCallback<Uri[]> fileCallback;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.page));
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setAllowFileAccess(false);
        web.getSettings().setAllowContentAccess(true);   // to read a chosen backup
        web.addJavascriptInterface(new Bridge(), "AndroidApp");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return packedFile(request.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !HOST.equals(request.getUrl().getHost());
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = callback;
                Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("*/*");
                if (!start(intent, OPEN)) {
                    fileCallback = null;
                    return false;
                }
                return true;
            }
        });
        setContentView(web);
        web.loadUrl("https://" + HOST + "/index.html");
    }

    private WebResourceResponse packedFile(Uri url) {
        String path = url.getPath() == null ? "" : url.getPath().replaceFirst("^/", "");
        if (HOST.equals(url.getHost())) {
            try {
                return new WebResourceResponse(typeOf(path), "utf-8", getAssets().open("www/" + path));
            } catch (IOException missing) {
                // answered below
            }
        }
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, new ByteArrayInputStream(new byte[0]));
    }

    private static String typeOf(String path) {
        if (path.endsWith(".html")) return "text/html";
        if (path.endsWith(".css")) return "text/css";
        if (path.endsWith(".js")) return "text/javascript";
        if (path.endsWith(".png")) return "image/png";
        return "application/json";
    }

    private boolean start(Intent intent, int code) {
        try {
            startActivityForResult(intent, code);
            return true;
        } catch (ActivityNotFoundException none) {
            Toast.makeText(this, "This phone has no app for choosing files.", Toast.LENGTH_LONG).show();
            return false;
        }
    }

    private class Bridge {
        @JavascriptInterface
        public void saveBackup(String name, String text) {
            runOnUiThread(() -> {
                backupText = text;
                Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("application/json");
                intent.putExtra(Intent.EXTRA_TITLE, name);
                start(intent, SAVE);
            });
        }
    }

    @Override
    protected void onActivityResult(int code, int result, Intent intent) {
        super.onActivityResult(code, result, intent);
        Uri uri = result == RESULT_OK && intent != null ? intent.getData() : null;
        if (code == OPEN && fileCallback != null) {
            fileCallback.onReceiveValue(uri == null ? null : new Uri[] {uri});
            fileCallback = null;
        } else if (code == SAVE && uri != null) {
            String message = "Backup saved";
            try (OutputStream out = getContentResolver().openOutputStream(uri, "wt")) {
                if (out == null || backupText == null) throw new IOException("nothing to write");
                out.write(backupText.getBytes(StandardCharsets.UTF_8));
            } catch (IOException | SecurityException error) {
                message = "The backup could not be saved. Please try again.";
            }
            backupText = null;
            Toast.makeText(this, message, Toast.LENGTH_LONG).show();
        }
    }

    @Override
    protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }
}

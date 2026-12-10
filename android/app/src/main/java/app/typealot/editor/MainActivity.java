package app.typealot.editor;

import android.annotation.SuppressLint;
import android.content.Intent;
import android.content.ActivityNotFoundException;
import android.content.pm.PackageInfo;
import android.net.Uri;
import android.os.Bundle;
import android.provider.Settings;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.appcompat.app.AlertDialog;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.CapConfig;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }

    @SuppressLint("WebViewApiAvailability")
    @Override
    protected void load() {
        PackageInfo provider = WebView.getCurrentWebViewPackage();
        var settings = CapConfig.loadDefault(this);
        int webViewVersion = 0;
        if (provider != null && provider.versionName != null) {
            try {
                webViewVersion = Integer.parseInt(provider.versionName.split("\\.")[0]);
            } catch (NumberFormatException ignored) {
                // An unknown engine cannot safely run the editor bundle.
            }
        }
        if (webViewVersion < settings.getMinWebViewVersion()) {
            new AlertDialog.Builder(this)
                .setTitle(R.string.webview_update_title)
                .setMessage(getString(R.string.webview_update_message, settings.getMinWebViewVersion()))
                .setPositiveButton(R.string.webview_settings, (dialog, which) -> {
                    String packageName = provider == null ? "com.google.android.webview" : provider.packageName;
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=" + packageName)));
                    } catch (ActivityNotFoundException unavailable) {
                        Intent fallback = provider == null
                            ? new Intent(Settings.ACTION_SETTINGS)
                            : new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                                Uri.fromParts("package", packageName, null));
                        startActivity(fallback);
                    }
                    finish();
                })
                .setNegativeButton(android.R.string.cancel, (dialog, which) -> finish())
                .setOnCancelListener(dialog -> finish())
                .show();
            return;
        }
        super.load();
    }
}

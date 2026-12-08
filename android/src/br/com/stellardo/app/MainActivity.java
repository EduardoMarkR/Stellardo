package br.com.stellardo.app;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Insets;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowInsets;
import android.window.OnBackInvokedDispatcher;

public final class MainActivity extends Activity {
    private StellardoContent content;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        content = new StellardoContent(this, state, true);
        if (Build.VERSION.SDK_INT >= 30) {
            content.setOnApplyWindowInsetsListener((view, windowInsets) -> {
                Insets inset = windowInsets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                view.setPadding(inset.left, inset.top, inset.right, inset.bottom);
                return WindowInsets.CONSUMED;
            });
        } else {
            content.setFitsSystemWindows(true);
        }
        setContentView(content);
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::navigateBack);
        }
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        content.onActivityResult(request, result, data);
    }

    @Override protected void onSaveInstanceState(Bundle state) {
        super.onSaveInstanceState(state);
        content.savePageState(state);
    }

    private void navigateBack() {
        if (!content.navigateBack()) finish();
    }

    @Override public void onBackPressed() { navigateBack(); }

    @Override protected void onDestroy() {
        if (content != null) content.dispose();
        super.onDestroy();
    }
}

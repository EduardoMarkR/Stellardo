package br.com.stellardo.app;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.text.InputType;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.CookieManager;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebMessage;
import android.webkit.WebMessagePort;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.PopupMenu;
import android.widget.TextView;
import android.widget.Toast;
import android.window.OnBackInvokedDispatcher;
import java.io.IOException;
import java.io.OutputStream;
import java.net.URI;
import java.net.URISyntaxException;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import org.json.JSONException;
import org.json.JSONObject;

public final class MainActivity extends Activity {
    private static final int PICK_FILE = 501;
    private static final int SAVE_CSV = 502;
    private static final int BACKGROUND = Color.rgb(248, 246, 252);
    private static final int TEXT = Color.rgb(42, 33, 52);
    private SharedPreferences preferences;
    private String origin;
    private WebView web;
    private LinearLayout unavailable;
    private TextView errorText;
    private ValueCallback<Uri[]> fileSelection;
    private WebMessagePort exportChannel;
    private String pendingCsv;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        preferences = getSharedPreferences("stellardo", MODE_PRIVATE);
        origin = validOrigin(preferences.getString("origin", getString(R.string.default_server)));
        createLayout();
        configureWebView();
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::navigateBack);
        }
        if (state == null || web.restoreState(state) == null) connect();
    }

    private void createLayout() {
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(BACKGROUND);
        if (Build.VERSION.SDK_INT >= 30) {
            root.setOnApplyWindowInsetsListener((view, windowInsets) -> {
                Insets inset = windowInsets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                view.setPadding(inset.left, inset.top, inset.right, inset.bottom);
                return WindowInsets.CONSUMED;
            });
        } else {
            root.setFitsSystemWindows(true);
        }

        LinearLayout toolbar = new LinearLayout(this);
        toolbar.setPadding(dp(16), 0, dp(8), 0);
        toolbar.setGravity(Gravity.CENTER_VERTICAL);
        TextView name = new TextView(this);
        name.setText("Stellardo");
        name.setTextColor(TEXT);
        name.setTextSize(16);
        toolbar.addView(name, new LinearLayout.LayoutParams(0, dp(48), 1));
        name.setGravity(Gravity.CENTER_VERTICAL);
        Button menu = new Button(this, null, android.R.attr.borderlessButtonStyle);
        menu.setText("Opções");
        menu.setAllCaps(false);
        toolbar.addView(menu, new LinearLayout.LayoutParams(-2, dp(48)));
        menu.setOnClickListener(this::showMenu);
        root.addView(toolbar);

        FrameLayout content = new FrameLayout(this);
        web = new WebView(this);
        web.setBackgroundColor(BACKGROUND);
        content.addView(web, new FrameLayout.LayoutParams(-1, -1));
        unavailable = new LinearLayout(this);
        unavailable.setOrientation(LinearLayout.VERTICAL);
        unavailable.setPadding(dp(24), dp(24), dp(24), dp(24));
        unavailable.setGravity(Gravity.CENTER);
        unavailable.setBackgroundColor(BACKGROUND);
        errorText = new TextView(this);
        errorText.setGravity(Gravity.CENTER);
        errorText.setTextColor(TEXT);
        errorText.setTextSize(16);
        unavailable.addView(errorText);
        Button retry = new Button(this);
        retry.setText("Tentar novamente");
        retry.setAllCaps(false);
        retry.setOnClickListener(view -> connect());
        unavailable.addView(retry);
        Button change = new Button(this, null, android.R.attr.borderlessButtonStyle);
        change.setText("Alterar endereço do servidor");
        change.setAllCaps(false);
        change.setOnClickListener(view -> editServer());
        unavailable.addView(change);
        unavailable.setVisibility(View.GONE);
        content.addView(unavailable, new FrameLayout.LayoutParams(-1, -1));
        root.addView(content, new LinearLayout.LayoutParams(-1, 0, 1));
        setContentView(root);
    }

    private void configureWebView() {
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setSafeBrowsingEnabled(true);
        settings.setSupportMultipleWindows(false);
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, false);

        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                if (!request.isForMainFrame()) return false;
                Uri uri = request.getUrl();
                if (trustedPage(uri)) return false;
                if (request.hasGesture() && "https".equals(uri.getScheme())) openBrowser(uri);
                else showError("O servidor enviou o app para um endereço fora do Stellardo.");
                return true;
            }

            @Override public void onPageStarted(WebView view, String url, android.graphics.Bitmap favicon) {
                if (exportChannel != null) {
                    exportChannel.close();
                    exportChannel = null;
                }
                if (!trustedPage(Uri.parse(url))) {
                    view.stopLoading();
                    showError("O endereço aberto está fora do servidor configurado.");
                } else {
                    unavailable.setVisibility(View.GONE);
                }
            }

            @Override public void onPageFinished(WebView view, String url) {
                if (!sameOrigin(Uri.parse(url)) || exportChannel != null) return;
                WebMessagePort[] ports = view.createWebMessageChannel();
                exportChannel = ports[0];
                exportChannel.setWebMessageCallback(new WebMessagePort.WebMessageCallback() {
                    @Override public void onMessage(WebMessagePort port, WebMessage message) {
                        if (port == exportChannel && view.getUrl() != null && sameOrigin(Uri.parse(view.getUrl()))) prepareExport(message.getData());
                    }
                });
                view.postWebMessage(new WebMessage("stellardo-android-export", new WebMessagePort[] { ports[1] }), Uri.parse(origin));
            }

            @Override public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request.isForMainFrame()) showError("Não foi possível conectar. Confira sua internet e se o servidor do Stellardo está ligado.");
            }

            @Override public void onReceivedHttpError(WebView view, WebResourceRequest request, WebResourceResponse response) {
                if (request.isForMainFrame() && response.getStatusCode() >= 500) {
                    showError("O servidor do Stellardo está indisponível. Tente novamente em instantes.");
                }
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (!sameOrigin(Uri.parse(view.getUrl() == null ? "" : view.getUrl()))) return false;
                if (fileSelection != null) fileSelection.onReceiveValue(null);
                fileSelection = callback;
                Intent document = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                document.addCategory(Intent.CATEGORY_OPENABLE);
                document.setType("*/*");
                try {
                    startActivityForResult(document, PICK_FILE);
                } catch (ActivityNotFoundException error) {
                    fileSelection.onReceiveValue(null);
                    fileSelection = null;
                    Toast.makeText(MainActivity.this, "Nenhum gerenciador de arquivos disponível.", Toast.LENGTH_LONG).show();
                }
                return true;
            }
        });

        web.setDownloadListener((url, userAgent, disposition, mime, length) ->
            Toast.makeText(this, "Para salvar este arquivo, use Opções → Abrir no navegador.", Toast.LENGTH_LONG).show());
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request == PICK_FILE && fileSelection != null) {
            Uri chosen = result == RESULT_OK && data != null ? data.getData() : null;
            fileSelection.onReceiveValue(chosen != null && "content".equals(chosen.getScheme()) ? new Uri[] { chosen } : null);
            fileSelection = null;
        }
        if (request == SAVE_CSV) {
            String contents = pendingCsv;
            pendingCsv = null;
            Uri file = result == RESULT_OK && data != null ? data.getData() : null;
            if (contents != null && file != null && "content".equals(file.getScheme())) {
                new Thread(() -> {
                    String message;
                    try (OutputStream output = getContentResolver().openOutputStream(file, "wt")) {
                        if (output == null) throw new IOException("Sem acesso ao arquivo");
                        output.write(contents.getBytes(StandardCharsets.UTF_8));
                        message = "Extrato salvo.";
                    } catch (IOException | SecurityException error) {
                        message = "Não foi possível salvar o extrato.";
                    }
                    String status = message;
                    runOnUiThread(() -> Toast.makeText(this, status, Toast.LENGTH_LONG).show());
                }, "stellardo-export").start();
            }
        }
    }

    private void prepareExport(String message) {
        if (message == null || message.length() > 1_000_000 || pendingCsv != null) return;
        try {
            JSONObject payload = new JSONObject(message);
            String name = payload.getString("name");
            String csv = payload.getString("csv");
            if (!name.matches("stellardo-extrato-20[0-9]{2}-(0[1-9]|1[0-2])\\.csv") || csv.isEmpty()) return;
            Intent file = new Intent(Intent.ACTION_CREATE_DOCUMENT);
            file.addCategory(Intent.CATEGORY_OPENABLE);
            file.setType("text/csv");
            file.putExtra(Intent.EXTRA_TITLE, name);
            pendingCsv = csv;
            startActivityForResult(file, SAVE_CSV);
        } catch (JSONException ignored) {
            // No action for malformed messages from the web page.
        } catch (ActivityNotFoundException error) {
            pendingCsv = null;
            Toast.makeText(this, "Nenhum gerenciador de arquivos disponível.", Toast.LENGTH_LONG).show();
        }
    }

    private boolean sameOrigin(Uri uri) {
        if (origin == null || !"https".equals(uri.getScheme()) || uri.getHost() == null || uri.getUserInfo() != null) return false;
        Uri base = Uri.parse(origin);
        int port = uri.getPort() < 0 ? 443 : uri.getPort();
        int basePort = base.getPort() < 0 ? 443 : base.getPort();
        return base.getHost().equalsIgnoreCase(uri.getHost()) && port == basePort;
    }

    private boolean trustedPage(Uri uri) {
        if (sameOrigin(uri)) return true;
        if (!"https".equals(uri.getScheme()) || uri.getHost() == null || uri.getUserInfo() != null || uri.getPort() > 0) return false;
        String host = uri.getHost().toLowerCase(Locale.ROOT);
        return host.equals("login.trycloudflare.com") || host.endsWith(".cloudflareaccess.com");
    }

    static String validOrigin(String value) {
        try {
            URI candidate = new URI(value.trim());
            if (!"https".equals(candidate.getScheme()) || candidate.getHost() == null || candidate.getUserInfo() != null
                || candidate.getRawQuery() != null || candidate.getRawFragment() != null || candidate.getPort() == 0
                || candidate.getPort() > 65535 || !(candidate.getPath().isEmpty() || candidate.getPath().equals("/"))) return null;
            String host = candidate.getHost().toLowerCase(Locale.ROOT);
            return "https://" + host + (candidate.getPort() < 0 || candidate.getPort() == 443 ? "" : ":" + candidate.getPort());
        } catch (URISyntaxException | NullPointerException error) {
            return null;
        }
    }

    private void connect() {
        if (origin == null) { showError("Informe o endereço HTTPS do Stellardo para começar."); return; }
        unavailable.setVisibility(View.GONE);
        web.loadUrl(origin + "/");
    }

    private void showError(String message) {
        errorText.setText(message);
        unavailable.setVisibility(View.VISIBLE);
    }

    private void showMenu(View anchor) {
        PopupMenu menu = new PopupMenu(this, anchor);
        menu.getMenu().add(0, 1, 0, "Recarregar");
        menu.getMenu().add(0, 2, 1, "Alterar endereço do servidor");
        menu.getMenu().add(0, 3, 2, "Abrir no navegador").setEnabled(origin != null);
        menu.setOnMenuItemClickListener(item -> {
            if (item.getItemId() == 1) connect();
            else if (item.getItemId() == 2) editServer();
            else if (origin != null) {
                Uri current = Uri.parse(web.getUrl() == null ? "" : web.getUrl());
                openBrowser(sameOrigin(current) ? current : Uri.parse(origin));
            }
            return true;
        });
        menu.show();
    }

    private void editServer() {
        EditText input = new EditText(this);
        input.setSingleLine(true);
        input.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        input.setHint("https://endereco-do-stellardo");
        input.setText(origin == null ? "" : origin);
        LinearLayout container = new LinearLayout(this);
        container.setPadding(dp(20), 0, dp(20), 0);
        container.addView(input, new LinearLayout.LayoutParams(-1, -2));
        AlertDialog dialog = new AlertDialog.Builder(this).setTitle("Endereço do Stellardo").setView(container)
            .setNegativeButton("Cancelar", null).setPositiveButton("Conectar", null).create();
        dialog.setOnShowListener(ignored -> dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(button -> {
            String address = validOrigin(input.getText().toString());
            if (address == null) { input.setError("Informe o endereço HTTPS sem caminho."); return; }
            if (!address.equals(origin)) web.clearHistory();
            origin = address;
            preferences.edit().putString("origin", address).apply();
            dialog.dismiss();
            connect();
        }));
        dialog.show();
    }

    private void openBrowser(Uri uri) {
        try { startActivity(new Intent(Intent.ACTION_VIEW, uri).addCategory(Intent.CATEGORY_BROWSABLE)); }
        catch (ActivityNotFoundException error) { Toast.makeText(this, "Nenhum navegador disponível.", Toast.LENGTH_LONG).show(); }
    }

    @Override protected void onPause() {
        CookieManager.getInstance().flush();
        super.onPause();
    }

    @Override protected void onSaveInstanceState(Bundle state) {
        super.onSaveInstanceState(state);
        web.saveState(state);
    }

    private void navigateBack() {
        if (unavailable.getVisibility() == View.GONE && web.canGoBack()) web.goBack();
        else finish();
    }

    @Override public void onBackPressed() { navigateBack(); }

    private int dp(int amount) { return Math.round(amount * getResources().getDisplayMetrics().density); }
}

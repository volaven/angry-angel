package com.volaven.angryangel;

import android.app.Activity;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.pdf.PdfRenderer;
import android.os.Bundle;
import android.os.ParcelFileDescriptor;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.widget.Button;
import android.widget.HorizontalScrollView;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Reads the APK's original exam PDFs without requiring a PDF reader or internet. */
public final class SourceActivity extends Activity {
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private PdfRenderer pdf;
    private int page;
    private int count;
    private boolean zoom;
    private Button previous, next, scale;
    private TextView label;
    private ImageView image;
    private ScrollView vertical;
    private HorizontalScrollView horizontal;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        var url = getIntent().getData();
        if (url == null || url.getPath() == null || !url.getPath().matches("/exams/[a-zA-Z0-9-]+[.]pdf")) {
            finish();
            return;
        }
        if (url.getFragment() != null && url.getFragment().matches("page=[0-9]{1,5}")) {
            page = Math.max(0, Integer.parseInt(url.getFragment().substring(5)) - 1);
        }
        var panel = new LinearLayout(this);
        panel.setOrientation(LinearLayout.VERTICAL);
        panel.setOnApplyWindowInsetsListener((view, insets) -> {
            if (android.os.Build.VERSION.SDK_INT >= 30) {
                var area = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                view.setPadding(area.left, area.top, area.right, area.bottom);
            }
            return insets;
        });
        var row = new LinearLayout(this);
        panel.addView(row, -1, -2);
        control(row, "닫기", v -> finish());
        previous = control(row, "이전 쪽", v -> { page--; draw(); });
        label = new TextView(this);
        label.setTextColor(Color.WHITE);
        label.setGravity(Gravity.CENTER);
        label.setTextSize(17);
        row.addView(label, new LinearLayout.LayoutParams(0, -1, 1));
        next = control(row, "다음 쪽", v -> { page++; draw(); });
        scale = control(row, "확대", v -> { zoom = !zoom; draw(); });
        vertical = new ScrollView(this);
        horizontal = new HorizontalScrollView(this);
        image = new ImageView(this);
        image.setAdjustViewBounds(true);
        horizontal.addView(image);
        vertical.addView(horizontal);
        panel.addView(vertical, new LinearLayout.LayoutParams(-1, 0, 1));
        setContentView(panel);
        enable(false);
        io.execute(() -> {
            try {
                // PdfRenderer requires a seekable descriptor starting at offset zero.
                File copy = File.createTempFile("siyeon-source", ".pdf", getCacheDir());
                try {
                    try (var in = getAssets().open(url.getPath().substring(1)); var out = new FileOutputStream(copy)) {
                        byte[] buffer = new byte[32768];
                        int n;
                        while ((n = in.read(buffer)) > 0) out.write(buffer, 0, n);
                    }
                    pdf = new PdfRenderer(ParcelFileDescriptor.open(copy, ParcelFileDescriptor.MODE_READ_ONLY));
                } finally {
                    copy.delete();
                }
                count = pdf.getPageCount();
                page = Math.min(page, count - 1);
                vertical.post(this::draw);
            } catch (IOException | RuntimeException e) { failed(); }
        });
    }

    private Button control(LinearLayout row, String name, View.OnClickListener action) {
        Button b = new Button(this);
        b.setText(name);
        b.setOnClickListener(action);
        row.addView(b, new LinearLayout.LayoutParams(0, -2, 1));
        return b;
    }

    private void enable(boolean active) {
        previous.setEnabled(active && page > 0);
        next.setEnabled(active && page + 1 < count);
        scale.setEnabled(active);
    }

    private void draw() {
        if (isDestroyed() || isFinishing()) return;
        enable(false);
        scale.setText(zoom ? "폭 맞춤" : "확대");
        label.setText(getString(R.string.pdf_page, page + 1, count));
        int displayWidth = vertical.getWidth() * (zoom ? 2 : 1);
        int width = Math.min(2560, displayWidth);
        io.execute(() -> {
            try (var source = pdf.openPage(page)) {
                int height = Math.round(width * (float) source.getHeight() / source.getWidth());
                Bitmap bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888);
                bitmap.eraseColor(Color.WHITE);
                source.render(bitmap, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY);
                runOnUiThread(() -> {
                    if (isDestroyed() || isFinishing()) return;
                    image.getLayoutParams().width = displayWidth;
                    image.getLayoutParams().height = Math.round(displayWidth * (float) height / width);
                    image.setImageBitmap(bitmap);
                    image.requestLayout();
                    vertical.scrollTo(0, 0);
                    horizontal.scrollTo(0, 0);
                    enable(true);
                });
            } catch (RuntimeException e) { failed(); }
        });
    }

    private void failed() {
        runOnUiThread(() -> {
            Toast.makeText(this, "원문 PDF를 열 수 없습니다.", Toast.LENGTH_SHORT).show();
            finish();
        });
    }

    @Override protected void onDestroy() {
        io.execute(() -> { if (pdf != null) pdf.close(); });
        io.shutdown();
        super.onDestroy();
    }
}

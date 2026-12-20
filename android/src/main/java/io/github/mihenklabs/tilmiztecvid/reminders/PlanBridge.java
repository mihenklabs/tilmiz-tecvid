// Tilmiz Tecvid: Tilmiz'in yerel hatırlatma köprüsünden (ElifBe/android) uyarlandı; widget yok.
// Web sayfasıyla (src/notify.js) TWA postMessage kanalı: sayfa yüklenince kanal istenir, sayfa planı gönderir.
// Bubblewrap'in LauncherActivity'si korunur (açılış ekranı, yedek davranış, Play Billing); yalnızca
// getCustomTabsCallback() ile bu geri çağırma eklenir. Kaynak: Chrome "PostMessage for TWA".
package io.github.mihenklabs.tilmiztecvid.reminders;

import android.app.Activity;
import android.content.ComponentName;
import android.content.Context;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.browser.customtabs.CustomTabsCallback;
import androidx.browser.customtabs.CustomTabsClient;
import androidx.browser.customtabs.CustomTabsServiceConnection;
import androidx.browser.customtabs.CustomTabsSession;
import static androidx.browser.customtabs.CustomTabsService.RELATION_USE_AS_ORIGIN;

import org.json.JSONObject;

import java.lang.ref.WeakReference;
import java.lang.reflect.Field;

import com.google.android.play.core.review.ReviewManager;
import com.google.android.play.core.review.ReviewManagerFactory;

import io.github.mihenklabs.tilmiztecvid.R;

public class PlanBridge extends CustomTabsCallback {
    private static final String TAG = "TecvidPlan";
    private final Context ctx;
    @Nullable private final CustomTabsCallback inner; // Bubblewrap'in kendi geri çağırması (kalite denetimi)
    private Object launcher; // TwaLauncher: oturum yalnızca onun içinde tutuluyor
    private boolean requested;
    private boolean channelRequested;
    // Uygulama içi değerlendirme penceresi bir Activity ister; TWA açıkken LauncherActivity görev yığınında kalır
    private final WeakReference<Activity> activity;

    public PlanBridge(Context ctx, @Nullable CustomTabsCallback inner) {
        this.ctx = ctx.getApplicationContext();
        this.inner = inner;
        this.activity = new WeakReference<>(ctx instanceof Activity ? (Activity) ctx : null);
    }

    public void setLauncher(Object launcher) { this.launcher = launcher; warmup(); }

    // Chrome, validateRelationship ve postMessage kanalını yalnızca warmup() çağrılmışsa kabul eder;
    // TwaLauncher bunu yapmadığı için kısa ömürlü ayrı bir bağlantıyla ısıtıyoruz.
    private void warmup() {
        String pkg = CustomTabsClient.getPackageName(ctx, null);
        if (pkg == null) return;
        try {
            CustomTabsClient.bindCustomTabsService(ctx, pkg, new CustomTabsServiceConnection() {
                @Override
                public void onCustomTabsServiceConnected(@NonNull ComponentName name, @NonNull CustomTabsClient client) {
                    client.warmup(0);
                    try { ctx.unbindService(this); } catch (Exception ignored) { }
                }
                @Override
                public void onServiceDisconnected(ComponentName name) { }
            });
        } catch (Exception e) {
            Log.w(TAG, "Chrome ısıtılamadı", e);
        }
    }

    // androidbrowserhelper TwaLauncher oturumu dışarı vermiyor; alanı türüne göre bul (ad değişse de çalışır)
    @Nullable
    private CustomTabsSession session() {
        if (launcher == null) return null;
        for (Class<?> c = launcher.getClass(); c != null; c = c.getSuperclass()) {
            for (Field f : c.getDeclaredFields()) {
                if (f.getType() != CustomTabsSession.class) continue;
                try {
                    f.setAccessible(true);
                    return (CustomTabsSession) f.get(launcher);
                } catch (Exception e) {
                    Log.w(TAG, "oturuma erişilemedi", e);
                    return null;
                }
            }
        }
        return null;
    }

    private Uri origin() {
        Uri u = Uri.parse(ctx.getString(R.string.launchUrl));
        return new Uri.Builder().scheme(u.getScheme()).authority(u.getAuthority()).build();
    }

    @Override
    public void onNavigationEvent(int navigationEvent, @Nullable Bundle extras) {
        if (inner != null) inner.onNavigationEvent(navigationEvent, extras);
        if (navigationEvent != NAVIGATION_FINISHED || requested) return;
        CustomTabsSession s = session();
        if (s == null) return;
        requested = true;
        // Chrome kanalı yalnızca bu oturum için "kaynak olarak kullan" ilişkisi doğrulandıktan sonra açar
        boolean ok = s.validateRelationship(RELATION_USE_AS_ORIGIN, origin(), null);
        if (!ok) { requested = false; Log.w(TAG, "assetlinks doğrulaması başlatılamadı"); }
    }

    private void openChannel() {
        if (channelRequested) return;
        CustomTabsSession s = session();
        if (s == null) return;
        boolean ok = s.requestPostMessageChannel(origin(), origin(), new Bundle());
        if (!ok) ok = s.requestPostMessageChannel(origin()); // eski Chrome: yalnızca kaynak
        if (!ok) Log.w(TAG, "postMessage kanalı istenemedi");
        else channelRequested = true;
    }

    @Override
    public void onMessageChannelReady(@Nullable Bundle extras) {
        Log.i(TAG, "postMessage kanalı hazır");
        if (inner != null) inner.onMessageChannelReady(extras);
        CustomTabsSession s = session();
        if (s == null) return;
        s.postMessage("tilmiz-native-hello", null);
        // Sayfa bu sürümün neleri desteklediğini öğrensin (eski sürümlerde bu mesaj yok → sayfa Play bağlantısına düşer)
        s.postMessage("{\"type\":\"caps\",\"review\":1,\"backup\":1}", null);
        // İlerleme yedeği: uygulamanın kendi deposunda (paket adına bağlı, web kökeninden bağımsız). Tarayıcı verisi silinse ya da site
        // yeni bir adrese taşınsa da kalır; sayfa yerel kaydı boşsa kendiliğinden geri yükler (kökenler arası taşıma bu yolla).
        try {
            android.content.SharedPreferences p = ctx.getSharedPreferences("tilmiz_backup", android.content.Context.MODE_PRIVATE);
            String data = p.getString("data", null);
            if (data != null) { JSONObject b = new JSONObject(); b.put("type", "backup"); b.put("t", p.getLong("t", 0)); b.put("data", data); s.postMessage(b.toString(), null); }
        } catch (Exception e) { Log.w(TAG, "yedek gönderilemedi", e); }
        // Uygulama kapalıyken gösterilen bildirimleri web tarafına bildir (işe yarayıp yaramadığını öğrensin)
        for (String m : Reminders.takeShown(ctx)) s.postMessage(m, null);
    }

    @Override
    public void onPostMessage(@NonNull String message, @Nullable Bundle extras) {
        if (inner != null) inner.onPostMessage(message, extras);
        try {
            JSONObject m = new JSONObject(message);
            String type = m.optString("type");
            if ("tilmiz-plan".equals(type)) Reminders.savePlanAndSchedule(ctx, m);
            else if ("tilmiz-review".equals(type)) new Handler(Looper.getMainLooper()).post(this::review);
            else if ("tilmiz-backup".equals(type)) {
                String data = m.optString("data", "");
                if (data.length() > 2 && data.length() < 2_000_000)
                    ctx.getSharedPreferences("tilmiz_backup", android.content.Context.MODE_PRIVATE).edit().putString("data", data).putLong("t", System.currentTimeMillis()).apply();
            }
        } catch (Exception e) {
            Log.w(TAG, "geçersiz mesaj", e);
        }
    }

    // Google Play uygulama içi değerlendirme: yıldız ve yorum doğrudan Play'e gider. Google kotası dolmuşsa
    // pencere hiç açılmayabilir (bilerek; sayfa bu yüzden önüne düğme koymaz).
    private void review() {
        Activity a = activity.get();
        if (a == null) { Log.w(TAG, "değerlendirme: Activity yok"); return; }
        try {
            ReviewManager rm = ReviewManagerFactory.create(a);
            rm.requestReviewFlow().addOnCompleteListener(t -> {
                if (!t.isSuccessful()) { Log.w(TAG, "değerlendirme isteği başarısız", t.getException()); return; }
                Activity b = activity.get();
                if (b != null) rm.launchReviewFlow(b, t.getResult());
            });
        } catch (Exception e) {
            Log.w(TAG, "değerlendirme açılamadı", e);
        }
    }

    @Override
    public void onRelationshipValidationResult(int relation, @NonNull Uri requestedOrigin, boolean result, @Nullable Bundle extras) {
        if (inner != null) inner.onRelationshipValidationResult(relation, requestedOrigin, result, extras);
        if (relation != RELATION_USE_AS_ORIGIN) return;
        if (result && !channelRequested) new Handler(Looper.getMainLooper()).postDelayed(this::openChannel, 300);
        else { requested = false; Log.w(TAG, "assetlinks doğrulanamadı: " + requestedOrigin + " (use_as_origin ilişkisi gerekli)"); }
    }

    @Override
    public void extraCallback(@NonNull String callbackName, @Nullable Bundle args) {
        if (inner != null) inner.extraCallback(callbackName, args);
    }

    @Nullable
    @Override
    public Bundle extraCallbackWithResult(@NonNull String callbackName, @Nullable Bundle args) {
        return inner != null ? inner.extraCallbackWithResult(callbackName, args) : null;
    }
}

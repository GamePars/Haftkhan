package ir.haftkhan.app;

import android.util.Log;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Bridge between the web game and Iran-specific native SDKs (Tapsell rewarded ads, Bazaar in-app
 * purchases via Poolakey). The web client calls window.Capacitor.Plugins.AdBridge.*.
 *
 * This scaffold is SDK-free so the project builds out of the box: showRewarded() simulates a
 * completed video and purchase() reports "not_configured". Wire the real SDKs by following
 * docs/android-publishing.md (section «اتصال SDKها»): add the dependencies, replace the TODO blocks,
 * and keep the same method names/promises so the web code does not change.
 */
@CapacitorPlugin(name = "AdBridge")
public class AdBridgePlugin extends Plugin {

    private static final String TAG = "HaftKhanAdBridge";

    /** Rewarded video. Resolves { completed: boolean }. */
    @PluginMethod
    public void showRewarded(PluginCall call) {
        // TODO(Tapsell): request + show a rewarded video; on reward → resolve completed=true, on skip/close → false.
        // See docs/android-publishing.md for the Tapsell v3 snippet (zone id from the Tapsell panel).
        Log.i(TAG, "showRewarded: no SDK configured — simulating a completed video (development only)");
        getBridge().executeOnMainThread(() -> {
            JSObject ret = new JSObject();
            ret.put("completed", true);
            ret.put("simulated", true);
            call.resolve(ret);
        });
    }

    /** Bazaar in-app purchase. Expects { sku }; resolves { ok, token } on success, { ok:false, error } otherwise. */
    @PluginMethod
    public void purchase(PluginCall call) {
        String sku = call.getString("sku");
        // TODO(Poolakey): Payment.connect(...) then purchaseProduct(sku); resolve with the purchase token and let the
        // backend verify it (POST /v1/shop/verify-bazaar). See docs/android-publishing.md.
        Log.w(TAG, "purchase: Poolakey not configured (sku=" + sku + ")");
        JSObject ret = new JSObject();
        ret.put("ok", false);
        ret.put("error", "not_configured");
        call.resolve(ret);
    }

    /** Optional: whether a rewarded video is likely available (cheap pre-check for the UI). */
    @PluginMethod
    public void isRewardedReady(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("ready", true); // TODO(Tapsell): return the real availability flag
        call.resolve(ret);
    }
}

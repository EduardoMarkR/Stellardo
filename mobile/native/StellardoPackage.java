package br.com.stellardo.app;

import android.app.Activity;
import android.content.Intent;
import com.facebook.react.ReactPackage;
import com.facebook.react.bridge.BaseActivityEventListener;
import com.facebook.react.bridge.NativeModule;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.uimanager.SimpleViewManager;
import com.facebook.react.uimanager.ThemedReactContext;
import com.facebook.react.uimanager.ViewManager;
import com.facebook.react.uimanager.annotations.ReactProp;
import java.util.List;

public final class StellardoPackage implements ReactPackage {
    @Override public List<NativeModule> createNativeModules(ReactApplicationContext context) {
        return List.of();
    }

    @Override public List<ViewManager> createViewManagers(ReactApplicationContext context) {
        return List.of(new ScreensManager());
    }

    private static final class ScreensManager extends SimpleViewManager<Screens> {
        @Override public String getName() {
            return "StellardoScreens";
        }

        @Override protected Screens createViewInstance(ThemedReactContext context) {
            Activity activity = context.getCurrentActivity();
            if (activity == null) throw new IllegalStateException("Stellardo exige uma Activity ativa.");
            return new Screens(context, activity);
        }

        @ReactProp(name = "reloadCount")
        public void reload(Screens view, int count) {
            if (count == view.reloadCount) return;
            view.reloadCount = count;
            view.reloadPage();
        }

        @ReactProp(name = "backCount")
        public void goBack(Screens view, int count) {
            if (count == view.backCount) return;
            view.backCount = count;
            if (!view.navigateBack()) view.activity.moveTaskToBack(false);
        }

        @Override public void onDropViewInstance(Screens view) {
            view.context.removeActivityEventListener(view.activityEvents);
            view.dispose();
            super.onDropViewInstance(view);
        }
    }

    private static final class Screens extends StellardoContent {
        private final ThemedReactContext context;
        private final Activity activity;
        private int reloadCount;
        private int backCount;
        private final BaseActivityEventListener activityEvents = new BaseActivityEventListener() {
            @Override public void onActivityResult(Activity sender, int request, int result, Intent data) {
                if (sender == activity) Screens.this.onActivityResult(request, result, data);
            }
        };

        Screens(ThemedReactContext context, Activity activity) {
            super(activity, null, false);
            this.context = context;
            this.activity = activity;
            context.addActivityEventListener(activityEvents);
        }
    }
}

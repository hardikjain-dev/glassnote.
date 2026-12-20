package com.hardikjain.glassnote;

import android.content.ComponentName;
import android.content.pm.PackageManager;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Switches the launcher icon between light and dark by enabling one of the two
 * activity-aliases in AndroidManifest.xml. The switch waits until the app leaves
 * the screen, because launchers redraw (and some restart the app) when it happens.
 */
@CapacitorPlugin(name = "AppIcon")
public class AppIconPlugin extends Plugin {

    private static final String LIGHT = ".LauncherLight";
    private static final String DARK = ".LauncherDark";
    private String pending = null;

    @PluginMethod
    public void set(PluginCall call) {
        String icon = call.getString("icon", "light");
        pending = "dark".equals(icon) ? DARK : LIGHT;
        call.resolve();
    }

    @Override
    protected void handleOnStop() {
        super.handleOnStop();
        apply();
    }

    private void apply() {
        if (pending == null) return;
        String want = pending;
        pending = null;
        PackageManager pm = getContext().getPackageManager();
        String pkg = getContext().getPackageName();
        ComponentName on = new ComponentName(pkg, pkg + want);
        ComponentName off = new ComponentName(pkg, pkg + (want.equals(DARK) ? LIGHT : DARK));
        if (isEnabled(pm, on, want.equals(LIGHT)) && !isEnabled(pm, off, !want.equals(LIGHT))) return;
        pm.setComponentEnabledSetting(on, PackageManager.COMPONENT_ENABLED_STATE_ENABLED, PackageManager.DONT_KILL_APP);
        pm.setComponentEnabledSetting(off, PackageManager.COMPONENT_ENABLED_STATE_DISABLED, PackageManager.DONT_KILL_APP);
    }

    private static boolean isEnabled(PackageManager pm, ComponentName c, boolean byDefault) {
        int s = pm.getComponentEnabledSetting(c);
        return s == PackageManager.COMPONENT_ENABLED_STATE_ENABLED
            || (s == PackageManager.COMPONENT_ENABLED_STATE_DEFAULT && byDefault);
    }
}

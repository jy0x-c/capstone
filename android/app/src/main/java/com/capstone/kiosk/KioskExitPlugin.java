package com.capstone.kiosk;

import android.app.Activity;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * 웹 화면의 '프로그램 종료' 확인창에서 종료를 확정했을 때만 호출되는 로컬 플러그인.
 * 현재 Activity를 끝내고 최근 앱 목록에서 task를 제거한다(프로세스 강제 종료는 하지 않는다).
 */
@CapacitorPlugin(name = "KioskExit")
public class KioskExitPlugin extends Plugin {

    @PluginMethod
    public void exit(PluginCall call) {
        final Activity activity = getActivity();
        if (activity == null) {
            call.reject("Activity is not available.");
            return;
        }

        activity.runOnUiThread(() -> {
            try {
                // 이미 종료 중이면 다시 요청하지 않는다.
                if (!activity.isFinishing() && !activity.isDestroyed()) {
                    activity.finishAndRemoveTask();
                }
                call.resolve();
            } catch (Exception e) {
                call.reject("Failed to finish the activity.", e);
            }
        });
    }
}

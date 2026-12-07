package com.capstone.kiosk;

import android.os.Bundle;

import androidx.activity.OnBackPressedCallback;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        // 로컬 플러그인은 super.onCreate() 전에 등록해야 브리지에 포함된다.
        registerPlugin(KioskExitPlugin.class);
        super.onCreate(savedInstanceState);

        // Android 뒤로가기를 눌러도 Activity를 바로 끝내지 않는다(연습 중인 화면이 사라지지 않게).
        // 웹 화면에 알리기만 하고, 열린 결제창 닫기·종료 확인창 표시는 웹(ExitButton)이 처리한다.
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (getBridge() != null) {
                    getBridge().triggerWindowJSEvent("kioskBackButton");
                }
            }
        });
    }
}

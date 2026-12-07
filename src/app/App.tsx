import { useEffect, useState } from "react";
import { RouterProvider } from "react-router";
import { router } from "./routes";
import SplashScreen from "./components/SplashScreen";
import { LanguageProvider } from "./i18n";
import { TextSizeProvider } from "./settings";
import { KioskStage } from "./KioskStage";
import { exitAndroidApp } from "./native/kioskExit";

/** 언어·글자 크기 설정은 시작 화면과 모든 서비스가 함께 쓰도록 최상위에서 관리한다. */
export default function App() {
  return (
    <LanguageProvider>
      <TextSizeProvider>
        <AppContent />
      </TextSizeProvider>
    </LanguageProvider>
  );
}

function AppContent() {
  const [showSplash, setShowSplash] = useState(true);

  // 시작 화면에는 잃을 연습 내용도 종료 버튼도 없으므로, Android 뒤로가기는 그대로 앱을 닫는다.
  // (시작한 뒤에는 ExitButton이 뒤로가기를 받아 결제창 닫기·종료 확인창으로 처리한다.)
  useEffect(() => {
    if (!showSplash) return;
    const onBackButton = () => { exitAndroidApp().catch(() => {}); };
    window.addEventListener("kioskBackButton", onBackButton);
    return () => window.removeEventListener("kioskBackButton", onBackButton);
  }, [showSplash]);

  // 시작 화면도 서비스 화면(PhoneFrame)과 같은 화면 맞춤(KioskStage)을 쓴다.
  if (showSplash) {
    return (
      <KioskStage>
        <SplashScreen onStart={() => setShowSplash(false)} />
      </KioskStage>
    );
  }

  return <RouterProvider router={router} />;
}
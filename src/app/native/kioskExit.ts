import { Capacitor, registerPlugin } from "@capacitor/core";

/** android/.../KioskExitPlugin.java 가 구현하는 로컬 Capacitor 플러그인 */
interface KioskExitPlugin {
  /** 현재 Activity/task를 종료한다. 실패하면 reject 된다. */
  exit(): Promise<void>;
}

const KioskExit = registerPlugin<KioskExitPlugin>("KioskExit");

/** Capacitor로 포장된 Android 네이티브 앱에서 실행 중인지 (일반 브라우저는 false) */
export function isAndroidNativeApp(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android";
}

export function exitAndroidApp(): Promise<void> {
  return KioskExit.exit();
}

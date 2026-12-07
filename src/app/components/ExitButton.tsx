import { useEffect, useRef, useState } from "react";
import { Power } from "lucide-react";
import { useI18n } from "../i18n";
import { exitAndroidApp, isAndroidNativeApp } from "../native/kioskExit";
import "./ExitButton.css";

/**
 * 프로그램 종료 버튼 + 확인창.
 * - 버튼을 눌러도 바로 종료하지 않고 확인창을 먼저 띄운다.
 * - Electron에서는 preload가 노출한 window.kioskApp.close()만 호출한다(현재 창만 닫힘).
 * - Android 앱(Capacitor)에서는 로컬 플러그인 KioskExit 로 현재 Activity/task를 종료한다.
 *   실패하면 오류 안내를 보여주고, 다시 시도하거나 계속 사용할 수 있다.
 * - 일반 브라우저(Vite 개발 모드)에는 둘 다 없으므로 오류 없이 안내 문구만 보여준다.
 * - Android 뒤로가기(MainActivity가 보내는 kioskBackButton 이벤트)는 앱을 바로 끝내지 않는다.
 *   열린 결제창 등이 Esc로 닫히면 그것만 닫고, 아니면 이 확인창을 띄운다(확인창이 열려 있으면 닫는다).
 * - 확인창은 position: fixed 로 그려서, 1080×1920 스케일 프레임 안에서 화면 전체를 덮는다.
 */
export default function ExitButton() {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [unsupported, setUnsupported] = useState(false);
  const [failed, setFailed] = useState(false);
  const openerRef = useRef<HTMLButtonElement>(null);
  const continueRef = useRef<HTMLButtonElement>(null);
  const exitRef = useRef<HTMLButtonElement>(null);
  const closingRef = useRef(false); // 중복 클릭으로 close()가 여러 번 호출되지 않게 방지

  function closeDialog() {
    setOpen(false);
    setUnsupported(false);
    setFailed(false);
    closingRef.current = false;
    openerRef.current?.focus();
  }

  async function handleExit() {
    if (closingRef.current) return;
    if (typeof window.kioskApp?.close === "function") {
      closingRef.current = true;
      window.kioskApp.close();
      return;
    }
    if (!isAndroidNativeApp()) {
      setUnsupported(true);
      return;
    }
    closingRef.current = true;
    setFailed(false);
    try {
      await exitAndroidApp(); // 성공하면 화면이 곧 닫히므로 closingRef는 그대로 둔다
    } catch {
      closingRef.current = false; // 다시 시도할 수 있게 복구
      setFailed(true);
    }
  }

  useEffect(() => {
    if (!open) return;
    continueRef.current?.focus(); // 기본 포커스는 안전한 선택지(계속 사용하기)

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        closeDialog();
      } else if (e.key === "Tab") {
        // 확인창 안에서만 포커스가 돌도록 고정
        const first = continueRef.current;
        const last = unsupported ? continueRef.current : exitRef.current;
        if (!first || !last) return;
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, unsupported]);

  // Android 뒤로가기: 종료 확인창이 열려 있으면 닫고(계속 사용하기),
  // 아니면 Esc와 같게 처리해 열린 결제창을 닫게 하고, 닫을 것이 없으면 종료 확인창을 띄운다.
  const openRef = useRef(open);
  openRef.current = open;
  useEffect(() => {
    function onBackButton() {
      if (openRef.current) {
        closeDialog();
        return;
      }
      const esc = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
      const target = document.activeElement instanceof HTMLElement ? document.activeElement : document.body;
      target.dispatchEvent(esc);
      if (!esc.defaultPrevented) setOpen(true);
    }
    window.addEventListener("kioskBackButton", onBackButton);
    return () => window.removeEventListener("kioskBackButton", onBackButton);
  }, []);

  return (
    <>
      <button
        ref={openerRef}
        type="button"
        className="kiosk-exit-btn"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <Power size={36} strokeWidth={3} aria-hidden="true" />
        <span>{t("common.exit.button")}</span>
      </button>

      {open && (
        <div className="kiosk-exit-backdrop">
          {/* 배경 클릭으로는 닫히지도, 종료되지도 않는다 */}
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="kiosk-exit-title"
            aria-describedby="kiosk-exit-desc"
            className="kiosk-exit-dialog"
          >
            <Power size={88} strokeWidth={2.5} color="#b91c1c" aria-hidden="true" />
            <h2 id="kiosk-exit-title" className="kiosk-exit-title">{t("common.exit.title")}</h2>
            <p id="kiosk-exit-desc" className="kiosk-exit-desc">
              {t("common.exit.desc")}
            </p>
            {unsupported && (
              <p role="status" className="kiosk-exit-notice">
                {t("common.exit.unsupported")}
              </p>
            )}
            {failed && (
              <p role="alert" className="kiosk-exit-notice">
                {t("common.exit.failed")}
              </p>
            )}
            <div className="kiosk-exit-actions">
              <button
                ref={continueRef}
                type="button"
                className="kiosk-exit-action kiosk-exit-action--continue"
                onClick={closeDialog}
              >
                {t("common.exit.continue")}
              </button>
              {!unsupported && (
                <button
                  ref={exitRef}
                  type="button"
                  className="kiosk-exit-action kiosk-exit-action--exit"
                  onClick={handleExit}
                >
                  <Power size={40} strokeWidth={3} aria-hidden="true" />
                  <span>{t("common.exit.button")}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

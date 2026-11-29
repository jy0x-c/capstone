import { useEffect, useRef, useState } from "react";
import { Power } from "lucide-react";
import { useI18n } from "../i18n";
import "./ExitButton.css";

/**
 * 프로그램 종료 버튼 + 확인창.
 * - 버튼을 눌러도 바로 종료하지 않고 확인창을 먼저 띄운다.
 * - Electron에서는 preload가 노출한 window.kioskApp.close()만 호출한다(현재 창만 닫힘).
 * - 브라우저(Vite 개발 모드)에는 kioskApp이 없으므로 오류 없이 안내 문구만 보여준다.
 * - 확인창은 position: fixed 로 그려서, 1080×1920 스케일 프레임 안에서 화면 전체를 덮는다.
 */
export default function ExitButton() {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [unsupported, setUnsupported] = useState(false);
  const openerRef = useRef<HTMLButtonElement>(null);
  const continueRef = useRef<HTMLButtonElement>(null);
  const exitRef = useRef<HTMLButtonElement>(null);
  const closingRef = useRef(false); // 중복 클릭으로 close()가 여러 번 호출되지 않게 방지

  function closeDialog() {
    setOpen(false);
    setUnsupported(false);
    closingRef.current = false;
    openerRef.current?.focus();
  }

  function handleExit() {
    if (closingRef.current) return;
    if (typeof window.kioskApp?.close === "function") {
      closingRef.current = true;
      window.kioskApp.close();
    } else {
      setUnsupported(true);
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

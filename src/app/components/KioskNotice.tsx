import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Info } from "lucide-react";
import { useI18n, type UseI18n } from "../i18n";
import { fs } from "../settings";
import "./ExitButton.css";

/*
 * 공통 안내창 (브라우저 alert() 대신 사용).
 * - 프로그램 종료 확인창과 같은 모양(kiosk-exit-*)을 쓰고, 버튼 글자까지 선택한 언어로 보여 준다.
 * - 안내 문구는 번역된 문자열이 아니라 "번역 함수"로 받아 두므로, 창이 떠 있는 동안 언어를 바꿔도 현재 언어로 보인다.
 * - 확인 버튼·Esc로 닫힌다. 닫히면 창을 연 요소로 포커스를 돌려준다.
 *
 * 사용: const { notify, notice } = useKioskNotice();
 *       notify((i) => i.t("ktx.journey.invalid"));   …   return <>{…}{notice}</>;
 */

type MessageFn = (i18n: UseI18n) => string;

export function useKioskNotice(): { notify: (message: MessageFn) => void; notice: ReactNode } {
  const [message, setMessage] = useState<MessageFn | null>(null);
  const openerRef = useRef<HTMLElement | null>(null);

  const notify = useCallback((next: MessageFn) => {
    openerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setMessage(() => next);
  }, []);

  const close = useCallback(() => {
    setMessage(null);
    openerRef.current?.focus();
  }, []);

  return { notify, notice: message ? <KioskNotice message={message} onClose={close} /> : null };
}

function KioskNotice({ message, onClose }: { message: MessageFn; onClose: () => void }) {
  const i18n = useI18n();
  const okRef = useRef<HTMLButtonElement>(null);
  const textId = useId();

  useEffect(() => {
    okRef.current?.focus();
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "Tab") {
        // 버튼이 하나뿐이므로 포커스를 안내창 안에 고정
        e.preventDefault();
        okRef.current?.focus();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div className="kiosk-exit-backdrop">
      <div role="alertdialog" aria-modal="true" aria-describedby={textId} className="kiosk-exit-dialog">
        <Info size={88} strokeWidth={2.5} color="#1d4ed8" aria-hidden="true" />
        <p id={textId} className="kiosk-exit-title" style={{ fontSize: fs(44), whiteSpace: "pre-line" }}>{message(i18n)}</p>
        <div className="kiosk-exit-actions">
          <button ref={okRef} type="button" className="kiosk-exit-action kiosk-exit-action--continue" onClick={onClose}>
            {i18n.t("common.confirm")}
          </button>
        </div>
      </div>
    </div>
  );
}

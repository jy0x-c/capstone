import { useEffect, useRef } from "react";
import type { CSSProperties, ReactNode, RefObject } from "react";

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])';

interface BusDialogProps {
  /** 제목 요소의 id */
  labelledBy: string;
  describedBy?: string;
  role?: "dialog" | "alertdialog";
  /** Esc·바깥 누름. 아무것도 바꾸지 않고 닫는다. */
  onCancel: () => void;
  /** false면 팝업 바깥을 눌러도 닫지 않는다(Esc만 onCancel). 기본 true. */
  closeOnBackdrop?: boolean;
  /** 닫힌 뒤 포커스를 돌려줄 요소. 없으면 열릴 때 포커스가 있던 요소로 돌려준다. */
  returnFocus?: () => HTMLElement | null;
  /** 위치를 직접 계산하는 팝업(좌석 승객 선택)에서 상자 크기를 재기 위한 ref */
  boxRef?: RefObject<HTMLDivElement | null>;
  className?: string;
  backdropClassName?: string;
  style?: CSSProperties;
  children: ReactNode;
}

/**
 * 버스 화면 안에서만 쓰는 팝업 틀.
 * - 처음 포커스: data-autofocus 가 붙은 버튼, 없으면 첫 버튼
 * - Tab·Shift+Tab: 팝업 안에서만 돈다
 * - Esc: onCancel
 * - 닫히면 연 버튼(또는 returnFocus)으로 포커스를 돌려준다
 * 배경은 버스 화면만 덮는다. 공통 상단 바(전체 메뉴·처음 화면으로·프로그램 종료)는 그대로 누를 수 있다.
 */
export default function BusDialog({
  labelledBy, describedBy, role = "dialog", onCancel, closeOnBackdrop = true, returnFocus, boxRef, className,
  backdropClassName, style, children,
}: BusDialogProps) {
  const ownRef = useRef<HTMLDivElement>(null);
  const ref = boxRef ?? ownRef;
  const cancelRef = useRef(onCancel);
  cancelRef.current = onCancel;
  const returnRef = useRef(returnFocus);
  returnRef.current = returnFocus;

  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const box = ref.current;
    const first = box?.querySelector<HTMLElement>("[data-autofocus]") ?? box?.querySelector<HTMLElement>(FOCUSABLE);
    first?.focus({ preventScroll: true });

    function onKeyDown(e: KeyboardEvent) {
      if (!box) return;
      if (e.key === "Escape") {
        e.preventDefault();
        cancelRef.current();
        return;
      }
      if (e.key !== "Tab") return;
      const items = Array.from(box.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (items.length === 0) {
        e.preventDefault();
        return;
      }
      const head = items[0];
      const tail = items[items.length - 1];
      const active = document.activeElement;
      if (!box.contains(active)) {
        e.preventDefault();
        head.focus();
      } else if (e.shiftKey && active === head) {
        e.preventDefault();
        tail.focus();
      } else if (!e.shiftKey && active === tail) {
        e.preventDefault();
        head.focus();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      // 다른 화면으로 넘어가며 닫힌 경우에는 연 버튼이 사라졌으므로 돌려주지 않는다(새 화면 제목이 포커스를 받는다).
      const target = returnRef.current?.() ?? opener;
      if (target && target.isConnected) target.focus({ preventScroll: true });
    };
    // 열릴 때 한 번만 실행한다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      className={backdropClassName ? `bus-dialog-backdrop ${backdropClassName}` : "bus-dialog-backdrop"}
      onClick={e => {
        if (closeOnBackdrop && e.target === e.currentTarget) cancelRef.current();
      }}
    >
      <div
        ref={ref}
        role={role}
        aria-modal="true"
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        className={className}
        style={style}
      >
        {children}
      </div>
    </div>
  );
}

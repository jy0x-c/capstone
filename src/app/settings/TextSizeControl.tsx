import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { ALargeSmall } from "lucide-react";
import { useI18n } from "../i18n";
import "../i18n/LanguageSelector.css";
import { TEXT_SIZES, type TextSize } from "./textSize";
import { useFrameTextSizeButtonVisible, useTextSize } from "./TextSizeProvider";

/*
 * 글자 크기 버튼 (기준 해상도 1080×1920).
 * 누를 때마다 바로 다음 크기로 바뀐다: 보통 → 크게 → 매우 크게 → 보통. 선택 창은 없다.
 *
 * - useTextSizeCycleButton(): 공통 버튼과 서비스 고유 버튼(패스트푸드 하단 바, 식당 주문 메뉴판)이
 *   함께 쓰는 동작·접근성 묶음. 서비스마다 따로 순환 로직이나 상태를 두지 않는다.
 * - <TextSizeButton>: 공통 상단 바·홈·시작 화면용 버튼.
 * - <TextSizeStateLabel>: 현재 크기 이름. 가장 긴 이름만큼 자리를 잡아 두어, 이름이 바뀌어도 버튼 폭이 변하지 않는다.
 */

export interface TextSizeCycleButton {
  size: TextSize;
  /** 현재 크기 이름 (보통 / 크게 / 매우 크게) */
  sizeLabel: string;
  /** <button>에 그대로 펼쳐 넣는 속성 */
  buttonProps: {
    type: "button";
    onClick: () => void;
    onKeyDown: (e: KeyboardEvent<HTMLButtonElement>) => void;
    "aria-label": string;
    "aria-describedby": string;
    "data-text-size-cycle": "";
  };
  /** 버튼 옆에 함께 그릴 화면에 보이지 않는 요소 (설명 + 바뀐 크기 알림) */
  a11y: ReactNode;
}

const SR_ONLY: CSSProperties = {
  position: "absolute", width: 1, height: 1, padding: 0, margin: -1,
  overflow: "hidden", clip: "rect(0, 0, 0, 0)", whiteSpace: "nowrap", border: 0,
};

export function useTextSizeCycleButton(): TextSizeCycleButton {
  const { t } = useI18n();
  const { size, cycleSize } = useTextSize();
  const descId = useId();
  const sizeLabel = t(`common.textSize.${size}`);

  // 바뀐 크기 알림: 이 버튼으로 바꿨을 때만 한 번 알린다 (처음 화면을 열 때·세션 초기화 때는 알리지 않음).
  // 버튼 이름(aria-label)은 고정해 두고 현재 크기는 설명으로 주므로, 이름이 바뀌며 두 번 읽히는 일이 없다.
  const pressed = useRef(false);
  const [announce, setAnnounce] = useState("");
  useEffect(() => {
    if (!pressed.current) return;
    pressed.current = false;
    setAnnounce(t("common.textSize.announce", { size: t(`common.textSize.${size}`) }));
  }, [size, t]);

  return {
    size,
    sizeLabel,
    buttonProps: {
      type: "button",
      onClick: () => {
        pressed.current = true;
        cycleSize();
      },
      // Enter를 누르고 있으면 브라우저가 click을 반복해서 보낸다. 한 번 누름 = 한 단계가 되도록 반복 입력은 무시한다.
      onKeyDown: (e) => {
        if (e.repeat && (e.key === "Enter" || e.key === " ")) e.preventDefault();
      },
      "aria-label": t("common.textSize.button"),
      "aria-describedby": descId,
      "data-text-size-cycle": "",
    },
    a11y: (
      <>
        <span id={descId} style={SR_ONLY}>{t("common.textSize.description", { current: sizeLabel })}</span>
        <span role="status" aria-live="polite" style={SR_ONLY}>{announce}</span>
      </>
    ),
  };
}

/** 현재 크기 이름. 세 이름을 겹쳐 두고 현재 것만 보이게 해 버튼 폭을 가장 긴 이름에 맞춰 고정한다. */
export function TextSizeStateLabel({ className, style }: { className?: string; style?: CSSProperties }) {
  const { t } = useI18n();
  const { size } = useTextSize();
  return (
    <span className={`kiosk-ts-state${className ? ` ${className}` : ""}`} style={style} aria-hidden="true">
      {TEXT_SIZES.map(({ id }) => (
        <span key={id} className={id === size ? "kiosk-ts-state-on" : "kiosk-ts-state-off"}>
          {t(`common.textSize.${id}`)}
        </span>
      ))}
    </span>
  );
}

interface TextSizeButtonProps {
  /** frame: 공통 상단 바 안 (서비스 고유 버튼이 있으면 숨김) / standalone: 홈·시작 화면 */
  placement?: "frame" | "standalone";
  /** stacked: '글자 크기' 위·현재 크기 아래 (좁은 상단 바용) / inline: 아이콘 + '글자 크기 · 현재 크기' */
  variant?: "inline" | "stacked";
  className?: string;
  style?: CSSProperties;
}

/** [글자 크기 · 보통] 버튼. 누를 때마다 다음 크기로 바뀐다. */
export function TextSizeButton({ placement = "standalone", variant = "inline", className, style }: TextSizeButtonProps) {
  const { t } = useI18n();
  const frameVisible = useFrameTextSizeButtonVisible();
  const { buttonProps, a11y } = useTextSizeCycleButton();
  if (placement === "frame" && !frameVisible) return null;

  return (
    <>
      <button
        {...buttonProps}
        className={`kiosk-lang-btn kiosk-ts-btn${variant === "stacked" ? " kiosk-lang-btn--stacked kiosk-ts-btn--stacked" : ""}${className ? ` ${className}` : ""}`}
        style={style}
      >
        {variant === "stacked" ? (
          <>
            <span aria-hidden="true">{t("common.textSize.button")}</span>
            <TextSizeStateLabel className="kiosk-ts-state--sub" />
          </>
        ) : (
          <>
            <ALargeSmall size={34} strokeWidth={2.4} aria-hidden="true" />
            <span aria-hidden="true">{t("common.textSize.button")}</span>
            <span aria-hidden="true" className="kiosk-ts-dot">·</span>
            <TextSizeStateLabel />
          </>
        )}
      </button>
      {a11y}
    </>
  );
}

export type { TextSize };

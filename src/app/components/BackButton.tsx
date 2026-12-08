import type { CSSProperties } from "react";
import { ArrowLeft } from "lucide-react";
import { useI18n } from "../i18n";
import "./BackButton.css";

interface BackButtonProps {
  onClick: () => void;
  /** 화살표 옆에 함께 보이는 글자. 아이콘만으로 의미를 전달하지 않는다. */
  label?: string;
  /** light: 흰 바탕(기본) / dark: 진한 바탕 */
  tone?: "light" | "dark";
  /** 좁은 가로 공간(하단 바 등)용. 터치 영역은 88px 이상 유지 */
  compact?: boolean;
  /** 1080px보다 넓은 캔버스를 축소해 그리는 화면(은행·민원발급기: 1280/1080)에서 크기 보정용 배율 */
  boost?: number;
  disabled?: boolean;
  style?: CSSProperties;
}

/**
 * 사용자용 "뒤로가기" 공통 버튼 (기준 해상도 1080×1920).
 * 높이 96px · 글자 32px · 아이콘 48px · 굵은 테두리로 고령층도 쉽게 누를 수 있는 크기.
 */
export default function BackButton({ onClick, label, tone = "light", compact, boost = 1, disabled, style }: BackButtonProps) {
  const { t } = useI18n();
  return (
    <button
      type="button"
      className={`kiosk-back-btn${tone === "dark" ? " kiosk-back-btn--dark" : ""}${compact ? " kiosk-back-btn--compact" : ""}`}
      onClick={onClick}
      disabled={disabled}
      style={boost === 1 ? style : ({ "--kbb-k": boost, ...style } as CSSProperties)}
    >
      <ArrowLeft size={Math.round((compact ? 44 : 48) * boost)} strokeWidth={3} aria-hidden="true" />
      <span>{label ?? t("common.back")}</span>
    </button>
  );
}

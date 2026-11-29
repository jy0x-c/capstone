import { createContext, useCallback, useContext, useLayoutEffect, useMemo, useState, type ReactNode } from "react";
import { useOnEndSession } from "../i18n";
import { DEFAULT_TEXT_SIZE, nextTextSize, textScaleOf, type TextSize } from "./textSize";
import "./textSize.css";

/*
 * 전역 글자 크기 설정.
 * - 앱 최상위(LanguageProvider 안)에 하나만 둔다. 서비스 이동·뒤로가기·언어 변경·게임 진입과 복귀에도 유지된다.
 * - 저장소(localStorage 등)에는 남기지 않는다. 새로 실행하면 항상 "보통"으로 시작한다.
 * - 새 사용자 세션(endSession: '처음 화면으로', 미사용 자동 초기화)이 시작되면 "보통"으로 되돌린다.
 *   일반적인 홈 이동('전체 메뉴')에서는 바뀌지 않는다.
 */

interface TextSizeState {
  size: TextSize;
  scale: number;
  setSize: (size: TextSize) => void;
  /** 다음 크기로 한 단계 바꾼다 (보통 → 크게 → 매우 크게 → 보통) */
  cycleSize: () => void;
  /** 화면 안에 직접 놓인 글자 크기 버튼 개수 (공통 상단 바의 버튼과 중복되지 않게 하는 용도) */
  inlineControls: number;
  registerInlineControl: () => () => void;
}

const TextSizeContext = createContext<TextSizeState | null>(null);

function useTextSizeState(): TextSizeState {
  const state = useContext(TextSizeContext);
  if (!state) throw new Error("TextSizeProvider 안에서만 사용할 수 있습니다.");
  return state;
}

export function TextSizeProvider({ children }: { children: ReactNode }) {
  const [size, setSize] = useState<TextSize>(DEFAULT_TEXT_SIZE);
  const [inlineControls, setInlineControls] = useState(0);
  const scale = textScaleOf(size);

  // <html>에 두어 화면 전체(팝업 포함)가 같은 값을 쓰게 한다. 화면 맞춤 배율(transform)과는 무관하다.
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--text-scale", String(scale));
    root.dataset.textSize = size;
  }, [scale, size]);

  const reset = useCallback(() => setSize(DEFAULT_TEXT_SIZE), []);
  // 이전 값을 기준으로 계산하므로, 빠르게 여러 번 눌러도 누를 때마다 정확히 한 단계씩 바뀐다
  const cycleSize = useCallback(() => setSize((prev) => nextTextSize(prev)), []);
  useOnEndSession(reset);

  const registerInlineControl = useCallback(() => {
    setInlineControls((n) => n + 1);
    return () => setInlineControls((n) => n - 1);
  }, []);

  const value = useMemo<TextSizeState>(
    () => ({ size, scale, setSize, cycleSize, inlineControls, registerInlineControl }),
    [size, scale, cycleSize, inlineControls, registerInlineControl],
  );
  return <TextSizeContext.Provider value={value}>{children}</TextSizeContext.Provider>;
}

/** 현재 글자 크기와 변경 함수 */
export function useTextSize(): { size: TextSize; scale: number; setSize: (size: TextSize) => void; cycleSize: () => void } {
  const { size, scale, setSize, cycleSize } = useTextSizeState();
  return { size, scale, setSize, cycleSize };
}

/** 화면 안에 서비스 고유의 글자 크기 버튼이 있음을 알린다 (공통 상단 바의 버튼을 숨기기 위함). */
export function useRegisterInlineTextSizeControl() {
  const { registerInlineControl } = useTextSizeState();
  useLayoutEffect(() => registerInlineControl(), [registerInlineControl]);
}

/** 공통 상단 바가 글자 크기 버튼을 보여도 되는지 */
export function useFrameTextSizeButtonVisible(): boolean {
  return useTextSizeState().inlineControls === 0;
}

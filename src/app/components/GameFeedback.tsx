import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Check, Frown } from "lucide-react";
import "./GameFeedback.css";

// 두뇌게임 공용: 정답·오답 피드백(초성·부분 그림·흐릿한 그림·색깔 맞추기)과 그림 맞춤 상자.
// 채점·진행은 각 게임이 그대로 맡고, 여기서는 표시만 한다.

export type FeedbackResult = "correct" | "wrong";

export interface GameFeedbackData {
  result: FeedbackResult;
  /** 주 문구 아래 수평으로 보여 주는 보조 문구 */
  sub: string;
}

/** 피드백을 보여 주는 시간(ms). 주 문구와 보조 문구를 읽을 수 있게, 정답 단어가 들어가는 오답 쪽을 더 길게 둔다. */
export const FEEDBACK_MS: Record<FeedbackResult, number> = { correct: 2000, wrong: 2800 };

export const FEEDBACK_MAIN: Record<FeedbackResult, string> = { correct: "정답이에요!", wrong: "아쉬워요!" };
export const FEEDBACK_CORRECT_SUB = "잘하셨어요!";

/** 오답 뒤 정답을 공개하고 다음 문제로 넘어가는 게임용 보조 문구. 받침에 따라 '이에요/예요'를 고른다. */
export function answerRevealText(word: string): string {
  const last = word.charCodeAt(word.length - 1);
  const isHangul = last >= 0xac00 && last <= 0xd7a3;
  const hasBatchim = isHangul && (last - 0xac00) % 28 !== 0;
  return `정답은 ‘${word}’${hasBatchim ? "이에요" : "예요"}.`;
}

/**
 * 게임 본문(문제+보기) 한가운데에 띄우는 피드백.
 * - 부모는 position: relative 여야 한다. 겹쳐 그리므로 문제·보기 배치를 밀지 않는다.
 * - 화면 읽기 프로그램에는 숨긴 알림 영역 한 곳으로만 "주 문구 보조 문구"를 전한다(보이는 글자는 aria-hidden).
 */
export function GameFeedback({ feedback }: { feedback: GameFeedbackData | null }) {
  return (
    <>
      <div className="game-fb-live" role="status" aria-live="assertive" aria-atomic="true">
        {feedback ? `${FEEDBACK_MAIN[feedback.result]} ${feedback.sub}` : ""}
      </div>
      {feedback && (
        <div className={`game-fb is-${feedback.result}`} aria-hidden="true" data-game-feedback={feedback.result}>
          <div className="game-fb-panel">
            <div className="game-fb-stamp">
              <span className="game-fb-icon">
                {feedback.result === "correct"
                  ? <Check size={76} strokeWidth={3.5} />
                  : <Frown size={76} strokeWidth={2.5} />}
              </span>
              <span className="game-fb-main">{FEEDBACK_MAIN[feedback.result]}</span>
            </div>
            <div className="game-fb-sub">{feedback.sub}</div>
          </div>
        </div>
      )}
    </>
  );
}

/**
 * 고정 크기(size×size)로 그린 문제 그림을 주어진 자리에 맞춰 통째로 확대·축소한다.
 * 그림·가림(clip-path)·흐림(blur px)이 같은 배율로 함께 변하므로, 자리 크기가 달라져도 보이는 단서의 비율은 같다.
 */
export function FitSquare({ size, max = 1.3, children, style }: {
  size: number; max?: number; children: ReactNode; style?: CSSProperties;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [k, setK] = useState(1);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const w = el.clientWidth, h = el.clientHeight;
      if (w <= 0 || h <= 0) return;
      const next = Math.max(0.2, Math.min(max, w / size, h / size));
      setK(prev => (Math.abs(prev - next) < 0.002 ? prev : next));
    };
    update();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [size, max]);
  return (
    <div ref={ref} style={{ position: "relative", minWidth: 0, minHeight: 0, ...style }}>
      <div style={{
        position: "absolute", left: "50%", top: "50%", width: size, height: size,
        transform: `translate(-50%, -50%) scale(${k})`,
      }}>
        {children}
      </div>
    </div>
  );
}

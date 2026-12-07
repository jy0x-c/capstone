import { useState, useEffect, useCallback, useRef } from "react";
import BackButton from "./BackButton";
import GameMenuButton from "./GameMenuButton";
import GameLevelSelect from "./GameLevelSelect";
import { fs, fsd } from "../settings";
import { GameFeedback, FEEDBACK_MS, FEEDBACK_CORRECT_SUB, answerRevealText } from "./GameFeedback";

// 글자 크기 설정: 안내·진행 표시·버튼·결과 문구와 함께 보기 색 이름도 키운다.
// 문제 글자(색을 입힌 색 이름)는 문제 자극이라 크기를 그대로 둔다(112px).
// 본문은 문제 구역과 보기 구역이 높이를 정확히 반씩 쓰고, 정답·오답 피드백은 그 위에 겹쳐 띄운다(GameFeedback).

type GameState = "home" | "playing" | "feedback" | "roundSuccess" | "roundFail";
type Level = 1 | 2 | 3 | 4 | 5;

interface ColorDef { name: string; hex: string; }

const ALL_COLORS: ColorDef[] = [
  { name: "빨강", hex: "#ef4444" },
  { name: "파랑", hex: "#3b82f6" },
  { name: "초록", hex: "#22c55e" },
  { name: "노랑", hex: "#eab308" },
  { name: "보라", hex: "#a855f7" },
  { name: "주황", hex: "#f97316" },
];

const LEVEL_CONFIG: Record<Level, { requiredSuccess: number; timeLimit: number; label: string; stars: string; questionsPerRound: number; numColors: number }> = {
  1: { requiredSuccess: 3,        timeLimit: 7, label: "1단계", stars: "⭐",          questionsPerRound: 3, numColors: 4 },
  2: { requiredSuccess: 5,        timeLimit: 6, label: "2단계", stars: "⭐⭐",         questionsPerRound: 4, numColors: 4 },
  3: { requiredSuccess: 7,        timeLimit: 5, label: "3단계", stars: "⭐⭐⭐",        questionsPerRound: 5, numColors: 5 },
  4: { requiredSuccess: 10,       timeLimit: 4, label: "4단계", stars: "⭐⭐⭐⭐",       questionsPerRound: 5, numColors: 5 },
  5: { requiredSuccess: Infinity, timeLimit: 3, label: "5단계", stars: "⭐⭐⭐⭐⭐",      questionsPerRound: 5, numColors: 6 },
};

const THEME = {
  bg: "linear-gradient(180deg, #FFF7ED 0%, #FFEDD5 100%)",
  accent: "#f97316", accent2: "#fb923c",
  ink: "#431407", sub: "rgba(67,20,7,0.55)",
  chipBg: "rgba(255,255,255,0.7)", surface: "#ffffff",
  shadow: "0 10px 24px -12px rgba(249,115,22,0.45)",
};

interface Question {
  displayWord: string;
  displayColor: string;
  answer: string;
  choices: ColorDef[];
}

function generateQuestion(level: Level): Question {
  const { numColors } = LEVEL_CONFIG[level];
  const active = ALL_COLORS.slice(0, numColors);
  const inkColor = active[Math.floor(Math.random() * active.length)];
  const wordOptions = active.filter(c => c.name !== inkColor.name);
  const wordColor = wordOptions[Math.floor(Math.random() * wordOptions.length)];
  const others = active.filter(c => c.name !== inkColor.name)
    .sort(() => Math.random() - 0.5).slice(0, 3);
  const choices = [...others, inkColor].sort(() => Math.random() - 0.5);
  return {
    displayWord: wordColor.name,
    displayColor: inkColor.hex,
    answer: inkColor.name,
    choices,
  };
}

export default function ColorGame() {
  const [gameState, setGameState] = useState<GameState>("home");
  const [level, setLevel] = useState<Level>(1);
  const [question, setQuestion] = useState<Question | null>(null);
  const [timeLeft, setTimeLeft] = useState(7);
  const [selected, setSelected] = useState<string | null>(null);
  const [isCorrect, setIsCorrect] = useState(false);
  const [roundIndex, setRoundIndex] = useState(0);
  const [roundErrors, setRoundErrors] = useState(0);
  // 정답 피드백 후 다음 문제로 넘기는 타이머. 레벨 선택으로 나갈 때 취소해야 게임 화면으로 되돌아가지 않음
  const nextQuestionTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // 한 문제에 답이 한 번만 들어가게 막는다 (피드백 중 중복 입력 방지). 새 문제를 불러올 때 푼다.
  const answerLock = useRef(false);
  const clearNextTimer = () => {
    if (nextQuestionTimer.current) clearTimeout(nextQuestionTimer.current);
    nextQuestionTimer.current = null;
  };

  useEffect(() => () => {
    if (nextQuestionTimer.current) clearTimeout(nextQuestionTimer.current);
  }, []);

  useEffect(() => {
    const el = document.querySelector(".phone-frame") as HTMLElement;
    if (!el) return;
    el.style.overflowY = (gameState === "playing" || gameState === "feedback") ? "hidden" : "";
    return () => { el.style.overflowY = ""; };
  }, [gameState]);

  const loadQuestion = useCallback((lvl: Level) => {
    answerLock.current = false;
    setQuestion(generateQuestion(lvl));
    setSelected(null);
    setIsCorrect(false);
    setTimeLeft(LEVEL_CONFIG[lvl].timeLimit);
  }, []);

  const startGame = (lvl: Level) => {
    setLevel(lvl);
    setRoundIndex(0);
    setRoundErrors(0);
    setGameState("playing");
    loadQuestion(lvl);
  };

  const goToLevelSelect = () => {
    clearNextTimer();
    setGameState("home");
  };

  const resetRound = (lvl: Level) => {
    clearNextTimer(); // 피드백 중 다시 시작해도 이전 문제의 타이머가 새 라운드를 건드리지 않게
    setRoundIndex(0);
    setRoundErrors(0);
    loadQuestion(lvl);
    setGameState("playing");
  };

  useEffect(() => {
    if (gameState !== "playing") return;
    if (timeLeft <= 0) { handleAnswer(null); return; }
    const t = setTimeout(() => setTimeLeft(p => p - 1), 1000);
    return () => clearTimeout(t);
  }, [timeLeft, gameState]);

  const handleAnswer = (answer: string | null) => {
    if (gameState !== "playing" || selected !== null || answerLock.current) return;
    answerLock.current = true;
    const correct = answer === question?.answer;
    setSelected(answer ?? "");
    setIsCorrect(correct);
    setGameState("feedback");
    const newErrors = correct ? roundErrors : roundErrors + 1;
    const newIndex = roundIndex + 1;
    const isRoundDone = newIndex >= LEVEL_CONFIG[level].questionsPerRound;
    if (!correct) setRoundErrors(newErrors);
    nextQuestionTimer.current = setTimeout(() => {
      nextQuestionTimer.current = null;
      if (isRoundDone) {
        if (newErrors === 0) {
          setGameState("roundSuccess");
        } else setGameState("roundFail");
        setRoundIndex(0);
        setRoundErrors(0);
      } else {
        setRoundIndex(newIndex);
        loadQuestion(level);
        setGameState("playing");
      }
    }, FEEDBACK_MS[correct ? "correct" : "wrong"]);
  };

  const config = LEVEL_CONFIG[level];
  const timerPct = (timeLeft / config.timeLimit) * 100;
  const timerColor = timeLeft <= 2 ? "#ef4444" : timeLeft <= 3 ? "#f97316" : THEME.accent;

  // ── 단계 선택 화면 (timeLimit은 문제마다 다시 시작하는 제한 시간) ──
  if (gameState === "home") return (
    <GameLevelSelect
      gameId="color"
      description="글자 뜻 말고 글자 색깔을 맞춰보세요"
      levels={([1, 2, 3, 4, 5] as Level[]).map(lvl => ({
        level: lvl,
        info: [`${LEVEL_CONFIG[lvl].questionsPerRound}문제`, `문제당 ${LEVEL_CONFIG[lvl].timeLimit}초`],
      }))}
      onSelect={startGame}
    />
  );

  // ── 라운드 성공 ──
  if (gameState === "roundSuccess") {
    return (
      <div style={{ height: "100%", background: THEME.bg, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 16, padding: 24 }}>
        <div style={{ fontSize: fsd(102) }}>🎉</div>
        <h1 style={{ color: THEME.ink, textAlign: "center", fontWeight: 900, fontSize: fs(47), margin: 0, wordBreak: "keep-all", overflowWrap: "break-word" }}>완벽해요!</h1>
        <div style={{ display: "flex", gap: 12, width: "100%" }}>
          <button onClick={() => resetRound(level)} style={{ flex: 1, minHeight: 96, borderRadius: 18, border: "none", cursor: "pointer", background: THEME.accent, color: "white", fontWeight: 700, fontSize: fs(30), boxShadow: THEME.shadow }}>다음 라운드 →</button>
          <button onClick={() => setGameState("home")} style={{ flex: 1, minHeight: 96, borderRadius: 18, border: "none", cursor: "pointer", background: THEME.surface, color: THEME.ink, fontWeight: 700, fontSize: fs(30) }}>단계 선택</button>
        </div>
      </div>
    );
  }

  // ── 라운드 실패 ──
  if (gameState === "roundFail") {
    return (
      <div style={{ height: "100%", background: THEME.bg, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 16, padding: 24 }}>
        <div style={{ fontSize: fsd(102) }}>💪</div>
        <h1 style={{ color: THEME.ink, textAlign: "center", fontWeight: 900, fontSize: fs(47), margin: 0, wordBreak: "keep-all", overflowWrap: "break-word" }}>다시 도전해봐요!</h1>
        <p style={{ color: THEME.sub, textAlign: "center", fontSize: fs(24), margin: 0 }}>글자 말고 색깔을 보세요!</p>
        <button onClick={() => resetRound(level)} style={{ width: "100%", minHeight: 76, borderRadius: 18, border: "none", cursor: "pointer", background: THEME.accent, color: "white", fontWeight: 700, fontSize: fs(27), boxShadow: THEME.shadow }}>다시 도전하기!</button>
        <BackButton onClick={() => setGameState("home")} label="단계 선택으로" />
      </div>
    );
  }

  // ── 게임 화면 ──
  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column", background: THEME.bg, fontFamily: '"Pretendard", -apple-system, system-ui' }}>

      {/* 헤더 */}
      <div style={{ padding: "24px 40px 16px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <GameMenuButton />
          <div style={{ height: 57, padding: "0 28px", borderRadius: 99, display: "flex", alignItems: "center", gap: 6, background: THEME.chipBg, fontSize: fs(19), fontWeight: 600, whiteSpace: "nowrap", color: THEME.accent }}>
            <div style={{ width: 16, height: 16, borderRadius: 99, background: THEME.accent }} />
            {config.label}
          </div>
          <div style={{ height: 57, padding: "0 28px", borderRadius: 99, display: "flex", alignItems: "center", gap: 6, background: THEME.chipBg, fontSize: fs(19), fontWeight: 600, whiteSpace: "nowrap", color: timeLeft <= 2 ? "#ef4444" : THEME.ink }}>
            ⏱ {timeLeft}초
          </div>
        </div>
        <div style={{ height: 57, padding: "0 28px", borderRadius: 99, background: THEME.chipBg, display: "flex", alignItems: "center", fontSize: fs(19), fontWeight: 600, whiteSpace: "nowrap", color: THEME.accent }}>
          {roundIndex + 1} / {config.questionsPerRound}
        </div>
      </div>

      {/* 타이머 바 */}
      <div style={{ margin: "0 20px", height: 10, borderRadius: 99, background: "rgba(249,115,22,0.1)", overflow: "hidden" }}>
        <div style={{ height: "100%", width: `${timerPct}%`, background: timerColor, borderRadius: 99, transition: "width 1s linear" }} />
      </div>

      {/* 본문: 문제 구역과 보기 구역이 남는 높이를 정확히 반씩 쓴다 (글자가 커져도 서로 밀어내지 않는다) */}
      <div data-game-body="" style={{ flex: 1, minHeight: 0, position: "relative", padding: "16px 24px", display: "grid", gridTemplateRows: "minmax(0, 1fr) minmax(0, 1fr)", gap: 16 }}>

        {/* ── 문제 구역 (본문의 위쪽 절반) ── */}
        <div data-game-zone="question" style={{ minWidth: 0, minHeight: 0, boxSizing: "border-box", padding: "20px 24px", background: "white", borderRadius: 28, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", boxShadow: "0 8px 32px rgba(249,115,22,0.12)", gap: 28 }}>
          <div style={{ fontSize: fs(33), fontWeight: 800, color: THEME.ink, lineHeight: 1.4, wordBreak: "keep-all" }}>
            이 글자의 색깔은?
          </div>
          <div style={{ fontSize: 112, fontWeight: 900, color: question?.displayColor, letterSpacing: "-2px", lineHeight: 1, textShadow: `0 8px 24px ${question?.displayColor}44` }}>
            {question?.displayWord}
          </div>
          <div style={{ fontSize: fs(27), color: THEME.sub, fontWeight: 700, lineHeight: 1.4, wordBreak: "keep-all" }}>
            글자 뜻 말고 색깔을 선택!
          </div>
        </div>

        {/* ── 보기 구역 (본문의 아래쪽 절반): 2×2, 버튼이 칸을 가득 채운다 ── */}
        <div data-game-zone="choices" style={{ minWidth: 0, minHeight: 0, display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gridTemplateRows: "repeat(2, minmax(0, 1fr))", gap: 16 }}>
          {question?.choices.map((color, i) => {
            const showResult = gameState === "feedback";
            const isAnswer = color.name === question.answer;
            const isSelected = selected === color.name;
            let bg = "white", textColor = THEME.ink, border = "3px solid rgba(249,115,22,0.25)";
            if (showResult && isAnswer) { bg = "#22c55e"; textColor = "white"; border = "3px solid #16a34a"; }
            else if (showResult && isSelected && !isAnswer) { bg = "#ef4444"; textColor = "white"; border = "3px solid #dc2626"; }
            return (
              <button key={i} onClick={() => handleAnswer(color.name)}
                disabled={gameState === "feedback"}
                style={{ minWidth: 0, minHeight: 0, padding: "16px 20px", borderRadius: 28, background: bg, border, cursor: "pointer", boxShadow: "0 4px 12px rgba(0,0,0,0.06)", transition: "background 0.2s", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <span style={{ minWidth: 0, fontSize: fs(68), fontWeight: 900, lineHeight: 1.2, color: textColor, wordBreak: "keep-all", overflowWrap: "anywhere" }}>{color.name}</span>
              </button>
            );
          })}
        </div>

        {/* 정답·오답 피드백: 본문 한가운데에 겹쳐 띄운다. 오답이면 정답 색 이름을 알려 주고 다음 문제로 넘어간다. */}
        <GameFeedback feedback={gameState === "feedback"
          ? { result: isCorrect ? "correct" : "wrong", sub: isCorrect ? FEEDBACK_CORRECT_SUB : answerRevealText(question?.answer ?? "") }
          : null} />
      </div>

      {/* 하단 */}
      <div style={{ padding: "16px 40px 40px", display: "flex", gap: 10 }}>
        <button onClick={goToLevelSelect} style={{ flex: 1, height: 96, borderRadius: 16, border: "none", cursor: "pointer", background: THEME.surface, color: THEME.ink, fontSize: fs(30), fontWeight: 700, boxShadow: "inset 0 0 0 1px rgba(0,0,0,0.06)" }}>단계 선택</button>
        <button onClick={() => resetRound(level)} style={{ flex: 1, height: 96, borderRadius: 16, border: "none", cursor: "pointer", background: THEME.ink, color: "#fff", fontSize: fs(30), fontWeight: 700 }}>🔄 다시시작</button>
      </div>
    </div>
  );
}
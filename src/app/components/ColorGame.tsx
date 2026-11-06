import { useState, useEffect, useCallback, useRef } from "react";
import BackButton from "./BackButton";
import { useNavigate } from "react-router";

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
  1: { requiredSuccess: 3,        timeLimit: 7, label: "레벨 1", stars: "⭐",          questionsPerRound: 3, numColors: 4 },
  2: { requiredSuccess: 5,        timeLimit: 6, label: "레벨 2", stars: "⭐⭐",         questionsPerRound: 4, numColors: 4 },
  3: { requiredSuccess: 7,        timeLimit: 5, label: "레벨 3", stars: "⭐⭐⭐",        questionsPerRound: 5, numColors: 5 },
  4: { requiredSuccess: 10,       timeLimit: 4, label: "레벨 4", stars: "⭐⭐⭐⭐",       questionsPerRound: 5, numColors: 5 },
  5: { requiredSuccess: Infinity, timeLimit: 3, label: "레벨 5", stars: "⭐⭐⭐⭐⭐",      questionsPerRound: 5, numColors: 6 },
};

const THEME = {
  bg: "linear-gradient(180deg, #FFF7ED 0%, #FFEDD5 100%)",
  accent: "#f97316", accent2: "#fb923c",
  ink: "#431407", sub: "rgba(67,20,7,0.55)",
  chipBg: "rgba(255,255,255,0.7)", surface: "#ffffff",
  shadow: "0 10px 24px -12px rgba(249,115,22,0.45)",
};

const SUCCESS_MESSAGES = ["최고예요! 🏆", "순발력이 대단해요! ⚡", "정말 빠르시네요! 🎊", "두뇌가 건강해졌어요! 💪"];
const WRONG_MESSAGES = ["아쉬워요! 글자 말고 색을 보세요 💪", "글자에 속지 마세요! 😊", "색깔에 집중해봐요! 🔥"];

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
  const navigate = useNavigate();
  const [gameState, setGameState] = useState<GameState>("home");
  const [level, setLevel] = useState<Level>(1);
  const [question, setQuestion] = useState<Question | null>(null);
  const [timeLeft, setTimeLeft] = useState(7);
  const [selected, setSelected] = useState<string | null>(null);
  const [isCorrect, setIsCorrect] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState("");
  const [roundIndex, setRoundIndex] = useState(0);
  const [roundErrors, setRoundErrors] = useState(0);
  // 정답 피드백 후 다음 문제로 넘기는 타이머. 레벨 선택으로 나갈 때 취소해야 게임 화면으로 되돌아가지 않음
  const nextQuestionTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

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
    if (nextQuestionTimer.current) clearTimeout(nextQuestionTimer.current);
    nextQuestionTimer.current = null;
    setGameState("home");
  };

  const resetRound = (lvl: Level) => {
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
    if (gameState !== "playing" || selected !== null) return;
    const correct = answer === question?.answer;
    setSelected(answer ?? "");
    setIsCorrect(correct);
    setGameState("feedback");
    const newErrors = correct ? roundErrors : roundErrors + 1;
    const newIndex = roundIndex + 1;
    const isRoundDone = newIndex >= LEVEL_CONFIG[level].questionsPerRound;
    setFeedbackMsg(correct
      ? SUCCESS_MESSAGES[Math.floor(Math.random() * SUCCESS_MESSAGES.length)]
      : WRONG_MESSAGES[Math.floor(Math.random() * WRONG_MESSAGES.length)]
    );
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
    }, 1500);
  };

  const config = LEVEL_CONFIG[level];
  const timerPct = (timeLeft / config.timeLimit) * 100;
  const timerColor = timeLeft <= 2 ? "#ef4444" : timeLeft <= 3 ? "#f97316" : THEME.accent;

  // ── 홈 화면 ──
  if (gameState === "home") return (
    <div style={{ height: "100%", overflowY: "auto", overflowX: "hidden", background: THEME.bg, fontFamily: '"Pretendard", -apple-system, system-ui' }}>
      <div style={{ padding: "40px 40px 56px", display: "flex", flexDirection: "column", gap: 12 }}>
        <BackButton onClick={() => navigate("/game")} style={{ alignSelf: "flex-start" }} />
        <div>
          <div style={{ fontSize: 16, fontWeight: 700, letterSpacing: "0.18em", color: THEME.sub }}>BRAIN GAME</div>
          <div style={{ fontSize: 39, fontWeight: 800, color: THEME.ink, marginTop: 2 }}>색깔 맞추기 🎨</div>
          <div style={{ fontSize: 21, color: THEME.sub, marginTop: 4 }}>글자 말고 잉크 색깔을 맞춰보세요!</div>
        </div>

        {/* 게임 설명 카드 */}
        <div style={{ background: "white", borderRadius: 20, padding: "16px 18px", boxShadow: "0 4px 16px rgba(249,115,22,0.12)", border: "1px solid rgba(249,115,22,0.1)" }}>
          <div style={{ fontSize: 19, fontWeight: 700, color: THEME.sub, marginBottom: 10 }}>이렇게 하세요!</div>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{ fontSize: 54, fontWeight: 900, color: "#3b82f6" }}>초록</div>
            <div style={{ fontSize: 30, color: THEME.sub }}>→</div>
            <div style={{ display: "flex", gap: 6 }}>
              {["빨강", "파랑", "초록", "노랑"].map((w, i) => (
                <div key={i} style={{ padding: "4px 8px", borderRadius: 8, background: i === 1 ? "#1e293b" : "#f3f4f6", color: i === 1 ? "white" : "#374151", fontWeight: 800, fontSize: 18 }}>{w}</div>
              ))}
            </div>
          </div>
          <div style={{ fontSize: 18, color: THEME.sub, marginTop: 8 }}>👆 "초록"이 파란색으로 쓰였으니 "파랑" 선택!</div>
        </div>

        {([1, 2, 3, 4, 5] as Level[]).map(lvl => {
          const cfg = LEVEL_CONFIG[lvl];
          const colors = ["#f97316", "#ef4444", "#a855f7", "#3b82f6", "#1e293b"];
          return (
            <button key={lvl} onClick={() => startGame(lvl)}
              style={{ background: `linear-gradient(135deg,${colors[lvl - 1]},${colors[Math.min(lvl, 4)]})`, color: "white", padding: "16px 20px", borderRadius: 20, display: "flex", alignItems: "center", justifyContent: "space-between", cursor: "pointer", boxShadow: THEME.shadow, border: "none" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                <div style={{ width: 44, height: 44, borderRadius: 14, background: "rgba(255,255,255,0.2)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 33 }}>
                  {cfg.stars[0]}
                </div>
                <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 3 }}>
                  <span style={{ fontSize: 25, fontWeight: 800 }}>{cfg.label}</span>
                  <span style={{ fontSize: 18, opacity: 0.85 }}>{cfg.numColors}가지 색 · {cfg.timeLimit}초</span>
                </div>
              </div>
              <span style={{ fontSize: 30, opacity: 0.9 }}>▶</span>
            </button>
          );
        })}
      </div>
    </div>
  );

  // ── 라운드 성공 ──
  if (gameState === "roundSuccess") {
    return (
      <div style={{ height: "100%", background: THEME.bg, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 16, padding: 24 }}>
        <div style={{ fontSize: 102 }}>🎉</div>
        <h1 style={{ color: THEME.ink, textAlign: "center", fontWeight: 900, fontSize: 47, margin: 0 }}>완벽해요!</h1>
        <div style={{ display: "flex", gap: 12, width: "100%" }}>
          <button onClick={() => resetRound(level)} style={{ flex: 1, height: 96, borderRadius: 18, border: "none", cursor: "pointer", background: THEME.accent, color: "white", fontWeight: 700, fontSize: 30, boxShadow: THEME.shadow }}>다음 라운드 →</button>
          <button onClick={() => setGameState("home")} style={{ flex: 1, height: 96, borderRadius: 18, border: "none", cursor: "pointer", background: THEME.surface, color: THEME.ink, fontWeight: 700, fontSize: 30 }}>레벨 선택</button>
        </div>
      </div>
    );
  }

  // ── 라운드 실패 ──
  if (gameState === "roundFail") {
    return (
      <div style={{ height: "100%", background: THEME.bg, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 16, padding: 24 }}>
        <div style={{ fontSize: 102 }}>💪</div>
        <h1 style={{ color: THEME.ink, textAlign: "center", fontWeight: 900, fontSize: 47, margin: 0 }}>다시 도전해봐요!</h1>
        <p style={{ color: THEME.sub, textAlign: "center", fontSize: 24, margin: 0 }}>글자 말고 색깔을 보세요!</p>
        <button onClick={() => resetRound(level)} style={{ width: "100%", height: 76, borderRadius: 18, border: "none", cursor: "pointer", background: THEME.accent, color: "white", fontWeight: 700, fontSize: 27, boxShadow: THEME.shadow }}>다시 도전하기!</button>
        <BackButton onClick={() => setGameState("home")} label="레벨 선택으로" />
      </div>
    );
  }

  // ── 게임 화면 ──
  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column", background: THEME.bg, fontFamily: '"Pretendard", -apple-system, system-ui' }}>

      {/* 헤더 */}
      <div style={{ padding: "24px 40px 16px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <BackButton onClick={goToLevelSelect} />
          <div style={{ height: 57, padding: "0 28px", borderRadius: 99, display: "flex", alignItems: "center", gap: 6, background: THEME.chipBg, fontSize: 19, fontWeight: 600, color: THEME.accent }}>
            <div style={{ width: 16, height: 16, borderRadius: 99, background: THEME.accent }} />
            {config.label}
          </div>
          <div style={{ height: 57, padding: "0 28px", borderRadius: 99, display: "flex", alignItems: "center", gap: 6, background: THEME.chipBg, fontSize: 19, fontWeight: 600, color: timeLeft <= 2 ? "#ef4444" : THEME.ink }}>
            ⏱ {timeLeft}초
          </div>
        </div>
        <div style={{ height: 57, padding: "0 28px", borderRadius: 99, background: THEME.chipBg, display: "flex", alignItems: "center", fontSize: 19, fontWeight: 600, color: THEME.accent }}>
          {roundIndex + 1} / {config.questionsPerRound}
        </div>
      </div>

      {/* 타이머 바 */}
      <div style={{ margin: "0 20px", height: 10, borderRadius: 99, background: "rgba(249,115,22,0.1)", overflow: "hidden" }}>
        <div style={{ height: "100%", width: `${timerPct}%`, background: timerColor, borderRadius: 99, transition: "width 1s linear" }} />
      </div>

      {/* 메인 게임 영역 */}
      <div style={{ flex: 1, padding: "16px 24px", display: "flex", flexDirection: "column", gap: 16 }}>

        {/* 문제 카드 */}
        <div style={{ background: "white", borderRadius: 28, flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", boxShadow: "0 8px 32px rgba(249,115,22,0.12)", gap: 16 }}>
  <div style={{ fontSize: 33, fontWeight: 800, color: THEME.ink }}>
    이 글자의 색깔은?
  </div>
  <div style={{ fontSize: 112, fontWeight: 900, color: question?.displayColor, letterSpacing: "-2px", lineHeight: 1, textShadow: `0 8px 24px ${question?.displayColor}44` }}>
    {question?.displayWord}
  </div>
  <div style={{ fontSize: 27, color: THEME.sub, fontWeight: 700 }}>
    글자 뜻 말고 색깔을 선택!
  </div>
</div>

        {/* 답안 4개 (텍스트 버튼) */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          {question?.choices.map((color, i) => {
            const showResult = gameState === "feedback";
            const isAnswer = color.name === question.answer;
            const isSelected = selected === color.name;
            let bg = "white", textColor = THEME.ink, border = "2px solid rgba(249,115,22,0.12)";
            if (showResult && isAnswer) { bg = "#22c55e"; textColor = "white"; border = "2px solid #16a34a"; }
            else if (showResult && isSelected && !isAnswer) { bg = "#ef4444"; textColor = "white"; border = "2px solid #dc2626"; }
            return (
              <button key={i} onClick={() => handleAnswer(color.name)}
                disabled={gameState === "feedback"}
                style={{ height: 100, borderRadius: 20, background: bg, border, cursor: "pointer", boxShadow: "0 4px 12px rgba(0,0,0,0.06)", transition: "all 0.2s", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <span style={{ fontSize: 35, fontWeight: 900, color: textColor }}>{color.name}</span>
              </button>
            );
          })}
        </div>

        {/* 피드백 */}
        {gameState === "feedback" && (
          <div style={{ textAlign: "center", padding: "12px", borderRadius: 16, background: isCorrect ? "rgba(34,197,94,0.1)" : "rgba(239,68,68,0.1)", color: isCorrect ? "#16a34a" : "#dc2626", fontWeight: 700, fontSize: 21 }}>
            {isCorrect ? `✅ 정답! ${feedbackMsg}` : `❌ 정답은 "${question?.answer}"이에요! ${feedbackMsg}`}
          </div>
        )}
      </div>

      {/* 하단 */}
      <div style={{ padding: "16px 40px 40px", display: "flex", gap: 10 }}>
        <button onClick={goToLevelSelect} style={{ flex: 1, height: 96, borderRadius: 16, border: "none", cursor: "pointer", background: THEME.surface, color: THEME.ink, fontSize: 30, fontWeight: 700, boxShadow: "inset 0 0 0 1px rgba(0,0,0,0.06)" }}>레벨 선택</button>
        <button onClick={() => resetRound(level)} style={{ flex: 1, height: 96, borderRadius: 16, border: "none", cursor: "pointer", background: THEME.ink, color: "#fff", fontSize: 30, fontWeight: 700 }}>🔄 다시시작</button>
      </div>
    </div>
  );
}
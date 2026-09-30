import { useState, useEffect, useCallback, useRef } from "react";
import BackButton from "./BackButton";
import { useNavigate } from "react-router";

type GameState = "home" | "playing" | "feedback" | "roundSuccess" | "roundFail";
type Level = 1 | 2 | 3 | 4 | 5;

interface Question {
  word: string;
  chosung: string;
  category: string;
  emoji: string;
}

const QUESTIONS: Record<Level, Question[]> = {
  1: [
    { word: "사과", chosung: "ㅅ ㄱ", category: "과일", emoji: "🍎" },
    { word: "수박", chosung: "ㅅ ㅂ", category: "과일", emoji: "🍉" },
    { word: "포도", chosung: "ㅍ ㄷ", category: "과일", emoji: "🍇" },
    { word: "사자", chosung: "ㅅ ㅈ", category: "동물", emoji: "🦁" },
    { word: "오리", chosung: "ㅇ ㄹ", category: "동물", emoji: "🦆" },
    { word: "당근", chosung: "ㄷ ㄱ", category: "채소", emoji: "🥕" },
    { word: "라면", chosung: "ㄹ ㅁ", category: "음식", emoji: "🍜" },
    { word: "피자", chosung: "ㅍ ㅈ", category: "음식", emoji: "🍕" },
    { word: "의자", chosung: "ㅇ ㅈ", category: "가구", emoji: "🪑" },
    { word: "사탕", chosung: "ㅅ ㅌ", category: "간식", emoji: "🍬" },
  ],
  2: [
    { word: "강아지", chosung: "ㄱ ㅇ ㅈ", category: "동물", emoji: "🐶" },
    { word: "고양이", chosung: "ㄱ ㅇ ㅇ", category: "동물", emoji: "🐱" },
    { word: "바나나", chosung: "ㅂ ㄴ ㄴ", category: "과일", emoji: "🍌" },
    { word: "자동차", chosung: "ㅈ ㄷ ㅊ", category: "탈것", emoji: "🚗" },
    { word: "비행기", chosung: "ㅂ ㅎ ㄱ", category: "탈것", emoji: "✈️" },
    { word: "자전거", chosung: "ㅈ ㅈ ㄱ", category: "탈것", emoji: "🚲" },
    { word: "원숭이", chosung: "ㅇ ㅅ ㅇ", category: "동물", emoji: "🐒" },
    { word: "호랑이", chosung: "ㅎ ㄹ ㅇ", category: "동물", emoji: "🐯" },
    { word: "초콜릿", chosung: "ㅊ ㅋ ㄹ", category: "간식", emoji: "🍫" },
    { word: "수영복", chosung: "ㅅ ㅇ ㅂ", category: "의류", emoji: "🩱" },
  ],
  3: [
    { word: "거북이", chosung: "ㄱ ㅂ ㅇ", category: "동물", emoji: "🐢" },
    { word: "독수리", chosung: "ㄷ ㅅ ㄹ", category: "동물", emoji: "🦅" },
    { word: "고릴라", chosung: "ㄱ ㄹ ㄹ", category: "동물", emoji: "🦍" },
    { word: "삼겹살", chosung: "ㅅ ㄱ ㅅ", category: "음식", emoji: "🥩" },
    { word: "불고기", chosung: "ㅂ ㄱ ㄱ", category: "음식", emoji: "🍖" },
    { word: "태권도", chosung: "ㅌ ㄱ ㄷ", category: "스포츠", emoji: "🥋" },
    { word: "수영장", chosung: "ㅅ ㅇ ㅈ", category: "장소", emoji: "🏊" },
    { word: "도서관", chosung: "ㄷ ㅅ ㄱ", category: "장소", emoji: "📚" },
    { word: "경찰관", chosung: "ㄱ ㅊ ㄱ", category: "직업", emoji: "👮" },
    { word: "소방관", chosung: "ㅅ ㅂ ㄱ", category: "직업", emoji: "🧑‍🚒" },
  ],
  4: [
    { word: "감자튀김", chosung: "ㄱ ㅈ ㅌ ㄱ", category: "음식", emoji: "🍟" },
    { word: "샌드위치", chosung: "ㅅ ㄷ ㅇ ㅊ", category: "음식", emoji: "🥪" },
    { word: "해바라기", chosung: "ㅎ ㅂ ㄹ ㄱ", category: "식물", emoji: "🌻" },
    { word: "세탁기", chosung: "ㅅ ㅌ ㄱ", category: "가전", emoji: "👕" },
    { word: "선풍기", chosung: "ㅅ ㅍ ㄱ", category: "가전", emoji: "🌬️" },
    { word: "백화점", chosung: "ㅂ ㅎ ㅈ", category: "건물", emoji: "🏬" },
    { word: "놀이공원", chosung: "ㄴ ㅇ ㄱ ㅇ", category: "장소", emoji: "🎡" },
    { word: "스파게티", chosung: "ㅅ ㅍ ㄱ ㅌ", category: "음식", emoji: "🍝" },
    { word: "아이스크림", chosung: "ㅇ ㅇ ㅅ ㅋ ㄹ", category: "간식", emoji: "🍦" },
    { word: "텔레비전", chosung: "ㅌ ㄹ ㅂ ㅈ", category: "가전", emoji: "📺" },
  ],
  5: [
    { word: "지하철역", chosung: "ㅈ ㅎ ㅊ ㅇ", category: "장소", emoji: "🚇" },
    { word: "고속도로", chosung: "ㄱ ㅅ ㄷ ㄹ", category: "장소", emoji: "🛣️" },
    { word: "국립공원", chosung: "ㄱ ㄹ ㄱ ㅇ", category: "장소", emoji: "🌲" },
    { word: "피아노", chosung: "ㅍ ㅇ ㄴ", category: "악기", emoji: "🎹" },
    { word: "바이올린", chosung: "ㅂ ㅇ ㅇ ㄹ", category: "악기", emoji: "🎻" },
    { word: "하모니카", chosung: "ㅎ ㅁ ㄴ ㅋ", category: "악기", emoji: "🎵" },
    { word: "네잎클로버", chosung: "ㄴ ㅇ ㅋ ㄹ ㅂ", category: "식물", emoji: "🍀" },
    { word: "천문학자", chosung: "ㅊ ㅁ ㅎ ㅈ", category: "직업", emoji: "🔭" },
    { word: "대통령", chosung: "ㄷ ㅌ ㄹ", category: "직책", emoji: "🏛️" },
    { word: "청와대", chosung: "ㅊ ㅇ ㄷ", category: "장소", emoji: "🏯" },
  ],
};

const LEVEL_CONFIG: Record<Level, { requiredSuccess: number; timeLimit: number; label: string; stars: string; questionsPerRound: number }> = {
  1: { requiredSuccess: 3,        timeLimit: 30, label: "레벨 1", stars: "⭐",          questionsPerRound: 3 },
  2: { requiredSuccess: 5,        timeLimit: 25, label: "레벨 2", stars: "⭐⭐",         questionsPerRound: 4 },
  3: { requiredSuccess: 7,        timeLimit: 20, label: "레벨 3", stars: "⭐⭐⭐",        questionsPerRound: 5 },
  4: { requiredSuccess: 10,       timeLimit: 20, label: "레벨 4", stars: "⭐⭐⭐⭐",       questionsPerRound: 5 },
  5: { requiredSuccess: Infinity, timeLimit: 15, label: "레벨 5", stars: "⭐⭐⭐⭐⭐",      questionsPerRound: 5 },
};

const THEME = {
  bg: "linear-gradient(180deg, #EEF2FF 0%, #E0E7FF 100%)",
  accent: "#6366f1",
  accent2: "#818cf8",
  ink: "#1e1b4b",
  sub: "rgba(30,27,75,0.55)",
  chipBg: "rgba(255,255,255,0.7)",
  surface: "#ffffff",
  shadow: "0 10px 24px -12px rgba(99,102,241,0.45)",
};

const SUCCESS_MESSAGES = ["최고예요! 🏆", "두뇌가 10년 젊어졌어요! ✨", "정말 대단해요! 🎊", "두뇌가 건강해졌어요! 💪"];
const WRONG_MESSAGES = ["아쉬워요! 다시 도전해봐요 💪", "괜찮아요, 다음엔 맞출 수 있어요! 😊", "익숙해지면 잘 할거에요! 🔥"];

function generateChoices(correctWord: string, level: Level): string[] {
  const allWords: string[] = [];
  ([1, 2, 3, 4, 5] as Level[]).forEach(l => {
    QUESTIONS[l].forEach(q => {
      if (q.word !== correctWord && !allWords.includes(q.word)) allWords.push(q.word);
    });
  });
  const wrong = allWords.sort(() => Math.random() - 0.5).slice(0, 3);
  return [...wrong, correctWord].sort(() => Math.random() - 0.5);
}

export default function ChosungGame() {
  const navigate = useNavigate();
  const [gameState, setGameState] = useState<GameState>("home");
  const [level, setLevel] = useState<Level>(1);
  const [currentQ, setCurrentQ] = useState<Question | null>(null);
  const [choices, setChoices] = useState<string[]>([]);
  const [timeLeft, setTimeLeft] = useState(30);
  const [selected, setSelected] = useState<string | null>(null);
  const [isCorrect, setIsCorrect] = useState(false);
  const [hintUsed, setHintUsed] = useState(false);
  const [eliminatedChoice, setEliminatedChoice] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState("");
  const [shownWords, setShownWords] = useState<string[]>([]);
  const [roundIndex, setRoundIndex] = useState(0);
  const [roundErrors, setRoundErrors] = useState(0);
  // 정답 피드백 후 다음 문제로 넘기는 타이머. 레벨 선택으로 나갈 때 취소해야 게임 화면으로 되돌아가지 않음
  const nextQuestionTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (nextQuestionTimer.current) clearTimeout(nextQuestionTimer.current);
  }, []);

  useEffect(() => {
    const phoneFrame = document.querySelector(".phone-frame") as HTMLElement;
    if (!phoneFrame) return;
    phoneFrame.style.overflowY = (gameState === "playing" || gameState === "feedback") ? "hidden" : "";
    return () => { phoneFrame.style.overflowY = ""; };
  }, [gameState]);

  const loadQuestion = useCallback((lvl: Level, currentShown: string[]) => {
    let pool = QUESTIONS[lvl].filter(q => !currentShown.includes(q.word));
    if (pool.length === 0) {
      pool = QUESTIONS[lvl];
      setShownWords([]);
    }
    const q = pool[Math.floor(Math.random() * pool.length)];
    const c = generateChoices(q.word, lvl);
    setCurrentQ(q);
    setChoices(c);
    setSelected(null);
    setIsCorrect(false);
    setHintUsed(false);
    setEliminatedChoice(null);
    setTimeLeft(LEVEL_CONFIG[lvl].timeLimit);
    setShownWords(prev => [...prev, q.word]);
  }, []);

  const startGame = (lvl: Level) => {
    setLevel(lvl);
    setShownWords([]);
    setRoundIndex(0);
    setRoundErrors(0);
    setGameState("playing");
    loadQuestion(lvl, []);
  };

  const goToLevelSelect = () => {
    if (nextQuestionTimer.current) clearTimeout(nextQuestionTimer.current);
    nextQuestionTimer.current = null;
    setGameState("home");
  };

  const resetRound = (lvl: Level) => {
    setShownWords([]);
    setRoundIndex(0);
    setRoundErrors(0);
    loadQuestion(lvl, []);
    setGameState("playing");
  };

  useEffect(() => {
    if (gameState !== "playing") return;
    if (timeLeft <= 0) {
      handleAnswer(null);
      return;
    }
    const timer = setTimeout(() => setTimeLeft(t => t - 1), 1000);
    return () => clearTimeout(timer);
  }, [timeLeft, gameState]);

  const handleAnswer = (answer: string | null) => {
    if (gameState !== "playing" || selected !== null) return;
    const correct = answer === currentQ?.word;
    setSelected(answer ?? "");
    setIsCorrect(correct);
    setGameState("feedback");

    const newErrors = correct ? roundErrors : roundErrors + 1;
    const newIndex = roundIndex + 1;
    const isRoundDone = newIndex >= LEVEL_CONFIG[level].questionsPerRound;

    if (correct) {
      setFeedbackMsg(SUCCESS_MESSAGES[Math.floor(Math.random() * SUCCESS_MESSAGES.length)]);
    } else {
      setRoundErrors(newErrors);
      setFeedbackMsg(WRONG_MESSAGES[Math.floor(Math.random() * WRONG_MESSAGES.length)]);
    }

    nextQuestionTimer.current = setTimeout(() => {
      nextQuestionTimer.current = null;
      if (isRoundDone) {
        if (newErrors === 0) {
          setGameState("roundSuccess");
        } else {
          setGameState("roundFail");
        }
        setRoundIndex(0);
        setRoundErrors(0);
      } else {
        setRoundIndex(newIndex);
        loadQuestion(level, shownWords);
        setGameState("playing");
      }
    }, 1500);
  };

  const useHint = () => {
    if (hintUsed || gameState !== "playing") return;
    setHintUsed(true);
    const wrong = choices.filter(c => c !== currentQ?.word && c !== eliminatedChoice);
    if (wrong.length > 0) setEliminatedChoice(wrong[Math.floor(Math.random() * wrong.length)]);
  };

  const config = LEVEL_CONFIG[level];
  const timerPct = (timeLeft / config.timeLimit) * 100;
  const timerColor = timeLeft <= 5 ? "#ef4444" : timeLeft <= 10 ? "#f97316" : THEME.accent;

  // 홈 화면
  if (gameState === "home") {
    return (
      <div style={{ height: "100%", overflowY: "auto", background: THEME.bg, fontFamily: '"Pretendard", -apple-system, system-ui' }}>
        <div style={{ padding: "40px 40px 56px", display: "flex", flexDirection: "column", gap: 12 }}>
          <BackButton onClick={() => navigate("/game")} style={{ alignSelf: "flex-start" }} />
          <div>
            <div style={{ fontSize: 16, fontWeight: 700, letterSpacing: "0.18em", color: THEME.sub }}>BRAIN GAME</div>
            <div style={{ fontSize: 39, fontWeight: 800, color: THEME.ink, marginTop: 2 }}>초성 게임 💬</div>
            <div style={{ fontSize: 21, color: THEME.sub, marginTop: 4 }}>초성을 보고 단어를 맞춰보세요!</div>
          </div>
          {([1, 2, 3, 4, 5] as Level[]).map(lvl => {
            const cfg = LEVEL_CONFIG[lvl];
            const colors = ["#6366f1","#8b5cf6","#a855f7","#ec4899","#f43f5e"];
            return (
              <button key={lvl} onClick={() => startGame(lvl)}
                style={{ background: `linear-gradient(135deg, ${colors[lvl-1]}, ${colors[Math.min(lvl, 4)]})`, color: "white", padding: "16px 20px", borderRadius: 20, display: "flex", alignItems: "center", justifyContent: "space-between", cursor: "pointer", boxShadow: THEME.shadow, border: "none" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                  <div style={{ width: 44, height: 44, borderRadius: 14, background: "rgba(255,255,255,0.2)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 33 }}>
                    {cfg.stars[0]}
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 3 }}>
                    <span style={{ fontSize: 25, fontWeight: 800 }}>{cfg.label}</span>
                    <span style={{ fontSize: 18, opacity: 0.85 }}>{cfg.questionsPerRound}문제 세트 · {cfg.timeLimit}초</span>
                  </div>
                </div>
                <span style={{ fontSize: 30, opacity: 0.9 }}>▶</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // 라운드 성공
  if (gameState === "roundSuccess") {
    return (
      <div style={{ height: "100%", background: THEME.bg, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 16, padding: 24, fontFamily: '"Pretendard", system-ui' }}>
        <div style={{ fontSize: 102 }}>🎉</div>
        <h1 style={{ color: THEME.ink, textAlign: "center", fontWeight: 900, fontSize: 47, margin: 0 }}>완벽해요!</h1>
        <div style={{ display: "flex", gap: 12, width: "100%" }}>
          <button onClick={() => resetRound(level)} style={{ flex: 1, height: 96, borderRadius: 18, border: "none", cursor: "pointer", background: THEME.accent, color: "white", fontWeight: 700, fontSize: 30, boxShadow: THEME.shadow }}>다음 라운드 →</button>
          <button onClick={() => setGameState("home")} style={{ flex: 1, height: 96, borderRadius: 18, border: "none", cursor: "pointer", background: THEME.surface, color: THEME.ink, fontWeight: 700, fontSize: 30 }}>레벨 선택</button>
        </div>
      </div>
    );
  }

  // 라운드 실패
  if (gameState === "roundFail") {
    return (
      <div style={{ height: "100%", background: THEME.bg, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 16, padding: 24, fontFamily: '"Pretendard", system-ui' }}>
        <div style={{ fontSize: 102 }}>💪</div>
        <h1 style={{ color: THEME.ink, textAlign: "center", fontWeight: 900, fontSize: 47, margin: 0 }}>다시 도전해봐요!</h1>
        <p style={{ color: THEME.sub, textAlign: "center", fontSize: 24, margin: 0 }}>모두 맞춰야 성공이에요!</p>
        <button onClick={() => resetRound(level)} style={{ width: "100%", height: 76, borderRadius: 18, border: "none", cursor: "pointer", background: THEME.accent, color: "white", fontWeight: 700, fontSize: 27, boxShadow: THEME.shadow }}>다시 도전하기!</button>
        <BackButton onClick={() => setGameState("home")} label="레벨 선택으로" />
      </div>
    );
  }

  // 게임 화면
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
          <div style={{ height: 57, padding: "0 28px", borderRadius: 99, display: "flex", alignItems: "center", gap: 6, background: THEME.chipBg, fontSize: 19, fontWeight: 600, color: timeLeft <= 10 ? "#ef4444" : THEME.ink }}>
            ⏱ {timeLeft}초
          </div>
        </div>
        <button onClick={useHint} disabled={hintUsed || gameState === "feedback"}
          style={{ height: 57, padding: "0 28px", borderRadius: 99, border: "none", cursor: hintUsed ? "default" : "pointer", background: hintUsed ? THEME.chipBg : THEME.accent, color: hintUsed ? THEME.sub : "white", fontWeight: 700, fontSize: 21, boxShadow: hintUsed ? "none" : THEME.shadow }}>
          💡 {hintUsed ? "사용됨" : "힌트"}
        </button>
      </div>

      {/* 타이머 바 */}
      <div style={{ margin: "0 20px", height: 14, borderRadius: 99, background: "rgba(99,102,241,0.1)", overflow: "hidden" }}>
        <div style={{ height: "100%", width: `${timerPct}%`, background: timerColor, borderRadius: 99, transition: "width 1s linear" }} />
      </div>

      {/* 라운드 진행 */}
      <div style={{ margin: "8px 20px 0", display: "flex", justifyContent: "space-between" }}>
        <span style={{ color: THEME.sub, fontSize: 18, fontWeight: 700 }}>
          문제: <span style={{ color: THEME.accent }}>{roundIndex + 1}</span> / {config.questionsPerRound}
        </span>
      </div>

      {/* 문제 카드 */}
      <div style={{ flex: 1, padding: "12px 20px", display: "flex", flexDirection: "column", gap: 20 }}>

        {/* 카테고리 + 이모지 */}
        <div style={{ background: "white", borderRadius: 24, padding: "20px", textAlign: "center", flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 32, boxShadow: "0 6px 20px rgba(99,102,241,0.12)" }}>
          <div style={{ fontSize: 420, lineHeight: 1 }}>{currentQ?.emoji}</div>
          <div style={{ fontSize: 56, fontWeight: 800, color: THEME.ink, background: "rgba(99,102,241,0.12)", padding: "12px 44px", borderRadius: 99 }}>
            {currentQ?.category}
          </div>
        </div>

        {/* 초성 */}
        <div style={{ background: `linear-gradient(135deg, ${THEME.accent}, ${THEME.accent2})`, borderRadius: 24, padding: "32px 20px", textAlign: "center", boxShadow: THEME.shadow }}>
          <div style={{ fontSize: 18, fontWeight: 700, color: "rgba(255,255,255,0.75)", letterSpacing: "0.1em", marginBottom: 8 }}>초성을 보고 단어를 맞춰보세요!</div>
          <div style={{ fontSize: 85, fontWeight: 900, color: "white", letterSpacing: "0.3em", lineHeight: 1 }}>
            {currentQ?.chosung}
          </div>
        </div>

        {/* 보기 4개 */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
          {choices.map((choice, i) => {
            const isEliminated = choice === eliminatedChoice;
            const isSelected = selected === choice;
            const showResult = gameState === "feedback";
            const isAnswer = choice === currentQ?.word;
            let bg = "white", color = THEME.ink, border = "2px solid rgba(99,102,241,0.1)", opacity = 1;
            if (isEliminated) { opacity = 0.3; }
            else if (showResult && isAnswer) { bg = "#22c55e"; color = "white"; border = "2px solid #16a34a"; }
            else if (showResult && isSelected && !isAnswer) { bg = "#ef4444"; color = "white"; border = "2px solid #dc2626"; }
            return (
              <button key={i} onClick={() => !isEliminated && handleAnswer(choice)}
                disabled={isEliminated || gameState === "feedback"}
                style={{ height: 113, borderRadius: 18, background: bg, color, fontWeight: 800, fontSize: 27, border, boxShadow: "0 4px 12px rgba(0,0,0,0.06)", cursor: isEliminated ? "default" : "pointer", opacity, transition: "all 0.2s" }}>
                {choice}
              </button>
            );
          })}
        </div>

        {/* 피드백 */}
        {gameState === "feedback" && (
          <div style={{ textAlign: "center", padding: "12px", borderRadius: 16, background: isCorrect ? "rgba(34,197,94,0.1)" : "rgba(239,68,68,0.1)", color: isCorrect ? "#16a34a" : "#dc2626", fontWeight: 700, fontSize: 23 }}>
            {isCorrect ? `✅ 정답! ${feedbackMsg}` : `❌ 정답은 "${currentQ?.word}" 입니다. ${feedbackMsg}`}
          </div>
        )}
      </div>

      {/* 하단 */}
      <div style={{ padding: "16px 40px 40px", display: "flex", gap: 10 }}>
        <button onClick={goToLevelSelect} style={{ flex: 1, height: 96, borderRadius: 16, border: "none", cursor: "pointer", background: THEME.surface, color: THEME.ink, fontSize: 30, fontWeight: 700, boxShadow: "inset 0 0 0 1px rgba(0,0,0,0.06)" }}>
          레벨 선택
        </button>
        <button onClick={() => resetRound(level)} style={{ flex: 1, height: 96, borderRadius: 16, border: "none", cursor: "pointer", background: THEME.ink, color: "#fff", fontSize: 30, fontWeight: 700 }}>
          🔄 다시시작
        </button>
      </div>
    </div>
  );
}
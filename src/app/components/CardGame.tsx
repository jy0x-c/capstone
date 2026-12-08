import { useState, useEffect, useCallback, useRef } from "react";
import BackButton from "./BackButton";
import GameMenuButton from "./GameMenuButton";
import GameLevelSelect from "./GameLevelSelect";
import { fs, fsd } from "../settings";

// 글자 크기 설정: 안내·점수·버튼·결과 문구만 키운다. 카드(게임판) 크기·배치와 카드 위 그림은 고정한다.
// 카드판 위쪽 한 줄 문구는 줄 높이를 보통 크기 값(px)으로 고정해, 글자가 커져도 카드판이 밀리지 않게 한다.

type GameState = "home" | "playing" | "success" | "fail";
type Level = 1 | 2 | 3 | 4 | 5;
interface Card { id: number; emoji: string; isFlipped: boolean; isMatched: boolean; }

const THEME = {
  bg: 'linear-gradient(180deg, #FFF1E0 0%, #FFE0E8 60%, #F5D9FF 100%)',
  ink: '#2A1E18', sub: 'rgba(42,30,24,0.55)',
  accent: '#FF6F5C', accent2: '#FFB347',
  cardBack: 'linear-gradient(135deg, #FF6F5C 0%, #FF9A6E 50%, #FFC36B 100%)',
  cardFront: '#FFFFFF',
  cardMatched: 'linear-gradient(135deg, #E9F8E5 0%, #D8F0E0 100%)',
  progressTrack: 'rgba(42,30,24,0.08)',
  progressFill: 'linear-gradient(90deg, #FF6F5C, #FFB347)',
  shadow: '0 10px 24px -12px rgba(255,111,92,0.45)',
  chipBg: 'rgba(255,255,255,0.7)',
  surface: '#FFFBF5',
};

// previewMs: 게임 시작 직후 모든 카드를 앞면으로 보여 주는 시간(ms). 이 시간이 지나면 카드를 다시 뒤집고 게임을 시작한다
const LEVEL_CONFIG: Record<Level, { pairs: number; timeLimit: number; requiredSuccess: number; label: string; stars: string; cols: number; previewMs: number }> = {
  1: { pairs: 2, timeLimit: 90,  requiredSuccess: 3,        label: "1단계", stars: "⭐",     cols: 2, previewMs: 1000 },
  2: { pairs: 3, timeLimit: 75,  requiredSuccess: 5,        label: "2단계", stars: "⭐⭐",    cols: 3, previewMs: 1500 },
  3: { pairs: 4, timeLimit: 60,  requiredSuccess: 7,        label: "3단계", stars: "⭐⭐⭐",   cols: 3, previewMs: 3000 },
  4: { pairs: 6, timeLimit: 90,  requiredSuccess: 10,       label: "4단계", stars: "⭐⭐⭐⭐",  cols: 3, previewMs: 4000 },
  5: { pairs: 8, timeLimit: 120, requiredSuccess: Infinity, label: "5단계", stars: "⭐⭐⭐⭐⭐", cols: 4, previewMs: 5000 },
};

const EMOJIS = ["🍓","🍊","🍋","🍉","🍇","🥝","🍑","🥥","🍎","🍌","🫐","🍒","🍍","🥭","🍐","🍈"];
const SUCCESS_MESSAGES = ["최고예요! 🏆","두뇌가 10년 젊어졌어요! ✨","두뇌가 건강해졌어요! 💪","정말 대단해요! 🎊"];
const FAIL_MESSAGES = ["다시 도전해볼까요? 💪","익숙해지면 잘 할거에요! 😊","다시 연습해 봅시다! 🔥"];

function fmtTime(s: number) {
  const m = Math.floor(s / 60).toString().padStart(2, '0');
  const r = (s % 60).toString().padStart(2, '0');
  return `${m}:${r}`;
}

function CardBackPattern({ kind }: { kind: string }) {
  const color = 'rgba(255,255,255,0.22)';
  if (kind === 'dots') return (
    <svg width="100%" height="100%" style={{ position: 'absolute', inset: 0 }}>
      <defs><pattern id="dp" x="0" y="0" width="14" height="14" patternUnits="userSpaceOnUse">
        <circle cx="7" cy="7" r="1.6" fill={color} />
      </pattern></defs>
      <rect width="100%" height="100%" fill="url(#dp)" />
    </svg>
  );
  return (
    <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <svg width="38%" height="38%" viewBox="0 0 24 24">
        <path d="M12 2 L14.4 9.4 L22 9.4 L15.8 14 L18.2 21.4 L12 16.8 L5.8 21.4 L8.2 14 L2 9.4 L9.6 9.4 Z" fill={color} />
      </svg>
    </div>
  );
}

function GameCard({ emoji, state, onClick, size }: { emoji: string; state: 'back' | 'front' | 'matched'; onClick: () => void; size: number }) {
  const flipped = state !== 'back';
  const matched = state === 'matched';
  return (
    <button onClick={onClick} style={{ width: size, height: size, padding: 0, border: 'none', background: 'transparent', perspective: 800, cursor: 'pointer', position: 'relative' }}>
      <div style={{ width: '100%', height: '100%', position: 'relative', transformStyle: 'preserve-3d', transition: 'transform 460ms cubic-bezier(.2,.9,.25,1.2)', transform: flipped ? 'rotateY(180deg)' : 'rotateY(0)' }}>
        <div style={{ position: 'absolute', inset: 0, borderRadius: 18, background: THEME.cardBack, boxShadow: THEME.shadow + ', inset 0 1px 0 rgba(255,255,255,0.35)', overflow: 'hidden', backfaceVisibility: 'hidden' }}>
          <CardBackPattern kind="dots" />
          <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '45%', background: 'linear-gradient(180deg, rgba(255,255,255,0.28), rgba(255,255,255,0))' }} />
        </div>
        <div style={{ position: 'absolute', inset: 0, borderRadius: 18, background: matched ? THEME.cardMatched : THEME.cardFront, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: size * 0.48, lineHeight: 1, boxShadow: matched ? `inset 0 0 0 1.5px ${THEME.accent2}` : '0 6px 14px -8px rgba(0,0,0,0.18)', transform: 'rotateY(180deg)', backfaceVisibility: 'hidden', transition: 'background 280ms' }}>
          <span style={{ transform: matched ? 'scale(0.78)' : 'scale(1)', transition: 'transform 320ms cubic-bezier(.2,.9,.25,1.2)', opacity: matched ? 0.55 : 1 }}>{emoji}</span>
          {matched && (
            <div style={{ position: 'absolute', top: 6, right: 6, width: 22, height: 22, borderRadius: 99, background: THEME.accent2, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none">
                <path d="M5 12.5 10 17.5 19 7.5" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </div>
          )}
        </div>
      </div>
    </button>
  );
}

export default function GamePage() {
  const [gameState, setGameState] = useState<GameState>("home");
  const [level, setLevel] = useState<Level>(1);
  const [cards, setCards] = useState<Card[]>([]);
  const [flippedCards, setFlippedCards] = useState<number[]>([]);
  const [matchedPairs, setMatchedPairs] = useState(0);
  const [timeLeft, setTimeLeft] = useState(90);
  const [elapsed, setElapsed] = useState(0);
  const [message, setMessage] = useState("");
  const [hintUsed, setHintUsed] = useState(false);
  const [isHinting, setIsHinting] = useState(false);
  const [isChecking, setIsChecking] = useState(false);
  // 시작 직후 전체 카드를 보여 주는 중. 이 동안은 카드·힌트를 누를 수 없고 제한 시간도 줄지 않는다
  const [isPreviewing, setIsPreviewing] = useState(false);
  // 카드 확인·힌트 후 실행되는 지연 작업. 레벨 선택으로 나갈 때 모두 취소해야 이전 판의 결과가 새 화면에 끼어들지 않음
  const pendingTimers = useRef(new Set<ReturnType<typeof setTimeout>>());

  const runLater = (fn: () => void, ms: number) => {
    const id = setTimeout(() => { pendingTimers.current.delete(id); fn(); }, ms);
    pendingTimers.current.add(id);
  };

  const clearPendingTimers = () => {
    pendingTimers.current.forEach(clearTimeout);
    pendingTimers.current.clear();
  };

  useEffect(() => clearPendingTimers, []);

  const goToLevelSelect = () => {
    clearPendingTimers();
    setGameState("home");
  };
  useEffect(() => {
    const phoneFrame = document.querySelector(".phone-frame") as HTMLElement;
    if (!phoneFrame) return;
    phoneFrame.style.overflowY = gameState === "playing" ? "hidden" : "";
    return () => { phoneFrame.style.overflowY = ""; };
  }, [gameState]);

  const initCards = useCallback((lvl: Level): Card[] => {
    const { pairs } = LEVEL_CONFIG[lvl];
    const selected = EMOJIS.slice(0, pairs);
    const doubled = [...selected, ...selected];
    return doubled.sort(() => Math.random() - 0.5).map((emoji, idx) => ({ id: idx, emoji, isFlipped: false, isMatched: false }));
  }, []);

  const startGame = (lvl: Level) => {
    // 이전 판의 미리보기·카드 확인 타이머가 새 판에 끼어들지 않게 먼저 취소
    clearPendingTimers();
    setLevel(lvl);
    // 처음에는 모든 카드를 앞면으로 보여 주고, 단계별 미리보기 시간이 지나면 다시 뒤집는다
    setCards(initCards(lvl).map(c => ({ ...c, isFlipped: true })));
    setIsPreviewing(true);
    runLater(() => {
      setCards(prev => prev.map(c => ({ ...c, isFlipped: false })));
      setIsPreviewing(false);
    }, LEVEL_CONFIG[lvl].previewMs);
    setFlippedCards([]);
    setMatchedPairs(0);
    setTimeLeft(LEVEL_CONFIG[lvl].timeLimit);
    setElapsed(0);
    setHintUsed(false);
    setIsHinting(false);
    setIsChecking(false);
    setGameState("playing");
  };

  // 제한 시간은 미리보기가 끝난 뒤부터 줄어든다
  useEffect(() => {
    if (gameState !== "playing" || isPreviewing) return;
    if (timeLeft <= 0) {
      setMessage(FAIL_MESSAGES[Math.floor(Math.random() * FAIL_MESSAGES.length)]);
      setGameState("fail");
      return;
    }
    const timer = setTimeout(() => { setTimeLeft(t => t - 1); setElapsed(e => e + 1); }, 1000);
    return () => clearTimeout(timer);
  }, [timeLeft, gameState, isPreviewing]);

  const handleSuccess = useCallback(() => {
    const msg = SUCCESS_MESSAGES[Math.floor(Math.random() * SUCCESS_MESSAGES.length)];
    setMessage(msg);
    setGameState("success");
  }, []);

  const handleCardClick = (id: number) => {
    if (isPreviewing || isChecking || isHinting || gameState !== "playing") return;
    const card = cards[id];
    if (card.isFlipped || card.isMatched || flippedCards.length >= 2) return;
    const newCards = cards.map(c => c.id === id ? { ...c, isFlipped: true } : c);
    setCards(newCards);
    const newFlipped = [...flippedCards, id];
    setFlippedCards(newFlipped);
    if (newFlipped.length === 2) {
      setIsChecking(true);
      const [first, second] = newFlipped;
      if (newCards[first].emoji === newCards[second].emoji) {
        runLater(() => {
          setCards(prev => prev.map(c => c.id === first || c.id === second ? { ...c, isMatched: true } : c));
          setMatchedPairs(p => {
            const next = p + 1;
            if (next === LEVEL_CONFIG[level].pairs) handleSuccess();
            return next;
          });
          setFlippedCards([]);
          setIsChecking(false);
        }, 500);
      } else {
        runLater(() => {
          setCards(prev => prev.map(c => c.id === first || c.id === second ? { ...c, isFlipped: false } : c));
          setFlippedCards([]);
          setIsChecking(false);
        }, 750);
      }
    }
  };

  const useHint = () => {
    if (hintUsed || isHinting || isPreviewing) return;
    setHintUsed(true);
    setIsHinting(true);
    const hintPairs = level <= 2 ? 1 : 2;
    setCards(prev => {
      const unmatched = prev.filter(c => !c.isMatched);
      const emojis = [...new Set(unmatched.map(c => c.emoji))];
      const selected = new Set(emojis.sort(() => Math.random() - 0.5).slice(0, hintPairs));
      return prev.map(c => selected.has(c.emoji) && !c.isMatched ? { ...c, isFlipped: true } : c);
    });
    runLater(() => {
      setCards(prev => prev.map(c => c.isMatched ? c : { ...c, isFlipped: false }));
      setFlippedCards([]);
      setIsHinting(false);
    }, 2000);
  };

  const config = LEVEL_CONFIG[level];
  const cols = config.cols;
  const gap = 16;
  const boardW = 848 - 64;
  const cardSize = (boardW - gap * (cols - 1)) / cols;

  // 레벨3 특수 배치 포지션 (4x4 격자, 대각선 + 가운데)
  const level3Positions = [
    { col: 1, row: 1 }, { col: 4, row: 1 },
    { col: 2, row: 2 }, { col: 3, row: 2 },
    { col: 2, row: 3 }, { col: 3, row: 3 },
    { col: 1, row: 4 }, { col: 4, row: 4 },
  ];
  const level3CardSize = (boardW - gap * 3) / 4;

  // 단계 선택 화면 (timeLimit은 한 판 전체 제한 시간)
  if (gameState === "home") {
    return (
      <GameLevelSelect
        gameId="card"
        description="같은 카드를 찾아 짝을 맞춰보세요"
        levels={([1, 2, 3, 4, 5] as Level[]).map(lvl => ({
          level: lvl,
          info: [`카드 ${LEVEL_CONFIG[lvl].pairs * 2}장`, `제한 시간 ${LEVEL_CONFIG[lvl].timeLimit}초`],
        }))}
        onSelect={startGame}
      />
    );
  }

  // 성공 화면
  if (gameState === "success") {
    return (
      <div style={{ height: "100%", background: THEME.bg, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 16, padding: 24, fontFamily: '"Pretendard", system-ui' }}>
        <div style={{ fontSize: fsd(102) }}>🎉</div>
        <h1 style={{ color: THEME.ink, textAlign: "center", fontWeight: 900, fontSize: fs(47), margin: 0, wordBreak: "keep-all", overflowWrap: "break-word" }}>{message}</h1>
        <p style={{ color: THEME.sub, textAlign: "center", fontSize: fs(21), margin: 0 }}>⏱ {fmtTime(elapsed)}</p>
        <div style={{ display: "flex", gap: 12, marginTop: 8, width: "100%" }}>
          <button onClick={() => startGame(level)} style={{ flex: 1, minHeight: 96, borderRadius: 18, border: "none", cursor: "pointer", background: THEME.surface, color: THEME.ink, fontWeight: 700, fontSize: fs(30), boxShadow: "inset 0 0 0 1px rgba(0,0,0,0.06)" }}>🔄 다시 하기</button>
          <button onClick={() => setGameState("home")} style={{ flex: 1, minHeight: 96, borderRadius: 18, border: "none", cursor: "pointer", background: THEME.accent, color: "white", fontWeight: 700, fontSize: fs(30), boxShadow: THEME.shadow }}>단계 선택</button>
        </div>
      </div>
    );
  }

  // 실패 화면
  if (gameState === "fail") {
    return (
      <div style={{ height: "100%", background: THEME.bg, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 16, padding: 24, fontFamily: '"Pretendard", system-ui' }}>
        <div style={{ fontSize: fsd(102) }}>💪</div>
        <h1 style={{ color: THEME.ink, textAlign: "center", fontWeight: 900, fontSize: fs(47), margin: 0, wordBreak: "keep-all", overflowWrap: "break-word" }}>{message}</h1>
        <button onClick={() => startGame(level)} style={{ width: "100%", minHeight: 76, borderRadius: 18, border: "none", cursor: "pointer", background: THEME.accent, color: "white", fontWeight: 700, fontSize: fs(27), boxShadow: THEME.shadow }}>다시 도전하기!</button>
        <BackButton onClick={() => setGameState("home")} label="단계 선택으로" />
      </div>
    );
  }

  // 게임 화면
  const pct = Math.round((matchedPairs / config.pairs) * 100);

  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column", background: THEME.bg, fontFamily: '"Pretendard", -apple-system, system-ui, sans-serif', WebkitFontSmoothing: 'antialiased' }}>

      {/* 상단 타이틀 */}
      <div style={{ padding: "16px 24px 8px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <GameMenuButton />
          <div>
          <div style={{ fontSize: fs(15), fontWeight: 700, letterSpacing: "0.18em", color: THEME.sub }}>MEMORY MATCH</div>
          <div style={{ fontSize: fs(30), fontWeight: 800, color: isPreviewing ? THEME.accent : THEME.ink, marginTop: 1 }}>
            {isPreviewing ? "카드 위치를 기억하세요!" : "카드를 짝지어 봐요"}
          </div>
          </div>
        </div>
        <div style={{ width: 40, height: 40, borderRadius: 99, background: THEME.chipBg, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 30 }}>🏆</div>
      </div>

      {/* 칩 헤더 */}
      <div style={{ padding: "0 24px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <div style={{ display: "flex", gap: 8 }}>
          <div style={{ height: 57, padding: "0 28px", borderRadius: 99, display: "flex", alignItems: "center", gap: 6, background: THEME.chipBg, boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.5)", fontSize: fs(19), fontWeight: 600, color: THEME.accent, whiteSpace: "nowrap" }}>
            <div style={{ width: 16, height: 16, borderRadius: 99, background: THEME.accent }} />
            {config.label}
          </div>
          <div style={{ height: 57, padding: "0 28px", borderRadius: 99, display: "flex", alignItems: "center", gap: 6, background: THEME.chipBg, boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.5)", fontSize: fs(19), fontWeight: 600, color: timeLeft <= 10 ? "#ef4444" : THEME.ink, whiteSpace: "nowrap" }}>
            ⏱ {fmtTime(timeLeft)}
          </div>
        </div>
        <button onClick={useHint} disabled={hintUsed || isPreviewing} style={{ height: 44, padding: "0 16px", borderRadius: 99, border: "none", cursor: hintUsed || isPreviewing ? "default" : "pointer", background: hintUsed ? THEME.chipBg : THEME.accent, color: hintUsed ? THEME.sub : "white", fontWeight: 700, fontSize: fs(21), whiteSpace: "nowrap", display: "flex", alignItems: "center", gap: 6, boxShadow: hintUsed ? "none" : THEME.shadow, opacity: isPreviewing ? 0.5 : 1 }}>
          💡 {hintUsed ? "사용됨" : "힌트"}
        </button>
      </div>

      {/* 프로그레스 */}
      <div style={{ padding: "14px 24px 6px" }}>
        {/* 줄 높이 28.5px = 보통 크기(19px × 1.5)의 값. 글자가 커져도 이 줄 높이가 그대로라 카드판이 밀리지 않는다 */}
        <div style={{ display: "flex", justifyContent: "space-between", height: 28.5, marginBottom: 8 }}>
          <span style={{ color: THEME.sub, fontSize: fs(16), fontWeight: 700, letterSpacing: "0.04em", lineHeight: "24px" }}>MATCHED</span>
          <span style={{ fontSize: fs(19), fontWeight: 700, lineHeight: "28.5px" }}>
            <span style={{ color: THEME.accent }}>{matchedPairs}</span>
            <span style={{ color: THEME.sub }}> / {config.pairs}</span>
          </span>
        </div>
        <div style={{ height: 10, borderRadius: 99, background: THEME.progressTrack, position: "relative", overflow: "hidden" }}>
          <div style={{ position: "absolute", inset: 0, width: `${pct}%`, background: THEME.progressFill, borderRadius: 99, transition: "width 480ms cubic-bezier(.2,.9,.25,1.2)" }} />
        </div>
      </div>

      {/* 카드 보드 */}
      <div style={{ flex: 1, minHeight: 0, padding: "10px 24px", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
        {level === 3 ? (
          // 레벨3 특수 배치: 대각선 4개 + 가운데 4개
          <div style={{ display: "grid", gridTemplateColumns: `repeat(4, ${level3CardSize}px)`, gridTemplateRows: `repeat(4, ${level3CardSize}px)`, gap, width: boardW }}>
            {cards.map((card, i) => (
              <div key={card.id} style={{ gridColumn: level3Positions[i].col, gridRow: level3Positions[i].row }}>
                <GameCard
                  emoji={card.emoji}
                  state={card.isMatched ? 'matched' : card.isFlipped ? 'front' : 'back'}
                  onClick={() => handleCardClick(card.id)}
                  size={level3CardSize}
                />
              </div>
            ))}
          </div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: `repeat(${cols}, 1fr)`, gap, width: boardW }}>
            {cards.map(card => (
              <GameCard
                key={card.id}
                emoji={card.emoji}
                state={card.isMatched ? 'matched' : card.isFlipped ? 'front' : 'back'}
                onClick={() => handleCardClick(card.id)}
                size={cardSize}
              />
            ))}
          </div>
        )}
      </div>

      {/* 하단 버튼 */}
      <div style={{ padding: "16px 40px 40px", display: "flex", gap: 10 }}>
        <button onClick={goToLevelSelect} style={{ flex: 1, height: 96, borderRadius: 18, display: "flex", alignItems: "center", justifyContent: "center", gap: 8, border: "none", cursor: "pointer", background: THEME.surface, color: THEME.ink, fontSize: fs(30), fontWeight: 700, boxShadow: "inset 0 0 0 1px rgba(0,0,0,0.06)" }}>
          단계 선택
        </button>
        <button onClick={() => startGame(level)} style={{ flex: 1, height: 96, borderRadius: 18, display: "flex", alignItems: "center", justifyContent: "center", gap: 8, border: "none", cursor: "pointer", background: THEME.ink, color: "#fff", fontSize: fs(30), fontWeight: 700, boxShadow: "0 10px 24px -14px rgba(0,0,0,0.4)" }}>
          🔄 다시 시작
        </button>
      </div>
    </div>
  );
}
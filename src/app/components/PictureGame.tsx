import { useState, useEffect, useCallback, useRef } from "react";
import BackButton from "./BackButton";
import { useNavigate } from "react-router";

type GameState = "home" | "playing" | "feedback" | "roundSuccess" | "roundFail";
type Level = 1 | 2 | 3 | 4 | 5;
type CropPos = "topLeft"|"topCenter"|"topRight"|"midLeft"|"center"|"midRight"|"botLeft"|"botCenter"|"botRight";

interface QuizItem {
  word: string; code: string; category: string; difficulty: 1|2|3|4|5;
}

const CDN = (code: string) =>
  `/emoji/${code.toLowerCase()}.svg`;

const CROP_POSITIONS: CropPos[] = [
  "topLeft","topCenter","topRight",
  "midLeft","center","midRight",
  "botLeft","botCenter","botRight",
];

// clipAmount: 각 바깥쪽에서 클리핑할 % (클수록 더 가려짐)
function getClipPath(clipAmount: number, hintLevel: number, pos: CropPos): string {
  const scale = hintLevel === 0 ? 1 : hintLevel === 1 ? 0.42 : 0;
  const c = clipAmount * scale;
  const h = c / 2;
  const map: Record<CropPos, [number,number,number,number]> = {
    topLeft:    [0, c, c, 0],
    topCenter:  [0, h, c, h],
    topRight:   [0, 0, c, c],
    midLeft:    [h, c, h, 0],
    center:     [h, h, h, h],
    midRight:   [h, 0, h, c],
    botLeft:    [c, c, 0, 0],
    botCenter:  [c, h, 0, h],
    botRight:   [c, 0, 0, c],
  };
  const [t, r, b, l] = map[pos];
  return `inset(${t.toFixed(1)}% ${r.toFixed(1)}% ${b.toFixed(1)}% ${l.toFixed(1)}% round 16px)`;
}

const ALL_ITEMS: QuizItem[] = [
  // 과일 (13개)
  { word:"사과",      code:"1F34E", category:"과일", difficulty:1 },
  { word:"바나나",    code:"1F34C", category:"과일", difficulty:1 },
  { word:"수박",      code:"1F349", category:"과일", difficulty:1 },
  { word:"오렌지",    code:"1F34A", category:"과일", difficulty:1 },
  { word:"딸기",      code:"1F353", category:"과일", difficulty:2 },
  { word:"포도",      code:"1F347", category:"과일", difficulty:2 },
  { word:"레몬",      code:"1F34B", category:"과일", difficulty:2 },
  { word:"체리",      code:"1F352", category:"과일", difficulty:3 },
  { word:"파인애플",  code:"1F34D", category:"과일", difficulty:3 },
  { word:"복숭아",    code:"1F351", category:"과일", difficulty:3 },
  { word:"키위",      code:"1F95D", category:"과일", difficulty:4 },
  { word:"망고",      code:"1F96D", category:"과일", difficulty:4 },
  { word:"멜론",      code:"1F348", category:"과일", difficulty:4 },
  // 동물 (21개)
  { word:"강아지",    code:"1F436", category:"동물", difficulty:1 },
  { word:"고양이",    code:"1F431", category:"동물", difficulty:1 },
  { word:"코끼리",    code:"1F418", category:"동물", difficulty:1 },
  { word:"토끼",      code:"1F430", category:"동물", difficulty:1 },
  { word:"곰",        code:"1F43B", category:"동물", difficulty:2 },
  { word:"사자",      code:"1F981", category:"동물", difficulty:2 },
  { word:"펭귄",      code:"1F427", category:"동물", difficulty:2 },
  { word:"나비",      code:"1F98B", category:"동물", difficulty:2 },
  { word:"소",        code:"1F404", category:"동물", difficulty:2 },
  { word:"말",        code:"1F434", category:"동물", difficulty:2 },
  { word:"여우",      code:"1F98A", category:"동물", difficulty:3 },
  { word:"기린",      code:"1F992", category:"동물", difficulty:3 },
  { word:"상어",      code:"1F988", category:"동물", difficulty:3 },
  { word:"고래",      code:"1F40B", category:"동물", difficulty:3 },
  { word:"거북이",    code:"1F422", category:"동물", difficulty:3 },
  { word:"악어",      code:"1F40A", category:"동물", difficulty:4 },
  { word:"낙타",      code:"1F42A", category:"동물", difficulty:4 },
  { word:"하마",      code:"1F99B", category:"동물", difficulty:4 },
  { word:"플라밍고",  code:"1F9A9", category:"동물", difficulty:5 },
  { word:"앵무새",    code:"1F99C", category:"동물", difficulty:5 },
  { word:"독수리",    code:"1F985", category:"동물", difficulty:5 },
  // 탈것 (10개)
  { word:"자동차",    code:"1F697", category:"탈것", difficulty:1 },
  { word:"버스",      code:"1F68C", category:"탈것", difficulty:1 },
  { word:"비행기",    code:"2708-FE0F",  category:"탈것", difficulty:2 },
  { word:"자전거",    code:"1F6B2", category:"탈것", difficulty:2 },
  { word:"트럭",      code:"1F69A", category:"탈것", difficulty:2 },
  { word:"기차",      code:"1F686", category:"탈것", difficulty:3 },
  { word:"헬리콥터",  code:"1F681", category:"탈것", difficulty:3 },
  { word:"배",        code:"1F6A2", category:"탈것", difficulty:4 },
  { word:"오토바이",  code:"1F3CD-FE0F", category:"탈것", difficulty:4 },
  { word:"로켓",      code:"1F680", category:"탈것", difficulty:5 },
  // 음식 (12개)
  { word:"피자",      code:"1F355", category:"음식", difficulty:1 },
  { word:"햄버거",    code:"1F354", category:"음식", difficulty:1 },
  { word:"빵",        code:"1F35E", category:"음식", difficulty:1 },
  { word:"치킨",      code:"1F357", category:"음식", difficulty:2 },
  { word:"초밥",      code:"1F363", category:"음식", difficulty:2 },
  { word:"라면",      code:"1F35C", category:"음식", difficulty:2 },
  { word:"케이크",    code:"1F382", category:"음식", difficulty:3 },
  { word:"도넛",      code:"1F369", category:"음식", difficulty:3 },
  { word:"아이스크림",code:"1F366", category:"음식", difficulty:3 },
  { word:"주먹밥",    code:"1F359", category:"음식", difficulty:4 },
  { word:"타코",      code:"1F32E", category:"음식", difficulty:4 },
  { word:"팝콘",      code:"1F37F", category:"음식", difficulty:4 },
  // 자연 (8개)
  { word:"무지개",    code:"1F308", category:"자연", difficulty:2 },
  { word:"태양",      code:"2600-FE0F",  category:"자연", difficulty:2 },
  { word:"구름",      code:"2601-FE0F",  category:"자연", difficulty:2 },
  { word:"번개",      code:"26A1",  category:"자연", difficulty:3 },
  { word:"눈사람",    code:"26C4",  category:"자연", difficulty:3 },
  { word:"화산",      code:"1F30B", category:"자연", difficulty:4 },
  { word:"달",        code:"1F319", category:"자연", difficulty:4 },
  { word:"별",        code:"2B50",  category:"자연", difficulty:4 },
  // 식물 (7개)
  { word:"해바라기",  code:"1F33B", category:"식물", difficulty:3 },
  { word:"장미",      code:"1F339", category:"식물", difficulty:3 },
  { word:"나무",      code:"1F333", category:"식물", difficulty:3 },
  { word:"버섯",      code:"1F344", category:"식물", difficulty:3 },
  { word:"선인장",    code:"1F335", category:"식물", difficulty:4 },
  { word:"튤립",      code:"1F337", category:"식물", difficulty:4 },
  { word:"클로버",    code:"1F340", category:"식물", difficulty:4 },
  // 악기 (6개)
  { word:"기타",      code:"1F3B8", category:"악기", difficulty:4 },
  { word:"트럼펫",    code:"1F3BA", category:"악기", difficulty:4 },
  { word:"바이올린",  code:"1F3BB", category:"악기", difficulty:5 },
  { word:"드럼",      code:"1F941", category:"악기", difficulty:5 },
  { word:"피아노",    code:"1F3B9", category:"악기", difficulty:5 },
  { word:"색소폰",    code:"1F3B7", category:"악기", difficulty:5 },
];

const LEVEL_CONFIG: Record<Level, {
  requiredSuccess:number; timeLimit:number; label:string; stars:string;
  questionsPerRound:number; clipAmount:number; difficulties:number[];
}> = {
  1: { requiredSuccess:3,        timeLimit:40, label:"레벨 1", stars:"⭐",          questionsPerRound:3, clipAmount:35, difficulties:[1] },
  2: { requiredSuccess:5,        timeLimit:35, label:"레벨 2", stars:"⭐⭐",         questionsPerRound:4, clipAmount:43, difficulties:[1,2] },
  3: { requiredSuccess:7,        timeLimit:30, label:"레벨 3", stars:"⭐⭐⭐",        questionsPerRound:5, clipAmount:50, difficulties:[2,3] },
  4: { requiredSuccess:10,       timeLimit:25, label:"레벨 4", stars:"⭐⭐⭐⭐",       questionsPerRound:5, clipAmount:56, difficulties:[3,4] },
  5: { requiredSuccess:Infinity, timeLimit:20, label:"레벨 5", stars:"⭐⭐⭐⭐⭐",      questionsPerRound:5, clipAmount:62, difficulties:[4,5] },
};

const THEME = {
  bg:"linear-gradient(180deg, #ECFDF5 0%, #D1FAE5 100%)",
  accent:"#10b981", accent2:"#34d399",
  ink:"#064E3B", sub:"rgba(6,78,59,0.55)",
  chipBg:"rgba(255,255,255,0.7)", surface:"#ffffff",
  shadow:"0 10px 24px -12px rgba(16,185,129,0.45)",
};

const SUCCESS_MESSAGES = ["최고예요! 🏆","눈이 정말 좋으시네요! ✨","정말 대단해요! 🎊","두뇌가 건강해졌어요! 💪"];
const WRONG_MESSAGES = ["아쉬워요! 다시 도전해봐요 💪","괜찮아요, 다음엔 맞출 수 있어요! 😊","조금만 더 집중해봐요! 🔥"];

function generateChoices(correct: QuizItem): string[] {
  const sameCategory = ALL_ITEMS.filter(
    item => item.category === correct.category && item.word !== correct.word
  );
  const pool = sameCategory.length >= 3 ? sameCategory
    : ALL_ITEMS.filter(item => item.word !== correct.word);
  const wrong = pool.sort(() => Math.random() - 0.5).slice(0, 3);
  return [...wrong.map(i => i.word), correct.word].sort(() => Math.random() - 0.5);
}

export default function PictureGame() {
  const navigate = useNavigate();
  const [gameState, setGameState] = useState<GameState>("home");
  const [level, setLevel] = useState<Level>(1);
  const [currentItem, setCurrentItem] = useState<QuizItem|null>(null);
  const [choices, setChoices] = useState<string[]>([]);
  const [timeLeft, setTimeLeft] = useState(40);
  const [selected, setSelected] = useState<string|null>(null);
  const [isCorrect, setIsCorrect] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState("");
  const [hintLevel, setHintLevel] = useState(0);
  const [hintsLeft, setHintsLeft] = useState(2);
  const [cropPos, setCropPos] = useState<CropPos>("center");
  const [shownWords, setShownWords] = useState<string[]>([]);
  const [roundIndex, setRoundIndex] = useState(0);
  const [roundErrors, setRoundErrors] = useState(0);
  // 정답 피드백 후 다음 문제로 넘기는 타이머. 레벨 선택으로 나갈 때 취소해야 게임 화면으로 되돌아가지 않음
  const nextQuestionTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (nextQuestionTimer.current) clearTimeout(nextQuestionTimer.current);
  }, []);
  const [imgLoaded, setImgLoaded] = useState(false);

  useEffect(() => {
    const el = document.querySelector(".phone-frame") as HTMLElement;
    if (!el) return;
    el.style.overflowY = (gameState==="playing"||gameState==="feedback") ? "hidden" : "";
    return () => { el.style.overflowY=""; };
  }, [gameState]);

  const loadQuestion = useCallback((lvl: Level, shown: string[]) => {
    const { difficulties } = LEVEL_CONFIG[lvl];
    let pool = ALL_ITEMS.filter(
      item => difficulties.includes(item.difficulty) && !shown.includes(item.word)
    );
    if (pool.length === 0) {
      pool = ALL_ITEMS.filter(item => difficulties.includes(item.difficulty));
      setShownWords([]);
    }
    const q = pool[Math.floor(Math.random() * pool.length)];
    const pos = CROP_POSITIONS[Math.floor(Math.random() * CROP_POSITIONS.length)];
    setCurrentItem(q);
    setChoices(generateChoices(q));
    setCropPos(pos);
    setSelected(null);
    setIsCorrect(false);
    setTimeLeft(LEVEL_CONFIG[lvl].timeLimit);
    setHintLevel(0);
    setHintsLeft(2);
    setImgLoaded(false);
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
    if (timeLeft <= 0) { handleAnswer(null); return; }
    const t = setTimeout(() => setTimeLeft(p => p-1), 1000);
    return () => clearTimeout(t);
  }, [timeLeft, gameState]);

  const handleAnswer = (answer: string|null) => {
    if (gameState !== "playing" || selected !== null) return;
    const correct = answer === currentItem?.word;
    setSelected(answer ?? "");
    setIsCorrect(correct);
    setGameState("feedback");
    const newErrors = correct ? roundErrors : roundErrors+1;
    const newIndex = roundIndex+1;
    const isRoundDone = newIndex >= LEVEL_CONFIG[level].questionsPerRound;
    setFeedbackMsg(correct
      ? SUCCESS_MESSAGES[Math.floor(Math.random()*SUCCESS_MESSAGES.length)]
      : WRONG_MESSAGES[Math.floor(Math.random()*WRONG_MESSAGES.length)]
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
        loadQuestion(level, shownWords);
        setGameState("playing");
      }
    }, 1600);
  };

  const useHint = () => {
    if (hintsLeft <= 0 || gameState !== "playing") return;
    setHintLevel(prev => Math.min(prev+1, 2));
    setHintsLeft(prev => prev-1);
  };

  const config = LEVEL_CONFIG[level];
  const timerPct = (timeLeft / config.timeLimit) * 100;
  const timerColor = timeLeft<=5?"#ef4444":timeLeft<=10?"#f97316":THEME.accent;
  const clipPath = currentItem ? getClipPath(config.clipAmount, hintLevel, cropPos) : "";

  // ── 홈 화면 ──
  if (gameState === "home") return (
    <div style={{ height:"100%", overflowY:"auto", overflowX:"hidden", background:THEME.bg, fontFamily:'"Pretendard", -apple-system, system-ui' }}>
      <div style={{ padding:"40px 40px 56px", display:"flex", flexDirection:"column", gap:12 }}>
        <BackButton onClick={() => navigate("/game")} style={{ alignSelf: "flex-start" }} />
        <div>
          <div style={{ fontSize:16, fontWeight:700, letterSpacing:"0.18em", color:THEME.sub }}>BRAIN GAME</div>
          <div style={{ fontSize:39, fontWeight:800, color:THEME.ink, marginTop:2 }}>부분 그림 맞추기 🖼️</div>
          <div style={{ fontSize:21, color:THEME.sub, marginTop:4 }}>그림 일부만 보고 무엇인지 맞춰보세요!</div>
        </div>
        {([1,2,3,4,5] as Level[]).map(lvl => {
          const cfg = LEVEL_CONFIG[lvl];
          const colors = ["#10b981","#059669","#0d9488","#0891b2","#0284c7"];
          return (
            <button key={lvl} onClick={() => startGame(lvl)}
              style={{ background:`linear-gradient(135deg,${colors[lvl-1]},${colors[Math.min(lvl,4)]})`, color:"white", padding:"16px 20px", borderRadius:20, display:"flex", alignItems:"center", justifyContent:"space-between", cursor:"pointer", boxShadow:THEME.shadow, border:"none" }}>
              <div style={{ display:"flex", alignItems:"center", gap:14 }}>
                <div style={{ width:44, height:44, borderRadius:14, background:"rgba(255,255,255,0.2)", display:"flex", alignItems:"center", justifyContent:"center", fontSize:33 }}>
                  {cfg.stars[0]}
                </div>
                <div style={{ display:"flex", flexDirection:"column", alignItems:"flex-start", gap:3 }}>
                  <span style={{ fontSize:25, fontWeight:800 }}>{cfg.label}</span>
                  <span style={{ fontSize:18, opacity:0.85 }}>{cfg.questionsPerRound}문제 세트 · {cfg.timeLimit}초</span>
                </div>
              </div>
              <span style={{ fontSize:30, opacity:0.9 }}>▶</span>
            </button>
          );
        })}
        <div style={{ textAlign:"center", fontSize:15, color:THEME.sub }}>이미지: Twemoji (Apache 2.0, Twitter)</div>
      </div>
    </div>
  );

  // ── 라운드 성공 ──
  if (gameState === "roundSuccess") {
    return (
      <div style={{ height:"100%", background:THEME.bg, display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", gap:16, padding:24 }}>
        <div style={{ fontSize:102 }}>🎉</div>
        <h1 style={{ color:THEME.ink, textAlign:"center", fontWeight:900, fontSize:47, margin:0 }}>완벽해요!</h1>
        <div style={{ display:"flex", gap:12, width:"100%" }}>
          <button onClick={() => resetRound(level)} style={{ flex:1, height:96, borderRadius:18, border:"none", cursor:"pointer", background:THEME.accent, color:"white", fontWeight:700, fontSize:30, boxShadow:THEME.shadow }}>다음 라운드 →</button>
          <button onClick={() => setGameState("home")} style={{ flex:1, height:96, borderRadius:18, border:"none", cursor:"pointer", background:THEME.surface, color:THEME.ink, fontWeight:700, fontSize:30 }}>레벨 선택</button>
        </div>
      </div>
    );
  }

  // ── 라운드 실패 ──
  if (gameState === "roundFail") {
    return (
      <div style={{ height:"100%", background:THEME.bg, display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", gap:16, padding:24 }}>
        <div style={{ fontSize:102 }}>💪</div>
        <h1 style={{ color:THEME.ink, textAlign:"center", fontWeight:900, fontSize:47, margin:0 }}>다시 도전해봐요!</h1>
        <p style={{ color:THEME.sub, textAlign:"center", fontSize:24, margin:0 }}>모두 맞춰야 성공이에요!</p>
        <button onClick={() => resetRound(level)} style={{ width:"100%", height:76, borderRadius:18, border:"none", cursor:"pointer", background:THEME.accent, color:"white", fontWeight:700, fontSize:27, boxShadow:THEME.shadow }}>다시 도전하기!</button>
        <BackButton onClick={() => setGameState("home")} label="레벨 선택으로" />
      </div>
    );
  }

  // ── 게임 화면 ──
  return (
    <div style={{ height:"100%", display:"flex", flexDirection:"column", background:THEME.bg, fontFamily:'"Pretendard", -apple-system, system-ui' }}>

      {/* 헤더 */}
      <div style={{ padding:"24px 40px 16px", display:"flex", alignItems:"center", justifyContent:"space-between" }}>
        <div style={{ display:"flex", alignItems:"center", gap:8 }}>
          <BackButton onClick={goToLevelSelect} />
          <div style={{ height:57, padding:"0 28px", borderRadius:99, display:"flex", alignItems:"center", gap:6, background:THEME.chipBg, fontSize:19, fontWeight:600, color:THEME.accent }}>
            <div style={{ width:16, height:16, borderRadius:99, background:THEME.accent }} />
            {config.label}
          </div>
          <div style={{ height:57, padding:"0 28px", borderRadius:99, display:"flex", alignItems:"center", gap:6, background:THEME.chipBg, fontSize:19, fontWeight:600, color:timeLeft<=10?"#ef4444":THEME.ink }}>
            ⏱ {timeLeft}초
          </div>
        </div>
        <div style={{ height:57, padding:"0 28px", borderRadius:99, background:THEME.chipBg, display:"flex", alignItems:"center", fontSize:19, fontWeight:600, color:THEME.accent }}>
          {roundIndex+1} / {config.questionsPerRound}
        </div>
      </div>

      {/* 타이머 바 */}
      <div style={{ margin:"0 20px", height:14, borderRadius:99, background:"rgba(16,185,129,0.1)", overflow:"hidden" }}>
        <div style={{ height:"100%", width:`${timerPct}%`, background:timerColor, borderRadius:99, transition:"width 1s linear" }} />
      </div>

      {/* 문제 영역 */}
      <div style={{ flex:1, padding:"20px 40px", display:"flex", flexDirection:"column", gap:20 }}>

        {/* 카테고리 + 힌트 */}
        <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between" }}>
          <span style={{ fontSize:19, fontWeight:700, color:THEME.sub, background:"rgba(16,185,129,0.1)", padding:"4px 16px", borderRadius:99 }}>
            {currentItem?.category} 카테고리
          </span>
          <button onClick={useHint} disabled={hintsLeft<=0 || gameState==="feedback"}
            style={{ height:54, padding:"0 32px", borderRadius:99, border:"none", cursor:hintsLeft>0?"pointer":"default", background:hintsLeft>0?THEME.accent:THEME.chipBg, color:hintsLeft>0?"white":THEME.sub, fontWeight:700, fontSize:19, boxShadow:hintsLeft>0?THEME.shadow:"none" }}>
            💡 힌트 ({hintsLeft}회)
          </button>
        </div>

        {/* 부분 그림 */}
        <div style={{ display:"flex", alignItems:"center", justifyContent:"center" }}>
          <div style={{ width:520, height:520, borderRadius:48, background:"white", boxShadow:"0 12px 32px rgba(16,185,129,0.2)", display:"flex", alignItems:"center", justifyContent:"center", overflow:"hidden", position:"relative" }}>
            {!imgLoaded && (
              <div style={{ position:"absolute", inset:0, display:"flex", alignItems:"center", justifyContent:"center", fontSize:47 }}>⏳</div>
            )}
            {currentItem && (
              <img
                key={currentItem.code}
                src={CDN(currentItem.code)}
                alt="?"
                onLoad={() => setImgLoaded(true)}
                style={{
                  width:500, height:500,
                  clipPath,
                  transition:"clip-path 0.5s cubic-bezier(.2,.9,.25,1.2)",
                  opacity:imgLoaded?1:0,
                }}
              />
            )}
          </div>
        </div>

        {/* 힌트 단계 표시 */}
        <div style={{ display:"flex", alignItems:"center", justifyContent:"center", gap:6 }}>
          {[0,1,2].map(i => (
            <div key={i} style={{ width:20, height:20, borderRadius:99, background:i<=hintLevel?THEME.accent:"rgba(16,185,129,0.2)", transition:"background 0.3s" }} />
          ))}
          <span style={{ fontSize:18, color:THEME.sub, marginLeft:6 }}>
            {hintLevel===0?"힌트를 눌러 더 보기":hintLevel===1?"조금 더 공개됐어요!":"거의 다 보여요!"}
          </span>
        </div>

        {/* 4지선다 */}
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10 }}>
          {choices.map((choice, i) => {
            const showResult = gameState==="feedback";
            const isAnswer = choice===currentItem?.word;
            const isSelected = selected===choice;
            let bg="white", color=THEME.ink, border="2px solid rgba(16,185,129,0.15)";
            if (showResult&&isAnswer) { bg="#22c55e"; color="white"; border="2px solid #16a34a"; }
            else if (showResult&&isSelected&&!isAnswer) { bg="#ef4444"; color="white"; border="2px solid #dc2626"; }
            return (
              <button key={i} onClick={() => handleAnswer(choice)}
                disabled={gameState==="feedback"}
                style={{ height:113, borderRadius:18, background:bg, color, fontWeight:800, fontSize:25, border, boxShadow:"0 4px 12px rgba(0,0,0,0.06)", cursor:"pointer", transition:"all 0.2s" }}>
                {choice}
              </button>
            );
          })}
        </div>

        {/* 피드백 */}
        {gameState==="feedback" && (
          <div style={{ textAlign:"center", padding:"10px", borderRadius:16, background:isCorrect?"rgba(34,197,94,0.1)":"rgba(239,68,68,0.1)", color:isCorrect?"#16a34a":"#dc2626", fontWeight:700, fontSize:21 }}>
            {isCorrect?`✅ 정답! ${feedbackMsg}`:`❌ 정답은 "${currentItem?.word}" 입니다. ${feedbackMsg}`}
          </div>
        )}
      </div>

      {/* 하단 */}
      <div style={{ padding:"16px 40px 40px", display:"flex", gap:10 }}>
        <button onClick={goToLevelSelect} style={{ flex:1, height:96, borderRadius:16, border:"none", cursor:"pointer", background:THEME.surface, color:THEME.ink, fontSize:30, fontWeight:700, boxShadow:"inset 0 0 0 1px rgba(0,0,0,0.06)" }}>
          레벨 선택
        </button>
        <button onClick={() => resetRound(level)} style={{ flex:1, height:96, borderRadius:16, border:"none", cursor:"pointer", background:THEME.ink, color:"#fff", fontSize:30, fontWeight:700 }}>
          🔄 다시시작
        </button>
      </div>
    </div>
  );
}
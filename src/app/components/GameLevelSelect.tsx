import type { CSSProperties } from "react";
import { ChevronRight } from "lucide-react";
import GameMenuButton from "./GameMenuButton";
import { getBrainGame, type BrainGameId } from "./brainGames";
import "./GameLevelSelect.css";

// 다섯 게임 모두 1단계에서 5단계로 갈수록 설정(문제 수·제한 시간·카드 수 등)이 어려워진다.
const DIFFICULTY_NAMES = ["가장 쉬워요", "쉬워요", "보통이에요", "어려워요", "가장 어려워요"];

export interface GameLevelOption<L extends number> {
  level: L;
  /** 각 게임의 LEVEL_CONFIG에서 만든 짧은 정보 (예: ["카드 4장", "제한 시간 90초"]) */
  info: string[];
}

interface GameLevelSelectProps<L extends number> {
  /** 게임 이름·아이콘·색은 brainGames.ts에서 가져온다 */
  gameId: BrainGameId;
  description: string;
  levels: GameLevelOption<L>[];
  onSelect: (level: L) => void;
  footnote?: string;
}

/**
 * 브레인게임 공통 단계 선택 화면 (기준 해상도 1080×1920, 공통 상단 바 아래 1820px 영역).
 * 모든 단계는 처음부터 고를 수 있고, 실제 시작은 각 게임의 startGame에 맡긴다.
 */
export default function GameLevelSelect<L extends number>({ gameId, description, levels, onSelect, footnote }: GameLevelSelectProps<L>) {
  const game = getBrainGame(gameId);
  const Icon = game.icon;

  return (
    <div className="game-level-page">
      <div className="game-level-header">
        <div className="game-level-header-row">
          <GameMenuButton className="game-level-menu-btn" />
        </div>
        <div className="game-level-identity" style={{ "--game-color": game.color, "--game-tint": game.tint } as CSSProperties}>
          <span className="game-level-icon" aria-hidden="true">
            <Icon size={64} strokeWidth={2} />
          </span>
          <h1 className="game-level-title">{game.title}</h1>
        </div>
        <p className="game-level-desc">{description}</p>
        <p className="game-level-guide">원하는 단계를 눌러 시작하세요</p>
      </div>

      <div className="game-level-grid">
        {levels.map((opt, i) => (
          <button
            key={opt.level}
            type="button"
            className="game-level-card"
            onClick={() => onSelect(opt.level)}
          >
            <span className="game-level-num">{opt.level}단계</span>
            <span className="game-level-name">{DIFFICULTY_NAMES[i]}</span>
            {/* 난이도 막대: 숫자·문구를 보조하는 표시 (채운 칸 수 = 단계) */}
            <span className="game-level-meter" aria-hidden="true">
              {levels.map((_, k) => (
                <span key={k} className={k <= i ? "is-on" : undefined} />
              ))}
            </span>
            <span className="game-level-info">
              {opt.info.map((item, j) => (
                <span key={item}>
                  {j > 0 && <span className="game-level-info-sep" aria-hidden="true"> · </span>}
                  <span className="game-level-info-item">{item}</span>
                </span>
              ))}
            </span>
            <span className="game-level-start">
              시작하기
              <ChevronRight size={34} strokeWidth={3} aria-hidden="true" />
            </span>
          </button>
        ))}
      </div>

      {footnote && <p className="game-level-footnote">{footnote}</p>}
    </div>
  );
}

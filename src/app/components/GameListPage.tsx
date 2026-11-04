import type { CSSProperties } from "react";
import { useNavigate } from "react-router";
import { ChevronRight } from "lucide-react";
import { BRAIN_GAMES } from "./brainGames";
import "./GameListPage.css";

export default function GameListPage() {
  const navigate = useNavigate();

  return (
    <div className="game-list-page">
      <div className="game-list-header">
        <h1 className="game-list-title">두뇌 게임</h1>
        <p className="game-list-guide">하고 싶은 게임을 눌러 주세요</p>
      </div>

      <div className="game-list-grid">
        {BRAIN_GAMES.map(game => {
          const Icon = game.icon;
          return (
            <button
              key={game.id}
              type="button"
              className="game-list-tile"
              style={{ "--game-color": game.color, "--game-tint": game.tint } as CSSProperties}
              onClick={() => navigate(game.path)}
            >
              <span className="game-list-tile-icon" aria-hidden="true">
                <Icon size={120} strokeWidth={2} />
              </span>
              <span className="game-list-tile-name">{game.title}</span>
              <span className="game-list-tile-desc">{game.summary}</span>
              <span className="game-list-tile-action">
                들어가기
                <ChevronRight size={34} strokeWidth={3} aria-hidden="true" />
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { useNavigate } from "react-router";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { BRAIN_GAMES } from "./brainGames";
import "./GameListPage.css";

/** 한 페이지에 2열×3행. 게임이 6개를 넘으면 페이지 버튼으로 넘겨 본다 (게임 칸을 줄이지 않는다). */
const PAGE_SIZE = 6;
const PAGE_COUNT = Math.ceil(BRAIN_GAMES.length / PAGE_SIZE);

export default function GameListPage() {
  const navigate = useNavigate();
  const [page, setPage] = useState(0); // 처음 들어오면 1페이지
  const games = BRAIN_GAMES.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  // 마지막·첫 페이지에 닿아 누른 버튼이 비활성이 되면 초점이 사라지므로 반대쪽 버튼으로 옮긴다
  const prevRef = useRef<HTMLButtonElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) { firstRender.current = false; return; }
    const active = document.activeElement;
    if (active === null || active === document.body || (active instanceof HTMLButtonElement && active.disabled)) {
      (page === 0 ? nextRef : prevRef).current?.focus();
    }
  }, [page]);

  return (
    <div className="game-list-page">
      <div className="game-list-header">
        <h1 className="game-list-title">두뇌 게임</h1>
        <p className="game-list-guide">하고 싶은 게임을 눌러 주세요</p>
      </div>

      <div className="game-list-grid">
        {games.map(game => {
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

      {PAGE_COUNT > 1 && (
        <nav className="game-list-pager" aria-label="게임 목록 페이지">
          <button ref={prevRef} type="button" className="game-list-pager-btn"
            onClick={() => setPage(p => Math.max(0, p - 1))} disabled={page === 0}>
            <ChevronLeft size={40} strokeWidth={3} aria-hidden="true" />
            이전 페이지
          </button>
          <p className="game-list-pager-status" aria-live="polite">
            {page + 1} / {PAGE_COUNT}페이지
          </p>
          <button ref={nextRef} type="button" className="game-list-pager-btn"
            onClick={() => setPage(p => Math.min(PAGE_COUNT - 1, p + 1))} disabled={page === PAGE_COUNT - 1}>
            다음 페이지
            <ChevronRight size={40} strokeWidth={3} aria-hidden="true" />
          </button>
        </nav>
      )}
    </div>
  );
}

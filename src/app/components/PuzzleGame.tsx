import { useEffect, useReducer, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent, ReactNode } from "react";
import { Check, ChevronRight, Eye, Grid2x2Check, Images, Info, Lightbulb, RotateCcw } from "lucide-react";
import GameMenuButton from "./GameMenuButton";
import { getBrainGame } from "./brainGames";
import { PUZZLE_SCENES, SceneSvg, getScene, type SceneId } from "./puzzleScenes";
import {
  PIECE_LAYOUTS, cellOfPiece, makeCells, makePieces, shuffledPieceIds,
  type PieceCount, type PuzzleCell,
} from "./puzzleLogic";
import "./BackButton.css";
import "./PuzzleGame.css";

// 조각 퍼즐: 그림 선택 → 조각 수(4·6) → 아래 조각 누르기 → 위 퍼즐판의 맞는 빈칸 누르기 → 완성
// 시간 제한·점수·실패 없음. 틀린 칸을 눌러도 조각은 놓이지 않고 선택이 그대로 남는다.

// ═══════════════════════════════════════════════════
// 진행 상태
// ═══════════════════════════════════════════════════
type Tone = "guide" | "good" | "soft";

interface Play {
  /** 아래 조각 목록 순서. 시작·다시 맞추기 때만 섞는다. */
  order: string[];
  /** 빈칸 ID → 놓은 조각 ID */
  placed: Record<string, string>;
  selected: string | null;
  /** 선택한 조각의 자리를 보여 주는 중 */
  hint: boolean;
  tone: Tone;
  message: string;
  /** 같은 문구를 다시 띄워도 화면 읽기 프로그램이 다시 읽도록 바꾸는 값 */
  seq: number;
}

type PlayAction =
  | { type: "start"; order: string[]; message?: string }
  | { type: "select"; pieceId: string }
  | { type: "tap"; cell: PuzzleCell; total: number }
  | { type: "hint"; cells: PuzzleCell[] };

const MSG_PICK = "아래에서 조각을 눌러 주세요.";
const MSG_PLACE = "그림에서 맞는 빈칸을 눌러 주세요.";

function initialPlay(order: string[] = [], message = MSG_PICK): Play {
  return { order, placed: {}, selected: null, hint: false, tone: "guide", message, seq: 0 };
}

function say(state: Play, tone: Tone, message: string, patch: Partial<Play> = {}): Play {
  return { ...state, ...patch, tone, message, seq: state.seq + 1 };
}

function isPlaced(state: Play, pieceId: string): boolean {
  return Object.values(state.placed).includes(pieceId);
}

function playReducer(state: Play, action: PlayAction): Play {
  switch (action.type) {
    case "start":
      return initialPlay(action.order, action.message);
    case "select": {
      if (isPlaced(state, action.pieceId)) return state;
      if (state.selected === action.pieceId) return say(state, "guide", MSG_PICK, { selected: null, hint: false });
      return say(state, "guide", MSG_PLACE, { selected: action.pieceId, hint: false });
    }
    case "tap": {
      const { cell } = action;
      if (state.placed[cell.id]) return say(state, "soft", "이미 맞춘 칸이에요. 다른 빈칸을 눌러 주세요.");
      const sel = state.selected;
      if (!sel) return say(state, "soft", "먼저 아래에서 조각을 눌러 주세요.");
      if (isPlaced(state, sel)) return say(state, "guide", MSG_PICK, { selected: null, hint: false });
      // 판정은 목록 순서가 아니라 조각 ID와 빈칸 ID로 한다
      if (cellOfPiece(sel) !== cell.id) return say(state, "soft", "이 칸이 아니에요. 다른 칸에 놓아 볼까요?");
      const placed = { ...state.placed, [cell.id]: sel };
      const count = Object.keys(placed).length;
      return say(state, "good", `맞았어요! ${action.total}조각 중 ${count}조각을 맞췄어요.`, { placed, selected: null, hint: false });
    }
    case "hint": {
      if (!state.selected) return say(state, "soft", "먼저 아래에서 조각을 골라 주세요.");
      const target = action.cells.find(c => c.id === cellOfPiece(state.selected as string));
      return say(state, "guide", `${target?.name ?? ""} 칸에 놓아 보세요. 굵은 점선 칸이에요.`, { hint: true });
    }
  }
}

function newOrder(count: PieceCount): string[] {
  return shuffledPieceIds(makePieces(count).map(p => p.id));
}

type View =
  | { screen: "select" }
  | { screen: "count"; sceneId: SceneId }
  | { screen: "play"; sceneId: SceneId; count: PieceCount };

type DialogKind = "preview" | "restart" | "leave";

// ═══════════════════════════════════════════════════
// 대화상자: 첫 초점 · Tab이 안에서만 돎 · Esc로 닫힘
// ═══════════════════════════════════════════════════
function PuzzleDialog({ labelId, descId, onClose, wide, children }: {
  labelId: string; descId?: string; onClose: () => void; wide?: boolean; children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = ref.current;
    (box?.querySelector<HTMLElement>("[data-autofocus]") ?? box?.querySelector<HTMLElement>("button"))?.focus();
  }, []);

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === "Escape") { e.preventDefault(); onClose(); return; }
    if (e.key !== "Tab") return;
    const items = Array.from(ref.current?.querySelectorAll<HTMLElement>("button:not([disabled])") ?? []);
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && (document.activeElement === first || !ref.current?.contains(document.activeElement))) {
      e.preventDefault(); last.focus();
    } else if (!e.shiftKey && (document.activeElement === last || !ref.current?.contains(document.activeElement))) {
      e.preventDefault(); first.focus();
    }
  }

  return (
    <div className="puzzle-dialog-backdrop">
      <div ref={ref} className={wide ? "puzzle-dialog puzzle-dialog--wide" : "puzzle-dialog"}
        role="dialog" aria-modal="true" aria-labelledby={labelId} aria-describedby={descId} onKeyDown={onKeyDown}>
        {children}
      </div>
    </div>
  );
}

/** 조각 수 선택 카드에 그림을 몇 칸으로 나누는지 선으로 보여 준다 */
function GridLines({ count }: { count: PieceCount }) {
  const cells = makeCells(count);
  const d = cells
    .filter(c => c.col > 0).map(c => `M${c.x} ${c.y} V${c.y + c.h}`)
    .concat(cells.filter(c => c.row > 0 && c.col === 0).map(c => `M0 ${c.y} H600`))
    .join(" ");
  return (
    <svg viewBox="0 0 600 400" className="puzzle-gridlines" aria-hidden="true" focusable="false">
      <path d={d} stroke="#ffffff" strokeWidth={12} fill="none" />
      <path d={d} stroke="#1b2a3a" strokeWidth={5} strokeDasharray="18 12" fill="none" />
    </svg>
  );
}

// ═══════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════
export default function PuzzleGame() {
  const game = getBrainGame("puzzle");
  const [view, setView] = useState<View>({ screen: "select" });
  const [play, dispatch] = useReducer(playReducer, undefined, () => initialPlay());
  const [dialog, setDialog] = useState<DialogKind | null>(null);

  const pageRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  // 같은 조각을 아주 빠르게 두 번 누르면(두 번 탭) 선택이 바로 풀리지 않게 한다
  const lastPieceTap = useRef<{ id: string; at: number } | null>(null);

  const cells = view.screen === "play" ? makeCells(view.count) : [];
  const total = cells.length;
  const placedCount = Object.keys(play.placed).length;
  const done = view.screen === "play" && total > 0 && placedCount === total;

  // 화면이 바뀌면 새 화면 제목으로 초점을 옮긴다 (누른 버튼이 사라져도 초점이 body로 가지 않게)
  const screenKey = view.screen === "select" ? "select"
    : view.screen === "count" ? `count:${view.sceneId}`
      : `play:${view.sceneId}:${view.count}:${done ? "done" : "playing"}`;
  const firstScreen = useRef(true);
  useEffect(() => {
    if (firstScreen.current) { firstScreen.current = false; return; }
    titleRef.current?.focus({ preventScroll: true });
  }, [screenKey]);

  // 대화상자가 열려 있으면 뒤 화면을 누르거나 초점을 옮길 수 없다. 닫히면 연 버튼으로 초점을 돌려준다.
  useEffect(() => {
    const page = pageRef.current;
    if (page) page.inert = dialog !== null;
    if (dialog === null && returnFocus.current) {
      const el = returnFocus.current;
      returnFocus.current = null;
      if (el.isConnected && !(el as HTMLButtonElement).disabled) el.focus();
    }
    return () => { if (page) page.inert = false; };
  }, [dialog]);

  function openDialog(kind: DialogKind) {
    returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setDialog(kind);
  }

  function startPlay(sceneId: SceneId, count: PieceCount, message?: string) {
    dispatch({ type: "start", order: newOrder(count), message });
    setView({ screen: "play", sceneId, count });
  }

  function toSelect() {
    setDialog(null);
    setView({ screen: "select" });
  }

  // ── 그림 선택 ─────────────────────────────────────
  if (view.screen === "select") return (
    <div className="puzzle-root">
      <div className="puzzle-page" ref={pageRef}>
        <div className="puzzle-header">
          <GameMenuButton className="puzzle-nav-btn" />
        </div>
        <div className="puzzle-intro">
          <div className="puzzle-identity" style={{ "--game-color": game.color, "--game-tint": game.tint } as CSSProperties}>
            <span className="puzzle-identity-icon" aria-hidden="true"><Grid2x2Check size={64} strokeWidth={2} /></span>
            <h1 className="puzzle-title" ref={titleRef} tabIndex={-1}>{game.title}</h1>
          </div>
          <p className="puzzle-desc">조각을 제자리에 놓아 그림을 완성해요</p>
          <p className="puzzle-guide">맞출 그림을 골라 주세요</p>
        </div>
        <div className="puzzle-scene-list">
          {PUZZLE_SCENES.map(s => (
            <button key={s.id} type="button" className="puzzle-scene-card" onClick={() => setView({ screen: "count", sceneId: s.id })}>
              <span className="puzzle-scene-thumb"><SceneSvg sceneId={s.id} className="puzzle-art" /></span>
              <span className="puzzle-scene-text">
                <span className="puzzle-scene-name">{s.name}</span>
                <span className="puzzle-pill">고르기<ChevronRight size={36} strokeWidth={3} aria-hidden="true" /></span>
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  const scene = getScene(view.sceneId);

  // ── 조각 수 선택 ──────────────────────────────────
  if (view.screen === "count") return (
    <div className="puzzle-root">
      <div className="puzzle-page" ref={pageRef}>
        <div className="puzzle-header">
          <GameMenuButton className="puzzle-nav-btn" />
          <button type="button" className="kiosk-back-btn puzzle-nav-btn" onClick={toSelect}>
            <Images size={48} strokeWidth={2.5} aria-hidden="true" /><span>그림 선택</span>
          </button>
        </div>
        <div className="puzzle-count-body">
          <div className="puzzle-heading">
            <h1 className="puzzle-title" ref={titleRef} tabIndex={-1}>{scene.name}</h1>
            <p className="puzzle-guide">몇 조각으로 맞출까요?</p>
          </div>
          <div className="puzzle-count-list">
            {([4, 6] as PieceCount[]).map(count => {
              const { cols, rows } = PIECE_LAYOUTS[count];
              return (
                <button key={count} type="button" className="puzzle-count-card" onClick={() => startPlay(scene.id, count)}>
                  <span className="puzzle-count-thumb">
                    <SceneSvg sceneId={scene.id} className="puzzle-art" />
                    <GridLines count={count} />
                  </span>
                  <span className="puzzle-count-text">

                    <span className="puzzle-count-name">{count}조각</span>
                    <span className="puzzle-count-desc">가로 {cols}칸 · 세로 {rows}줄</span>
                    <span className="puzzle-pill">시작하기<ChevronRight size={36} strokeWidth={3} aria-hidden="true" /></span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );

  const count = view.count;

  // ── 완성 ──────────────────────────────────────────
  if (done) return (
    <div className="puzzle-root">
      <div className="puzzle-page" ref={pageRef}>
        <div className="puzzle-header">
          <GameMenuButton className="puzzle-nav-btn" />
        </div>
        <div className="puzzle-done-body">
          <div className="puzzle-heading">
            <h1 className="puzzle-title" ref={titleRef} tabIndex={-1}>그림을 완성했어요!</h1>
            <p className="puzzle-desc">{scene.name} · {count}조각을 모두 맞췄어요</p>
          </div>
          <figure className="puzzle-done-frame">
            <SceneSvg sceneId={scene.id} className="puzzle-art" label={`완성한 ${scene.name} 그림`} />
          </figure>
          <div className="puzzle-actions">
            <button type="button" className="puzzle-tool" onClick={() => startPlay(scene.id, count)}>
              <RotateCcw size={44} strokeWidth={2.5} aria-hidden="true" />다시 맞추기
            </button>
            <button type="button" className="puzzle-primary" onClick={toSelect}>
              <Images size={44} strokeWidth={2.5} aria-hidden="true" />다른 그림 선택
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  // ── 맞추기 ────────────────────────────────────────
  const { cols } = PIECE_LAYOUTS[count];
  const hintCellId = play.hint && play.selected ? cellOfPiece(play.selected) : null;
  const remaining = total - placedCount;

  function selectPiece(pieceId: string) {
    const now = performance.now();
    const last = lastPieceTap.current;
    lastPieceTap.current = { id: pieceId, at: now };
    if (last && last.id === pieceId && now - last.at < 400 && play.selected === pieceId) return;
    dispatch({ type: "select", pieceId });
  }

  function requestRestart() {
    if (placedCount > 0) openDialog("restart");
    else dispatch({ type: "start", order: newOrder(count), message: "조각을 새로 섞었어요. 아래에서 조각을 눌러 주세요." });
  }
  function confirmRestart() {
    dispatch({ type: "start", order: newOrder(count) });
    setDialog(null);
  }
  function requestLeave() {
    if (placedCount > 0) openDialog("leave");
    else toSelect();
  }

  return (
    <div className="puzzle-root">
      <div className="puzzle-page" ref={pageRef}>
        <div className="puzzle-header">
          <GameMenuButton className="puzzle-nav-btn" />
          <button type="button" className="kiosk-back-btn puzzle-nav-btn" onClick={requestLeave}>
            <Images size={48} strokeWidth={2.5} aria-hidden="true" /><span>그림 선택</span>
          </button>
        </div>

        <div className="puzzle-heading">
          <h1 className="puzzle-title" ref={titleRef} tabIndex={-1}>{scene.name} · {count}조각</h1>
          <p className={`puzzle-status is-${play.tone}`} role="status" aria-live="polite">
            {play.tone === "good"
              ? <Check size={40} strokeWidth={3.5} aria-hidden="true" />
              : <Info size={38} strokeWidth={2.75} aria-hidden="true" />}
            <span>{play.message}{play.seq % 2 ? " " : ""}</span>
          </p>
        </div>

        <p id="puzzle-howto" className="puzzle-sr-only">
          아래 조각 하나를 고른 뒤 위 그림에서 빈칸을 누르면, 맞는 자리일 때 조각이 놓입니다.
          힌트 버튼을 누르면 고른 조각이 들어갈 칸을 알려 드립니다.
        </p>

        {/* 퍼즐판: 옅은 완성 그림 위에 칸 버튼. 칸 크기는 고정이고 테두리는 칸 안쪽에 그린다. */}
        <div className={`puzzle-board puzzle-board--${count}${play.selected ? " is-picking" : ""}`}>
          <SceneSvg sceneId={scene.id} className="puzzle-board-guide" />
          <div className="puzzle-board-grid" role="group" aria-label="퍼즐판" aria-describedby="puzzle-howto"
            style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
            {cells.map(cell => {
              const pieceId = play.placed[cell.id];
              const isHint = hintCellId === cell.id;
              const label = pieceId ? `${cell.name} 칸, 맞춘 조각`
                : isHint ? `${cell.name} 빈칸, 힌트로 알려 드린 칸` : `${cell.name} 빈칸`;
              return (
                <button key={cell.id} type="button" aria-label={label} aria-disabled={pieceId ? true : undefined}
                  className={`puzzle-slot${pieceId ? " is-filled" : ""}${isHint ? " is-hint" : ""}`}
                  onClick={() => dispatch({ type: "tap", cell, total })}>
                  {pieceId && <SceneSvg sceneId={scene.id} crop={cell} className="puzzle-slot-art" />}
                  {isHint && <span className="puzzle-hint-badge" aria-hidden="true">여기예요</span>}
                </button>
              );
            })}
          </div>
        </div>

        <div className="puzzle-tools">
          <button type="button" className="puzzle-tool" onClick={() => openDialog("preview")}>
            <Eye size={44} strokeWidth={2.5} aria-hidden="true" />완성 그림 보기
          </button>
          <button type="button" className="puzzle-tool" onClick={() => dispatch({ type: "hint", cells })}>
            <Lightbulb size={44} strokeWidth={2.5} aria-hidden="true" />힌트
          </button>
        </div>

        <div className="puzzle-tray-head">
          <p className="puzzle-tray-title">남은 조각 {remaining}개</p>
          <button type="button" className="puzzle-tool puzzle-tool--small" onClick={requestRestart}>
            <RotateCcw size={40} strokeWidth={2.5} aria-hidden="true" />다시 맞추기
          </button>
        </div>

        <div className={`puzzle-tray puzzle-tray--${count}`} role="group" aria-label="남은 조각" aria-describedby="puzzle-howto">
          {play.order.map((pieceId, i) => {
            const cell = cells.find(c => c.id === cellOfPiece(pieceId));
            if (!cell) return null;
            if (isPlaced(play, pieceId)) return (
              <div key={pieceId} className="puzzle-piece-done">
                <Check size={44} strokeWidth={3} aria-hidden="true" />
                <span>맞췄어요</span>
              </div>
            );
            const selected = play.selected === pieceId;
            return (
              <button key={pieceId} type="button" aria-pressed={selected} aria-label={`조각 ${i + 1}`}
                className={selected ? "puzzle-piece is-selected" : "puzzle-piece"}
                onClick={() => selectPiece(pieceId)}>
                <SceneSvg sceneId={scene.id} crop={cell} className="puzzle-piece-art" />
                {selected && (
                  <span className="puzzle-piece-badge" aria-hidden="true">
                    <Check size={30} strokeWidth={3.5} />선택됨
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {dialog === "preview" && (
        <PuzzleDialog labelId="puzzle-preview-title" onClose={() => setDialog(null)} wide>
          <h2 id="puzzle-preview-title" className="puzzle-dialog-title">완성 그림</h2>
          <figure className="puzzle-preview-frame">
            <SceneSvg sceneId={scene.id} className="puzzle-art" label={`${scene.name} 완성 그림`} />
          </figure>
          <div className="puzzle-dialog-actions puzzle-dialog-actions--single">
            <button type="button" className="puzzle-primary" data-autofocus onClick={() => setDialog(null)}>
              계속 맞추기
            </button>
          </div>
        </PuzzleDialog>
      )}

      {dialog === "restart" && (
        <PuzzleDialog labelId="puzzle-restart-title" descId="puzzle-restart-desc" onClose={() => setDialog(null)}>
          <h2 id="puzzle-restart-title" className="puzzle-dialog-title">처음부터 다시 맞출까요?</h2>
          <p id="puzzle-restart-desc" className="puzzle-dialog-desc">맞춘 조각이 모두 빠지고<br />조각을 새로 섞어요.</p>
          <div className="puzzle-dialog-actions">
            <button type="button" className="puzzle-primary" data-autofocus onClick={() => setDialog(null)}>계속 맞추기</button>
            <button type="button" className="puzzle-tool" onClick={confirmRestart}>
              <RotateCcw size={44} strokeWidth={2.5} aria-hidden="true" />처음부터 맞추기
            </button>
          </div>
        </PuzzleDialog>
      )}

      {dialog === "leave" && (
        <PuzzleDialog labelId="puzzle-leave-title" descId="puzzle-leave-desc" onClose={() => setDialog(null)}>
          <h2 id="puzzle-leave-title" className="puzzle-dialog-title">그림 선택으로 갈까요?</h2>
          <p id="puzzle-leave-desc" className="puzzle-dialog-desc">지금까지 맞춘 조각은 남지 않아요.<br />다시 들어오면 처음부터 맞춰요.</p>
          <div className="puzzle-dialog-actions">
            <button type="button" className="puzzle-primary" data-autofocus onClick={() => setDialog(null)}>계속 맞추기</button>
            <button type="button" className="puzzle-tool" onClick={toSelect}>
              <Images size={44} strokeWidth={2.5} aria-hidden="true" />그림 선택으로
            </button>
          </div>
        </PuzzleDialog>
      )}
    </div>
  );
}

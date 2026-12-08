import { useEffect, useLayoutEffect, useReducer, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent, PointerEvent as ReactPointerEvent, ReactNode } from "react";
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

// 조각 퍼즐: 그림 선택 → 조각 수(4·6) → 아래 조각을 손가락(또는 마우스)으로 끌어 위 퍼즐판의 맞는 빈칸에 놓기 → 완성
// 시간 제한·점수·실패 없음. 틀린 칸·채워진 칸·퍼즐판 밖에 놓으면 조각이 목록의 제자리로 돌아갈 뿐이다.
// 보조 조작: 끌기 어려운 이용자와 키보드 이용자는 조각을 누른(고른) 뒤 빈칸을 눌러도 놓을 수 있다.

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
  | { type: "tap"; cell: PuzzleCell }
  | { type: "dragStart"; pieceId: string }
  | { type: "drop"; pieceId: string; cellId: string | null }
  | { type: "hint"; cells: PuzzleCell[] };

const MSG_DRAG = "조각을 끌어 빈칸에 놓아 주세요.";
/** 보조 조작(조각을 눌러 고른 뒤 빈칸 누르기) 중의 안내 */
const MSG_ASSIST = "고른 조각을 놓을 빈칸을 눌러 주세요.";
const MSG_WRONG = "다른 칸에 놓아보세요.";
const MSG_OUTSIDE = "빈칸에 놓아보세요.";
const MSG_FILLED = "비어 있는 칸에 놓아보세요.";
const MSG_GOOD = "잘하셨어요!";

function initialPlay(order: string[] = [], message = MSG_DRAG): Play {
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
    // ── 보조 조작: 조각을 눌러 고르기 ──
    case "select": {
      if (isPlaced(state, action.pieceId)) return state;
      if (state.selected === action.pieceId) return say(state, "guide", MSG_DRAG, { selected: null, hint: false });
      return say(state, "guide", MSG_ASSIST, { selected: action.pieceId, hint: false });
    }
    // ── 보조 조작: 고른 조각을 놓을 빈칸 누르기 ──
    case "tap": {
      const { cell } = action;
      if (state.placed[cell.id]) return say(state, "soft", MSG_FILLED);
      const sel = state.selected;
      if (!sel) return say(state, "soft", "조각을 끌어다 놓거나, 조각을 먼저 눌러 골라 주세요.");
      if (isPlaced(state, sel)) return say(state, "guide", MSG_DRAG, { selected: null, hint: false });
      return dropOn(state, sel, cell.id);
    }
    // ── 주 조작: 끌기 ──
    case "dragStart": {
      // 다른 조각을 끌기 시작하면 보조 조작으로 골라 둔 조각(과 그 힌트)은 푼다
      if (state.selected === null || state.selected === action.pieceId) return state;
      return { ...state, selected: null, hint: false };
    }
    case "drop": {
      if (isPlaced(state, action.pieceId)) return state; // 이미 놓인 조각은 다시 놓이지 않는다
      if (action.cellId === null) return say(state, "soft", MSG_OUTSIDE);
      return dropOn(state, action.pieceId, action.cellId);
    }
    case "hint": {
      // 고른 조각이 없으면 남은 조각 가운데 첫 조각을 골라서 알려 준다
      const pieceId = state.selected ?? state.order.find(id => !isPlaced(state, id)) ?? null;
      if (!pieceId) return state;
      const target = action.cells.find(c => c.id === cellOfPiece(pieceId));
      const lead = state.selected ? "" : "‘선택됨’ 표시가 붙은 조각을 ";
      return say(state, "guide", `${lead}${target?.name ?? ""} 칸에 놓아 보세요. 굵은 점선 칸이에요.`, { selected: pieceId, hint: true });
    }
  }
}

/** 조각을 칸에 놓아 본다. 판정은 목록 순서가 아니라 조각 ID와 빈칸 ID로 한다. 틀려도 횟수를 세지 않는다. */
function dropOn(state: Play, pieceId: string, cellId: string): Play {
  if (state.placed[cellId]) return say(state, "soft", MSG_FILLED);
  if (cellOfPiece(pieceId) !== cellId) return say(state, "soft", MSG_WRONG);
  const placed = { ...state.placed, [cellId]: pieceId };
  return say(state, "good", MSG_GOOD, { placed, selected: null, hint: false });
}

function newOrder(count: PieceCount): string[] {
  return shuffledPieceIds(makePieces(count).map(p => p.id));
}

type View =
  | { screen: "select" }
  | { screen: "count"; sceneId: SceneId }
  | { screen: "play"; sceneId: SceneId; count: PieceCount };

type DialogKind = "preview" | "restart" | "leave";

/** 끌기 한 번의 상태. 화면 좌표(client)와 기준 좌표(화면 맞춤 배율을 나눈 값)를 섞지 않도록 단위를 적어 둔다. */
interface DragSession {
  pointerId: number;
  pieceId: string;
  el: HTMLElement;
  /** 누른 위치 · 지금 위치 (client px) */
  startX: number; startY: number;
  x: number; y: number;
  /** 조각 왼쪽 위에서 누른 지점까지의 거리 (기준 좌표 px) */
  grabX: number; grabY: number;
  /** 조각 크기 (기준 좌표 px) */
  w: number; h: number;
  /** 일정 거리 이상 움직여 끌기로 확정됨 (그 전에는 그냥 누르기일 수 있다) */
  active: boolean;
}

/** 이만큼(client px) 움직여야 끌기로 본다. 그보다 적으면 누르기(보조 조작의 조각 고르기)다. */
const DRAG_START_PX = 8;

function prefersReducedMotion(): boolean {
  return typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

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

  // ── 끌어다 놓기 ──
  const rootRef = useRef<HTMLDivElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const ghostRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragSession | null>(null);
  /** 끌고 난 직후 브라우저가 만들어 내는 click 은 조각 고르기로 처리하지 않는다 */
  const suppressClick = useRef(false);
  const suppressTimer = useRef<number | undefined>(undefined);
  const returnTimer = useRef<number | undefined>(undefined);
  /** 손가락을 따라다니는 조각 그림 (끌기가 확정된 뒤에만 그린다) */
  const [ghost, setGhost] = useState<{ pieceId: string; w: number; h: number } | null>(null);
  /** 지금 놓으면 들어갈 칸 */
  const [overCell, setOverCell] = useState<string | null>(null);

  /** 화면 맞춤 배율(KioskStage의 transform: scale)을 실제 그려진 크기에서 구한다 */
  function stageScale(root: HTMLElement, rect: DOMRect): number {
    return root.offsetWidth > 0 ? rect.width / root.offsetWidth || 1 : 1;
  }
  /** 끌려가는 조각의 위치를 손가락 위치에 맞춘다: client 좌표 → 퍼즐 화면 기준 좌표 */
  function paintGhost() {
    const s = dragRef.current, g = ghostRef.current, root = rootRef.current;
    if (!s || !g || !root) return;
    const r = root.getBoundingClientRect();
    const k = stageScale(root, r);
    g.style.transition = "none";
    g.style.transform = `translate(${(s.x - r.left) / k - s.grabX}px, ${(s.y - r.top) / k - s.grabY}px)`;
  }
  /** 끌려가는 조각의 한가운데가 놓인 칸. 칸 위치는 그때그때 실제 화면에서 잰다 (모두 client 좌표). 퍼즐판 밖이면 null. */
  function cellUnder(s: DragSession): string | null {
    const root = rootRef.current, board = boardRef.current;
    if (!root || !board) return null;
    const k = stageScale(root, root.getBoundingClientRect());
    const cx = s.x + (s.w / 2 - s.grabX) * k;
    const cy = s.y + (s.h / 2 - s.grabY) * k;
    for (const slot of Array.from(board.querySelectorAll<HTMLElement>("[data-cell-id]"))) {
      const r = slot.getBoundingClientRect();
      if (cx >= r.left && cx < r.right && cy >= r.top && cy < r.bottom) return slot.dataset.cellId ?? null;
    }
    return null;
  }
  function armSuppressClick() {
    suppressClick.current = true;
    window.clearTimeout(suppressTimer.current);
    suppressTimer.current = window.setTimeout(() => { suppressClick.current = false; }, 350);
  }
  function clearGhost() {
    window.clearTimeout(returnTimer.current);
    returnTimer.current = undefined;
    setGhost(null);
    setOverCell(null);
  }
  /** 놓지 못한 조각을 목록의 제자리로 돌려보낸다 */
  function sendHome(s: DragSession) {
    const g = ghostRef.current, root = rootRef.current;
    setOverCell(null);
    if (!g || !root || !s.el.isConnected || prefersReducedMotion()) { clearGhost(); return; }
    const r = root.getBoundingClientRect();
    const k = stageScale(root, r);
    const home = s.el.getBoundingClientRect();
    g.style.transition = "transform 0.2s ease-out";
    g.style.transform = `translate(${(home.left - r.left) / k}px, ${(home.top - r.top) / k}px)`;
    window.clearTimeout(returnTimer.current);
    returnTimer.current = window.setTimeout(clearGhost, 220);
  }
  /** 끌기를 없던 일로 한다 (화면 크기 변경·회전·화면 이탈·다시 맞추기·대화상자 등). 조각은 놓이지 않는다. */
  function cancelDrag() {
    const s = dragRef.current;
    dragRef.current = null;
    if (s) {
      try { s.el.releasePointerCapture(s.pointerId); } catch { /* 이미 풀렸음 */ }
      if (s.active) armSuppressClick();
    }
    clearGhost();
  }

  function onPiecePointerDown(e: ReactPointerEvent<HTMLButtonElement>, pieceId: string) {
    if (dragRef.current) return; // 한 번에 포인터 하나만 (두 번째 손가락은 무시)
    if (!e.isPrimary || (e.pointerType === "mouse" && e.button !== 0)) return;
    if (returnTimer.current !== undefined) clearGhost(); // 돌아가는 중이던 조각은 바로 제자리에
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    const k = el.offsetWidth > 0 ? r.width / el.offsetWidth || 1 : 1;
    dragRef.current = {
      pointerId: e.pointerId, pieceId, el,
      startX: e.clientX, startY: e.clientY, x: e.clientX, y: e.clientY,
      grabX: (e.clientX - r.left) / k, grabY: (e.clientY - r.top) / k,
      w: el.offsetWidth, h: el.offsetHeight,
      active: false,
    };
    try { el.setPointerCapture(e.pointerId); } catch { /* 포인터가 이미 사라짐 */ }
  }
  function onPiecePointerMove(e: ReactPointerEvent<HTMLButtonElement>) {
    const s = dragRef.current;
    if (!s || e.pointerId !== s.pointerId) return;
    s.x = e.clientX; s.y = e.clientY;
    if (!s.active) {
      if (Math.hypot(s.x - s.startX, s.y - s.startY) < DRAG_START_PX) return;
      s.active = true;
      dispatch({ type: "dragStart", pieceId: s.pieceId });
      setGhost({ pieceId: s.pieceId, w: s.w, h: s.h });
    }
    paintGhost();
    const over = cellUnder(s);
    setOverCell(prev => (prev === over ? prev : over));
  }
  function onPiecePointerUp(e: ReactPointerEvent<HTMLButtonElement>) {
    const s = dragRef.current;
    if (!s || e.pointerId !== s.pointerId) return;
    dragRef.current = null; // 먼저 비워 두어 뒤따르는 lostpointercapture 가 다시 처리하지 않게 한다
    try { s.el.releasePointerCapture(s.pointerId); } catch { /* 이미 풀렸음 */ }
    if (!s.active) return; // 끌지 않고 뗐다 → 이어지는 click 이 보조 조작(조각 고르기)으로 처리한다
    armSuppressClick();
    s.x = e.clientX; s.y = e.clientY;
    const cellId = cellUnder(s);
    const fits = cellId !== null && !play.placed[cellId] && !isPlaced(play, s.pieceId) && cellOfPiece(s.pieceId) === cellId;
    dispatch({ type: "drop", pieceId: s.pieceId, cellId });
    if (fits) clearGhost(); else sendHome(s);
  }
  /** pointercancel · lostpointercapture: 놓지 않고 조각을 제자리로 돌린다 */
  function onPiecePointerAbort(e: ReactPointerEvent<HTMLButtonElement>) {
    const s = dragRef.current;
    if (!s || e.pointerId !== s.pointerId) return;
    dragRef.current = null;
    if (!s.active) return;
    armSuppressClick();
    sendHome(s);
  }

  // 끌려가는 조각이 처음 그려질 때 손가락 위치로 옮긴다
  useLayoutEffect(() => { if (ghost) paintGhost(); }, [ghost]);

  // 화면 크기·방향이 바뀌거나 앱이 가려지면 칸 좌표가 달라질 수 있으므로 끌기를 취소한다
  useEffect(() => {
    const cancel = () => cancelDrag();
    const onVisibility = () => { if (document.hidden) cancelDrag(); };
    window.addEventListener("resize", cancel);
    window.addEventListener("orientationchange", cancel);
    window.addEventListener("blur", cancel);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("resize", cancel);
      window.removeEventListener("orientationchange", cancel);
      window.removeEventListener("blur", cancel);
      document.removeEventListener("visibilitychange", onVisibility);
      dragRef.current = null;
      window.clearTimeout(returnTimer.current);
      window.clearTimeout(suppressTimer.current);
    };
  }, []);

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
    cancelDrag();
    returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setDialog(kind);
  }

  function startPlay(sceneId: SceneId, count: PieceCount, message?: string) {
    cancelDrag();
    dispatch({ type: "start", order: newOrder(count), message });
    setView({ screen: "play", sceneId, count });
  }

  function toSelect() {
    cancelDrag();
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
            <h1 className="puzzle-title puzzle-done-title" ref={titleRef} tabIndex={-1}>
              <Check size={84} strokeWidth={3.5} aria-hidden="true" />완성했어요!
            </h1>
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
    else {
      cancelDrag();
      dispatch({ type: "start", order: newOrder(count), message: `조각을 새로 섞었어요. ${MSG_DRAG}` });
    }
  }
  function confirmRestart() {
    cancelDrag();
    dispatch({ type: "start", order: newOrder(count) });
    setDialog(null);
  }
  function requestLeave() {
    if (placedCount > 0) openDialog("leave");
    else toSelect();
  }

  const ghostCell = ghost ? cells.find(c => c.id === cellOfPiece(ghost.pieceId)) : undefined;
  const dragging = ghost !== null && returnTimer.current === undefined;

  return (
    <div className={ghost ? "puzzle-root is-dragging" : "puzzle-root"} ref={rootRef}>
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
          아래 조각을 끌어 위 그림의 빈칸에 놓으면, 맞는 자리일 때 조각이 놓입니다.
          끌기 어려우면 조각 하나를 누른 뒤 빈칸을 눌러도 됩니다.
          힌트 버튼을 누르면 조각이 들어갈 칸을 알려 드립니다.
        </p>

        {/* 퍼즐판: 옅은 완성 그림 위에 칸 버튼. 칸 크기는 고정이고 테두리는 칸 안쪽에 그린다. */}
        <div ref={boardRef} className={`puzzle-board puzzle-board--${count}${play.selected || dragging ? " is-picking" : ""}`}>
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
                  data-cell-id={cell.id}
                  className={`puzzle-slot${pieceId ? " is-filled" : ""}${isHint ? " is-hint" : ""}${dragging && overCell === cell.id ? " is-over" : ""}`}
                  onClick={() => dispatch({ type: "tap", cell })}>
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
                className={`puzzle-piece${selected ? " is-selected" : ""}${ghost?.pieceId === pieceId ? " is-lifted" : ""}`}
                onPointerDown={e => onPiecePointerDown(e, pieceId)}
                onPointerMove={onPiecePointerMove}
                onPointerUp={onPiecePointerUp}
                onPointerCancel={onPiecePointerAbort}
                onLostPointerCapture={onPiecePointerAbort}
                onDragStart={e => e.preventDefault()}
                onContextMenu={e => e.preventDefault()}
                onClick={() => {
                  // 끌고 난 뒤 따라오는 click 은 버린다. 그냥 누른 경우만 보조 조작(조각 고르기)이다.
                  if (suppressClick.current) { suppressClick.current = false; return; }
                  selectPiece(pieceId);
                }}>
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

      {/* 손가락을 따라다니는 조각. 눌림 판정을 가리지 않도록 포인터 입력은 받지 않는다. */}
      {ghost && ghostCell && (
        <div ref={ghostRef} className="puzzle-ghost" aria-hidden="true" style={{ width: ghost.w, height: ghost.h }}>
          <SceneSvg sceneId={scene.id} crop={ghostCell} className="puzzle-piece-art" />
        </div>
      )}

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

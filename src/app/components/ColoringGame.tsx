import { useEffect, useReducer, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent, RefObject } from "react";
import { Check, ChevronRight, Eraser, Images, Paintbrush, RotateCcw, Undo2 } from "lucide-react";
import GameMenuButton from "./GameMenuButton";
import { getBrainGame } from "./brainGames";
import {
  COLORING_COLORS, COLORING_PICTURES, getColoringColor,
  type ColoringPicture, type PictureId,
} from "./coloringPictures";
import "./BackButton.css";
import "./ColoringGame.css";

// 색칠 공부: 정답·점수·제한 시간 없이 원하는 색으로 그림을 칠한다.
// 그림 선택 → 색 고르기 → 영역 누르기(한 번에 한 영역) → 완성하기 → 감상
// 칠한 내용은 이 화면에 머무는 동안만 그림별로 보관한다 (저장하지 않음).

// ═══════════════════════════════════════════════════
// 편집 상태: 그림별 칠한 색 + 되돌리기 이력
// ═══════════════════════════════════════════════════
/** 영역 ID → 색 ID */
type Fills = Record<string, string>;

interface HistoryEntry {
  regionId: string;
  /** 이번에 칠하기 전 색. 칠하지 않았던 곳이면 undefined */
  prev: string | undefined;
}

interface Work {
  fills: Fills;
  history: HistoryEntry[];
}

type Works = Record<PictureId, Work>;

type WorkAction =
  | { type: "fill"; pictureId: PictureId; regionId: string; colorId: string }
  | { type: "undo"; pictureId: PictureId }
  | { type: "clear"; pictureId: PictureId };

const EMPTY_WORK: Work = { fills: {}, history: [] };

function createWorks(): Works {
  return Object.fromEntries(COLORING_PICTURES.map(p => [p.id, EMPTY_WORK])) as Works;
}

function worksReducer(state: Works, action: WorkAction): Works {
  const work = state[action.pictureId];
  switch (action.type) {
    case "fill": {
      const prev = work.fills[action.regionId];
      if (prev === action.colorId) return state; // 색이 그대로면 이력을 남기지 않는다
      return {
        ...state,
        [action.pictureId]: {
          fills: { ...work.fills, [action.regionId]: action.colorId },
          history: [...work.history, { regionId: action.regionId, prev }],
        },
      };
    }
    case "undo": {
      const last = work.history[work.history.length - 1];
      if (!last) return state;
      const fills = { ...work.fills };
      if (last.prev === undefined) delete fills[last.regionId];
      else fills[last.regionId] = last.prev;
      return { ...state, [action.pictureId]: { fills, history: work.history.slice(0, -1) } };
    }
    case "clear":
      // 이 그림만 처음 상태로 (다른 그림의 작업은 그대로)
      return { ...state, [action.pictureId]: EMPTY_WORK };
  }
}

function filledCount(picture: ColoringPicture, fills: Fills): number {
  return picture.regions.filter(r => fills[r.id]).length;
}

function getPicture(id: PictureId): ColoringPicture {
  return COLORING_PICTURES.find(p => p.id === id) ?? COLORING_PICTURES[0];
}

type View =
  | { screen: "select" }
  | { screen: "paint"; pictureId: PictureId }
  | { screen: "done"; pictureId: PictureId };

// ═══════════════════════════════════════════════════
// 그림 (SVG)
// ═══════════════════════════════════════════════════
interface PictureArtProps {
  picture: ColoringPicture;
  fills: Fills;
  className?: string;
  /** 있으면 영역을 누르거나 Enter/Space로 칠할 수 있다. 없으면 보기 전용. */
  onPaint?: (regionId: string) => void;
  /** 보기 전용 그림의 접근성 이름. 없으면 장식으로 숨긴다(카드 미리보기). */
  label?: string;
  firstRegionRef?: RefObject<SVGPathElement | null>;
}

function PictureArt({ picture, fills, className, onPaint, label, firstRegionRef }: PictureArtProps) {
  // 키보드로 고른 영역 표시. 테두리 선이 영역끼리 겹치므로 맨 위에 따로 굵게 그린다.
  const [ringId, setRingId] = useState<string | null>(null);
  const ring = picture.regions.find(r => r.id === ringId);

  if (!onPaint) {
    return (
      <svg viewBox={picture.viewBox} className={className}
        role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
        {picture.regions.map(r => (
          <path key={r.id} d={r.d} className="coloring-region" fill={getColoringColor(fills[r.id])?.hex ?? "#ffffff"} />
        ))}
        <Details picture={picture} />
      </svg>
    );
  }

  function handleKey(e: KeyboardEvent<SVGPathElement>, regionId: string) {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault(); // Space로 페이지가 스크롤되지 않게
    if (!e.repeat) onPaint?.(regionId);
  }

  return (
    <svg viewBox={picture.viewBox} className={className} role="group" aria-label={`${picture.name} 그림`}>
      {picture.regions.map((r, i) => {
        const color = getColoringColor(fills[r.id]);
        return (
          <path
            key={r.id}
            ref={i === 0 ? firstRegionRef : undefined}
            d={r.d}
            className="coloring-region is-interactive"
            fill={color?.hex ?? "#ffffff"}
            role="button"
            tabIndex={0}
            aria-label={`${r.name}, ${color ? color.name : "칠하지 않음"}`}
            onClick={() => onPaint(r.id)}
            onKeyDown={e => handleKey(e, r.id)}
            onFocus={e => setRingId(isFocusVisible(e.currentTarget) ? r.id : null)}
            onBlur={() => setRingId(null)}
          />
        );
      })}
      <Details picture={picture} />
      {ring && (
        <g className="coloring-ring" aria-hidden="true">
          <path d={ring.d} className="coloring-ring-halo" />
          <path d={ring.d} className="coloring-ring-line" />
        </g>
      )}
    </svg>
  );
}

function Details({ picture }: { picture: ColoringPicture }) {
  return (
    <>
      {picture.details.map((dt, i) => (
        <path key={i} d={dt.d} className={dt.filled ? "coloring-detail is-filled" : "coloring-detail"} />
      ))}
    </>
  );
}

function isFocusVisible(el: Element): boolean {
  try { return el.matches(":focus-visible"); } catch { return true; }
}

// ═══════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════
export default function ColoringGame() {
  const game = getBrainGame("coloring");
  const [view, setView] = useState<View>({ screen: "select" });
  const [works, dispatch] = useReducer(worksReducer, undefined, createWorks);
  const [colorId, setColorId] = useState(COLORING_COLORS[0].id); // 처음부터 바로 칠할 수 있게 빨강을 골라 둔다
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [announcement, setAnnouncement] = useState("");

  const pageRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const resetBtnRef = useRef<HTMLButtonElement>(null);
  const keepBtnRef = useRef<HTMLButtonElement>(null);
  const firstRegionRef = useRef<SVGPathElement>(null);

  // 화면이 바뀌면 새 화면 제목으로 초점을 옮겨 키보드·화면 읽기 사용자가 위치를 알 수 있게 한다
  const viewKey = view.screen === "select" ? "select" : `${view.screen}:${view.pictureId}`;
  const firstView = useRef(true);
  useEffect(() => {
    if (firstView.current) { firstView.current = false; return; }
    titleRef.current?.focus({ preventScroll: true });
  }, [viewKey]);

  // 확인 창이 열려 있는 동안 뒤 화면은 누르거나 초점을 옮길 수 없게 한다.
  // 창을 닫은 뒤의 초점 이동은 inert가 풀린 다음에 해야 하므로 여기서 한다.
  const focusAfterClose = useRef<"reset" | "first" | null>(null);
  useEffect(() => {
    const page = pageRef.current;
    if (!page) return;
    page.inert = confirmOpen;
    if (confirmOpen) {
      keepBtnRef.current?.focus();
    } else if (focusAfterClose.current) {
      // 색을 지웠으면 '다시 칠하기'가 비활성이 되므로 그림의 첫 영역으로 보낸다
      (focusAfterClose.current === "reset" ? resetBtnRef : firstRegionRef).current?.focus();
      focusAfterClose.current = null;
    }
    return () => { page.inert = false; };
  }, [confirmOpen]);

  const color = getColoringColor(colorId) ?? COLORING_COLORS[0];

  function openPicture(pictureId: PictureId) {
    setAnnouncement("");
    setView({ screen: "paint", pictureId });
  }
  function toSelect() {
    setAnnouncement("");
    setView({ screen: "select" });
  }

  // ── 그림 선택 ─────────────────────────────────────
  if (view.screen === "select") return (
    <div className="coloring-root">
      <div className="coloring-page" ref={pageRef}>
        <div className="coloring-header">
          <GameMenuButton className="coloring-nav-btn" />
        </div>

        <div className="coloring-intro">
          <div className="coloring-identity" style={{ "--game-color": game.color, "--game-tint": game.tint } as CSSProperties}>
            <span className="coloring-identity-icon" aria-hidden="true">
              <Paintbrush size={64} strokeWidth={2} />
            </span>
            <h1 className="coloring-title" ref={titleRef} tabIndex={-1}>{game.title}</h1>
          </div>
          <p className="coloring-desc">정답 없이 원하는 색으로 칠해요</p>
          <p className="coloring-guide">색칠할 그림을 골라 주세요</p>
        </div>

        <div className="coloring-picture-list">
          {COLORING_PICTURES.map(p => {
            const count = filledCount(p, works[p.id].fills);
            return (
              <button key={p.id} type="button" className="coloring-picture-card" onClick={() => openPicture(p.id)}>
                <span className="coloring-picture-thumb">
                  <PictureArt picture={p} fills={works[p.id].fills} className="coloring-art" />
                </span>
                <span className="coloring-picture-text">
                  <span className="coloring-picture-name">{p.name}</span>
                  <span className="coloring-picture-state">
                    {count > 0 ? `${count}곳 칠했어요` : "아직 칠하지 않았어요"}
                  </span>
                  <span className="coloring-picture-action">
                    {count > 0 ? "이어서 칠하기" : "색칠하기"}
                    <ChevronRight size={36} strokeWidth={3} aria-hidden="true" />
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );

  const picture = getPicture(view.pictureId);
  const work = works[picture.id];
  const count = filledCount(picture, work.fills);
  const total = picture.regions.length;

  // ── 완성 그림 감상 ────────────────────────────────
  if (view.screen === "done") return (
    <div className="coloring-root">
      <div className="coloring-page" ref={pageRef}>
        <div className="coloring-header">
          <GameMenuButton className="coloring-nav-btn" />
        </div>

        <div className="coloring-done-body">
          <div className="coloring-heading">
            <h1 className="coloring-title" ref={titleRef} tabIndex={-1}>멋진 그림을 완성했어요!</h1>
            <p className="coloring-desc">{picture.name} 그림 · {total}곳 중 {count}곳을 칠했어요</p>
          </div>

          <figure className="coloring-frame">
            <PictureArt picture={picture} fills={work.fills} className="coloring-art" label={`색칠한 ${picture.name} 그림`} />
          </figure>

          <div className="coloring-actions coloring-actions--done">
            <button type="button" className="coloring-tool" onClick={() => setView({ screen: "paint", pictureId: picture.id })}>
              <Paintbrush size={44} strokeWidth={2.5} aria-hidden="true" />
              더 색칠하기
            </button>
            <button type="button" className="coloring-primary" onClick={toSelect}>
              <Images size={44} strokeWidth={2.5} aria-hidden="true" />
              다른 그림 선택
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  // ── 색칠하기 ──────────────────────────────────────
  function paint(regionId: string) {
    if (work.fills[regionId] === colorId) return; // 같은 색: 바뀌는 것 없음
    dispatch({ type: "fill", pictureId: picture.id, regionId, colorId });
    const region = picture.regions.find(r => r.id === regionId);
    setAnnouncement(`${region?.name ?? ""}: ${color.name}`);
  }
  function undo() {
    const last = work.history[work.history.length - 1];
    if (!last) return;
    dispatch({ type: "undo", pictureId: picture.id });
    const region = picture.regions.find(r => r.id === last.regionId);
    setAnnouncement(`되돌렸어요. ${region?.name ?? ""}: ${getColoringColor(last.prev)?.name ?? "칠하지 않음"}`);
  }
  function closeConfirm() {
    focusAfterClose.current = "reset";
    setConfirmOpen(false);
  }
  function clearPicture() {
    dispatch({ type: "clear", pictureId: picture.id });
    focusAfterClose.current = "first";
    setConfirmOpen(false);
    setAnnouncement(`${picture.name} 그림의 색을 모두 지웠어요.`);
  }

  return (
    <div className="coloring-root">
      <div className="coloring-page" ref={pageRef}>
        <div className="coloring-header">
          <GameMenuButton className="coloring-nav-btn" />
          <button type="button" className="kiosk-back-btn coloring-nav-btn" onClick={toSelect}>
            <Images size={48} strokeWidth={2.5} aria-hidden="true" />
            <span>그림 선택</span>
          </button>
        </div>

        <div className="coloring-heading">
          <h1 className="coloring-title" ref={titleRef} tabIndex={-1}>{picture.name} 색칠하기</h1>
          <p className="coloring-guide">색을 고른 뒤 그림을 눌러 칠해 주세요</p>
        </div>

        <div className="coloring-paper">
          <PictureArt picture={picture} fills={work.fills} className="coloring-art" onPaint={paint} firstRegionRef={firstRegionRef} />
        </div>

        <p className="coloring-status">
          {count > 0
            ? `${total}곳 중 ${count}곳 칠함 · 다 칠하지 않아도 완성할 수 있어요`
            : "한 곳 이상 칠하면 완성할 수 있어요"}
        </p>

        <section className="coloring-palette-area" aria-label="색 고르기">
          <p className="coloring-current">
            지금 고른 색
            <span className="coloring-current-swatch" style={{ background: color.hex }} aria-hidden="true" />
            <strong>{color.name}</strong>
          </p>
          <div className="coloring-palette">
            {COLORING_COLORS.map(c => {
              const selected = c.id === colorId;
              return (
                <button key={c.id} type="button" aria-pressed={selected}
                  className={selected ? "coloring-color is-selected" : "coloring-color"}
                  onClick={() => setColorId(c.id)}>
                  <span className="coloring-swatch" style={{ background: c.hex }} aria-hidden="true">
                    {selected && (
                      <span className="coloring-swatch-check"><Check size={30} strokeWidth={4} /></span>
                    )}
                  </span>
                  <span className="coloring-color-name">{c.name}</span>
                </button>
              );
            })}
          </div>
        </section>

        <div className="coloring-actions">
          <button type="button" className="coloring-tool" onClick={undo} disabled={work.history.length === 0}>
            <Undo2 size={40} strokeWidth={2.5} aria-hidden="true" />
            되돌리기
          </button>
          <button type="button" className="coloring-tool" ref={resetBtnRef} onClick={() => setConfirmOpen(true)} disabled={count === 0}>
            <RotateCcw size={40} strokeWidth={2.5} aria-hidden="true" />
            다시 칠하기
          </button>
          <button type="button" className="coloring-primary" onClick={() => setView({ screen: "done", pictureId: picture.id })} disabled={count === 0}>
            <Check size={44} strokeWidth={3} aria-hidden="true" />
            완성하기
          </button>
        </div>
      </div>

      {confirmOpen && (
        <div className="coloring-dialog-backdrop">
          <div className="coloring-dialog" role="dialog" aria-modal="true"
            aria-labelledby="coloring-dialog-title" aria-describedby="coloring-dialog-desc"
            onKeyDown={e => { if (e.key === "Escape") closeConfirm(); }}>
            <h2 id="coloring-dialog-title" className="coloring-dialog-title">색을 모두 지울까요?</h2>
            <p id="coloring-dialog-desc" className="coloring-dialog-desc">
              {picture.name} 그림에 칠한 색이 모두 지워집니다.<br />다른 그림은 그대로 남아요.
            </p>
            <div className="coloring-dialog-actions">
              <button type="button" className="coloring-primary" ref={keepBtnRef} onClick={closeConfirm}>
                계속 색칠하기
              </button>
              <button type="button" className="coloring-danger" onClick={clearPicture}>
                <Eraser size={44} strokeWidth={2.5} aria-hidden="true" />
                색 지우기
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 칠하기·되돌리기·지우기 결과를 한 번씩만 알린다 */}
      <p className="coloring-sr-only" role="status" aria-live="polite">{announcement}</p>
    </div>
  );
}

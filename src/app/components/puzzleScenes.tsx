// 조각 퍼즐 그림 (600×400 좌표, 로컬 SVG)
// 6조각(3열×2행)으로 나눠도 칸마다 다른 대상이 들어가도록 배치했다.
// SVG 안에서 id(그라데이션·clipPath 등)를 쓰지 않아 한 화면에 여러 번 그려도 충돌하지 않는다.
import type { ReactElement } from "react";
import { SCENE_H, SCENE_W } from "./puzzleLogic";

export type SceneId = "garden" | "house" | "fruit";

export interface PuzzleScene {
  id: SceneId;
  name: string;
  Art: () => ReactElement;
}

const INK = "#1b2a3a";
const STEM = "#2F6B34";
const LEAF = "#4FA45A";

const n = (v: number) => String(Math.round(v * 10) / 10);

/** 아래가 평평한 구름 */
function cloud(cx: number, cy: number, k = 1): string {
  const p = (dx: number, dy: number) => `${n(cx + dx * k)} ${n(cy + dy * k)}`;
  const r = (v: number) => n(v * k);
  return `M${p(-60, 20)} A${r(24)} ${r(24)} 0 0 1 ${p(-50, -20)} A${r(32)} ${r(32)} 0 0 1 ${p(6, -32)} `
    + `A${r(28)} ${r(28)} 0 0 1 ${p(54, -10)} A${r(22)} ${r(22)} 0 0 1 ${p(60, 20)} Z`;
}

/** 중심에서 deg 방향으로 긴 타원 (꽃잎) */
function ellipse(cx: number, cy: number, rx: number, ry: number, deg: number): string {
  const t = (deg * Math.PI) / 180;
  const dx = rx * Math.cos(t);
  const dy = rx * Math.sin(t);
  return `M${n(cx - dx)} ${n(cy - dy)} A${rx} ${ry} ${deg} 1 0 ${n(cx + dx)} ${n(cy + dy)} A${rx} ${ry} ${deg} 1 0 ${n(cx - dx)} ${n(cy - dy)} Z`;
}

function rays(cx: number, cy: number, r1: number, r2: number): string {
  return [0, 45, 90, 135, 180, 225, 270, 315].map(deg => {
    const t = (deg * Math.PI) / 180;
    return `M${n(cx + r1 * Math.cos(t))} ${n(cy + r1 * Math.sin(t))} L${n(cx + r2 * Math.cos(t))} ${n(cy + r2 * Math.sin(t))}`;
  }).join(" ");
}

// ── 꽃이 있는 정원 ─────────────────────────────────
// 위: 해 · 큰 구름 · 사과나무 / 아래: 울타리와 튤립 · 해바라기 · 오솔길과 보라 꽃
function GardenArt() {
  const tulips: [number, string][] = [[46, "#E04B3F"], [100, "#E86A9A"], [154, "#F06A3A"]];
  const pickets = [14, 52, 90, 128, 166];
  const purple: [number, number][] = [[430, 364], [462, 386], [552, 366], [582, 388], [522, 392]];
  return (
    <g stroke={INK} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round">
      <rect x={0} y={0} width={SCENE_W} height={SCENE_H} fill="#BFE3F5" stroke="none" />
      <path d={rays(90, 82, 52, 70)} fill="none" strokeWidth={5} />
      <circle cx={90} cy={82} r={40} fill="#F7C948" />
      <path d={cloud(300, 78, 1.15)} fill="#FFFFFF" />
      <path d={cloud(214, 36, 0.55)} fill="#FFFFFF" />
      <path d="M0 238 Q150 196 300 232 T600 222 V400 H0 Z" fill="#A9D68E" />
      <path d="M0 296 Q300 268 600 296 V400 H0 Z" fill="#6DBA5A" />
      {/* 오솔길 */}
      <path d="M318 400 C330 360 372 340 360 300 L384 298 C400 336 372 368 390 400 Z" fill="#E8D3A8" />
      {/* 울타리 */}
      <rect x={6} y={248} width={196} height={10} fill="#FFFFFF" />
      <rect x={6} y={276} width={196} height={10} fill="#FFFFFF" />
      {pickets.map(x => (
        <path key={x} d={`M${x} 306 V242 L${x + 12} 228 L${x + 24} 242 V306 Z`} fill="#FFFFFF" />
      ))}
      {/* 튤립 */}
      {tulips.map(([x, color]) => (
        <g key={x}>
          <path d={`M${x} 386 V318`} fill="none" stroke={STEM} strokeWidth={6} />
          <path d={`M${x} 374 Q${x - 22} 358 ${x - 26} 336 Q${x - 6} 346 ${x} 366 Z`} fill={LEAF} />
          <path d={`M${x - 18} 300 Q${x - 20} 330 ${x} 334 Q${x + 20} 330 ${x + 18} 300 L${x + 9} 312 L${x} 298 L${x - 9} 312 Z`} fill={color} />
        </g>
      ))}
      {/* 해바라기 */}
      <path d="M255 400 V228" fill="none" stroke={STEM} strokeWidth={8} />
      <path d="M255 334 Q222 322 210 294 Q240 298 255 320 Z" fill={LEAF} />
      <path d="M255 302 Q288 290 300 262 Q270 266 255 290 Z" fill={LEAF} />
      {Array.from({ length: 12 }, (_, i) => i * 30).map(deg => (
        <path key={deg} d={ellipse(255 + 38 * Math.cos((deg * Math.PI) / 180), 200 + 38 * Math.sin((deg * Math.PI) / 180), 18, 9, deg)} fill="#F6C83E" />
      ))}
      <circle cx={255} cy={200} r={24} fill="#8A5A2B" />
      {/* 사과나무 */}
      <path d="M486 354 L492 236 H520 L526 354 Z" fill="#8A5A3C" />
      <path d="M430 214 A40 40 0 0 1 424 144 A50 50 0 0 1 488 82 A48 48 0 0 1 566 104 A42 42 0 0 1 580 178 A36 36 0 0 1 536 214 Z" fill="#3F8F4E" />
      {[[466, 136], [540, 122], [516, 182], [562, 160], [454, 186]].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={10} fill="#E04B3F" />
      ))}
      {/* 보라 꽃 */}
      {purple.map(([x, y]) => (
        <g key={`${x}-${y}`}>
          <circle cx={x} cy={y} r={14} fill="#8F62C6" />
          <circle cx={x} cy={y} r={5} fill="#F6D046" />
        </g>
      ))}
    </g>
  );
}

// ── 아늑한 집 ──────────────────────────────────────
// 위: 새 · 지붕과 굴뚝 연기 · 해와 소나무 / 아래: 덤불과 창문 · 문과 돌길 · 우체통과 소나무 아래
function HouseArt() {
  return (
    <g stroke={INK} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round">
      <rect x={0} y={0} width={SCENE_W} height={SCENE_H} fill="#FCE1C2" stroke="none" />
      <circle cx={505} cy={78} r={36} fill="#F6A04D" />
      {[[56, 76], [104, 52], [146, 88]].map(([x, y]) => (
        <path key={x} d={`M${x} ${y} q11 -11 22 0 q11 -11 22 0`} fill="none" strokeWidth={4} />
      ))}
      <path d="M0 262 Q130 222 260 252 T600 244 V400 H0 Z" fill="#B9D99A" />
      <path d="M0 322 Q300 300 600 322 V400 H0 Z" fill="#7CBF63" />
      {/* 굴뚝과 연기 */}
      <circle cx={364} cy={74} r={11} fill="#F4F1EC" />
      <circle cx={380} cy={52} r={14} fill="#F4F1EC" />
      <circle cx={364} cy={26} r={12} fill="#F4F1EC" />
      <rect x={348} y={96} width={30} height={60} fill="#8A5A44" />
      {/* 집 */}
      <rect x={172} y={192} width={236} height={138} fill="#F3E6C8" />
      <path d="M150 198 L290 86 L430 198 Z" fill="#B5452F" />
      <rect x={192} y={222} width={52} height={50} fill="#F7D046" />
      <path d="M218 222 V272 M192 247 H244" fill="none" />
      <rect x={336} y={222} width={52} height={50} fill="#F7D046" />
      <path d="M362 222 V272 M336 247 H388" fill="none" />
      <rect x={264} y={248} width={52} height={82} fill="#3F6FB5" />
      <circle cx={306} cy={292} r={4} fill={INK} />
      {/* 돌길 */}
      <ellipse cx={290} cy={346} rx={22} ry={8} fill="#E8D3A8" />
      <ellipse cx={280} cy={366} rx={24} ry={9} fill="#E8D3A8" />
      <ellipse cx={296} cy={388} rx={26} ry={9} fill="#E8D3A8" />
      {/* 덤불 */}
      <path d="M30 330 A28 28 0 0 1 40 284 A32 32 0 0 1 92 270 A30 30 0 0 1 140 292 A24 24 0 0 1 144 330 Z" fill="#4E9A52" />
      {[[60, 302], [92, 288], [122, 306]].map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r={6} fill="#E86A9A" />
      ))}
      {/* 우체통 */}
      <rect x={450} y={300} width={8} height={52} fill="#7A4E33" />
      <rect x={434} y={282} width={40} height={22} rx={6} fill="#C84B3A" />
      <path d="M474 286 H484 V296 H474" fill="#F6D046" />
      {/* 소나무 */}
      <rect x={532} y={300} width={18} height={46} fill="#7A4E33" />
      <path d="M541 210 L485 304 H597 Z" fill="#2F7A4A" />
      <path d="M541 166 L493 254 H589 Z" fill="#2F7A4A" />
      <path d="M541 126 L501 204 H581 Z" fill="#2F7A4A" />
    </g>
  );
}

// ── 과일 바구니 ────────────────────────────────────
// 위: 창문 · 바구니 손잡이 · 액자 / 아래: 레몬과 사과 · 오렌지와 바구니 · 포도와 배
function FruitArt() {
  const grapes: [number, number][] = [[458, 246], [482, 246], [446, 266], [470, 266], [494, 266], [470, 286]];
  return (
    <g stroke={INK} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round">
      <rect x={0} y={0} width={SCENE_W} height={270} fill="#DCEFE9" stroke="none" />
      {/* 창문 */}
      <rect x={40} y={36} width={130} height={120} fill="#BFE3F5" />
      <path d={cloud(80, 70, 0.32)} fill="#FFFFFF" strokeWidth={2} />
      <path d="M105 36 V156 M40 96 H170" fill="none" strokeWidth={5} />
      <rect x={30} y={156} width={150} height={12} fill="#FFFFFF" />
      {/* 액자 */}
      <path d="M470 46 L500 22 L530 46" fill="none" />
      <rect x={440} y={46} width={120} height={90} fill="#F7E3B5" />
      <path d="M452 124 L488 80 L512 108 L530 90 L548 124 Z" fill="#8FBF7F" />
      <circle cx={536} cy={66} r={8} fill="#F28C28" />
      {/* 탁자 */}
      <rect x={0} y={270} width={SCENE_W} height={130} fill="#C08A55" />
      <path d="M30 300 Q120 292 210 302 M380 322 Q480 312 580 322 M60 384 Q160 374 260 386" fill="none" stroke="#8A5A2B" />
      {/* 손잡이 (뒤) */}
      <path d="M176 250 C176 40 424 40 424 250" fill="none" strokeWidth={18} />
      <path d="M176 250 C176 40 424 40 424 250" fill="none" stroke="#9A6A35" strokeWidth={11} />
      {/* 바구니 안 과일 */}
      <path d="M340 226 C352 186 392 166 432 172 C430 182 424 186 414 186 C386 186 362 202 352 230 Z" fill="#F6D046" />
      <path d="M352 234 C366 200 404 186 440 194 C438 204 430 208 420 208 C394 208 374 220 366 240 Z" fill="#F6D046" />
      <circle cx={262} cy={208} r={32} fill="#8CC152" />
      <path d="M262 176 q2 -10 8 -14" fill="none" stroke="#7A4E33" strokeWidth={4} />
      <circle cx={210} cy={224} r={36} fill="#D9433A" />
      <path d="M210 188 q2 -12 8 -16" fill="none" stroke="#7A4E33" strokeWidth={4} />
      <path d="M214 182 q14 -12 26 -4 q-12 12 -26 4 Z" fill={LEAF} />
      <circle cx={318} cy={210} r={38} fill="#F28C28" />
      <circle cx={330} cy={192} r={3} fill={INK} />
      {/* 바구니 (앞) */}
      <path d="M150 246 H450 L420 362 Q300 380 180 362 Z" fill="#C99A5B" />
      <path d="M158 276 Q300 290 442 276 M166 306 Q300 320 434 306 M174 336 Q300 350 426 336 M210 252 L222 366 M260 252 L266 372 M300 252 V376 M340 252 L334 372 M390 252 L378 366" fill="none" stroke="#8A5A2B" />
      <rect x={140} y={238} width={320} height={18} rx={9} fill="#B07F45" />
      {/* 포도 (바구니 밖으로 늘어짐) */}
      <path d="M470 233 q4 -10 12 -12" fill="none" stroke="#7A4E33" strokeWidth={4} />
      {grapes.map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={13} fill="#8F62C6" />
      ))}
      {/* 탁자 위 레몬과 배 */}
      <path d="M44 336 C48 318 70 310 84 310 C104 310 120 322 124 336 C120 350 104 362 84 362 C66 362 48 352 44 336 Z" fill="#F4E04D" />
      <path d="M548 300 C530 300 528 330 520 348 C510 372 528 392 552 392 C576 392 592 372 582 348 C574 330 568 300 548 300 Z" fill="#A8C94F" />
      <path d="M550 300 q2 -12 10 -16" fill="none" stroke="#7A4E33" strokeWidth={4} />
    </g>
  );
}

export const PUZZLE_SCENES: PuzzleScene[] = [
  { id: "garden", name: "꽃이 있는 정원", Art: GardenArt },
  { id: "house", name: "아늑한 집", Art: HouseArt },
  { id: "fruit", name: "과일 바구니", Art: FruitArt },
];

export function getScene(id: SceneId): PuzzleScene {
  return PUZZLE_SCENES.find(s => s.id === id) ?? PUZZLE_SCENES[0];
}

export interface CropRect { x: number; y: number; w: number; h: number }

interface SceneSvgProps {
  sceneId: SceneId;
  /** 있으면 그림의 이 영역만 그린다 (조각). 없으면 전체 그림. */
  crop?: CropRect;
  className?: string;
  /** 있으면 그림으로 읽힌다(role=img). 없으면 장식으로 숨긴다. */
  label?: string;
}

/** 원본·퍼즐판·조각이 모두 이 컴포넌트로 같은 그림을 그린다. 조각은 viewBox로 해당 칸만 잘라 보인다. */
export function SceneSvg({ sceneId, crop, className, label }: SceneSvgProps) {
  const { Art } = getScene(sceneId);
  const viewBox = crop ? `${crop.x} ${crop.y} ${crop.w} ${crop.h}` : `0 0 ${SCENE_W} ${SCENE_H}`;
  return (
    <svg viewBox={viewBox} className={className} preserveAspectRatio={crop ? "none" : "xMidYMid meet"}
      role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} focusable="false">
      <Art />
    </svg>
  );
}

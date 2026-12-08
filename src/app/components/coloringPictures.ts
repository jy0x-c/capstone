// 색칠 공부 그림·색 데이터
// 그림은 400×400 좌표의 SVG 닫힌 도형들이다. regions는 그리는 순서대로 쌓이므로 뒤에 오는 도형이 앞 도형을 가린다.
// 눌러서 칠하는 곳은 regions뿐이고, details(더듬이·햇살·문고리)는 선만 그리며 누를 수 없다.

export type PictureId = "flower" | "house" | "butterfly";

export interface ColoringRegion {
  /** 그림 안에서 바뀌지 않는 영역 ID. 칠한 색은 이 ID를 키로 저장한다. */
  id: string;
  /** 화면 읽기 프로그램이 읽는 영역 이름 */
  name: string;
  d: string;
}

export interface ColoringDetail {
  d: string;
  /** true면 선 색으로 채운다 (더듬이 끝 등) */
  filled?: boolean;
}

export interface ColoringPicture {
  id: PictureId;
  name: string;
  viewBox: string;
  regions: ColoringRegion[];
  details: ColoringDetail[];
}

export interface ColoringColor {
  id: string;
  name: string;
  hex: string;
}

/** 팔레트 6색. 모두 진한 선(#1b2a3a)이 잘 보이는 밝기다. */
export const COLORING_COLORS: ColoringColor[] = [
  { id: "red", name: "빨강", hex: "#E04B3F" },
  { id: "orange", name: "주황", hex: "#F28C28" },
  { id: "yellow", name: "노랑", hex: "#F6D046" },
  { id: "green", name: "초록", hex: "#43A35A" },
  { id: "blue", name: "파랑", hex: "#3F7FD6" },
  { id: "purple", name: "보라", hex: "#8F62C6" },
];

export function getColoringColor(id: string | undefined): ColoringColor | undefined {
  return id ? COLORING_COLORS.find(c => c.id === id) : undefined;
}

const n = (v: number) => String(Math.round(v * 10) / 10);

function circle(cx: number, cy: number, r: number): string {
  return `M${n(cx - r)} ${n(cy)} A${r} ${r} 0 1 0 ${n(cx + r)} ${n(cy)} A${r} ${r} 0 1 0 ${n(cx - r)} ${n(cy)} Z`;
}

/** 중심(cx, cy)에서 deg 방향으로 긴 타원 (꽃잎) */
function ellipse(cx: number, cy: number, rx: number, ry: number, deg: number): string {
  const t = (deg * Math.PI) / 180;
  const dx = rx * Math.cos(t);
  const dy = rx * Math.sin(t);
  return `M${n(cx - dx)} ${n(cy - dy)} A${rx} ${ry} ${deg} 1 0 ${n(cx + dx)} ${n(cy + dy)} A${rx} ${ry} ${deg} 1 0 ${n(cx - dx)} ${n(cy - dy)} Z`;
}

/** 꽃 가운데(200, 136)를 둘러싼 꽃잎. 각도는 화면 기준(0° = 오른쪽, 90° = 아래). */
function petal(deg: number): string {
  const t = (deg * Math.PI) / 180;
  return ellipse(200 + 66 * Math.cos(t), 136 + 66 * Math.sin(t), 54, 36, deg);
}

/** 해(70, 74) 둘레의 짧은 햇살 8개 */
function sunRays(): ColoringDetail[] {
  return [0, 45, 90, 135, 180, 225, 270, 315].map(deg => {
    const t = (deg * Math.PI) / 180;
    return { d: `M${n(70 + 42 * Math.cos(t))} ${n(74 + 42 * Math.sin(t))} L${n(70 + 56 * Math.cos(t))} ${n(74 + 56 * Math.sin(t))}` };
  });
}

export const COLORING_PICTURES: ColoringPicture[] = [
  {
    id: "flower",
    name: "꽃",
    viewBox: "0 0 400 400",
    regions: [
      // 줄기·몸통·굴뚝 같은 가는 곳도 기준 화면에서 손가락 폭(약 88px) 이상이 되도록 36~40 이상으로 그린다
      { id: "stem", name: "줄기", d: "M182 170 H218 V314 H182 Z" },
      { id: "leaf-left", name: "왼쪽 잎", d: "M184 300 C160 262 128 252 100 258 C112 292 148 312 184 300 Z" },
      { id: "leaf-right", name: "오른쪽 잎", d: "M216 286 C240 248 272 238 300 244 C288 278 252 298 216 286 Z" },
      { id: "pot", name: "화분", d: "M126 312 H274 V340 H260 L244 392 H156 L140 340 H126 Z" },
      { id: "petal-top", name: "위쪽 꽃잎", d: petal(-90) },
      { id: "petal-upper-right", name: "오른쪽 위 꽃잎", d: petal(-18) },
      { id: "petal-lower-right", name: "오른쪽 아래 꽃잎", d: petal(54) },
      { id: "petal-lower-left", name: "왼쪽 아래 꽃잎", d: petal(126) },
      { id: "petal-upper-left", name: "왼쪽 위 꽃잎", d: petal(198) },
      { id: "center", name: "꽃 가운데", d: circle(200, 136, 38) },
    ],
    details: [],
  },
  {
    id: "house",
    name: "집",
    viewBox: "0 0 400 400",
    regions: [
      { id: "sun", name: "해", d: circle(70, 74, 32) },
      { id: "grass", name: "잔디", d: "M10 336 Q200 312 390 336 V390 H10 Z" },
      { id: "wall", name: "벽", d: "M90 196 H310 V344 H90 Z" },
      { id: "chimney", name: "굴뚝", d: "M246 96 H286 V170 H246 Z" },
      { id: "roof", name: "지붕", d: "M66 206 L200 86 L334 206 Z" },
      { id: "window-left", name: "왼쪽 창문", d: "M110 226 H162 V278 H110 Z" },
      { id: "window-right", name: "오른쪽 창문", d: "M238 226 H290 V278 H238 Z" },
      { id: "door", name: "문", d: "M172 344 V288 A28 28 0 0 1 228 288 V344 Z" },
    ],
    details: [...sunRays(), { d: circle(216, 318, 5), filled: true }],
  },
  {
    id: "butterfly",
    name: "나비",
    viewBox: "0 0 400 400",
    regions: [
      { id: "wing-upper-left", name: "왼쪽 윗날개", d: "M194 180 C160 120 90 80 52 100 C20 118 30 190 70 226 C110 252 170 244 194 235 Z" },
      { id: "wing-upper-right", name: "오른쪽 윗날개", d: "M206 180 C240 120 310 80 348 100 C380 118 370 190 330 226 C290 252 230 244 206 235 Z" },
      { id: "wing-lower-left", name: "왼쪽 아랫날개", d: "M194 244 C150 240 92 250 74 284 C58 316 90 360 130 354 C170 348 190 310 194 292 Z" },
      { id: "wing-lower-right", name: "오른쪽 아랫날개", d: "M206 244 C250 240 308 250 326 284 C342 316 310 360 270 354 C230 348 210 310 206 292 Z" },
      { id: "spot-left", name: "왼쪽 날개 무늬", d: circle(100, 160, 26) },
      { id: "spot-right", name: "오른쪽 날개 무늬", d: circle(300, 160, 26) },
      { id: "body", name: "몸통", d: "M182 172 Q182 150 200 150 Q218 150 218 172 V318 Q218 340 200 340 Q182 340 182 318 Z" },
      { id: "head", name: "머리", d: circle(200, 128, 22) },
    ],
    details: [
      { d: "M194 114 Q178 72 156 62" },
      { d: "M206 114 Q222 72 244 62" },
      { d: circle(154, 60, 8), filled: true },
      { d: circle(246, 60, 8), filled: true },
    ],
  },
];

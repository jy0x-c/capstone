import type { LucideIcon } from "lucide-react";
import { Copy, MessageSquareText, Puzzle, Glasses, Palette, Paintbrush, Grid2x2Check } from "lucide-react";

export type BrainGameId = "card" | "chosung" | "partial" | "blurry" | "color" | "coloring" | "puzzle";

export interface BrainGame {
  id: BrainGameId;
  path: string;
  title: string;
  /** 게임 목록 카드에 한 줄로 보이는 짧은 설명 */
  summary: string;
  icon: LucideIcon;
  /** 아이콘 색. 아이콘 칸 바탕(tint)과 대비 4:1 이상 */
  color: string;
  /** 아이콘 칸 바탕색 */
  tint: string;
}

// 게임 목록과 단계 선택 화면이 같은 이름·아이콘·색을 쓰도록 한곳에 둔다.
// 순서와 경로는 routes.ts의 게임 라우트와 같다. 게임별 색은 아이콘 칸에만 쓴다.
export const BRAIN_GAMES: BrainGame[] = [
  { id: "card", path: "/game/card", title: "카드 짝 맞추기", summary: "같은 카드끼리 짝을 맞춰요", icon: Copy, color: "#B4532A", tint: "#FBEBDD" },
  { id: "chosung", path: "/game/chosung", title: "초성 게임", summary: "초성을 보고 단어를 맞혀요", icon: MessageSquareText, color: "#2F5D9E", tint: "#E3ECF8" },
  { id: "partial", path: "/game/partial", title: "부분 그림 맞추기", summary: "그림 일부를 보고 맞혀요", icon: Puzzle, color: "#3B7A4A", tint: "#E2F0E5" },
  { id: "blurry", path: "/game/blurry", title: "흐릿한 그림 맞추기", summary: "흐릿한 그림을 보고 맞혀요", icon: Glasses, color: "#6B4C9A", tint: "#EDE6F6" },
  { id: "color", path: "/game/color", title: "색깔 맞추기", summary: "글자 색깔을 빠르게 맞혀요", icon: Palette, color: "#A8344F", tint: "#F8E3E8" },
  // '색깔 맞추기'(빠르게 맞히는 게임)와 다른 활동: 정답 없이 원하는 색으로 칠한다. 아이콘·색도 구분한다.
  { id: "coloring", path: "/game/coloring", title: "색칠 공부", summary: "원하는 색으로 그림을 채워요", icon: Paintbrush, color: "#8A5A00", tint: "#FBEFD2" },
  // '부분 그림 맞추기'(그림 일부를 보고 이름 맞히기)와 다른 게임: 나눈 조각을 제자리에 놓아 그림을 완성한다.
  { id: "puzzle", path: "/game/puzzle", title: "조각 퍼즐", summary: "조각을 골라 그림을 완성해요", icon: Grid2x2Check, color: "#1F6F8B", tint: "#E0EFF4" },
];

export function getBrainGame(id: BrainGameId): BrainGame {
  return BRAIN_GAMES.find((g) => g.id === id) ?? BRAIN_GAMES[0];
}

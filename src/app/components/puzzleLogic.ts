// 조각 퍼즐의 분할·판정·섞기 (화면과 분리된 순수 함수)
// 모든 그림은 600×400 좌표로 그린다. 원본·퍼즐판·조각이 같은 그림과 이 분할 계산을 함께 쓴다.

export const SCENE_W = 600;
export const SCENE_H = 400;

export type PieceCount = 4 | 6;

export const PIECE_LAYOUTS: Record<PieceCount, { cols: number; rows: number }> = {
  4: { cols: 2, rows: 2 },
  6: { cols: 3, rows: 2 },
};

export interface PuzzleCell {
  /** 빈칸 ID (예: r0c1). 조각의 정답 위치도 이 ID로 판정한다. */
  id: string;
  row: number;
  col: number;
  /** 그림 좌표에서 이 칸이 차지하는 영역 */
  x: number;
  y: number;
  w: number;
  h: number;
  /** 화면 읽기용 이름 (예: 윗줄 왼쪽 빈칸) */
  name: string;
}

export interface PuzzlePiece {
  id: string;
  /** 이 조각이 들어갈 빈칸 ID */
  cellId: string;
}

const ROW_NAMES = ["윗줄", "아랫줄"];
const COL_NAMES: Record<number, string[]> = {
  2: ["왼쪽", "오른쪽"],
  3: ["왼쪽", "가운데", "오른쪽"],
};

/** 그림을 같은 크기 직사각형으로 나눈다. 칸끼리 겹치거나 빈 곳이 없다 (가로·세로가 나누어떨어짐). */
export function makeCells(count: PieceCount): PuzzleCell[] {
  const { cols, rows } = PIECE_LAYOUTS[count];
  const w = SCENE_W / cols;
  const h = SCENE_H / rows;
  const cells: PuzzleCell[] = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      cells.push({
        id: `r${row}c${col}`,
        row, col,
        x: col * w, y: row * h, w, h,
        name: `${ROW_NAMES[row]} ${COL_NAMES[cols][col]}`,
      });
    }
  }
  return cells;
}

/** 칸마다 조각이 하나씩 있다. 조각 ID는 정답 칸에서 만들지만 화면에는 드러내지 않는다. */
export function makePieces(count: PieceCount): PuzzlePiece[] {
  return makeCells(count).map(c => ({ id: `piece-${c.id}`, cellId: c.id }));
}

export function cellOfPiece(pieceId: string): string {
  return pieceId.replace(/^piece-/, "");
}

/**
 * 조각 순서를 섞은 새 배열을 돌려준다 (원본 배열은 바꾸지 않는다).
 * 섞은 결과가 정답 순서와 같으면 한 칸 밀어 정답 순서로 시작하지 않게 한다.
 */
export function shuffledPieceIds(ids: readonly string[], random: () => number = Math.random): string[] {
  const out = [...ids];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  if (out.length > 1 && out.every((id, i) => id === ids[i])) {
    out.push(out.shift() as string);
  }
  return out;
}

/*
 * 글자 크기 설정의 토큰.
 *
 * - 사용자가 고르는 배율은 <html>의 CSS 변수 --text-scale 로 전달된다 (1 / 1.15 / 1.3).
 *   <html>에 두므로 화면 밖(body 아래)으로 그려지는 팝업에도 같은 값이 적용된다.
 * - 화면 맞춤 배율(PhoneFrame의 transform: scale)과는 별개다. 글자 크기를 바꿔도 화면 맞춤 배율은 그대로다.
 * - 글자 크기는 아래 도우미로 지정한다. html font-size(rem)만 바꾸는 방식은 쓰지 않는다.
 *     인라인 style:  fontSize: fs(32)            → calc(32px * var(--text-scale, 1))
 *     큰 장식 제목:  fontSize: fsd(72)           → 배율의 절반만 적용 (본문·버튼보다 제목이 과하게 커지지 않게)
 *     CSS 파일:      font-size: calc(32px * var(--text-scale, 1));
 *                    font-size: calc(72px * var(--text-scale-display, 1));
 * - 브레인게임의 그림·카드·퍼즐 조각과 그 위에 얹는 표시는 이 도우미를 쓰지 않는다(문제 모양이 바뀌지 않게).
 *   글자로 된 보기(선택지)와 초성 문제 글자는 이 도우미로 키운다.
 */

export const TEXT_SIZES = [
  { id: "normal", scale: 1 },
  { id: "large", scale: 1.15 },
  { id: "xlarge", scale: 1.3 },
] as const;

export type TextSize = (typeof TEXT_SIZES)[number]["id"];

export const DEFAULT_TEXT_SIZE: TextSize = "normal";

/** 순환 순서상 다음 크기: 보통 → 크게 → 매우 크게 → 보통 (TEXT_SIZES 순서를 따른다) */
export function nextTextSize(size: TextSize): TextSize {
  const i = TEXT_SIZES.findIndex((s) => s.id === size);
  return TEXT_SIZES[(i + 1) % TEXT_SIZES.length].id;
}

export function textScaleOf(size: TextSize): number {
  return TEXT_SIZES.find((s) => s.id === size)?.scale ?? 1;
}

/** 설정 배율을 곱한 글자 크기 (인라인 style용) */
export function fs(px: number): string {
  return `calc(${px}px * var(--text-scale, 1))`;
}

/** 이미 큰 제목·숫자용: 설정 배율의 절반만 적용한다 (1 / 1.075 / 1.15) */
export function fsd(px: number): string {
  return `calc(${px}px * var(--text-scale-display, 1))`;
}

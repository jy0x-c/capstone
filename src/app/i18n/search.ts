/*
 * 한국어가 아닌 언어에서 역·터미널·지역 이름을 찾기 위한 검색 도우미.
 * 표시 이름(영어·일본어·중국어)과 로마자 별칭을 같은 방식으로 정규화해 부분 일치로 비교한다.
 * 한국어 초성 검색은 각 서비스의 기존 로직을 그대로 쓴다.
 */

/** 대소문자·공백·하이픈·발음 구별 기호를 없애 비교하기 쉬운 형태로 만든다. */
export function normalizeQuery(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[\s\-_.'’·,()]/g, "");
}

/** 검색어가 후보 이름들(표시 이름·로마자 별칭 등) 중 하나에 포함되면 true. 빈 검색어는 항상 true. */
export function matchesAnyName(query: string, names: readonly (string | undefined)[]): boolean {
  const q = normalizeQuery(query);
  if (!q) return true;
  return names.some((name) => !!name && normalizeQuery(name).includes(q));
}

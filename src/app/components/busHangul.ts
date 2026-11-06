// 도착지 검색용 한글 처리.
// - 화면 자판에서 누른 자모(ㄱ, ㅏ …)를 앞 글자와 합쳐 완성 글자로 만든다(두벌식 방식).
// - 터미널 이름과 검색어를 자모 단위로 풀어서 비교한다. 쓰는 중인 글자("대ㄱ"→"댁")나 초성만("ㄷㅅ")으로도 찾을 수 있다.

const CHO = ["ㄱ", "ㄲ", "ㄴ", "ㄷ", "ㄸ", "ㄹ", "ㅁ", "ㅂ", "ㅃ", "ㅅ", "ㅆ", "ㅇ", "ㅈ", "ㅉ", "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ"];
const JUNG = ["ㅏ", "ㅐ", "ㅑ", "ㅒ", "ㅓ", "ㅔ", "ㅕ", "ㅖ", "ㅗ", "ㅘ", "ㅙ", "ㅚ", "ㅛ", "ㅜ", "ㅝ", "ㅞ", "ㅟ", "ㅠ", "ㅡ", "ㅢ", "ㅣ"];
const JONG = ["", "ㄱ", "ㄲ", "ㄳ", "ㄴ", "ㄵ", "ㄶ", "ㄷ", "ㄹ", "ㄺ", "ㄻ", "ㄼ", "ㄽ", "ㄾ", "ㄿ", "ㅀ", "ㅁ", "ㅂ", "ㅄ", "ㅅ", "ㅆ", "ㅇ", "ㅈ", "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ"];
const FIRST = 0xac00;
const LAST = 0xd7a3;

/** 두 모음이 합쳐지는 경우 (ㅗ+ㅏ=ㅘ …) */
const JUNG_PAIR: Record<string, string> = {
  "ㅗㅏ": "ㅘ", "ㅗㅐ": "ㅙ", "ㅗㅣ": "ㅚ", "ㅜㅓ": "ㅝ", "ㅜㅔ": "ㅞ", "ㅜㅣ": "ㅟ", "ㅡㅣ": "ㅢ",
};
/** 두 자음이 받침으로 합쳐지는 경우 (ㄱ+ㅅ=ㄳ …) */
const JONG_PAIR: Record<string, string> = {
  "ㄱㅅ": "ㄳ", "ㄴㅈ": "ㄵ", "ㄴㅎ": "ㄶ", "ㄹㄱ": "ㄺ", "ㄹㅁ": "ㄻ", "ㄹㅂ": "ㄼ", "ㄹㅅ": "ㄽ",
  "ㄹㅌ": "ㄾ", "ㄹㅍ": "ㄿ", "ㄹㅎ": "ㅀ", "ㅂㅅ": "ㅄ",
};
const JUNG_SPLIT: Record<string, string> = Object.fromEntries(Object.entries(JUNG_PAIR).map(([k, v]) => [v, k]));
const JONG_SPLIT: Record<string, string> = Object.fromEntries(Object.entries(JONG_PAIR).map(([k, v]) => [v, k]));

interface Syllable { cho: number; jung: number; jong: number; }

function toSyllable(ch: string): Syllable | null {
  const code = ch.charCodeAt(0);
  if (Number.isNaN(code) || code < FIRST || code > LAST) return null;
  const o = code - FIRST;
  return { cho: Math.floor(o / 588), jung: Math.floor((o % 588) / 28), jong: o % 28 };
}

function fromSyllable(s: Syllable): string {
  return String.fromCharCode(FIRST + (s.cho * 21 + s.jung) * 28 + s.jong);
}

function isVowel(j: string): boolean {
  return JUNG.includes(j);
}

/** 글 끝에 자모 하나를 더한다. 앞 글자와 합칠 수 있으면 합친다. */
export function typeJamo(text: string, jamo: string): string {
  const head = text.slice(0, -1);
  const last = text.slice(-1);
  const syl = last ? toSyllable(last) : null;

  if (isVowel(jamo)) {
    // 홀로 있는 자음 + 모음 → 새 글자
    if (last && CHO.includes(last)) {
      return head + fromSyllable({ cho: CHO.indexOf(last), jung: JUNG.indexOf(jamo), jong: 0 });
    }
    if (syl) {
      if (syl.jong === 0) {
        const pair = JUNG_PAIR[JUNG[syl.jung] + jamo];
        if (pair) return head + fromSyllable({ ...syl, jung: JUNG.indexOf(pair) });
      } else {
        // 받침이 다음 글자의 첫소리로 옮겨 간다 (각+ㅓ → 가거, 갃+ㅓ → 각서)
        const jong = JONG[syl.jong];
        const parts = JONG_SPLIT[jong];
        const keep = parts ? parts[0] : "";
        const move = parts ? parts[1] : jong;
        if (CHO.includes(move)) {
          return head
            + fromSyllable({ ...syl, jong: JONG.indexOf(keep) })
            + fromSyllable({ cho: CHO.indexOf(move), jung: JUNG.indexOf(jamo), jong: 0 });
        }
      }
    }
    return text + jamo;
  }

  // 자음: 받침으로 붙일 수 있으면 붙인다
  if (syl) {
    if (syl.jong === 0) {
      const k = JONG.indexOf(jamo);
      if (k > 0) return head + fromSyllable({ ...syl, jong: k });
    } else {
      const pair = JONG_PAIR[JONG[syl.jong] + jamo];
      if (pair) return head + fromSyllable({ ...syl, jong: JONG.indexOf(pair) });
    }
  }
  return text + jamo;
}

/** 마지막 자모 하나를 지운다 (강 → 가 → ㄱ → 빈칸) */
export function eraseJamo(text: string): string {
  if (!text) return text;
  const head = text.slice(0, -1);
  const syl = toSyllable(text.slice(-1));
  if (!syl) return head;
  if (syl.jong) {
    const parts = JONG_SPLIT[JONG[syl.jong]];
    return head + fromSyllable({ ...syl, jong: parts ? JONG.indexOf(parts[0]) : 0 });
  }
  const parts = JUNG_SPLIT[JUNG[syl.jung]];
  if (parts) return head + fromSyllable({ ...syl, jung: JUNG.indexOf(parts[0]) });
  return head + CHO[syl.cho];
}

/** 겹자모까지 모두 풀어 쓴 자모 문자열 ("광" → "ㄱㅗㅏㅇ") */
function toJamo(s: string): string {
  let out = "";
  for (const ch of s) {
    const syl = toSyllable(ch);
    if (!syl) {
      out += JUNG_SPLIT[ch] ?? JONG_SPLIT[ch] ?? ch;
      continue;
    }
    const jung = JUNG[syl.jung];
    out += CHO[syl.cho] + (JUNG_SPLIT[jung] ?? jung);
    if (syl.jong) {
      const jong = JONG[syl.jong];
      out += JONG_SPLIT[jong] ?? jong;
    }
  }
  return out;
}

/** 이름의 초성만 ("동서울" → "ㄷㅅㅇ") */
function initialsOf(s: string): string {
  let out = "";
  for (const ch of s) {
    const syl = toSyllable(ch);
    if (syl) out += CHO[syl.cho];
  }
  return out;
}

/** 첫 글자의 초성 (된소리는 예사소리로: ㄲ→ㄱ) */
export function firstInitial(s: string): string {
  const syl = toSyllable(s.charAt(0));
  if (!syl) return "";
  const c = CHO[syl.cho];
  return ({ "ㄲ": "ㄱ", "ㄸ": "ㄷ", "ㅃ": "ㅂ", "ㅆ": "ㅅ", "ㅉ": "ㅈ" } as Record<string, string>)[c] ?? c;
}

/** 터미널 이름이 검색어와 맞는가. 빈칸·괄호·가운뎃점은 무시한다. */
export function matchesSearch(name: string, query: string): boolean {
  const clean = (s: string) => s.replace(/[\s()·ㆍ.]/g, "");
  const q = clean(query);
  if (!q) return true;
  const n = clean(name);
  // 자음만 입력했으면 이름 앞부분의 초성으로 찾는다 ("ㅂ" → 부산, "ㄷㅅ" → 동서울. '대전복합'의 '복'은 고르지 않는다)
  if ([...q].every(ch => CHO.includes(ch))) return initialsOf(n).startsWith(q);
  return toJamo(n).includes(toJamo(q));
}

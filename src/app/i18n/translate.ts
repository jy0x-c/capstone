import { DICTIONARIES, type MessageKey } from "./messages";
import { DEFAULT_LANG, type Lang, type MessageVars } from "./types";

function interpolate(text: string, vars?: MessageVars): string {
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (whole, name: string) => (name in vars ? String(vars[name]) : whole));
}

/** 키에 해당하는 문구가 그 언어에 있는지 (fallback 없이) */
export function hasMessage(lang: Lang, key: string): boolean {
  return DICTIONARIES[lang].has(key);
}

/**
 * 번역문 조회. 해당 언어에 없으면 한국어로, 한국어에도 없으면 키 자체를 돌려준다.
 * (타입으로 키 누락을 막고 있으므로 fallback은 안전장치일 뿐이다.)
 */
export function translate(lang: Lang, key: string, vars?: MessageVars): string {
  const text = DICTIONARIES[lang].get(key) ?? DICTIONARIES[DEFAULT_LANG].get(key);
  if (text === undefined) {
    if (import.meta.env?.DEV) console.warn(`[i18n] 번역 키 없음: ${key}`);
    return key;
  }
  return interpolate(text, vars);
}

/** 키 끝이 "_other"인 키에서 앞부분만 뽑아낸 타입 (복수형 키 묶음의 이름) */
export type PluralBase = MessageKey extends infer K ? (K extends `${infer B}_other` ? B : never) : never;

export interface Translator {
  /** 고정 키 번역. 예: t("common.cancel"), t("bus.seatsLeft", { count: 3 }) */
  (key: MessageKey, vars?: MessageVars): string;
}

export interface I18nApi {
  /** 현재 표시 언어 */
  lang: Lang;
  t: Translator;
  /**
   * 데이터 ID로 만든 동적 키 번역. 예: tx(`cafe.menu.${item.id}.name`)
   * 키가 타입으로 확인되지 않으므로 메뉴·역 이름 같은 데이터 표시 이름에만 쓴다.
   */
  tx: (key: string, vars?: MessageVars) => string;
  /**
   * 수량에 따라 문장이 달라지는 번역. "<base>_one"(영어 단수)과 "<base>_other" 키를 쓴다.
   * count는 {count} 변수로 자동 전달된다. 예: tn("cafe.itemCount", 2) → "2 items"
   */
  tn: (base: PluralBase, count: number, vars?: MessageVars) => string;
}

export function createI18n(lang: Lang): I18nApi {
  const tx = (key: string, vars?: MessageVars) => translate(lang, key, vars);
  return {
    lang,
    t: tx as Translator,
    tx,
    tn: (base, count, vars) => {
      const oneKey = `${base}_one`;
      const key = lang === "en" && count === 1 && hasMessage(lang, oneKey) ? oneKey : `${base}_other`;
      return translate(lang, key, { count, ...vars });
    },
  };
}

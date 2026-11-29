/*
 * 다국어 공통 타입.
 * - 지원 언어: 한국어(ko) · 영어(en) · 일본어(ja) · 중국어 간체(zh-CN)
 * - 번역 리소스는 한국어를 기준(원본)으로 삼고, 나머지 언어는 같은 키 구조를 갖도록 타입으로 강제한다.
 */

export const LANGS = ["ko", "en", "ja", "zh-CN"] as const;
export type Lang = (typeof LANGS)[number];

export const DEFAULT_LANG: Lang = "ko";

/** 언어 이름은 번역하지 않고 각 언어의 자국어 표기로 보여 준다. */
export const LANGUAGE_NAMES: Record<Lang, string> = {
  ko: "한국어",
  en: "English",
  ja: "日本語",
  "zh-CN": "简体中文",
};

/** Intl(날짜·숫자) 포맷에 쓰는 로케일 */
export const LOCALES: Record<Lang, string> = {
  ko: "ko-KR",
  en: "en-US",
  ja: "ja-JP",
  "zh-CN": "zh-CN",
};

/** 번역 리소스 트리: 잎은 문자열, 가지는 다시 트리 */
export type MessageTree = { readonly [key: string]: string | MessageTree };

/** 한국어 리터럴 타입을 string으로 넓혀 다른 언어가 같은 "모양"만 맞추면 되게 한다. */
export type Widen<T> = { [K in keyof T]: T[K] extends string ? string : Widen<T[K]> };

/** 트리의 모든 잎을 "a.b.c" 형태의 키로 펼친 유니온 */
export type LeafKeys<T, P extends string = ""> = {
  [K in keyof T & string]: T[K] extends string ? `${P}${K}` : LeafKeys<T[K], `${P}${K}.`>;
}[keyof T & string];

/**
 * 네 언어 번역을 한 번에 정의한다.
 * 한국어(ko)에 있는 키가 다른 언어에 없거나, 다른 언어에 남는 키가 있으면 타입 오류가 난다.
 */
export function defineMessages<const K extends MessageTree>(
  messages: { ko: K } & Record<Exclude<Lang, "ko">, Widen<K>>,
): Record<Lang, Widen<K>> {
  return messages as unknown as Record<Lang, Widen<K>>;
}

/** 번역문 안의 {name} 자리에 넣을 값 */
export type MessageVars = Record<string, string | number>;

import { LOCALES, type Lang } from "./types";

/*
 * 언어별 표기 도우미. 금액은 실제 원화 금액 그대로 두고 표기만 바꾼다(환율 변환 없음).
 * Intl은 브라우저/Electron에 내장된 로케일 데이터를 쓰므로 인터넷 없이 동작한다.
 */

/** 숫자에 언어별 자릿수 구분 기호 적용 */
export function formatNumber(n: number, lang: Lang): string {
  return n.toLocaleString(LOCALES[lang]);
}

/** 원화 금액. ko "5,500원" · en "₩5,500" · ja "5,500ウォン" · zh-CN "5,500韩元" */
export function formatWon(n: number, lang: Lang): string {
  const num = formatNumber(n, lang);
  switch (lang) {
    case "en": return `₩${num}`;
    case "ja": return `${num}ウォン`;
    case "zh-CN": return `${num}韩元`;
    default: return `${num}원`;
  }
}

/** 임의 옵션으로 날짜·시간을 언어에 맞게 표기 */
export function formatDateTime(date: Date, lang: Lang, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat(LOCALES[lang], options).format(date);
}

/** 날짜(요일 포함). ko "2026년 11월 29일 (일)" · en "Sun, Nov 29, 2026" · ja "2026年11月29日(日)" · zh-CN "2026年11月29日周日" */
export function formatDate(date: Date, lang: Lang, withWeekday = true): string {
  if (lang === "ko") {
    // 한국어는 요일을 괄호로 묶는 표기가 익숙하다 (Intl 기본값은 "… 29일 일")
    const ymd = formatDateTime(date, lang, { year: "numeric", month: "long", day: "numeric" });
    return withWeekday ? `${ymd} (${formatDateTime(date, lang, { weekday: "short" })})` : ymd;
  }
  return formatDateTime(date, lang, {
    year: "numeric",
    month: lang === "en" ? "short" : "long",
    day: "numeric",
    ...(withWeekday ? { weekday: "short" as const } : {}),
  });
}

/** 요일만. ko "일" · en "Sun" · ja "日" · zh-CN "周日" */
export function formatWeekday(date: Date, lang: Lang, style: "short" | "long" = "short"): string {
  return formatDateTime(date, lang, { weekday: style });
}

/** 24시간제 시:분 "09:05" (승차권·영수증처럼 자리가 고정된 곳에 사용) */
export function formatClock(date: Date): string {
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

/** 오전/오후가 붙는 시각. ko "오전 9:05" · en "9:05 AM" · ja "午前9:05" · zh-CN "上午9:05" */
export function formatTime12(date: Date, lang: Lang): string {
  return formatDateTime(date, lang, { hour: "numeric", minute: "2-digit", hour12: true });
}

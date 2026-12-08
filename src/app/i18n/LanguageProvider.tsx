import { createContext, useCallback, useContext, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { formatWon } from "./format";
import { createI18n, type I18nApi } from "./translate";
import { DEFAULT_LANG, type Lang } from "./types";

/*
 * 전역 언어 상태.
 * - App 최상위의 <LanguageProvider> 하나가 선택 언어를 들고 있어, 홈에서 고른 언어가 서비스 이동에도 유지된다.
 * - 저장소(localStorage 등)에는 남기지 않는다. 새로 실행하면 항상 한국어로 시작한다.
 * - 새 사용자를 위한 초기화(연습 종료, 미사용 자동 초기화)는 endSession()으로 한국어로 되돌린다.
 *   글자 크기처럼 함께 초기화할 다른 사용자 설정은 useOnEndSession()으로 같은 시점에 되돌린다.
 * - 브레인게임처럼 한국어로 고정할 구역은 <LanguageScope force="ko">로 감싼다. 선택 언어는 그대로 보존된다.
 */

interface LanguageState {
  /** 현재 화면에 표시되는 언어 (고정 구역 안에서는 고정된 언어) */
  lang: Lang;
  /** 사용자가 고른 언어 (고정 구역 안에서도 바뀌지 않는다) */
  selectedLang: Lang;
  /** 언어를 바꿀 수 없는 구역인지 (브레인게임) */
  locked: boolean;
  setLang: (lang: Lang) => void;
  /** 새 사용자를 위해 언어를 한국어로 되돌린다. */
  endSession: () => void;
  /** 화면 안에 직접 놓인 언어 선택기 개수 (공통 상단 바의 버튼과 중복되지 않게 하는 용도) */
  inlineSelectors: number;
  registerInlineSelector: () => () => void;
  setForcedLang: (lang: Lang | null) => void;
  /** 세션 종료 때 함께 실행할 초기화 함수를 등록한다. 해제 함수를 돌려준다. */
  subscribeEndSession: (fn: () => void) => () => void;
}

const LanguageContext = createContext<LanguageState | null>(null);

function useLanguageState(): LanguageState {
  const state = useContext(LanguageContext);
  if (!state) throw new Error("LanguageProvider 안에서만 사용할 수 있습니다.");
  return state;
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [selectedLang, setSelectedLang] = useState<Lang>(DEFAULT_LANG);
  const [forcedLang, setForcedLang] = useState<Lang | null>(null);
  const [inlineSelectors, setInlineSelectors] = useState(0);

  // 스크린리더·글꼴 선택(:lang)이 현재 표시 언어를 따르도록 <html lang>을 맞춘다.
  useLayoutEffect(() => {
    document.documentElement.lang = forcedLang ?? selectedLang;
  }, [forcedLang, selectedLang]);

  const endListeners = useRef(new Set<() => void>());
  const endSession = useCallback(() => {
    setSelectedLang(DEFAULT_LANG);
    endListeners.current.forEach((fn) => fn());
  }, []);
  const subscribeEndSession = useCallback((fn: () => void) => {
    endListeners.current.add(fn);
    return () => { endListeners.current.delete(fn); };
  }, []);
  const registerInlineSelector = useCallback(() => {
    setInlineSelectors((n) => n + 1);
    return () => setInlineSelectors((n) => n - 1);
  }, []);

  const value = useMemo<LanguageState>(() => ({
    lang: selectedLang,
    selectedLang,
    locked: false,
    setLang: setSelectedLang,
    endSession,
    inlineSelectors,
    registerInlineSelector,
    setForcedLang,
    subscribeEndSession,
  }), [selectedLang, endSession, inlineSelectors, registerInlineSelector, subscribeEndSession]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

/**
 * 특정 구역의 표시 언어를 고정한다. force가 null이면 아무것도 바꾸지 않는다.
 * 고정된 동안에도 사용자가 고른 언어는 보존되어, 구역을 벗어나면 다시 적용된다.
 */
export function LanguageScope({ force, children }: { force: Lang | null; children: ReactNode }) {
  const parent = useLanguageState();
  const { setForcedLang } = parent;

  useLayoutEffect(() => {
    if (!force) return;
    setForcedLang(force);
    return () => setForcedLang(null);
  }, [force, setForcedLang]);

  const value = useMemo<LanguageState>(
    () => (force ? { ...parent, lang: force, locked: true } : parent),
    [force, parent],
  );
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export interface UseI18n extends I18nApi {
  /** 원화 금액을 현재 언어 표기로. 예: won(5500) → "5,500원" / "₩5,500" */
  won: (amount: number) => string;
  setLang: (lang: Lang) => void;
  /** 새 사용자를 위한 초기화 시 호출: 언어(한국어)와 글자 크기(보통) 등 사용자 설정을 기본으로 되돌린다. */
  endSession: () => void;
  /** 언어를 바꿀 수 없는 구역인지 */
  locked: boolean;
}

/** 화면에서 쓰는 번역 hook. const { t, lang, won } = useI18n(); */
export function useI18n(): UseI18n {
  const { lang, setLang, endSession, locked } = useLanguageState();
  return useMemo(() => ({
    ...createI18n(lang),
    won: (amount: number) => formatWon(amount, lang),
    setLang,
    endSession,
    locked,
  }), [lang, setLang, endSession, locked]);
}

/** 현재 표시 언어만 필요할 때 */
export function useLang(): Lang {
  return useLanguageState().lang;
}

/** 화면 안에 직접 놓인 언어 선택기가 있음을 알린다 (공통 상단 바의 버튼을 숨기기 위함). */
export function useRegisterInlineLanguageSelector() {
  const { registerInlineSelector } = useLanguageState();
  useLayoutEffect(() => registerInlineSelector(), [registerInlineSelector]);
}

/** 공통 상단 바가 언어 버튼을 보여도 되는지 */
export function useFrameLanguageButtonVisible(): boolean {
  const { inlineSelectors, locked } = useLanguageState();
  return !locked && inlineSelectors === 0;
}

/**
 * 새 사용자를 위한 초기화(미사용 자동 초기화 등)가 일어났을 때 호출할 함수를 돌려준다.
 * 단순 단계 초기화(같은 사용자가 처음 단계로 돌아가는 것)에는 쓰지 않는다.
 */
export function useEndSession(): () => void {
  return useLanguageState().endSession;
}

/** 새 사용자 세션이 시작될 때(endSession) 함께 실행할 초기화를 등록한다. fn은 안정된 함수(useCallback 등)여야 한다. */
export function useOnEndSession(fn: () => void) {
  const { subscribeEndSession } = useLanguageState();
  useLayoutEffect(() => subscribeEndSession(fn), [subscribeEndSession, fn]);
}

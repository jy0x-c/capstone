import { createContext, useContext } from "react";
import { Globe } from "lucide-react";

/*
 * 키오스크 화면(카페·패스트푸드·식당 주문)의 한국어/영어 전환.
 * 언어 상태는 각 화면 컴포넌트가 직접 들고 있어서, 화면에 다시 들어오면 항상 한국어로 시작한다.
 * 화면 안의 하위 컴포넌트는 LangProvider로 받은 값을 useLang()으로 읽는다.
 */

export type Lang = "ko" | "en";

const LangContext = createContext<Lang>("ko");
export const LangProvider = LangContext.Provider;

export function useLang(): Lang {
  return useContext(LangContext);
}

/** 원화 금액 표시. 한국어 "5,500원", 영어 "₩5,500" */
export function formatWon(n: number, lang: Lang): string {
  return lang === "en" ? `₩${n.toLocaleString("en-US")}` : `${n.toLocaleString("ko-KR")}원`;
}

// 버튼 글자는 언어와 관계없이 각 언어의 이름으로 보여 준다 (그 언어 사용자가 바로 찾을 수 있게)
const CHOICES: { value: Lang; label: string }[] = [
  { value: "ko", label: "한국어" },
  { value: "en", label: "English" },
];

interface LanguageToggleProps {
  lang: Lang;
  onChange: (lang: Lang) => void;
  /** 선택된 버튼 바탕색 (화면별 강조색) */
  accent?: string;
  /** 선택된 버튼 글자색 */
  accentInk?: string;
}

/** 첫 화면에 두는 [🌐 한국어 | English] 선택 버튼 */
export default function LanguageToggle({ lang, onChange, accent = "#111111", accentInk = "#ffffff" }: LanguageToggleProps) {
  return (
    <div
      role="group"
      aria-label="언어 선택 / Language"
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        padding: 6,
        background: "#ffffff",
        border: "3px solid #2b2f33",
        borderRadius: 999,
        boxShadow: "0 2px 6px rgba(0,0,0,0.08)",
      }}
    >
      <span aria-hidden="true" style={{ display: "flex", alignItems: "center", padding: "0 10px 0 14px", color: "#2b2f33" }}>
        <Globe size={36} strokeWidth={2.25} />
      </span>
      {CHOICES.map((c) => {
        const on = c.value === lang;
        return (
          <button
            key={c.value}
            type="button"
            lang={c.value}
            aria-pressed={on}
            onClick={() => onChange(c.value)}
            style={{
              minWidth: 150,
              minHeight: 68,
              padding: "0 30px",
              border: "none",
              borderRadius: 999,
              background: on ? accent : "transparent",
              color: on ? accentInk : "#2b2f33",
              fontSize: 30,
              fontWeight: on ? 800 : 700,
              fontFamily: "inherit",
              cursor: "pointer",
              whiteSpace: "nowrap",
            }}
          >
            {c.label}
          </button>
        );
      })}
    </div>
  );
}

import type { LucideIcon } from "lucide-react";
import { Coffee, CupSoda } from "lucide-react";
import LanguageToggle, { type Lang } from "./LanguageToggle";
import "./CafeStartScreen.css";

/** 카페 이용 방식 (먹고가기 / 포장하기). 가격·메뉴 설정에는 영향을 주지 않는다. */
export type OrderType = "dine-in" | "takeout";

export const ORDER_TYPES: { type: OrderType; label: Record<Lang, string>; sub: Record<Lang, string>; icon: LucideIcon }[] = [
  { type: "dine-in", label: { ko: "먹고가기", en: "Eat Here" }, sub: { ko: "매장에서 드세요", en: "Enjoy in the store" }, icon: Coffee },
  { type: "takeout", label: { ko: "포장하기", en: "Take Out" }, sub: { ko: "가지고 가세요", en: "Take it to go" }, icon: CupSoda },
];

export function getOrderType(type: OrderType) {
  return ORDER_TYPES.find((o) => o.type === type) ?? ORDER_TYPES[0];
}

// 첨부 포스터를 비율 그대로 1200×1389로 줄여 로컬에 저장한 파일
const POSTER_SRC = "/images/cafe/cafe-start-poster.png";

const TEXT = {
  ko: {
    posterAlt: "겨울 음료 포스터: 시나몬 애플티, 토피넛 라떼, 쇼콜라 핫초코",
    question: "어디에서 드시겠어요?",
  },
  en: {
    posterAlt: "Winter drinks poster: Cinnamon Apple Tea, Toffee Nut Latte, Chocolat Hot Chocolate",
    question: "Where would you like to enjoy your order?",
  },
};

/**
 * 카페 첫 화면 (기준 해상도 1080×1920, 공통 상단 바 아래 1820px 영역).
 * 맨 위에서 한국어/영어를 고르고, 음료 포스터 아래에서 먹고가기·포장하기 중 하나를 고르면 메뉴 화면으로 넘어간다.
 */
export default function CafeStartScreen({ onSelect, lang, onLangChange }: {
  onSelect: (type: OrderType) => void;
  lang: Lang;
  onLangChange: (lang: Lang) => void;
}) {
  const t = TEXT[lang];
  return (
    <div className="cafe-start" lang={lang}>
      <div className="cafe-start-header">
        <LanguageToggle lang={lang} onChange={onLangChange} accent="#FFB800" accentInk="#111111" />
      </div>

      <div className="cafe-start-poster">
        <img
          src={POSTER_SRC}
          width={1200}
          height={1389}
          alt={t.posterAlt}
        />
      </div>

      <div className="cafe-start-choice">
        <p className="cafe-start-question" id="cafe-start-question">{t.question}</p>
        <div className="cafe-start-buttons" role="group" aria-labelledby="cafe-start-question">
          {ORDER_TYPES.map((o) => {
            const Icon = o.icon;
            return (
              <button
                key={o.type}
                type="button"
                className={`cafe-start-btn cafe-start-btn--${o.type}`}
                onClick={() => onSelect(o.type)}
              >
                <span className="cafe-start-btn-icon" aria-hidden="true">
                  <Icon size={60} strokeWidth={2.25} />
                </span>
                <span className="cafe-start-btn-text">
                  <span className="cafe-start-btn-label">{o.label[lang]}</span>
                  <span className="cafe-start-btn-sub">{o.sub[lang]}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

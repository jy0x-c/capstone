import type { LucideIcon } from "lucide-react";
import { Coffee, CupSoda } from "lucide-react";
import { LanguageToggle, useI18n } from "../i18n";
import "./CafeStartScreen.css";

/** 카페 이용 방식 (먹고가기 / 포장하기). 가격·메뉴 설정에는 영향을 주지 않는다. */
export type OrderType = "dine-in" | "takeout";

// 표시 이름은 번역 리소스(cafe.start.orderTypes.<type>.label / .sub)에서 가져온다
export const ORDER_TYPES: { type: OrderType; icon: LucideIcon }[] = [
  { type: "dine-in", icon: Coffee },
  { type: "takeout", icon: CupSoda },
];

export function getOrderType(type: OrderType) {
  return ORDER_TYPES.find((o) => o.type === type) ?? ORDER_TYPES[0];
}

// 첨부 포스터를 비율 그대로 1200×1389로 줄여 로컬에 저장한 파일
const POSTER_SRC = "/images/cafe/cafe-start-poster.png";

/**
 * 카페 첫 화면 (기준 해상도 1080×1920, 공통 상단 바 아래 1820px 영역).
 * 맨 위에서 언어를 고르고, 음료 포스터 아래에서 먹고가기·포장하기 중 하나를 고르면 메뉴 화면으로 넘어간다.
 */
export default function CafeStartScreen({ onSelect }: {
  onSelect: (type: OrderType) => void;
}) {
  const { t, tx, lang } = useI18n();
  return (
    <div className="cafe-start" lang={lang}>
      <div className="cafe-start-header">
        <LanguageToggle accent="#FFB800" accentInk="#111111" />
      </div>

      <div className="cafe-start-poster">
        <img
          src={POSTER_SRC}
          width={1200}
          height={1389}
          alt={t("cafe.start.posterAlt")}
        />
      </div>

      <div className="cafe-start-choice">
        <p className="cafe-start-question" id="cafe-start-question">{t("cafe.start.question")}</p>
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
                  <span className="cafe-start-btn-label">{tx(`cafe.start.orderTypes.${o.type}.label`)}</span>
                  <span className="cafe-start-btn-sub">{tx(`cafe.start.orderTypes.${o.type}.sub`)}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

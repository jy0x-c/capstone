import type { ReactNode } from "react";
import { useI18n } from "../i18n";
import "./CafeOptions.css";

/*
 * 카페 옵션 화면(음료를 누른 뒤 나오는 화면)의 그림과 선택 카드.
 * 모든 그림은 같은 120×120 좌표, 같은 검은 테두리 굵기, 카페 화면의 노란색을 쓴다.
 * 기본 컵 하나를 바탕으로 "무엇이 더해지는지"만 바뀌게 그려서 차이를 한눈에 알 수 있게 했다.
 */

const INK = "#111111";
const YELLOW = "#FFB800";
const WHITE = "#FFFFFF";
const HOT_RED = "#D2361F";
const ICE_BLUE = "#1F6FC0";
const STROKE = 5;

function IconSvg({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 120 120"
      width="100%"
      height="100%"
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke={INK}
      strokeWidth={STROKE}
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      {children}
    </svg>
  );
}

const pt = (n: number) => Math.round(n * 10) / 10;
const poly = (pts: Array<[number, number]>) =>
  "M" + pts.map(([x, y]) => `${pt(x)} ${pt(y)}`).join(" L") + " Z";

/**
 * 테이크아웃 컵. cx = 가운데 x, bottom = 컵 바닥 y, s = 크기 배율(1이 기본 사이즈).
 * inside는 컵 몸통 안(펄 등), aboveLid는 뚜껑 위로 나오는 것(빨대 등)을 그릴 때 쓴다.
 */
function Cup({
  cx = 60,
  bottom = 106,
  s = 1,
  lid = true,
  inside,
  behindLid,
}: {
  cx?: number;
  bottom?: number;
  s?: number;
  lid?: boolean;
  inside?: ReactNode;
  behindLid?: ReactNode;
}) {
  const bodyTop = bottom - 59 * s;
  const topHalf = 23 * s;
  const bottomHalf = 17 * s;
  const halfAt = (y: number) => bottomHalf + ((topHalf - bottomHalf) * (bottom - y)) / (bottom - bodyTop);
  const sleeveTop = bottom - 44 * s;
  const sleeveBottom = bottom - 22 * s;
  const body = poly([
    [cx - topHalf, bodyTop],
    [cx + topHalf, bodyTop],
    [cx + bottomHalf, bottom],
    [cx - bottomHalf, bottom],
  ]);
  const sleeve = poly([
    [cx - halfAt(sleeveTop), sleeveTop],
    [cx + halfAt(sleeveTop), sleeveTop],
    [cx + halfAt(sleeveBottom), sleeveBottom],
    [cx - halfAt(sleeveBottom), sleeveBottom],
  ]);
  return (
    <g>
      {behindLid}
      <path d={body} fill={WHITE} />
      <path d={sleeve} fill={YELLOW} />
      {inside}
      {lid && (
        <>
          <rect x={pt(cx - 20 * s)} y={pt(bottom - 76 * s)} width={pt(40 * s)} height={pt(9 * s)} rx={3} fill={WHITE} />
          <rect x={pt(cx - 27 * s)} y={pt(bottom - 68 * s)} width={pt(54 * s)} height={pt(10 * s)} rx={4} fill={WHITE} />
        </>
      )}
    </g>
  );
}

/** 컵 오른쪽 위에 붙는 동그란 표시. 무엇이 더해지는지를 보여 준다. */
function Badge({ children }: { children: ReactNode }) {
  return (
    <g>
      <circle cx={88} cy={38} r={27} fill={INK} stroke={WHITE} strokeWidth={5} />
      {children}
    </g>
  );
}

export function TempIcon({ temp }: { temp: "HOT" | "ICE" }) {
  if (temp === "HOT") {
    return (
      <IconSvg>
        {[40, 56, 72].map((x) => (
          <path
            key={x}
            d={`M${x} 46 C ${x - 7} 38, ${x + 7} 32, ${x} 24 C ${x - 5} 18, ${x + 3} 14, ${x} 9`}
            stroke={HOT_RED}
            strokeWidth={6}
          />
        ))}
        <path d="M90 62 C 108 62, 108 92, 90 92" strokeWidth={7} />
        <rect x={24} y={52} width={66} height={50} rx={9} fill={WHITE} />
        <rect x={24} y={66} width={66} height={16} fill={YELLOW} />
        <rect x={14} y={102} width={86} height={9} rx={4.5} fill={WHITE} />
      </IconSvg>
    );
  }
  return (
    <IconSvg>
      <path d="M71 62 L88 8" strokeWidth={13} />
      <path d="M71 62 L88 8" stroke={YELLOW} strokeWidth={6} />
      <path d="M28 34 L92 34 L83 110 L37 110 Z" fill="#E8F4FF" />
      <g stroke={ICE_BLUE} strokeWidth={4.5} fill="#BFE1FF">
        <rect x={39} y={46} width={24} height={24} rx={4} transform="rotate(-12 51 58)" />
        <rect x={58} y={60} width={22} height={22} rx={4} transform="rotate(10 69 71)" />
        <rect x={43} y={80} width={23} height={23} rx={4} transform="rotate(-6 54.5 91.5)" />
      </g>
    </IconSvg>
  );
}

export function SizeIcon({ size }: { size: "regular" | "large" }) {
  return (
    <IconSvg>
      {size === "large" ? <Cup s={1.3} bottom={110} /> : <Cup s={1} bottom={110} />}
    </IconSvg>
  );
}

/** 샷: 컵 하나에 +1, +2 표시. 기본은 표시 없는 컵. */
export function ShotIcon({ shots }: { shots: 0 | 1 | 2 }) {
  if (shots === 0) {
    return (
      <IconSvg>
        <Cup />
      </IconSvg>
    );
  }
  return (
    <IconSvg>
      <Cup cx={46} />
      <Badge>
        <text
          x={88}
          y={39}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={30}
          fontWeight={900}
          fill={YELLOW}
          stroke="none"
          fontFamily="Arial, 'Malgun Gothic', sans-serif"
        >
          +{shots}
        </text>
      </Badge>
    </IconSvg>
  );
}

export function SweetIcon({ kind }: { kind: null | "condensedMilk" | "stevia" }) {
  if (kind === null) {
    return (
      <IconSvg>
        <Cup />
      </IconSvg>
    );
  }
  return (
    <IconSvg>
      <Cup cx={46} />
      <Badge>
        {kind === "condensedMilk" ? (
          // 연유 한 방울
          <path
            d="M88 19 C 88 19, 101 34, 101 43 A 13 13 0 0 1 75 43 C 75 34, 88 19, 88 19 Z"
            fill="#FFE7A0"
            stroke={WHITE}
            strokeWidth={3}
          />
        ) : (
          // 스테비아 잎
          <g stroke={WHITE} strokeWidth={3}>
            <path d="M73 53 C 73 33, 86 24, 103 23 C 103 41, 93 53, 73 53 Z" fill="#45B055" />
            <path d="M76 50 L 96 30" />
          </g>
        )}
      </Badge>
    </IconSvg>
  );
}

export function ToppingIcon({ kind }: { kind: null | "whip" | "pearl" }) {
  if (kind === "whip") {
    return (
      <IconSvg>
        <Cup lid={false} bottom={110} />
        <path
          d="M33 53 C 26 43, 34 33, 44 36 C 43 24, 56 16, 63 25 C 70 15, 87 22, 80 36 C 90 34, 95 46, 87 53 Z"
          fill="#FFFDF4"
        />
        <path d="M47 44 C 55 39, 66 39, 74 45" strokeWidth={3.5} />
      </IconSvg>
    );
  }
  if (kind === "pearl") {
    return (
      <IconSvg>
        <Cup
          behindLid={<rect x={63} y={6} width={11} height={36} rx={3} fill={YELLOW} />}
          inside={
            <g fill={INK} stroke="none">
              {[
                [50, 97],
                [60, 98],
                [70, 97],
                [55, 89],
                [66, 89],
              ].map(([x, y]) => (
                <circle key={`${x}-${y}`} cx={x} cy={y} r={5.5} />
              ))}
            </g>
          }
        />
      </IconSvg>
    );
  }
  return (
    <IconSvg>
      <Cup />
    </IconSvg>
  );
}

function CheckMark() {
  return (
    <svg viewBox="0 0 24 24" width={30} height={30} aria-hidden="true" focusable="false">
      <path d="M5 12.5 L10 17.5 L19 7" fill="none" stroke={YELLOW} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export interface OptionCardChoice<V> {
  value: V;
  label: string;
  price: number;
  icon: ReactNode;
  disabled?: boolean;
  /** HOT/ICE 글자색 */
  tone?: "hot" | "ice";
}

/**
 * 옵션 한 묶음(제목 + 카드들). 카드는 실제 라디오 버튼이라
 * 화살표·스페이스 키로 고를 수 있고, disabled 카드는 마우스·키보드 모두 선택되지 않는다.
 */
export function OptionGroup<V extends string | number | null>({
  name,
  title,
  choices,
  selected,
  onSelect,
  showPrice = true,
  headExtra,
  note,
}: {
  name: string;
  title: string;
  choices: OptionCardChoice<V>[];
  selected: V;
  onSelect: (value: V) => void;
  showPrice?: boolean;
  headExtra?: ReactNode;
  note?: { id: string; text: string };
}) {
  const titleId = `${name}-title`;
  const { t, won } = useI18n();
  return (
    <section className="cafe-opt-group">
      <div className="cafe-opt-head">
        <h3 className="cafe-opt-title" id={titleId}>{title}</h3>
        {headExtra}
        {note && <p className="cafe-opt-note" id={note.id}>{note.text}</p>}
      </div>
      <div className="cafe-opt-row">
        <div className="cafe-opt-badge" aria-hidden="true">{t("cafe.options.badge")}</div>
        <div className="cafe-opt-grid" role="radiogroup" aria-labelledby={titleId} aria-describedby={note?.id}>
          {choices.map((c) => {
            const checked = c.value === selected;
            return (
              <label key={String(c.value)} className="cafe-opt">
                <input
                  type="radio"
                  className="cafe-opt-input"
                  name={name}
                  value={String(c.value)}
                  checked={checked}
                  disabled={c.disabled}
                  onChange={() => {
                    if (!c.disabled) onSelect(c.value);
                  }}
                />
                <span className="cafe-opt-card">
                  <span className="cafe-opt-check" aria-hidden="true"><CheckMark /></span>
                  <span className="cafe-opt-icon" aria-hidden="true">{c.icon}</span>
                  <span className={`cafe-opt-name${c.tone ? ` cafe-opt-name--${c.tone}` : ""}`}>{c.label}</span>
                  {showPrice && (
                    <span className={`cafe-opt-price${c.price === 0 ? " cafe-opt-price--free" : ""}`}>
                      {t("cafe.options.extraPrice", { price: won(c.price) })}
                    </span>
                  )}
                  {c.disabled && <span className="cafe-opt-blocked">{t("cafe.options.unavailable")}</span>}
                </span>
              </label>
            );
          })}
        </div>
      </div>
    </section>
  );
}

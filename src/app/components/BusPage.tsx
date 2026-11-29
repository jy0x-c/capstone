import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { MouseEvent as ReactMouseEvent, ReactNode, RefObject } from "react";
import { useNavigate } from "react-router";
import {
  ArrowDown, ArrowLeft, ArrowRight, Ban, Banknote, CalendarDays, Check, ChevronLeft, ChevronRight, ChevronsLeft,
  ChevronsRight, CircleCheckBig, CreditCard, Delete, House, Keyboard, LayoutGrid, LoaderCircle, MapPin,
  RotateCcw, Search, Ticket, X,
} from "lucide-react";
import BusDialog from "./BusDialog";
import {
  BUS_COMPANY_ID, DEPARTURE_ID, DESTINATIONS, INITIALS, LATIN_INITIALS, MAX_DAYS_AHEAD, MAX_SEATS,
  PASSENGER_TYPES, REGIONS, SEAT_LAYOUTS, TIME_BANDS, TRIPS_PER_PAGE,
  addDays, buildTrips, formatClock, hourOf, isPastCutoff, parseISO, toLocalISO,
} from "./busData";
import type { Destination, PassengerType, Region, Trip } from "./busData";
import { eraseJamo, matchesSearch, typeJamo } from "./busHangul";
import { formatDateTime, formatWeekday, matchesAnyName, translate, useI18n } from "../i18n";
import type { Lang, Translator } from "../i18n";
import "./BusPage.css";

// 전주 고속버스터미널 승차권 구매 연습.
// 터미널 안내판 「키오스크 발권 순서」 승차권 구매 1~9번 화면(전주 발권기 사진)의 배치·버튼 이름·누르는 순서를 따른다.
//   1 첫 화면 → 2 출발일·도착지 → 3 도착지 목록 → 4 출발시간 → 5~7 좌석·승객 구분·선택완료 → 8 결제 → 9 발권
//   → (교육용 추가) 승차권 받기 → 연습 완료
// 사진만으로 알 수 없는 동작은 같은 계열 체험 사이트(광주 유·스퀘어)에서 확인한 대로 맞췄다:
//   도착지를 누르면 바로 출발시간 화면 · 좌석 팝업은 어른/어린이/초등/취소 · 결제취소는 첫 화면으로.
// 실제 예매·결제·카드 투입·출력은 하지 않고 화면 안에서만 흉내 낸다. 개인정보나 카드 정보는 받지 않는다.

// ═══════════════════════════════════════════════════
// TYPES · CONSTANTS
// ═══════════════════════════════════════════════════
type Screen = "home" | "date" | "dest" | "trips" | "seats" | "pay" | "issue" | "done";
type DialogKind = "restart" | "limit" | "closed" | "cancelPay" | null;

interface SelectedSeat { num: number; type: PassengerType; }

/** 승객 구분 팝업을 띄울 좌석 위치 (버스 화면 기준 좌표, 축소 전 px) */
interface SeatAnchor {
  num: number;
  top: number;
  bottom: number;
  left: number;
  limitTop: number;
  limitBottom: number;
}

/** '카드 넣기'를 누른 뒤 발권 화면으로 넘어가기까지 */
const PAY_MS = 2200;
/** 승차권 한 장이 나오는 시간 */
const ISSUE_STEP_MS = 1000;
/** 화면·팝업이 바뀐 직후 이 시간 안의 누름은 무시한다(두 번 누름이 다음 화면 버튼을 누르지 않게) */
const TAP_GUARD_MS = 350;
const CLOCK_MS = 10000;

/** 도착지 검색 화면 자판 (두벌식 배열에서 터미널 이름에 쓰는 자모) */
const KEY_ROWS = [
  ["ㅂ", "ㅈ", "ㄷ", "ㄱ", "ㅅ", "ㅛ", "ㅕ", "ㅑ", "ㅐ", "ㅔ"],
  ["ㅁ", "ㄴ", "ㅇ", "ㄹ", "ㅎ", "ㅗ", "ㅓ", "ㅏ", "ㅣ"],
  ["ㅋ", "ㅌ", "ㅊ", "ㅍ", "ㅠ", "ㅜ", "ㅡ"],
];
/** 한국어가 아닌 화면의 자판: 같은 줄 수·칸 수(10·9·7)의 영문 배열. 로마자로 터미널 이름을 찾는다. */
const LATIN_KEY_ROWS = [
  ["Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P"],
  ["A", "S", "D", "F", "G", "H", "J", "K", "L"],
  ["Z", "X", "C", "V", "B", "N", "M"],
];

const HANGUL_RE = /\p{Script=Hangul}/u;
const LATIN_RE = /[A-Za-z]/;

// ═══════════════════════════════════════════════════
// 언어별 표기 도우미
// ═══════════════════════════════════════════════════
/** 번역문 안의 "\n"은 줄바꿈으로, <b>…</b>는 강조로 그린다. */
function rich(text: string): ReactNode {
  return text.split(/(<b>.*?<\/b>|\n)/).map((part, i) => {
    if (part === "\n") return <br key={i} />;
    if (part.startsWith("<b>")) return <strong key={i}>{part.slice(3, -4)}</strong>;
    return part;
  });
}

/** "2026-11-05 (목)" · "2026-11-05 (Thu)" — 발권기 화면과 같은 꼴 */
function kioskDate(iso: string, lang: Lang): string {
  return translate(lang, "bus.date.kiosk", { date: iso, weekday: formatWeekday(parseISO(iso), lang) });
}

/** 평균 소요시간(분)을 "1시간 30분" · "1 hr 30 min" 꼴로 */
function durationText(minutes: number, t: Translator): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return t("bus.duration.m", { m });
  return m === 0 ? t("bus.duration.h", { h }) : t("bus.duration.hm", { h, m });
}

/**
 * 도착지가 검색어와 맞는가.
 * - 한국어 화면: 기존 초성·자모 검색 그대로.
 * - 그 밖의 언어: 그 언어의 표시 이름·영어 이름·로마자 별칭 부분 일치.
 *   한국어로 입력해 둔 검색어가 남아 있으면(언어를 바꾼 경우) 한글 검색으로도 찾아 결과를 유지한다.
 */
function matchesDest(d: Destination, query: string, lang: Lang): boolean {
  if (lang === "ko") return matchesSearch(d.name, query);
  if (matchesAnyName(query, [
    translate(lang, `bus.terminal.${d.id}`), translate("en", `bus.terminal.${d.id}`), ...d.romanized,
  ])) return true;
  return HANGUL_RE.test(query) && matchesSearch(d.name, query);
}

// ═══════════════════════════════════════════════════
// SMALL PARTS
// ═══════════════════════════════════════════════════
/** 발권기 위쪽 남색 안내 줄. 지금 할 일을 가장 큰 글씨로 보여 준다. */
function TitleBar({ titleRef, children, sub }: {
  titleRef: RefObject<HTMLHeadingElement | null>; children: ReactNode; sub?: ReactNode;
}) {
  return (
    <header className="bus-titlebar">
      <h1 ref={titleRef} tabIndex={-1} className="bus-title">{children}</h1>
      {sub && <p className="bus-title-sub">{sub}</p>}
    </header>
  );
}

type ChairState = "free" | "taken" | "chosen";

/**
 * 위에서 내려다본 버스 의자: 양쪽 팔걸이 · 등받이 · 앞쪽 방석.
 * 좌석도와 범례에 같은 그림을 쓴다. 판매된 좌석은 큰 ✕를 겹친다.
 */
function Chair({ state, width = 88, height = 100 }: { state: ChairState; width?: number; height?: number }) {
  return (
    <svg className={`bus-chair is-${state}`} viewBox="0 0 88 100" width={width} height={height}
      aria-hidden="true" focusable="false">
      <rect x="3" y="24" width="17" height="58" rx="8.5" />
      <rect x="68" y="24" width="17" height="58" rx="8.5" />
      <rect x="13" y="3" width="62" height="74" rx="17" />
      <path d="M12 76 Q44 62 76 76 V83 Q76 97 62 97 H26 Q12 97 12 83 Z" />
      <rect x="28" y="79" width="32" height="11" rx="5.5" />
      {state === "taken" && <path className="bus-chair-x" d="M10 8 L78 92 M78 8 L10 92" />}
    </svg>
  );
}

/** 발권기 아래쪽 남색 버튼 줄 */
function BottomBar({ children }: { children: ReactNode }) {
  return <div className="bus-bottombar">{children}</div>;
}

/** 발권기 왼쪽 아래 집 모양 버튼. 발권 첫 화면으로 간다. */
function HomeKey({ onClick }: { onClick: () => void }) {
  const { t } = useI18n();
  return (
    <button type="button" className="bus-key bus-key--home" onClick={onClick}>
      <House size={44} strokeWidth={2.5} aria-hidden="true" />
      <span>{t("bus.nav.home")}</span>
    </button>
  );
}

function PrevKey({ onClick }: { onClick: () => void }) {
  const { t } = useI18n();
  return (
    <button type="button" className="bus-key bus-key--prev" onClick={onClick}>{t("bus.nav.prev")}</button>
  );
}

/** 출발일과 이전날·다음날 (출발일 화면·출발시간 화면 공용) */
function DateRow({ date, today, maxDate, onChange, onOpenCalendar, compact }: {
  date: string;
  today: string;
  maxDate: string;
  onChange: (next: string) => void;
  onOpenCalendar: () => void;
  compact?: boolean;
}) {
  const { t, lang } = useI18n();
  const dateText = kioskDate(date, lang);
  return (
    <div className={compact ? "bus-date-row is-compact" : "bus-date-row"}>
      <button type="button" className="bus-day-btn" onClick={() => onChange(addDays(date, -1))} disabled={date <= today}>
        <ChevronLeft size={36} strokeWidth={3} aria-hidden="true" />
        {t("bus.date.prevDay")}
      </button>
      <button type="button" className="bus-date-value" onClick={onOpenCalendar}
        aria-haspopup="dialog" aria-label={t("bus.date.pickAria", { date: dateText })}>
        <CalendarDays size={compact ? 36 : 42} strokeWidth={2.5} aria-hidden="true" />
        <span className="bus-sr-only">{t("bus.date.srPrefix")}</span>
        {dateText}
      </button>
      <button type="button" className="bus-day-btn" onClick={() => onChange(addDays(date, 1))} disabled={date >= maxDate}>
        {t("bus.date.nextDay")}
        <ChevronRight size={36} strokeWidth={3} aria-hidden="true" />
      </button>
    </div>
  );
}

/** 달력 요일 머리글(일요일부터). 2023-01-01이 일요일이다. 중국어는 달력에서 흔히 쓰는 한 글자 표기. */
function calendarWeekdays(lang: Lang): string[] {
  return Array.from({ length: 7 }, (_, i) =>
    formatDateTime(new Date(2023, 0, 1 + i), lang, { weekday: lang === "zh-CN" ? "narrow" : "short" }));
}

function shiftMonth(monthStart: string, amount: number): string {
  const [year, month] = monthStart.split("-").map(Number);
  return toLocalISO(new Date(year, month - 1 + amount, 1));
}

/** 기기마다 모양이 다른 기본 날짜 입력 대신 키오스크 안에서 항상 같은 큰 월간 달력을 보여 준다. */
function CalendarDialog({ date, today, maxDate, monthStart, onMonthChange, onPick, onClose }: {
  date: string;
  today: string;
  maxDate: string;
  monthStart: string;
  onMonthChange: (next: string) => void;
  onPick: (next: string) => void;
  onClose: () => void;
}) {
  const { t, lang } = useI18n();
  const [year, month] = monthStart.split("-").map(Number);
  const monthTitle = formatDateTime(new Date(year, month - 1, 1), lang, { year: "numeric", month: "long" });
  const firstWeekday = new Date(year, month - 1, 1).getDay();
  const daysInMonth = new Date(year, month, 0).getDate();
  const monthKey = monthStart.slice(0, 7);
  const firstMonth = today.slice(0, 7);
  const lastMonth = maxDate.slice(0, 7);
  const cells: Array<string | null> = [
    ...Array.from<null>({ length: firstWeekday }).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => `${monthKey}-${String(i + 1).padStart(2, "0")}`),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  return (
    <BusDialog labelledBy="bus-calendar-title" describedBy="bus-calendar-help"
      onCancel={onClose} className="bus-calendar">
      <div className="bus-calendar-head">
        <button type="button" className="bus-calendar-nav" aria-label={t("bus.calendar.prevMonth")}
          onClick={() => onMonthChange(shiftMonth(monthStart, -1))} disabled={monthKey <= firstMonth}>
          <ChevronLeft size={48} strokeWidth={3} aria-hidden="true" />
        </button>
        <h2 id="bus-calendar-title" className="bus-calendar-title">{monthTitle}</h2>
        <button type="button" className="bus-calendar-nav" aria-label={t("bus.calendar.nextMonth")}
          onClick={() => onMonthChange(shiftMonth(monthStart, 1))} disabled={monthKey >= lastMonth}>
          <ChevronRight size={48} strokeWidth={3} aria-hidden="true" />
        </button>
      </div>
      <p id="bus-calendar-help" className="bus-calendar-help">{t("bus.calendar.help")}</p>
      <div className="bus-calendar-week" aria-hidden="true">
        {calendarWeekdays(lang).map((day, i) => <span key={i}>{day}</span>)}
      </div>
      <div className="bus-calendar-grid" role="grid" aria-label={t("bus.calendar.gridLabel", { month: monthTitle })}>
        {cells.map((iso, i) => iso ? (
          <button key={iso} type="button" className="bus-calendar-day"
            onClick={() => onPick(iso)} disabled={iso < today || iso > maxDate}
            aria-label={kioskDate(iso, lang)} aria-pressed={iso === date}
            aria-current={iso === today ? "date" : undefined}
            data-autofocus={iso === date ? "" : undefined}>
            <span>{Number(iso.slice(-2))}</span>
            {iso === today && <small>{t("bus.calendar.today")}</small>}
          </button>
        ) : <span key={`empty-${i}`} className="bus-calendar-empty" aria-hidden="true" />)}
      </div>
      <div className="bus-calendar-foot">
        <p>{t("bus.calendar.range", { days: MAX_DAYS_AHEAD })}</p>
        <button type="button" className="bus-calendar-close" onClick={onClose}>{t("common.close")}</button>
      </div>
    </BusDialog>
  );
}

/** 사진 4의 « ‹ 1 2 › » 쪽 넘기기 */
function Pager({ page, count, onChange }: { page: number; count: number; onChange: (p: number) => void }) {
  const { t } = useI18n();
  const last = count - 1;
  return (
    <nav className="bus-pager" aria-label={t("bus.pager.label")}>
      <button type="button" className="bus-pager-btn" aria-label={t("bus.pager.first")} onClick={() => onChange(0)} disabled={page === 0}>
        <ChevronsLeft size={40} strokeWidth={3} aria-hidden="true" />
      </button>
      <button type="button" className="bus-pager-btn" aria-label={t("bus.pager.prev")} onClick={() => onChange(page - 1)} disabled={page === 0}>
        <ChevronLeft size={40} strokeWidth={3} aria-hidden="true" />
      </button>
      <span className="bus-pager-nums">
        {Array.from({ length: count }, (_, i) => (
          <button key={i} type="button" className="bus-pager-num" aria-label={t("bus.pager.page", { page: i + 1 })}
            aria-current={i === page ? "page" : undefined} onClick={() => onChange(i)}>
            {i + 1}
          </button>
        ))}
      </span>
      <button type="button" className="bus-pager-btn" aria-label={t("bus.pager.next")} onClick={() => onChange(page + 1)} disabled={page >= last}>
        <ChevronRight size={40} strokeWidth={3} aria-hidden="true" />
      </button>
      <button type="button" className="bus-pager-btn" aria-label={t("bus.pager.last")} onClick={() => onChange(last)} disabled={page >= last}>
        <ChevronsRight size={40} strokeWidth={3} aria-hidden="true" />
      </button>
    </nav>
  );
}

/**
 * 도착지 검색 화면 자판. 실제 키보드로 입력해도 같은 검색창에 들어간다.
 * 한국어 화면은 한글 자판, 그 밖의 언어는 같은 배치의 영문 자판을 보여 준다.
 */
function SearchKeyboard({ onKey, onErase, onClear, onClose }: {
  onKey: (k: string) => void; onErase: () => void; onClear: () => void; onClose: () => void;
}) {
  const { t, lang } = useI18n();
  const rows = lang === "ko" ? KEY_ROWS : LATIN_KEY_ROWS;
  return (
    <div className="bus-kb" role="group" aria-label={t("bus.keyboard.label")}>
      {rows.map((row, i) => (
        <div key={i} className="bus-kb-row">
          {row.map(k => (
            <button key={k} type="button" className="bus-kb-key" onClick={() => onKey(k)}>{k}</button>
          ))}
          {i === 2 && (
            <button type="button" className="bus-kb-key bus-kb-key--wide" onClick={onErase} aria-label={t("bus.keyboard.eraseAria")}>
              <Delete size={40} strokeWidth={2.5} aria-hidden="true" />
              {t("bus.keyboard.erase")}
            </button>
          )}
        </div>
      ))}
      <div className="bus-kb-row">
        <button type="button" className="bus-kb-key bus-kb-key--wide" onClick={onClear}>{t("bus.keyboard.clearAll")}</button>
        <button type="button" className="bus-kb-key bus-kb-key--close" onClick={onClose}>
          <Keyboard size={40} strokeWidth={2.5} aria-hidden="true" />
          {t("bus.keyboard.close")}
        </button>
      </div>
    </div>
  );
}

/**
 * 좌석을 누르면 좌석도 위에 뜨는 승객 구분 팝업 (사진 6: 어른 / 어린이/초등 / 취소).
 * - 어른·어린이/초등: 그 구분으로 좌석을 정한다(이미 고른 좌석이면 구분을 바꾼다).
 * - 취소: 이 좌석을 고르지 않는다(이미 고른 좌석이면 선택을 푼다).
 * - 바깥 누름: 체험 사이트처럼 반응하지 않는다(팝업에서 골라야 닫힌다).
 * - Esc: 키보드 사용자를 위해 아무것도 바꾸지 않고 닫는다(사이트에는 없는 동작).
 */
function SeatPopup({ anchor, current, onPick, onCancelSeat, onDismiss, returnFocus }: {
  anchor: SeatAnchor;
  current: PassengerType | null;
  onPick: (type: PassengerType) => void;
  onCancelSeat: () => void;
  onDismiss: () => void;
  returnFocus: () => HTMLElement | null;
}) {
  const { t, tx } = useI18n();
  const boxRef = useRef<HTMLDivElement>(null);

  // 좌석 바로 아래에 띄우고, 아래 공간이 모자라면 좌석 위에 띄운다. 고른 좌석 번호는 가리지 않는다.
  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const h = box.offsetHeight;
    let top = anchor.bottom + 12;
    if (top + h > anchor.limitBottom) top = anchor.top - 12 - h;
    box.style.top = `${Math.max(anchor.limitTop, top)}px`;
    box.style.left = `${anchor.left}px`;
  }, [anchor]);

  return (
    <BusDialog boxRef={boxRef} labelledBy="bus-seatpop-title" describedBy="bus-seatpop-desc"
      onCancel={onDismiss} closeOnBackdrop={false} returnFocus={returnFocus}
      className="bus-seatpop" backdropClassName="bus-dialog-backdrop--light">
      <h2 id="bus-seatpop-title" className="bus-seatpop-title">{t("bus.seatPopup.title", { num: anchor.num })}</h2>
      <p id="bus-seatpop-desc" className="bus-sr-only">
        {current ? t("bus.seatPopup.descChange") : t("bus.seatPopup.descPick")}
      </p>
      {PASSENGER_TYPES.map(type => (
        <button key={type} type="button" className="bus-seatpop-btn" aria-pressed={current === type}
          data-autofocus={(current ?? "adult") === type ? "" : undefined} onClick={() => onPick(type)}>
          {current === type && <Check size={40} strokeWidth={3.5} aria-hidden="true" />}
          {tx(`bus.passenger.${type}`)}
        </button>
      ))}
      <button type="button" className="bus-seatpop-btn bus-seatpop-btn--cancel" onClick={onCancelSeat}
        aria-label={current ? t("bus.seatPopup.cancelAria", { num: anchor.num }) : t("common.cancel")}>
        <X size={40} strokeWidth={3} aria-hidden="true" />
        {t("common.cancel")}
      </button>
    </BusDialog>
  );
}

// ═══════════════════════════════════════════════════
// MAIN
// ═══════════════════════════════════════════════════
export default function BusPage() {
  const navigate = useNavigate();
  const { t, tx, tn, lang, won } = useI18n();
  const pageRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const seatMapRef = useRef<HTMLElement>(null);
  const takeRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const issueListRef = useRef<HTMLDivElement>(null);

  const [now, setNow] = useState(() => new Date());
  const today = toLocalISO(now);
  const maxDate = addDays(today, MAX_DAYS_AHEAD);

  const [screen, setScreen]     = useState<Screen>("home");
  const [date, setDate]         = useState(today);
  const [destId, setDestId]     = useState<string | null>(null);
  const [tripKey, setTripKey]   = useState<string | null>(null);
  const [seats, setSeats]       = useState<SelectedSeat[]>([]);
  const [region, setRegion]     = useState<Region>("all");
  const [initial, setInitial]   = useState<string | null>(null);
  const [query, setQuery]       = useState("");
  const [kbOpen, setKbOpen]     = useState(false);
  const [band, setBand]         = useState<number | null>(null);
  const [tripPage, setTripPage] = useState(0);
  const [payPhase, setPayPhase] = useState<"ready" | "paying">("ready");
  const [issued, setIssued]     = useState(0);
  const [popup, setPopup]       = useState<SeatAnchor | null>(null);
  const [dialog, setDialog]     = useState<DialogKind>(null);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState(`${date.slice(0, 7)}-01`);

  const dest = DESTINATIONS.find(d => d.id === destId) ?? null;
  const trips = useMemo(() => (dest ? buildTrips(dest, date) : []), [dest, date]);
  const trip = trips.find(t => t.key === tripKey) ?? null;
  // 발권 마감(출발 1분 전)이 지난 운행은 목록에 보이지 않는다
  const openTrips = trips.filter(t => !isPastCutoff(date, t.time, now));
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const bandDisabled = (h: number) =>
    (date === today && h * 60 + 120 <= nowMinutes) || !openTrips.some(t => hourOf(t.time) >= h);
  const activeBand = band !== null && bandDisabled(band) ? null : band;
  const listTrips = activeBand === null ? openTrips : openTrips.filter(t => hourOf(t.time) >= activeBand);
  const pageCount = Math.max(1, Math.ceil(listTrips.length / TRIPS_PER_PAGE));
  const page = Math.min(tripPage, pageCount - 1);
  const pageTrips = listTrips.slice(page * TRIPS_PER_PAGE, (page + 1) * TRIPS_PER_PAGE);
  // 첫 글자 단추: 한국어는 초성, 그 밖의 언어는 알파벳(두 글자 묶음). 언어를 바꿔 문자 체계가 달라지면
  // 앞서 고른 첫 글자는 적용하지 않는다(저장된 값은 그대로라 원래 언어로 돌아오면 다시 적용된다).
  const korean = lang === "ko";
  const initialList = korean ? INITIALS : LATIN_INITIALS;
  const activeInitial = initial !== null && initialList.includes(initial) ? initial : null;
  const destList = DESTINATIONS.filter(d =>
    (region === "all" || d.region === region)
    && (activeInitial === null || (korean ? d.initial === activeInitial : activeInitial.includes(d.latinInitial)))
    && matchesDest(d, query, lang));
  const filtersOn = region !== "all" || activeInitial !== null || query !== "";
  // 검색어가 지금 화면의 자판과 다른 문자 체계인가 (언어를 바꾼 뒤 남은 검색어 등). 결과가 없을 때 안내한다.
  const queryOtherScript = korean ? LATIN_RE.test(query) : HANGUL_RE.test(query);

  const departureName = tx(`bus.terminal.${DEPARTURE_ID}`);
  const destName = dest ? tx(`bus.terminal.${dest.id}`) : "";
  const companyName = tx(`bus.company.${BUS_COMPANY_ID}`);
  const gradeName = trip ? tx(`bus.grade.${trip.grade}`) : "";
  const passengerName = (type: PassengerType) => tx(`bus.passenger.${type}`);
  const listSep = t("bus.listSeparator");

  const total = trip ? seats.reduce((sum, s) => sum + trip.fare[s.type], 0) : 0;
  const groups = PASSENGER_TYPES
    .map(type => ({ type, count: seats.filter(s => s.type === type).length }))
    .filter(g => g.count > 0);
  const hasSelection = destId !== null || date !== today || seats.length > 0;
  const paying = payPhase === "paying";
  const printed = seats.length > 0 && issued >= seats.length;

  // ── 시계 (첫 화면 현재 시간 · 지난 출발시간 숨기기) ─────────
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), CLOCK_MS);
    return () => window.clearInterval(id);
  }, []);

  // 자정이 지나 고른 날짜가 지난 날이 되면, 운행을 고르기 전 화면에서는 오늘로 맞춘다.
  useEffect(() => {
    if (date >= today) return;
    if (screen === "home" || screen === "date" || screen === "dest" || screen === "trips") {
      setDate(today); setTripKey(null); setSeats([]); setTripPage(0); setBand(null);
    }
  }, [date, today, screen]);

  // ── 모의 결제·발권 타이머 ─────────────────────────
  // '카드 넣기'를 누른 뒤에만 돈다. 화면이 바뀌거나 버스 화면을 떠나면(전체 메뉴 등) 정리되어
  // 늦게 발권·완료 상태로 바뀌지 않는다. 한 번에 타이머는 하나뿐이다.
  useEffect(() => {
    if (screen !== "pay" || payPhase !== "paying") return;
    const t = window.setTimeout(() => {
      setIssued(0);
      setScreen("issue");
    }, PAY_MS);
    return () => window.clearTimeout(t);
  }, [screen, payPhase]);

  // 승차권을 한 장씩 발권한다
  useEffect(() => {
    if (screen !== "issue" || issued >= seats.length) return;
    const t = window.setTimeout(() => setIssued(n => n + 1), ISSUE_STEP_MS);
    return () => window.clearTimeout(t);
  }, [screen, issued, seats.length]);

  // ── 포커스: 화면이 바뀌면 제목으로, 승차권이 다 나오면 '승차권 받기'로 ─────
  useEffect(() => {
    titleRef.current?.focus({ preventScroll: true });
  }, [screen]);
  useEffect(() => {
    if (screen === "issue" && printed) takeRef.current?.focus({ preventScroll: true });
  }, [screen, printed]);

  // 발권 표가 길면(최대 10매) 표 안에서만 스크롤하고, 지금 발권 중인 줄이 보이게 맞춘다.
  useEffect(() => {
    const box = issueListRef.current;
    if (screen !== "issue" || !box) return;
    const row = box.querySelectorAll<HTMLElement>("tbody tr")[Math.min(issued, seats.length - 1)];
    if (!row) return;
    const head = box.querySelector("thead")?.offsetHeight ?? 0;
    const top = row.offsetTop - head;
    const bottom = row.offsetTop + row.offsetHeight;
    if (top < box.scrollTop) box.scrollTop = top;
    else if (bottom > box.scrollTop + box.clientHeight) box.scrollTop = bottom - box.clientHeight;
  }, [screen, issued, seats.length]);

  // ── 빠른 두 번 누름 방지 ─────────────────────────
  const shownAt = useRef(0);
  const guardKey = `${screen}|${popup?.num ?? ""}|${dialog ?? ""}|${calendarOpen}|${payPhase}|${printed}`;
  useLayoutEffect(() => {
    shownAt.current = performance.now();
  }, [guardKey]);
  function blockEarlyTap(e: ReactMouseEvent) {
    if (performance.now() - shownAt.current < TAP_GUARD_MS) {
      e.preventDefault();
      e.stopPropagation();
    }
  }

  // ── 이동 ─────────────────────────────────────────
  function go(next: Screen) {
    setNow(new Date()); // 화면을 옮길 때마다 시각을 새로 읽어 마감된 출발시간이 남지 않게 한다
    setPopup(null);
    setDialog(null);
    setCalendarOpen(false);
    setKbOpen(false);
    setScreen(next);
  }
  function resetPurchase() {
    setDate(toLocalISO(new Date()));
    setDestId(null); setTripKey(null); setSeats([]);
    setRegion("all"); setInitial(null); setQuery(""); setKbOpen(false);
    setBand(null); setTripPage(0);
    setPayPhase("ready"); setIssued(0);
    setPopup(null); setDialog(null); setCalendarOpen(false);
  }
  function goKioskHome() {
    resetPurchase();
    setNow(new Date());
    setScreen("home");
  }
  /** 왼쪽 아래 '처음으로': 고른 내용이 있으면 지울지 먼저 묻는다 */
  function requestHome() {
    if (hasSelection) setDialog("restart");
    else goKioskHome();
  }

  // 날짜: 바꾸면 그 날짜에 딸린 운행·좌석·요금만 지운다(도착지는 그대로)
  function changeDate(next: string) {
    if (next < today || next > maxDate || next === date) return;
    setNow(new Date());
    setDate(next); setTripKey(null); setSeats([]); setTripPage(0); setBand(null);
  }
  function openCalendar() {
    setCalendarMonth(`${date.slice(0, 7)}-01`);
    setCalendarOpen(true);
  }
  function pickCalendarDate(next: string) {
    changeDate(next);
    setCalendarOpen(false);
  }

  // 도착지 목록: 지역·첫 글자·검색어로 거른다
  function chooseRegion(r: Region) {
    setRegion(r);
    setQuery("");
    if (r === "all") setInitial(null);
  }
  function toggleInitial(c: string) {
    setInitial(activeInitial === c ? null : c);
    setQuery("");
  }
  function changeQuery(next: string) {
    setQuery(next);
    if (next) { setRegion("all"); setInitial(null); }
  }
  function clearDestFilters() {
    setRegion("all"); setInitial(null); setQuery("");
  }
  // 화면 자판: 한국어는 자모를 합쳐 쓰고, 그 밖의 언어는 영문 소문자를 이어 쓴다.
  function typeKey(k: string) {
    changeQuery(korean ? typeJamo(query, k) : query + k.toLowerCase());
  }
  // 사진·체험 사이트처럼 도착지를 누르면 바로 출발시간 화면으로 간다. 다른 곳을 고르면 운행·좌석·요금을 지운다.
  function chooseDest(id: string) {
    if (id !== destId) {
      setDestId(id); setTripKey(null); setSeats([]); setTripPage(0); setBand(null);
    }
    go("trips");
  }

  // 출발시간
  function chooseBand(h: number | null) {
    setBand(h);
    setTripPage(0);
  }
  // 다른 시간을 고르면 좌석을 지운다. 같은 시간을 다시 고르면 고른 좌석을 그대로 둔다.
  function chooseTrip(t: Trip) {
    if (t.seatsLeft === 0) return;
    if (isPastCutoff(date, t.time, new Date())) {
      setDialog("closed");
      return;
    }
    if (t.key !== tripKey) {
      setTripKey(t.key); setSeats([]);
    }
    go("seats");
  }

  // 좌석: 누르면 승객 구분 팝업을 연다. 팝업에서 고르기 전에는 좌석이 정해지지 않는다.
  function tapSeat(num: number, el: HTMLButtonElement) {
    if (!trip || trip.occupied.has(num)) return;
    const chosen = seats.some(s => s.num === num);
    if (!chosen && seats.length >= MAX_SEATS) {
      setDialog("limit");
      return;
    }
    const pageEl = pageRef.current;
    const mapEl = seatMapRef.current;
    if (!pageEl || !mapEl) return;
    const pr = pageEl.getBoundingClientRect();
    const k = pr.width / pageEl.offsetWidth || 1; // 공통 화면 축소 배율을 되돌린다
    const r = el.getBoundingClientRect();
    const mr = mapEl.getBoundingClientRect();
    setPopup({
      num,
      top: (r.top - pr.top) / k,
      bottom: (r.bottom - pr.top) / k,
      left: (mr.left - pr.left) / k + 20,
      limitTop: (mr.top - pr.top) / k + 8,
      limitBottom: (mr.bottom - pr.top) / k - 8,
    });
  }
  function pickPassenger(type: PassengerType) {
    if (!popup) return;
    const num = popup.num;
    setSeats(prev => (prev.some(s => s.num === num)
      ? prev.map(s => (s.num === num ? { ...s, type } : s))
      : [...prev, { num, type }].sort((a, b) => a.num - b.num)));
    setPopup(null);
  }
  function cancelSeat() {
    if (!popup) return;
    const num = popup.num;
    setSeats(prev => prev.filter(s => s.num !== num));
    setPopup(null);
  }
  function finishSeats() {
    if (!trip || seats.length === 0) return;
    if (isPastCutoff(date, trip.time, new Date())) {
      setDialog("closed");
      return;
    }
    setPayPhase("ready");
    go("pay");
  }
  /** 발권 마감이 지난 운행을 고른 채였을 때: 운행·좌석을 지우고 출발시간 화면으로 */
  function backToTrips() {
    setTripKey(null); setSeats([]); setPayPhase("ready");
    go("trips");
  }

  // 결제
  function insertCard() {
    if (payPhase !== "ready" || !trip) return;
    if (isPastCutoff(date, trip.time, new Date())) {
      setDialog("closed");
      return;
    }
    setPayPhase("paying");
  }
  function requestCancelPay() {
    if (payPhase !== "ready") return;
    setDialog("cancelPay");
  }
  function takeTickets() {
    if (screen !== "issue" || !printed) return;
    go("done");
  }

  // ══════════════════════════════════════════════════
  // SCREENS
  // ══════════════════════════════════════════════════
  // 고른 값이 없는 상태로 뒤 단계에 들어오는 일은 없지만, 혹시 그러면 출발일 화면을 보여 준다.
  const view: Screen =
    (screen === "trips" && !dest) || ((screen === "seats" || screen === "pay" || screen === "issue" || screen === "done") && (!dest || !trip))
      ? "date" : screen;
  const duration = dest ? durationText(dest.durationMin, t) : "";
  const dateText = kioskDate(date, lang);
  const seatNumbers = (list: SelectedSeat[]) => list.map(s => s.num).join(listSep);

  let content: ReactNode = null;

  // ── 사진 1. 첫 화면 ───────────────────────────────
  if (view === "home") {
    content = (
      <>
        <h1 ref={titleRef} tabIndex={-1} className="bus-sr-only">{t("bus.home.srTitle")}</h1>
        <p className="bus-home-band">{t("bus.home.band")}</p>
        <div className="bus-home-status">
          <p className="bus-home-place">
            <MapPin size={44} strokeWidth={2.5} aria-hidden="true" />
            <span className="bus-home-place-name">{departureName}</span>
          </p>
          <div className="bus-home-clock">
            <p className="bus-home-date">
              {t("bus.home.dateLine", { date: today, weekday: formatWeekday(parseISO(today), lang, "long") })}
            </p>
            <p className="bus-home-time">
              <span className="bus-home-time-label">{rich(t("bus.home.nowLabel"))}</span>
              <strong>{formatClock(now)}</strong>
            </p>
          </div>
        </div>
        <main className="bus-home-menu">
          <button type="button" className="bus-home-btn bus-home-btn--buy" onClick={() => go("date")}>
            {t("bus.home.buy")}
          </button>
          <button type="button" className="bus-home-btn bus-home-btn--off" disabled>
            <span>{t("bus.home.reserved")}</span>
          </button>
          <button type="button" className="bus-home-btn bus-home-btn--off" disabled>
            <span>{t("bus.home.refund")}</span>
          </button>
          <p className="bus-home-note">{t("bus.home.note")}</p>
        </main>
      </>
    );
  }

  // ── 사진 2. 출발일 확인 · 도착지 ────────────────────
  else if (view === "date") {
    content = (
      <>
        <TitleBar titleRef={titleRef}>{t("bus.dateScreen.title")}</TitleBar>
        <main className="bus-body bus-date">
          <p className="bus-date-label">
            <CalendarDays size={44} strokeWidth={2.5} aria-hidden="true" />
            {t("bus.date.label")}
          </p>
          <DateRow date={date} today={today} maxDate={maxDate} onChange={changeDate} onOpenCalendar={openCalendar} />
          <p className="bus-date-help">{date === today ? t("bus.dateScreen.helpToday") : t("bus.dateScreen.helpPast")}</p>

          <div className="bus-route">
            <div className="bus-route-box">
              <span className="bus-route-label">
                <MapPin size={34} strokeWidth={2.5} aria-hidden="true" />
                {t("bus.dateScreen.from")}
              </span>
              <span className="bus-route-value">{departureName}</span>
            </div>
            <ArrowRight className="bus-route-arrow" size={56} strokeWidth={3} aria-hidden="true" />
            <button type="button" className={dest ? "bus-route-box bus-route-box--to is-set" : "bus-route-box bus-route-box--to"}
              onClick={() => go("dest")}>
              <span className="bus-route-label">
                <MapPin className="bus-pin-green" size={34} strokeWidth={2.5} aria-hidden="true" />
                {t("bus.dateScreen.to")}
              </span>
              <span className="bus-route-value">{dest ? destName : t("bus.dateScreen.selectDest")}</span>
            </button>
          </div>

          <p className="bus-date-notice">{rich(t("bus.dateScreen.notice"))}</p>
          <p className="bus-date-rule">{rich(t("bus.dateScreen.rule"))}</p>
        </main>
        <BottomBar>
          <HomeKey onClick={requestHome} />
          <button type="button" className="bus-key bus-key--go" onClick={() => go("trips")} disabled={!dest}>
            {t("bus.dateScreen.search")}
          </button>
        </BottomBar>
      </>
    );
  }

  // ── 사진 3. 도착지 목록 ────────────────────────────
  else if (view === "dest") {
    content = (
      <>
        <TitleBar titleRef={titleRef}>{t("bus.dateScreen.title")}</TitleBar>
        <main className="bus-body bus-dest">
          <div className={kbOpen ? "bus-search is-active" : "bus-search"}>
            <input ref={searchRef} className="bus-search-input" type="text" inputMode="none" autoComplete="off"
              value={query} placeholder={t("bus.dest.placeholder")} aria-label={t("bus.dest.searchAria")}
              onChange={e => changeQuery(e.target.value)}
              onFocus={() => setKbOpen(true)} onClick={() => setKbOpen(true)}
              onKeyDown={e => { if (e.key === "Escape") setKbOpen(false); }} />
            {query ? (
              <button type="button" className="bus-search-clear" aria-label={t("bus.dest.clearQuery")} onClick={() => setQuery("")}>
                <X size={40} strokeWidth={3} aria-hidden="true" />
              </button>
            ) : (
              <Search className="bus-search-icon" size={44} strokeWidth={2.5} aria-hidden="true" />
            )}
          </div>

          <div className="bus-dest-cols">
            <div className="bus-region-list" role="group" aria-label={t("bus.dest.regionGroup")}>
              {REGIONS.map(r => (
                <button key={r} type="button" className="bus-region-btn" aria-pressed={region === r && query === ""}
                  onClick={() => chooseRegion(r)}>
                  {rich(tx(`bus.region.${r}`))}
                </button>
              ))}
            </div>
            <div className="bus-initial-list" role="group" aria-label={t("bus.dest.initialGroup")}>
              {initialList.map(c => (
                <button key={c} type="button" className="bus-initial-btn" aria-pressed={activeInitial === c}
                  aria-label={t("bus.dest.initialAria", { letters: korean ? c : c.split("").join(", ") })}
                  onClick={() => toggleInitial(c)}>
                  {korean ? c : c.split("").join("·")}
                </button>
              ))}
            </div>
            <div className="bus-dest-area">
              {query && (
                <p className="bus-dest-result" role="status">{tn("bus.dest.result", destList.length, { query })}</p>
              )}
              {destList.length > 0 ? (
                <div className="bus-dest-grid">
                  {destList.map(d => (
                    <button key={d.id} type="button" className="bus-dest-btn" aria-pressed={d.id === destId}
                      onClick={() => chooseDest(d.id)}>
                      <span className="bus-dest-badge" aria-hidden="true">{t("bus.dest.badge")}</span>
                      <span className="bus-dest-name">{tx(`bus.terminal.${d.id}`)}</span>
                      {d.id === destId && <Check className="bus-dest-check" size={34} strokeWidth={3.5} aria-hidden="true" />}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="bus-empty" role="status">
                  <p>{t("bus.dest.empty")}</p>
                  {queryOtherScript && <p className="bus-empty-hint">{t("bus.dest.emptyOtherScript")}</p>}
                  <button type="button" className="bus-empty-btn" onClick={clearDestFilters}>
                    <RotateCcw size={36} strokeWidth={2.5} aria-hidden="true" />
                    {t("bus.dest.clearFilters")}
                  </button>
                </div>
              )}
              {filtersOn && destList.length > 0 && (
                <button type="button" className="bus-filter-reset" onClick={clearDestFilters}>
                  <RotateCcw size={32} strokeWidth={2.5} aria-hidden="true" />
                  {t("bus.dest.showAll")}
                </button>
              )}
              <p className="bus-small">{t("bus.dest.note")}</p>
            </div>
          </div>

          {kbOpen && (
            <SearchKeyboard
              onKey={typeKey}
              onErase={() => changeQuery(eraseJamo(query))}
              onClear={() => setQuery("")}
              onClose={() => setKbOpen(false)} />
          )}
        </main>
        <BottomBar>
          <HomeKey onClick={requestHome} />
          <PrevKey onClick={() => go("date")} />
        </BottomBar>
      </>
    );
  }

  // ── 사진 4. 출발시간 ──────────────────────────────
  else if (view === "trips" && dest) {
    const noBus = openTrips.length === 0;
    content = (
      <>
        <TitleBar titleRef={titleRef} sub={rich(t("bus.trips.sub"))}>
          {t("bus.trips.title")}
        </TitleBar>
        <main className="bus-body bus-trips">
          <p className="bus-trips-route">
            {departureName}
            <ArrowRight className="bus-trips-arrow" size={44} strokeWidth={3} aria-hidden="true" />
            <span className="bus-sr-only">{t("bus.route.connector")}</span>
            {destName}
          </p>
          <DateRow date={date} today={today} maxDate={maxDate} onChange={changeDate}
            onOpenCalendar={openCalendar} compact />

          <div className="bus-trips-main">
            <div className="bus-band-list" role="group" aria-label={t("bus.trips.bandGroup")}>
              <button type="button" className="bus-band-btn" aria-pressed={activeBand === null} onClick={() => chooseBand(null)}>
                {t("bus.trips.bandAll")}
              </button>
              {TIME_BANDS.map(h => {
                const label = `${String(h).padStart(2, "0")}:00`;
                return (
                  <button key={h} type="button" className="bus-band-btn" aria-pressed={activeBand === h}
                    aria-label={t("bus.trips.bandAria", { time: label })} disabled={noBus || bandDisabled(h)} onClick={() => chooseBand(h)}>
                    {label}
                  </button>
                );
              })}
            </div>

            <div className="bus-trip-table">
              <div className="bus-trip-head" aria-hidden="true">
                <span />
                <span>{t("bus.trips.headTime")}</span>
                <span>{t("bus.trips.headInfo")}</span>
                <span>{t("bus.trips.headGrade")}</span>
                <span>{t("bus.trips.headSeats")}</span>
                <span />
              </div>
              {noBus ? (
                <div className="bus-trip-empty" role="status">
                  <p className="bus-trip-empty-title">
                    {date === today ? t("bus.trips.emptyToday") : t("bus.trips.emptyDate")}
                  </p>
                  <p className="bus-trip-empty-desc">{t("bus.trips.emptyDesc")}</p>
                  <button type="button" className="bus-next-day-btn" onClick={() => changeDate(addDays(date, 1))}
                    disabled={date >= maxDate}>
                    {t("bus.trips.nextDay")}
                    <ChevronRight size={44} strokeWidth={3} aria-hidden="true" />
                  </button>
                </div>
              ) : (
                <ul className="bus-trip-list" aria-label={t("bus.trips.listLabel")}>
                  {pageTrips.map(tr => {
                    const soldOut = tr.seatsLeft === 0;
                    const selected = tr.key === tripKey;
                    const grade = tx(`bus.grade.${tr.grade}`);
                    const label = soldOut
                      ? t("bus.trips.rowSoldOutAria", { time: tr.time, company: companyName, grade })
                      : t("bus.trips.rowAria", {
                        time: tr.time, company: companyName, duration, grade,
                        seats: tr.seatsLeft, fare: won(tr.fare.adult),
                      });
                    return (
                      <li key={tr.key}>
                        <button type="button" className={selected ? "bus-trip-row is-selected" : "bus-trip-row"}
                          disabled={soldOut} aria-pressed={soldOut ? undefined : selected} aria-label={label}
                          onClick={() => chooseTrip(tr)}>
                          <span className="bus-trip-mark">
                            {selected && <Check size={36} strokeWidth={3.5} aria-hidden="true" />}
                          </span>
                          <span className="bus-trip-time">{tr.time}</span>
                          <span className="bus-trip-co">
                            <span className="bus-trip-co-name">{companyName}</span>
                            <span className="bus-trip-co-time">{t("bus.trips.avgDuration", { duration })}</span>
                            <span className="bus-trip-co-fare">{t("bus.trips.adultFare", { fare: won(tr.fare.adult) })}</span>
                          </span>
                          <span className="bus-trip-grade">{grade}</span>
                          <span className="bus-trip-seats">
                            {soldOut
                              ? <span className="bus-trip-soldout"><Ban size={30} strokeWidth={3} aria-hidden="true" />{t("bus.trips.soldOut")}</span>
                              : t("bus.trips.seatsCell", { count: tr.seatsLeft })}
                          </span>
                          <ChevronRight className="bus-trip-go" size={36} strokeWidth={3} aria-hidden="true" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
          {!noBus && <Pager page={page} count={pageCount} onChange={setTripPage} />}
          <p className="bus-small bus-small--center">{t("bus.trips.note")}</p>
        </main>
        <BottomBar>
          <HomeKey onClick={requestHome} />
          <PrevKey onClick={() => go("dest")} />
        </BottomBar>
      </>
    );
  }

  // ── 사진 5~7. 좌석 선택 · 승객 구분 · 선택완료 ─────────
  // 의자 디자인과 정보 배치는 참고 화면을 따르고, 등급별 연습용 좌석도를 쓴다.
  else if (view === "seats" && dest && trip) {
    const layout = SEAT_LAYOUTS[trip.grade];
    const seatButton = (num: number, row: number, col: number) => {
      const taken = trip.occupied.has(num);
      const chosen = seats.find(s => s.num === num);
      // 체험 사이트처럼 좌석을 누르면 승객 구분을 고르는 동안에도 노란색으로 보인다
      const pending = popup?.num === num;
      const state: ChairState = taken ? "taken" : chosen ? "chosen" : "free";
      const label = taken
        ? t("bus.seats.seatTakenAria", { num })
        : chosen
          ? t("bus.seats.seatChosenAria", { num, type: passengerName(chosen.type) })
          : t("bus.seats.seatFreeAria", { num });
      return (
        <button key={num} type="button" data-seat={num}
          className={`bus-seat is-${state}${pending ? " is-pending" : ""}`}
          style={{ gridRow: row, gridColumn: col }}
          disabled={taken} aria-pressed={taken ? undefined : !!chosen}
          aria-haspopup={taken ? undefined : "dialog"} aria-label={label}
          onClick={e => tapSeat(num, e.currentTarget)}>
          <span className="bus-seat-figure" aria-hidden="true">
            <Chair state={pending && !taken ? "chosen" : state} />
            <span className="bus-seat-num">{num}</span>
          </span>
        </button>
      );
    };

    content = (
      <>
        <TitleBar titleRef={titleRef}>{t("bus.seats.title")}</TitleBar>
        <main className="bus-body bus-seats">
          <section ref={seatMapRef} className="bus-seatmap"
            aria-label={t("bus.seats.mapAria", { grade: gradeName, total: trip.totalSeats })}>
            <p className="bus-seatmap-tab">
              <span className="bus-seatmap-dest">{destName}</span>
              <span className="bus-seatmap-time"><span className="bus-sr-only">{t("bus.seats.srDeparts")}</span>{trip.time}</span>
            </p>
            <div className="bus-front" aria-hidden="true">
              <span className="bus-driver">
                <svg className="bus-driver-fig" viewBox="0 0 124 156" width="124" height="156" focusable="false">
                  <circle cx="62" cy="27" r="23" className="bus-wheel" />
                  <circle cx="62" cy="27" r="6" className="bus-wheel-hub" />
                  <path d="M39 27 H56 M68 27 H85 M62 33 V50" className="bus-wheel" />
                  <rect x="4" y="74" width="18" height="56" rx="9" />
                  <rect x="102" y="74" width="18" height="56" rx="9" />
                  <rect x="16" y="46" width="92" height="76" rx="20" />
                  <path d="M15 122 Q62 104 109 122 V134 Q109 152 91 152 H33 Q15 152 15 134 Z" />
                  <rect x="40" y="126" width="44" height="15" rx="7.5" />
                </svg>
                <span className="bus-driver-label">{t("bus.seats.driver")}</span>
              </span>
              <span className="bus-door">
                <svg className="bus-door-arrow" viewBox="0 0 224 160" width="224" height="160" focusable="false">
                  <path d="M224 14 H96 A66 66 0 0 0 30 80 V146" />
                  <path d="M12 126 L30 148 L48 126" />
                </svg>
                <span className="bus-door-label">{t("bus.seats.door")}</span>
              </span>
            </div>
            <div className="bus-seat-grid" style={{ gridTemplateRows: `repeat(${layout.rows.length + (layout.backRow.length ? 1 : 0)}, minmax(0, 1fr))` }}>
              {layout.rows.map(([a, b, c], r) => (
                <Fragment key={r}>
                  {seatButton(a, r + 1, 1)}
                  {seatButton(b, r + 1, 2)}
                  {seatButton(c, r + 1, 4)}
                </Fragment>
              ))}
              {layout.backRow.map((n, i) => seatButton(n, layout.rows.length + 1, i + 1))}
            </div>
          </section>

          <aside className="bus-seatinfo" aria-label={t("bus.seats.infoAria")}>
            <p className="bus-seatinfo-route">
              <span className="bus-nowrap">
                {departureName}
                <ArrowRight className="bus-seatinfo-arrow" size={40} strokeWidth={3} aria-hidden="true" />
              </span>
              <span className="bus-sr-only">{t("bus.route.connector")}</span>{destName}
            </p>
            <ul className="bus-legend" aria-label={t("bus.seats.legendAria")}>
              <li><Chair state="free" width={64} height={73} /><span>{rich(t("bus.seats.legendFree"))}</span></li>
              <li><Chair state="taken" width={64} height={73} /><span>{rich(t("bus.seats.legendTaken"))}</span></li>
              <li><Chair state="chosen" width={64} height={73} /><span>{rich(t("bus.seats.legendChosen"))}</span></li>
            </ul>

            <div className="bus-seatinfo-sel" aria-live="polite">
              {seats.length === 0 ? (
                <>
                  <p className="bus-seatinfo-hint">
                    <ChevronsLeft className="bus-seatinfo-chev" size={112} strokeWidth={3.5} aria-hidden="true" />
                    <span>{rich(t("bus.seats.hint"))}</span>
                  </p>
                  <p className="bus-seatinfo-limit">{t("bus.seats.limit", { max: MAX_SEATS })}</p>
                </>
              ) : (
                <>
                  <table className="bus-fare-table">
                    <caption className="bus-sr-only">{t("bus.seats.fareCaption")}</caption>
                    <thead className="bus-sr-only">
                      <tr>
                        <th scope="col">{t("bus.seats.fareHeadType")}</th>
                        <th scope="col">{t("bus.seats.fareHeadCount")}</th>
                        <th scope="col">{t("bus.seats.fareHeadSum")}</th>
                      </tr>
                    </thead>
                    {groups.map(g => (
                      <tbody key={g.type} className="bus-fare-group">
                        <tr>
                          <th scope="row">
                            <span className="bus-fare-type">{passengerName(g.type)}</span>
                            <span className="bus-fare-unit">{won(trip.fare[g.type])}</span>
                          </th>
                          <td className="bus-fare-count">{t("bus.seats.countCell", { count: g.count })}</td>
                          <td className="bus-fare-sum">{won(g.count * trip.fare[g.type])}</td>
                        </tr>
                        <tr>
                          <td className="bus-fare-seats" colSpan={3}>
                            {tn("bus.seats.seatList", g.count, { seats: seatNumbers(seats.filter(s => s.type === g.type)) })}
                          </td>
                        </tr>
                      </tbody>
                    ))}
                  </table>
                  <p className="bus-seatinfo-label">{t("bus.seats.selected", { count: seats.length, max: MAX_SEATS })}</p>
                  <p className="bus-seatinfo-limit">{t("bus.seats.changeHint")}</p>
                </>
              )}
            </div>

            <div className="bus-total">
              <span>{t("bus.seats.total")}</span>
              <strong>{won(total)}</strong>
            </div>
          </aside>
          <p className="bus-seatmap-note">{t("bus.seats.mapNote", { grade: gradeName, total: trip.totalSeats })}</p>
        </main>
        <BottomBar>
          <HomeKey onClick={requestHome} />
          <PrevKey onClick={() => go("trips")} />
          <button type="button" className="bus-key bus-key--go" onClick={finishSeats} disabled={seats.length === 0}>
            {t("bus.seats.done")}
          </button>
        </BottomBar>
      </>
    );
  }

  // ── 사진 8. 결제 (카드 넣기) ────────────────────────
  else if (view === "pay" && dest && trip) {
    content = (
      <>
        <TitleBar titleRef={titleRef}>{paying ? t("bus.pay.titlePaying") : t("bus.pay.titleReady")}</TitleBar>
        <main className="bus-body bus-pay">
          <section className="bus-pay-summary" aria-label={t("bus.pay.summaryAria")}>
            <p className="bus-pay-when">{t("bus.date.dateTime", { date: dateText, time: trip.time })}</p>
            <div className="bus-pay-detail">
              <div className="bus-pay-route">
                <p className="bus-pay-stop"><span className="bus-pay-badge">{t("bus.pay.fromBadge")}</span><span className="bus-pay-place">{departureName}</span></p>
                <p className="bus-pay-duration">{t("bus.trips.avgDuration", { duration })}</p>
                <p className="bus-pay-stop"><span className="bus-pay-badge">{t("bus.pay.toBadge")}</span><span className="bus-pay-place">{destName}</span></p>
              </div>
              <dl className="bus-pay-info">
                <div><dt>{t("bus.pay.company")}</dt><dd>{companyName}</dd></div>
                <div><dt>{t("bus.pay.grade")}</dt><dd>{gradeName}</dd></div>
                <div><dt>{t("bus.pay.seatNo")}</dt><dd>{seatNumbers(seats)}</dd></div>
                <div>
                  <dt>{t("bus.pay.qty")}</dt>
                  <dd>
                    {t("bus.pay.qtyValue", {
                      total: seats.length,
                      detail: groups
                        .map(g => t("bus.pay.qtyItem", { type: passengerName(g.type), count: g.count }))
                        .join(listSep),
                    })}
                  </dd>
                </div>
              </dl>
            </div>
            <p className="bus-pay-amount"><span>{t("bus.pay.amount")}</span><strong>{won(total)}</strong></p>
            <p className="bus-pay-small">{t("bus.pay.durationNote")}</p>
          </section>

          <section className={paying ? "bus-pay-machine is-paying" : "bus-pay-machine"} aria-label={t("bus.pay.machineAria")}>
            <div className="bus-slot bus-slot--cash">
              <div className="bus-bill" aria-hidden="true">
                <span className="bus-bill-mouth" />
                <span className="bus-bill-note"><Banknote size={48} strokeWidth={2} /></span>
              </div>
              <p className="bus-slot-name">{t("bus.pay.cashSlot")}</p>
            </div>
            <ArrowLeft className="bus-pay-arrow is-cash" size={40} strokeWidth={3} aria-hidden="true" />
            <div className="bus-kiosk" aria-hidden="true">
              <span className="bus-kiosk-screen" />
              <span className="bus-kiosk-slots"><i className="is-cash" /><i className="is-card" /></span>
              <span className="bus-kiosk-out" />
            </div>
            <ArrowRight className="bus-pay-arrow is-card" size={40} strokeWidth={3} aria-hidden="true" />
            <div className="bus-slot bus-slot--card">
              <div className="bus-card-scene" aria-hidden="true">
                <span className="bus-card"><span className="bus-card-chip" /></span>
                {!paying && <ArrowDown className="bus-card-arrow" size={48} strokeWidth={3} />}
                <span className="bus-reader"><span className="bus-reader-mouth" /><span className="bus-reader-led" /></span>
              </div>
              <p className="bus-slot-name">{t("bus.pay.cardSlot")}</p>
              <button type="button" className={paying ? "bus-card-btn is-busy" : "bus-card-btn"} onClick={insertCard}
                disabled={paying}>
                {paying
                  ? <><LoaderCircle className="bus-spin" size={44} strokeWidth={2.5} aria-hidden="true" />{t("bus.pay.paying")}</>
                  : <><CreditCard size={44} strokeWidth={2.5} aria-hidden="true" />{t("bus.pay.insertCard")}</>}
              </button>
            </div>
          </section>

          <div className="bus-pay-guide" aria-live="polite">
            <p className="bus-pay-guide-main">{paying ? t("bus.pay.guideWait") : t("bus.pay.guideInsert")}</p>
            <p className="bus-pay-guide-sub">
              {paying ? t("bus.pay.guideAfter") : t("bus.pay.guideCardOnly")}
            </p>
            <p className="bus-pay-alert">{t("bus.pay.alert")}</p>
          </div>
        </main>
        <BottomBar>
          <button type="button" className="bus-key bus-key--wide" onClick={requestCancelPay} disabled={paying}>
            {t("bus.pay.cancel")}
          </button>
        </BottomBar>
      </>
    );
  }

  // ── 사진 9. 승차권 발권 → (교육용 추가) 승차권 받기 ─────
  else if (view === "issue" && dest && trip) {
    content = (
      <>
        <TitleBar titleRef={titleRef}>{printed ? t("bus.issue.titleDone") : t("bus.issue.titleBusy")}</TitleBar>
        <main className="bus-body bus-issue">
          <section className="bus-issue-panel" aria-label={t("bus.issue.panelAria")}>
            <p className="bus-issue-band">{t("bus.issue.band")}</p>
            <div className={printed ? "bus-issue-visual is-printed" : "bus-issue-visual"} aria-hidden="true">
              <div className="bus-mini-kiosk">
                <span className="bus-mini-screen" />
                <span className="bus-mini-slots"><i /><i /><i /></span>
                <span className="bus-mini-out"><i /></span>
              </div>
              <div className="bus-printer">
                <div className="bus-printer-body"><span className="bus-printer-mouth" /></div>
                <span className="bus-printer-paper"><Ticket size={40} strokeWidth={2.5} />{t("bus.issue.paper")}</span>
                <span className="bus-printer-label">{t("bus.issue.outlet")}</span>
              </div>
            </div>
          </section>

          <div ref={issueListRef} className="bus-issue-scroll" tabIndex={0} role="region" aria-label={t("bus.issue.listAria")}>
            <table className="bus-issue-table">
              <caption className="bus-sr-only">{t("bus.issue.caption")}</caption>
              <thead>
                <tr>
                  <th scope="col">{t("bus.issue.headType")}</th>
                  <th scope="col">{t("bus.issue.headFare")}</th>
                  <th scope="col">{t("bus.issue.headSeat")}</th>
                  <th scope="col">{t("bus.issue.headState")}</th>
                </tr>
              </thead>
              <tbody>
                {seats.map((s, i) => (
                  <tr key={s.num}>
                    <td>{passengerName(s.type)}</td>
                    <td>{won(trip.fare[s.type])}</td>
                    <td>{s.num}</td>
                    <td>
                      {i < issued
                        ? <span className="bus-issue-state is-done"><Check size={36} strokeWidth={3.5} aria-hidden="true" />{t("bus.issue.stateDone")}</span>
                        : <span className="bus-issue-state"><LoaderCircle className="bus-spin" size={36} strokeWidth={2.5} aria-hidden="true" />{t("bus.issue.stateBusy")}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="bus-issue-count" role="status">
            {t("bus.issue.count", { done: Math.min(issued, seats.length), total: seats.length })}
          </p>

          {printed ? (
            <button ref={takeRef} type="button" className="bus-take-btn" onClick={takeTickets}>
              <Ticket size={52} strokeWidth={2.5} aria-hidden="true" />
              {t("bus.issue.take")}
            </button>
          ) : (
            <p className="bus-small bus-small--center">{t("bus.issue.wait")}</p>
          )}
          <p className="bus-pay-alert">{t("bus.issue.alert")}</p>
        </main>
      </>
    );
  }

  // ── (교육용 추가) 연습 완료 ──────────────────────────
  else if (view === "done" && dest && trip) {
    content = (
      <>
        <TitleBar titleRef={titleRef}>{t("bus.done.title")}</TitleBar>
        <main className="bus-body bus-done">
          <div className="bus-done-msg">
            <CircleCheckBig className="bus-done-icon" size={104} strokeWidth={2.5} aria-hidden="true" />
            <p className="bus-done-main">{t("bus.done.main")}</p>
            <p className="bus-done-sub">
              {seats.length > 4 ? tn("bus.done.receivedScroll", seats.length) : tn("bus.done.received", seats.length)}
            </p>
          </div>
          <ul className="bus-tickets" aria-label={tn("bus.done.received", seats.length)} tabIndex={0}>
            {seats.map(s => (
              <li key={s.num} className="bus-ticket">
                <p className="bus-ticket-head">
                  <Ticket size={36} strokeWidth={2.5} aria-hidden="true" />
                  {t("bus.done.ticketHead")}
                </p>
                <p className="bus-ticket-route">{t("bus.route.arrow", { from: departureName, to: destName })}</p>
                <dl className="bus-ticket-info">
                  <div><dt>{t("bus.done.departs")}</dt><dd>{t("bus.date.dateTime", { date: dateText, time: trip.time })}</dd></div>
                  <div><dt>{t("bus.done.bus")}</dt><dd>{t("bus.done.busValue", { company: companyName, grade: gradeName })}</dd></div>
                  <div><dt>{t("bus.done.seat")}</dt><dd>{t("bus.done.seatValue", { num: s.num })}</dd></div>
                  <div>
                    <dt>{t("bus.done.passenger")}</dt>
                    <dd>{t("bus.done.passengerValue", { type: passengerName(s.type), fare: won(trip.fare[s.type]) })}</dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
          <p className="bus-note">{t("bus.done.note")}</p>
        </main>
        <BottomBar>
          <button type="button" className="bus-key bus-key--main" onClick={goKioskHome}>
            <RotateCcw size={44} strokeWidth={2.5} aria-hidden="true" />
            {t("bus.done.again")}
          </button>
          <button type="button" className="bus-key bus-key--prev" onClick={() => navigate("/")}>
            <LayoutGrid size={44} strokeWidth={2.5} aria-hidden="true" />
            {t("common.frame.allMenu")}
          </button>
        </BottomBar>
      </>
    );
  }

  // ── 팝업 ─────────────────────────────────────────
  const overlays = (
    <>
      {calendarOpen && (view === "date" || view === "trips") && (
        <CalendarDialog date={date} today={today} maxDate={maxDate} monthStart={calendarMonth}
          onMonthChange={setCalendarMonth} onPick={pickCalendarDate} onClose={() => setCalendarOpen(false)} />
      )}
      {popup && view === "seats" && (
        <SeatPopup anchor={popup} current={seats.find(s => s.num === popup.num)?.type ?? null}
          onPick={pickPassenger} onCancelSeat={cancelSeat} onDismiss={() => setPopup(null)}
          returnFocus={() => pageRef.current?.querySelector<HTMLElement>(`[data-seat="${popup.num}"]`) ?? null} />
      )}
      {dialog === "restart" && (
        <BusDialog role="alertdialog" labelledBy="bus-dlg-title" describedBy="bus-dlg-desc"
          onCancel={() => setDialog(null)} className="bus-dialog">
          <h2 id="bus-dlg-title" className="bus-dialog-title">{t("bus.dialog.restartTitle")}</h2>
          <p id="bus-dlg-desc" className="bus-dialog-desc">{t("bus.dialog.restartDesc")}</p>
          <div className="bus-dialog-actions">
            <button type="button" className="bus-dialog-btn" data-autofocus="" onClick={() => setDialog(null)}>
              {t("bus.dialog.keepSelecting")}
            </button>
            <button type="button" className="bus-dialog-btn bus-dialog-btn--main" onClick={goKioskHome}>
              <House size={44} strokeWidth={2.5} aria-hidden="true" />
              {t("bus.nav.home")}
            </button>
          </div>
        </BusDialog>
      )}
      {dialog === "cancelPay" && (
        <BusDialog role="alertdialog" labelledBy="bus-dlg-title" describedBy="bus-dlg-desc"
          onCancel={() => setDialog(null)} className="bus-dialog">
          <h2 id="bus-dlg-title" className="bus-dialog-title">{t("bus.dialog.cancelPayTitle")}</h2>
          <p id="bus-dlg-desc" className="bus-dialog-desc">{t("bus.dialog.cancelPayDesc")}</p>
          <div className="bus-dialog-actions">
            <button type="button" className="bus-dialog-btn" data-autofocus="" onClick={() => setDialog(null)}>
              {t("bus.dialog.keepPaying")}
            </button>
            <button type="button" className="bus-dialog-btn bus-dialog-btn--main" onClick={goKioskHome}>
              {t("bus.pay.cancel")}
            </button>
          </div>
        </BusDialog>
      )}
      {dialog === "limit" && (
        <BusDialog role="alertdialog" labelledBy="bus-dlg-title" describedBy="bus-dlg-desc"
          onCancel={() => setDialog(null)} className="bus-dialog">
          <h2 id="bus-dlg-title" className="bus-dialog-title">{t("bus.dialog.limitTitle", { max: MAX_SEATS })}</h2>
          <p id="bus-dlg-desc" className="bus-dialog-desc">{rich(t("bus.dialog.limitDesc", { max: MAX_SEATS }))}</p>
          <div className="bus-dialog-actions">
            <button type="button" className="bus-dialog-btn bus-dialog-btn--main" onClick={() => setDialog(null)}>
              {t("common.confirm")}
            </button>
          </div>
        </BusDialog>
      )}
      {dialog === "closed" && (
        <BusDialog role="alertdialog" labelledBy="bus-dlg-title" describedBy="bus-dlg-desc"
          onCancel={backToTrips} className="bus-dialog">
          <h2 id="bus-dlg-title" className="bus-dialog-title">{t("bus.dialog.closedTitle")}</h2>
          <p id="bus-dlg-desc" className="bus-dialog-desc">{rich(t("bus.dialog.closedDesc"))}</p>
          <div className="bus-dialog-actions">
            <button type="button" className="bus-dialog-btn bus-dialog-btn--main" onClick={backToTrips}>
              {t("common.confirm")}
            </button>
          </div>
        </BusDialog>
      )}
    </>
  );

  return (
    <div ref={pageRef} className={`bus-page bus-page--${view} is-lang-${lang}`} onClickCapture={blockEarlyTap}>
      {content}
      {overlays}
    </div>
  );
}

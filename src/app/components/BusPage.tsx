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
  BUS_COMPANY, DEPARTURE, DESTINATIONS, INITIALS, MAX_DAYS_AHEAD, MAX_SEATS, PASSENGER_LABEL,
  PASSENGER_TYPES, REGIONS, SEAT_LAYOUTS, TIME_BANDS, TRIPS_PER_PAGE,
  addDays, buildTrips, formatClock, formatKioskDate, formatWon, hourOf, isPastCutoff, toLocalISO, weekdayLong,
} from "./busData";
import type { PassengerType, Region, Trip } from "./busData";
import { eraseJamo, matchesSearch, typeJamo } from "./busHangul";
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
  return (
    <button type="button" className="bus-key bus-key--home" onClick={onClick}>
      <House size={44} strokeWidth={2.5} aria-hidden="true" />
      <span>처음으로</span>
    </button>
  );
}

function PrevKey({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="bus-key bus-key--prev" onClick={onClick}>이전으로</button>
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
  return (
    <div className={compact ? "bus-date-row is-compact" : "bus-date-row"}>
      <button type="button" className="bus-day-btn" onClick={() => onChange(addDays(date, -1))} disabled={date <= today}>
        <ChevronLeft size={36} strokeWidth={3} aria-hidden="true" />
        이전날
      </button>
      <button type="button" className="bus-date-value" onClick={onOpenCalendar}
        aria-haspopup="dialog" aria-label={`출발일 ${formatKioskDate(date)}, 달력에서 선택`}>
        <CalendarDays size={compact ? 36 : 42} strokeWidth={2.5} aria-hidden="true" />
        <span className="bus-sr-only">출발일 </span>
        {formatKioskDate(date)}
      </button>
      <button type="button" className="bus-day-btn" onClick={() => onChange(addDays(date, 1))} disabled={date >= maxDate}>
        다음날
        <ChevronRight size={36} strokeWidth={3} aria-hidden="true" />
      </button>
    </div>
  );
}

const CALENDAR_WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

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
  const [year, month] = monthStart.split("-").map(Number);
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
        <button type="button" className="bus-calendar-nav" aria-label="이전 달"
          onClick={() => onMonthChange(shiftMonth(monthStart, -1))} disabled={monthKey <= firstMonth}>
          <ChevronLeft size={48} strokeWidth={3} aria-hidden="true" />
        </button>
        <h2 id="bus-calendar-title" className="bus-calendar-title">{year}년 {month}월</h2>
        <button type="button" className="bus-calendar-nav" aria-label="다음 달"
          onClick={() => onMonthChange(shiftMonth(monthStart, 1))} disabled={monthKey >= lastMonth}>
          <ChevronRight size={48} strokeWidth={3} aria-hidden="true" />
        </button>
      </div>
      <p id="bus-calendar-help" className="bus-calendar-help">출발할 날짜를 눌러 주세요.</p>
      <div className="bus-calendar-week" aria-hidden="true">
        {CALENDAR_WEEKDAYS.map(day => <span key={day}>{day}</span>)}
      </div>
      <div className="bus-calendar-grid" role="grid" aria-label={`${year}년 ${month}월 날짜`}>
        {cells.map((iso, i) => iso ? (
          <button key={iso} type="button" className="bus-calendar-day"
            onClick={() => onPick(iso)} disabled={iso < today || iso > maxDate}
            aria-label={formatKioskDate(iso)} aria-pressed={iso === date}
            aria-current={iso === today ? "date" : undefined}
            data-autofocus={iso === date ? "" : undefined}>
            <span>{Number(iso.slice(-2))}</span>
            {iso === today && <small>오늘</small>}
          </button>
        ) : <span key={`empty-${i}`} className="bus-calendar-empty" aria-hidden="true" />)}
      </div>
      <div className="bus-calendar-foot">
        <p>오늘부터 {MAX_DAYS_AHEAD}일 뒤까지 선택할 수 있어요.</p>
        <button type="button" className="bus-calendar-close" onClick={onClose}>닫기</button>
      </div>
    </BusDialog>
  );
}

/** 사진 4의 « ‹ 1 2 › » 쪽 넘기기 */
function Pager({ page, count, onChange }: { page: number; count: number; onChange: (p: number) => void }) {
  const last = count - 1;
  return (
    <nav className="bus-pager" aria-label="출발시간 목록 쪽 넘기기">
      <button type="button" className="bus-pager-btn" aria-label="첫 쪽" onClick={() => onChange(0)} disabled={page === 0}>
        <ChevronsLeft size={40} strokeWidth={3} aria-hidden="true" />
      </button>
      <button type="button" className="bus-pager-btn" aria-label="이전 쪽" onClick={() => onChange(page - 1)} disabled={page === 0}>
        <ChevronLeft size={40} strokeWidth={3} aria-hidden="true" />
      </button>
      <span className="bus-pager-nums">
        {Array.from({ length: count }, (_, i) => (
          <button key={i} type="button" className="bus-pager-num" aria-label={`${i + 1}쪽`}
            aria-current={i === page ? "page" : undefined} onClick={() => onChange(i)}>
            {i + 1}
          </button>
        ))}
      </span>
      <button type="button" className="bus-pager-btn" aria-label="다음 쪽" onClick={() => onChange(page + 1)} disabled={page >= last}>
        <ChevronRight size={40} strokeWidth={3} aria-hidden="true" />
      </button>
      <button type="button" className="bus-pager-btn" aria-label="마지막 쪽" onClick={() => onChange(last)} disabled={page >= last}>
        <ChevronsRight size={40} strokeWidth={3} aria-hidden="true" />
      </button>
    </nav>
  );
}

/** 도착지 검색 화면 자판. 실제 키보드로 입력해도 같은 검색창에 들어간다. */
function SearchKeyboard({ onKey, onErase, onClear, onClose }: {
  onKey: (k: string) => void; onErase: () => void; onClear: () => void; onClose: () => void;
}) {
  return (
    <div className="bus-kb" role="group" aria-label="한글 자판">
      {KEY_ROWS.map((row, i) => (
        <div key={i} className="bus-kb-row">
          {row.map(k => (
            <button key={k} type="button" className="bus-kb-key" onClick={() => onKey(k)}>{k}</button>
          ))}
          {i === 2 && (
            <button type="button" className="bus-kb-key bus-kb-key--wide" onClick={onErase} aria-label="한 글자 지우기">
              <Delete size={40} strokeWidth={2.5} aria-hidden="true" />
              지우기
            </button>
          )}
        </div>
      ))}
      <div className="bus-kb-row">
        <button type="button" className="bus-kb-key bus-kb-key--wide" onClick={onClear}>모두 지우기</button>
        <button type="button" className="bus-kb-key bus-kb-key--close" onClick={onClose}>
          <Keyboard size={40} strokeWidth={2.5} aria-hidden="true" />
          자판 닫기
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
      <h2 id="bus-seatpop-title" className="bus-seatpop-title">{anchor.num}번 좌석</h2>
      <p id="bus-seatpop-desc" className="bus-sr-only">
        {current ? "다른 구분을 누르면 바뀌고, 취소를 누르면 좌석 선택이 풀립니다." : "승객 구분을 고르세요."}
      </p>
      {PASSENGER_TYPES.map(type => (
        <button key={type} type="button" className="bus-seatpop-btn" aria-pressed={current === type}
          data-autofocus={(current ?? "adult") === type ? "" : undefined} onClick={() => onPick(type)}>
          {current === type && <Check size={40} strokeWidth={3.5} aria-hidden="true" />}
          {PASSENGER_LABEL[type]}
        </button>
      ))}
      <button type="button" className="bus-seatpop-btn bus-seatpop-btn--cancel" onClick={onCancelSeat}
        aria-label={current ? `취소 (${anchor.num}번 좌석 선택 풀기)` : "취소"}>
        <X size={40} strokeWidth={3} aria-hidden="true" />
        취소
      </button>
    </BusDialog>
  );
}

// ═══════════════════════════════════════════════════
// MAIN
// ═══════════════════════════════════════════════════
export default function BusPage() {
  const navigate = useNavigate();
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
  const [region, setRegion]     = useState<Region>("전체");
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
  const destList = DESTINATIONS.filter(d =>
    (region === "전체" || d.region === region) && (initial === null || d.initial === initial) && matchesSearch(d.name, query));
  const filtersOn = region !== "전체" || initial !== null || query !== "";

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
    setRegion("전체"); setInitial(null); setQuery(""); setKbOpen(false);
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
    if (r === "전체") setInitial(null);
  }
  function toggleInitial(c: string) {
    setInitial(prev => (prev === c ? null : c));
    setQuery("");
  }
  function changeQuery(next: string) {
    setQuery(next);
    if (next) { setRegion("전체"); setInitial(null); }
  }
  function clearDestFilters() {
    setRegion("전체"); setInitial(null); setQuery("");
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

  let content: ReactNode = null;

  // ── 사진 1. 첫 화면 ───────────────────────────────
  if (view === "home") {
    content = (
      <>
        <h1 ref={titleRef} tabIndex={-1} className="bus-sr-only">전주 고속버스터미널 승차권 발권기 연습</h1>
        <p className="bus-home-band">[현금 · 카드 겸용 / 환불]</p>
        <div className="bus-home-status">
          <p className="bus-home-place">
            <MapPin size={44} strokeWidth={2.5} aria-hidden="true" />
            <span className="bus-home-place-name">{DEPARTURE}</span>
          </p>
          <div className="bus-home-clock">
            <p className="bus-home-date">{today} {weekdayLong(today)}</p>
            <p className="bus-home-time">
              <span className="bus-home-time-label">현재<br />시간</span>
              <strong>{formatClock(now)}</strong>
            </p>
          </div>
        </div>
        <main className="bus-home-menu">
          <button type="button" className="bus-home-btn bus-home-btn--buy" onClick={() => go("date")}>
            승차권 구매
          </button>
          <button type="button" className="bus-home-btn bus-home-btn--off" disabled>
            <span>예매한 승차권</span>
          </button>
          <button type="button" className="bus-home-btn bus-home-btn--off" disabled>
            <span>승차권 환불</span>
          </button>
          <p className="bus-home-note">※ 연습용 화면입니다. 실제 예매·결제는 진행되지 않습니다.</p>
        </main>
        <div className="bus-home-lang">
          <div className="bus-lang-row" role="group" aria-label="화면 언어">
            <button type="button" className="bus-lang is-on" aria-pressed="true">
              <Check size={30} strokeWidth={3.5} aria-hidden="true" />
              한국어
            </button>
            <button type="button" className="bus-lang" disabled>English</button>
            <button type="button" className="bus-lang" disabled>中國語</button>
            <button type="button" className="bus-lang" disabled>日本語</button>
          </div>
        </div>
      </>
    );
  }

  // ── 사진 2. 출발일 확인 · 도착지 ────────────────────
  else if (view === "date") {
    content = (
      <>
        <TitleBar titleRef={titleRef}>도착지를 선택하세요.</TitleBar>
        <main className="bus-body bus-date">
          <p className="bus-date-label">
            <CalendarDays size={44} strokeWidth={2.5} aria-hidden="true" />
            출발일
          </p>
          <DateRow date={date} today={today} maxDate={maxDate} onChange={changeDate} onOpenCalendar={openCalendar} />
          <p className="bus-date-help">{date === today ? "오늘 날짜입니다." : "지난 날짜는 고를 수 없습니다."}</p>

          <div className="bus-route">
            <div className="bus-route-box">
              <span className="bus-route-label">
                <MapPin size={34} strokeWidth={2.5} aria-hidden="true" />
                출발지
              </span>
              <span className="bus-route-value">{DEPARTURE}</span>
            </div>
            <ArrowRight className="bus-route-arrow" size={56} strokeWidth={3} aria-hidden="true" />
            <button type="button" className={dest ? "bus-route-box bus-route-box--to is-set" : "bus-route-box bus-route-box--to"}
              onClick={() => go("dest")}>
              <span className="bus-route-label">
                <MapPin className="bus-pin-green" size={34} strokeWidth={2.5} aria-hidden="true" />
                도착지
              </span>
              <span className="bus-route-value">{dest ? dest.name : "도착지 선택"}</span>
            </button>
          </div>

          <p className="bus-date-notice">
            <strong>연습용 화면</strong>입니다.<br />실제 예매·결제는 진행되지 않습니다.
          </p>
          <p className="bus-date-rule">
            ※ 출발 <strong>1분</strong> 전부터는 발권되지 않습니다.<br />다음 출발 차량을 이용해 주세요.
          </p>
        </main>
        <BottomBar>
          <HomeKey onClick={requestHome} />
          <button type="button" className="bus-key bus-key--go" onClick={() => go("trips")} disabled={!dest}>
            조회하기
          </button>
        </BottomBar>
      </>
    );
  }

  // ── 사진 3. 도착지 목록 ────────────────────────────
  else if (view === "dest") {
    content = (
      <>
        <TitleBar titleRef={titleRef}>도착지를 선택하세요.</TitleBar>
        <main className="bus-body bus-dest">
          <div className={kbOpen ? "bus-search is-active" : "bus-search"}>
            <input ref={searchRef} className="bus-search-input" type="text" inputMode="none" autoComplete="off"
              value={query} placeholder="도착지 터미널명 선택" aria-label="도착지 터미널명 검색"
              onChange={e => changeQuery(e.target.value)}
              onFocus={() => setKbOpen(true)} onClick={() => setKbOpen(true)}
              onKeyDown={e => { if (e.key === "Escape") setKbOpen(false); }} />
            {query ? (
              <button type="button" className="bus-search-clear" aria-label="검색어 지우기" onClick={() => setQuery("")}>
                <X size={40} strokeWidth={3} aria-hidden="true" />
              </button>
            ) : (
              <Search className="bus-search-icon" size={44} strokeWidth={2.5} aria-hidden="true" />
            )}
          </div>

          <div className="bus-dest-cols">
            <div className="bus-region-list" role="group" aria-label="지역">
              {REGIONS.map(r => (
                <button key={r} type="button" className="bus-region-btn" aria-pressed={region === r && query === ""}
                  onClick={() => chooseRegion(r)}>
                  {r}
                </button>
              ))}
            </div>
            <div className="bus-initial-list" role="group" aria-label="도착지 첫 글자">
              {INITIALS.map(c => (
                <button key={c} type="button" className="bus-initial-btn" aria-pressed={initial === c}
                  aria-label={`첫 글자 ${c}`} onClick={() => toggleInitial(c)}>
                  {c}
                </button>
              ))}
            </div>
            <div className="bus-dest-area">
              {query && <p className="bus-dest-result" role="status">‘{query}’ 검색 결과 {destList.length}곳</p>}
              {destList.length > 0 ? (
                <div className="bus-dest-grid">
                  {destList.map(d => (
                    <button key={d.id} type="button" className="bus-dest-btn" aria-pressed={d.id === destId}
                      onClick={() => chooseDest(d.id)}>
                      <span className="bus-dest-badge" aria-hidden="true">고속</span>
                      <span className="bus-dest-name">{d.name}</span>
                      {d.id === destId && <Check className="bus-dest-check" size={34} strokeWidth={3.5} aria-hidden="true" />}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="bus-empty" role="status">
                  <p>찾는 도착지가 없습니다.</p>
                  <button type="button" className="bus-empty-btn" onClick={clearDestFilters}>
                    <RotateCcw size={36} strokeWidth={2.5} aria-hidden="true" />
                    검색 조건 지우기
                  </button>
                </div>
              )}
              {filtersOn && destList.length > 0 && (
                <button type="button" className="bus-filter-reset" onClick={clearDestFilters}>
                  <RotateCcw size={32} strokeWidth={2.5} aria-hidden="true" />
                  전체 도착지 보기
                </button>
              )}
              <p className="bus-small">연습용 목적지입니다. 실제 운행 노선과 다를 수 있습니다.</p>
            </div>
          </div>

          {kbOpen && (
            <SearchKeyboard
              onKey={k => changeQuery(typeJamo(query, k))}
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
        <TitleBar titleRef={titleRef} sub={<>출발 <strong>1분</strong> 전부터는 발권되지 않습니다.</>}>
          출발시간을 선택하세요.
        </TitleBar>
        <main className="bus-body bus-trips">
          <p className="bus-trips-route">
            {DEPARTURE}
            <ArrowRight className="bus-trips-arrow" size={44} strokeWidth={3} aria-hidden="true" />
            <span className="bus-sr-only">에서 </span>
            {dest.name}
          </p>
          <DateRow date={date} today={today} maxDate={maxDate} onChange={changeDate}
            onOpenCalendar={openCalendar} compact />

          <div className="bus-trips-main">
            <div className="bus-band-list" role="group" aria-label="출발 시간대">
              <button type="button" className="bus-band-btn" aria-pressed={activeBand === null} onClick={() => chooseBand(null)}>
                전체
              </button>
              {TIME_BANDS.map(h => {
                const label = `${String(h).padStart(2, "0")}:00`;
                return (
                  <button key={h} type="button" className="bus-band-btn" aria-pressed={activeBand === h}
                    aria-label={`${label} 이후 출발`} disabled={noBus || bandDisabled(h)} onClick={() => chooseBand(h)}>
                    {label}
                  </button>
                );
              })}
            </div>

            <div className="bus-trip-table">
              <div className="bus-trip-head" aria-hidden="true">
                <span />
                <span>출발시간</span>
                <span>회사/소요/요금</span>
                <span>등급</span>
                <span>잔여석</span>
                <span />
              </div>
              {noBus ? (
                <div className="bus-trip-empty" role="status">
                  <p className="bus-trip-empty-title">
                    {date === today ? "오늘은 더 발권할 수 있는 버스가 없습니다." : "이 날짜에는 버스가 없습니다."}
                  </p>
                  <p className="bus-trip-empty-desc">‘다음날’을 눌러 다른 날짜의 시간을 확인해 주세요.</p>
                  <button type="button" className="bus-next-day-btn" onClick={() => changeDate(addDays(date, 1))}
                    disabled={date >= maxDate}>
                    다음날 시간 보기
                    <ChevronRight size={44} strokeWidth={3} aria-hidden="true" />
                  </button>
                </div>
              ) : (
                <ul className="bus-trip-list" aria-label="출발시간 목록">
                  {pageTrips.map(t => {
                    const soldOut = t.seatsLeft === 0;
                    const selected = t.key === tripKey;
                    const label = soldOut
                      ? `${t.time} 출발, ${BUS_COMPANY}, ${t.grade}, 매진, 고를 수 없음`
                      : `${t.time} 출발, ${BUS_COMPANY}, 평균 ${dest.duration} 소요, ${t.grade}, 잔여석 ${t.seatsLeft}석, 어른 1명 연습용 요금 ${formatWon(t.fare.adult)}`;
                    return (
                      <li key={t.key}>
                        <button type="button" className={selected ? "bus-trip-row is-selected" : "bus-trip-row"}
                          disabled={soldOut} aria-pressed={soldOut ? undefined : selected} aria-label={label}
                          onClick={() => chooseTrip(t)}>
                          <span className="bus-trip-mark">
                            {selected && <Check size={36} strokeWidth={3.5} aria-hidden="true" />}
                          </span>
                          <span className="bus-trip-time">{t.time}</span>
                          <span className="bus-trip-co">
                            <span className="bus-trip-co-name">{BUS_COMPANY}</span>
                            <span className="bus-trip-co-time">평균 {dest.duration} 소요</span>
                            <span className="bus-trip-co-fare">어른 {formatWon(t.fare.adult)}</span>
                          </span>
                          <span className="bus-trip-grade">{t.grade}</span>
                          <span className="bus-trip-seats">
                            {soldOut
                              ? <span className="bus-trip-soldout"><Ban size={30} strokeWidth={3} aria-hidden="true" />매진</span>
                              : `${t.seatsLeft}석`}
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
          <p className="bus-small bus-small--center">※ 연습용 시간표입니다. 실제 운행 정보와 다릅니다.</p>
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
        ? `${num}번 좌석, 판매된 좌석`
        : chosen
          ? `${num}번 좌석, ${PASSENGER_LABEL[chosen.type]} 선택됨`
          : `${num}번 좌석, 선택 가능`;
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
        <TitleBar titleRef={titleRef}>좌석을 선택하세요.</TitleBar>
        <main className="bus-body bus-seats">
          <section ref={seatMapRef} className="bus-seatmap" aria-label={`${trip.grade} ${trip.totalSeats}석 연습용 좌석도`}>
            <p className="bus-seatmap-tab">
              <span className="bus-seatmap-dest">{dest.name}</span>
              <span className="bus-seatmap-time"><span className="bus-sr-only">출발 </span>{trip.time}</span>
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
                <span className="bus-driver-label">운전석</span>
              </span>
              <span className="bus-door">
                <svg className="bus-door-arrow" viewBox="0 0 224 160" width="224" height="160" focusable="false">
                  <path d="M224 14 H96 A66 66 0 0 0 30 80 V146" />
                  <path d="M12 126 L30 148 L48 126" />
                </svg>
                <span className="bus-door-label">출입문</span>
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

          <aside className="bus-seatinfo" aria-label="선택 정보">
            <p className="bus-seatinfo-route">
              <span className="bus-nowrap">
                {DEPARTURE}
                <ArrowRight className="bus-seatinfo-arrow" size={40} strokeWidth={3} aria-hidden="true" />
              </span>
              <span className="bus-sr-only">에서 </span>{dest.name}
            </p>
            <ul className="bus-legend" aria-label="좌석 표시">
              <li><Chair state="free" width={64} height={73} /><span>선택 가능<br />좌석</span></li>
              <li><Chair state="taken" width={64} height={73} /><span>판매된<br />좌석</span></li>
              <li><Chair state="chosen" width={64} height={73} /><span>선택된<br />좌석</span></li>
            </ul>

            <div className="bus-seatinfo-sel" aria-live="polite">
              {seats.length === 0 ? (
                <>
                  <p className="bus-seatinfo-hint">
                    <ChevronsLeft className="bus-seatinfo-chev" size={112} strokeWidth={3.5} aria-hidden="true" />
                    <span>좌석을<br />선택하세요.</span>
                  </p>
                  <p className="bus-seatinfo-limit">승차권 1회 최대 발권 매수는 {MAX_SEATS}매입니다.</p>
                </>
              ) : (
                <>
                  <table className="bus-fare-table">
                    <caption className="bus-sr-only">승객 구분별 매수와 금액</caption>
                    <thead className="bus-sr-only">
                      <tr><th scope="col">승객 구분과 1매 요금</th><th scope="col">매수</th><th scope="col">금액</th></tr>
                    </thead>
                    {groups.map(g => (
                      <tbody key={g.type} className="bus-fare-group">
                        <tr>
                          <th scope="row">
                            <span className="bus-fare-type">{PASSENGER_LABEL[g.type]}</span>
                            <span className="bus-fare-unit">{formatWon(trip.fare[g.type])}</span>
                          </th>
                          <td className="bus-fare-count">{g.count}매</td>
                          <td className="bus-fare-sum">{formatWon(g.count * trip.fare[g.type])}</td>
                        </tr>
                        <tr>
                          <td className="bus-fare-seats" colSpan={3}>
                            좌석 {seats.filter(s => s.type === g.type).map(s => s.num).join(", ")}번
                          </td>
                        </tr>
                      </tbody>
                    ))}
                  </table>
                  <p className="bus-seatinfo-label">총 {seats.length}매 선택 (최대 {MAX_SEATS}매)</p>
                  <p className="bus-seatinfo-limit">고른 좌석을 다시 누르면 바꾸거나 취소할 수 있습니다.</p>
                </>
              )}
            </div>

            <div className="bus-total">
              <span>총 결제 금액</span>
              <strong>{formatWon(total)}</strong>
            </div>
          </aside>
          <p className="bus-seatmap-note">※ {trip.grade} {trip.totalSeats}석 연습용 좌석도입니다. 실제 버스와 다를 수 있습니다.</p>
        </main>
        <BottomBar>
          <HomeKey onClick={requestHome} />
          <PrevKey onClick={() => go("trips")} />
          <button type="button" className="bus-key bus-key--go" onClick={finishSeats} disabled={seats.length === 0}>
            선택완료
          </button>
        </BottomBar>
      </>
    );
  }

  // ── 사진 8. 결제 (카드 넣기) ────────────────────────
  else if (view === "pay" && dest && trip) {
    content = (
      <>
        <TitleBar titleRef={titleRef}>{paying ? "결제 중입니다." : "IC카드를 투입해 주세요."}</TitleBar>
        <main className="bus-body bus-pay">
          <section className="bus-pay-summary" aria-label="구매 내용">
            <p className="bus-pay-when">{formatKioskDate(date)} {trip.time}</p>
            <div className="bus-pay-detail">
              <div className="bus-pay-route">
                <p className="bus-pay-stop"><span className="bus-pay-badge">출발</span><span className="bus-pay-place">{DEPARTURE}</span></p>
                <p className="bus-pay-duration">평균 {dest.duration} 소요</p>
                <p className="bus-pay-stop"><span className="bus-pay-badge">도착</span><span className="bus-pay-place">{dest.name}</span></p>
              </div>
              <dl className="bus-pay-info">
                <div><dt>버스회사</dt><dd>{BUS_COMPANY}</dd></div>
                <div><dt>버스등급</dt><dd>{trip.grade}</dd></div>
                <div><dt>좌석번호</dt><dd>{seats.map(s => s.num).join(", ")}</dd></div>
                <div>
                  <dt>티켓수량</dt>
                  <dd>{seats.length} ({groups.map(g => `${PASSENGER_LABEL[g.type]} ${g.count}매`).join(", ")})</dd>
                </div>
              </dl>
            </div>
            <p className="bus-pay-amount"><span>결제금액</span><strong>{formatWon(total)}</strong></p>
            <p className="bus-pay-small">※ 소요시간은 교통상황에 따라 달라질 수 있습니다.</p>
          </section>

          <section className={paying ? "bus-pay-machine is-paying" : "bus-pay-machine"} aria-label="결제 장치 그림">
            <div className="bus-slot bus-slot--cash">
              <div className="bus-bill" aria-hidden="true">
                <span className="bus-bill-mouth" />
                <span className="bus-bill-note"><Banknote size={48} strokeWidth={2} /></span>
              </div>
              <p className="bus-slot-name">지폐 넣는 곳</p>
              <p className="bus-slot-off">이번 연습에서는<br />쓰지 않습니다</p>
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
              <p className="bus-slot-name">카드 넣는 곳</p>
              <button type="button" className={paying ? "bus-card-btn is-busy" : "bus-card-btn"} onClick={insertCard}
                disabled={paying}>
                {paying
                  ? <><LoaderCircle className="bus-spin" size={44} strokeWidth={2.5} aria-hidden="true" />결제 중…</>
                  : <><CreditCard size={44} strokeWidth={2.5} aria-hidden="true" />카드 넣기</>}
              </button>
            </div>
          </section>

          <div className="bus-pay-guide" aria-live="polite">
            <p className="bus-pay-guide-main">{paying ? "잠시만 기다려 주세요." : "카드를 넣어 주세요."}</p>
            <p className="bus-pay-guide-sub">
              {paying ? "결제가 끝나면 승차권이 나옵니다." : "이번 연습은 카드 결제로 진행합니다."}
            </p>
            <p className="bus-pay-alert">※ 키오스크 연습용입니다. 실제로 결제되지 않습니다.</p>
          </div>
        </main>
        <BottomBar>
          <button type="button" className="bus-key bus-key--wide" onClick={requestCancelPay} disabled={paying}>
            결제취소
          </button>
        </BottomBar>
      </>
    );
  }

  // ── 사진 9. 승차권 발권 → (교육용 추가) 승차권 받기 ─────
  else if (view === "issue" && dest && trip) {
    content = (
      <>
        <TitleBar titleRef={titleRef}>{printed ? "승차권을 받아 주세요." : "승차권을 발권 중입니다."}</TitleBar>
        <main className="bus-body bus-issue">
          <section className="bus-issue-panel" aria-label="승차권 발권">
            <p className="bus-issue-band">승차권발권</p>
            <div className={printed ? "bus-issue-visual is-printed" : "bus-issue-visual"} aria-hidden="true">
              <div className="bus-mini-kiosk">
                <span className="bus-mini-screen" />
                <span className="bus-mini-slots"><i /><i /><i /></span>
                <span className="bus-mini-out"><i /></span>
              </div>
              <div className="bus-printer">
                <div className="bus-printer-body"><span className="bus-printer-mouth" /></div>
                <span className="bus-printer-paper"><Ticket size={40} strokeWidth={2.5} />승차권</span>
                <span className="bus-printer-label">승차권 나오는 곳</span>
              </div>
            </div>
          </section>

          <div ref={issueListRef} className="bus-issue-scroll" tabIndex={0} role="region" aria-label="발권 상태 목록">
            <table className="bus-issue-table">
              <caption className="bus-sr-only">발권 상태</caption>
              <thead>
                <tr><th scope="col">승차권 종류</th><th scope="col">요금</th><th scope="col">좌석</th><th scope="col">발권상태</th></tr>
              </thead>
              <tbody>
                {seats.map((s, i) => (
                  <tr key={s.num}>
                    <td>{PASSENGER_LABEL[s.type]}</td>
                    <td>{formatWon(trip.fare[s.type])}</td>
                    <td>{s.num}</td>
                    <td>
                      {i < issued
                        ? <span className="bus-issue-state is-done"><Check size={36} strokeWidth={3.5} aria-hidden="true" />발권완료</span>
                        : <span className="bus-issue-state"><LoaderCircle className="bus-spin" size={36} strokeWidth={2.5} aria-hidden="true" />발권중</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="bus-issue-count" role="status">발권 완료 {Math.min(issued, seats.length)}매 / 전체 {seats.length}매</p>

          {printed ? (
            <button ref={takeRef} type="button" className="bus-take-btn" onClick={takeTickets}>
              <Ticket size={52} strokeWidth={2.5} aria-hidden="true" />
              승차권 받기
            </button>
          ) : (
            <p className="bus-small bus-small--center">승차권이 다 나올 때까지 기다려 주세요.</p>
          )}
          <p className="bus-pay-alert">※ 키오스크 연습용입니다. 실제로 승차권이 발권되지 않습니다.</p>
        </main>
      </>
    );
  }

  // ── (교육용 추가) 연습 완료 ──────────────────────────
  else if (view === "done" && dest && trip) {
    content = (
      <>
        <TitleBar titleRef={titleRef}>승차권 구매 연습을 마쳤어요!</TitleBar>
        <main className="bus-body bus-done">
          <div className="bus-done-msg">
            <CircleCheckBig className="bus-done-icon" size={104} strokeWidth={2.5} aria-hidden="true" />
            <p className="bus-done-main">카드와 승차권을 꼭 챙겨 주세요.</p>
            <p className="bus-done-sub">
              받은 승차권 {seats.length}장{seats.length > 4 && " · 위아래로 밀어 모두 볼 수 있어요"}
            </p>
          </div>
          <ul className="bus-tickets" aria-label={`받은 승차권 ${seats.length}장`} tabIndex={0}>
            {seats.map(s => (
              <li key={s.num} className="bus-ticket">
                <p className="bus-ticket-head">
                  <Ticket size={36} strokeWidth={2.5} aria-hidden="true" />
                  연습용 · 실제 탑승 불가
                </p>
                <p className="bus-ticket-route">{DEPARTURE} → {dest.name}</p>
                <dl className="bus-ticket-info">
                  <div><dt>출발</dt><dd>{formatKioskDate(date)} {trip.time}</dd></div>
                  <div><dt>버스</dt><dd>{BUS_COMPANY} · {trip.grade}</dd></div>
                  <div><dt>좌석</dt><dd>{s.num}번</dd></div>
                  <div><dt>승객</dt><dd>{PASSENGER_LABEL[s.type]} {formatWon(trip.fare[s.type])}</dd></div>
                </dl>
              </li>
            ))}
          </ul>
          <p className="bus-note">연습이라 실제 결제나 예매는 이루어지지 않았습니다.</p>
        </main>
        <BottomBar>
          <button type="button" className="bus-key bus-key--main" onClick={goKioskHome}>
            <RotateCcw size={44} strokeWidth={2.5} aria-hidden="true" />
            다시 연습하기
          </button>
          <button type="button" className="bus-key bus-key--prev" onClick={() => navigate("/")}>
            <LayoutGrid size={44} strokeWidth={2.5} aria-hidden="true" />
            전체 메뉴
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
          <h2 id="bus-dlg-title" className="bus-dialog-title">처음 화면으로 갈까요?</h2>
          <p id="bus-dlg-desc" className="bus-dialog-desc">지금까지 고른 날짜·도착지·좌석이 모두 지워집니다.</p>
          <div className="bus-dialog-actions">
            <button type="button" className="bus-dialog-btn" data-autofocus="" onClick={() => setDialog(null)}>
              계속 고르기
            </button>
            <button type="button" className="bus-dialog-btn bus-dialog-btn--main" onClick={goKioskHome}>
              <House size={44} strokeWidth={2.5} aria-hidden="true" />
              처음으로
            </button>
          </div>
        </BusDialog>
      )}
      {dialog === "cancelPay" && (
        <BusDialog role="alertdialog" labelledBy="bus-dlg-title" describedBy="bus-dlg-desc"
          onCancel={() => setDialog(null)} className="bus-dialog">
          <h2 id="bus-dlg-title" className="bus-dialog-title">결제를 취소할까요?</h2>
          <p id="bus-dlg-desc" className="bus-dialog-desc">고른 좌석이 모두 지워지고 처음 화면으로 돌아갑니다.</p>
          <div className="bus-dialog-actions">
            <button type="button" className="bus-dialog-btn" data-autofocus="" onClick={() => setDialog(null)}>
              계속 결제하기
            </button>
            <button type="button" className="bus-dialog-btn bus-dialog-btn--main" onClick={goKioskHome}>
              결제취소
            </button>
          </div>
        </BusDialog>
      )}
      {dialog === "limit" && (
        <BusDialog role="alertdialog" labelledBy="bus-dlg-title" describedBy="bus-dlg-desc"
          onCancel={() => setDialog(null)} className="bus-dialog">
          <h2 id="bus-dlg-title" className="bus-dialog-title">한 번에 {MAX_SEATS}매까지 고를 수 있습니다</h2>
          <p id="bus-dlg-desc" className="bus-dialog-desc">
            승차권 1회 최대 발권 매수는 {MAX_SEATS}매입니다.<br />
            다른 좌석을 고르려면 이미 고른 좌석을 눌러 ‘취소’를 누르세요.
          </p>
          <div className="bus-dialog-actions">
            <button type="button" className="bus-dialog-btn bus-dialog-btn--main" onClick={() => setDialog(null)}>
              확인
            </button>
          </div>
        </BusDialog>
      )}
      {dialog === "closed" && (
        <BusDialog role="alertdialog" labelledBy="bus-dlg-title" describedBy="bus-dlg-desc"
          onCancel={backToTrips} className="bus-dialog">
          <h2 id="bus-dlg-title" className="bus-dialog-title">발권할 수 없는 버스입니다</h2>
          <p id="bus-dlg-desc" className="bus-dialog-desc">
            출발 1분 전부터는 발권되지 않습니다.<br />다른 출발시간을 선택해 주세요.
          </p>
          <div className="bus-dialog-actions">
            <button type="button" className="bus-dialog-btn bus-dialog-btn--main" onClick={backToTrips}>
              확인
            </button>
          </div>
        </BusDialog>
      )}
    </>
  );

  return (
    <div ref={pageRef} className={`bus-page bus-page--${view}`} onClickCapture={blockEarlyTap}>
      {content}
      {overlays}
    </div>
  );
}

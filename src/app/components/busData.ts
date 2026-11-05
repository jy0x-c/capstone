// 전주 고속버스터미널 승차권 구매 연습용 데이터.
// 도착지·출발시간·소요시간·요금·남은 좌석은 모두 연습용으로 만든 값이다. 실제 운행 노선·시간표·요금이 아니다.
// 화면에 쓰는 이름(지역 탭, 승객 구분 '어린이/초등', 표 머리글, 회사명)은 같은 계열 체험 사이트(광주 유·스퀘어)에서 확인한 것을 따른다.

import { firstInitial } from "./busHangul";

export const DEPARTURE = "전주";
/** 좌석도는 28석 우등 한 가지로 통일한다. 운행 목록의 등급도 이와 맞춘다. */
export const BUS_GRADE = "우등";
/** 체험 사이트 운행 목록에 쓰인 회사명. 시간표·요금·잔여석은 이 회사의 실제 정보가 아니라 연습용 값이다. */
export const BUS_COMPANY = "금호고속";
/** 승차권 1회 최대 발권 매수 (참고 화면의 안내 문구: 10매) */
export const MAX_SEATS = 10;
/** 오늘부터 며칠 뒤까지 날짜를 고를 수 있는지 (연습용 범위) */
export const MAX_DAYS_AHEAD = 30;
/** 출발시간 표 한 쪽에 보이는 줄 수 (사진처럼 9줄) */
export const TRIPS_PER_PAGE = 9;
/** 출발 1분 전부터는 발권하지 않는다 (사진 2·4의 안내 문구) */
export const SALE_CUTOFF_MS = 60_000;
/** 출발시간 화면 왼쪽 시간대 단추 (00:00부터 2시간 간격) */
export const TIME_BANDS = [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22];

export type PassengerType = "adult" | "child";
export const PASSENGER_TYPES: PassengerType[] = ["adult", "child"];
export const PASSENGER_LABEL: Record<PassengerType, string> = { adult: "어른", child: "어린이/초등" };

export const REGIONS = ["전체", "서울", "인천/경기", "대전/세종", "광주/전남", "대구/경북", "부산/경남"] as const;
export type Region = (typeof REGIONS)[number];

/** 도착지 목록 옆 첫 글자(초성) 단추 */
export const INITIALS = ["ㄱ", "ㄴ", "ㄷ", "ㄹ", "ㅁ", "ㅂ", "ㅅ", "ㅇ", "ㅈ", "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ"];

export interface Destination {
  id: string;
  name: string;
  region: Exclude<Region, "전체">;
  /** 이름 첫 글자의 초성 */
  initial: string;
  /** 평균 소요시간 (연습용) */
  duration: string;
  /** 1명 요금 (연습용) */
  fare: Record<PassengerType, number>;
  /** 출발시간 (24시간제, 연습용) */
  times: string[];
}

type DestinationInput = Omit<Destination, "initial">;

/** 연습용 목적지. 가나다순으로 둔다. */
const DESTINATION_LIST: DestinationInput[] = [
  {
    id: "gwangju", name: "광주(유·스퀘어)", region: "광주/전남", duration: "1시간 30분",
    fare: { adult: 10000, child: 5000 },
    times: ["06:30", "07:40", "09:00", "10:20", "11:40", "13:00", "14:20", "15:40", "16:20", "17:30", "18:30", "19:50", "21:00"],
  },
  {
    id: "daejeon", name: "대전복합", region: "대전/세종", duration: "1시간 30분",
    fare: { adult: 9000, child: 4500 },
    times: ["07:00", "09:00", "11:00", "13:00", "15:00", "17:00", "19:00"],
  },
  {
    id: "dongdaegu", name: "동대구", region: "대구/경북", duration: "2시간 50분",
    fare: { adult: 17000, child: 8500 },
    times: ["08:00", "12:00", "16:00", "19:30"],
  },
  {
    id: "dongseoul", name: "동서울", region: "서울", duration: "3시간 10분",
    fare: { adult: 20000, child: 10000 },
    times: ["07:10", "09:40", "12:10", "14:40", "17:10", "19:40"],
  },
  {
    id: "busan", name: "부산", region: "부산/경남", duration: "3시간 40분",
    fare: { adult: 25000, child: 12500 },
    times: ["08:30", "13:30", "17:30"],
  },
  {
    id: "seongnam", name: "성남", region: "인천/경기", duration: "2시간 50분",
    fare: { adult: 19000, child: 9500 },
    times: ["06:50", "10:50", "14:50", "18:50"],
  },
  {
    id: "central", name: "센트럴시티(서울)", region: "서울", duration: "2시간 50분",
    fare: { adult: 18000, child: 9000 },
    times: [
      "05:30", "06:30", "07:30", "08:30", "09:30", "10:30", "11:30", "12:30", "13:30", "14:30",
      "15:30", "16:30", "17:30", "18:30", "19:30", "20:30", "21:30", "22:30", "23:30",
    ],
  },
  {
    id: "incheon", name: "인천", region: "인천/경기", duration: "3시간",
    fare: { adult: 20000, child: 10000 },
    times: ["07:20", "10:20", "13:20", "16:20", "19:20"],
  },
];

export const DESTINATIONS: Destination[] = DESTINATION_LIST.map(d => ({ ...d, initial: firstInitial(d.name) }));

// ═══════════════════════════════════════════════════
// 좌석 배치 (전주 발권 안내 사진의 28석 우등)
// 1~24번: 한 줄에 왼쪽 2석 · 통로 · 오른쪽 1석 (8줄)
// 25~28번: 맨 뒷줄 4석 (27번이 통로 자리)
// ═══════════════════════════════════════════════════
export const SEAT_ROWS: [number, number, number][] = Array.from({ length: 8 }, (_, r) => [3 * r + 1, 3 * r + 2, 3 * r + 3]);
export const BACK_ROW = [25, 26, 27, 28];
/** 좌석도에 그려지는 좌석 번호 전체 (1~28). 전체 좌석 수·판매 좌석·잔여석은 모두 이 목록에서 나온다. */
export const SEAT_NUMBERS: number[] = [...SEAT_ROWS.flat(), ...BACK_ROW];
export const TOTAL_SEATS = SEAT_NUMBERS.length;

// ═══════════════════════════════════════════════════
// 운행 (연습용)
// ═══════════════════════════════════════════════════
export interface Trip {
  key: string;
  time: string;
  /** 이미 팔린 좌석 번호 */
  occupied: ReadonlySet<number>;
  /** 남은 좌석 = 전체 좌석 - 팔린 좌석. 좌석도와 목록 숫자가 항상 같다. */
  seatsLeft: number;
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** 같은 입력이면 늘 같은 값을 내는 난수 (mulberry32) */
function seededRandom(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 도착지·날짜별 연습용 운행 목록. 같은 날짜·도착지면 늘 같은 좌석 상태가 나온다.
 * 하루에 한 편은 매진으로 두어 '매진' 표시를 연습할 수 있게 한다.
 */
export function buildTrips(dest: Destination, date: string): Trip[] {
  const soldOutIndex = hash(`${dest.id}|${date}|soldout`) % dest.times.length;
  return dest.times.map((time, i) => {
    const key = `${dest.id}|${date}|${time}`;
    let occupied: Set<number>;
    if (i === soldOutIndex) {
      occupied = new Set(SEAT_NUMBERS);
    } else {
      const rand = seededRandom(hash(key));
      const count = 6 + Math.floor(rand() * 15); // 28석 중 6~20석이 이미 팔림 (8~22석 남음)
      const pool = [...SEAT_NUMBERS];
      for (let j = pool.length - 1; j > 0; j--) {
        const k = Math.floor(rand() * (j + 1));
        [pool[j], pool[k]] = [pool[k], pool[j]];
      }
      occupied = new Set(pool.slice(0, count));
    }
    return { key, time, occupied, seatsLeft: TOTAL_SEATS - occupied.size };
  });
}

// ═══════════════════════════════════════════════════
// 날짜 (기기 로컬 날짜 기준. toISOString()은 UTC라서 쓰지 않는다)
// ═══════════════════════════════════════════════════
const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/** 로컬 날짜를 "YYYY-MM-DD"로 */
export function toLocalISO(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function parseISO(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(iso: string, days: number): string {
  const d = parseISO(iso);
  d.setDate(d.getDate() + days);
  return toLocalISO(d);
}

/** "2026-11-05 (목)" — 발권기 화면과 같은 꼴 */
export function formatKioskDate(iso: string): string {
  return `${iso} (${WEEKDAYS[parseISO(iso).getDay()]})`;
}

/** "목요일" */
export function weekdayLong(iso: string): string {
  return `${WEEKDAYS[parseISO(iso).getDay()]}요일`;
}

/** "14:05" */
export function formatClock(d: Date): string {
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

export function hourOf(time: string): number {
  return Number(time.slice(0, 2));
}

/** 발권할 수 없는 운행인가: 이미 출발했거나 출발 1분 전이 지났다 */
export function isPastCutoff(date: string, time: string, now: Date): boolean {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  const departure = new Date(y, m - 1, d, hh, mm).getTime();
  return departure - now.getTime() <= SALE_CUTOFF_MS;
}

export function formatWon(n: number): string {
  return `${n.toLocaleString("ko-KR")}원`;
}

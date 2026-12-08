// 전주 고속버스터미널 승차권 구매 연습용 데이터.
// 도착지·출발시간·소요시간·요금·남은 좌석은 모두 연습용으로 만든 값이다. 실제 운행 노선·시간표·요금이 아니다.
// 화면에 쓰는 이름(지역 탭, 승객 구분 '어린이/초등', 표 머리글, 회사명)은 같은 계열 체험 사이트(광주 유·스퀘어)에서 확인한 것을 따른다.

import { firstInitial } from "./busHangul";

// 화면에 보이는 이름은 모두 번역 리소스(i18n/messages/bus.ts)에 있다. 여기 값은 언어와 무관한 ID다.
//   터미널 bus.terminal.<id> · 지역 bus.region.<id> · 회사 bus.company.<id> · 등급 bus.grade.<id> · 승객 bus.passenger.<id>

/** 출발 터미널(전주) ID */
export const DEPARTURE_ID = "jeonju";
/** 버스 등급 ID (excellent = 우등, premium = 프리미엄) */
export type BusGrade = "excellent" | "premium";
/** 체험 사이트 운행 목록에 쓰인 회사(금호고속)의 ID. 시간표·요금·잔여석은 이 회사의 실제 정보가 아니라 연습용 값이다. */
export const BUS_COMPANY_ID = "kumho";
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

/** 지역 탭 ID (all = 전체) */
export const REGIONS = [
  "all", "seoul", "incheonGyeonggi", "daejeonSejong", "gwangjuJeonnam", "daeguGyeongbuk", "busanGyeongnam",
] as const;
export type Region = (typeof REGIONS)[number];

/** 도착지 목록 옆 첫 글자(초성) 단추 — 한국어 화면 */
export const INITIALS = ["ㄱ", "ㄴ", "ㄷ", "ㄹ", "ㅁ", "ㅂ", "ㅅ", "ㅇ", "ㅈ", "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ"];
/** 같은 자리의 알파벳 첫 글자 단추 — 한국어가 아닌 화면. 두 글자씩 묶어 초성 단추와 비슷한 개수(13개)로 둔다. */
export const LATIN_INITIALS = ["AB", "CD", "EF", "GH", "IJ", "KL", "MN", "OP", "QR", "ST", "UV", "WX", "YZ"];

export interface Destination {
  id: string;
  /** 한국어 이름. 한국어 초성·자모 검색에만 쓴다(표시는 번역 키 bus.terminal.<id>). */
  name: string;
  /** 로마자 별칭(소문자). 첫 번째가 대표 표기이며 알파벳 첫 글자 단추의 기준이다. 한국어가 아닌 화면의 검색에 쓴다. */
  romanized: string[];
  region: Exclude<Region, "all">;
  /** 이름 첫 글자의 초성 */
  initial: string;
  /** 대표 로마자 표기의 첫 글자 (대문자) */
  latinInitial: string;
  /** 평균 소요시간, 분 (연습용) */
  durationMin: number;
  /** 1명 요금 (연습용) */
  fare: Record<PassengerType, number>;
  /** 프리미엄 1명 요금 (실제 운임이 아닌 연습용 값) */
  premiumFare: Record<PassengerType, number>;
  /** 출발시간 (24시간제, 연습용) */
  times: string[];
}

type DestinationInput = Omit<Destination, "initial" | "latinInitial">;

/** 연습용 목적지. 가나다순으로 둔다. */
const DESTINATION_LIST: DestinationInput[] = [
  {
    id: "gwangju", name: "광주(유·스퀘어)", region: "gwangjuJeonnam", durationMin: 90,
    romanized: ["gwangju", "kwangju", "u-square", "usquare", "kwanju", "guangzhou"],
    fare: { adult: 10000, child: 5000 },
    premiumFare: { adult: 15000, child: 7500 },
    times: ["06:30", "07:40", "09:00", "10:20", "11:40", "13:00", "14:20", "15:40", "16:20", "17:30", "18:30", "19:50", "21:00"],
  },
  {
    id: "daejeon", name: "대전복합", region: "daejeonSejong", durationMin: 90,
    romanized: ["daejeon", "taejon", "tejon", "datian"],
    fare: { adult: 9000, child: 4500 },
    premiumFare: { adult: 14000, child: 7000 },
    times: ["07:00", "09:00", "11:00", "13:00", "15:00", "17:00", "19:00"],
  },
  {
    id: "dongdaegu", name: "동대구", region: "daeguGyeongbuk", durationMin: 170,
    romanized: ["dongdaegu", "east daegu", "taegu", "tondegu", "dongdaqiu"],
    fare: { adult: 17000, child: 8500 },
    premiumFare: { adult: 24000, child: 12000 },
    times: ["08:00", "12:00", "16:00", "19:30"],
  },
  {
    id: "dongseoul", name: "동서울", region: "seoul", durationMin: 190,
    romanized: ["dongseoul", "east seoul", "higashi souru", "dongshouer"],
    fare: { adult: 20000, child: 10000 },
    premiumFare: { adult: 28000, child: 14000 },
    times: ["07:10", "09:40", "12:10", "14:40", "17:10", "19:40"],
  },
  {
    id: "busan", name: "부산", region: "busanGyeongnam", durationMin: 220,
    romanized: ["busan", "pusan", "fushan"],
    fare: { adult: 25000, child: 12500 },
    premiumFare: { adult: 35000, child: 17500 },
    times: ["08:30", "13:30", "17:30"],
  },
  {
    id: "seongnam", name: "성남", region: "incheonGyeonggi", durationMin: 170,
    romanized: ["seongnam", "songnam", "sonnamu", "chengnan"],
    fare: { adult: 19000, child: 9500 },
    premiumFare: { adult: 27000, child: 13500 },
    times: ["06:50", "10:50", "14:50", "18:50"],
  },
  {
    id: "central", name: "센트럴시티(서울)", region: "seoul", durationMin: 170,
    romanized: ["central city", "seoul", "gangnam", "souru", "shouer", "zhongyangcheng"],
    fare: { adult: 18000, child: 9000 },
    premiumFare: { adult: 26000, child: 13000 },
    times: [
      "05:30", "06:30", "07:30", "08:30", "09:30", "10:30", "11:30", "12:30", "13:30", "14:30",
      "15:30", "16:30", "17:30", "18:30", "19:30", "20:30", "21:30", "22:30", "23:30",
    ],
  },
  {
    id: "incheon", name: "인천", region: "incheonGyeonggi", durationMin: 180,
    romanized: ["incheon", "inchon", "renchuan"],
    fare: { adult: 20000, child: 10000 },
    premiumFare: { adult: 29000, child: 14500 },
    times: ["07:20", "10:20", "13:20", "16:20", "19:20"],
  },
];

export const DESTINATIONS: Destination[] = DESTINATION_LIST.map(d => ({
  ...d,
  initial: firstInitial(d.name),
  latinInitial: d.romanized[0].charAt(0).toUpperCase(),
}));

// ═══════════════════════════════════════════════════
// 우등: 최신 참고 이미지의 31석. 프리미엄: 별도의 21석 연습용 배치.
// 실제 차량별 좌석 수와 배치는 다를 수 있다.
// ═══════════════════════════════════════════════════
const SEAT_ROWS: [number, number, number][] = Array.from({ length: 9 }, (_, r) => [3 * r + 1, 3 * r + 2, 3 * r + 3]);
const BACK_ROW = [28, 29, 30, 31];
const PREMIUM_ROWS: [number, number, number][] = Array.from({ length: 7 }, (_, r) => [3 * r + 1, 3 * r + 2, 3 * r + 3]);
export const SEAT_LAYOUTS: Record<BusGrade, {
  rows: [number, number, number][];
  backRow: number[];
  numbers: number[];
}> = {
  excellent: { rows: SEAT_ROWS, backRow: BACK_ROW, numbers: [...SEAT_ROWS.flat(), ...BACK_ROW] },
  premium: { rows: PREMIUM_ROWS, backRow: [], numbers: PREMIUM_ROWS.flat() },
};

// ═══════════════════════════════════════════════════
// 운행 (연습용)
// ═══════════════════════════════════════════════════
export interface Trip {
  key: string;
  time: string;
  grade: BusGrade;
  fare: Record<PassengerType, number>;
  totalSeats: number;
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
  // 적은 운행 수에서도 프리미엄을 선택해 볼 수 있도록 매 세 번째 중 두 번째 운행에 배치한다.
  // 매진 예시는 우등 운행에서 고른다.
  const soldOutCandidates = dest.times.map((_, i) => i).filter(i => i % 3 !== 1);
  const soldOutIndex = soldOutCandidates[hash(`${dest.id}|${date}|soldout`) % soldOutCandidates.length];
  return dest.times.map((time, i) => {
    const key = `${dest.id}|${date}|${time}`;
    const grade: BusGrade = i % 3 === 1 ? "premium" : "excellent";
    const fare = grade === "premium" ? dest.premiumFare : dest.fare;
    const numbers = SEAT_LAYOUTS[grade].numbers;
    const totalSeats = numbers.length;
    let occupied: Set<number>;
    if (i === soldOutIndex) {
      occupied = new Set(numbers);
    } else {
      const rand = seededRandom(hash(key));
      const count = 3 + Math.floor(rand() * (totalSeats - MAX_SEATS - 3));
      const pool = [...numbers];
      for (let j = pool.length - 1; j > 0; j--) {
        const k = Math.floor(rand() * (j + 1));
        [pool[j], pool[k]] = [pool[k], pool[j]];
      }
      occupied = new Set(pool.slice(0, count));
    }
    return { key, time, grade, fare, totalSeats, occupied, seatsLeft: totalSeats - occupied.size };
  });
}

// ═══════════════════════════════════════════════════
// 날짜 (기기 로컬 날짜 기준. toISOString()은 UTC라서 쓰지 않는다)
// ═══════════════════════════════════════════════════
// 요일·금액·날짜 문구는 언어마다 다르므로 화면(BusPage)에서 i18n 도우미로 만든다.
function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/** 로컬 날짜를 "YYYY-MM-DD"로 */
export function toLocalISO(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function parseISO(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(iso: string, days: number): string {
  const d = parseISO(iso);
  d.setDate(d.getDate() + days);
  return toLocalISO(d);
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

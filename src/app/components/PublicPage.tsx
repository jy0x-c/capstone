import { useNavigate } from "react-router";
import { Fragment, useLayoutEffect, useRef, useState } from "react";
import { Check, Plus, Minus, Search } from "lucide-react";
import BackButton from "./BackButton";
import { formatDateTime, translate, useI18n } from "../i18n";
import { fs, fsd } from "../settings";
import "./PublicPage.css";

/** 글자 크기 설정에 맞춰 함께 커지는 상자 크기 (원형 버튼 등). 보통 크기에서는 원래 값 그대로다. */
const box = (px: number) => `calc(${px}px * var(--text-scale, 1))`;

/** 번역문 안의 <tag>…</tag> 강조 표시에 입힐 스타일(객체) 또는 className(문자열) */
type RichStyle = React.CSSProperties | string;

/**
 * 번역문을 화면 요소로 바꾼다. <tag>글자</tag> → 강조 span, 줄바꿈(\n) → <br />.
 * 문장을 조각내어 이어 붙이지 않고 한 문장을 통째로 번역하기 위한 도우미.
 */
function rich(text: string, tags: Record<string, RichStyle> = {}): React.ReactNode {
  const out: React.ReactNode[] = [];
  const re = /<(\w+)>([^<]*)<\/\1>|\n/g;
  let last = 0;
  let k = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) out.push(text.slice(last, m.index));
    if (m[0] === "\n") {
      out.push(<br key={k++} />);
    } else {
      const s = tags[m[1]];
      out.push(
        // <ko>…</ko>: 사진 속 표기처럼 한글 그대로 보여 주는 글자. 스크린리더가 한국어로 읽도록 lang을 붙인다.
        m[1] === "ko" && s === undefined
          ? <span key={k++} lang="ko">{m[2]}</span>
          : typeof s === "string"
          ? <span key={k++} className={s}>{m[2]}</span>
          : <span key={k++} style={s}>{m[2]}</span>
      );
    }
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/**
 * 번역문의 {이름} 자리에 화면 요소(입력 상자 등)를 끼워 넣는다.
 * 어순이 언어마다 달라도 한 문장으로 번역할 수 있게, 자리 사이의 글자는 wrap으로 감싸 차례대로 돌려준다.
 * 예: slots("{year} 년 {month} 월부터", { year: <상자/>, month: <상자/> }, 글자 => <span>글자</span>)
 */
function slots(
  text: string,
  parts: Record<string, React.ReactNode>,
  wrap: (label: string) => React.ReactNode,
): React.ReactNode[] {
  const out: React.ReactNode[] = [];
  text.split(/(\{\w+\})/).forEach((piece, i) => {
    const name = /^\{(\w+)\}$/.exec(piece)?.[1];
    if (name !== undefined && name in parts) {
      out.push(<Fragment key={i}>{parts[name]}</Fragment>);
    } else if (piece.trim()) {
      out.push(<Fragment key={i}>{wrap(piece.trim())}</Fragment>);
    }
  });
  return out;
}

type Step =
  | "main"
  | "sub-doc"
  | "resident-id"
  | "resident-auth"
  | "fingerprint-scan"
  | "recipient-select"
  | "notice"
  | "auth-select"
  | "auth-scan"
  | "auth-pin"
  | "options"
  | "fee-exemption"
  | "quantity"
  | "payment"
  | "complete"
  | "cert-type"
  | "taxpayer-type"
  | "tax-item"
  | "tax-period"
  | "id-visibility"
  | "addr-visibility"
  | "use-purpose"
  | "submission-dest"
  | "tax-quantity"
  | "land-sigungu"
  | "land-jibun"
  | "land-year"
  | "land-history"
  | "land-owner-id"
  | "land-quantity"
  | "family-notice"
  | "family-notice-2";

/*
 * 표시 이름은 모두 번역 리소스(messages/public.ts)에 있다.
 *   분류 이름: public.categories.<id>   서류 이름: public.docs.<id>
 * 데이터에는 언어와 무관한 id와 금액만 둔다.
 */

/** 분류 버튼의 수수료 표기: 무료 / 다음 화면에서 안내 / 등본·초본 금액(제적부) / 고정 금액 */
type CategoryFee = "free" | "next" | "oldReg" | number;

interface CategoryItem {
  id: string;
  fee: CategoryFee;
  subDocs?: SubDoc[];
}

interface SubDoc {
  id: string;
  fee: number;
  /** 20장 초과 시 장당 추가 수수료(원) */
  extraPageFee?: number;
  /** 하위 서류가 없는 분류에서 분류 자체를 서류로 쓴 경우 (이름은 public.categories.<id>) */
  fromCategory?: boolean;
  hasIdOption?: boolean;
  hasAddressOption?: boolean;
}

const CATEGORIES: CategoryItem[] = [
  {
    id: "resident", fee: "free",
    subDocs: [
      { id: "res-abstract", fee: 0, hasIdOption: true, hasAddressOption: true },
      { id: "res-copy", fee: 0, hasIdOption: true, hasAddressOption: true },
    ],
  },
  {
    id: "land", fee: "next",
    subDocs: [
      { id: "land-reg",    fee: 500,  extraPageFee: 100 },
      { id: "land-use",    fee: 1000 },
      { id: "land-rights", fee: 500,  extraPageFee: 100 },
      { id: "land-price",  fee: 800 },
      { id: "bldg-reg",    fee: 500 },
    ],
  },
  { id: "vehicle", fee: "next" },
  {
    id: "health-welfare", fee: "free",
    subDocs: [
      { id: "hw-region-long",      fee: 0 },
      { id: "hw-qualify",          fee: 0 },
      { id: "hw-region-long-year", fee: 0 },
      { id: "hw-region-pension",   fee: 0 },
      { id: "hw-work-long",        fee: 0 },
      { id: "hw-work-pension",     fee: 0 },
      { id: "hw-cert",             fee: 0 },
    ],
  },
  { id: "farmland", fee: "next" },
  {
    id: "family-reg", fee: 500,
    subDocs: [
      { id: "family",          fee: 500 },
      { id: "family-closed",   fee: 500 },
      { id: "basic",           fee: 500 },
      { id: "basic-closed",    fee: 500 },
      { id: "marriage",        fee: 500 },
      { id: "marriage-closed", fee: 500 },
    ],
  },
  {
    id: "old-reg", fee: "oldReg",
    subDocs: [
      { id: "old-copy", fee: 500 },
      { id: "old-abstract", fee: 300 },
    ],
  },
  { id: "military", fee: "free" },
  { id: "local-tax", fee: "next" },
  { id: "fishing", fee: 600 },
  { id: "education", fee: "free" },
  {
    id: "national-tax", fee: "free",
    subDocs: [
      { id: "nt-income", fee: 0 },
      { id: "nt-closure", fee: 0 },
      { id: "nt-earnedtax", fee: 0 },
      { id: "nt-taxpaid", fee: 0 },
      { id: "nt-payment", fee: 0 },
      { id: "nt-bizunit", fee: 0 },
      { id: "nt-income-confirm", fee: 0 },
      { id: "nt-vat-exempt", fee: 0 },
      { id: "nt-model-taxpayer", fee: 0 },
      { id: "nt-vat-standard", fee: 0 },
      { id: "nt-pension", fee: 0 },
      { id: "nt-bizreg", fee: 0 },
      { id: "nt-suspension", fee: 0 },
    ],
  },
  { id: "employment", fee: "free" },
  { id: "passport", fee: "free" },
  { id: "pension", fee: "free" },
  { id: "traffic", fee: "free" },
];

/** 첫 화면 메뉴에서 뺀 분류 (기관 요청). 분류 데이터·번역문은 그대로 두고 첫 화면 목록에서만 뺀다. */
const MAIN_HIDDEN_IDS = new Set(["employment", "passport", "pension", "traffic"]);
const MAIN_CATEGORIES = CATEGORIES.filter((c) => !MAIN_HIDDEN_IDS.has(c.id));

/** 본인 인증 수단. 이름은 public.auth.methods.<id> */
const AUTH_OPTIONS = [
  { id: "idcard", emoji: "🪪", descKey: "public.auth.descScanner" },
  { id: "license", emoji: "🚗", descKey: "public.auth.descScanner" },
  { id: "certificate", emoji: "🔐", descKey: "public.auth.descCertificate" },
  { id: "health-card", emoji: "🏥", descKey: "public.auth.descScanner" },
] as const;

/** 국세 세목. 이름은 public.taxItem.items.<id> */
const TAX_ITEM_IDS = [
  "all", "comprehensiveIncome", "interestIncome",
  "dividendIncome", "businessIncome", "earnedIncomeA",
  "earnedIncomeB", "otherIncome", "pensionIncome",
  "eitc", "ctc", "retirementIncome",
  "capitalGains", "forestIncome", "corporate",
  "vat", "individualConsumption", "liquor",
  "stamp", "securitiesTransaction", "education",
  "ruralSpecial", "comprehensiveRealEstate", "inheritance",
  "gift", "withholdingAmount", "penalty",
  "withholding", "specialConsumption", "latePaymentPenalty",
];

/** 사용 용도 (public.usePurpose.items.<id>) · 제출처 (public.submission.items.<id>) */
const USE_PURPOSE_IDS = ["taxFiling", "loan", "insurance", "visa", "school", "other"];
const SUBMISSION_DEST_IDS = ["financial", "government", "association", "client", "school", "other"];

/** 초성 선택판에서 "전체"를 뜻하는 내부 값 */
const ALL_CONSONANTS = "all";

/**
 * 시군구 목록. 초성(한글 자모)은 한국어 지명을 찾기 위한 색인이라 그대로 두고,
 * 시군구는 id로 저장한다. 이름은 public.land.districts.<id>
 */
const DISTRICTS: Record<string, string[]> = {
  "ㄱ": ["gangneung", "goseong", "gunsan", "gijang"],
  "ㄴ": ["namwon", "nonsan", "naju"],
  "ㄷ": ["dalseo", "dalseong", "donghae"],
  "ㄹ": [],
  "ㅁ": ["muju", "mokpo", "miryang"],
  "ㅂ": ["buan", "boseong", "boryeong"],
  "ㅅ": ["suwon-paldal", "sunchang", "seosan"],
  "ㅇ": ["wanju", "iksan", "imsil", "yeonggwang"],
  "ㅈ": ["jeonju-deokjin", "jeonju-wansan", "jeongeup", "jinan", "jangsu"],
  "ㅊ": ["cheonan", "cheongju", "chuncheon"],
  "ㅋ": [],
  "ㅌ": ["taean", "tongyeong"],
  "ㅍ": ["pyeongchang", "pohang"],
  "ㅎ": ["hwaseong", "hongcheon", "haman"],
};
const ALL_DISTRICT_IDS = Object.values(DISTRICTS).flat();
const CONSONANT_ROWS = [
  ["ㄱ", "ㄴ", "ㄷ", "ㄹ", "ㅁ"],
  ["ㅂ", "ㅅ", "ㅇ", "ㅈ", "ㅊ"],
  ["ㅋ", "ㅌ", "ㅍ", "ㅎ", ALL_CONSONANTS],
];
/** 시군구 목록 한 쪽에 보이는 칸 수 */
const DISTRICTS_PER_PAGE = 7;

/*
 * 한국어가 아닌 언어에서는 한글 초성 대신 로마자 첫 글자로 지역을 찾는다.
 * 로마자 표기는 영어 표시 이름(public.land.districts.<id>)을 쓰고, 실제 목록에 있는 첫 글자만 버튼으로 만든다.
 * 필요할 때 한 번만 계산한다.
 */
let latinIndex: { sorted: string[]; byLetter: Record<string, string[]>; rows: string[][] } | null = null;
function getLatinIndex() {
  if (latinIndex) return latinIndex;
  const roman = (id: string) => translate("en", `public.land.districts.${id}`);
  const sorted = [...ALL_DISTRICT_IDS].sort((a, b) => roman(a).localeCompare(roman(b), "en"));
  const byLetter: Record<string, string[]> = {};
  for (const id of sorted) (byLetter[roman(id).charAt(0).toUpperCase()] ??= []).push(id);
  const keys = [...Object.keys(byLetter).sort(), ALL_CONSONANTS];
  const rows: string[][] = [];
  for (let i = 0; i < keys.length; i += 5) rows.push(keys.slice(i, i + 5));
  latinIndex = { sorted, byLetter, rows };
  return latinIndex;
}

/** 지번 종류: 일반지번 / 폐쇄지번 / 산 */
type JibunType = "general" | "closed" | "mountain";

/**
 * 초본 발급 선택사항. 값은 언어와 무관한 id로 저장한다.
 *   include 포함 · exclude 미포함 · all 전체포함 · custom 직접입력 · recent5 최근5년
 *   basic 기본(입영/전역일자) · full 전체
 * 항목 이름은 public.options.rows.r<번호>, 선택지 이름은 public.options.choices.<id>
 */
type OptChoice = "include" | "exclude" | "all" | "custom" | "recent5" | "basic" | "full";
type OptRow = { id: string; hasNote?: boolean; choices?: OptChoice[] };
const OPT_ROWS: OptRow[] = [
  { id: "1" },
  { id: "2", choices: ["all", "custom", "recent5", "exclude"] },
  { id: "3", hasNote: true },
  { id: "4" },
  { id: "5", hasNote: true },
  { id: "6" },
  { id: "7" },
  { id: "8", choices: ["basic", "full", "exclude"] },
  { id: "9" },
];

/** 초본 발급 용도 (public.options.purposes.<id>) */
const OPTION_PURPOSE_IDS = ["court", "education", "public", "financial", "personal"];

function SkyHeader({ onBack }: { onBack?: () => void }) {
  const { t } = useI18n();
  return (
    <div
      className={`relative px-4 ${onBack ? "py-2" : "py-4"} overflow-hidden`}
      style={{
        background: "linear-gradient(180deg, #4dc8f0 0%, #7dd8f5 45%, #a8e8d0 80%, #6dbf72 100%)",
        flexShrink: 0,
      }}
    >
      {/* Clouds */}
      <div className="absolute top-1 left-6 w-16 h-5 bg-white rounded-full opacity-80" />
      <div className="absolute top-3 left-10 w-12 h-4 bg-white rounded-full opacity-70" />
      <div className="absolute top-2 right-16 w-20 h-6 bg-white rounded-full opacity-75" />
      <div className="absolute top-0 right-20 w-12 h-4 bg-white rounded-full opacity-65" />

      {/* Version */}
      <span
        className={`absolute ${onBack ? "top-1" : "top-2"} right-2 text-yellow-700`}
        style={{ fontSize: fs(11), fontWeight: "600" }}
      >
        Ver 2024.8.28.1
      </span>

      {/* Content */}
      <div className={`relative flex items-center gap-3 ${onBack ? "mt-3 pr-2" : "mt-1 pr-16"}`}>
        <span style={{ fontSize: fsd(34), lineHeight: 1 }}>📢</span>
        <div className="flex-1">
          <p className="text-gray-900" style={{ fontSize: fs(23), fontWeight: "700", lineHeight: 1.3 }}>
            {rich(t("public.selectCertRich"), { link: "text-blue-700 underline underline-offset-2" })}
          </p>
          <p className="text-gray-700 mt-1" style={{ fontSize: fs(16) }}>
            {t("public.sky.cameraNotice")}
          </p>
        </div>
        {onBack && <BackButton compact boost={1280 / 1080} label={t("public.nav.prev")} onClick={onBack} />}
      </div>
    </div>
  );
}

function GreenBar() {
  const { t } = useI18n();
  return (
    <div
      className="px-3 py-3"
      style={{ background: "linear-gradient(180deg, #5ab55a 0%, #3d9e3d 60%, #2d7d2d 100%)" }}
    >
      <div className="flex items-center gap-2 flex-wrap">
        {/* Left gray buttons */}
        <button className="bg-gray-700 hover:bg-gray-600 text-white rounded-lg px-3 py-2 active:scale-95 transition-all" style={{ fontSize: fs(16), fontWeight: "600" }}>
          {rich(t("public.greenBar.location"))}
        </button>
        <button className="bg-gray-700 hover:bg-gray-600 text-white rounded-lg px-3 py-2 active:scale-95 transition-all" style={{ fontSize: fs(16), fontWeight: "600" }}>
          {rich(t("public.greenBar.hours"))}
        </button>

        {/* Search */}
        <button className="flex items-center gap-1 bg-cyan-500 hover:bg-cyan-400 text-white rounded-lg px-4 py-2 active:scale-95 transition-all flex-1" style={{ fontSize: fs(17), fontWeight: "700" }}>
          <Search size={20} />
          {t("public.greenBar.search")}
        </button>

        {/* Zoom */}
        <button className="bg-yellow-400 hover:bg-yellow-300 text-gray-900 rounded-lg px-3 py-2 active:scale-95 transition-all text-center" style={{ fontSize: fs(15), fontWeight: "700" }}>
          {rich(t("public.greenBar.zoom"))}
        </button>

        {/* Fee info */}
        <button className="bg-red-600 hover:bg-red-500 text-white rounded-lg px-3 py-2 active:scale-95 transition-all text-center" style={{ fontSize: fs(15), fontWeight: "700" }}>
          {rich(t("public.greenBar.feeInfo"))}
        </button>

        {/* Coin return */}
        <button className="bg-green-400 hover:bg-green-300 text-green-900 rounded-full w-14 h-14 flex flex-col items-center justify-center active:scale-95 transition-all" style={{ fontSize: fs(14), fontWeight: "700", lineHeight: 1.2 }}>
          {rich(t("public.greenBar.coinReturn"))}
        </button>
      </div>

      <p className="text-yellow-300 text-center mt-2" style={{ fontSize: fs(16), fontWeight: "600" }}>
        {t("public.greeting")}
      </p>
    </div>
  );
}

function GovNumpad({ value, maxLen, onChange }: { value: string; maxLen: number; onChange: (v: string) => void }) {
  const { t } = useI18n();
  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "clear", "0", "del"];
  return (
    <div className="grid grid-cols-3 gap-3">
      {keys.map((key) => (
        <button
          key={key}
          onClick={() => {
            if (key === "clear") { onChange(""); return; }
            if (key === "del") { onChange(value.slice(0, -1)); return; }
            if (value.length < maxLen) onChange(value + key);
          }}
          className={`rounded-xl py-5 font-bold shadow active:scale-95 transition-all
            ${key === "clear" ? "bg-red-500 hover:bg-red-600 text-white" :
              key === "del" ? "bg-yellow-400 hover:bg-yellow-500 text-gray-900" :
              "bg-white hover:bg-gray-100 text-gray-900 border-2 border-gray-200"}`}
          style={{ fontSize: fs(24) }}
        >
          {key === "clear" ? t("public.auth.pinClear") : key === "del" ? "←" : key}
        </button>
      ))}
    </div>
  );
}

/** 안내문 강조 표시: <dark>검정 바탕 노란 글자</dark>, <hl>노란 바탕 검정 글자</hl> */
const NOTICE_MARKS: Record<string, RichStyle> = {
  dark: { background: "#1a1a1a", color: "#f5c842", padding: "2px 8px", borderRadius: 4 },
  hl: { background: "#f5c842", color: "#1a1a1a", padding: "2px 8px", borderRadius: 4 },
};

const GRADIENT_BG ="linear-gradient(180deg, #4dc8f0 0%, #7dd8f5 35%, #a8e8d0 72%, #6dbf72 100%)";

const PUB_SCALE = 1080 / 1280;

/** 첫 화면(분류 메뉴)의 캔버스 높이 (가로 1280 기준 좌표. 표시 높이는 × 1080/1280 ≈ 1012px). 그 밖의 화면은 기존 800(표시 675px) 그대로다. */
const PUB_MAIN_H = 1200;

/**
 * 민원 화면 틀. 가로 1280 좌표를 1080/1280으로 줄여 그린다(가로·세로 같은 비율. 찌그러뜨리지 않는다).
 *
 * - 기본(발급 진행 화면·숫자판·화면확대 메뉴): 기존과 같은 1280×800. 글자를 키우면 높이도 같은 비율로 늘어난다.
 * - tall (첫 화면만): 메뉴 4열 배치는 그대로 두고 높이만 800 → 1200으로 늘려, 맨 아래 행을 뺀 뒤 남은 3행이
 *   위아래로 넉넉하게 놓이게 한다. 공통 상단 바를 뺀 실제 서비스 영역 높이를 재서 그 안에서만 늘리므로
 *   화면 밖으로 밀려나거나 아래가 잘리지 않는다.
 */
function PubPage({ children, bg, tall = false }: { children: React.ReactNode; bg?: string; tall?: boolean }) {
  const areaRef = useRef<HTMLDivElement>(null);
  const [areaH, setAreaH] = useState(0);

  useLayoutEffect(() => {
    const area = areaRef.current;
    if (!area) return;
    const update = () => setAreaH(area.clientHeight);
    update();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(update);
    ro.observe(area);
    return () => ro.disconnect();
  }, []);

  const minH = "calc(800px * var(--text-scale, 1))";
  const fullH = Math.floor(areaH / PUB_SCALE);
  return (
    <div ref={areaRef} style={{
      width: "100%",
      height: "100%",
      background: bg ?? GRADIENT_BG,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden",
    }}>
      <div style={{
        width: "1280px",
        height: tall && areaH > 0 ? `max(${minH}, min(calc(${PUB_MAIN_H}px * var(--text-scale, 1)), ${fullH}px))` : minH,
        flexShrink: 0,
        position: "relative",
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        boxShadow: "0 20px 60px rgba(0,0,0,0.35)",
        transform: `scale(${PUB_SCALE})`,
        transformOrigin: "center center",
      }}>
        {children}
      </div>
    </div>
  );
}

export default function PublicPage() {
  const navigate = useNavigate();
  const { t, tx, tn, lang, won } = useI18n();
  const [step, setStep] = useState<Step>("main");
  const [zoomed, setZoomed] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<CategoryItem | null>(null);
  const [selectedDoc, setSelectedDoc] = useState<SubDoc | null>(null);
  const [authMethod, setAuthMethod] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [showId, setShowId] = useState(true);
  const [includeAddr, setIncludeAddr] = useState(false);
  const [pin, setPin] = useState("");
  const [residentId, setResidentId] = useState("");
  const [recipientSelected, setRecipientSelected] = useState(false);
  const [purpose, setPurpose] = useState("");
  const [optionIncludes, setOptionIncludes] = useState<Record<string, OptChoice>>({});
  const [selectedFeeOption, setSelectedFeeOption] = useState<"exempt" | "not-exempt" | null>(null);
  const [taxPage, setTaxPage] = useState(0);
  const [selectedTaxItem, setSelectedTaxItem] = useState<string | null>(null);
  const [taxPeriodFrom, setTaxPeriodFrom] = useState({ year: 2026, month: 1 });
  const [taxPeriodTo, setTaxPeriodTo] = useState({ year: 2026, month: 5 });
  const [editingPeriod, setEditingPeriod] = useState<"from" | "to" | null>(null);
  const [idVisible, setIdVisible] = useState<"public" | "private" | null>(null);
  const [addrVisible, setAddrVisible] = useState<"public" | "private" | null>(null);
  const [usePurpose, setUsePurpose] = useState<string | null>(null);
  const [submissionDest, setSubmissionDest] = useState<string | null>(null);
  const [taxQty, setTaxQty] = useState(1);
  // 지역 색인 필터는 문자 체계별로 따로 둔다(한국어: 초성, 그 외: 로마자 첫 글자).
  // 언어를 바꾸면 그 언어 쪽 값이 보이고, 다른 쪽 값과 선택한 시군구는 그대로 남는다.
  const [landConsonant, setLandConsonant] = useState("ㅈ");
  const [landLetter, setLandLetter] = useState(ALL_CONSONANTS);
  const [landListPage, setLandListPage] = useState({ hangul: 0, latin: 0 });
  const [landSigungu, setLandSigungu] = useState("");
  const [landJibun, setLandJibun] = useState("");
  const [landJibunType, setLandJibunType] = useState<JibunType>("general");
  const [landYear, setLandYear] = useState(2021);
  const [landHistory, setLandHistory] = useState<"included" | "excluded" | null>(null);
  const [landOwnerIdOpt, setLandOwnerIdOpt] = useState<"entered" | "skipped" | null>(null);
  const [landQty, setLandQty] = useState(1);

  // ── 표시용 도우미 (언어가 바뀌면 렌더링 때 다시 번역된다) ──
  const isEn = lang === "en";
  /** 영어는 문장이 길어 일부 큰 글자를 조금 줄인다. 다른 언어는 원래 크기 그대로. */
  const fz = (base: number, en: number) => (isEn ? en : base);
  /** 줄바꿈이 든 이름을 한 줄로 (한국어는 기존처럼 붙여 쓰고, 영어는 띄어 쓴다) */
  const flat = (s: string) => s.replace(/\n/g, isEn ? " " : "");
  const catName = (id: string) => tx(`public.categories.${id}`);
  const docName = (doc: SubDoc) => tx(doc.fromCategory ? `public.categories.${doc.id}` : `public.docs.${doc.id}`);
  /**
   * 화면 아래 경로 표시: 〈고른 분류 → 고른 서류 → 현재 단계〉.
   * 분류는 화면마다 고정값을 쓰지 않고 실제로 고른 분류(selectedCategory)를 쓴다.
   * 단일 서류 분류(서류 이름 = 분류 이름)는 서류를 한 번만 적는다.
   */
  const crumb = () => {
    const stepName = tx(`public.stepNames.${step}`);
    const category = selectedCategory ? flat(catName(selectedCategory.id)) : "";
    if (!selectedDoc || selectedDoc.fromCategory) {
      return category ? t("public.breadcrumbShort", { category, step: stepName }) : "";
    }
    return t("public.breadcrumb", { category, doc: flat(docName(selectedDoc)), step: stepName });
  };
  const catFee = (cat: CategoryItem) =>
    cat.fee === "free" ? t("public.fee.free")
    : cat.fee === "next" ? t("public.fee.nextScreen")
    : cat.fee === "oldReg" ? t("public.fee.oldReg", { copy: won(500), abstract: won(300) })
    : won(cat.fee);

  const reset = () => {
    setStep("main");
    setSelectedCategory(null);
    setSelectedDoc(null);
    setAuthMethod(null);
    setQuantity(1);
    setResidentId("");
    setRecipientSelected(false);
    setShowId(true);
    setIncludeAddr(false);
    setPin("");
    setPurpose("");
    setOptionIncludes({});
    setSelectedFeeOption(null);
    setTaxPage(0);
    setSelectedTaxItem(null);
    setTaxPeriodFrom({ year: 2026, month: 1 });
    setTaxPeriodTo({ year: 2026, month: 5 });
    setEditingPeriod(null);
    setIdVisible(null);
    setAddrVisible(null);
    setUsePurpose(null);
    setSubmissionDest(null);
    setTaxQty(1);
    setLandConsonant("ㅈ");
    setLandLetter(ALL_CONSONANTS);
    setLandListPage({ hangul: 0, latin: 0 });
    setLandSigungu("");
    setLandJibun("");
    setLandJibunType("general");
    setLandYear(2021);
    setLandHistory(null);
    setLandOwnerIdOpt(null);
    setLandQty(1);
  };

  const handleCategoryTap = (cat: CategoryItem) => {
    setSelectedCategory(cat);
    if (cat.subDocs && cat.subDocs.length > 0) {
      setStep("sub-doc");
    } else {
      // Single-doc category: create a synthetic SubDoc
      setSelectedDoc({ id: cat.id, fee: 0, fromCategory: true });
      setStep("auth-select");
    }
  };

  const totalFee = selectedDoc ? selectedDoc.fee * quantity : 0;

  // ── MAIN (화면확대 모드) ──────────────────────────────────
  if (step === "main" && zoomed) {
    const ACTIVE_CATS = CATEGORIES.filter(c =>
      ["resident", "family-reg", "land", "national-tax", "health-welfare"].includes(c.id)
    );
    const zBtnBase: React.CSSProperties = {
      borderRadius: 18,
      border: "none",
      color: "#fff",
      fontSize: fsd(fz(44, 38)),
      fontWeight: 900,
      cursor: "pointer",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      letterSpacing: "0.05em",
      lineHeight: 1.25,
      textAlign: "center",
    };
    return (
      <PubPage bg="#f0f0f0">
        <div style={{ height: "100%", display: "flex", flexDirection: "column", background: "#f0f0f0" }}>
          {/* Header */}
          <div style={{ padding: "20px 40px 12px", display: "flex", alignItems: "center", gap: 14, background: "#f0f0f0" }}>
            <span style={{ fontSize: fsd(40) }}>📢</span>
            <p style={{ fontSize: fs(30), fontWeight: 900, color: "#111", margin: 0 }}>
              {t("public.main.title")}
            </p>
          </div>

          {/* 2×3 zoomed grid */}
          <div style={{ flex: 1, margin: "0 24px 20px", display: "grid", gridTemplateColumns: "1fr 1fr", gridTemplateRows: "repeat(3, 1fr)", gap: 16 }}>
            {ACTIVE_CATS.map((cat) => (
              <button
                key={cat.id}
                style={{ ...zBtnBase, background: "#1a1a1a" }}
                onClick={() => { setZoomed(false); handleCategoryTap(cat); }}
                onMouseDown={(e) => (e.currentTarget.style.transform = "scale(0.97)")}
                onMouseUp={(e) => (e.currentTarget.style.transform = "scale(1)")}
                onMouseLeave={(e) => (e.currentTarget.style.transform = "scale(1)")}
              >
                <span style={{ whiteSpace: "pre-line" }}>{catName(cat.id)}</span>
                <span style={{ fontSize: fs(22), fontWeight: 700, color: "#f5c842", whiteSpace: "pre-line" }}>{catFee(cat)}</span>
              </button>
            ))}
            {/* 취소 */}
            <button
              style={{ ...zBtnBase, background: "#2d7d2d", letterSpacing: "0.25em" }}
              onClick={() => setZoomed(false)}
            >
              {t("public.main.cancel")}
            </button>
          </div>
        </div>
      </PubPage>
    );
  }

  // ── MAIN ─────────────────────────────────────────────────
  if (step === "main") {
    const ACTIVE_IDS = new Set(["resident", "family-reg", "land", "national-tax", "health-welfare"]);

    const btnStyle = (cat: CategoryItem): React.CSSProperties => ({
      background: ACTIVE_IDS.has(cat.id) ? "#1a1a1a" : "#888",
      borderRadius: 16,
      padding: "16px 18px 12px",
      minWidth: 0,
      minHeight: 110,
      display: "flex",
      flexDirection: "column",
      justifyContent: "space-between",
      textAlign: "left",
      cursor: ACTIVE_IDS.has(cat.id) ? "pointer" : "default",
      border: "none",
      boxShadow: "0 3px 8px rgba(0,0,0,0.18)",
      transition: "transform 0.08s",
    });

    return (
      <PubPage bg="#f0f0f0" tall>
        <div style={{ height: "100%", display: "flex", flexDirection: "column", background: "#f0f0f0" }}>

          {/* Header */}
          <div style={{ padding: "30px 40px 14px", display: "flex", flexDirection: "column", alignItems: "center", gap: 4, background: "#f0f0f0" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <span style={{ fontSize: fsd(44) }}>📢</span>
              <p style={{ fontSize: fs(38), fontWeight: 900, color: "#111", margin: 0 }}>
                {t("public.main.title")}
              </p>
            </div>
            <p style={{ fontSize: fs(18), color: "#555", margin: 0 }}>
              {t("public.main.partialNotice")}
            </p>
          </div>

          {/* Grid container */}
          {/* 기존과 같은 4열 배치·같은 순서. 맨 아래 행(4개)만 빠져 4열 × 3행이 된다.
              늘어난 높이는 세 행이 똑같이 나눠 쓰고(1fr), 글자가 커져 넘치면 이 영역만 세로로 스크롤된다. */}
          <div style={{ flex: 1, minHeight: 0, margin: "12px 24px", background: "#ddd", borderRadius: 20, padding: "16px", overflowY: "auto" }}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gridAutoRows: "minmax(min-content, 1fr)", columnGap: 12, rowGap: 18, minHeight: "100%" }}>
              {MAIN_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => ACTIVE_IDS.has(cat.id) && handleCategoryTap(cat)}
                  style={btnStyle(cat)}
                  onMouseDown={(e) => ACTIVE_IDS.has(cat.id) && (e.currentTarget.style.transform = "scale(0.96)")}
                  onMouseUp={(e) => ACTIVE_IDS.has(cat.id) && (e.currentTarget.style.transform = "scale(1)")}
                  onMouseLeave={(e) => (e.currentTarget.style.transform = "scale(1)")}
                >
                  <span style={{ fontSize: fs(fz(22, 20)), fontWeight: 800, color: "#fff", whiteSpace: "pre-line", lineHeight: 1.35, wordBreak: "keep-all", overflowWrap: "anywhere" }}>
                    {catName(cat.id)}
                  </span>
                  <span style={{
                    fontSize: fs(fz(17, 15)), fontWeight: 700, textAlign: "right",
                    color: "#f5c842",
                    whiteSpace: "pre-line",
                    marginTop: 8,
                  }}>
                    {catFee(cat)}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Bottom bar */}
          <div style={{ display: "flex", alignItems: "center", padding: "14px 24px 24px", gap: 12, background: "#f0f0f0" }}>
            {/* Left: green buttons */}
            {(["location", "hours"] as const).map((id) => (
              <button key={id} style={{ background: "#6abf6a", border: "none", borderRadius: 999, padding: "12px 24px", fontSize: fs(18), fontWeight: 700, color: "#fff", cursor: "pointer", whiteSpace: "nowrap" }}>
                {t(`public.main.${id}`)}
              </button>
            ))}

            {/* Center: 화면확대 */}
            <div style={{ flex: 1, display: "flex", justifyContent: "center" }}>
              <button onClick={() => setZoomed(true)} style={{ background: "#f5e96a", border: "none", borderRadius: 16, padding: "14px 40px", fontSize: fs(24), fontWeight: 900, color: "#333", cursor: "pointer", textAlign: "center", lineHeight: 1.3 }}>
                {t("public.main.zoom")}<br /><span style={{ fontSize: fs(16), fontWeight: 600 }}>{t("public.main.zoomSub")}</span>
              </button>
            </div>

            {/* Right: pink buttons */}
            {(["feeInfo", "coinReturn"] as const).map((id) => (
              <button key={id} style={{ background: "#e8827a", border: "none", borderRadius: 999, padding: "12px 24px", fontSize: fs(18), fontWeight: 700, color: "#fff", cursor: "pointer", whiteSpace: "nowrap" }}>
                {t(`public.main.${id}`)}
              </button>
            ))}


          </div>
        </div>
      </PubPage>
    );
  }

  // ── SUB DOCUMENT ──────────────────────────────────────────
  if (step === "sub-doc" && selectedCategory?.subDocs) {
    const isLand = selectedCategory.id === "land";
    const isFamily = selectedCategory.id === "family-reg";
    const isTwoCol = isLand || selectedCategory.id === "health-welfare";
    const isCompact = !isTwoCol && !isFamily && selectedCategory.subDocs.length > 4;

    return (
      <PubPage>
        <div style={{ height: "100%", display: "flex", flexDirection: "column", background: "linear-gradient(180deg, #4dc8f0 0%, #7dd8f5 35%, #a8e8d0 72%, #6dbf72 100%)" }}>

          {/* Header */}
          <div style={{ padding: isCompact ? "16px 40px 12px" : "20px 48px 14px", display: "flex", alignItems: "center", gap: 16 }}>
            <span style={{ fontSize: fsd(isCompact ? 34 : 40), flexShrink: 0 }}>📢</span>
            <div>
              {isFamily && (
                <p style={{ fontSize: fs(22), fontWeight: 900, color: "#1565c0", margin: "0 0 2px", lineHeight: 1.2 }}>
                  {t("public.subDoc.familyBatch")}
                </p>
              )}
              <p style={{ fontSize: fs(isCompact ? 28 : 30), fontWeight: 900, color: "#1a2a4a", margin: 0, lineHeight: 1.25 }}>
                {rich(t("public.selectCertRich"), { link: { color: "#1565c0", textDecoration: "underline", textUnderlineOffset: "4px" } })}
              </p>
            </div>
          </div>

          {isFamily ? (
            /* ── Family-reg 2-column black/gray grid ── */
            <div style={{ flex: 1, margin: "0 36px 16px", background: "rgba(255,255,255,0.60)", borderRadius: 20, padding: "20px 28px" }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, height: "100%" }}>
                {selectedCategory.subDocs.map((doc) => {
                  const active = ["family", "basic", "marriage"].includes(doc.id);
                  return (
                    <button
                      key={doc.id}
                      onClick={() => {
                        if (!active) return;
                        setSelectedDoc(doc);
                        setResidentId("");
                        setStep("family-notice");
                      }}
                      onMouseDown={e => { if (active) e.currentTarget.style.filter = "brightness(1.2)"; }}
                      onMouseUp={e => (e.currentTarget.style.filter = "")}
                      onMouseLeave={e => (e.currentTarget.style.filter = "")}
                      style={{
                        background: active
                          ? "linear-gradient(180deg, #1a1a1a 65%, #333 100%)"
                          : "linear-gradient(180deg, #aaaaaa 65%, #999 100%)",
                        borderRadius: 16,
                        border: "none",
                        padding: "20px",
                        display: "flex",
                        flexDirection: "column",
                        justifyContent: "center",
                        alignItems: "center",
                        gap: 12,
                        cursor: active ? "pointer" : "default",
                        opacity: active ? 1 : 0.7,
                        transition: "filter 0.08s",
                        boxShadow: active ? "0 4px 14px rgba(0,0,0,0.35)" : "0 2px 6px rgba(0,0,0,0.15)",
                      }}
                    >
                      <span style={{ color: "#fff", fontSize: fs(32), fontWeight: 800, textAlign: "center", lineHeight: 1.3 }}>
                        {docName(doc)}
                      </span>
                      <span style={{ color: "#f5c842", fontSize: fs(22), fontWeight: 700, textAlign: "center" }}>
                        {won(doc.fee)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : isTwoCol ? (
            /* ── 2-column dark grid (토지·건강보험 등) ── */
            <div style={{ flex: 1, margin: "0 40px 16px", background: "rgba(255,255,255,0.50)", borderRadius: 18, padding: "24px 32px" }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, height: "100%" }}>
                {selectedCategory.subDocs.map((doc) => {
                  const active = isLand
                    ? (doc.id === "land-reg" || doc.id === "bldg-reg")
                    : doc.id === "hw-cert";
                  const nextStep = isLand ? "land-sigungu" : "resident-id";
                  return (
                    <button
                      key={doc.id}
                      onClick={() => {
                        if (!active) return;
                        setSelectedDoc(doc);
                        setResidentId("");
                        setStep(nextStep);
                      }}
                      onMouseDown={e => { if (active) e.currentTarget.style.filter = "brightness(1.18)"; }}
                      onMouseUp={e => (e.currentTarget.style.filter = "")}
                      onMouseLeave={e => (e.currentTarget.style.filter = "")}
                      style={{
                        background: active
                          ? "linear-gradient(180deg, #4a4a4a 0%, #282828 100%)"
                          : "linear-gradient(180deg, #6a6a6a 0%, #555555 100%)",
                        borderRadius: 14,
                        border: "1px solid #555",
                        padding: "20px 20px 14px",
                        display: "flex",
                        flexDirection: "column",
                        justifyContent: "space-between",
                        cursor: active ? "pointer" : "default",
                        boxShadow: active ? "0 3px 8px rgba(0,0,0,0.3)" : "none",
                        transition: "filter 0.08s",
                        textAlign: "center",
                        opacity: active ? 1 : 0.45,
                      }}
                    >
                      <span style={{ color: "#fff", fontSize: fs(fz(22, 19)), fontWeight: 700, lineHeight: 1.35 }}>
                        {docName(doc)}
                      </span>
                      <span style={{ color: "#f5c842", fontSize: fs(14), fontWeight: 700, marginTop: 8, display: "block" }}>
                        {doc.extraPageFee
                          ? t("public.fee.withNote", { fee: won(doc.fee), note: t("public.fee.extraPageNote", { amount: won(doc.extraPageFee) }) })
                          : won(doc.fee)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : isCompact ? (
            /* ── Compact 3-column grid (국세증명 등 항목 많은 경우) ── */
            <div style={{ flex: 1, margin: "0 20px 10px", background: "rgba(255,255,255,0.50)", borderRadius: 18, padding: "14px", overflowY: "auto" }}>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gridAutoRows: "1fr", gap: 10, height: "100%" }}>
                {selectedCategory.subDocs.map((doc) => {
                  const active = doc.id === "nt-payment";
                  return (
                    <button
                      key={doc.id}
                      onClick={() => {
                        if (!active) return;
                        setSelectedDoc(doc);
                        setResidentId("");
                        setStep(selectedCategory.id === "national-tax" ? "cert-type" : "auth-select");
                      }}
                      onMouseDown={e => { if (active) e.currentTarget.style.filter = "brightness(1.18)"; }}
                      onMouseUp={e => (e.currentTarget.style.filter = "")}
                      onMouseLeave={e => (e.currentTarget.style.filter = "")}
                      style={{
                        background: active
                          ? "linear-gradient(180deg, #4a4a4a 0%, #282828 100%)"
                          : "linear-gradient(180deg, #6a6a6a 0%, #555555 100%)",
                        borderRadius: 14,
                        border: "1px solid #555",
                        padding: "14px 14px 8px",
                        display: "flex",
                        flexDirection: "column",
                        justifyContent: "space-between",
                        cursor: active ? "pointer" : "default",
                        boxShadow: active ? "0 3px 8px rgba(0,0,0,0.3)" : "none",
                        transition: "filter 0.08s",
                        textAlign: "center",
                        opacity: active ? 1 : 0.45,
                      }}
                    >
                      <span style={{ color: "#fff", fontSize: fs(16), fontWeight: 700, lineHeight: 1.35, whiteSpace: "pre-line", flex: 1, display: "flex", alignItems: "center", justifyContent: "center" }}>
                        {docName(doc)}
                      </span>
                      <span style={{ color: "#f5c842", fontSize: fs(13), fontWeight: 700, textAlign: "right", marginTop: 6, display: "block" }}>
                        {doc.fee > 0 ? won(doc.fee) : t("public.fee.free")}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            /* ── Large card layout (주민등록 등 항목 적은 경우) ── */
            <div style={{ flex: 1, display: "flex", gap: 32, padding: "10px 60px 24px", alignItems: "stretch" }}>
              {selectedCategory.subDocs.map((doc) => (
                <button
                  key={doc.id}
                  onClick={() => {
                    setSelectedDoc(doc);
                    setResidentId("");
                    setStep(selectedCategory.id === "resident" ? "resident-id" : "auth-select");
                  }}
                  onMouseDown={e => (e.currentTarget.style.transform = "scale(0.97)")}
                  onMouseUp={e => (e.currentTarget.style.transform = "scale(1)")}
                  onMouseLeave={e => (e.currentTarget.style.transform = "scale(1)")}
                  style={{
                    flex: 1,
                    background: "rgba(255,255,255,0.90)",
                    borderRadius: 24,
                    border: "3px solid #90c8e8",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 20,
                    cursor: "pointer",
                    boxShadow: "0 6px 24px rgba(0,0,0,0.12)",
                    transition: "transform 0.08s",
                  }}
                >
                  <div style={{ width: 100, height: 100, borderRadius: 20, background: "linear-gradient(135deg, #d0eaff 0%, #a8d4f8 100%)", border: "2px solid #7ab8e0", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <span style={{ fontSize: fsd(52) }}>📄</span>
                  </div>
                  <span style={{ fontSize: fs(34), fontWeight: 900, color: "#1a3a6a", textAlign: "center", lineHeight: 1.25, padding: "0 16px", overflowWrap: "anywhere" }}>
                    {docName(doc)}
                  </span>
                  <div style={{ background: "linear-gradient(180deg, #4caf72 0%, #2d8a50 100%)", borderRadius: 999, padding: "8px 28px" }}>
                    <span style={{ fontSize: fs(20), fontWeight: 700, color: "#fff" }}>
                      {doc.fee > 0 ? won(doc.fee) : t("public.fee.freeSpaced")}
                    </span>
                  </div>
                  <div style={{ width: 58, height: 58, borderRadius: "50%", border: "2.5px solid #1565c0", display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(21,101,192,0.08)" }}>
                    <span style={{ fontSize: fs(26), color: "#1565c0" }}>→</span>
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* Bottom bar */}
          <div style={{ padding: "10px 40px 14px", background: "linear-gradient(180deg, #5ab55a 0%, #2d7d2d 100%)", display: "flex", alignItems: "center" }}>
            <div style={{ display: "flex", gap: 12 }}>
              <button
                onClick={reset}
                style={{ width: box(70), height: box(70), borderRadius: "50%", background: "#e53e3e", border: "2px solid #9b2c2c", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", cursor: "pointer", boxShadow: "0 3px 8px rgba(0,0,0,0.3)" }}
              >
                <span style={{ fontSize: fs(22) }}>🏠</span>
                <span style={{ color: "#fff", fontWeight: 700, fontSize: fs(12) }}>{t("public.nav.home")}</span>
              </button>
              <BackButton compact boost={1280 / 1080} label={t("public.nav.prev")} onClick={() => setStep("main")} />
            </div>
            <div style={{ flex: 1, textAlign: "center" }}>
              <p style={{ color: "#f5e642", fontSize: fs(16), margin: 0, fontWeight: 600 }}>
                {(isCompact || isTwoCol || isFamily) ? t("public.greeting") : t("public.categoryCrumb", { category: flat(catName(selectedCategory.id)) })}
              </p>
            </div>
          </div>
        </div>
      </PubPage>
    );
  }

  // ── FAMILY NOTICE ─────────────────────────────────────────
  if (step === "family-notice" && selectedDoc) {
    return (
      <PubPage>
        <div style={{ height: "100%", display: "flex", flexDirection: "column", background: "linear-gradient(180deg, #4dc8f0 0%, #7dd8f5 35%, #a8e8d0 72%, #6dbf72 100%)" }}>

          {/* Header */}
          <div style={{ padding: "28px 48px 20px", display: "flex", alignItems: "flex-start", gap: 18 }}>
            <span style={{ fontSize: fsd(48), flexShrink: 0 }}>📢</span>
            <p style={{ fontSize: fs(fz(34, 30)), fontWeight: 800, color: "#1a2a4a", margin: 0, lineHeight: 1.5 }}>
              {rich(t("public.familyNotice.header", { doc: docName(selectedDoc) }), { red: { color: "#e53e3e" } })}
            </p>
          </div>

          {/* Content card */}
          <div style={{ flex: 1, margin: "0 36px 20px", background: "rgba(255,255,255,0.92)", borderRadius: 20, overflowY: "auto", display: "flex", flexDirection: "column" }}>

            {/* Blue banner */}
            <div style={{ background: "linear-gradient(180deg, #1a52c8 0%, #1565c0 100%)", padding: "22px 0", textAlign: "center" }}>
              <span style={{ color: "#fff", fontSize: fs(38), fontWeight: 900, letterSpacing: "0.1em" }}>{t("public.familyNotice.banner")}</span>
            </div>

            {/* Bullets */}
            <div style={{ flex: 1, padding: "calc(44px / var(--text-scale, 1)) 80px", display: "flex", flexDirection: "column", gap: "calc(44px / var(--text-scale, 1))", justifyContent: "center", alignItems: "center" }}>
              {/* Bullet 1 */}
              <div style={{ display: "flex", gap: 20, alignItems: "flex-start", width: "100%" }}>
                <span style={{ color: "#e53e3e", fontSize: fs(36), lineHeight: 1.6, flexShrink: 0 }}>●</span>
                <p style={{ fontSize: fs(fz(36, 30)), fontWeight: 700, color: "#111", margin: 0, lineHeight: 1.7, textAlign: "left" }}>
                  {rich(t("public.familyNotice.bullet1", { doc: docName(selectedDoc) }), NOTICE_MARKS)}
                </p>
              </div>

              {/* Bullet 2 */}
              <div style={{ display: "flex", gap: 20, alignItems: "flex-start", width: "100%" }}>
                <span style={{ color: "#e53e3e", fontSize: fs(36), lineHeight: 1.6, flexShrink: 0 }}>●</span>
                <p style={{ fontSize: fs(fz(36, 30)), fontWeight: 700, color: "#111", margin: 0, lineHeight: 1.7, textAlign: "left" }}>
                  {rich(t("public.familyNotice.bullet2"), NOTICE_MARKS)}
                </p>
              </div>
            </div>
          </div>

          {/* Bottom bar */}
          <div style={{ padding: "10px 40px 14px", background: "linear-gradient(180deg, #5ab55a 0%, #2d7d2d 100%)", display: "flex", alignItems: "center" }}>
            <div style={{ display: "flex", gap: 12 }}>
              <button
                onClick={reset}
                style={{ background: "#222", border: "none", borderRadius: 999, padding: "16px 28px", fontSize: fs(18), fontWeight: 700, color: "#fff", cursor: "pointer", display: "flex", alignItems: "center", gap: 8 }}
              >
                🏠 {t("public.nav.home")}
              </button>
              <BackButton compact boost={1280 / 1080} label={t("public.nav.prev")} onClick={() => setStep("sub-doc")} />
            </div>
            <div style={{ flex: 1 }} />
            <button
              onClick={() => setStep("family-notice-2")}
              style={{ background: "#1565c0", border: "none", borderRadius: 999, padding: "16px 36px", fontSize: fs(20), fontWeight: 800, color: "#fff", cursor: "pointer", display: "flex", alignItems: "center", gap: 10, boxShadow: "0 4px 14px rgba(0,0,0,0.25)" }}
            >
              ✓ {t("public.nav.confirm")}
            </button>
          </div>
        </div>
      </PubPage>
    );
  }

  // ── FAMILY NOTICE 2 ────────────────────────────────────────
  if (step === "family-notice-2" && selectedDoc) {
    return (
      <PubPage>
        <div style={{ height: "100%", display: "flex", flexDirection: "column", background: "linear-gradient(180deg, #4dc8f0 0%, #7dd8f5 35%, #a8e8d0 72%, #6dbf72 100%)" }}>

          {/* Content card */}
          <div style={{ flex: 1, margin: "28px 36px 20px", background: "rgba(255,255,255,0.92)", borderRadius: 20, overflowY: "auto", display: "flex", flexDirection: "column" }}>

            {/* Blue banner */}
            <div style={{ background: "linear-gradient(180deg, #1a52c8 0%, #1565c0 100%)", padding: "22px 0", textAlign: "center" }}>
              <span style={{ color: "#fff", fontSize: fs(38), fontWeight: 900, letterSpacing: "0.15em" }}>{t("public.familyNotice2.banner")}</span>
            </div>

            {/* Content */}
            <div style={{ flex: 1, padding: "calc(44px / var(--text-scale, 1)) 80px", display: "flex", flexDirection: "column", gap: "calc(36px / var(--text-scale, 1))", justifyContent: "center" }}>
              {/* Bullet */}
              <div style={{ display: "flex", gap: 20, alignItems: "flex-start" }}>
                <span style={{ color: "#e53e3e", fontSize: fs(36), lineHeight: 1.6, flexShrink: 0 }}>●</span>
                <p style={{ fontSize: fs(fz(36, 30)), fontWeight: 700, color: "#111", margin: 0, lineHeight: 1.7 }}>
                  {rich(t("public.familyNotice2.bullet"), NOTICE_MARKS)}
                </p>
              </div>

              {/* Red warning box */}
              <div style={{ border: "3px solid #e53e3e", borderRadius: 12, padding: "calc(20px / var(--text-scale, 1)) 32px", textAlign: "center" }}>
                <span style={{ fontSize: fs(fz(34, 30)), fontWeight: 800, color: "#e53e3e" }}>
                  {t("public.familyNotice2.warning")}
                </span>
              </div>
            </div>
          </div>

          {/* Bottom bar */}
          <div style={{ padding: "10px 40px 14px", background: "linear-gradient(180deg, #5ab55a 0%, #2d7d2d 100%)", display: "flex", alignItems: "center" }}>
            <div style={{ display: "flex", gap: 12 }}>
              <button
                onClick={reset}
                style={{ background: "#222", border: "none", borderRadius: 999, padding: "16px 28px", fontSize: fs(18), fontWeight: 700, color: "#fff", cursor: "pointer", display: "flex", alignItems: "center", gap: 8 }}
              >
                🏠 {t("public.nav.home")}
              </button>
              <BackButton compact boost={1280 / 1080} label={t("public.nav.prev")} onClick={() => setStep("family-notice")} />
            </div>
            <div style={{ flex: 1 }} />
            <button
              onClick={() => setStep("resident-id")}
              style={{ background: "#1565c0", border: "none", borderRadius: 999, padding: "16px 36px", fontSize: fs(20), fontWeight: 800, color: "#fff", cursor: "pointer", display: "flex", alignItems: "center", gap: 10, boxShadow: "0 4px 14px rgba(0,0,0,0.25)" }}
            >
              ✓ {t("public.nav.confirm")}
            </button>
          </div>
        </div>
      </PubPage>
    );
  }

  // ── RESIDENT ID INPUT ────────────────────────────────────
  if (step === "resident-id" && selectedDoc) {
    const digits = residentId;
    const front = digits.slice(0, 6);
    const back = digits.slice(6, 13);

    const handleKey = (key: string) => {
      if (key === "del") { setResidentId(v => v.slice(0, -1)); return; }
      if (key === "clear") { setResidentId(""); return; }
      if (digits.length < 13) setResidentId(v => v + key);
    };

    // "del" = 삭제(한 글자 지움), "clear" = 정정(모두 지움)
    const numpadKeys = ["1","2","3","4","5","6","7","8","9","del","0","clear"];

    const dotDisplay = (str: string, total: number) =>
      Array.from({ length: total }).map((_, i) =>
        i < str.length ? "●" : "○"
      ).join(" ");

    return (
      <PubPage><div style={{ height: "100%", display: "flex", flexDirection: "column", background: "linear-gradient(180deg, #4dc8f0 0%, #7dd8f5 30%, #a8e8d0 70%, #6dbf72 100%)" }}>
        {/* Header */}
        <div className="relative px-4 py-4 overflow-hidden" style={{ background: "linear-gradient(180deg, #4dc8f0 0%, #7dd8f5 60%, #a8e8d0 100%)" }}>
          <div className="absolute top-1 left-6 w-16 h-5 bg-white rounded-full opacity-80" />
          <div className="absolute top-3 left-10 w-12 h-4 bg-white rounded-full opacity-70" />
          <div className="absolute top-2 right-16 w-20 h-6 bg-white rounded-full opacity-75" />
          <div className="flex items-center gap-3 relative">
            <span style={{ fontSize: fsd(28) }}>📢</span>
            <p className="text-blue-900 font-bold" style={{ fontSize: fs(19) }}>
              {rich(t("public.idInput.header"), { u: "underline" })}
            </p>
          </div>
        </div>

        {/* Input display */}
        <div className="mx-4 mt-3 bg-white rounded-xl border-2 border-blue-400 px-6 py-4 shadow-inner">
          <p className="text-gray-700 text-center tracking-widest font-mono" style={{ fontSize: fs(24), letterSpacing: "0.18em" }}>
            {dotDisplay(front, 6)}&nbsp;&nbsp;-&nbsp;&nbsp;{dotDisplay(back, 7)}
          </p>
        </div>

        {/* Body */}
        <div style={{ flex: 1, display: "flex", gap: 32, padding: "16px 48px 12px", alignItems: "stretch", minHeight: 0 }}>
          {/* Left: notice */}
          <div style={{ flex: 1, background: "rgba(255,255,255,0.85)", borderRadius: 20, padding: "28px 28px", display: "flex", flexDirection: "column", alignItems: "flex-start", justifyContent: "flex-start", boxShadow: "0 4px 16px rgba(0,0,0,0.10)" }}>
            <p style={{ fontSize: fs(20), lineHeight: 2, color: "#1a2a4a", margin: 0, textAlign: "left", fontWeight: 600 }}>
              {rich(t("public.idInput.notice"))}
            </p>
          </div>

          {/* Right: numpad */}
          <div style={{ flex: 1, display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gridAutoRows: "1fr", gap: 12 }}>
            {numpadKeys.map((key) => (
              <button
                key={key}
                onClick={() => handleKey(key)}
                style={{
                  borderRadius: 20,
                  fontWeight: 700,
                  fontSize: fs(key === "del" || key === "clear" ? 20 : 36),
                  background:
                    key === "del" ? "linear-gradient(180deg,#f87171,#dc2626)" :
                    key === "clear" ? "linear-gradient(180deg,#4ade80,#16a34a)" :
                    "linear-gradient(180deg,#f0f4f8,#d8e0ea)",
                  color: key === "del" || key === "clear" ? "#fff" : "#1e3a5f",
                  border: "2px solid",
                  borderColor: key === "del" ? "#991b1b" : key === "clear" ? "#166534" : "#94a3b8",
                  borderBottomWidth: "4px",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  boxShadow: "0 3px 8px rgba(0,0,0,0.18)",
                  transition: "transform 0.08s",
                }}
              >
                {key === "del" ? t("public.idInput.delete") : key === "clear" ? t("public.idInput.clear") : key}
              </button>
            ))}
          </div>
        </div>

        {/* Bottom bar */}
        <div
          className="px-4 py-3 flex items-center"
          style={{ background: "linear-gradient(180deg, #5ab55a 0%, #2d7d2d 100%)" }}
        >
          {/* Left: 첫화면 / 전화면 */}
          <div className="flex gap-3">
            <button
              onClick={reset}
              className="rounded-full flex flex-col items-center justify-center shadow-lg active:scale-95 transition-all"
              style={{ width: box(62), height: box(62), background: "#e53e3e", border: "2px solid #9b2c2c" }}
            >
              <span style={{ fontSize: fs(20) }}>🏠</span>
              <span className="text-white font-bold" style={{ fontSize: fs(11) }}>{t("public.nav.home")}</span>
            </button>
            <BackButton compact boost={1280 / 1080} label={t("public.nav.prev")} onClick={() => setStep(selectedCategory?.id === "national-tax" ? "cert-type" : "sub-doc")} />
          </div>

          {/* Center: breadcrumb */}
          <div className="flex-1 text-center">
            <p className="text-yellow-200" style={{ fontSize: fs(13) }}>
              {crumb()}
            </p>
          </div>

          {/* Right: 확인 */}
          <button
            onClick={() => digits.length === 13 && setStep(selectedCategory?.id === "national-tax" ? "taxpayer-type" : "resident-auth")}
            className="rounded-full flex flex-col items-center justify-center shadow-lg active:scale-95 transition-all"
            style={{
              width: box(62), height: box(62),
              background: digits.length === 13 ? "#3182ce" : "#64748b",
              border: "2px solid",
              borderColor: digits.length === 13 ? "#1e4e8c" : "#334155",
              opacity: digits.length === 13 ? 1 : 0.6,
            }}
          >
            <span style={{ fontSize: fs(20) }}>✓</span>
            <span className="text-white font-bold" style={{ fontSize: fs(11) }}>{t("public.nav.confirm")}</span>
          </button>
        </div>
      </div></PubPage>
    );
  }

  // ── RESIDENT AUTH ─────────────────────────────────────────
  if (step === "resident-auth" && selectedDoc) {
    return (
      <PubPage>
        <div style={{ height: "100%", display: "flex", flexDirection: "column", background: "linear-gradient(180deg, #4dc8f0 0%, #7dd8f5 30%, #a8e8d0 70%, #6dbf72 100%)" }}>

          {/* Blue header bar */}
          <div style={{ background: "linear-gradient(180deg, #1565c0 0%, #1976d2 100%)", padding: "22px 48px", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <p style={{ color: "#fff", fontSize: fs(30), fontWeight: 800, margin: 0, textAlign: "center", textShadow: "0 1px 3px rgba(0,0,0,0.3)" }}>
              {t("public.authMethod.title")}
            </p>
          </div>

          {/* Two auth tiles */}
          <div style={{ flex: 1, display: "flex", gap: 40, padding: "36px 100px 28px", alignItems: "stretch" }}>
            {/* 지문 */}
            <button
              onClick={() => setStep("fingerprint-scan")}
              onMouseDown={(e) => (e.currentTarget.style.transform = "scale(0.97)")}
              onMouseUp={(e) => (e.currentTarget.style.transform = "scale(1)")}
              onMouseLeave={(e) => (e.currentTarget.style.transform = "scale(1)")}
              style={{
                flex: 1, background: "rgba(240,242,245,0.92)", borderRadius: 24, border: "3px solid #bbb",
                display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
                gap: 20, cursor: "pointer", boxShadow: "0 6px 24px rgba(0,0,0,0.13)",
                transition: "transform 0.08s",
              }}
            >
              <div style={{ width: 130, height: 130, background: "linear-gradient(135deg, #ffeaea 0%, #f0f4f8 100%)", borderRadius: 22, display: "flex", alignItems: "center", justifyContent: "center", border: "2px solid #ddd" }}>
                <svg width="88" height="88" viewBox="0 0 88 88" fill="none">
                  {/* Scan frame corners (blue) */}
                  <rect x="3" y="3" width="14" height="2.5" fill="#1565c0" rx="1.2"/>
                  <rect x="3" y="3" width="2.5" height="14" fill="#1565c0" rx="1.2"/>
                  <rect x="71" y="3" width="14" height="2.5" fill="#1565c0" rx="1.2"/>
                  <rect x="82.5" y="3" width="2.5" height="14" fill="#1565c0" rx="1.2"/>
                  <rect x="3" y="82.5" width="14" height="2.5" fill="#1565c0" rx="1.2"/>
                  <rect x="3" y="71" width="2.5" height="14" fill="#1565c0" rx="1.2"/>
                  <rect x="71" y="82.5" width="14" height="2.5" fill="#1565c0" rx="1.2"/>
                  <rect x="82.5" y="71" width="2.5" height="14" fill="#1565c0" rx="1.2"/>
                  {/* Fingerprint icon from finger-print-outline-svgrepo-com.svg */}
                  <g transform="translate(14, 14) scale(0.117)">
                    <path fill="#555" d="M390.42,75.28a10.45,10.45,0,0,1-5.32-1.44C340.72,50.08,302.35,40,256.35,40c-45.77,0-89.23,11.28-128.76,33.84C122,77,115.11,74.8,111.87,69a12.4,12.4,0,0,1,4.63-16.32A281.81,281.81,0,0,1,256.35,16c49.23,0,92.23,11.28,139.39,36.48a12,12,0,0,1,4.85,16.08A11.3,11.3,0,0,1,390.42,75.28Zm-330.79,126a11.73,11.73,0,0,1-6.7-2.16,12.26,12.26,0,0,1-2.78-16.8c22.89-33.6,52-60,86.69-78.48C209.42,65,302.35,64.72,375.16,103.6c34.68,18.48,63.8,44.64,86.69,78a12.29,12.29,0,0,1-2.78,16.8,11.26,11.26,0,0,1-16.18-2.88c-20.8-30.24-47.15-54-78.36-70.56-66.34-35.28-151.18-35.28-217.29.24-31.44,16.8-57.79,40.8-78.59,71A10,10,0,0,1,59.63,201.28ZM204.1,491a10.66,10.66,0,0,1-8.09-3.6C175.9,466.48,165,453,149.55,424c-16-29.52-24.27-65.52-24.27-104.16,0-71.28,58.71-129.36,130.84-129.36S387,248.56,387,319.84a11.56,11.56,0,1,1-23.11,0c0-58.08-48.32-105.36-107.72-105.36S148.4,261.76,148.4,319.84c0,34.56,7.39,66.48,21.49,92.4,14.8,27.6,25,39.36,42.77,58.08a12.67,12.67,0,0,1,0,17A12.44,12.44,0,0,1,204.1,491Zm165.75-44.4c-27.51,0-51.78-7.2-71.66-21.36a129.1,129.1,0,0,1-55-105.36,11.57,11.57,0,1,1,23.12,0,104.28,104.28,0,0,0,44.84,85.44c16.41,11.52,35.6,17,58.72,17a147.41,147.41,0,0,0,24-2.4c6.24-1.2,12.25,3.12,13.4,9.84a11.92,11.92,0,0,1-9.47,13.92A152.28,152.28,0,0,1,369.85,446.56ZM323.38,496a13,13,0,0,1-3-.48c-36.76-10.56-60.8-24.72-86-50.4-32.37-33.36-50.16-77.76-50.16-125.28,0-38.88,31.9-70.56,71.19-70.56s71.2,31.68,71.2,70.56c0,25.68,21.5,46.56,48.08,46.56s48.08-20.88,48.08-46.56c0-90.48-75.13-163.92-167.59-163.92-65.65,0-125.75,37.92-152.79,96.72-9,19.44-13.64,42.24-13.64,67.2,0,18.72,1.61,48.24,15.48,86.64,2.32,6.24-.69,13.2-6.7,15.36a11.34,11.34,0,0,1-14.79-7,276.39,276.39,0,0,1-16.88-95c0-28.8,5.32-55,15.72-77.76,30.75-67,98.94-110.4,173.6-110.4,105.18,0,190.71,84.24,190.71,187.92,0,38.88-31.9,70.56-71.2,70.56s-71.2-31.68-71.2-70.56C303.5,293.92,282,273,255.42,273s-48.08,20.88-48.08,46.56c0,41,15.26,79.44,43.23,108.24,22,22.56,43,35,75.59,44.4,6.24,1.68,9.71,8.4,8.09,14.64A11.39,11.39,0,0,1,323.38,496Z"/>
                  </g>
                </svg>
              </div>
              <span style={{ fontSize: fsd(52), fontWeight: 900, color: "#1a1a1a" }}>{t("public.authMethod.fingerprint")}</span>
              <div style={{ width: 60, height: 60, borderRadius: "50%", border: "2.5px solid #333", display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(255,255,255,0.7)" }}>
                <span style={{ fontSize: fs(26), color: "#222" }}>→</span>
              </div>
            </button>

            {/* 모바일 신분증 — disabled */}
            <button
              disabled
              style={{
                flex: 1, background: "linear-gradient(145deg, #e0e0e0 0%, #c8c8c8 100%)", borderRadius: 24, border: "3px solid #aaa",
                display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
                gap: 20, cursor: "not-allowed", boxShadow: "none",
                opacity: 0.5,
              }}
            >
              <svg width="110" height="90" viewBox="0 0 110 90" fill="none">
                {/* Red diamond */}
                <path d="M55 4 L82 30 L55 46 L28 30 Z" fill="#d63031"/>
                {/* Black diamond */}
                <path d="M55 24 L82 50 L55 66 L28 50 Z" fill="#2d3436"/>
                {/* Blue diamond */}
                <path d="M55 44 L82 70 L55 86 L28 70 Z" fill="#0984e3"/>
              </svg>
              <span style={{ fontSize: fsd(44), fontWeight: 900, color: "#4a2800" }}>{t("public.authMethod.mobileId")}</span>
              <div style={{ width: 60, height: 60, borderRadius: "50%", border: "2.5px solid #7a5500", display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(255,255,255,0.4)" }}>
                <span style={{ fontSize: fs(26), color: "#4a2800" }}>→</span>
              </div>
            </button>
          </div>

          {/* Bottom bar */}
          <div style={{ padding: "10px 40px 14px", background: "linear-gradient(180deg, #5ab55a 0%, #2d7d2d 100%)", display: "flex", alignItems: "center" }}>
            <div style={{ display: "flex", gap: 12 }}>
              <button
                onClick={reset}
                style={{ width: box(70), height: box(70), borderRadius: "50%", background: "#e53e3e", border: "2px solid #9b2c2c", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", cursor: "pointer", boxShadow: "0 3px 8px rgba(0,0,0,0.3)" }}
              >
                <span style={{ fontSize: fs(22) }}>🏠</span>
                <span style={{ color: "#fff", fontWeight: 700, fontSize: fs(12) }}>{t("public.nav.home")}</span>
              </button>
              <BackButton compact boost={1280 / 1080} label={t("public.nav.prev")} onClick={() => setStep("resident-id")} />
            </div>
            <div style={{ flex: 1, textAlign: "center" }}>
              <p style={{ color: "#f5e642", fontSize: fs(16), margin: 0, fontWeight: 600 }}>
                {crumb()}
              </p>
            </div>
          </div>
        </div>
      </PubPage>
    );
  }

  // ── FINGERPRINT SCAN ──────────────────────────────────────
  if (step === "fingerprint-scan" && selectedDoc) {
    return (
      <PubPage>
        <div style={{ height: "100%", display: "flex", flexDirection: "column", background: "linear-gradient(180deg, #4dc8f0 0%, #7dd8f5 35%, #a8e8d0 72%, #6dbf72 100%)" }}>

          {/* Header */}
          <div style={{ padding: "18px 40px", background: "rgba(255,255,255,0.55)", backdropFilter: "blur(2px)", display: "flex", alignItems: "center", gap: 18 }}>
            <span style={{ fontSize: fsd(38), flexShrink: 0 }}>📢</span>
            <p style={{ fontSize: fs(32), fontWeight: 900, color: "#1a2a4a", margin: 0, lineHeight: 1.2 }}>
              {rich(t("public.fingerprint.header"), { blue: { color: "#1565c0" } })}
            </p>
          </div>

          {/* Content box */}
          <div style={{ flex: 1, margin: "8px 16px 6px", background: "rgba(255,255,255,0.72)", borderRadius: 18, padding: "14px 20px 10px", display: "flex", flexDirection: "column", minHeight: 0 }}>
            <p style={{ textAlign: "center", color: "#1565c0", fontSize: fs(22), fontWeight: 800, margin: "0 0 14px", letterSpacing: "0.22em" }}>
              {t("public.fingerprint.guideTitle")}
            </p>

            {/* Three panels — replaced with reference image */}
            <div style={{ flex: 1, minHeight: 0, borderRadius: 12, overflow: "hidden" }}>
              <img
                src="/fingerprint-guide.png"
                alt={t("public.fingerprint.alt")}
                style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "center", display: "block" }}
              />
            </div>

            {/* 사진 속 장치 표기(지문인식기 등)가 한글이라, 한국어가 아닐 때만 사진 3칸에 맞춘 설명을 덧붙인다 */}
            {lang !== "ko" && (
              <div style={{ display: "grid", gridTemplateColumns: "0.9fr 1.55fr 1.2fr", gap: 12, marginTop: 8 }}>
                {(["step1", "step2", "step3"] as const).map((id) => (
                  <p key={id} style={{ margin: 0, textAlign: "center", fontSize: fs(16), fontWeight: 700, color: "#1a2a4a", lineHeight: 1.3, overflowWrap: "anywhere" }}>
                    {rich(t(`public.fingerprint.${id}`))}
                  </p>
                ))}
              </div>
            )}

            {/* Progress bar */}
            <div style={{ height: 12, background: "#b8c8d8", borderRadius: 6, marginTop: 10, overflow: "hidden" }}>
              <div style={{ width: "45%", height: "100%", background: "linear-gradient(90deg, #1565c0, #42a5f5)", borderRadius: 6 }} />
            </div>
          </div>

          {/* Bottom bar */}
          <div style={{ padding: "10px 40px 14px", background: "linear-gradient(180deg, #5ab55a 0%, #2d7d2d 100%)", display: "flex", alignItems: "center" }}>
            <div style={{ display: "flex", gap: 12 }}>
              <button onClick={reset} style={{ width: box(70), height: box(70), borderRadius: "50%", background: "#e53e3e", border: "2px solid #9b2c2c", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", cursor: "pointer", boxShadow: "0 3px 8px rgba(0,0,0,0.3)" }}>
                <span style={{ fontSize: fs(22) }}>🏠</span>
                <span style={{ color: "#fff", fontWeight: 700, fontSize: fs(12) }}>{t("public.nav.home")}</span>
              </button>
              <BackButton compact boost={1280 / 1080} label={t("public.nav.prev")} onClick={() => setStep("resident-auth")} />
            </div>
            <div style={{ flex: 1, textAlign: "center" }}>
              <p style={{ color: "#f5e642", fontSize: fs(16), margin: 0, fontWeight: 600 }}>
                {crumb()}
              </p>
            </div>
            <button
              onClick={() => setStep(selectedCategory?.id === "family-reg" ? "id-visibility" : "recipient-select")}
              style={{ background: "#3182ce", border: "none", borderRadius: 14, padding: "12px 24px", color: "#fff", fontSize: fs(16), fontWeight: 700, cursor: "pointer", boxShadow: "0 3px 8px rgba(0,0,0,0.25)" }}
            >
              {t("public.fingerprint.done")}
            </button>
          </div>
        </div>
      </PubPage>
    );
  }

  // ── RECIPIENT SELECT ──────────────────────────────────────
  if (step === "recipient-select" && selectedDoc) {
    const frontId = residentId.slice(0, 6);
    const displayId = frontId ? `${frontId} - *******` : "------ - *******";

    return (
      <PubPage>
        <div style={{ height: "100%", display: "flex", flexDirection: "column", background: "linear-gradient(180deg, #4dc8f0 0%, #7dd8f5 35%, #a8e8d0 72%, #6dbf72 100%)" }}>

          {/* Header */}
          <div style={{ padding: "22px 48px", display: "flex", alignItems: "center", gap: 18 }}>
            <span style={{ fontSize: fsd(42), flexShrink: 0 }}>📢</span>
            <p style={{ fontSize: fs(34), fontWeight: 900, color: "#1a2a4a", margin: 0 }}>
              {t("public.recipient.title")}
            </p>
          </div>

          {/* Content box */}
          <div style={{ flex: 1, margin: "0 28px 10px", background: "rgba(255,255,255,0.78)", borderRadius: 16, overflowY: "auto", display: "flex", flexDirection: "column" }}>

            {/* Table header */}
            <div style={{ background: "linear-gradient(180deg, #5b9bd5 0%, #2f6abf 100%)", display: "grid", gridTemplateColumns: "90px 1fr 1.6fr 1fr", padding: "14px 20px 14px 16px", alignItems: "center" }}>
              {(["colSelect", "colName", "colResidentNo", "colRelation"] as const).map((col, i, arr) => (
                <span key={col} style={{ color: "#fff", fontSize: fs(20), fontWeight: 700, textAlign: "center", borderRight: i < arr.length - 1 ? "1.5px solid rgba(255,255,255,0.45)" : "none" }}>
                  {t(`public.recipient.${col}`)}
                </span>
              ))}
            </div>

            {/* Rows area + scroll arrows */}
            <div style={{ flex: 1, display: "flex", gap: 0, padding: "18px 16px 18px 16px" }}>
              <div style={{ flex: 1 }}>
                {/* Selectable row */}
                <button
                  onClick={() => setRecipientSelected(v => !v)}
                  style={{
                    display: "grid", gridTemplateColumns: "90px 1fr 1.6fr 1fr",
                    background: recipientSelected
                      ? "linear-gradient(180deg, #f5e07a 0%, #e8c535 100%)"
                      : "rgba(255,255,255,0.85)",
                    border: recipientSelected ? "2.5px solid #c8a010" : "2.5px solid #ccc",
                    borderRadius: 10, padding: "16px 12px", alignItems: "center",
                    boxShadow: "0 3px 10px rgba(0,0,0,0.14)",
                    width: "100%", cursor: "pointer", transition: "background 0.15s, border-color 0.15s",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "center" }}>
                    {recipientSelected ? (
                      <div style={{ width: 38, height: 38, background: "#7a1515", borderRadius: 7, display: "flex", alignItems: "center", justifyContent: "center", border: "2px solid #5a0e0e" }}>
                        <span style={{ color: "#fff", fontSize: fs(22), fontWeight: 900, lineHeight: 1 }}>✓</span>
                      </div>
                    ) : (
                      <div style={{ width: 38, height: 38, borderRadius: 7, border: "2px solid #aaa", background: "rgba(255,255,255,0.9)" }} />
                    )}
                  </div>
                  <span style={{ fontSize: fs(22), fontWeight: 700, color: "#1a1a1a", textAlign: "center" }}>{t("public.sample.name")}</span>
                  <span style={{ fontSize: fs(20), fontWeight: 600, color: "#1a1a1a", textAlign: "center", fontFamily: "monospace", letterSpacing: "0.05em" }}>{displayId}</span>
                  <span style={{ fontSize: fs(22), fontWeight: 700, color: "#1a1a1a", textAlign: "center" }}>{t("public.sample.self")}</span>
                </button>
              </div>

              {/* Up / pagination / down */}
              <div style={{ width: 72, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "space-between", paddingLeft: 12 }}>
                <button style={{ width: 54, height: 54, borderRadius: "50%", background: "#dde4ec", border: "2px solid #a8b8cc", display: "flex", alignItems: "center", justifyContent: "center", cursor: "default" }}>
                  <span style={{ fontSize: fs(26), color: "#2d4a6a" }}>▲</span>
                </button>
                <span style={{ fontSize: fs(18), fontWeight: 700, color: "#445" }}>1/1</span>
                <button style={{ width: 54, height: 54, borderRadius: "50%", background: "#dde4ec", border: "2px solid #a8b8cc", display: "flex", alignItems: "center", justifyContent: "center", cursor: "default" }}>
                  <span style={{ fontSize: fs(26), color: "#2d4a6a" }}>▼</span>
                </button>
              </div>
            </div>
          </div>

          {/* Bottom bar */}
          <div style={{ padding: "10px 36px 14px", background: "linear-gradient(180deg, #5ab55a 0%, #2d7d2d 100%)", display: "flex", alignItems: "center", gap: 12 }}>
            {/* 첫화면 / 전화면 */}
            <button onClick={reset} style={{ width: box(70), height: box(70), borderRadius: "50%", background: "#e53e3e", border: "2px solid #9b2c2c", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0 }}>
              <span style={{ fontSize: fs(22) }}>🏠</span>
              <span style={{ color: "#fff", fontWeight: 700, fontSize: fs(12) }}>{t("public.nav.home")}</span>
            </button>
            <BackButton compact boost={1280 / 1080} label={t("public.nav.prev")} onClick={() => setStep("fingerprint-scan")} />

            {/* Breadcrumb */}
            <div style={{ flex: 1, textAlign: "center" }}>
              <p style={{ color: "#f5e642", fontSize: fs(15), margin: 0, fontWeight: 600 }}>
                {crumb()}
              </p>
            </div>

            {/* 선택 */}
            <button style={{ width: box(70), height: box(70), borderRadius: "50%", background: "#444", border: "2px solid #222", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0 }}>
              <span style={{ fontSize: fs(22) }}>👆</span>
              <span style={{ color: "#e53e3e", fontWeight: 800, fontSize: fs(13) }}>{t("public.nav.select")}</span>
            </button>

            {/* 확인 */}
            <button
              onClick={() => recipientSelected && setStep(selectedCategory?.id === "health-welfare" ? "quantity" : "notice")}
              style={{
                width: box(70), height: box(70), borderRadius: "50%",
                background: recipientSelected ? "#3182ce" : "#7a9ab8",
                border: recipientSelected ? "2px solid #1e4e8c" : "2px solid #506070",
                display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
                cursor: recipientSelected ? "pointer" : "default",
                flexShrink: 0,
                boxShadow: recipientSelected ? "0 3px 8px rgba(0,0,0,0.3)" : "none",
                opacity: recipientSelected ? 1 : 0.55,
              }}
            >
              <span style={{ fontSize: fs(24), color: "#fff" }}>✓</span>
              <span style={{ color: "#fff", fontWeight: 700, fontSize: fs(13) }}>{t("public.nav.confirm")}</span>
            </button>
          </div>
        </div>
      </PubPage>
    );
  }

  // ── NOTICE ────────────────────────────────────────────────
  if (step === "notice" && selectedDoc) {
    return (
      <PubPage>
        <div style={{ height: "100%", display: "flex", flexDirection: "column", background: "linear-gradient(180deg, #4dc8f0 0%, #7dd8f5 35%, #a8e8d0 72%, #6dbf72 100%)" }}>

          {/* [ 안 내 ] header */}
          <div style={{ padding: "20px 48px 14px", display: "flex", justifyContent: "center", alignItems: "center" }}>
            <p style={{ fontSize: fs(34), fontWeight: 900, color: "#cc1111", margin: 0, letterSpacing: "0.35em", textShadow: "0 1px 2px rgba(0,0,0,0.15)" }}>
              {t("public.notice.header")}
            </p>
          </div>

          {/* Content box */}
          <div style={{ flex: 1, margin: "0 28px 10px", background: "rgba(255,255,255,0.82)", borderRadius: 18, padding: "24px 40px", display: "flex", flexDirection: "column", justifyContent: "space-evenly", overflowY: "auto" }}>

            {/* Main notice paragraph */}
            <p style={{ fontSize: fs(fz(28, 25)), fontWeight: 700, color: "#1a2a4a", margin: 0, lineHeight: fz(1.7, 1.5), textAlign: "center" }}>
              {rich(t("public.notice.main", { doc: docName(selectedDoc) }), { blue: { color: "#1a4abf" }, red: { color: "#cc1111" } })}
            </p>

            {/* Bullet 1 */}
            <div style={{ display: "flex", alignItems: "flex-start", gap: 14 }}>
              <span style={{ fontSize: fs(28), flexShrink: 0, marginTop: 2 }}>🟠</span>
              <p style={{ fontSize: fs(fz(26, 23)), color: "#1a2a4a", margin: 0, lineHeight: 1.6, fontWeight: 600 }}>
                {rich(t("public.notice.bullet1"), { blueB: { color: "#1a4abf", fontWeight: 700 } })}
              </p>
            </div>

            {/* Divider */}
            <div style={{ height: 3, background: "linear-gradient(90deg, #2a9a2a, #6abf6a)", borderRadius: 2 }} />

            {/* Bullet 2 */}
            <div style={{ display: "flex", alignItems: "flex-start", gap: 14 }}>
              <span style={{ fontSize: fs(28), flexShrink: 0, marginTop: 2 }}>🟠</span>
              <div>
                <p style={{ fontSize: fs(fz(26, 23)), color: "#1a2a4a", margin: 0, lineHeight: fz(1.7, 1.5), fontWeight: 600 }}>
                  {rich(t("public.notice.bullet2"), { redB: { color: "#cc1111", fontWeight: 800 } })}
                </p>
                <p style={{ fontSize: fs(fz(20, 18)), color: "#556", margin: "10px 0 0", fontWeight: 500 }}>
                  {t("public.notice.footnote")}
                </p>
              </div>
            </div>
          </div>

          {/* Bottom bar */}
          <div style={{ padding: "10px 36px 14px", background: "linear-gradient(180deg, #5ab55a 0%, #2d7d2d 100%)", display: "flex", alignItems: "center", gap: 12 }}>
            <button onClick={reset} style={{ width: box(70), height: box(70), borderRadius: "50%", background: "#e53e3e", border: "2px solid #9b2c2c", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0 }}>
              <span style={{ fontSize: fs(22) }}>🏠</span>
              <span style={{ color: "#fff", fontWeight: 700, fontSize: fs(12) }}>{t("public.nav.home")}</span>
            </button>
            <BackButton compact boost={1280 / 1080} label={t("public.nav.prev")} onClick={() => setStep("recipient-select")} />
            <div style={{ flex: 1, textAlign: "center" }}>
              <p style={{ color: "#f5e642", fontSize: fs(15), margin: 0, fontWeight: 600 }}>
                {crumb()}
              </p>
            </div>
            <button onClick={() => setStep("options")} style={{ width: box(70), height: box(70), borderRadius: "50%", background: "#3182ce", border: "2px solid #1e4e8c", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0, boxShadow: "0 3px 8px rgba(0,0,0,0.3)" }}>
              <span style={{ fontSize: fs(24), color: "#fff" }}>✓</span>
              <span style={{ color: "#fff", fontWeight: 700, fontSize: fs(13) }}>{t("public.nav.confirm")}</span>
            </button>
          </div>
        </div>
      </PubPage>
    );
  }

  // ── TAX PERIOD ────────────────────────────────────────────
  if (step === "tax-period" && selectedDoc) {
    const valBox: React.CSSProperties = {
      background: "#fff", border: "2.5px solid #5a90d8", borderRadius: 12,
      padding: "10px 18px", fontSize: fs(40), fontWeight: 900, color: "#1a1a1a",
      minWidth: 114, textAlign: "center" as const, display: "inline-block",
    };
    const lbl: React.CSSProperties = { fontSize: fs(32), fontWeight: 700, color: "#1a1a1a" };
    const chBtn: React.CSSProperties = {
      background: "#f0f0f0", border: "2px solid #aaa", borderRadius: 12,
      padding: "10px 22px", fontSize: fs(28), fontWeight: 700,
      cursor: "pointer", color: "#1a1a1a", letterSpacing: "0.25em",
    };
    const adjBtn: React.CSSProperties = {
      background: "#e8f0f8", border: "1.5px solid #7ab0d8", borderRadius: 8,
      width: 42, height: 42, fontSize: fs(20), cursor: "pointer",
      display: "flex", alignItems: "center", justifyContent: "center",
      fontWeight: 900, color: "#1a3a6a",
    };

    const renderRow = (
      which: "from" | "to",
      period: { year: number; month: number },
      setPeriod: React.Dispatch<React.SetStateAction<{ year: number; month: number }>>,
    ) => {
      const isEditing = editingPeriod === which;
      // 어순과 월 표기는 번역문 한 문장이 정한다. ko "{year} 년 {month} 월부터" · en "From {monthName} {year}"
      // {month}는 숫자, {monthName}은 그 언어의 월 이름이 든 상자로 바뀐다. 상자 사이의 글자는 lbl로 보인다.
      const monthName = formatDateTime(new Date(period.year, period.month - 1, 1), lang, { month: "long" });
      const yearBox = <span style={valBox}>{period.year}</span>;
      const monthBox = (value: React.ReactNode) => <span style={valBox}>{value}</span>;
      const editable = (box: React.ReactNode, up: () => void, down: () => void) => !isEditing ? box : (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 5 }}>
          <button style={adjBtn} onClick={up}>▲</button>
          {box}
          <button style={adjBtn} onClick={down}>▼</button>
        </div>
      );
      const yearPart = editable(
        yearBox,
        () => setPeriod(p => ({ ...p, year: p.year + 1 })),
        () => setPeriod(p => ({ ...p, year: Math.max(2000, p.year - 1) })),
      );
      const monthPart = (value: React.ReactNode) => editable(
        monthBox(value),
        () => setPeriod(p => ({ ...p, month: p.month === 12 ? 1 : p.month + 1 })),
        () => setPeriod(p => ({ ...p, month: p.month === 1 ? 12 : p.month - 1 })),
      );
      return (
        <div style={{ flex: 1, display: "flex", alignItems: "center", gap: 18, padding: "0 40px", borderBottom: which === "from" ? "1.5px solid #ccd8e8" : "none", position: "relative" }}>
          {slots(
            t(which === "from" ? "public.taxPeriod.fromRow" : "public.taxPeriod.toRow"),
            { year: yearPart, month: monthPart(period.month), monthName: monthPart(monthName) },
            (label) => <span style={lbl}>{label}</span>,
          )}
          {isEditing ? (
            <button
              style={{ ...chBtn, background: "#d8f0d8", borderColor: "#5ab55a", color: "#2d5a2d" }}
              onClick={() => setEditingPeriod(null)}
            >{t("public.taxPeriod.done")}</button>
          ) : (
            <button style={chBtn} onClick={() => setEditingPeriod(which)}>{t("public.taxPeriod.change")}</button>
          )}
        </div>
      );
    };

    return (
      <PubPage>
        <div style={{ height: "100%", display: "flex", flexDirection: "column", background: "linear-gradient(180deg, #4dc8f0 0%, #7dd8f5 35%, #a8e8d0 72%, #6dbf72 100%)" }}>

          {/* Header */}
          <div style={{ padding: "18px 40px 14px", display: "flex", justifyContent: "center" }}>
            <p style={{ fontSize: fs(28), fontWeight: 800, color: "#1a3a6a", margin: 0 }}>
              {t("public.taxPeriod.title")}
            </p>
          </div>

          {/* Content box */}
          <div style={{ flex: 1, margin: "0 24px 12px", background: "rgba(255,255,255,0.80)", borderRadius: 18, display: "flex", flexDirection: "column", overflowY: "auto", position: "relative" }}>
            <svg style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0.05 }} viewBox="0 0 900 500" preserveAspectRatio="xMidYMid meet">
              {[1,2,3,4,5,6,7,8,9,10].map(i => (
                <ellipse key={i} cx="450" cy="250" rx={i * 75} ry={i * 38} fill="none" stroke="#4a90d9" strokeWidth="1.2" />
              ))}
            </svg>

            {renderRow("from", taxPeriodFrom, setTaxPeriodFrom)}
            {renderRow("to", taxPeriodTo, setTaxPeriodTo)}

            {/* Warning */}
            <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", padding: "0 48px", position: "relative" }}>
              <p style={{ fontSize: fs(22), color: "#1a1a1a", margin: 0, textAlign: "center", lineHeight: 1.8, fontWeight: 500 }}>
                {rich(t("public.taxPeriod.warning"), { red: { color: "#cc1111", fontWeight: 700 } })}
              </p>
            </div>
          </div>

          {/* Bottom bar */}
          <div style={{ padding: "10px 40px 14px", background: "linear-gradient(180deg, #5ab55a 0%, #2d7d2d 100%)", display: "flex", alignItems: "center" }}>
            <div style={{ display: "flex", gap: 12 }}>
              <button onClick={reset} style={{ width: box(70), height: box(70), borderRadius: "50%", background: "#e53e3e", border: "2px solid #9b2c2c", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", cursor: "pointer", boxShadow: "0 3px 8px rgba(0,0,0,0.3)" }}>
                <span style={{ fontSize: fs(22) }}>🏠</span>
                <span style={{ color: "#fff", fontWeight: 700, fontSize: fs(12) }}>{t("public.nav.home")}</span>
              </button>
              <BackButton compact boost={1280 / 1080} label={t("public.nav.prev")} onClick={() => setStep("tax-item")} />
            </div>
            <div style={{ flex: 1, textAlign: "center" }}>
              <p style={{ color: "#f5e642", fontSize: fs(15), margin: 0, fontWeight: 600 }}>
                {crumb()}
              </p>
            </div>
            <button
              onClick={() => setStep("id-visibility")}
              style={{ width: box(70), height: box(70), borderRadius: "50%", background: "#3182ce", border: "2px solid #1e4e8c", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0, boxShadow: "0 3px 8px rgba(0,0,0,0.3)" }}
            >
              <span style={{ fontSize: fs(24), color: "#fff" }}>✓</span>
              <span style={{ color: "#fff", fontWeight: 700, fontSize: fs(13) }}>{t("public.nav.confirm")}</span>
            </button>
          </div>
        </div>
      </PubPage>
    );
  }

  // ── ID VISIBILITY ──────────────────────────────────────────
  if (step === "id-visibility" && selectedDoc) {
    const idPanels: { key: "public" | "private"; label: string; example: string; desc: string }[] = [
      { key: "public",  label: t("public.visibility.public"),  example: t("public.visibility.idExamplePublic"),  desc: t("public.visibility.idDescPublic") },
      { key: "private", label: t("public.visibility.private"), example: t("public.visibility.idExamplePrivate"), desc: t("public.visibility.idDescPrivate") },
    ];
    return (
      <PubPage>
        <div style={{ height: "100%", display: "flex", flexDirection: "column", background: "linear-gradient(180deg, #4dc8f0 0%, #7dd8f5 35%, #a8e8d0 72%, #6dbf72 100%)" }}>
          <div style={{ background: "linear-gradient(180deg, #1565c0 0%, #1976d2 100%)", padding: "22px 48px", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <p style={{ color: "#fff", fontSize: fs(30), fontWeight: 800, margin: 0, textAlign: "center", textShadow: "0 1px 3px rgba(0,0,0,0.3)" }}>
              {t("public.visibility.idTitle")}
            </p>
          </div>
          <div style={{ flex: 1, display: "flex", gap: 40, padding: "36px 100px 28px", alignItems: "stretch" }}>
            {idPanels.map(panel => (
              <button
                key={panel.key}
                onClick={() => { setIdVisible(panel.key); setStep(selectedCategory?.id === "family-reg" ? "quantity" : "addr-visibility"); }}
                onMouseDown={e => (e.currentTarget.style.transform = "scale(0.97)")}
                onMouseUp={e => (e.currentTarget.style.transform = "scale(1)")}
                onMouseLeave={e => (e.currentTarget.style.transform = "scale(1)")}
                style={{
                  flex: 1, background: "rgba(240,242,245,0.92)", borderRadius: 24, border: "3px solid #bbb",
                  display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
                  gap: 20, cursor: "pointer", boxShadow: "0 6px 24px rgba(0,0,0,0.13)",
                  transition: "transform 0.08s",
                }}
              >
                <span style={{ fontSize: fsd(52), fontWeight: 900, color: "#1a1a1a" }}>{panel.label}</span>
                <span style={{ fontSize: fs(20), color: "#1565c0", fontFamily: "monospace", fontWeight: 700 }}>{panel.example}</span>
                <span style={{ fontSize: fs(16), color: "#444", textAlign: "center" }}>{panel.desc}</span>
              </button>
            ))}
          </div>
          <div style={{ padding: "10px 40px 14px", background: "linear-gradient(180deg, #5ab55a 0%, #2d7d2d 100%)", display: "flex", alignItems: "center" }}>
            <div style={{ display: "flex", gap: 12 }}>
              <button onClick={reset} style={{ width: box(70), height: box(70), borderRadius: "50%", background: "#e53e3e", border: "2px solid #9b2c2c", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", cursor: "pointer", boxShadow: "0 3px 8px rgba(0,0,0,0.3)" }}>
                <span style={{ fontSize: fs(22) }}>🏠</span>
                <span style={{ color: "#fff", fontWeight: 700, fontSize: fs(12) }}>{t("public.nav.home")}</span>
              </button>
              <BackButton compact boost={1280 / 1080} label={t("public.nav.prev")} onClick={() => setStep(selectedCategory?.id === "family-reg" ? "fingerprint-scan" : "tax-period")} />
            </div>
            <div style={{ flex: 1, textAlign: "center" }}>
              <p style={{ color: "#f5e642", fontSize: fs(15), margin: 0, fontWeight: 600 }}>
                {crumb()}
              </p>
            </div>
            <div style={{ width: box(70), flexShrink: 0 }} />
          </div>
        </div>
      </PubPage>
    );
  }

  // ── ADDR VISIBILITY ────────────────────────────────────────
  if (step === "addr-visibility" && selectedDoc) {
    const addrPanels: { key: "public" | "private"; label: string; example: string; desc: string }[] = [
      { key: "public",  label: t("public.visibility.public"),  example: t("public.visibility.addrExamplePublic"),  desc: t("public.visibility.addrDescPublic") },
      { key: "private", label: t("public.visibility.private"), example: t("public.visibility.addrExamplePrivate"), desc: t("public.visibility.addrDescPrivate") },
    ];
    return (
      <PubPage>
        <div style={{ height: "100%", display: "flex", flexDirection: "column", background: "linear-gradient(180deg, #4dc8f0 0%, #7dd8f5 35%, #a8e8d0 72%, #6dbf72 100%)" }}>
          <div style={{ background: "linear-gradient(180deg, #1565c0 0%, #1976d2 100%)", padding: "22px 48px", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <p style={{ color: "#fff", fontSize: fs(30), fontWeight: 800, margin: 0, textAlign: "center", textShadow: "0 1px 3px rgba(0,0,0,0.3)" }}>
              {t("public.visibility.addrTitle")}
            </p>
          </div>
          <div style={{ flex: 1, display: "flex", gap: 40, padding: "36px 100px 28px", alignItems: "stretch" }}>
            {addrPanels.map(panel => (
              <button
                key={panel.key}
                onClick={() => { setAddrVisible(panel.key); setStep("use-purpose"); }}
                onMouseDown={e => (e.currentTarget.style.transform = "scale(0.97)")}
                onMouseUp={e => (e.currentTarget.style.transform = "scale(1)")}
                onMouseLeave={e => (e.currentTarget.style.transform = "scale(1)")}
                style={{
                  flex: 1, background: "rgba(240,242,245,0.92)", borderRadius: 24, border: "3px solid #bbb",
                  display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
                  gap: 20, cursor: "pointer", boxShadow: "0 6px 24px rgba(0,0,0,0.13)",
                  transition: "transform 0.08s",
                }}
              >
                <span style={{ fontSize: fsd(52), fontWeight: 900, color: "#1a1a1a" }}>{panel.label}</span>
                <span style={{ fontSize: fs(18), color: "#1565c0", fontFamily: "monospace", fontWeight: 700 }}>{panel.example}</span>
                <span style={{ fontSize: fs(16), color: "#444", textAlign: "center" }}>{panel.desc}</span>
              </button>
            ))}
          </div>
          <div style={{ padding: "10px 40px 14px", background: "linear-gradient(180deg, #5ab55a 0%, #2d7d2d 100%)", display: "flex", alignItems: "center" }}>
            <div style={{ display: "flex", gap: 12 }}>
              <button onClick={reset} style={{ width: box(70), height: box(70), borderRadius: "50%", background: "#e53e3e", border: "2px solid #9b2c2c", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", cursor: "pointer", boxShadow: "0 3px 8px rgba(0,0,0,0.3)" }}>
                <span style={{ fontSize: fs(22) }}>🏠</span>
                <span style={{ color: "#fff", fontWeight: 700, fontSize: fs(12) }}>{t("public.nav.home")}</span>
              </button>
              <BackButton compact boost={1280 / 1080} label={t("public.nav.prev")} onClick={() => setStep("id-visibility")} />
            </div>
            <div style={{ flex: 1, textAlign: "center" }}>
              <p style={{ color: "#f5e642", fontSize: fs(15), margin: 0, fontWeight: 600 }}>
                {crumb()}
              </p>
            </div>
            <div style={{ width: box(70), flexShrink: 0 }} />
          </div>
        </div>
      </PubPage>
    );
  }

  // ── USE PURPOSE ────────────────────────────────────────────
  if (step === "use-purpose" && selectedDoc) {
    return (
      <PubPage>
        <div style={{ height: "100%", display: "flex", flexDirection: "column", background: "linear-gradient(180deg, #4dc8f0 0%, #7dd8f5 35%, #a8e8d0 72%, #6dbf72 100%)" }}>
          <div style={{ background: "linear-gradient(180deg, #1565c0 0%, #1976d2 100%)", padding: "22px 48px", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <p style={{ color: "#fff", fontSize: fs(30), fontWeight: 800, margin: 0, textAlign: "center", textShadow: "0 1px 3px rgba(0,0,0,0.3)" }}>
              {t("public.usePurpose.title")}
            </p>
          </div>
          <div style={{ flex: 1, margin: "0 36px 16px", background: "rgba(255,255,255,0.82)", borderRadius: 20, padding: "32px 48px", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 24, width: "100%" }}>
              {USE_PURPOSE_IDS.map(p => (
                <button
                  key={p}
                  onClick={() => { setUsePurpose(p); setStep("submission-dest"); }}
                  onMouseDown={e => (e.currentTarget.style.transform = "scale(0.96)")}
                  onMouseUp={e => (e.currentTarget.style.transform = "scale(1)")}
                  onMouseLeave={e => (e.currentTarget.style.transform = "scale(1)")}
                  style={{
                    height: 130, borderRadius: 20,
                    background: "rgba(255,255,255,0.92)", border: "2.5px solid #888",
                    borderBottomWidth: "4px",
                    fontSize: fs(30), fontWeight: 900, color: "#1a2a4a",
                    cursor: "pointer", boxShadow: "0 4px 14px rgba(0,0,0,0.14)",
                    transition: "transform 0.08s",
                    padding: "0 12px", overflowWrap: "anywhere",
                  }}
                >
                  {tx(`public.usePurpose.items.${p}`)}
                </button>
              ))}
            </div>
          </div>
          <div style={{ padding: "10px 40px 14px", background: "linear-gradient(180deg, #5ab55a 0%, #2d7d2d 100%)", display: "flex", alignItems: "center" }}>
            <div style={{ display: "flex", gap: 12 }}>
              <button onClick={reset} style={{ width: box(70), height: box(70), borderRadius: "50%", background: "#e53e3e", border: "2px solid #9b2c2c", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", cursor: "pointer", boxShadow: "0 3px 8px rgba(0,0,0,0.3)" }}>
                <span style={{ fontSize: fs(22) }}>🏠</span>
                <span style={{ color: "#fff", fontWeight: 700, fontSize: fs(12) }}>{t("public.nav.home")}</span>
              </button>
              <BackButton compact boost={1280 / 1080} label={t("public.nav.prev")} onClick={() => setStep("addr-visibility")} />
            </div>
            <div style={{ flex: 1, textAlign: "center" }}>
              <p style={{ color: "#f5e642", fontSize: fs(15), margin: 0, fontWeight: 600 }}>
                {crumb()}
              </p>
            </div>
            <div style={{ width: box(70), flexShrink: 0 }} />
          </div>
        </div>
      </PubPage>
    );
  }

  // ── SUBMISSION DEST ────────────────────────────────────────
  if (step === "submission-dest" && selectedDoc) {
    return (
      <PubPage>
        <div style={{ height: "100%", display: "flex", flexDirection: "column", background: "linear-gradient(180deg, #4dc8f0 0%, #7dd8f5 35%, #a8e8d0 72%, #6dbf72 100%)" }}>
          <div style={{ background: "linear-gradient(180deg, #1565c0 0%, #1976d2 100%)", padding: "22px 48px", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <p style={{ color: "#fff", fontSize: fs(30), fontWeight: 800, margin: 0, textAlign: "center", textShadow: "0 1px 3px rgba(0,0,0,0.3)" }}>
              {t("public.submission.title")}
            </p>
          </div>
          <div style={{ flex: 1, margin: "0 36px 16px", background: "rgba(255,255,255,0.82)", borderRadius: 20, padding: "32px 48px", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 24, width: "100%" }}>
              {SUBMISSION_DEST_IDS.map(d => (
                <button
                  key={d}
                  onClick={() => { setSubmissionDest(d); setStep("tax-quantity"); }}
                  onMouseDown={e => (e.currentTarget.style.transform = "scale(0.96)")}
                  onMouseUp={e => (e.currentTarget.style.transform = "scale(1)")}
                  onMouseLeave={e => (e.currentTarget.style.transform = "scale(1)")}
                  style={{
                    height: 130, borderRadius: 20,
                    background: "rgba(255,255,255,0.92)", border: "2.5px solid #888",
                    borderBottomWidth: "4px",
                    fontSize: fs(30), fontWeight: 900, color: "#1a2a4a",
                    cursor: "pointer", boxShadow: "0 4px 14px rgba(0,0,0,0.14)",
                    transition: "transform 0.08s",
                    padding: "0 12px", overflowWrap: "anywhere",
                  }}
                >
                  {tx(`public.submission.items.${d}`)}
                </button>
              ))}
            </div>
          </div>
          <div style={{ padding: "10px 40px 14px", background: "linear-gradient(180deg, #5ab55a 0%, #2d7d2d 100%)", display: "flex", alignItems: "center" }}>
            <div style={{ display: "flex", gap: 12 }}>
              <button onClick={reset} style={{ width: box(70), height: box(70), borderRadius: "50%", background: "#e53e3e", border: "2px solid #9b2c2c", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", cursor: "pointer", boxShadow: "0 3px 8px rgba(0,0,0,0.3)" }}>
                <span style={{ fontSize: fs(22) }}>🏠</span>
                <span style={{ color: "#fff", fontWeight: 700, fontSize: fs(12) }}>{t("public.nav.home")}</span>
              </button>
              <BackButton compact boost={1280 / 1080} label={t("public.nav.prev")} onClick={() => setStep("use-purpose")} />
            </div>
            <div style={{ flex: 1, textAlign: "center" }}>
              <p style={{ color: "#f5e642", fontSize: fs(15), margin: 0, fontWeight: 600 }}>
                {crumb()}
              </p>
            </div>
            <div style={{ width: box(70), flexShrink: 0 }} />
          </div>
        </div>
      </PubPage>
    );
  }

  // ── TAX QUANTITY ───────────────────────────────────────────
  if (step === "tax-quantity" && selectedDoc) {
    const maskId = (id: string) => id.length === 13 ? id.slice(0, 6) + "-" + id[6] + "******" : id;
    // 기간 표기도 언어별 문장이 정한다. ko "2026.01 ~ 2026.05" · en "Jan 2026 – May 2026"
    const shortMonth = (p: { year: number; month: number }) => formatDateTime(new Date(p.year, p.month - 1, 1), lang, { month: "short" });
    const periodLabel = t("public.taxQuantity.periodRange", {
      fromYear: taxPeriodFrom.year, fromMonth: taxPeriodFrom.month, fromMonth2: String(taxPeriodFrom.month).padStart(2, "0"), fromMonthName: shortMonth(taxPeriodFrom),
      toYear: taxPeriodTo.year, toMonth: taxPeriodTo.month, toMonth2: String(taxPeriodTo.month).padStart(2, "0"), toMonthName: shortMonth(taxPeriodTo),
    });
    const none = t("public.summary.none");
    const summaryRows: [string, string][] = [
      [t("public.taxQuantity.certificate"), flat(docName(selectedDoc))],
      [t("public.taxQuantity.taxItem"), selectedTaxItem ? tx(`public.taxItem.items.${selectedTaxItem}`) : none],
      [t("public.taxQuantity.period"), periodLabel],
      [t("public.taxQuantity.residentNo"), maskId(residentId)],
      [t("public.taxQuantity.addr"), addrVisible === "public" ? t("public.visibility.public") : t("public.visibility.private")],
      [t("public.taxQuantity.purpose"), usePurpose ? tx(`public.usePurpose.items.${usePurpose}`) : none],
      [t("public.taxQuantity.dest"), submissionDest ? tx(`public.submission.items.${submissionDest}`) : none],
    ];
    return (
      <PubPage>
        <div style={{ height: "100%", display: "flex", flexDirection: "column", background: "linear-gradient(180deg, #4dc8f0 0%, #7dd8f5 35%, #a8e8d0 72%, #6dbf72 100%)" }}>
          <div style={{ background: "linear-gradient(180deg, #1565c0 0%, #1976d2 100%)", padding: "22px 48px", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <p style={{ color: "#fff", fontSize: fs(30), fontWeight: 800, margin: 0, textAlign: "center", textShadow: "0 1px 3px rgba(0,0,0,0.3)" }}>
              {t("public.taxQuantity.title")}
            </p>
          </div>
          <div style={{ flex: 1, margin: "0 36px 16px", display: "flex", gap: 24, overflowY: "auto" }}>
            {/* Left summary */}
            <div style={{ flex: 1.2, background: "rgba(255,255,255,0.82)", borderRadius: 20, padding: "28px 32px", display: "flex", flexDirection: "column" }}>
              <p style={{ fontSize: fs(20), fontWeight: 800, color: "#1a2a4a", margin: "0 0 14px", borderBottom: "2px solid #1565c0", paddingBottom: 10 }}>{t("public.summary.title")}</p>
              {summaryRows.map(([label, value], i) => (
                <div key={i} style={{ display: "flex", borderBottom: "1px solid #dde4ef", padding: "11px 0" }}>
                  <span style={{ width: box(130), fontSize: fs(17), color: "#555", fontWeight: 600, flexShrink: 0 }}>{label}</span>
                  <span style={{ fontSize: fs(17), color: "#1a2a4a", fontWeight: 700, minWidth: 0, overflowWrap: "anywhere" }}>{value}</span>
                </div>
              ))}
            </div>
            {/* Right quantity picker */}
            <div style={{ flex: 1, background: "rgba(255,255,255,0.82)", borderRadius: 20, padding: "28px 24px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 28 }}>
              <p style={{ fontSize: fs(22), fontWeight: 800, color: "#1a2a4a", margin: 0 }}>{t("public.summary.copiesTitle")}</p>
              <div style={{ fontSize: fsd(80), fontWeight: 900, color: "#1565c0", lineHeight: 1 }}>{taxQty}</div>
              <div style={{ display: "flex", gap: 20 }}>
                {[1, 2, 3].map(n => (
                  <button
                    key={n}
                    onClick={() => setTaxQty(n)}
                    style={{
                      width: 88, height: 88, borderRadius: 20,
                      background: taxQty === n ? "linear-gradient(180deg, #1976d2, #1565c0)" : "linear-gradient(180deg, #f0f4f8, #d8e0ea)",
                      border: "2px solid",
                      borderColor: taxQty === n ? "#0d47a1" : "#94a3b8",
                      borderBottomWidth: "4px",
                      fontSize: fs(36), fontWeight: 900,
                      color: taxQty === n ? "#fff" : "#1e3a5f",
                      cursor: "pointer",
                      boxShadow: "0 3px 8px rgba(0,0,0,0.18)",
                    }}
                  >
                    {n}
                  </button>
                ))}
              </div>
              <p style={{ fontSize: fs(15), color: "#666", margin: 0 }}>{t("public.summary.max3")}</p>
            </div>
          </div>
          <div style={{ padding: "10px 40px 14px", background: "linear-gradient(180deg, #5ab55a 0%, #2d7d2d 100%)", display: "flex", alignItems: "center" }}>
            <div style={{ display: "flex", gap: 12 }}>
              <button onClick={reset} style={{ width: box(70), height: box(70), borderRadius: "50%", background: "#e53e3e", border: "2px solid #9b2c2c", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", cursor: "pointer", boxShadow: "0 3px 8px rgba(0,0,0,0.3)" }}>
                <span style={{ fontSize: fs(22) }}>🏠</span>
                <span style={{ color: "#fff", fontWeight: 700, fontSize: fs(12) }}>{t("public.nav.home")}</span>
              </button>
              <BackButton compact boost={1280 / 1080} label={t("public.nav.prev")} onClick={() => setStep("submission-dest")} />
            </div>
            <div style={{ flex: 1, textAlign: "center" }}>
              <p style={{ color: "#f5e642", fontSize: fs(15), margin: 0, fontWeight: 600 }}>
                {crumb()}
              </p>
            </div>
            <button
              onClick={() => setStep("complete")}
              style={{ width: box(70), height: box(70), borderRadius: "50%", background: "#3182ce", border: "2px solid #1e4e8c", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0, boxShadow: "0 3px 8px rgba(0,0,0,0.3)" }}
            >
              <span style={{ fontSize: fs(24), color: "#fff" }}>✓</span>
              <span style={{ color: "#fff", fontWeight: 700, fontSize: fs(13) }}>{t("public.nav.confirm")}</span>
            </button>
          </div>
        </div>
      </PubPage>
    );
  }

  // ── LAND SIGUNGU ──────────────────────────────────────────
  if (step === "land-sigungu" && selectedDoc) {
    // 한국어는 초성, 그 외 언어는 로마자 첫 글자로 거른다. 두 필터는 서로 건드리지 않는다.
    const script = lang === "ko" ? "hangul" : "latin";
    const latin = script === "latin" ? getLatinIndex() : null;
    const indexKey = latin ? landLetter : landConsonant;
    const indexRows = latin ? latin.rows : CONSONANT_ROWS;
    const filtered = latin
      ? (indexKey === ALL_CONSONANTS ? latin.sorted : (latin.byLetter[indexKey] ?? []))
      : (indexKey === ALL_CONSONANTS ? ALL_DISTRICT_IDS : (DISTRICTS[indexKey] ?? []));
    // 일본어·중국어(한자 표기)에서 로마자 첫 글자로 거른 경우에만 로마자 보조 표기를 붙인다. 기본(전체 목록)은 그대로.
    const showRomanHint = (lang === "ja" || lang === "zh-CN") && indexKey !== ALL_CONSONANTS;
    const pickIndex = (key: string) => {
      if (latin) setLandLetter(key); else setLandConsonant(key);
      setLandListPage(p => ({ ...p, [script]: 0 }));
    };
    const pageCount = Math.max(1, Math.ceil(filtered.length / DISTRICTS_PER_PAGE));
    const page = Math.min(landListPage[script], pageCount - 1);
    const pageItems = filtered.slice(page * DISTRICTS_PER_PAGE, (page + 1) * DISTRICTS_PER_PAGE);
    const goPage = (next: number) => setLandListPage(p => ({ ...p, [script]: next }));
    const pagerBtn = (enabled: boolean): React.CSSProperties => ({
      background: "linear-gradient(180deg,#5a5a5a,#383838)", height: 44, borderRadius: 8, border: "1px solid #999", fontSize: fs(16),
      color: enabled ? "#fff" : "#aaa", cursor: enabled ? "pointer" : "default", opacity: enabled ? 1 : 0.4,
    });
    const breadcrumb = crumb();
    return (
      <PubPage>
        <div style={{ height: "100%", display: "flex", flexDirection: "column", background: "linear-gradient(180deg, #4dc8f0 0%, #7dd8f5 35%, #a8e8d0 72%, #6dbf72 100%)" }}>
          <div style={{ background: "linear-gradient(180deg, #1565c0 0%, #1976d2 100%)", padding: "18px 48px", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <p style={{ color: "#fff", fontSize: fs(28), fontWeight: 800, margin: 0, textShadow: "0 1px 3px rgba(0,0,0,0.3)" }}>{t("public.land.sigunguTitle")}</p>
          </div>
          {/* Province bar */}
          <div style={{ margin: "10px 24px 0", display: "flex", gap: 10, alignItems: "center" }}>
            <div style={{ flex: 1, background: "#fff", border: "2px solid #bbb", borderRadius: 8, padding: "12px 24px", fontSize: fs(26), fontWeight: 700, color: "#1a2a4a", textAlign: "center" }}>{t("public.land.province")}</div>
            <button disabled style={{ background: "linear-gradient(180deg,#4caf50,#2e7d32)", borderRadius: "50%", width: box(64), height: box(64), border: "none", color: "#fff", fontSize: fs(13), fontWeight: 700, opacity: 0.7, cursor: "not-allowed" }}>{rich(t("public.land.changeAddr"))}</button>
          </div>
          {/* Content */}
          <div style={{ flex: 1, margin: "10px 24px 10px", display: "flex", gap: 16, overflowY: "auto" }}>
            {/* Left: instructions + consonant keyboard */}
            <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 12 }}>
              <div style={{ background: "rgba(255,255,255,0.75)", borderRadius: 12, padding: "14px 16px", fontSize: fs(17), color: "#1a2a4a", lineHeight: 1.7, fontWeight: 600 }}>
                {rich(t("public.land.initialHint"), { blue: { color: "#1565c0", fontWeight: 800 } })}<br/>
                <span style={{ fontSize: fs(15) }}>{rich(t("public.land.initialExample"), { blueB: { color: "#1565c0", fontWeight: 700 }, b: { fontWeight: 700 } })}</span>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {indexRows.map((row, ri) => (
                  <div key={ri} style={{ display: "flex", gap: 8 }}>
                    {row.map(c => (
                      <button key={c} onClick={() => pickIndex(c)} aria-pressed={indexKey === c}
                        style={{
                          flex: 1, height: 52, borderRadius: 10,
                          background: indexKey === c
                            ? (c === ALL_CONSONANTS ? "linear-gradient(180deg,#4caf50,#2e7d32)" : "#fff")
                            : "linear-gradient(180deg,#5a5a5a,#383838)",
                          border: indexKey === c && c !== ALL_CONSONANTS ? "2px solid #1565c0" : "1px solid #444",
                          color: indexKey === c ? (c === ALL_CONSONANTS ? "#fff" : "#1565c0") : "#fff",
                          fontSize: fs(c === ALL_CONSONANTS ? 16 : 22), fontWeight: 800, cursor: "pointer",
                        }}>
                        {c === ALL_CONSONANTS ? t("public.land.all") : c}
                      </button>
                    ))}
                  </div>
                ))}
              </div>
            </div>
            {/* Right: district list */}
            <div style={{ width: box(280), display: "flex", flexDirection: "column", gap: 6 }}>
              <button aria-label={t("public.land.prevPage")} disabled={page === 0} onClick={() => goPage(page - 1)} style={pagerBtn(page > 0)}>↑</button>
              <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 6 }}>
                {Array.from({ length: DISTRICTS_PER_PAGE }).map((_, i) => {
                  const district = pageItems[i] ?? "";
                  return (
                    <button key={i}
                      onClick={() => district ? (setLandSigungu(district), setStep("land-jibun")) : undefined}
                      style={{
                        flex: 1, background: district ? "#fff" : "rgba(255,255,255,0.35)",
                        border: district ? "1.5px solid #bbb" : "1px solid rgba(180,180,180,0.4)",
                        borderRadius: 8, fontSize: fs(17), fontWeight: 700,
                        color: "#1a2a4a", cursor: district ? "pointer" : "default",
                        display: "flex", alignItems: "center", justifyContent: "space-between",
                        padding: "0 14px",
                      }}>
                      <span style={{ textAlign: "left", lineHeight: 1.15 }}>
                        {district ? tx(`public.land.districts.${district}`) : ""}
                        {/* 일본어·중국어에서 로마자 색인으로 거를 때는 고른 글자와 맞춰 볼 수 있게 로마자 표기를 함께 보여 준다 */}
                        {district && showRomanHint && (
                          <span lang="en" style={{ marginLeft: 8, fontSize: fs(14), fontWeight: 600, color: "#475569" }}>
                            {translate("en", `public.land.districts.${district}`)}
                          </span>
                        )}
                      </span>
                      {district && <span style={{ fontSize: fs(18) }}>👆</span>}
                    </button>
                  );
                })}
              </div>
              <div style={{ textAlign: "center", color: "#1a2a4a", fontWeight: 700, fontSize: fs(15), padding: "2px 0" }}>{t("public.land.pageOf", { page: page + 1, total: pageCount })}</div>
              <button aria-label={t("public.land.nextPage")} disabled={page >= pageCount - 1} onClick={() => goPage(page + 1)} style={pagerBtn(page < pageCount - 1)}>↓</button>
            </div>
          </div>
          <div style={{ padding: "8px 32px 12px", background: "linear-gradient(180deg, #5ab55a 0%, #2d7d2d 100%)", display: "flex", alignItems: "center", gap: 10 }}>
            <button onClick={reset} style={{ width: box(64), height: box(64), borderRadius: "50%", background: "#e53e3e", border: "2px solid #9b2c2c", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
              <span style={{ fontSize: fs(20) }}>🏠</span><span style={{ color: "#fff", fontWeight: 700, fontSize: fs(11) }}>{t("public.nav.home")}</span>
            </button>
            <BackButton compact boost={1280 / 1080} label={t("public.nav.prev")} onClick={() => setStep("sub-doc")} />
            <button disabled style={{ width: box(64), height: box(64), borderRadius: "50%", background: "linear-gradient(180deg,#4caf50,#2e7d32)", border: "2px solid #1b5e20", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", cursor: "not-allowed", opacity: 0.7 }}>
              <span style={{ fontSize: fs(16) }}>((·))</span><span style={{ color: "#fff", fontWeight: 700, fontSize: fs(11) }}>{t("public.land.otherRegion")}</span>
            </button>
            <div style={{ flex: 1, textAlign: "center" }}>
              <p style={{ color: "#f5e642", fontSize: fs(14), margin: 0, fontWeight: 600 }}>{breadcrumb}</p>
            </div>
          </div>
        </div>
      </PubPage>
    );
  }

  // ── LAND JIBUN ────────────────────────────────────────────
  if (step === "land-jibun" && selectedDoc) {
    const breadcrumb = crumb();
    const displayVal = landJibunType === "mountain" ? t("public.land.mountainValue", { value: landJibun }) : landJibun;
    const rightKeys: { id: JibunType; label: string }[] = [
      { id: "general", label: t("public.land.typeGeneral") },
      { id: "closed", label: t("public.land.typeClosed") },
      { id: "mountain", label: t("public.land.typeMountain") },
    ];
    return (
      <PubPage>
        <div style={{ height: "100%", display: "flex", flexDirection: "column", background: "linear-gradient(180deg, #4dc8f0 0%, #7dd8f5 35%, #a8e8d0 72%, #6dbf72 100%)" }}>
          <div style={{ padding: "18px 48px 14px", display: "flex", alignItems: "center", gap: 14 }}>
            <span style={{ fontSize: fsd(36), flexShrink: 0 }}>📢</span>
            <p style={{ fontSize: fs(26), fontWeight: 900, color: "#1a2a4a", margin: 0 }}>{t("public.land.jibunTitle")}</p>
          </div>
          {/* Display bar */}
          <div style={{ margin: "0 24px 14px", background: "#fff", border: "2.5px solid #5ab5f5", borderRadius: 10, padding: "14px 24px", fontSize: fs(28), fontWeight: 700, color: "#1a2a4a", minHeight: 58 }}>
            {displayVal || <span style={{ color: "#bbb" }}>{t("public.land.jibunPlaceholder")}</span>}
          </div>
          {/* Numpad grid */}
          <div style={{ flex: 1, margin: "0 24px 10px", display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gridTemplateRows: "repeat(4,1fr)", gap: 10 }}>
            {/* Numbers in first 3 cols, special keys in col 4 */}
            {[
              {key:"1",col:1,row:1},{key:"2",col:2,row:1},{key:"3",col:3,row:1},
              {key:"4",col:1,row:2},{key:"5",col:2,row:2},{key:"6",col:3,row:2},
              {key:"7",col:1,row:3},{key:"8",col:2,row:3},{key:"9",col:3,row:3},
              {key:"del",col:1,row:4},{key:"0",col:2,row:4},{key:"clear",col:3,row:4},{key:"-",col:4,row:4},
            ].map(({key,col,row}) => {
              const isDelete = key === "del";
              const isCorrect = key === "clear";
              return (
                <button key={key}
                  onClick={() => {
                    if (isDelete) setLandJibun(p => p.slice(0,-1));
                    else if (isCorrect) setLandJibun("");
                    else if (key === "-") setLandJibun(p => p + "-");
                    else setLandJibun(p => p + key);
                  }}
                  style={{
                    gridColumn: col, gridRow: row,
                    borderRadius: 16, fontWeight: 700,
                    fontSize: fs(isDelete || isCorrect ? 18 : 32),
                    background: isDelete ? "linear-gradient(180deg,#f87171,#dc2626)" : isCorrect ? "linear-gradient(180deg,#4ade80,#16a34a)" : "linear-gradient(180deg,#f0f4f8,#d8e0ea)",
                    color: isDelete || isCorrect ? "#fff" : "#1e3a5f",
                    border: "2px solid", borderColor: isDelete ? "#991b1b" : isCorrect ? "#166534" : "#94a3b8",
                    borderBottomWidth: "4px", cursor: "pointer",
                    boxShadow: "0 3px 8px rgba(0,0,0,0.18)",
                  }}>
                  {isDelete ? t("public.idInput.delete") : isCorrect ? t("public.idInput.clear") : key}
                </button>
              );
            })}
            {/* Right col: type selectors */}
            {rightKeys.map((k,i) => (
              <button key={k.id}
                onClick={() => setLandJibunType(k.id)}
                style={{
                  gridColumn: 4, gridRow: i + 1,
                  borderRadius: 14, fontWeight: 700, fontSize: fs(16),
                  background: landJibunType === k.id
                    ? "linear-gradient(180deg,#fffbe6,#fef3c7)"
                    : "linear-gradient(180deg,#f0f4f8,#d8e0ea)",
                  color: "#1e3a5f",
                  border: landJibunType === k.id
                    ? "2px solid #d97706"
                    : "2px solid #94a3b8",
                  borderBottomWidth: "4px",
                  cursor: "pointer", boxShadow: "0 3px 8px rgba(0,0,0,0.18)",
                  display: "flex", alignItems: "center", justifyContent: "center", gap: 4,
                }}>
                {(landJibunType === "general" && k.id === "general") && <span style={{ color: "#dc2626" }}>✓</span>}
                {k.label}
              </button>
            ))}
          </div>
          <div style={{ padding: "8px 32px 12px", background: "linear-gradient(180deg, #5ab55a 0%, #2d7d2d 100%)", display: "flex", alignItems: "center" }}>
            <div style={{ display: "flex", gap: 10 }}>
              <button onClick={reset} style={{ width: box(64), height: box(64), borderRadius: "50%", background: "#e53e3e", border: "2px solid #9b2c2c", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
                <span style={{ fontSize: fs(20) }}>🏠</span><span style={{ color: "#fff", fontWeight: 700, fontSize: fs(11) }}>{t("public.nav.home")}</span>
              </button>
              <BackButton compact boost={1280 / 1080} label={t("public.nav.prev")} onClick={() => setStep("land-sigungu")} />
            </div>
            <div style={{ flex: 1, textAlign: "center" }}>
              <p style={{ color: "#f5e642", fontSize: fs(14), margin: 0, fontWeight: 600 }}>{breadcrumb}</p>
            </div>
            <button onClick={() => setStep(selectedDoc.id === "bldg-reg" ? "land-history" : "land-year")}
              style={{ width: box(64), height: box(64), borderRadius: "50%", background: "#3182ce", border: "2px solid #1e4e8c", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", cursor: "pointer", boxShadow: "0 3px 8px rgba(0,0,0,0.3)" }}>
              <span style={{ fontSize: fs(22), color: "#fff" }}>✓</span>
              <span style={{ color: "#fff", fontWeight: 700, fontSize: fs(11) }}>{t("public.nav.confirm")}</span>
            </button>
          </div>
        </div>
      </PubPage>
    );
  }

  // ── LAND YEAR ─────────────────────────────────────────────
  if (step === "land-year" && selectedDoc) {
    const breadcrumb = crumb();
    const endYear = 2025;
    const years = [2025, 2024, 2023, 2022, 2021];
    return (
      <PubPage>
        <div style={{ height: "100%", display: "flex", flexDirection: "column", background: "linear-gradient(180deg, #4dc8f0 0%, #7dd8f5 35%, #a8e8d0 72%, #6dbf72 100%)" }}>
          <div style={{ padding: "18px 48px 14px", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <p style={{ fontSize: fs(26), fontWeight: 900, color: "#1a2a4a", margin: 0 }}>{t("public.land.yearTitle")}</p>
          </div>
          <div style={{ flex: 1, margin: "0 24px 10px", display: "flex", gap: 20 }}>
            {/* Left: notice panel */}
            <div style={{ flex: 1, background: "rgba(255,255,255,0.75)", borderRadius: 14, padding: "24px 20px", display: "flex", flexDirection: "column", gap: 20 }}>
              <p style={{ fontSize: fs(20), fontWeight: 800, color: "#1a2a4a", margin: 0, textAlign: "center", borderBottom: "1.5px solid #bbb", paddingBottom: 12 }}>{t("public.land.noticeTitle")}</p>
              <p style={{ fontSize: fs(18), color: "#1a2a4a", lineHeight: 1.8, margin: 0, fontWeight: 600 }}>
                {rich(t("public.land.yearGuide1"), { red: { color: "#e53e3e", fontWeight: 800 } })}
              </p>
              <p style={{ fontSize: fs(18), color: "#1a2a4a", lineHeight: 1.8, margin: 0, fontWeight: 600 }}>
                {rich(t("public.land.yearGuide2"), { red: { color: "#e53e3e", fontWeight: 800 } })}
              </p>
            </div>
            {/* Right: year picker */}
            <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 8 }}>
              {/* Range display */}
              <div style={{ background: "#fff", border: "2px solid #5ab5f5", borderRadius: 10, padding: "12px 20px", textAlign: "center", fontSize: fs(22), fontWeight: 800, color: "#1565c0" }}>
                {t("public.land.yearRange", { from: landYear, to: endYear })}
              </div>
              {/* Year list header */}
              <button style={{ background: "linear-gradient(180deg,#5a5a5a,#383838)", height: 40, borderRadius: 8, border: "1px solid #999", color: "#aaa", fontSize: fs(16), cursor: "default", opacity: 0.4 }}>↑</button>
              <div style={{ background: "rgba(255,255,255,0.75)", borderRadius: 12, overflow: "hidden", border: "1px solid #bbb" }}>
                <div style={{ background: "#e0eaff", padding: "10px", textAlign: "center", fontSize: fs(17), fontWeight: 800, color: "#1565c0", borderBottom: "1px solid #bbb" }}>{t("public.land.startYear")}</div>
                {years.map(y => (
                  <button key={y} onClick={() => setLandYear(y)}
                    style={{
                      width: "100%", padding: "12px", fontSize: fs(22), fontWeight: 700,
                      background: landYear === y ? "#5ab5f5" : "#fff",
                      color: landYear === y ? "#fff" : "#1a2a4a",
                      border: "none", borderBottom: "1px solid #dde4ef",
                      cursor: "pointer", textAlign: "center",
                    }}>
                    {y}
                  </button>
                ))}
              </div>
              <button style={{ background: "linear-gradient(180deg,#5a5a5a,#383838)", height: 40, borderRadius: 8, border: "1px solid #999", color: "#aaa", fontSize: fs(16), cursor: "default", opacity: 0.4 }}>↓</button>
            </div>
          </div>
          <div style={{ padding: "8px 32px 12px", background: "linear-gradient(180deg, #5ab55a 0%, #2d7d2d 100%)", display: "flex", alignItems: "center" }}>
            <div style={{ display: "flex", gap: 10 }}>
              <button onClick={reset} style={{ width: box(64), height: box(64), borderRadius: "50%", background: "#e53e3e", border: "2px solid #9b2c2c", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
                <span style={{ fontSize: fs(20) }}>🏠</span><span style={{ color: "#fff", fontWeight: 700, fontSize: fs(11) }}>{t("public.nav.home")}</span>
              </button>
              <BackButton compact boost={1280 / 1080} label={t("public.nav.prev")} onClick={() => setStep("land-jibun")} />
            </div>
            <div style={{ flex: 1, textAlign: "center" }}>
              <p style={{ color: "#f5e642", fontSize: fs(14), margin: 0, fontWeight: 600 }}>{breadcrumb}</p>
            </div>
            <button onClick={() => setStep("land-history")}
              style={{ width: box(64), height: box(64), borderRadius: "50%", background: "#3182ce", border: "2px solid #1e4e8c", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", cursor: "pointer", boxShadow: "0 3px 8px rgba(0,0,0,0.3)" }}>
              <span style={{ fontSize: fs(22), color: "#fff" }}>✓</span>
              <span style={{ color: "#fff", fontWeight: 700, fontSize: fs(11) }}>{t("public.nav.confirm")}</span>
            </button>
          </div>
        </div>
      </PubPage>
    );
  }

  // ── LAND HISTORY ──────────────────────────────────────────
  if (step === "land-history" && selectedDoc) {
    const breadcrumb = crumb();
    return (
      <PubPage>
        <div style={{ height: "100%", display: "flex", flexDirection: "column", background: "linear-gradient(180deg, #4dc8f0 0%, #7dd8f5 35%, #a8e8d0 72%, #6dbf72 100%)" }}>
          <div style={{ background: "linear-gradient(180deg, #1565c0 0%, #1976d2 100%)", padding: "20px 48px", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <p style={{ color: "#fff", fontSize: fs(28), fontWeight: 800, margin: 0, textShadow: "0 1px 3px rgba(0,0,0,0.3)" }}>{t("public.land.historyTitle")}</p>
          </div>
          <div style={{ flex: 1, margin: "20px 40px 16px", background: "rgba(255,255,255,0.75)", borderRadius: 18, padding: "36px 48px", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
            <div style={{ display: "flex", gap: 32 }}>
              {(["included","excluded"] as const).map(opt => (
                <button key={opt}
                  onClick={() => { setLandHistory(opt); setStep("land-owner-id"); }}
                  onMouseDown={e => (e.currentTarget.style.transform = "scale(0.96)")}
                  onMouseUp={e => (e.currentTarget.style.transform = "scale(1)")}
                  onMouseLeave={e => (e.currentTarget.style.transform = "scale(1)")}
                  style={{
                    flex: 1, height: 110, borderRadius: 20,
                    background: "rgba(255,255,255,0.92)", border: "2.5px solid #888", borderBottomWidth: "4px",
                    fontSize: fs(34), fontWeight: 900, color: "#1565c0",
                    cursor: "pointer", boxShadow: "0 4px 14px rgba(0,0,0,0.14)",
                    transition: "transform 0.08s",
                  }}>
                  {t(opt === "included" ? "public.land.historyInclude" : "public.land.historyExclude")}
                </button>
              ))}
            </div>
            <p style={{ fontSize: fs(18), color: "#1565c0", fontWeight: 600, margin: 0, lineHeight: 1.8 }}>
              {rich(t("public.land.historyDesc"))}
            </p>
          </div>
          <div style={{ padding: "8px 32px 12px", background: "linear-gradient(180deg, #5ab55a 0%, #2d7d2d 100%)", display: "flex", alignItems: "center" }}>
            <div style={{ display: "flex", gap: 10 }}>
              <button onClick={reset} style={{ width: box(64), height: box(64), borderRadius: "50%", background: "#e53e3e", border: "2px solid #9b2c2c", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
                <span style={{ fontSize: fs(20) }}>🏠</span><span style={{ color: "#fff", fontWeight: 700, fontSize: fs(11) }}>{t("public.nav.home")}</span>
              </button>
              <BackButton compact boost={1280 / 1080} label={t("public.nav.prev")} onClick={() => setStep(selectedDoc.id === "bldg-reg" ? "land-jibun" : "land-year")} />
            </div>
            <div style={{ flex: 1, textAlign: "center" }}>
              <p style={{ color: "#f5e642", fontSize: fs(14), margin: 0, fontWeight: 600 }}>{breadcrumb}</p>
            </div>
            <div style={{ width: box(64), flexShrink: 0 }} />
          </div>
        </div>
      </PubPage>
    );
  }

  // ── LAND OWNER ID ─────────────────────────────────────────
  if (step === "land-owner-id" && selectedDoc) {
    const breadcrumb = crumb();
    const panels = [
      {
        key: "entered" as const,
        label: t("public.land.ownerEnter"),
        desc: rich(t("public.land.ownerEnterDesc"), { blue: { color: "#1565c0", fontWeight: 800 } }),
      },
      {
        key: "skipped" as const,
        label: t("public.land.ownerSkip"),
        desc: rich(t("public.land.ownerSkipDesc"), { red: { color: "#e53e3e", fontWeight: 800 } }),
      },
    ];
    return (
      <PubPage>
        <div style={{ height: "100%", display: "flex", flexDirection: "column", background: "linear-gradient(180deg, #4dc8f0 0%, #7dd8f5 35%, #a8e8d0 72%, #6dbf72 100%)" }}>
          <div style={{ background: "linear-gradient(180deg, #1565c0 0%, #1976d2 100%)", padding: "20px 48px", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <p style={{ color: "#fff", fontSize: fs(26), fontWeight: 800, margin: 0, textShadow: "0 1px 3px rgba(0,0,0,0.3)", textAlign: "center" }}>{t("public.land.ownerTitle")}</p>
          </div>
          <div style={{ flex: 1, margin: "20px 40px 16px", background: "rgba(255,255,255,0.75)", borderRadius: 18, padding: "36px 48px", display: "flex", gap: 32 }}>
            {panels.map(panel => (
              <div key={panel.key} style={{ flex: 1, display: "flex", flexDirection: "column", gap: 20 }}>
                <button
                  onClick={() => { setLandOwnerIdOpt(panel.key); setStep("land-quantity"); }}
                  onMouseDown={e => (e.currentTarget.style.transform = "scale(0.96)")}
                  onMouseUp={e => (e.currentTarget.style.transform = "scale(1)")}
                  onMouseLeave={e => (e.currentTarget.style.transform = "scale(1)")}
                  style={{
                    width: "100%", height: 100, borderRadius: 20,
                    background: "rgba(255,255,255,0.92)", border: "2.5px solid #888", borderBottomWidth: "4px",
                    fontSize: fs(panel.key === "entered" ? 26 : 30), fontWeight: 900, color: "#1565c0",
                    cursor: "pointer", boxShadow: "0 4px 14px rgba(0,0,0,0.14)",
                    transition: "transform 0.08s",
                  }}>
                  {panel.label}
                </button>
                <p style={{ fontSize: fs(17), color: "#1a2a4a", lineHeight: 1.8, margin: 0, fontWeight: 600 }}>
                  {panel.desc}
                </p>
              </div>
            ))}
          </div>
          <div style={{ padding: "8px 32px 12px", background: "linear-gradient(180deg, #5ab55a 0%, #2d7d2d 100%)", display: "flex", alignItems: "center" }}>
            <div style={{ display: "flex", gap: 10 }}>
              <button onClick={reset} style={{ width: box(64), height: box(64), borderRadius: "50%", background: "#e53e3e", border: "2px solid #9b2c2c", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
                <span style={{ fontSize: fs(20) }}>🏠</span><span style={{ color: "#fff", fontWeight: 700, fontSize: fs(11) }}>{t("public.nav.home")}</span>
              </button>
              <BackButton compact boost={1280 / 1080} label={t("public.nav.prev")} onClick={() => setStep("land-history")} />
            </div>
            <div style={{ flex: 1, textAlign: "center" }}>
              <p style={{ color: "#f5e642", fontSize: fs(14), margin: 0, fontWeight: 600 }}>{breadcrumb}</p>
            </div>
            <div style={{ width: box(64), flexShrink: 0 }} />
          </div>
        </div>
      </PubPage>
    );
  }

  // ── LAND QUANTITY ─────────────────────────────────────────
  if (step === "land-quantity" && selectedDoc) {
    const breadcrumb = crumb();
    const summaryRows: [string, string][] = [
      [t("public.land.quantity.certificate"), flat(docName(selectedDoc))],
      [t("public.land.quantity.district"), landSigungu ? tx(`public.land.districts.${landSigungu}`) : ""],
      [t("public.land.quantity.lot"), landJibunType === "mountain" ? t("public.land.mountainValue", { value: landJibun }) : landJibun],
      [t("public.land.quantity.landPrice"), t("public.land.quantity.priceRange", { from: landYear, to: 2025 })],
      [t("public.land.quantity.history"), landHistory === "included" ? t("public.land.quantity.historyIncluded") : landHistory === "excluded" ? t("public.land.quantity.historyExcluded") : t("public.summary.none")],
      [t("public.land.quantity.owner"), landOwnerIdOpt === "entered" ? t("public.land.quantity.ownerEntered") : t("public.land.quantity.ownerSkipped")],
    ];
    return (
      <PubPage>
        <div style={{ height: "100%", display: "flex", flexDirection: "column", background: "linear-gradient(180deg, #4dc8f0 0%, #7dd8f5 35%, #a8e8d0 72%, #6dbf72 100%)" }}>
          <div style={{ background: "linear-gradient(180deg, #1565c0 0%, #1976d2 100%)", padding: "20px 48px", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <p style={{ color: "#fff", fontSize: fs(28), fontWeight: 800, margin: 0, textShadow: "0 1px 3px rgba(0,0,0,0.3)" }}>{t("public.taxQuantity.title")}</p>
          </div>
          <div style={{ flex: 1, margin: "10px 24px 10px", display: "flex", gap: 20, overflowY: "auto" }}>
            {/* Left summary */}
            <div style={{ flex: 1.3, background: "rgba(255,255,255,0.82)", borderRadius: 18, padding: "24px 28px", display: "flex", flexDirection: "column" }}>
              <p style={{ fontSize: fs(18), fontWeight: 800, color: "#1a2a4a", margin: "0 0 12px", borderBottom: "2px solid #1565c0", paddingBottom: 10 }}>{t("public.summary.title")}</p>
              {summaryRows.map(([label, value], i) => (
                <div key={i} style={{ display: "flex", borderBottom: "1px solid #dde4ef", padding: "10px 0" }}>
                  <span style={{ width: box(120), fontSize: fs(16), color: "#555", fontWeight: 600, flexShrink: 0 }}>{label}</span>
                  <span style={{ fontSize: fs(16), color: "#1a2a4a", fontWeight: 700, minWidth: 0, overflowWrap: "anywhere" }}>{value}</span>
                </div>
              ))}
            </div>
            {/* Right quantity picker */}
            <div style={{ flex: 1, background: "rgba(255,255,255,0.82)", borderRadius: 18, padding: "24px 20px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 24 }}>
              <p style={{ fontSize: fs(20), fontWeight: 800, color: "#1a2a4a", margin: 0 }}>{t("public.summary.copiesTitle")}</p>
              <div style={{ fontSize: fsd(80), fontWeight: 900, color: "#1565c0", lineHeight: 1 }}>{landQty}</div>
              <div style={{ display: "flex", gap: 18 }}>
                {[1,2,3].map(n => (
                  <button key={n} onClick={() => setLandQty(n)}
                    style={{
                      width: 88, height: 88, borderRadius: 20,
                      background: landQty === n ? "linear-gradient(180deg, #1976d2, #1565c0)" : "linear-gradient(180deg, #f0f4f8, #d8e0ea)",
                      border: "2px solid", borderColor: landQty === n ? "#0d47a1" : "#94a3b8", borderBottomWidth: "4px",
                      fontSize: fs(36), fontWeight: 900, color: landQty === n ? "#fff" : "#1e3a5f",
                      cursor: "pointer", boxShadow: "0 3px 8px rgba(0,0,0,0.18)",
                    }}>
                    {n}
                  </button>
                ))}
              </div>
              <p style={{ fontSize: fs(14), color: "#666", margin: 0 }}>{t("public.summary.max3")}</p>
            </div>
          </div>
          <div style={{ padding: "8px 32px 12px", background: "linear-gradient(180deg, #5ab55a 0%, #2d7d2d 100%)", display: "flex", alignItems: "center" }}>
            <div style={{ display: "flex", gap: 10 }}>
              <button onClick={reset} style={{ width: box(64), height: box(64), borderRadius: "50%", background: "#e53e3e", border: "2px solid #9b2c2c", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
                <span style={{ fontSize: fs(20) }}>🏠</span><span style={{ color: "#fff", fontWeight: 700, fontSize: fs(11) }}>{t("public.nav.home")}</span>
              </button>
              <BackButton compact boost={1280 / 1080} label={t("public.nav.prev")} onClick={() => setStep("land-owner-id")} />
            </div>
            <div style={{ flex: 1, textAlign: "center" }}>
              <p style={{ color: "#f5e642", fontSize: fs(14), margin: 0, fontWeight: 600 }}>{breadcrumb}</p>
            </div>
            <button onClick={() => setStep("complete")}
              style={{ width: box(64), height: box(64), borderRadius: "50%", background: "#3182ce", border: "2px solid #1e4e8c", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", cursor: "pointer", boxShadow: "0 3px 8px rgba(0,0,0,0.3)" }}>
              <span style={{ fontSize: fs(22), color: "#fff" }}>✓</span>
              <span style={{ color: "#fff", fontWeight: 700, fontSize: fs(11) }}>{t("public.nav.confirm")}</span>
            </button>
          </div>
        </div>
      </PubPage>
    );
  }

  // ── CERT TYPE ─────────────────────────────────────────────
  if (step === "cert-type" && selectedDoc) {
    return (
      <PubPage>
        <div style={{ height: "100%", display: "flex", flexDirection: "column", background: "linear-gradient(180deg, #4dc8f0 0%, #7dd8f5 35%, #a8e8d0 72%, #6dbf72 100%)" }}>

          {/* Header */}
          <div style={{ padding: "24px 48px 18px", display: "flex", justifyContent: "center" }}>
            <p style={{ fontSize: fs(30), fontWeight: 800, color: "#1a3a6a", margin: 0, textAlign: "center" }}>
              {t("public.certType.title")}
            </p>
          </div>

          {/* Content box */}
          <div style={{ flex: 1, margin: "0 36px 16px", background: "rgba(255,255,255,0.82)", borderRadius: 20, padding: "0 56px", display: "flex", flexDirection: "column", justifyContent: "space-evenly", position: "relative", overflowY: "auto" }}>
            {/* Decorative watermark */}
            <svg style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0.05 }} viewBox="0 0 900 500" preserveAspectRatio="xMidYMid meet">
              {[1,2,3,4,5,6,7,8,9,10].map(i => (
                <ellipse key={i} cx="450" cy="250" rx={i * 75} ry={i * 38} fill="none" stroke="#4a90d9" strokeWidth="1.2" />
              ))}
            </svg>

            {/* Description text */}
            <div style={{ position: "relative" }}>
              <p style={{ fontSize: fs(fz(36, 30)), color: "#1a2a4a", lineHeight: fz(1.8, 1.6), margin: "0 0 16px", fontWeight: 600, textAlign: "center" }}>
                {rich(t("public.certType.desc"), { blue: { color: "#1565c0", fontWeight: 800 } })}
              </p>
              <p style={{ fontSize: fs(fz(34, 28)), color: "#cc1111", fontWeight: 700, margin: 0, lineHeight: 1.5, textAlign: "center" }}>
                {t("public.certType.warning")}
              </p>
            </div>

            {/* Two choice buttons */}
            <div style={{ display: "flex", gap: 32, position: "relative" }}>
              <button
                onClick={() => { setResidentId(""); setStep("resident-id"); }}
                onMouseDown={e => (e.currentTarget.style.transform = "scale(0.96)")}
                onMouseUp={e => (e.currentTarget.style.transform = "scale(1)")}
                onMouseLeave={e => (e.currentTarget.style.transform = "scale(1)")}
                style={{
                  flex: 1, background: "rgba(255,255,255,0.92)", border: "2.5px solid #888",
                  borderRadius: 20, padding: "36px 20px", fontSize: fsd(54), fontWeight: 900,
                  color: "#1a2a4a", cursor: "pointer", transition: "transform 0.08s",
                  boxShadow: "0 4px 14px rgba(0,0,0,0.14)",
                }}
              >
                {t("public.certType.personal")}
              </button>
              <button
                disabled
                style={{
                  flex: 1, background: "rgba(200,200,200,0.6)", border: "2.5px solid #bbb",
                  borderRadius: 20, padding: "36px 20px", fontSize: fsd(54), fontWeight: 900,
                  color: "#999", cursor: "not-allowed", opacity: 0.45, boxShadow: "none",
                }}
              >
                {t("public.certType.corporate")}
              </button>
            </div>
          </div>

          {/* Bottom bar */}
          <div style={{ padding: "10px 40px 14px", background: "linear-gradient(180deg, #5ab55a 0%, #2d7d2d 100%)", display: "flex", alignItems: "center" }}>
            <div style={{ display: "flex", gap: 12 }}>
              <button onClick={reset} style={{ width: box(70), height: box(70), borderRadius: "50%", background: "#e53e3e", border: "2px solid #9b2c2c", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", cursor: "pointer", boxShadow: "0 3px 8px rgba(0,0,0,0.3)" }}>
                <span style={{ fontSize: fs(22) }}>🏠</span>
                <span style={{ color: "#fff", fontWeight: 700, fontSize: fs(12) }}>{t("public.nav.home")}</span>
              </button>
              <BackButton compact boost={1280 / 1080} label={t("public.nav.prev")} onClick={() => setStep("sub-doc")} />
            </div>
            <div style={{ flex: 1, textAlign: "center" }}>
              <p style={{ color: "#f5e642", fontSize: fs(15), margin: 0, fontWeight: 600 }}>
                {crumb()}
              </p>
            </div>
          </div>
        </div>
      </PubPage>
    );
  }

  // ── TAXPAYER TYPE ─────────────────────────────────────────
  if (step === "taxpayer-type" && selectedDoc) {
    return (
      <PubPage>
        <div style={{ height: "100%", display: "flex", flexDirection: "column", background: "linear-gradient(180deg, #4dc8f0 0%, #7dd8f5 35%, #a8e8d0 72%, #6dbf72 100%)" }}>

          {/* Header */}
          <div style={{ padding: "24px 48px 18px", display: "flex", justifyContent: "center" }}>
            <p style={{ fontSize: fs(30), fontWeight: 800, color: "#1a3a6a", margin: 0, textAlign: "center" }}>
              {t("public.taxpayer.title")}
            </p>
          </div>

          {/* Content box */}
          <div style={{ flex: 1, margin: "0 36px 16px", background: "rgba(255,255,255,0.82)", borderRadius: 20, padding: "0 56px", display: "flex", flexDirection: "column", justifyContent: "space-evenly", position: "relative", overflowY: "auto" }}>
            {/* Decorative watermark */}
            <svg style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0.05 }} viewBox="0 0 900 500" preserveAspectRatio="xMidYMid meet">
              {[1,2,3,4,5,6,7,8,9,10].map(i => (
                <ellipse key={i} cx="450" cy="250" rx={i * 75} ry={i * 38} fill="none" stroke="#4a90d9" strokeWidth="1.2" />
              ))}
            </svg>

            {/* Description text */}
            <p style={{ fontSize: fs(fz(36, 30)), color: "#1a2a4a", lineHeight: fz(1.8, 1.6), margin: 0, fontWeight: 600, textAlign: "center", position: "relative" }}>
              {rich(t("public.taxpayer.desc"), { blue: { color: "#1565c0", fontWeight: 800 } })}
            </p>

            {/* Two choice buttons */}
            <div style={{ display: "flex", gap: 32, position: "relative" }}>
              <button
                onClick={() => { setTaxPage(0); setStep("tax-item"); }}
                onMouseDown={e => (e.currentTarget.style.transform = "scale(0.96)")}
                onMouseUp={e => (e.currentTarget.style.transform = "scale(1)")}
                onMouseLeave={e => (e.currentTarget.style.transform = "scale(1)")}
                style={{
                  flex: 1, background: "rgba(255,255,255,0.92)", border: "2.5px solid #888",
                  borderRadius: 20, padding: "36px 20px", fontSize: fs(42), fontWeight: 900,
                  color: "#1a2a4a", cursor: "pointer", transition: "transform 0.08s",
                  boxShadow: "0 4px 14px rgba(0,0,0,0.14)",
                }}
              >
                {t("public.taxpayer.residentNo")}
              </button>
              <button
                disabled
                style={{
                  flex: 1, background: "rgba(200,200,200,0.6)", border: "2.5px solid #bbb",
                  borderRadius: 20, padding: "36px 20px", fontSize: fs(42), fontWeight: 900,
                  color: "#999", cursor: "not-allowed", opacity: 0.45, boxShadow: "none",
                }}
              >
                {t("public.taxpayer.bizNo")}
              </button>
            </div>
          </div>

          {/* Bottom bar */}
          <div style={{ padding: "10px 40px 14px", background: "linear-gradient(180deg, #5ab55a 0%, #2d7d2d 100%)", display: "flex", alignItems: "center" }}>
            <div style={{ display: "flex", gap: 12 }}>
              <button onClick={reset} style={{ width: box(70), height: box(70), borderRadius: "50%", background: "#e53e3e", border: "2px solid #9b2c2c", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", cursor: "pointer", boxShadow: "0 3px 8px rgba(0,0,0,0.3)" }}>
                <span style={{ fontSize: fs(22) }}>🏠</span>
                <span style={{ color: "#fff", fontWeight: 700, fontSize: fs(12) }}>{t("public.nav.home")}</span>
              </button>
              <BackButton compact boost={1280 / 1080} label={t("public.nav.prev")} onClick={() => setStep("resident-id")} />
            </div>
            <div style={{ flex: 1, textAlign: "center" }}>
              <p style={{ color: "#f5e642", fontSize: fs(15), margin: 0, fontWeight: 600 }}>
                {crumb()}
              </p>
            </div>
          </div>
        </div>
      </PubPage>
    );
  }

  // ── TAX ITEM ──────────────────────────────────────────────
  if (step === "tax-item" && selectedDoc) {
    const TOTAL_PAGES = 5;
    const ITEMS_PER_PAGE = 15;
    const pageItems = TAX_ITEM_IDS.slice(taxPage * ITEMS_PER_PAGE, (taxPage + 1) * ITEMS_PER_PAGE);

    return (
      <PubPage>
        <div style={{ height: "100%", display: "flex", flexDirection: "column", background: "linear-gradient(180deg, #4dc8f0 0%, #7dd8f5 35%, #a8e8d0 72%, #6dbf72 100%)" }}>

          {/* Header */}
          <div style={{ padding: "16px 40px 12px", display: "flex", justifyContent: "center" }}>
            <p style={{ fontSize: fs(28), fontWeight: 800, color: "#1a3a6a", margin: 0 }}>
              {t("public.taxItem.title")}
            </p>
          </div>

          {/* Content box */}
          <div style={{ flex: 1, margin: "0 20px 10px", background: "rgba(255,255,255,0.72)", borderRadius: 18, padding: "14px 12px 14px 16px", display: "flex", gap: 10, minHeight: 0 }}>

            {/* 3-column grid */}
            <div style={{ flex: 1, display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gridTemplateRows: "repeat(5, 1fr)", gap: 10 }}>
              {Array.from({ length: ITEMS_PER_PAGE }).map((_, i) => {
                const item = pageItems[i];
                if (!item) return <div key={i} />;
                return (
                  <button
                    key={i}
                    onClick={() => { setSelectedTaxItem(item); setEditingPeriod(null); setStep("tax-period"); }}
                    onMouseDown={e => (e.currentTarget.style.filter = "brightness(0.90)")}
                    onMouseUp={e => (e.currentTarget.style.filter = "")}
                    onMouseLeave={e => (e.currentTarget.style.filter = "")}
                    style={{
                      background: "rgba(255,255,255,0.92)",
                      border: "1.5px solid #aaa",
                      borderRadius: 12,
                      fontSize: fs(fz(22, 20)),
                      fontWeight: 700,
                      color: "#1a1a1a",
                      cursor: "pointer",
                      boxShadow: "0 2px 6px rgba(0,0,0,0.10)",
                      transition: "filter 0.08s",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      padding: "0 10px",
                      minWidth: 0,
                      lineHeight: 1.2,
                    }}
                  >
                    {tx(`public.taxItem.items.${item}`)}
                  </button>
                );
              })}
            </div>

            {/* Pagination column */}
            <div style={{ width: 66, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "space-between", padding: "8px 0" }}>
              <button
                onClick={() => setTaxPage(p => Math.max(0, p - 1))}
                style={{ width: 54, height: 54, borderRadius: 14, background: "rgba(255,255,255,0.88)", border: "1.5px solid #aaa", cursor: taxPage > 0 ? "pointer" : "default", display: "flex", alignItems: "center", justifyContent: "center", opacity: taxPage > 0 ? 1 : 0.4 }}
              >
                <span style={{ fontSize: fs(28), color: "#1a3a6a" }}>▲</span>
              </button>
              <span style={{ fontSize: fs(20), fontWeight: 700, color: "#1a3a6a" }}>
                {taxPage + 1}/{TOTAL_PAGES}
              </span>
              <button
                onClick={() => setTaxPage(p => Math.min(TOTAL_PAGES - 1, p + 1))}
                style={{ width: 54, height: 54, borderRadius: 14, background: "rgba(255,255,255,0.88)", border: "1.5px solid #aaa", cursor: taxPage < TOTAL_PAGES - 1 ? "pointer" : "default", display: "flex", alignItems: "center", justifyContent: "center", opacity: taxPage < TOTAL_PAGES - 1 ? 1 : 0.4 }}
              >
                <span style={{ fontSize: fs(28), color: "#1a3a6a" }}>▼</span>
              </button>
            </div>
          </div>

          {/* Bottom bar */}
          <div style={{ padding: "10px 40px 14px", background: "linear-gradient(180deg, #5ab55a 0%, #2d7d2d 100%)", display: "flex", alignItems: "center" }}>
            <div style={{ display: "flex", gap: 12 }}>
              <button onClick={reset} style={{ width: box(70), height: box(70), borderRadius: "50%", background: "#e53e3e", border: "2px solid #9b2c2c", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", cursor: "pointer", boxShadow: "0 3px 8px rgba(0,0,0,0.3)" }}>
                <span style={{ fontSize: fs(22) }}>🏠</span>
                <span style={{ color: "#fff", fontWeight: 700, fontSize: fs(12) }}>{t("public.nav.home")}</span>
              </button>
              <BackButton compact boost={1280 / 1080} label={t("public.nav.prev")} onClick={() => setStep("taxpayer-type")} />
            </div>
            <div style={{ flex: 1, textAlign: "center" }}>
              <p style={{ color: "#f5e642", fontSize: fs(15), margin: 0, fontWeight: 600 }}>
                {crumb()}
              </p>
            </div>
          </div>
        </div>
      </PubPage>
    );
  }

  // ── AUTH SELECT ───────────────────────────────────────────
  if (step === "auth-select") {
    return (
      <PubPage>
        <SkyHeader onBack={() => selectedCategory?.subDocs ? setStep("sub-doc") : setStep("main")} />

        <div className="flex-1 p-4 overflow-y-auto">
          <div className="bg-white rounded-xl p-4 mb-4 shadow-sm">
            <p className="text-gray-500" style={{ fontSize: fs(14) }}>{selectedDoc ? docName(selectedDoc) : ""}</p>
            <p className="text-gray-800 font-bold" style={{ fontSize: fs(18) }}>
              {t("public.auth.title")}
            </p>
          </div>

          <div className="space-y-3">
            {AUTH_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                onClick={() => {
                  setAuthMethod(opt.id);
                  setStep(opt.id === "certificate" ? "auth-pin" : "auth-scan");
                }}
                className="w-full rounded-xl flex items-center gap-4 px-5 py-5 shadow-md active:scale-95 transition-all"
                style={{
                  background: "linear-gradient(180deg, #6a6a6a 0%, #484848 100%)",
                  border: "1px solid #222",
                }}
              >
                <span style={{ fontSize: fs(40) }}>{opt.emoji}</span>
                <div className="text-left">
                  <p className="text-white font-bold" style={{ fontSize: fs(18) }}>{t(`public.auth.methods.${opt.id}`)}</p>
                  <p className="text-gray-300 mt-0.5" style={{ fontSize: fs(13) }}>{t(opt.descKey)}</p>
                </div>
              </button>
            ))}
          </div>

          <div className="bg-yellow-50 border-2 border-yellow-300 rounded-xl p-4 mt-4">
            <p className="text-yellow-800" style={{ fontSize: fs(14), lineHeight: "1.6" }}>
              {rich(t("public.auth.warning"))}
            </p>
          </div>
        </div>

        <GreenBar />
      </PubPage>
    );
  }

  // ── AUTH SCAN ─────────────────────────────────────────────
  if (step === "auth-scan") {
    const authOption = AUTH_OPTIONS.find((a) => a.id === authMethod);
    const authLabel = authOption ? t(`public.auth.methods.${authOption.id}`) : t("public.auth.fallbackId");
    return (
      <PubPage>
        <SkyHeader onBack={() => setStep("auth-select")} />

        <div className="flex-1 flex flex-col items-center justify-center gap-4 p-4">
          <div className="bg-white rounded-2xl p-6 w-full shadow-md text-center">
            <p className="text-gray-500 mb-1" style={{ fontSize: fs(15) }}>{t("public.auth.scanHeader", { method: authLabel })}</p>
            <p className="text-gray-900 font-bold" style={{ fontSize: fs(22) }}>
              {t("public.auth.scanTitle")}
            </p>
          </div>

          <div className="bg-white border-4 border-dashed border-gray-400 rounded-2xl p-10 w-full text-center shadow-inner">
            <span style={{ fontSize: fsd(80) }}>
              {authMethod === "license" ? "🚗" : authMethod === "health-card" ? "🏥" : "🪪"}
            </span>
            <p className="text-gray-600 mt-4 font-semibold" style={{ fontSize: fs(16) }}>
              {t("public.auth.placeHere")}
            </p>
            <p className="text-gray-400 mt-1" style={{ fontSize: fs(13) }}>{t("public.auth.faceUp")}</p>
          </div>

          <button
            onClick={() => setStep("options")}
            className="w-full rounded-2xl py-6 shadow-xl active:scale-95 transition-all text-white font-bold"
            style={{
              background: "linear-gradient(180deg, #5a5a5a 0%, #383838 100%)",
              fontSize: fs(20),
            }}
          >
            {t("public.auth.scanDone")}
          </button>
        </div>

        <GreenBar />
      </PubPage>
    );
  }

  // ── AUTH PIN ──────────────────────────────────────────────
  if (step === "auth-pin") {
    return (
      <PubPage>
        <SkyHeader onBack={() => setStep("auth-select")} />

        <div className="flex-1 flex flex-col p-3 gap-2">
          <div className="bg-white rounded-xl p-3 shadow-sm text-center">
            <p className="text-gray-500 mb-1" style={{ fontSize: fs(14) }}>{t("public.auth.pinHeader")}</p>
            <p className="text-gray-900 font-bold" style={{ fontSize: fs(20) }}>
              {t("public.auth.pinTitle")}
            </p>
            <p className="text-gray-400 mt-1" style={{ fontSize: fs(14) }}>{t("public.auth.pinHint")}</p>
          </div>

          <div className="flex justify-center gap-4">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className={`w-11 h-11 rounded-full border-4 transition-all ${
                  pin.length > i ? "bg-gray-700 border-gray-700" : "bg-white border-gray-400"
                }`}
              />
            ))}
          </div>

          <div className="max-w-xs mx-auto w-full relative">
            <GovNumpad value={pin} maxLen={6} onChange={setPin} />
            {pin.length === 6 && (
              <button
                onClick={() => setStep("options")}
                className="absolute left-full bottom-0 ml-6 w-72 rounded-xl py-6 shadow-xl active:scale-95 transition-all text-white font-bold"
                style={{ background: "linear-gradient(180deg, #5a5a5a 0%, #383838 100%)", fontSize: fs(20) }}
              >
                {t("public.auth.pinDone")}
              </button>
            )}
          </div>
        </div>

        <GreenBar />
      </PubPage>
    );
  }

  // ── OPTIONS ───────────────────────────────────────────────
  if (step === "options" && selectedDoc) {
    const prevStep = selectedCategory?.id === "resident" ? "notice" : authMethod === "certificate" ? "auth-pin" : "auth-scan";

    // 항목 이름: "번호. 이름" (3번만 두 줄로 나눈 별도 문구를 쓴다)
    const rowLabel = (id: string) =>
      `${id}. ${id === "3" ? t("public.options.row3Label") : tx(`public.options.rows.r${id}`)}`;
    const choiceLabel = (c: OptChoice) => t(`public.options.choices.${c}`);

    const getVal = (id: string): OptChoice => optionIncludes[id] ?? "exclude";
    const setVal = (id: string, val: OptChoice) =>
      setOptionIncludes(prev => ({ ...prev, [id]: val }));
    const setAll = (include: boolean) => {
      const all: Record<string, OptChoice> = {};
      OPT_ROWS.forEach(r => {
        all[r.id] = include ? (r.choices ? r.choices[0] : "include") : "exclude";
      });
      setOptionIncludes(all);
    };

    const btnBase: React.CSSProperties = {
      display: "flex", alignItems: "center", gap: 3,
      border: "1.5px solid #888", borderRadius: 5,
      padding: "3px 8px", cursor: "pointer", flexShrink: 0,
      fontSize: fs(13), fontWeight: 600, whiteSpace: "nowrap" as const,
    };
    const Radio = ({ id, val }: { id: string; val: OptChoice }) => {
      const active = getVal(id) === val;
      return (
        <button onClick={() => setVal(id, val)} style={{ ...btnBase, background: active ? "#d8d0c0" : "#ececec", color: active ? "#1a1a1a" : "#444", fontWeight: active ? 800 : 600 }}>
          <span style={{ fontSize: fs(9), marginRight: 2 }}>{active ? "●" : "○"}</span>{choiceLabel(val)}
        </button>
      );
    };

    return (
      <PubPage>
        <div style={{ height: "100%", display: "flex", flexDirection: "column", background: "linear-gradient(180deg, #4dc8f0 0%, #7dd8f5 35%, #a8e8d0 72%, #6dbf72 100%)" }}>

          {/* Blue header bar */}
          <div style={{ background: "linear-gradient(180deg, #b8d8f0 0%, #d0e8f8 100%)", padding: "12px 24px", borderBottom: "2px solid #90b8d8" }}>
            <p style={{ fontSize: fs(17), fontWeight: 700, color: "#1a2a4a", margin: 0, textAlign: "center" }}>
              {t("public.options.header")}
            </p>
          </div>

          {/* Content */}
          <div style={{ flex: 1, margin: "6px 14px 6px", background: "rgba(255,255,255,0.86)", borderRadius: 12, display: "flex", overflowY: "auto" }}>

            {/* Left: purpose buttons */}
            <div style={{ width: 148, display: "flex", flexDirection: "column", gap: 6, padding: "10px 8px 10px 10px", borderRight: "1px solid #ccc" }}>
              {OPTION_PURPOSE_IDS.map(p => (
                <button key={p} onClick={() => setPurpose(p === purpose ? "" : p)} style={{
                  flex: 1, background: purpose === p ? "#d8e8d8" : "#f4f4f4",
                  border: "1.5px solid #999", borderRadius: 8,
                  fontSize: fs(15), fontWeight: purpose === p ? 800 : 600,
                  cursor: "pointer", color: "#1a1a1a",
                  minWidth: 0, overflowWrap: "anywhere",
                }}>
                  {tx(`public.options.purposes.${p}`)}
                </button>
              ))}
            </div>

            {/* Green arrow divider */}
            <div style={{ width: 22, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, background: "rgba(255,255,255,0)" }}>
              <div style={{ width: 18, height: "75%", background: "linear-gradient(180deg, #5abf5a, #2a8a2a)", borderRadius: "0 8px 8px 0", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <span style={{ color: "#fff", fontSize: fs(13) }}>▶</span>
              </div>
            </div>

            {/* Right: options */}
            <div style={{ flex: 1, display: "flex", flexDirection: "column", padding: "8px 12px 6px", minWidth: 0 }}>

              {/* 전체포함 / 전체미포함 */}
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 6, marginBottom: 6 }}>
                <button onClick={() => setAll(true)} style={{ ...btnBase, fontSize: fs(14), padding: "5px 16px", background: "#e8e8e8", fontWeight: 700 }}>{t("public.options.includeAll")}</button>
                <button onClick={() => setAll(false)} style={{ ...btnBase, fontSize: fs(14), padding: "5px 16px", background: "#e8e8e8", fontWeight: 700 }}>{t("public.options.excludeAll")}</button>
              </div>

              {/* Option rows */}
              <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
                {OPT_ROWS.map((row, i) => (
                  <div key={row.id} style={{
                    flex: row.hasNote ? 1.5 : 1,
                    display: "flex", alignItems: "center",
                    borderBottom: i < OPT_ROWS.length - 1 ? "1px solid #ddd" : "none",
                    gap: 8, paddingLeft: 4,
                  }}>
                    {/* Label */}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <p style={{ fontSize: fs(13), fontWeight: 700, color: "#8b1a1a", margin: 0, whiteSpace: "pre-line", lineHeight: 1.35 }}>
                        {rowLabel(row.id)}
                      </p>
                      {row.hasNote && (
                        <p style={{ fontSize: fs(11), color: "#555", margin: "2px 0 0", fontWeight: 500 }}>{t("public.options.householderNote")}</p>
                      )}
                    </div>

                    {/* Controls */}
                    <div style={{ display: "flex", alignItems: "center", gap: 4, flexShrink: 0 }}>
                      {!row.choices ? (
                        <>
                          <Radio id={row.id} val="include" />
                          <Radio id={row.id} val="exclude" />
                        </>
                      ) : row.id === "8" ? (
                        <>
                          <span style={{ fontSize: fs(12), fontWeight: 700, color: "#333" }}>{t("public.options.militaryOpen")}</span>
                          <Radio id={row.id} val="basic" />
                          <span style={{ fontSize: fs(12), color: "#333" }}>,</span>
                          <Radio id={row.id} val="full" />
                          <span style={{ fontSize: fs(12), fontWeight: 700, color: "#333" }}>)</span>
                          <Radio id={row.id} val="exclude" />
                        </>
                      ) : (
                        row.choices.map(c => <Radio key={c} id={row.id} val={c} />)
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <p style={{ fontSize: fs(12), color: "#555", margin: "4px 0 0", fontWeight: 500 }}>
                {t("public.options.footnote")}
              </p>
            </div>
          </div>

          {/* Bottom bar */}
          <div style={{ padding: "10px 36px 14px", background: "linear-gradient(180deg, #5ab55a 0%, #2d7d2d 100%)", display: "flex", alignItems: "center", gap: 12 }}>
            <button onClick={reset} style={{ width: box(70), height: box(70), borderRadius: "50%", background: "#e53e3e", border: "2px solid #9b2c2c", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0 }}>
              <span style={{ fontSize: fs(22) }}>🏠</span>
              <span style={{ color: "#fff", fontWeight: 700, fontSize: fs(12) }}>{t("public.nav.home")}</span>
            </button>
            <BackButton compact boost={1280 / 1080} label={t("public.nav.prev")} onClick={() => setStep(prevStep)} />
            <div style={{ flex: 1, textAlign: "center" }}>
              <p style={{ color: "#f5e642", fontSize: fs(15), margin: 0, fontWeight: 600 }}>
                {crumb()}
              </p>
            </div>
            <button onClick={() => setStep("fee-exemption")} style={{ width: box(70), height: box(70), borderRadius: "50%", background: "#3182ce", border: "2px solid #1e4e8c", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0, boxShadow: "0 3px 8px rgba(0,0,0,0.3)" }}>
              <span style={{ fontSize: fs(24), color: "#fff" }}>✓</span>
              <span style={{ color: "#fff", fontWeight: 700, fontSize: fs(13) }}>{t("public.nav.confirm")}</span>
            </button>
          </div>
        </div>
      </PubPage>
    );
  }

  // ── FEE EXEMPTION ─────────────────────────────────────────
  if (step === "fee-exemption" && selectedDoc) {
    const goldBg = "linear-gradient(145deg, #f5e07a 0%, #e8c840 50%, #d4a820 100%)";
    const goldBtn = "linear-gradient(180deg, #e8c840 0%, #c8a010 100%)";
    const grayBg = "linear-gradient(180deg, #f0f2f5 0%, #e4e8ec 100%)";
    const grayBtn = "linear-gradient(180deg, #dde0e5 0%, #c4c8cc 100%)";

    const Panel = ({ id, label, selected, onSelect }: { id: "exempt" | "not-exempt"; label: string; selected: boolean; onSelect: () => void }) => (
      <div style={{
        flex: 1, display: "flex", flexDirection: "column",
        background: selected ? goldBg : grayBg,
        borderRight: id === "exempt" ? "2px solid #aaa" : "none",
        transition: "background 0.15s",
      }}>
        <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", padding: "20px 28px" }}>
          <p style={{ fontSize: fs(40), fontWeight: 900, color: selected ? "#4a2800" : "#1a2a4a", margin: 0, textAlign: "center", lineHeight: 1.45 }}>
            {label}
          </p>
        </div>
        <button
          onClick={onSelect}
          style={{
            padding: "22px", border: "none", cursor: "pointer",
            background: selected ? goldBtn : grayBtn,
            borderTop: `2px solid ${selected ? "#b89010" : "#aaa"}`,
            fontSize: fs(36), fontWeight: 900,
            color: selected ? "#4a2800" : "#1a2a4a",
            letterSpacing: "0.55em", transition: "filter 0.1s",
          }}
          onMouseDown={e => (e.currentTarget.style.filter = "brightness(0.92)")}
          onMouseUp={e => (e.currentTarget.style.filter = "")}
          onMouseLeave={e => (e.currentTarget.style.filter = "")}
        >
          {t("public.feeExemption.select")}
        </button>
      </div>
    );

    return (
      <PubPage>
        <div style={{ height: "100%", display: "flex", flexDirection: "column", background: "linear-gradient(180deg, #4dc8f0 0%, #7dd8f5 35%, #a8e8d0 72%, #6dbf72 100%)" }}>

          {/* Header */}
          <div style={{ padding: "22px 40px 16px", display: "flex", justifyContent: "center" }}>
            <p style={{ fontSize: fs(28), fontWeight: 800, color: "#1a3a6a", margin: 0, textAlign: "center" }}>
              {t("public.feeExemption.title")}
            </p>
          </div>

          {/* Two panels */}
          <div style={{ flex: 1, display: "flex", margin: "0 48px 14px", borderRadius: 16, overflowY: "auto", border: "2px solid #aaa", boxShadow: "0 6px 20px rgba(0,0,0,0.15)" }}>
            <Panel id="exempt" label={t("public.feeExemption.exempt")}selected={selectedFeeOption === "exempt"} onSelect={() => setSelectedFeeOption("exempt")} />
            <Panel id="not-exempt" label={t("public.feeExemption.notExempt")}selected={selectedFeeOption === "not-exempt"} onSelect={() => setSelectedFeeOption("not-exempt")} />
          </div>

          {/* Bottom bar */}
          <div style={{ padding: "10px 36px 14px", background: "linear-gradient(180deg, #5ab55a 0%, #2d7d2d 100%)", display: "flex", alignItems: "center", gap: 12 }}>
            <button onClick={reset} style={{ width: box(70), height: box(70), borderRadius: "50%", background: "#e53e3e", border: "2px solid #9b2c2c", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0 }}>
              <span style={{ fontSize: fs(22) }}>🏠</span>
              <span style={{ color: "#fff", fontWeight: 700, fontSize: fs(12) }}>{t("public.nav.home")}</span>
            </button>
            <BackButton compact boost={1280 / 1080} label={t("public.nav.prev")} onClick={() => setStep("options")} />
            <div style={{ flex: 1, textAlign: "center" }}>
              <p style={{ color: "#f5e642", fontSize: fs(15), margin: 0, fontWeight: 600 }}>
                {crumb()}
              </p>
            </div>
            <button
              onClick={() => selectedFeeOption && setStep("quantity")}
              style={{
                width: box(70), height: box(70), borderRadius: "50%",
                background: selectedFeeOption ? "#3182ce" : "#7a9ab8",
                border: selectedFeeOption ? "2px solid #1e4e8c" : "2px solid #506070",
                display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
                cursor: selectedFeeOption ? "pointer" : "default",
                flexShrink: 0, opacity: selectedFeeOption ? 1 : 0.55,
                boxShadow: selectedFeeOption ? "0 3px 8px rgba(0,0,0,0.3)" : "none",
              }}
            >
              <span style={{ fontSize: fs(24), color: "#fff" }}>✓</span>
              <span style={{ color: "#fff", fontWeight: 700, fontSize: fs(13) }}>{t("public.nav.confirm")}</span>
            </button>
          </div>
        </div>
      </PubPage>
    );
  }

  // ── QUANTITY ──────────────────────────────────────────────
  if (step === "quantity" && selectedDoc) {
    const feeLabel = selectedFeeOption === "exempt" ? t("public.quantity.waiverExempt") : t("public.quantity.waiverGeneral");

    return (
      <PubPage>
        <div style={{ height: "100%", display: "flex", flexDirection: "column", background: "linear-gradient(180deg, #4dc8f0 0%, #7dd8f5 35%, #a8e8d0 72%, #6dbf72 100%)" }}>

          {/* Header */}
          <div style={{ background: "linear-gradient(180deg, #4dc8f0 0%, #7dd8f5 100%)", padding: "18px 40px", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <p style={{ fontSize: fs(28), fontWeight: 800, color: "#1a3a6a", margin: 0, textAlign: "center" }}>
              {t("public.quantity.title")}
            </p>
          </div>

          {/* Content */}
          <div style={{ flex: 1, display: "flex", gap: 20, margin: "10px 24px 10px", minHeight: 0 }}>

            {/* Left: summary */}
            <div style={{ flex: 1.2, background: "rgba(255,255,255,0.88)", borderRadius: 16, padding: "20px 24px", display: "flex", flexDirection: "column", gap: 4, overflowY: "auto" }}>
              <p style={{ fontSize: fs(22), fontWeight: 800, color: "#1a3a6a", margin: 0 }}>
                {t("public.quantity.docLabel")}&nbsp; <span style={{ fontWeight: 700 }}>{flat(docName(selectedDoc))}</span>
              </p>
              <p style={{ fontSize: fs(22), fontWeight: 800, color: "#1a3a6a", margin: 0 }}>
                {t("public.quantity.recipientLabel")}&nbsp; <span style={{ fontWeight: 700 }}>{t("public.sample.maskedName")}</span>
              </p>
              <p style={{ fontSize: fs(22), fontWeight: 800, color: "#1a3a6a", margin: 0 }}>
                {t("public.quantity.waiverLabel")}&nbsp; <span style={{ fontWeight: 700 }}>{feeLabel}</span>
              </p>
              {selectedCategory?.id !== "family-reg" && (
                <>
                  <p style={{ fontSize: fs(20), fontWeight: 800, color: "#1a3a6a", margin: "10px 0 4px" }}>{t("public.quantity.selectedItems")}</p>
                  <div style={{ flex: 1, overflowY: "auto" }}>
                    {OPT_ROWS.map((row, i) => {
                      const val: OptChoice = optionIncludes[row.id] ?? "exclude";
                      const tag = t(`public.quantity.tags.${val}`);
                      return (
                        <p key={row.id} style={{ fontSize: fs(fz(16, 15)), color: "#1a1a1a", margin: "3px 0", lineHeight: fz(1.5, 1.3) }}>
                          {i + 1}.&nbsp;<span style={{ color: "#1a3a6a", fontWeight: 700 }}>{tag}</span>&nbsp;{tx(`public.options.rows.r${row.id}`)}
                        </p>
                      );
                    })}
                  </div>
                </>
              )}
            </div>

            {/* Right: numpad */}
            <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 10 }}>
              {/* Quantity display */}
              <div style={{ background: "rgba(255,255,255,0.9)", border: "2.5px solid #4a90d9", borderRadius: 12, padding: "14px 28px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                {/* "발급부수 {n} 부"처럼 한 문장으로 번역하고 {n} 자리에 큰 숫자를 넣는다 (영어는 단위 없이 "Copies {n}") */}
                {slots(
                  t("public.quantity.copiesLine"),
                  { n: <span style={{ fontSize: fsd(52), fontWeight: 900, color: "#1a3a6a" }}>{quantity}</span> },
                  (label) => <span style={{ fontSize: fs(24), fontWeight: 700, color: "#1a3a6a" }}>{label}</span>,
                )}
              </div>

              {/* Dots */}
              <div style={{ display: "flex", justifyContent: "center", gap: 4 }}>
                {Array.from({ length: 18 }).map((_, i) => (
                  <div key={i} style={{ width: 7, height: 7, borderRadius: "50%", background: i < quantity * 2 ? "#4a90d9" : "#b0c0d0" }} />
                ))}
              </div>

              <p style={{ fontSize: fs(16), color: "#1a3a6a", textAlign: "center", margin: 0, fontWeight: 600 }}>
                {t("public.quantity.max9")}
              </p>

              {/* 1–9 numpad */}
              <div style={{ flex: 1, display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gridTemplateRows: "repeat(3, 1fr)", gap: 10 }}>
                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => (
                  <button
                    key={n}
                    onClick={() => setQuantity(n)}
                    style={{
                      borderRadius: 18,
                      fontSize: fs(42),
                      fontWeight: 700,
                      background: quantity === n
                        ? "linear-gradient(180deg, #b8d4f0 0%, #8ab0e0 100%)"
                        : "linear-gradient(180deg, #f0f4f8 0%, #d8e0ea 100%)",
                      color: "#1a3a6a",
                      border: quantity === n ? "2.5px solid #4a80c8" : "2px solid #94a3b8",
                      borderBottomWidth: "4px",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      boxShadow: "0 3px 8px rgba(0,0,0,0.15)",
                      transition: "transform 0.08s",
                    }}
                    onMouseDown={e => (e.currentTarget.style.transform = "scale(0.94)")}
                    onMouseUp={e => (e.currentTarget.style.transform = "scale(1)")}
                    onMouseLeave={e => (e.currentTarget.style.transform = "scale(1)")}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Bottom bar */}
          <div style={{ padding: "10px 36px 14px", background: "linear-gradient(180deg, #5ab55a 0%, #2d7d2d 100%)", display: "flex", alignItems: "center", gap: 12 }}>
            <button onClick={reset} style={{ width: box(70), height: box(70), borderRadius: "50%", background: "#e53e3e", border: "2px solid #9b2c2c", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0 }}>
              <span style={{ fontSize: fs(22) }}>🏠</span>
              <span style={{ color: "#fff", fontWeight: 700, fontSize: fs(12) }}>{t("public.nav.home")}</span>
            </button>
            <BackButton compact boost={1280 / 1080} label={t("public.nav.prev")} onClick={() => setStep("fee-exemption")} />
            <div style={{ flex: 1, textAlign: "center" }}>
              <p style={{ color: "#f5e642", fontSize: fs(15), margin: 0, fontWeight: 600 }}>
                {crumb()}
              </p>
            </div>
            <button
              onClick={() => setStep(selectedDoc.fee === 0 ? "complete" : "payment")}
              style={{ width: box(70), height: box(70), borderRadius: "50%", background: "#3182ce", border: "2px solid #1e4e8c", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0, boxShadow: "0 3px 8px rgba(0,0,0,0.3)" }}
            >
              <span style={{ fontSize: fs(24), color: "#fff" }}>✓</span>
              <span style={{ color: "#fff", fontWeight: 700, fontSize: fs(13) }}>{t("public.nav.confirm")}</span>
            </button>
          </div>
        </div>
      </PubPage>
    );
  }

  // ── PAYMENT ───────────────────────────────────────────────
  if (step === "payment" && selectedDoc) {
    return (
      <PubPage>
        <div style={{ height: "100%", display: "flex", flexDirection: "column", background: "linear-gradient(180deg, #4dc8f0 0%, #7dd8f5 35%, #a8e8d0 72%, #6dbf72 100%)" }}>

          {/* Blue header */}
          <div style={{ background: "linear-gradient(180deg, #1565c0 0%, #1976d2 100%)", padding: "22px 48px", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <p style={{ color: "#fff", fontSize: fs(30), fontWeight: 800, margin: 0, textAlign: "center", textShadow: "0 1px 3px rgba(0,0,0,0.3)" }}>
              {t("public.payment.title")}
            </p>
          </div>

          {/* Content */}
          <div style={{ flex: 1, display: "flex", gap: 32, padding: "28px 60px 20px", alignItems: "stretch" }}>

            {/* Left: 발급 내역 */}
            <div style={{ flex: 1, background: "rgba(255,255,255,0.90)", borderRadius: 20, padding: "28px 32px", display: "flex", flexDirection: "column", gap: 16, boxShadow: "0 4px 16px rgba(0,0,0,0.10)" }}>
              <p style={{ fontSize: fs(24), fontWeight: 900, color: "#1a3a6a", margin: 0, borderBottom: "2px solid #d0daea", paddingBottom: 14 }}>
                {t("public.payment.summaryTitle")}
              </p>
              {[
                { label: t("public.payment.docName"), value: docName(selectedDoc).replace(/\n/g, " ") },
                { label: t("public.payment.sheets"), value: tn("public.payment.sheetCount", quantity) },
                { label: t("public.payment.perSheet"), value: won(selectedDoc.fee) },
              ].map(({ label, value }, i) => (
                <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16 }}>
                  <span style={{ fontSize: fs(22), color: "#555", fontWeight: 600, flexShrink: 0 }}>{label}</span>
                  <span style={{ fontSize: fs(22), color: "#1a1a1a", fontWeight: 700, minWidth: 0, textAlign: "right", overflowWrap: "anywhere" }}>{value}</span>
                </div>
              ))}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "2px solid #d0daea", paddingTop: 16, marginTop: 4 }}>
                <span style={{ fontSize: fs(26), color: "#1a3a6a", fontWeight: 800 }}>{t("public.payment.total")}</span>
                <span style={{ fontSize: fs(32), color: "#1a3a6a", fontWeight: 900 }}>{won(totalFee)}</span>
              </div>
            </div>

            {/* Right: 결제 버튼 */}
            <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 20 }}>
              <button
                onClick={() => setStep("complete")}
                onMouseDown={e => (e.currentTarget.style.transform = "scale(0.97)")}
                onMouseUp={e => (e.currentTarget.style.transform = "scale(1)")}
                onMouseLeave={e => (e.currentTarget.style.transform = "scale(1)")}
                style={{ flex: 1, background: "linear-gradient(180deg, #1565c0 0%, #0d47a1 100%)", borderRadius: 24, border: "none", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 16, cursor: "pointer", boxShadow: "0 6px 24px rgba(0,0,0,0.20)", transition: "transform 0.08s" }}
              >
                <span style={{ fontSize: fsd(64) }}>💳</span>
                <span style={{ fontSize: fs(32), fontWeight: 900, color: "#fff" }}>{t("public.payment.card")}</span>
              </button>
              <button
                onClick={() => setStep("complete")}
                onMouseDown={e => (e.currentTarget.style.transform = "scale(0.97)")}
                onMouseUp={e => (e.currentTarget.style.transform = "scale(1)")}
                onMouseLeave={e => (e.currentTarget.style.transform = "scale(1)")}
                style={{ flex: 1, background: "linear-gradient(180deg, #2e7d32 0%, #1b5e20 100%)", borderRadius: 24, border: "none", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 16, cursor: "pointer", boxShadow: "0 6px 24px rgba(0,0,0,0.20)", transition: "transform 0.08s" }}
              >
                <span style={{ fontSize: fsd(64) }}>💵</span>
                <span style={{ fontSize: fs(32), fontWeight: 900, color: "#fff" }}>{t("public.payment.cash")}</span>
              </button>
            </div>
          </div>

          {/* Bottom bar */}
          <div style={{ padding: "10px 40px 14px", background: "linear-gradient(180deg, #5ab55a 0%, #2d7d2d 100%)", display: "flex", alignItems: "center" }}>
            <div style={{ display: "flex", gap: 12 }}>
              <button onClick={reset} style={{ width: box(70), height: box(70), borderRadius: "50%", background: "#e53e3e", border: "2px solid #9b2c2c", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", cursor: "pointer", boxShadow: "0 3px 8px rgba(0,0,0,0.3)" }}>
                <span style={{ fontSize: fs(22) }}>🏠</span>
                <span style={{ color: "#fff", fontWeight: 700, fontSize: fs(12) }}>{t("public.nav.home")}</span>
              </button>
              <BackButton compact boost={1280 / 1080} label={t("public.nav.prev")} onClick={() => setStep("quantity")} />
            </div>
            <div style={{ flex: 1, textAlign: "center" }}>
              <p style={{ color: "#f5e642", fontSize: fs(15), margin: 0, fontWeight: 600 }}>
                {crumb()}
              </p>
            </div>
            <div style={{ width: box(70), flexShrink: 0 }} />
          </div>
        </div>
      </PubPage>
    );
  }

  // ── COMPLETE ──────────────────────────────────────────────
  if (step === "complete" && selectedDoc) {
    return (
      <PubPage>
        <div style={{ height: "100%", display: "flex", flexDirection: "column", background: "linear-gradient(180deg, #4dc8f0 0%, #7dd8f5 35%, #a8e8d0 72%, #6dbf72 100%)" }}>

          {/* Centered content box */}
          <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", padding: "36px 48px 10px" }}>
            <div style={{
              width: "100%",
              background: "rgba(255,255,255,0.93)",
              borderRadius: 22,
              border: "3px solid #7ab8e8",
              padding: "52px 64px 48px",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 28,
              boxShadow: "0 6px 30px rgba(0,0,0,0.12)",
              position: "relative",
              overflow: "hidden",
            }}>
              {/* Decorative ellipse watermark */}
              <svg style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0.07 }} viewBox="0 0 900 460" preserveAspectRatio="xMidYMid meet">
                {[1,2,3,4,5,6,7,8,9,10].map(i => (
                  <ellipse key={i} cx="450" cy="230" rx={i * 70} ry={i * 35} fill="none" stroke="#4a90d9" strokeWidth="1.2" />
                ))}
              </svg>

              <p style={{ fontSize: fsd(54), fontWeight: 900, color: "#1a3a6a", margin: 0, textAlign: "center", lineHeight: 1.2, position: "relative" }}>
                {t("public.complete.title")}
              </p>
              <p style={{ fontSize: fs(36), fontWeight: 700, color: "#00a87a", margin: 0, textAlign: "center", position: "relative" }}>
                {t("public.complete.collect")}
              </p>
              <p style={{ fontSize: fs(22), color: "#333", margin: 0, textAlign: "center", lineHeight: 1.8, position: "relative" }}>
                {rich(t("public.complete.caution"), { red: { color: "#cc1111", fontWeight: 700 } })}
              </p>
            </div>
          </div>

          {/* Bottom bar */}
          <div style={{ padding: "10px 36px 14px", background: "linear-gradient(180deg, #5ab55a 0%, #2d7d2d 100%)", display: "flex", alignItems: "center" }}>
            <div style={{ flex: 1, textAlign: "center" }}>
              <p style={{ color: "#f5e642", fontSize: fs(15), margin: 0, fontWeight: 600 }}>
                {crumb()}
              </p>
            </div>
            <button
              onClick={reset}
              style={{ width: box(70), height: box(70), borderRadius: "50%", background: "#e53e3e", border: "2px solid #9b2c2c", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0, boxShadow: "0 3px 8px rgba(0,0,0,0.3)" }}
            >
              <span style={{ fontSize: fs(22) }}>🏠</span>
              <span style={{ color: "#fff", fontWeight: 700, fontSize: fs(12) }}>{t("public.nav.home")}</span>
            </button>
          </div>
        </div>
      </PubPage>
    );
  }

  return null;
}

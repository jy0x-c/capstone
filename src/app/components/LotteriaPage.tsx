import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { useNavigate } from "react-router";
import { ShoppingBag, UtensilsCrossed } from "lucide-react";
import LanguageToggle, { LangProvider, useLang, formatWon, type Lang } from "./LanguageToggle";
import "./BurgerOne.css";

// ─── 타입 ─────────────────────────────────────────────────────────────────────

type Scene =
  | "welcome" | "menu" | "options"
  | "cart" | "paymethod" | "payproc" | "done";
type DineType = "dine-in" | "takeout" | null;
type PayMethod = "card" | "mobile" | "cash";

// 화면에 보이는 글자는 한국어(기본 필드)와 영어(…En 필드)를 함께 둔다
interface AllergenDef {
  id: string; label: string; short: string; color: string; info: string;
  labelEn: string; shortEn: string; infoEn: string;
}
interface MenuItem {
  id: string; name: string; desc: string;
  nameEn: string; descEn: string;
  price: number; setPrice?: number;
  img: string; color: string;
  popular?: boolean;
  allergens: string[];
}
interface SetOption { id: string; name: string; nameEn: string; price: number; img: string; }

/** 한국어/영어 중 현재 언어의 글자를 고른다 */
const pick = (lang: Lang, ko: string, en: string) => (lang === "en" ? en : ko);
interface BurgerOpts { pattyCount: number; sauces: string[]; toppings: string[]; }
interface CartLine {
  id: string; item: MenuItem;
  isSet: boolean;
  burgerOptions: BurgerOpts | null;
  side: SetOption | null;
  drink: SetOption | null;
  qty: number; unitPrice: number; lineTotal: number;
}

// ─── 데이터 ───────────────────────────────────────────────────────────────────

const ALLERGENS: Record<string, AllergenDef> = {
  gluten: { id: "gluten", label: "글루텐", short: "글", color: "#C9740B", info: "밀가루(빵)가 포함되어 있어요.",
    labelEn: "Gluten", shortEn: "G", infoEn: "Contains wheat flour (bun)." },
  dairy: { id: "dairy", label: "유제품", short: "유", color: "#5A82C9", info: "치즈·우유·버터 등 유제품이 포함되어 있어요.",
    labelEn: "Dairy", shortEn: "D", infoEn: "Contains dairy such as cheese, milk, or butter." },
  nuts: { id: "nuts", label: "견과류", short: "견", color: "#7A4A1F", info: "땅콩·견과류가 포함되거나 같은 라인에서 조리됩니다.",
    labelEn: "Nuts", shortEn: "N", infoEn: "Contains peanuts or tree nuts, or is made on the same line." },
  egg: { id: "egg", label: "달걀", short: "달", color: "#D6A22B", info: "달걀이 포함되어 있어요.",
    labelEn: "Egg", shortEn: "E", infoEn: "Contains egg." },
  shrimp: { id: "shrimp", label: "새우", short: "새", color: "#E07B5C", info: "갑각류(새우)가 포함되어 있어요.",
    labelEn: "Shrimp", shortEn: "Sh", infoEn: "Contains crustaceans (shrimp)." },
  soy: { id: "soy", label: "콩", short: "콩", color: "#7A9D3E", info: "대두(콩)가 포함되어 있어요.",
    labelEn: "Soy", shortEn: "So", infoEn: "Contains soybeans." },
};

const MENU: Record<string, MenuItem[]> = {
  burger: [
    { id: "b1", name: "불고기버거", desc: "달콤 짭짤한 한국식 불고기", nameEn: "Bulgogi Burger", descEn: "Sweet and savory Korean-style bulgogi", price: 5500, setPrice: 7600, img: "/images/fastfood/bulgogi-burger.jpg", color: "#FFE4D6", popular: true, allergens: ["gluten", "soy"] },
    { id: "b2", name: "치즈버거", desc: "진한 체다 치즈 듬뿍", nameEn: "Cheeseburger", descEn: "Loaded with rich cheddar cheese", price: 5800, setPrice: 7900, img: "/images/fastfood/cheese-burger.jpg", color: "#FFF1C4", allergens: ["gluten", "dairy"] },
    { id: "b3", name: "새우버거", desc: "바삭한 새우 패티", nameEn: "Shrimp Burger", descEn: "Crispy shrimp patty", price: 6200, setPrice: 8300, img: "/images/fastfood/shrimp-burger.jpg", color: "#FFD9C2", allergens: ["gluten", "shrimp", "egg"] },
    { id: "b4", name: "치킨버거", desc: "바삭 크리스피 치킨", nameEn: "Chicken Burger", descEn: "Crispy fried chicken", price: 5900, setPrice: 8000, img: "/images/fastfood/chicken-burger.jpg", color: "#FFEBC2", allergens: ["gluten", "egg"] },
    { id: "b5", name: "빅원버거", desc: "두툼한 비프 패티 두 장", nameEn: "Big One Burger", descEn: "Two thick beef patties", price: 7200, setPrice: 9300, img: "/images/fastfood/big-one-burger.jpg", color: "#FFD2B8", popular: true, allergens: ["gluten", "dairy", "soy"] },
    { id: "b6", name: "새싹채소버거", desc: "담백한 채소 패티", nameEn: "Veggie Sprout Burger", descEn: "Light vegetable patty", price: 5400, setPrice: 7500, img: "/images/fastfood/sprout-veggie-burger.jpg", color: "#E4F0D0", allergens: ["gluten", "soy"] },
  ],
  side: [
    { id: "s1", name: "감자튀김", desc: "갓 튀긴 바삭한 감자", nameEn: "French Fries", descEn: "Freshly fried, crispy potatoes", price: 2500, img: "/images/fastfood/french-fries.jpg", color: "#FFEBC2", allergens: [] },
    { id: "s2", name: "치즈스틱", desc: "쭈욱 늘어나는 치즈 4조각", nameEn: "Cheese Sticks", descEn: "4 stretchy cheese sticks", price: 3200, img: "/images/fastfood/cheese-sticks.jpg", color: "#FFF1C4", allergens: ["gluten", "dairy"] },
    { id: "s3", name: "치킨너겟", desc: "부드러운 치킨너겟 6조각", nameEn: "Chicken Nuggets", descEn: "6 tender chicken nuggets", price: 3500, img: "/images/fastfood/chicken-nuggets.jpg", color: "#FFE4D6", allergens: ["gluten", "egg"] },
    { id: "s4", name: "양파링", desc: "바삭한 양파링 4조각", nameEn: "Onion Rings", descEn: "4 crispy onion rings", price: 2800, img: "/images/fastfood/onion-rings.jpg", color: "#FFEBC2", allergens: ["gluten"] },
    { id: "s5", name: "고구마튀김", desc: "달콤한 고구마 스틱", nameEn: "Sweet Potato Fries", descEn: "Sweet potato sticks", price: 2800, img: "/images/fastfood/sweet-potato-fries.jpg", color: "#FFD9C2", allergens: [] },
  ],
  drink: [
    { id: "d1", name: "콜라", desc: "시원한 탄산음료", nameEn: "Cola", descEn: "Cold fizzy soda", price: 2200, img: "/images/fastfood/cola.jpg", color: "#E8DCD0", allergens: [] },
    { id: "d2", name: "사이다", desc: "톡 쏘는 사이다", nameEn: "Lemon-Lime Soda", descEn: "Bubbly lemon-lime soda", price: 2200, img: "/images/fastfood/cider.jpg", color: "#DCE8DC", allergens: [] },
    { id: "d3", name: "아메리카노", desc: "진한 원두커피", nameEn: "Americano", descEn: "Bold brewed coffee", price: 2500, img: "/images/menu/americano.jpg", color: "#E8DCD0", allergens: [] },
    { id: "d4", name: "오렌지주스", desc: "100% 오렌지 주스", nameEn: "Orange Juice", descEn: "100% orange juice", price: 2800, img: "/images/fastfood/orange-juice.jpg", color: "#FFE4D6", allergens: [] },
    { id: "d5", name: "카페라떼", desc: "부드러운 우유 라떼", nameEn: "Cafe Latte", descEn: "Smooth milk latte", price: 3000, img: "/images/menu/cafe-latte.jpg", color: "#F0E2CC", allergens: ["dairy"] },
    { id: "d6", name: "보리차", desc: "구수한 따뜻한 보리차", nameEn: "Barley Tea", descEn: "Warm, roasted barley tea", price: 1500, img: "/images/fastfood/barley-tea.jpg", color: "#E8DCC0", allergens: [] },
  ],
  dessert: [
    { id: "ds1", name: "아이스크림", desc: "부드러운 바닐라 아이스크림", nameEn: "Ice Cream", descEn: "Smooth vanilla ice cream", price: 1500, img: "/images/fastfood/ice-cream.jpg", color: "#FFF1E5", allergens: ["dairy"] },
    { id: "ds2", name: "단팥빙수", desc: "시원한 단팥빙수", nameEn: "Red Bean Bingsu", descEn: "Cold shaved ice with sweet red beans", price: 5500, img: "/images/fastfood/patbingsu.jpg", color: "#FFE4D6", allergens: ["dairy"] },
    { id: "ds3", name: "초코파이", desc: "달콤한 초코파이", nameEn: "Choco Pie", descEn: "Sweet chocolate snack cake", price: 2000, img: "/images/fastfood/choco-pie.jpg", color: "#E8DCD0", allergens: ["gluten", "dairy", "nuts"] },
    { id: "ds4", name: "호두과자", desc: "따끈한 호두과자 5개", nameEn: "Walnut Cakes", descEn: "5 warm walnut-shaped cakes", price: 2500, img: "/images/fastfood/hodu-gwaja.jpg", color: "#FFE4D6", allergens: ["gluten", "dairy", "nuts", "egg"] },
    { id: "ds5", name: "붕어빵", desc: "바삭한 팥 붕어빵 3개", nameEn: "Fish-Shaped Pastry", descEn: "3 crispy red bean pastries", price: 2000, img: "/images/fastfood/bungeoppang.jpg", color: "#FFF1C4", allergens: ["gluten"] },
  ],
};

const CATEGORIES = [
  { id: "burger", label: "버거", labelEn: "Burgers", img: "/images/fastfood/cheese-burger.jpg" },
  { id: "side", label: "사이드", labelEn: "Sides", img: "/images/fastfood/french-fries.jpg" },
  { id: "drink", label: "음료", labelEn: "Drinks", img: "/images/fastfood/cola.jpg" },
  { id: "dessert", label: "디저트", labelEn: "Desserts", img: "/images/fastfood/ice-cream.jpg" },
];

const SET_SIDES: SetOption[] = [
  { id: "fry-m", name: "감자튀김(R)", nameEn: "French Fries (R)", price: 0, img: "/images/fastfood/french-fries.jpg" },
  { id: "fry-l", name: "감자튀김(L)", nameEn: "French Fries (L)", price: 700, img: "/images/fastfood/french-fries-large.jpg" },
  { id: "ring", name: "양파링", nameEn: "Onion Rings", price: 500, img: "/images/fastfood/onion-rings.jpg" },
  { id: "nug", name: "너겟 4조각", nameEn: "4 Nuggets", price: 800, img: "/images/fastfood/chicken-nuggets.jpg" },
];

const SET_DRINKS: SetOption[] = [
  { id: "sd1", name: "콜라", nameEn: "Cola", price: 0, img: "/images/fastfood/cola.jpg" },
  { id: "sd2", name: "사이다", nameEn: "Lemon-Lime Soda", price: 0, img: "/images/fastfood/cider.jpg" },
  { id: "sd3", name: "아메리카노", nameEn: "Americano", price: 300, img: "/images/menu/americano.jpg" },
  { id: "sd4", name: "오렌지주스", nameEn: "Orange Juice", price: 500, img: "/images/fastfood/orange-juice.jpg" },
];

const PATTY_OPTIONS = [
  { id: 1, label: "1장 (기본)", labelEn: "1 Patty (Regular)", price: 0, emoji: "🍖", note: "기본 패티 한 장", noteEn: "One regular patty" },
  { id: 2, label: "2장 (더블)", labelEn: "2 Patties (Double)", price: 1000, emoji: "🍖🍖", note: "더 든든하게", noteEn: "Extra filling" },
];
const SAUCE_OPTIONS = [
  { id: "ketchup", label: "케첩", labelEn: "Ketchup", price: 0, emoji: "🍅", isExclusive: false },
  { id: "mustard", label: "머스타드", labelEn: "Mustard", price: 0, emoji: "🌭", isExclusive: false },
  { id: "special", label: "특제소스", labelEn: "Special Sauce", price: 0, emoji: "✨", isExclusive: false },
  { id: "none", label: "없음", labelEn: "None", price: 0, emoji: "🚫", isExclusive: true },
];
const TOPPING_OPTIONS = [
  { id: "cheese", label: "치즈 슬라이스", labelEn: "Cheese Slice", price: 500, emoji: "🧀" },
  { id: "bacon", label: "베이컨", labelEn: "Bacon", price: 800, emoji: "🥓" },
  { id: "veggie", label: "야채 추가 (양상추·토마토)", labelEn: "Extra Veggies (Lettuce & Tomato)", price: 0, emoji: "🥬" },
  { id: "no-pickle", label: "피클 빼기", labelEn: "No Pickles", price: 0, emoji: "🥒" },
];

const STEP_LABELS: Record<Lang, Record<string, string>> = {
  ko: {
    setType: "주문 종류", patty: "패티 수량",
    sauce: "소스 선택", topping: "토핑 추가",
    side: "사이드 선택", drink: "음료 선택", qty: "수량",
  },
  en: {
    setType: "Order Type", patty: "Patties",
    sauce: "Sauce", topping: "Toppings",
    side: "Side", drink: "Drink", qty: "Quantity",
  },
};

const KIOSK_STEPS = [
  // 상단 단계 표시는 칸이 좁아 영어는 한 단어로 짧게 쓴다
  { id: "dine", label: "주문방식", labelEn: "Type" },
  { id: "menu", label: "메뉴선택", labelEn: "Menu" },
  { id: "cart", label: "주문확인", labelEn: "Cart" },
  { id: "pay", label: "결제하기", labelEn: "Pay" },
  { id: "done", label: "주문완료", labelEn: "Done" },
];

const IDLE_MS = 60000;
const WARN_MS = 30000;


// 화면 문구. 여러 화면에서 함께 쓰는 짧은 글자만 모아 두고, 화면 하나에서만 쓰는 글자는 그 화면 안에서 고른다
const TEXT = {
  ko: {
    ok: "확인",
    free: "무료",
    set: "세트",
    dineIn: "매장식사",
    takeout: "포장주문",
    noItems: "아직 담은 메뉴가 없어요",
    addedToast: (name: string) => `${name}을(를) 장바구니에 담았어요`,
    staffToast: "직원을 호출했습니다",
    sauceLimitToast: "소스는 최대 2가지까지 선택할 수 있어요",
    qtyUnit: "개",
  },
  en: {
    ok: "OK",
    free: "Free",
    set: "Set",
    dineIn: "Dine In",
    takeout: "Take Out",
    noItems: "No items added yet",
    addedToast: (name: string) => `Added ${name} to your cart`,
    staffToast: "A staff member has been called",
    sauceLimitToast: "You can choose up to 2 sauces",
    qtyUnit: "",
  },
};

function summarizeBurgerOptions(opts: BurgerOpts | null, isSet: boolean, side: SetOption | null, drink: SetOption | null, lang: Lang) {
  const setWord = TEXT[lang].set;
  const sideName = side ? pick(lang, side.name, side.nameEn) : "";
  const drinkName = drink ? pick(lang, drink.name, drink.nameEn) : "";
  if (!opts) return isSet && side && drink ? `${setWord} (${sideName} · ${drinkName})` : "";
  const parts: string[] = [];
  if (opts.pattyCount === 2) parts.push(pick(lang, "패티 2장", "2 patties"));
  const sauces = opts.sauces.map((id) => SAUCE_OPTIONS.find((o) => o.id === id)).filter(Boolean).map((o) => pick(lang, o!.label, o!.labelEn)).join("·");
  if (sauces) parts.push(sauces);
  const tops = opts.toppings.map((id) => TOPPING_OPTIONS.find((o) => o.id === id)).filter(Boolean).map((o) => pick(lang, o!.label, o!.labelEn)).join("·");
  if (tops) parts.push(tops);
  if (isSet && side && drink) parts.push(`${setWord}(${sideName}·${drinkName})`);
  return parts.join(" · ");
}

/** 하위 화면에서 현재 언어, 공용 문구, 금액 표시 함수를 한 번에 꺼낸다 */
function useKioskText() {
  const lang = useLang();
  return { lang, t: TEXT[lang], won: (n: number) => formatWon(n, lang) };
}

// ─── Toast ────────────────────────────────────────────────────────────────────

interface ToastItem { id: number; msg: string; kind: string; }

function ToastStack({ toasts }: { toasts: ToastItem[] }) {
  return (
    <div className="toast-stack">
      {toasts.map((t) => (
        <div key={t.id} className={`toast toast-${t.kind}`}>
          <span className="toast-ico">{t.kind === "success" ? "✓" : t.kind === "warn" ? "⚠" : "ℹ"}</span>
          <span className="toast-msg">{t.msg}</span>
        </div>
      ))}
    </div>
  );
}

function useToast() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const push = useCallback((msg: string, opts: { kind?: string; duration?: number } = {}) => {
    const id = Date.now() + Math.random();
    const duration = opts.duration ?? 2800;
    setToasts((cur) => [...cur, { id, msg, kind: opts.kind ?? "info" }]);
    setTimeout(() => setToasts((cur) => cur.filter((x) => x.id !== id)), duration);
  }, []);
  return { toasts, push };
}

// ─── StepHeader ───────────────────────────────────────────────────────────────

function StepHeader({ scene }: { scene: Scene }) {
  const { lang } = useKioskText();
  const sceneToStep = (s: Scene): string => {
    if (s === "welcome") return "dine";
    if (s === "menu" || s === "options") return "menu";
    if (s === "cart") return "cart";
    if (s === "paymethod" || s === "payproc") return "pay";
    return "done";
  };
  const cur = sceneToStep(scene);
  const idx = KIOSK_STEPS.findIndex((s) => s.id === cur);
  return (
    <header className="khead">
      <ol className="kstep">
        {KIOSK_STEPS.map((s, i) => {
          const state = i < idx ? "done" : i === idx ? "now" : "todo";
          return (
            <li key={s.id} className={`kstep-item kstep-${state}`}>
              <span className="kstep-num">{i < idx ? "✓" : i + 1}</span>
              <span className="kstep-label">{pick(lang, s.label, s.labelEn)}</span>
              {i < KIOSK_STEPS.length - 1 && <span className="kstep-line" />}
            </li>
          );
        })}
      </ol>
    </header>
  );
}

// ─── AccessFooter ─────────────────────────────────────────────────────────────

function AccessFooter({
  onBack, onHome, fontScale, onCycleFont, onCallStaff,
}: {
  onBack?: (() => void) | null;
  onHome: () => void;
  fontScale: number;
  onCycleFont: () => void;
  onCallStaff: () => void;
}) {
  const { lang } = useKioskText();
  const scaleLabel = fontScale === 1 ? pick(lang, "보통", "Normal") : fontScale === 1.15 ? pick(lang, "크게", "Large") : pick(lang, "매우 크게", "Extra Large");
  return (
    <footer className="kfoot">
      <button className="kfoot-btn kfoot-btn-back" onClick={onBack ?? undefined} disabled={!onBack}>
        <span className="kfoot-ico">←</span>
        <span>{pick(lang, "뒤로가기", "Back")}</span>
      </button>
      <button className="kfoot-btn" onClick={onCallStaff}>
        <span className="kfoot-ico">🔔</span>
        <span>{pick(lang, "직원 호출", "Call Staff")}</span>
      </button>
      <button className="kfoot-btn kfoot-btn-font" onClick={onCycleFont}>
        <span className="kfoot-ico kfoot-ico-font"><b>{pick(lang, "가", "A")}</b></span>
        <span>{pick(lang, "큰글씨", "Text Size")}<br /><small>{scaleLabel}</small></span>
      </button>

    </footer>
  );
}

// ─── StaffCallModal ───────────────────────────────────────────────────────────

function StaffCallModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { lang, t } = useKioskText();
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(onClose, 3500);
    return () => clearTimeout(t);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="kmodal-bg">
      <div className="kmodal">
        <div className="kmodal-ico">🔔</div>
        <h2>{pick(lang, "직원을 호출했어요", "We've called a staff member")}</h2>
        <p>{lang === "en"
          ? <>Please wait a moment.<br />A staff member will be with you shortly.</>
          : <>잠시만 기다려 주세요.<br />곧 직원이 도와드리러 옵니다.</>}</p>
        <button className="big-btn big-btn-primary is-full" onClick={onClose}>{t.ok}</button>
      </div>
    </div>
  );
}

// ─── IdleWarningModal ─────────────────────────────────────────────────────────

function IdleWarningModal({
  open, secondsLeft, onContinue, onReset,
}: { open: boolean; secondsLeft: number; onContinue: () => void; onReset: () => void; }) {
  const { lang } = useKioskText();
  if (!open) return null;
  return (
    <div className="kmodal-bg">
      <div className="kmodal kmodal-idle">
        <div className="kmodal-ico kmodal-ico-warn">⏰</div>
        <h2>{pick(lang, "계속 주문하시겠어요?", "Still ordering?")}</h2>
        <p>{lang === "en"
          ? <>You haven't touched the screen for a while.<br />Returning to the start in <b className="kmodal-count">{secondsLeft}s</b>.</>
          : <>잠시 사용이 없으셨어요.<br /><b className="kmodal-count">{secondsLeft}초</b> 뒤 처음으로 돌아갑니다.</>}</p>
        <div className="kmodal-btns">
          <button className="big-btn big-btn-ghost" onClick={onReset}>{pick(lang, "처음부터", "Start Over")}</button>
          <button className="big-btn big-btn-success" onClick={onContinue}>{pick(lang, "계속 주문하기", "Keep Ordering")}</button>
        </div>
      </div>
    </div>
  );
}

// ─── AllergyBottomSheet ───────────────────────────────────────────────────────

function AllergyBottomSheet({ item, onClose }: { item: MenuItem | null; onClose: () => void; }) {
  const { lang, t } = useKioskText();
  if (!item) return null;
  const list = item.allergens.map((id) => ALLERGENS[id]).filter(Boolean);
  const name = pick(lang, item.name, item.nameEn);
  return (
    <div className="bsheet-bg" onClick={onClose}>
      <div className="bsheet" onClick={(e) => e.stopPropagation()}>
        <div className="bsheet-handle" />
        <div className="bsheet-head">
          <div className="bsheet-img">
            <img src={item.img} alt={name} />
          </div>
          <div>
            <h2>{name}</h2>
            <p>{pick(lang, "알레르기 정보를 확인해주세요", "Please check the allergy information")}</p>
          </div>
        </div>
        {list.length === 0 ? (
          <div className="bsheet-empty">
            <div className="bsheet-empty-ico">✓</div>
            <p>{pick(lang, "표시 대상 알레르겐이 없어요", "No listed allergens")}</p>
            <small>{pick(lang, "※ 같은 매장에서 다른 원재료를 다루므로 100% 보장은 어렵습니다", "※ Other ingredients are handled in this store, so we cannot fully guarantee this.")}</small>
          </div>
        ) : (
          <ul className="bsheet-list">
            {list.map((a) => (
              <li key={a.id} className="bsheet-row">
                <span className="bsheet-row-tag" style={{ background: a.color }}>{pick(lang, a.short, a.shortEn)}</span>
                <div className="bsheet-row-info">
                  <div className="bsheet-row-name">{pick(lang, a.label, a.labelEn)}</div>
                  <div className="bsheet-row-desc">{pick(lang, a.info, a.infoEn)}</div>
                </div>
              </li>
            ))}
          </ul>
        )}
        <div className="bsheet-foot">
          <button className="big-btn big-btn-primary is-full" onClick={onClose}>{t.ok}</button>
        </div>
      </div>
    </div>
  );
}

// ─── WelcomeScreen ────────────────────────────────────────────────────────────

// 첫 화면에서 바로 고르는 이용 방식. 고르면 메뉴 화면으로 넘어간다
const DINE_CHOICES = [
  { type: "dine-in" as const, label: { ko: "매장식사", en: "Dine In" }, sub: { ko: "매장에서 드세요", en: "Enjoy in the store" }, icon: UtensilsCrossed },
  { type: "takeout" as const, label: { ko: "포장 주문", en: "Take Out" }, sub: { ko: "가지고 가세요", en: "Take it to go" }, icon: ShoppingBag },
];

function WelcomeScreen({ onPick, onCycleFont, onLangChange }: {
  onPick: (t: "dine-in" | "takeout") => void; onCycleFont: () => void; onLangChange: (lang: Lang) => void;
}) {
  const { lang } = useKioskText();
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  return (
    <div className="scr scr-welcome">
      <div className="welcome-top">
        <div className="welcome-clock">{hh}:{mm}</div>
        {/* 언어는 이 첫 화면에서만 고른다 */}
        <LanguageToggle lang={lang} onChange={onLangChange} accent="#E85D2C" accentInk="#ffffff" />
        <button className="welcome-font" onClick={onCycleFont}>
          <b>{pick(lang, "가", "A")}</b><span>{pick(lang, "글자 크기", "Text Size")}</span>
        </button>
      </div>
      {/* 가운데는 배경 사진이 보이는 빈 공간. 이용 방식 버튼을 화면 아래로 밀어 둔다 */}
      <div className="welcome-hero" />
      <div className="welcome-dine" role="group" aria-label={pick(lang, "이용 방식", "Order type")}>
        {DINE_CHOICES.map((c) => {
          const Icon = c.icon;
          return (
            <button key={c.type} type="button" className={`welcome-dine-btn welcome-dine-btn--${c.type}`} onClick={() => onPick(c.type)}>
              <span className="welcome-dine-icon" aria-hidden="true"><Icon size={60} strokeWidth={2.25} /></span>
              <span className="welcome-dine-text">
                <span className="welcome-dine-label">{c.label[lang]}</span>
                <span className="welcome-dine-sub">{c.sub[lang]}</span>
              </span>
            </button>
          );
        })}
      </div>
      <div className="welcome-help">
        <span className="welcome-help-ico">💬</span>
        {lang === "en"
          ? <>Need help? Tap the <b>'Call Staff'</b> button at the bottom of the screen</>
          : <>도움이 필요하면 화면 아래 <b>'직원 호출'</b> 버튼을 눌러주세요</>}
      </div>
    </div>
  );
}

// ─── MenuScreen ───────────────────────────────────────────────────────────────

function MenuScreen({ cart, onAdd, dineType, onCartOpen, onShowAllergy }: {
  cart: CartLine[];
  onAdd: (item: MenuItem) => void;
  dineType: DineType;
  onCartOpen: () => void;
  onShowAllergy: (item: MenuItem) => void;
}) {
  const { lang, t, won } = useKioskText();
  const [cat, setCat] = useState("burger");
  const items = MENU[cat] ?? [];
  const cartCount = cart.reduce((a, c) => a + c.qty, 0);
  const cartTotal = cart.reduce((a, c) => a + c.lineTotal, 0);

  return (
    <div className="scr scr-menu">
      <div className="menu-mode">
        <span className="menu-mode-tag">{dineType === "dine-in" ? pick(lang, "🍽️ 매장식사", "🍽️ Dine In") : pick(lang, "🛍️ 포장", "🛍️ Take Out")}</span>
        <span className="menu-mode-hint">{pick(lang, "메뉴를 눌러서 담아주세요", "Tap a menu item to add it")}</span>
      </div>
      <div className="menu-body">
        <nav className="menu-cats">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              className={`menu-cat ${cat === c.id ? "is-on" : ""}`}
              onClick={() => setCat(c.id)}
            >
              <img className="menu-cat-ico" src={c.img} alt="" />
              <span className="menu-cat-label">{pick(lang, c.label, c.labelEn)}</span>
            </button>
          ))}
        </nav>
        <div className="menu-grid">
          {items.map((it) => {
            const inCart = cart.filter((c) => c.item.id === it.id).reduce((a, c) => a + c.qty, 0);
            const allergens = it.allergens.map((id) => ALLERGENS[id]).filter(Boolean);
            return (
              <div key={it.id} className="menu-card" style={{ "--tile": it.color } as React.CSSProperties}>
                {it.popular && <span className="menu-card-tag">{pick(lang, "인기", "Popular")}</span>}
                {inCart > 0 && <span className="menu-card-count">{pick(lang, "담음", "Added")} {inCart}</span>}
                <button className="menu-card-main" onClick={() => onAdd(it)}>
                  <div className="menu-card-img">
                    <img className="menu-card-photo" src={it.img} alt={pick(lang, it.name, it.nameEn)} />
                  </div>
                  <div className="menu-card-info">
                    <div className="menu-card-name">{pick(lang, it.name, it.nameEn)}</div>
                    <div className="menu-card-desc">{pick(lang, it.desc, it.descEn)}</div>
                    <div className="menu-card-price">{won(it.price)}</div>
                  </div>
                  <div className="menu-card-add">{pick(lang, "＋ 담기", "＋ Add")}</div>
                </button>
                {allergens.length > 0 && (
                  <button
                    className="menu-card-allergy"
                    onClick={(e) => { e.stopPropagation(); onShowAllergy(it); }}
                  >
                    {allergens.slice(0, 3).map((a) => (
                      <span key={a.id} className="menu-card-aller-dot" style={{ background: a.color }}>{pick(lang, a.short, a.shortEn)}</span>
                    ))}
                    <span className="menu-card-aller-label">{pick(lang, "알레르기 ⓘ", "Allergy ⓘ")}</span>
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
      <div
        className="menu-cartbar"
        onClick={cartCount > 0 ? onCartOpen : undefined}
        role={cartCount > 0 ? "button" : undefined}
      >
        <div className="menu-cartbar-left">
          <span className="menu-cartbar-ico">🛒</span>
          {cartCount === 0 ? (
            <span className="menu-cartbar-empty">{t.noItems}</span>
          ) : lang === "en" ? (
            <span><b>{cartCount}</b> {cartCount === 1 ? "item" : "items"} · Total <b>{won(cartTotal)}</b></span>
          ) : (
            <span><b>{cartCount}개</b> 담음 · 합계 <b>{won(cartTotal)}</b></span>
          )}
        </div>
        {cartCount > 0 && <span className="menu-cartbar-go">{pick(lang, "주문확인 ›", "Review Order ›")}</span>}
      </div>
    </div>
  );
}

// ─── OptionsScreen ────────────────────────────────────────────────────────────

function OptionsScreen({ item, onCancel, onConfirm }: {
  item: MenuItem | null;
  onCancel: () => void;
  onConfirm: (line: CartLine) => void;
}) {
  const { lang, t, won } = useKioskText();
  const isBurger = item?.setPrice != null;
  const [step, setStep] = useState(0);
  const [setType, setSetType] = useState<"single" | "set" | null>(null);
  const [pattyCount, setPattyCount] = useState(1);
  const [sauces, setSauces] = useState<string[]>(["special"]);
  const [toppings, setToppings] = useState<string[]>([]);
  const [sideId, setSideId] = useState(SET_SIDES[0].id);
  const [drinkId, setDrinkId] = useState(SET_DRINKS[0].id);
  const [qty, setQty] = useState(1);
  const { toasts } = useToast();
  const { push: toast } = useToast();

  const steps = useMemo(() => {
    if (!isBurger) return ["qty"];
    const base = ["setType", "patty", "sauce", "topping"];
    if (setType === "set") base.push("side", "drink");
    base.push("qty");
    return base;
  }, [isBurger, setType]);

  const cur = steps[step];
  const total = steps.length;
  const side = SET_SIDES.find((s) => s.id === sideId)!;
  const drink = SET_DRINKS.find((d) => d.id === drinkId)!;
  const pattyAdd = PATTY_OPTIONS.find((p) => p.id === pattyCount)?.price ?? 0;
  const topAdd = toppings.reduce((a, id) => a + (TOPPING_OPTIONS.find((t) => t.id === id)?.price ?? 0), 0);
  const basePrice = !isBurger
    ? (item?.price ?? 0)
    : setType === "set"
      ? (item?.setPrice ?? 0) + (side?.price ?? 0) + (drink?.price ?? 0)
      : (item?.price ?? 0);
  const unitPrice = basePrice + (isBurger ? pattyAdd + topAdd : 0);
  const lineTotal = unitPrice * qty;

  const canNext =
    cur === "setType" ? setType !== null :
      cur === "sauce" ? sauces.length > 0 :
        true;

  function toggleSauce(id: string) {
    if (id === "none") { setSauces(["none"]); return; }
    const without = sauces.filter((x) => x !== "none" && x !== id);
    if (sauces.includes(id)) { setSauces(without); return; }
    if (without.length >= 2) { toast(t.sauceLimitToast, { kind: "warn" }); return; }
    setSauces([...without, id]);
  }
  const toggleTop = (id: string) =>
    setToppings((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]);

  function goNext() {
    if (!canNext || !item) return;
    if (step + 1 >= total) {
      onConfirm({
        id: `${item.id}-${Date.now()}`,
        item,
        isSet: setType === "set",
        burgerOptions: isBurger ? { pattyCount, sauces, toppings } : null,
        side: setType === "set" ? side : null,
        drink: setType === "set" ? drink : null,
        qty, unitPrice, lineTotal,
      });
    } else {
      setStep(step + 1);
    }
  }
  function goBack() {
    if (step === 0) { onCancel(); return; }
    setStep(step - 1);
  }

  if (!item) return null;
  const itemName = pick(lang, item.name, item.nameEn);

  return (
    <div className="scr scr-options">
      <ToastStack toasts={toasts} />
      <div className="opt-head">
        <div className="opt-head-img">
          <img src={item.img} alt={itemName} />
        </div>
        <div className="opt-head-info">
          <div className="opt-head-name">{itemName}</div>
          <div className="opt-head-step">
            <span className="opt-head-stepnum">{step + 1} / {total}</span>
            <span className="opt-head-steplabel">{STEP_LABELS[lang][cur]}</span>
          </div>
        </div>
      </div>

      <div className="opt-wizard">
        <div className="opt-dots">
          {Array.from({ length: total }).map((_, i) => (
            <span key={i} className={`opt-dot ${i < step ? "is-done" : i === step ? "is-now" : ""}`} />
          ))}
        </div>

        <div className="opt-stage">
          {cur === "setType" && (
            <div className="step-pad">
              <header className="step-head">
                <h2>{pick(lang, "어떻게 드시겠어요?", "How would you like it?")}</h2>
                <p>{pick(lang, "버거만 또는 세트 중 하나를 골라 주세요", "Choose burger only or a set")}</p>
              </header>
              <div className="opt-pickrow">
                {(["single", "set"] as const).map((kind) => (
                  <button key={kind} className={`opt-pick ${setType === kind ? "is-on" : ""}`} onClick={() => setSetType(kind)}>
                    <span className="opt-pick-photos">
                      {(kind === "set" ? [item.img, SET_SIDES[0].img, SET_DRINKS[0].img] : [item.img]).map((src) => (
                        <img key={src} src={src} alt="" />
                      ))}
                    </span>
                    <div className="opt-pick-name">{kind === "set" ? pick(lang, "세트로", "Set") : pick(lang, "버거만", "Burger Only")}</div>
                    <div className="opt-pick-price">
                      {kind === "set" ? <>{won(item.setPrice!)} <small>(+{won(item.setPrice! - item.price)})</small></> : won(item.price)}
                    </div>
                    {kind === "set" && <div className="opt-pick-note">{pick(lang, "사이드 + 음료 포함", "Includes side + drink")}</div>}
                    {setType === kind && <span className="opt-pick-check">✓</span>}
                  </button>
                ))}
              </div>
            </div>
          )}

          {cur === "patty" && (
            <div className="step-pad">
              <header className="step-head">
                <h2>{pick(lang, "패티는 몇 장 드릴까요?", "How many patties?")}</h2>
                <p>{pick(lang, "1장 또는 2장 중에서 골라 주세요", "Choose 1 or 2")}</p>
              </header>
              <div className="opt-pickrow">
                {PATTY_OPTIONS.map((p) => (
                  <button key={p.id} className={`opt-pick ${pattyCount === p.id ? "is-on" : ""}`} onClick={() => setPattyCount(p.id)}>
                    <span className="opt-pick-ico">{p.emoji}</span>
                    <div className="opt-pick-name">{pick(lang, p.label, p.labelEn)}</div>
                    <div className="opt-pick-price">{p.price > 0 ? `+${won(p.price)}` : pick(lang, "추가금 없음", "No extra charge")}</div>
                    <div className="opt-pick-note">{pick(lang, p.note, p.noteEn)}</div>
                    {pattyCount === p.id && <span className="opt-pick-check">✓</span>}
                  </button>
                ))}
              </div>
            </div>
          )}

          {cur === "sauce" && (
            <div className="step-pad">
              <header className="step-head">
                <h2>{pick(lang, "소스를 골라 주세요", "Choose your sauce")}</h2>
                <p>{pick(lang, "최대 2가지까지 선택할 수 있어요", "You can choose up to 2")}</p>
              </header>
              <div className="opt-checkcol">
                {SAUCE_OPTIONS.map((s) => {
                  const on = sauces.includes(s.id);
                  return (
                    <button key={s.id} className={`opt-check ${on ? "is-on" : ""}`} onClick={() => toggleSauce(s.id)}>
                      <span className="opt-check-box">{on ? "✓" : ""}</span>
                      <span className="opt-check-ico">{s.emoji}</span>
                      <span className="opt-check-name">{pick(lang, s.label, s.labelEn)}</span>
                      <span className="opt-check-price">{t.free}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {cur === "topping" && (
            <div className="step-pad">
              <header className="step-head">
                <h2>{pick(lang, "토핑을 추가하시겠어요?", "Add toppings?")}</h2>
                <p>{pick(lang, "원하는 만큼 선택할 수 있어요 (선택 안 해도 돼요)", "Choose as many as you like (optional)")}</p>
              </header>
              <div className="opt-checkcol">
                {TOPPING_OPTIONS.map((tp) => {
                  const on = toppings.includes(tp.id);
                  return (
                    <button key={tp.id} className={`opt-check ${on ? "is-on" : ""}`} onClick={() => toggleTop(tp.id)}>
                      <span className="opt-check-box">{on ? "✓" : ""}</span>
                      <span className="opt-check-ico">{tp.emoji}</span>
                      <span className="opt-check-name">{pick(lang, tp.label, tp.labelEn)}</span>
                      <span className="opt-check-price">{tp.price > 0 ? `+${won(tp.price)}` : t.free}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {(cur === "side" || cur === "drink") && (() => {
            const opts = cur === "side" ? SET_SIDES : SET_DRINKS;
            const val = cur === "side" ? sideId : drinkId;
            const set = cur === "side" ? setSideId : setDrinkId;
            return (
              <div className="step-pad">
                <header className="step-head">
                  <h2>{cur === "side" ? pick(lang, "사이드를 골라 주세요", "Choose a side") : pick(lang, "음료를 골라 주세요", "Choose a drink")}</h2>
                  <p>{pick(lang, "1가지를 선택해 주세요", "Please choose one")}</p>
                </header>
                <div className="opt-checkcol">
                  {opts.map((o) => {
                    const on = val === o.id;
                    return (
                      <button key={o.id} className={`opt-check ${on ? "is-on" : ""}`} onClick={() => set(o.id)}>
                        <span className="opt-check-box">{on ? "✓" : ""}</span>
                        <img className="opt-check-photo" src={o.img} alt="" />
                        <span className="opt-check-name">{pick(lang, o.name, o.nameEn)}</span>
                        <span className="opt-check-price">{o.price > 0 ? `+${won(o.price)}` : t.free}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {cur === "qty" && (
            <div className="step-pad step-pad-center">
              <header className="step-head">
                <h2>{pick(lang, "몇 개 드릴까요?", "How many would you like?")}</h2>
                <p>{pick(lang, "＋ 또는 － 버튼을 눌러 수량을 정해 주세요", "Tap ＋ or － to set the quantity")}</p>
              </header>
              <div className="opt-qty">
                <button className="opt-qty-btn" onClick={() => setQty(Math.max(1, qty - 1))} disabled={qty <= 1}>－</button>
                <div className="opt-qty-num">{qty}{t.qtyUnit && <span>{t.qtyUnit}</span>}</div>
                <button className="opt-qty-btn" onClick={() => setQty(Math.min(20, qty + 1))}>＋</button>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="opt-foot">
        <div className="opt-foot-sum">
          <button className="big-btn big-btn-primary" onClick={onCancel}>{pick(lang, "취소", "Cancel")}</button>  <button className="big-btn big-btn-primary" onClick={goNext} disabled={!canNext}>
            {step + 1 >= total ? pick(lang, "장바구니에 담기", "Add to Cart") : pick(lang, "다음으로 →", "Next →")}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── CartScreen ───────────────────────────────────────────────────────────────

function CartScreen({ cart, dineType, onAddMore, onRemove, onQty, onPay }: {
  cart: CartLine[]; dineType: DineType;
  onAddMore: () => void; onRemove: (id: string) => void;
  onQty: (id: string, q: number) => void; onPay: () => void;
}) {
  const { lang, t, won } = useKioskText();
  const total = cart.reduce((a, c) => a + c.lineTotal, 0);
  const count = cart.reduce((a, c) => a + c.qty, 0);
  return (
    <div className="scr scr-cart">
      <div className="scr-title">
        <h1>{pick(lang, "주문 내역을 확인해주세요", "Please review your order")}</h1>
        <p>{pick(lang, "수량을 바꾸거나 메뉴를 뺄 수 있어요", "You can change quantities or remove items")}</p>
      </div>
      <div className="cart-mode">
        <span className="menu-mode-tag">{dineType === "dine-in" ? pick(lang, "🍽️ 매장식사", "🍽️ Dine In") : pick(lang, "🛍️ 포장 주문", "🛍️ Take Out")}</span>
      </div>
      <div className="cart-list">
        {cart.length === 0 && (
          <div className="cart-empty">
            <div className="cart-empty-ico">🛒</div>
            <div>{t.noItems}</div>
          </div>
        )}
        {cart.map((c) => (
          <div key={c.id} className="cart-row">
            <div className="cart-row-img">
              <img src={c.item.img} alt={pick(lang, c.item.name, c.item.nameEn)} />
            </div>
            <div className="cart-row-info">
              <div className="cart-row-name">
                {pick(lang, c.item.name, c.item.nameEn)}
                {c.isSet && <span className="cart-row-set">{t.set}</span>}
              </div>
              {(() => {
                const s = summarizeBurgerOptions(c.burgerOptions, c.isSet, c.side, c.drink, lang);
                return s ? <div className="cart-row-detail">{s}</div> : null;
              })()}
              <div className="cart-row-price">{won(c.unitPrice)} × {c.qty}</div>
            </div>
            <div className="cart-row-right">
              <div className="cart-row-qty">
                <button onClick={() => onQty(c.id, Math.max(1, c.qty - 1))}>－</button>
                <span>{c.qty}</span>
                <button onClick={() => onQty(c.id, c.qty + 1)}>＋</button>
              </div>
              <div className="cart-row-total">{won(c.lineTotal)}</div>
              <button className="cart-row-rm" onClick={() => onRemove(c.id)}>{pick(lang, "🗑 빼기", "🗑 Remove")}</button>
            </div>
          </div>
        ))}
      </div>
      <div className="cart-foot">
        <div className="cart-foot-sum">
          <div className="cart-foot-line"><span>{pick(lang, "주문 수량", "Items")}</span><b>{count}{t.qtyUnit}</b></div>
          <div className="cart-foot-line cart-foot-total"><span>{pick(lang, "총 결제금액", "Total")}</span><b>{won(total)}</b></div>
        </div>
        <div className="cart-foot-btns">
          <button className="big-btn big-btn-ghost" onClick={onAddMore}>{pick(lang, "＋ 메뉴 더 담기", "＋ Add More")}</button>
          <button className="big-btn big-btn-primary" onClick={onPay} disabled={cart.length === 0}>{pick(lang, "결제하기 ›", "Pay ›")}</button>
        </div>
      </div>
    </div>
  );
}

// ─── PayMethodScreen ──────────────────────────────────────────────────────────

function PayMethodScreen({ total, onPick }: { total: number; onPick: (m: PayMethod) => void; }) {
  const { lang, won } = useKioskText();
  return (
    <div className="scr scr-paymethod">
      <div className="scr-title">
        <h1>{pick(lang, "결제 방법을 골라주세요", "Choose a payment method")}</h1>
        <p>{pick(lang, "총 결제 금액:", "Total:")} <b className="pm-total">{won(total)}</b></p>
      </div>
      <div className="pm-cards">
        <button className="pm-card" onClick={() => onPick("card")}>
          <div className="pm-card-ico">💳</div>
          <div><div className="pm-card-title">{pick(lang, "신용/체크카드", "Credit/Debit Card")}</div><div className="pm-card-sub">{pick(lang, "화면 아래에 카드를 꽂아주세요", "Insert your card below the screen")}</div></div>
        </button>
        <button className="pm-card" onClick={() => onPick("mobile")}>
          <div className="pm-card-ico">📱</div>
          <div><div className="pm-card-title">{pick(lang, "모바일 페이", "Mobile Pay")}</div><div className="pm-card-sub">{pick(lang, "삼성페이 · 카카오페이 · 페이코", "Samsung Pay · Kakao Pay · PAYCO")}</div></div>
        </button>
        <button className="pm-card" onClick={() => onPick("cash")}>
          <div className="pm-card-ico">💵</div>
          <div><div className="pm-card-title">{pick(lang, "현금 결제", "Cash")}</div><div className="pm-card-sub">{pick(lang, "계산대에서 직원에게 결제", "Pay a staff member at the counter")}</div></div>
        </button>
      </div>
      <div className="pm-note">
        <span>💡</span> {lang === "en"
          ? <>Not sure? Tap <b>Call Staff</b> to get help</>
          : <>잘 모르시겠다면 <b>직원 호출</b>을 눌러 도움을 받으세요</>}
      </div>
    </div>
  );
}

// ─── PayProcessScreen ─────────────────────────────────────────────────────────

function PayProcessScreen({ method, total, onDone }: {
  method: PayMethod | null; total: number; onDone: () => void;
}) {
  const { lang, won } = useKioskText();
  const [phase, setPhase] = useState(0);
  useEffect(() => {
    const t1 = setTimeout(() => setPhase(1), 2400);
    const t2 = setTimeout(() => setPhase(2), 4200);
    const t3 = setTimeout(() => setPhase(3), 6000);
    const t4 = setTimeout(onDone, 7400);
    return () => [t1, t2, t3, t4].forEach(clearTimeout);
  }, [onDone]);

  const phases = lang === "en"
    ? (method === "card" ? ["Please insert your card", "Reading your card", "Approving your payment", "Payment complete!"]
      : method === "mobile" ? ["Please hold your phone near the reader", "Reading your phone", "Approving your payment", "Payment complete!"]
        : ["Please go to the counter", "A staff member is checking", "Approving your payment", "Payment complete!"])
    : (method === "card" ? ["카드를 꽂아주세요", "카드를 읽고 있어요", "결제를 승인 중이에요", "결제 완료!"]
      : method === "mobile" ? ["휴대폰을 대주세요", "휴대폰을 읽고 있어요", "결제를 승인 중이에요", "결제 완료!"]
        : ["계산대로 가주세요", "직원이 확인 중이에요", "결제를 승인 중이에요", "결제 완료!"]);

  return (
    <div className="scr scr-payproc">
      <div className="pp-amount">
        <div>{pick(lang, "결제 금액", "Amount")}</div>
        <b>{won(total)}</b>
      </div>
      <div className="pp-anim">
        {method === "card" ? (
          <div className={`pp-card pp-card-${phase}`}>
            <div className="pp-card-slot" />
            <div className="pp-card-card">
              <div className="pp-card-chip" />
              <div className="pp-card-num">**** **** **** ****</div>
            </div>
            {phase >= 2 && <div className="pp-check">✓</div>}
          </div>
        ) : method === "mobile" ? (
          <div className={`pp-phone pp-phone-${phase}`}>
            <div className="pp-phone-device">📱</div>
            <div className="pp-phone-wave" />
            {phase >= 2 && <div className="pp-check">✓</div>}
          </div>
        ) : (
          <div className="pp-cash">💵</div>
        )}
      </div>
      <div className="pp-status">
        <div className="pp-status-text">{phases[phase]}</div>
        <div className="pp-status-dots">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className={`pp-dot ${i <= phase ? "is-on" : ""}`} />
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── DoneScreen ───────────────────────────────────────────────────────────────

function DoneScreen({ orderNo, dineType, total, onRestart }: {
  orderNo: string; dineType: DineType; total: number; onRestart: () => void;
}) {
  const { lang, t, won } = useKioskText();
  const [count, setCount] = useState(15);
  useEffect(() => {
    if (count <= 0) { onRestart(); return; }
    const t = setTimeout(() => setCount((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [count, onRestart]);

  return (
    <div className="scr scr-done">
      <div className="done-check">
        <svg viewBox="0 0 100 100" width="100%" height="100%">
          <circle cx="50" cy="50" r="46" fill="none" stroke="#4A9D5E" strokeWidth="4" />
          <path d="M28 52 L44 68 L74 36" fill="none" stroke="#4A9D5E" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
      <h1 className="done-title">{pick(lang, "주문이 완료되었어요", "Your order is complete")}</h1>
      <p className="done-sub">
        {lang === "en"
          ? <>Please take your receipt<br />and wait at your seat</>
          : <>영수증을 가지고 자리에서<br />잠시만 기다려 주세요</>}
      </p>
      <div className="done-card">
        <div className="done-card-label">{pick(lang, "주문번호", "Order No.")}</div>
        <div className="done-card-no">{orderNo}</div>
        <div className="done-card-rows">
          <div><span>{pick(lang, "주문방식", "Order type")}</span><b>{dineType === "dine-in" ? t.dineIn : t.takeout}</b></div>
          <div><span>{pick(lang, "결제금액", "Amount paid")}</span><b>{won(total)}</b></div>
        </div>
      </div>
      <div className="done-foot">
        <div className="done-foot-msg">{pick(lang, "📋 주문번호 영수증이 나왔어요", "📋 Your order number receipt has been printed")}</div>
        <button className="big-btn big-btn-primary is-full" onClick={onRestart}>
          {t.ok} ({lang === "en" ? `${count}s` : `${count}초`})
        </button>
      </div>
    </div>
  );
}

// ─── 메인 컴포넌트 ─────────────────────────────────────────────────────────────

export default function LotteriaPage() {
  const navigate = useNavigate();
  const [fontScale, setFontScale] = useState(1);
  const [scene, setScene] = useState<Scene>("welcome");
  const [dineType, setDineType] = useState<DineType>(null);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [pickedItem, setPickedItem] = useState<MenuItem | null>(null);
  const [payMethod, setPayMethod] = useState<PayMethod | null>(null);
  const [orderNo, setOrderNo] = useState("");
  const [staffOpen, setStaffOpen] = useState(false);
  const [allergyItem, setAllergyItem] = useState<MenuItem | null>(null);
  const [idleWarnOpen, setIdleWarnOpen] = useState(false);
  const [idleCount, setIdleCount] = useState(WARN_MS / 1000);
  // 화면 언어. 첫 화면(환영 화면)에서만 바꿀 수 있고, 패스트푸드에 다시 들어오면 한국어로 시작한다
  const [lang, setLang] = useState<Lang>("ko");
  const t = TEXT[lang];

  const idleRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const warnRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const { toasts, push: toast } = useToast();

  const cartTotal = cart.reduce((a, c) => a + c.lineTotal, 0);

  const cycleFont = () => setFontScale((f) => f === 1 ? 1.15 : f === 1.15 ? 1.3 : 1);

  const restart = useCallback(() => {
    setScene("welcome"); setDineType(null); setCart([]);
    setPickedItem(null); setPayMethod(null); setOrderNo("");
    setIdleWarnOpen(false); setAllergyItem(null);
    navigate("/lotteria");
  }, [navigate]);

  const clearAll = useCallback(() => {
    if (idleRef.current) clearTimeout(idleRef.current);
    if (warnRef.current) clearTimeout(warnRef.current);
    if (tickRef.current) clearInterval(tickRef.current);
  }, []);

  const resetIdle = useCallback(() => {
    clearAll();
    if (idleWarnOpen) setIdleWarnOpen(false);
    if (scene === "welcome" || scene === "done" || scene === "payproc") return;
    idleRef.current = setTimeout(() => {
      setIdleCount(WARN_MS / 1000);
      setIdleWarnOpen(true);
      tickRef.current = setInterval(() => setIdleCount((c) => Math.max(0, c - 1)), 1000);
      warnRef.current = setTimeout(() => { clearAll(); restart(); }, WARN_MS);
    }, IDLE_MS);
  }, [scene, idleWarnOpen, restart, clearAll]);

  useEffect(() => { resetIdle(); return clearAll; }, [scene, resetIdle, clearAll]);

  useEffect(() => {
    const handler = () => { if (!idleWarnOpen) resetIdle(); };
    window.addEventListener("pointerdown", handler, true);
    window.addEventListener("keydown", handler, true);
    return () => {
      window.removeEventListener("pointerdown", handler, true);
      window.removeEventListener("keydown", handler, true);
    };
  }, [resetIdle, idleWarnOpen]);

  const backOf: Record<Scene, (() => void) | null> = useMemo(() => ({
    welcome: null,
    // 이용 방식은 첫 화면에서 고르므로 메뉴에서 뒤로 가면 첫 화면으로
    menu: () => setScene("welcome"),
    options: () => { setPickedItem(null); setScene("menu"); },
    cart: () => setScene("menu"),
    paymethod: () => setScene("cart"),
    payproc: () => setScene("paymethod"),
    done: null,
  }), []);

  const addToCart = (line: CartLine) => {
    setCart((c) => [...c, line]);
    setPickedItem(null);
    setScene("menu");
    toast(t.addedToast(pick(lang, line.item.name, line.item.nameEn)), { kind: "success" });
  };

  const handlePickMenu = (item: MenuItem) => {
    if (item.setPrice == null) {
      const line: CartLine = {
        id: `${item.id}-${Date.now()}`, item, isSet: false,
        burgerOptions: null, side: null, drink: null,
        qty: 1, unitPrice: item.price, lineTotal: item.price,
      };
      setCart((c) => [...c, line]);
      toast(t.addedToast(pick(lang, item.name, item.nameEn)), { kind: "success" });
      return;
    }
    setPickedItem(item);
    setScene("options");
  };

  const showHeader = scene !== "welcome";
  const showFooter = scene !== "payproc" && scene !== "done";

  return (
    <LangProvider value={lang}>
    <div className="bo-page" lang={lang} style={{ "--font-scale": fontScale } as React.CSSProperties}>
      <ToastStack toasts={toasts} />

      {showHeader && <StepHeader scene={scene} />}

      <div className={`kbody ${showHeader ? "has-head" : "no-head"}`}>
        {scene === "welcome" && (
          <WelcomeScreen onPick={(t) => { setDineType(t); setScene("menu"); }} onCycleFont={cycleFont} onLangChange={setLang} />
        )}
        {scene === "menu" && (
          <MenuScreen
            cart={cart} dineType={dineType}
            onAdd={handlePickMenu}
            onCartOpen={() => setScene("cart")}
            onShowAllergy={setAllergyItem}
          />
        )}
        {scene === "options" && (
          <OptionsScreen
            item={pickedItem}
            onCancel={() => { setPickedItem(null); setScene("menu"); }}
            onConfirm={addToCart}
          />
        )}
        {scene === "cart" && (
          <CartScreen
            cart={cart} dineType={dineType}
            onAddMore={() => setScene("menu")}
            onRemove={(id) => setCart((c) => c.filter((x) => x.id !== id))}
            onQty={(id, q) => setCart((c) => c.map((x) => x.id === id ? { ...x, qty: q, lineTotal: x.unitPrice * q } : x))}
            onPay={() => setScene("paymethod")}
          />
        )}
        {scene === "paymethod" && (
          <PayMethodScreen
            total={cartTotal}
            onPick={(m) => { setPayMethod(m); setScene("payproc"); }}
          />
        )}
        {scene === "payproc" && (
          <PayProcessScreen
            method={payMethod} total={cartTotal}
            onDone={() => { setOrderNo(String(Math.floor(Math.random() * 900) + 100)); setScene("done"); }}
          />
        )}
        {scene === "done" && (
          <DoneScreen orderNo={orderNo} dineType={dineType} total={cartTotal} onRestart={restart} />
        )}
      </div>

      {showFooter && (
        <AccessFooter
          onBack={backOf[scene]}
          onHome={() => { }}
          fontScale={fontScale}
          onCycleFont={cycleFont}
          onCallStaff={() => { setStaffOpen(true); toast(t.staffToast, { kind: "success", duration: 5000 }); }}
        />
      )}

      <StaffCallModal open={staffOpen} onClose={() => setStaffOpen(false)} />
      <AllergyBottomSheet item={allergyItem} onClose={() => setAllergyItem(null)} />
      <IdleWarningModal
        open={idleWarnOpen}
        secondsLeft={idleCount}
        onContinue={() => { setIdleWarnOpen(false); resetIdle(); }}
        onReset={() => { setIdleWarnOpen(false); restart(); }}
      />
    </div>
    </LangProvider>
  );
}

import { Fragment, useState, useEffect, useMemo, useCallback, useRef } from "react";
import { useNavigate } from "react-router";
import { ShoppingBag, UtensilsCrossed } from "lucide-react";
import { LanguageToggle, useI18n, formatClock, formatTime12, type I18nApi, type MessageKey } from "../i18n";
import { TextSizeStateLabel, useRegisterInlineTextSizeControl, useTextSize, useTextSizeCycleButton } from "../settings";
import "./BurgerOne.css";

// ─── 타입 ─────────────────────────────────────────────────────────────────────

type Scene =
  | "welcome" | "menu" | "options"
  | "cart" | "paymethod" | "payproc" | "done";
type DineType = "dine-in" | "takeout" | null;
type PayMethod = "card" | "mobile" | "cash";

// 화면에 보이는 이름·설명은 데이터에 두지 않는다. 데이터 ID로 번역 키를 만들어 현재 언어로 그린다
// (예: fastfood.items.b1.name). 문구는 src/app/i18n/messages/fastfood.ts 에 있다.
interface AllergenDef { id: string; color: string; }
interface MenuItem {
  id: string;
  price: number; setPrice?: number;
  img: string; color: string;
  popular?: boolean;
  allergens: string[];
}
interface SetOption { id: string; price: number; img: string; }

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
  gluten: { id: "gluten", color: "#C9740B" },
  dairy: { id: "dairy", color: "#5A82C9" },
  nuts: { id: "nuts", color: "#7A4A1F" },
  egg: { id: "egg", color: "#D6A22B" },
  shrimp: { id: "shrimp", color: "#E07B5C" },
  soy: { id: "soy", color: "#7A9D3E" },
};

const MENU: Record<string, MenuItem[]> = {
  burger: [
    { id: "b1", price: 5500, setPrice: 7600, img: "/images/fastfood/bulgogi-burger.jpg", color: "#FFE4D6", popular: true, allergens: ["gluten", "soy"] },
    { id: "b2", price: 5800, setPrice: 7900, img: "/images/fastfood/cheese-burger.jpg", color: "#FFF1C4", allergens: ["gluten", "dairy"] },
    { id: "b3", price: 6200, setPrice: 8300, img: "/images/fastfood/shrimp-burger.jpg", color: "#FFD9C2", allergens: ["gluten", "shrimp", "egg"] },
    { id: "b4", price: 5900, setPrice: 8000, img: "/images/fastfood/chicken-burger.jpg", color: "#FFEBC2", allergens: ["gluten", "egg"] },
    { id: "b5", price: 7200, setPrice: 9300, img: "/images/fastfood/big-one-burger.jpg", color: "#FFD2B8", popular: true, allergens: ["gluten", "dairy", "soy"] },
    { id: "b6", price: 5400, setPrice: 7500, img: "/images/fastfood/sprout-veggie-burger.jpg", color: "#E4F0D0", allergens: ["gluten", "soy"] },
  ],
  side: [
    { id: "s1", price: 2500, img: "/images/fastfood/french-fries.jpg", color: "#FFEBC2", allergens: [] },
    { id: "s2", price: 3200, img: "/images/fastfood/cheese-sticks.jpg", color: "#FFF1C4", allergens: ["gluten", "dairy"] },
    { id: "s3", price: 3500, img: "/images/fastfood/chicken-nuggets.jpg", color: "#FFE4D6", allergens: ["gluten", "egg"] },
    { id: "s4", price: 2800, img: "/images/fastfood/onion-rings.jpg", color: "#FFEBC2", allergens: ["gluten"] },
    { id: "s5", price: 2800, img: "/images/fastfood/sweet-potato-fries.jpg", color: "#FFD9C2", allergens: [] },
  ],
  drink: [
    { id: "d1", price: 2200, img: "/images/fastfood/cola.jpg", color: "#E8DCD0", allergens: [] },
    { id: "d2", price: 2200, img: "/images/fastfood/cider.jpg", color: "#DCE8DC", allergens: [] },
    { id: "d3", price: 2500, img: "/images/menu/americano.jpg", color: "#E8DCD0", allergens: [] },
    { id: "d4", price: 2800, img: "/images/fastfood/orange-juice.jpg", color: "#FFE4D6", allergens: [] },
    { id: "d5", price: 3000, img: "/images/menu/cafe-latte.jpg", color: "#F0E2CC", allergens: ["dairy"] },
    { id: "d6", price: 1500, img: "/images/fastfood/barley-tea.jpg", color: "#E8DCC0", allergens: [] },
  ],
  dessert: [
    { id: "ds1", price: 1500, img: "/images/fastfood/ice-cream.jpg", color: "#FFF1E5", allergens: ["dairy"] },
    { id: "ds2", price: 5500, img: "/images/fastfood/patbingsu.jpg", color: "#FFE4D6", allergens: ["dairy"] },
    { id: "ds3", price: 2000, img: "/images/fastfood/choco-pie.jpg", color: "#E8DCD0", allergens: ["gluten", "dairy", "nuts"] },
    { id: "ds4", price: 2500, img: "/images/fastfood/hodu-gwaja.jpg", color: "#FFE4D6", allergens: ["gluten", "dairy", "nuts", "egg"] },
    { id: "ds5", price: 2000, img: "/images/fastfood/bungeoppang.jpg", color: "#FFF1C4", allergens: ["gluten"] },
  ],
};

const CATEGORIES = [
  { id: "burger", img: "/images/fastfood/cheese-burger.jpg" },
  { id: "side", img: "/images/fastfood/french-fries.jpg" },
  { id: "drink", img: "/images/fastfood/cola.jpg" },
  { id: "dessert", img: "/images/fastfood/ice-cream.jpg" },
];

const SET_SIDES: SetOption[] = [
  { id: "fry-m", price: 0, img: "/images/fastfood/french-fries.jpg" },
  { id: "fry-l", price: 700, img: "/images/fastfood/french-fries-large.jpg" },
  { id: "ring", price: 500, img: "/images/fastfood/onion-rings.jpg" },
  { id: "nug", price: 800, img: "/images/fastfood/chicken-nuggets.jpg" },
];

const SET_DRINKS: SetOption[] = [
  { id: "sd1", price: 0, img: "/images/fastfood/cola.jpg" },
  { id: "sd2", price: 0, img: "/images/fastfood/cider.jpg" },
  { id: "sd3", price: 300, img: "/images/menu/americano.jpg" },
  { id: "sd4", price: 500, img: "/images/fastfood/orange-juice.jpg" },
];

const PATTY_OPTIONS: { id: number; label: MessageKey; note: MessageKey; price: number; emoji: string }[] = [
  { id: 1, label: "fastfood.options.patty.p1.label", note: "fastfood.options.patty.p1.note", price: 0, emoji: "🍖" },
  { id: 2, label: "fastfood.options.patty.p2.label", note: "fastfood.options.patty.p2.note", price: 1000, emoji: "🍖🍖" },
];
const SAUCE_OPTIONS = [
  { id: "ketchup", price: 0, emoji: "🍅", isExclusive: false },
  { id: "mustard", price: 0, emoji: "🌭", isExclusive: false },
  { id: "special", price: 0, emoji: "✨", isExclusive: false },
  { id: "none", price: 0, emoji: "🚫", isExclusive: true },
];
const TOPPING_OPTIONS = [
  { id: "cheese", price: 500, emoji: "🧀" },
  { id: "bacon", price: 800, emoji: "🥓" },
  { id: "veggie", price: 0, emoji: "🥬" },
  { id: "no-pickle", price: 0, emoji: "🥒" },
];

const KIOSK_STEPS = ["dine", "menu", "cart", "pay", "done"] as const;

const IDLE_MS = 60000;
const WARN_MS = 30000;

// 결제 진행 화면의 단계별 안내 (결제 수단마다 앞의 두 단계만 다르다)
const PAY_PHASES: Record<PayMethod, MessageKey[]> = {
  card: ["fastfood.payproc.card.start", "fastfood.payproc.card.reading", "fastfood.payproc.approving", "fastfood.payproc.complete"],
  mobile: ["fastfood.payproc.mobile.start", "fastfood.payproc.mobile.reading", "fastfood.payproc.approving", "fastfood.payproc.complete"],
  cash: ["fastfood.payproc.cash.start", "fastfood.payproc.cash.reading", "fastfood.payproc.approving", "fastfood.payproc.complete"],
};

function summarizeBurgerOptions(
  opts: BurgerOpts | null, isSet: boolean, side: SetOption | null, drink: SetOption | null,
  { t, tx }: Pick<I18nApi, "t" | "tx">,
) {
  const setVars = side && drink
    ? { side: tx(`fastfood.setSides.${side.id}`), drink: tx(`fastfood.setDrinks.${drink.id}`) }
    : null;
  if (!opts) return isSet && setVars ? t("fastfood.cart.setSummary", setVars) : "";
  const parts: string[] = [];
  if (opts.pattyCount === 2) parts.push(t("fastfood.cart.twoPatties"));
  const sauces = opts.sauces.filter((id) => SAUCE_OPTIONS.some((o) => o.id === id)).map((id) => tx(`fastfood.sauces.${id}`)).join("·");
  if (sauces) parts.push(sauces);
  const tops = opts.toppings.filter((id) => TOPPING_OPTIONS.some((o) => o.id === id)).map((id) => tx(`fastfood.toppings.${id}`)).join("·");
  if (tops) parts.push(tops);
  if (isSet && setVars) parts.push(t("fastfood.cart.setSummaryInline", setVars));
  return parts.join(" · ");
}

/** 번역문 안의 <b>…</b>는 굵은 글씨로, 줄바꿈(\n)은 <br>로 그린다 (문장을 조각내지 않고 통째로 번역하기 위함) */
function Rich({ text, bClass }: { text: string; bClass?: string }) {
  return (
    <>
      {text.split(/(<b>.*?<\/b>|\n)/).map((part, i) => {
        if (part === "\n") return <br key={i} />;
        if (part.startsWith("<b>")) return <b key={i} className={bClass}>{part.slice(3, -4)}</b>;
        return <Fragment key={i}>{part}</Fragment>;
      })}
    </>
  );
}

// ─── Toast ────────────────────────────────────────────────────────────────────

// 토스트는 번역된 문장이 아니라 키(+메뉴 이름 키)를 저장해, 떠 있는 동안 언어를 바꿔도 현재 언어로 보인다
interface ToastItem { id: number; msgKey: MessageKey; nameKey?: string; kind: string; }

function ToastStack({ toasts }: { toasts: ToastItem[] }) {
  const { t, tx } = useI18n();
  return (
    <div className="toast-stack">
      {toasts.map((x) => (
        <div key={x.id} className={`toast toast-${x.kind}`}>
          <span className="toast-ico">{x.kind === "success" ? "✓" : x.kind === "warn" ? "⚠" : "ℹ"}</span>
          <span className="toast-msg">{t(x.msgKey, x.nameKey ? { name: tx(x.nameKey) } : undefined)}</span>
        </div>
      ))}
    </div>
  );
}

function useToast() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const push = useCallback((msgKey: MessageKey, opts: { kind?: string; duration?: number; nameKey?: string } = {}) => {
    const id = Date.now() + Math.random();
    const duration = opts.duration ?? 2800;
    setToasts((cur) => [...cur, { id, msgKey, nameKey: opts.nameKey, kind: opts.kind ?? "info" }]);
    setTimeout(() => setToasts((cur) => cur.filter((x) => x.id !== id)), duration);
  }, []);
  return { toasts, push };
}

// ─── StepHeader ───────────────────────────────────────────────────────────────

function StepHeader({ scene }: { scene: Scene }) {
  const { t } = useI18n();
  const sceneToStep = (s: Scene): (typeof KIOSK_STEPS)[number] => {
    if (s === "welcome") return "dine";
    if (s === "menu" || s === "options") return "menu";
    if (s === "cart") return "cart";
    if (s === "paymethod" || s === "payproc") return "pay";
    return "done";
  };
  const cur = sceneToStep(scene);
  const idx = KIOSK_STEPS.indexOf(cur);
  return (
    <header className="khead">
      <ol className="kstep">
        {KIOSK_STEPS.map((s, i) => {
          const state = i < idx ? "done" : i === idx ? "now" : "todo";
          return (
            <li key={s} className={`kstep-item kstep-${state}`}>
              <span className="kstep-num">{i < idx ? "✓" : i + 1}</span>
              <span className="kstep-label">{t(`fastfood.steps.${s}`)}</span>
              {i < KIOSK_STEPS.length - 1 && <span className="kstep-line" />}
            </li>
          );
        })}
      </ol>
    </header>
  );
}

// ─── AccessFooter ─────────────────────────────────────────────────────────────

// 하단 바의 [글자 크기] 버튼은 누를 때마다 앱 공통 글자 크기를 한 단계씩 바꾼다(보통 → 크게 → 매우 크게 → 보통).
// 이 하단 바가 있는 동안은 공통 상단 바의 글자 크기 버튼을 숨겨, 한 화면에 글자 크기 버튼이 하나만 보이게 한다.
// (하단 바가 없는 결제 진행·완료 화면에서는 상단 바의 버튼이 다시 보인다.)
function AccessFooter({
  onBack, onHome, onCallStaff,
}: {
  onBack?: (() => void) | null;
  onHome: () => void;
  onCallStaff: () => void;
}) {
  const { t } = useI18n();
  const { buttonProps, a11y } = useTextSizeCycleButton();
  useRegisterInlineTextSizeControl();
  return (
    <footer className="kfoot">
      <button className="kfoot-btn kfoot-btn-back" onClick={onBack ?? undefined} disabled={!onBack}>
        <span className="kfoot-ico">←</span>
        <span>{t("common.back")}</span>
      </button>
      <button className="kfoot-btn" onClick={onCallStaff}>
        <span className="kfoot-ico">🔔</span>
        <span>{t("fastfood.footer.callStaff")}</span>
      </button>
      <button {...buttonProps} className="kfoot-btn kfoot-btn-font">
        <span className="kfoot-ico kfoot-ico-font" aria-hidden="true"><b>{t("fastfood.footer.fontGlyph")}</b></span>
        <span aria-hidden="true">{t("fastfood.footer.textSize")}<br /><small><TextSizeStateLabel /></small></span>
      </button>
      {a11y}

    </footer>
  );
}

// ─── StaffCallModal ───────────────────────────────────────────────────────────

function StaffCallModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useI18n();
  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(onClose, 3500);
    return () => clearTimeout(timer);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="kmodal-bg">
      <div className="kmodal">
        <div className="kmodal-ico">🔔</div>
        <h2>{t("fastfood.staff.title")}</h2>
        <p><Rich text={t("fastfood.staff.body")} /></p>
        <button className="big-btn big-btn-primary is-full" onClick={onClose}>{t("common.confirm")}</button>
      </div>
    </div>
  );
}

// ─── IdleWarningModal ─────────────────────────────────────────────────────────

function IdleWarningModal({
  open, secondsLeft, onContinue, onReset,
}: { open: boolean; secondsLeft: number; onContinue: () => void; onReset: () => void; }) {
  const { t } = useI18n();
  if (!open) return null;
  return (
    <div className="kmodal-bg">
      <div className="kmodal kmodal-idle">
        <div className="kmodal-ico kmodal-ico-warn">⏰</div>
        <h2>{t("fastfood.idle.title")}</h2>
        <p><Rich text={t("fastfood.idle.body", { seconds: secondsLeft })} bClass="kmodal-count" /></p>
        <div className="kmodal-btns">
          <button className="big-btn big-btn-ghost" onClick={onReset}>{t("fastfood.idle.restart")}</button>
          <button className="big-btn big-btn-success" onClick={onContinue}>{t("fastfood.idle.continue")}</button>
        </div>
      </div>
    </div>
  );
}

// ─── AllergyBottomSheet ───────────────────────────────────────────────────────

function AllergyBottomSheet({ item, onClose }: { item: MenuItem | null; onClose: () => void; }) {
  const { t, tx } = useI18n();
  if (!item) return null;
  const list = item.allergens.map((id) => ALLERGENS[id]).filter(Boolean);
  const name = tx(`fastfood.items.${item.id}.name`);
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
            <p>{t("fastfood.allergy.check")}</p>
          </div>
        </div>
        {list.length === 0 ? (
          <div className="bsheet-empty">
            <div className="bsheet-empty-ico">✓</div>
            <p>{t("fastfood.allergy.none")}</p>
            <small>{t("fastfood.allergy.disclaimer")}</small>
          </div>
        ) : (
          <ul className="bsheet-list">
            {list.map((a) => (
              <li key={a.id} className="bsheet-row">
                <span className="bsheet-row-tag" style={{ background: a.color }}>{tx(`fastfood.allergens.${a.id}.short`)}</span>
                <div className="bsheet-row-info">
                  <div className="bsheet-row-name">{tx(`fastfood.allergens.${a.id}.label`)}</div>
                  <div className="bsheet-row-desc">{tx(`fastfood.allergens.${a.id}.info`)}</div>
                </div>
              </li>
            ))}
          </ul>
        )}
        <div className="bsheet-foot">
          <button className="big-btn big-btn-primary is-full" onClick={onClose}>{t("common.confirm")}</button>
        </div>
      </div>
    </div>
  );
}

// ─── WelcomeScreen ────────────────────────────────────────────────────────────

// 첫 화면에서 바로 고르는 이용 방식. 고르면 메뉴 화면으로 넘어간다
const DINE_CHOICES: { type: "dine-in" | "takeout"; label: MessageKey; sub: MessageKey; icon: typeof UtensilsCrossed }[] = [
  { type: "dine-in", label: "fastfood.welcome.dineIn.label", sub: "fastfood.welcome.dineIn.sub", icon: UtensilsCrossed },
  { type: "takeout", label: "fastfood.welcome.takeout.label", sub: "fastfood.welcome.takeout.sub", icon: ShoppingBag },
];

function WelcomeScreen({ onPick }: {
  onPick: (t: "dine-in" | "takeout") => void;
}) {
  const { t, lang } = useI18n();
  const { scale } = useTextSize();
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);
  // 한국어는 기존과 같은 24시간제, 그 밖의 언어는 그 언어의 오전/오후 표기
  const clock = lang === "ko" ? formatClock(now) : formatTime12(now, lang);
  // 네 언어 선택기는 폭이 넓다. 한국어·기본 글자 크기에서만 시계와 한 줄에 두고,
  // 시계가 길어지는 경우(다른 언어의 오전/오후 표기, 큰 글씨)에는 선택기를 아랫줄 가운데로 내린다.
  // 글자 크기 버튼은 이 화면에도 하단 바에 있으므로(모든 화면에서 같은 자리) 위쪽에는 두지 않는다.
  const stackTop = lang !== "ko" || scale > 1;
  return (
    <div className="scr scr-welcome">
      <div className={`welcome-top${stackTop ? " welcome-top--stack" : ""}`}>
        <div className="welcome-clock">{clock}</div>
        {/* 첫 화면의 언어 선택기. 이 선택기가 있는 동안 공통 상단 바의 언어 버튼은 숨겨진다 */}
        <div className="welcome-lang">
          <LanguageToggle accent="#E85D2C" accentInk="#ffffff" />
        </div>
      </div>
      {/* 가운데는 배경 사진이 보이는 빈 공간. 이용 방식 버튼을 화면 아래로 밀어 둔다 */}
      <div className="welcome-hero" />
      <div className="welcome-dine" role="group" aria-label={t("fastfood.welcome.dineGroup")}>
        {DINE_CHOICES.map((c) => {
          const Icon = c.icon;
          return (
            <button key={c.type} type="button" className={`welcome-dine-btn welcome-dine-btn--${c.type}`} onClick={() => onPick(c.type)}>
              <span className="welcome-dine-icon" aria-hidden="true"><Icon size={60} strokeWidth={2.25} /></span>
              <span className="welcome-dine-text">
                <span className="welcome-dine-label">{t(c.label)}</span>
                <span className="welcome-dine-sub">{t(c.sub)}</span>
              </span>
            </button>
          );
        })}
      </div>
      <div className="welcome-help">
        <span className="welcome-help-ico">💬</span>
        <Rich text={t("fastfood.welcome.help")} />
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
  const { t, tx, tn, won } = useI18n();
  const [cat, setCat] = useState("burger");
  const items = MENU[cat] ?? [];
  const cartCount = cart.reduce((a, c) => a + c.qty, 0);
  const cartTotal = cart.reduce((a, c) => a + c.lineTotal, 0);

  return (
    <div className="scr scr-menu">
      <div className="menu-mode">
        <span className="menu-mode-tag">{dineType === "dine-in" ? t("fastfood.mode.dineInTag") : t("fastfood.mode.takeoutTag")}</span>
        <span className="menu-mode-hint">{t("fastfood.menu.hint")}</span>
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
              <span className="menu-cat-label">{tx(`fastfood.categories.${c.id}`)}</span>
            </button>
          ))}
        </nav>
        <div className="menu-grid">
          {items.map((it) => {
            const inCart = cart.filter((c) => c.item.id === it.id).reduce((a, c) => a + c.qty, 0);
            const allergens = it.allergens.map((id) => ALLERGENS[id]).filter(Boolean);
            const name = tx(`fastfood.items.${it.id}.name`);
            return (
              <div key={it.id} className="menu-card" style={{ "--tile": it.color } as React.CSSProperties}>
                {it.popular && <span className="menu-card-tag">{t("fastfood.menu.popular")}</span>}
                {inCart > 0 && <span className="menu-card-count">{t("fastfood.menu.addedCount", { count: inCart })}</span>}
                <button className="menu-card-main" onClick={() => onAdd(it)}>
                  <div className="menu-card-img">
                    <img className="menu-card-photo" src={it.img} alt={name} />
                  </div>
                  <div className="menu-card-info">
                    <div className="menu-card-name">{name}</div>
                    <div className="menu-card-desc">{tx(`fastfood.items.${it.id}.desc`)}</div>
                    <div className="menu-card-price">{won(it.price)}</div>
                  </div>
                  <div className="menu-card-add">{t("fastfood.menu.add")}</div>
                </button>
                {allergens.length > 0 && (
                  <button
                    className="menu-card-allergy"
                    onClick={(e) => { e.stopPropagation(); onShowAllergy(it); }}
                  >
                    {allergens.slice(0, 3).map((a) => (
                      <span key={a.id} className="menu-card-aller-dot" style={{ background: a.color }}>{tx(`fastfood.allergens.${a.id}.short`)}</span>
                    ))}
                    <span className="menu-card-aller-label">{t("fastfood.allergy.button")}</span>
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
            <span className="menu-cartbar-empty">{t("fastfood.menu.empty")}</span>
          ) : (
            <span><Rich text={tn("fastfood.menu.summary", cartCount, { total: won(cartTotal) })} /></span>
          )}
        </div>
        {cartCount > 0 && <span className="menu-cartbar-go">{t("fastfood.menu.review")}</span>}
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
  const { t, tx, won } = useI18n();
  const isBurger = item?.setPrice != null;
  const [step, setStep] = useState(0);
  const [setType, setSetType] = useState<"single" | "set" | null>(null);
  const [pattyCount, setPattyCount] = useState(1);
  const [sauces, setSauces] = useState<string[]>(["special"]);
  const [toppings, setToppings] = useState<string[]>([]);
  const [sideId, setSideId] = useState(SET_SIDES[0].id);
  const [drinkId, setDrinkId] = useState(SET_DRINKS[0].id);
  const [qty, setQty] = useState(1);
  // 같은 토스트 목록에 넣고 그려야 소스 개수 제한 안내가 실제로 보인다
  const { toasts, push: toast } = useToast();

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
  const topAdd = toppings.reduce((a, id) => a + (TOPPING_OPTIONS.find((o) => o.id === id)?.price ?? 0), 0);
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
    if (without.length >= 2) { toast("fastfood.options.sauce.limitToast", { kind: "warn" }); return; }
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
  const itemName = tx(`fastfood.items.${item.id}.name`);
  const qtyUnit = t("fastfood.options.qty.unit");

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
            <span className="opt-head-steplabel">{tx(`fastfood.options.stepLabels.${cur}`)}</span>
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
                <h2>{t("fastfood.options.setType.title")}</h2>
                <p>{t("fastfood.options.setType.desc")}</p>
              </header>
              <div className="opt-pickrow">
                {(["single", "set"] as const).map((kind) => (
                  <button key={kind} className={`opt-pick ${setType === kind ? "is-on" : ""}`} onClick={() => setSetType(kind)}>
                    <span className="opt-pick-photos">
                      {(kind === "set" ? [item.img, SET_SIDES[0].img, SET_DRINKS[0].img] : [item.img]).map((src) => (
                        <img key={src} src={src} alt="" />
                      ))}
                    </span>
                    <div className="opt-pick-name">{kind === "set" ? t("fastfood.options.setType.set") : t("fastfood.options.setType.single")}</div>
                    <div className="opt-pick-price">
                      {kind === "set" ? <>{won(item.setPrice!)} <small>(+{won(item.setPrice! - item.price)})</small></> : won(item.price)}
                    </div>
                    {kind === "set" && <div className="opt-pick-note">{t("fastfood.options.setType.setNote")}</div>}
                    {setType === kind && <span className="opt-pick-check">✓</span>}
                  </button>
                ))}
              </div>
            </div>
          )}

          {cur === "patty" && (
            <div className="step-pad">
              <header className="step-head">
                <h2>{t("fastfood.options.patty.title")}</h2>
                <p>{t("fastfood.options.patty.desc")}</p>
              </header>
              <div className="opt-pickrow">
                {PATTY_OPTIONS.map((p) => (
                  <button key={p.id} className={`opt-pick ${pattyCount === p.id ? "is-on" : ""}`} onClick={() => setPattyCount(p.id)}>
                    <span className="opt-pick-ico">{p.emoji}</span>
                    <div className="opt-pick-name">{t(p.label)}</div>
                    <div className="opt-pick-price">{p.price > 0 ? `+${won(p.price)}` : t("fastfood.options.patty.noExtra")}</div>
                    <div className="opt-pick-note">{t(p.note)}</div>
                    {pattyCount === p.id && <span className="opt-pick-check">✓</span>}
                  </button>
                ))}
              </div>
            </div>
          )}

          {cur === "sauce" && (
            <div className="step-pad">
              <header className="step-head">
                <h2>{t("fastfood.options.sauce.title")}</h2>
                <p>{t("fastfood.options.sauce.desc")}</p>
              </header>
              <div className="opt-checkcol">
                {SAUCE_OPTIONS.map((s) => {
                  const on = sauces.includes(s.id);
                  return (
                    <button key={s.id} className={`opt-check ${on ? "is-on" : ""}`} onClick={() => toggleSauce(s.id)}>
                      <span className="opt-check-box">{on ? "✓" : ""}</span>
                      <span className="opt-check-ico">{s.emoji}</span>
                      <span className="opt-check-name">{tx(`fastfood.sauces.${s.id}`)}</span>
                      <span className="opt-check-price">{t("fastfood.options.free")}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {cur === "topping" && (
            <div className="step-pad">
              <header className="step-head">
                <h2>{t("fastfood.options.topping.title")}</h2>
                <p>{t("fastfood.options.topping.desc")}</p>
              </header>
              <div className="opt-checkcol">
                {TOPPING_OPTIONS.map((tp) => {
                  const on = toppings.includes(tp.id);
                  return (
                    <button key={tp.id} className={`opt-check ${on ? "is-on" : ""}`} onClick={() => toggleTop(tp.id)}>
                      <span className="opt-check-box">{on ? "✓" : ""}</span>
                      <span className="opt-check-ico">{tp.emoji}</span>
                      <span className="opt-check-name">{tx(`fastfood.toppings.${tp.id}`)}</span>
                      <span className="opt-check-price">{tp.price > 0 ? `+${won(tp.price)}` : t("fastfood.options.free")}</span>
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
            const nameNs = cur === "side" ? "fastfood.setSides" : "fastfood.setDrinks";
            return (
              <div className="step-pad">
                <header className="step-head">
                  <h2>{cur === "side" ? t("fastfood.options.side.title") : t("fastfood.options.drink.title")}</h2>
                  <p>{t("fastfood.options.chooseOne")}</p>
                </header>
                <div className="opt-checkcol">
                  {opts.map((o) => {
                    const on = val === o.id;
                    return (
                      <button key={o.id} className={`opt-check ${on ? "is-on" : ""}`} onClick={() => set(o.id)}>
                        <span className="opt-check-box">{on ? "✓" : ""}</span>
                        <img className="opt-check-photo" src={o.img} alt="" />
                        <span className="opt-check-name">{tx(`${nameNs}.${o.id}`)}</span>
                        <span className="opt-check-price">{o.price > 0 ? `+${won(o.price)}` : t("fastfood.options.free")}</span>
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
                <h2>{t("fastfood.options.qty.title")}</h2>
                <p>{t("fastfood.options.qty.desc")}</p>
              </header>
              <div className="opt-qty">
                <button className="opt-qty-btn" onClick={() => setQty(Math.max(1, qty - 1))} disabled={qty <= 1}>－</button>
                <div className="opt-qty-num">{qty}{qtyUnit && <span>{qtyUnit}</span>}</div>
                <button className="opt-qty-btn" onClick={() => setQty(Math.min(20, qty + 1))}>＋</button>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="opt-foot">
        <div className="opt-foot-sum">
          <button className="big-btn big-btn-primary" onClick={onCancel}>{t("common.cancel")}</button>  <button className="big-btn big-btn-primary" onClick={goNext} disabled={!canNext}>
            {step + 1 >= total ? t("fastfood.options.addToCart") : t("fastfood.options.next")}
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
  const i18n = useI18n();
  const { t, tx, won } = i18n;
  const total = cart.reduce((a, c) => a + c.lineTotal, 0);
  const count = cart.reduce((a, c) => a + c.qty, 0);
  return (
    <div className="scr scr-cart">
      <div className="scr-title">
        <h1>{t("fastfood.cart.title")}</h1>
        <p>{t("fastfood.cart.desc")}</p>
      </div>
      <div className="cart-mode">
        <span className="menu-mode-tag">{dineType === "dine-in" ? t("fastfood.mode.dineInTag") : t("fastfood.mode.takeoutTagCart")}</span>
      </div>
      <div className="cart-list">
        {cart.length === 0 && (
          <div className="cart-empty">
            <div className="cart-empty-ico">🛒</div>
            <div>{t("fastfood.menu.empty")}</div>
          </div>
        )}
        {cart.map((c) => {
          const name = tx(`fastfood.items.${c.item.id}.name`);
          // 옵션 요약은 저장해 두지 않고 그릴 때마다 현재 언어로 만든다
          const summary = summarizeBurgerOptions(c.burgerOptions, c.isSet, c.side, c.drink, i18n);
          return (
            <div key={c.id} className="cart-row">
              <div className="cart-row-img">
                <img src={c.item.img} alt={name} />
              </div>
              <div className="cart-row-info">
                <div className="cart-row-name">
                  {name}
                  {c.isSet && <span className="cart-row-set">{t("fastfood.cart.set")}</span>}
                </div>
                {summary ? <div className="cart-row-detail">{summary}</div> : null}
                <div className="cart-row-price">{won(c.unitPrice)} × {c.qty}</div>
              </div>
              <div className="cart-row-right">
                <div className="cart-row-qty">
                  <button onClick={() => onQty(c.id, Math.max(1, c.qty - 1))}>－</button>
                  <span>{c.qty}</span>
                  <button onClick={() => onQty(c.id, c.qty + 1)}>＋</button>
                </div>
                <div className="cart-row-total">{won(c.lineTotal)}</div>
                <button className="cart-row-rm" onClick={() => onRemove(c.id)}>{t("fastfood.cart.remove")}</button>
              </div>
            </div>
          );
        })}
      </div>
      <div className="cart-foot">
        <div className="cart-foot-sum">
          <div className="cart-foot-line"><span>{t("fastfood.cart.count")}</span><b>{t("fastfood.cart.countValue", { count })}</b></div>
          <div className="cart-foot-line cart-foot-total"><span>{t("fastfood.cart.total")}</span><b>{won(total)}</b></div>
        </div>
        <div className="cart-foot-btns">
          <button className="big-btn big-btn-ghost" onClick={onAddMore}>{t("fastfood.cart.addMore")}</button>
          <button className="big-btn big-btn-primary" onClick={onPay} disabled={cart.length === 0}>{t("fastfood.cart.pay")}</button>
        </div>
      </div>
    </div>
  );
}

// ─── PayMethodScreen ──────────────────────────────────────────────────────────

function PayMethodScreen({ total, onPick }: { total: number; onPick: (m: PayMethod) => void; }) {
  const { t, won } = useI18n();
  return (
    <div className="scr scr-paymethod">
      <div className="scr-title">
        <h1>{t("fastfood.pay.title")}</h1>
        <p><Rich text={t("fastfood.pay.total", { total: won(total) })} bClass="pm-total" /></p>
      </div>
      <div className="pm-cards">
        <button className="pm-card" onClick={() => onPick("card")}>
          <div className="pm-card-ico">💳</div>
          <div><div className="pm-card-title">{t("fastfood.pay.card.title")}</div><div className="pm-card-sub">{t("fastfood.pay.card.sub")}</div></div>
        </button>
        <button className="pm-card" onClick={() => onPick("mobile")}>
          <div className="pm-card-ico">📱</div>
          <div><div className="pm-card-title">{t("fastfood.pay.mobile.title")}</div><div className="pm-card-sub">{t("fastfood.pay.mobile.sub")}</div></div>
        </button>
        <button className="pm-card" onClick={() => onPick("cash")}>
          <div className="pm-card-ico">💵</div>
          <div><div className="pm-card-title">{t("fastfood.pay.cash.title")}</div><div className="pm-card-sub">{t("fastfood.pay.cash.sub")}</div></div>
        </button>
      </div>
      <div className="pm-note">
        <span>💡</span> <Rich text={t("fastfood.pay.note")} />
      </div>
    </div>
  );
}

// ─── PayProcessScreen ─────────────────────────────────────────────────────────

function PayProcessScreen({ method, total, onDone }: {
  method: PayMethod | null; total: number; onDone: () => void;
}) {
  const { t, won } = useI18n();
  const [phase, setPhase] = useState(0);
  useEffect(() => {
    const t1 = setTimeout(() => setPhase(1), 2400);
    const t2 = setTimeout(() => setPhase(2), 4200);
    const t3 = setTimeout(() => setPhase(3), 6000);
    const t4 = setTimeout(onDone, 7400);
    return () => [t1, t2, t3, t4].forEach(clearTimeout);
  }, [onDone]);

  // 진행 단계 번호만 state로 두고, 안내 문구는 그릴 때 현재 언어로 고른다
  const phases = PAY_PHASES[method ?? "cash"];

  return (
    <div className="scr scr-payproc">
      <div className="pp-amount">
        <div>{t("fastfood.payproc.amount")}</div>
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
        <div className="pp-status-text">{t(phases[phase])}</div>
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
  const { t, won } = useI18n();
  // 완료 화면 자동 복귀(15초). 같은 사용자의 주문 마무리이므로 언어는 그대로 둔다
  const [count, setCount] = useState(15);
  useEffect(() => {
    if (count <= 0) { onRestart(); return; }
    const timer = setTimeout(() => setCount((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [count, onRestart]);

  return (
    <div className="scr scr-done">
      <div className="done-check">
        <svg viewBox="0 0 100 100" width="100%" height="100%">
          <circle cx="50" cy="50" r="46" fill="none" stroke="#4A9D5E" strokeWidth="4" />
          <path d="M28 52 L44 68 L74 36" fill="none" stroke="#4A9D5E" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
      <h1 className="done-title">{t("fastfood.done.title")}</h1>
      <p className="done-sub">
        <Rich text={t("fastfood.done.sub")} />
      </p>
      <div className="done-card">
        <div className="done-card-label">{t("fastfood.done.orderNo")}</div>
        <div className="done-card-no">{orderNo}</div>
        <div className="done-card-rows">
          <div><span>{t("fastfood.done.orderType")}</span><b>{dineType === "dine-in" ? t("fastfood.mode.dineIn") : t("fastfood.mode.takeout")}</b></div>
          <div><span>{t("fastfood.done.paid")}</span><b>{won(total)}</b></div>
        </div>
      </div>
      <div className="done-foot">
        <div className="done-foot-msg">{t("fastfood.done.receipt")}</div>
        <button className="big-btn big-btn-primary is-full" onClick={onRestart}>
          {t("fastfood.done.confirmCountdown", { count })}
        </button>
      </div>
    </div>
  );
}

// ─── 메인 컴포넌트 ─────────────────────────────────────────────────────────────

export default function LotteriaPage() {
  const navigate = useNavigate();
  // 화면 언어는 앱 전역 상태(useI18n)를 따른다. 이 페이지는 언어를 따로 들고 있지 않다
  const { lang, endSession } = useI18n();
  // 글자 크기는 앱 공통 설정(useTextSize)을 따른다. 하단 바의 [글자 크기] 버튼이 누를 때마다 한 단계씩 바꾼다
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

  const idleRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const warnRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const { toasts, push: toast } = useToast();

  const cartTotal = cart.reduce((a, c) => a + c.lineTotal, 0);

  // 단계 초기화(완료 후 복귀, '처음부터' 버튼). 같은 사용자의 계속 주문이므로 언어와 글자 크기는 유지한다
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

  // 경고창이 떠 있는지를 타이머·이벤트 처리기에서 읽기 위한 ref.
  // (state를 의존성으로 쓰면 경고창이 열리는 순간 타이머 effect가 다시 돌아 경고창을 바로 닫아 버린다.)
  const idleWarnOpenRef = useRef(false);
  const showIdleWarn = useCallback((open: boolean) => {
    idleWarnOpenRef.current = open;
    setIdleWarnOpen(open);
  }, []);

  // 경고 시간 동안 응답이 없을 때의 자동 초기화: 주문·옵션·팝업을 모두 비우고 첫 화면으로 돌아가며,
  // 다음 사용자를 위해 언어(한국어)와 글자 크기(보통)도 처음 상태로 되돌린다 — endSession()이 둘 다 되돌린다.
  const autoReset = useCallback(() => {
    clearAll();
    idleWarnOpenRef.current = false;
    restart();
    setStaffOpen(false);
    endSession();
  }, [clearAll, restart, endSession]);

  // 미사용 시간 재기 시작(다시 시작). 타이머는 항상 clearAll()로 지운 뒤 하나만 등록한다.
  const startIdle = useCallback(() => {
    clearAll();
    if (scene === "welcome" || scene === "done" || scene === "payproc") return;
    idleRef.current = setTimeout(() => {
      setIdleCount(WARN_MS / 1000);
      showIdleWarn(true);
      tickRef.current = setInterval(() => setIdleCount((c) => Math.max(0, c - 1)), 1000);
      warnRef.current = setTimeout(autoReset, WARN_MS);
    }, IDLE_MS);
  }, [scene, clearAll, showIdleWarn, autoReset]);

  // 화면(scene)이 바뀌면 미사용 시간을 다시 잰다. 화면을 떠나거나 페이지를 나가면 타이머를 모두 지운다.
  useEffect(() => {
    idleWarnOpenRef.current = false;
    setIdleWarnOpen(false);
    startIdle();
    return clearAll;
  }, [startIdle, clearAll]);

  // 터치·클릭·키보드 조작이 있으면 미사용 시간을 갱신한다.
  // 경고창이 떠 있는 동안의 조작은 여기서 처리하지 않는다(경고창의 두 버튼이 직접 처리).
  useEffect(() => {
    const handler = () => { if (!idleWarnOpenRef.current) startIdle(); };
    window.addEventListener("pointerdown", handler, true);
    window.addEventListener("keydown", handler, true);
    return () => {
      window.removeEventListener("pointerdown", handler, true);
      window.removeEventListener("keydown", handler, true);
    };
  }, [startIdle]);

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
    toast("fastfood.toast.added", { kind: "success", nameKey: `fastfood.items.${line.item.id}.name` });
  };

  const handlePickMenu = (item: MenuItem) => {
    if (item.setPrice == null) {
      const line: CartLine = {
        id: `${item.id}-${Date.now()}`, item, isSet: false,
        burgerOptions: null, side: null, drink: null,
        qty: 1, unitPrice: item.price, lineTotal: item.price,
      };
      setCart((c) => [...c, line]);
      toast("fastfood.toast.added", { kind: "success", nameKey: `fastfood.items.${item.id}.name` });
      return;
    }
    setPickedItem(item);
    setScene("options");
  };

  const showHeader = scene !== "welcome";
  const showFooter = scene !== "payproc" && scene !== "done";

  return (
    <>
    <div className="bo-page" lang={lang}>
      <ToastStack toasts={toasts} />

      {showHeader && <StepHeader scene={scene} />}

      <div className={`kbody ${showHeader ? "has-head" : "no-head"}`}>
        {scene === "welcome" && (
          <WelcomeScreen onPick={(type) => { setDineType(type); setScene("menu"); }} />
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
          onCallStaff={() => { setStaffOpen(true); toast("fastfood.staff.toast", { kind: "success", duration: 5000 }); }}
        />
      )}

      <StaffCallModal open={staffOpen} onClose={() => setStaffOpen(false)} />
      <AllergyBottomSheet item={allergyItem} onClose={() => setAllergyItem(null)} />
      <IdleWarningModal
        open={idleWarnOpen}
        secondsLeft={idleCount}
        onContinue={() => { showIdleWarn(false); startIdle(); }}
        onReset={() => { clearAll(); showIdleWarn(false); restart(); }}
      />
    </div>
    </>
  );
}

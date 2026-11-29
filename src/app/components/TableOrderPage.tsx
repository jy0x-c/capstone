import React, { useState } from "react";
import { useNavigate } from "react-router";
import { LanguageToggle, formatClock, useI18n, type MessageKey } from "../i18n";
import { TextSizeStateLabel, fs, fsd, useRegisterInlineTextSizeControl, useTextSize, useTextSizeCycleButton } from "../settings";
import "./TableOrderMain.css";

// ─── Theme (막걸리 우드) ──────────────────────────────────
const T = {
  bg: "#f7f1e8", surface: "#ffffff", surface2: "#faf5ec",
  sidebar: "#2a1f17", sidebarInk: "#f7f1e8", sidebarMuted: "#8a7866",
  accent: "#b8472d", accentInk: "#ffffff", accentSoft: "#f4ddd5",
  ink: "#2a1f17", inkMuted: "#7d6c5b", line: "#e6dcc9",
};

// ─── Types ────────────────────────────────────────────────
// 화면에 보이는 글자는 모두 번역 리소스(i18n/messages/tableOrder.ts)에 있고, 데이터에는 언어와 무관한 ID만 둔다.
// ID 타입은 번역 키에서 뽑아내므로, 번역이 없는 ID를 데이터에 쓰면 타입 오류가 난다.
type IdOf<P extends string, S extends string = ""> =
  MessageKey extends infer K ? (K extends `${P}${infer I}${S}` ? I : never) : never;
type CategoryId = IdOf<"tableOrder.categories.">;
type ItemId = IdOf<"tableOrder.menu.", ".name">;
type OptId = IdOf<"tableOrder.option.">;
type ChoiceId = IdOf<"tableOrder.choice.">;
type BadgeId = IdOf<"tableOrder.badge.">;
type CallReasonId = IdOf<"tableOrder.call.reasons.">;
type PayMethodId = IdOf<"tableOrder.checkout.methods.">;

interface Choice { id: ChoiceId; p: number; }
interface Opt { id: OptId; required: boolean; choices: Choice[]; }
interface Item { id: ItemId; img: string; price: number; badge: BadgeId | null; options: Opt[]; }
// 옵션 선택 상태의 키는 옵션 ID(Opt.id)다.
type SelectedOpts = Partial<Record<OptId, Choice>>;
interface CartLine extends Item { qty: number; opts: SelectedOpts; lineTotal: number; }
interface PastOrder { id: string; time: string; itemId: ItemId; img: string; qty: number; price: number; status: "served" | "cooking"; }

// ─── Data ─────────────────────────────────────────────────
const RESTAURANT = {
  // 로고 글자(브랜드 표식)는 번역하지 않는다
  logoMark: "전",
  tableNo: "A-7",
};

const CATEGORIES: { id: CategoryId; recommended?: boolean }[] = [
  { id: "jeon", recommended: true },
  { id: "set" },
  { id: "bokkeum" },
  { id: "tang" },
  { id: "side" },
  { id: "sari" },
  { id: "drink" },
];

const ITEMS: Record<CategoryId, Item[]> = {
  jeon: [
    { id:"j1", img:"/images/haemul-pajeon.jpg", price:20000, badge:null,
      options:[{ id:"size", required:true, choices:[{id:"regular",p:0},{id:"large",p:5000}] }] },
    { id:"j2", img:"/images/yukjeon-set.jpg", price:25000, badge:"best",
      options:[{ id:"spice", required:true, choices:[{id:"mild",p:0},{id:"medium",p:0},{id:"hot",p:0}] }] },
    { id:"j3", img:"/images/ojingeo-sundae.jpg", price:22000, badge:null, options:[] },
    { id:"j4", img:"/images/cheese-kimchi-jeon.jpg", price:19000, badge:"new",
      options:[{ id:"cheese", required:false, choices:[{id:"none",p:0},{id:"add",p:3000}] }] },
    { id:"j5", img:"/images/modum-jeon.jpg", price:28000, badge:null, options:[] },
    { id:"j6", img:"/images/memil-jeonbyeong.jpg", price:16000, badge:null, options:[] },
  ],
  set: [
    { id:"s3", img:"/images/honsul-set.jpg", price:22000, badge:"new", options:[] },
  ],
  bokkeum: [
    { id:"b1", img:"/images/nakji-bokkeum.jpg",    price:23000, badge:"spicy", options:[] },
    { id:"b2", img:"/images/osam-bulgogi.jpg",     price:26000, badge:null,    options:[] },
    { id:"b3", img:"/images/jeyuk-bokkeum.jpg",    price:19000, badge:null,    options:[] },
    { id:"b4", img:"/images/dakgalbi.jpg",         price:22000, badge:null,    options:[] },
    { id:"b5", img:"/images/jjukkumi-bokkeum.jpg", price:24000, badge:"spicy", options:[] },
  ],
  tang: [
    { id:"t1", img:"/images/sujebi.jpg",      price:14000, badge:null,   options:[] },
    { id:"t2", img:"/images/kkotge-tang.jpg", price:32000, badge:"best", options:[] },
    { id:"t4", img:"/images/gamja-tang.jpg",  price:35000, badge:null,   options:[] },
  ],
  drink: [
    { id:"d1", img:"/images/makgeolli-uri.jpg",    price:7000, badge:"best", options:[] },
    { id:"d3", img:"/images/makgeolli-neurin.jpg", price:9000, badge:null,   options:[] },
    { id:"d4", img:"/images/soju.jpg", price:5000, badge:null,
      options:[{ id:"type", required:true, choices:[{id:"chamisul",p:0},{id:"chumchurum",p:0},{id:"saero",p:0}] }] },
    { id:"d5", img:"/images/beer.jpg", price:5000, badge:null,
      options:[{ id:"type", required:true, choices:[{id:"cass",p:0},{id:"terra",p:0},{id:"kelly",p:0}] }] },
    { id:"d6", img:"/images/soda.jpg", price:3000, badge:null,
      options:[{ id:"type", required:true, choices:[{id:"cider",p:0},{id:"cola",p:0}] }] },
  ],
  side: [
    { id:"sd1", img:"/images/dotori-muk.jpg",  price:12000, badge:null, options:[] },
    { id:"sd2", img:"/images/golbaengi.jpg",   price:18000, badge:null, options:[] },
    { id:"sd3", img:"/images/gyeran-mari.jpg", price:9000,  badge:null, options:[] },
    { id:"sd4", img:"/images/gamja-jeon.jpg",  price:13000, badge:null, options:[] },
    { id:"sd5", img:"/images/dubu-kimchi.jpg", price:15000, badge:null, options:[] },
    { id:"sd6", img:"/images/odeng-tang.jpg",  price:11000, badge:null, options:[] },
  ],
  sari: [
    { id:"sr1", img:"/images/jjolmyeon-sari.jpg", price:3000, badge:null, options:[] },
    { id:"sr2", img:"/images/ramyeon-sari.jpg",   price:2000, badge:null, options:[] },
    { id:"sr3", img:"/images/udon-sari.jpg",      price:3000, badge:null, options:[] },
    { id:"sr4", img:"/images/tteok-sari.jpg",     price:2000, badge:null, options:[] },
    { id:"sr5", img:"/images/cheese-sari.jpg",    price:3000, badge:null, options:[] },
  ],
};

const INITIAL_ORDERS: PastOrder[] = [
  { id:"o1", time:"19:42", itemId:"d1",  img:"/images/makgeolli-uri.jpg", qty:2, price:14000, status:"served"  },
  { id:"o2", time:"19:42", itemId:"j1",  img:"/images/haemul-pajeon.jpg", qty:1, price:20000, status:"served"  },
  { id:"o3", time:"20:15", itemId:"sd1", img:"/images/dotori-muk.jpg",    qty:1, price:12000, status:"cooking" },
];

// ─── Badge ────────────────────────────────────────────────
function Badge({ kind, children }: { kind: BadgeId; children: React.ReactNode }) {
  const s = kind === "best"
    ? { background: "linear-gradient(180deg,#f0c050 0%,#d49a26 100%)", color: "#2a1f17" }
    : kind === "new" ? { background: T.accent, color: T.accentInk }
    : { background: "#e64a3a", color: "#fff" };
  return (
    <span style={{ ...s, fontSize:fs(22), fontWeight:800, padding:"5px 14px", borderRadius:6, letterSpacing:"0.03em", whiteSpace:"nowrap" }}>
      {children}
    </span>
  );
}

// ─── Stepper ──────────────────────────────────────────────
function Stepper({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const { t } = useI18n();
  return (
    <div style={{ display:"flex", alignItems:"center", gap:8, background:T.surface2, border:`1px solid ${T.line}`, borderRadius:20, padding:6 }}>
      <button onClick={() => onChange(Math.max(1, value - 1))} aria-label={t("tableOrder.qty.decrease")}
        style={{ width:72, height:72, borderRadius:14, border:"none", background:T.surface, fontSize:fs(32), fontWeight:700, cursor:"pointer", color:T.ink }}>−</button>
      <span style={{ minWidth:50, textAlign:"center", fontSize:fs(28), fontWeight:700, color:T.ink }}>{value}</span>
      <button onClick={() => onChange(Math.min(99, value + 1))} aria-label={t("tableOrder.qty.increase")}
        style={{ width:72, height:72, borderRadius:14, border:"none", background:T.surface, fontSize:fs(32), fontWeight:700, cursor:"pointer", color:T.ink }}>+</button>
    </div>
  );
}

// ─── WelcomeScreen ────────────────────────────────────────
// 식당 주문 첫 화면. 여기에서 언어를 고르고, '주문 시작하기'를 누르면 메뉴판으로 넘어간다
// (메뉴판에서는 공통 상단 바의 언어 버튼으로 언제든 바꿀 수 있다)
function WelcomeScreen({ onStart }: { onStart: () => void }) {
  const { t } = useI18n();
  // "테이블 {no}" 문장에서 번호만 강조색으로 보여 주기 위해 번호 자리 앞뒤로 나눈다
  const [tableBefore, tableAfter = ""] = t("tableOrder.welcome.table", { no: "{no}" }).split("{no}");
  return (
    <div className="table-welcome">
      <img className="table-welcome-photo" src={`${import.meta.env.BASE_URL}images/restaurant-welcome.png`} alt="" aria-hidden="true" />
      <div className="table-welcome-content">
        <div className="table-welcome-language">
          <LanguageToggle accent={T.accent} accentInk={T.accentInk} />
        </div>
        <div className="table-welcome-heading">
          <div className="table-welcome-branch">{t("tableOrder.brand.branch")}</div>
          <h1 className="table-welcome-title">{t("tableOrder.brand.name")}</h1>
          <p className="table-welcome-greeting">{t("tableOrder.welcome.greeting")}</p>
        </div>
        <div className="table-welcome-footer">
          <div className="table-welcome-table">
            {tableBefore}<strong>{RESTAURANT.tableNo}</strong>{tableAfter}
          </div>
          <button type="button" className="table-welcome-start" onClick={onStart}>
            {t("tableOrder.welcome.start")}
            <span aria-hidden="true">›</span>
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── ItemDetailModal ──────────────────────────────────────
function ItemDetailModal({ item, onClose, onAdd }: { item: Item; onClose: () => void; onAdd: (line: CartLine) => void }) {
  const { t, won, lang } = useI18n();
  const [qty, setQty] = useState(1);
  const [opts, setOpts] = useState<SelectedOpts>(() => {
    const init: SelectedOpts = {};
    item.options.forEach(o => { if (o.required) init[o.id] = o.choices[0]; });
    return init;
  });
  const optsExtra = Object.values(opts).reduce((s, c) => s + (c?.p || 0), 0);
  const total = (item.price + optsExtra) * qty;
  const canAdd = item.options.every(o => !o.required || opts[o.id]);
  const itemName = t(`tableOrder.menu.${item.id}.name`);
  const itemDesc = t(`tableOrder.menu.${item.id}.desc`);

  return (
    <div style={{ position:"absolute", inset:0, background:"rgba(22,18,14,0.6)", display:"flex", alignItems:"center", justifyContent:"center", zIndex:50 }}
      onClick={onClose}>
      <div style={{ background:T.surface, borderRadius:32, width:880, maxHeight:"92%", display:"flex", flexDirection:"column", overflow:"hidden", boxShadow:"0 24px 64px rgba(0,0,0,0.35)" }}
        onClick={e => e.stopPropagation()}>
        <div style={{ height:340, background:"#f5ece0", flexShrink:0, position:"relative", overflow:"hidden" }}>
          <img src={item.img} alt={itemName} style={{ width:"100%", height:"100%", objectFit:"cover", display:"block" }} />
          <button onClick={onClose} aria-label={t("common.close")}
            style={{ position:"absolute", top:20, right:20, width:64, height:64, borderRadius:"50%", background:"rgba(0,0,0,0.25)", border:"none", fontSize:fs(28), cursor:"pointer", color:"#fff" }}>✕</button>
        </div>
        <div style={{ overflowY:"auto", padding:"32px 44px 0", flex:1 }}>
          <div style={{ display:"flex", alignItems:"center", gap:14, marginBottom:10 }}>
            {item.badge && <Badge kind={item.badge}>{item.badge==="best"?"👑 ":""}{t(`tableOrder.badge.${item.badge}`)}</Badge>}
            <h2 style={{ fontSize:fs(40), fontWeight:800, color:T.ink, margin:0, minWidth:0 }}>{itemName}</h2>
          </div>
          {itemDesc && <p style={{ fontSize:fs(24), color:T.inkMuted, lineHeight:1.6, margin:"10px 0 20px", wordBreak:lang==="ko"?"keep-all":"normal", overflowWrap:"anywhere" }}>{itemDesc}</p>}
          <div style={{ fontSize:fs(44), fontWeight:800, color:T.accent, marginBottom:24 }}>{won(item.price)}</div>

          {item.options.map(o => (
            <div key={o.id} style={{ borderTop:`1px solid ${T.line}`, paddingTop:22, marginBottom:22 }}>
              <div style={{ display:"flex", alignItems:"center", gap:12, marginBottom:18 }}>
                <span style={{ fontSize:fs(26), fontWeight:700, color:T.ink }}>{t(`tableOrder.option.${o.id}`)}</span>
                <span style={{ fontSize:fs(20), fontWeight:700, padding:"5px 14px", borderRadius:14,
                  background:o.required?T.accentSoft:T.line, color:o.required?T.accent:T.inkMuted }}>
                  {o.required ? t("tableOrder.detail.required") : t("tableOrder.detail.optional")}
                </span>
              </div>
              <div style={{ display:"flex", flexWrap:"wrap", gap:12 }}>
                {o.choices.map(c => (
                  <button key={c.id} onClick={() => setOpts({ ...opts, [o.id]: c })}
                    style={{ background:opts[o.id]?.id===c.id?T.accentSoft:T.surface2,
                      border:`1.5px solid ${opts[o.id]?.id===c.id?T.accent:T.line}`,
                      borderRadius:16, padding:"16px 28px", fontSize:fs(24),
                      fontWeight:opts[o.id]?.id===c.id?700:500, cursor:"pointer",
                      color:opts[o.id]?.id===c.id?T.accent:T.ink, display:"flex", alignItems:"center", gap:10, fontFamily:"inherit" }}>
                    {t(`tableOrder.choice.${c.id}`, { price: won(c.p) })}{c.p > 0 && <span style={{ fontSize:fs(20), opacity:.7 }}>+{won(c.p)}</span>}
                  </button>
                ))}
              </div>
            </div>
          ))}

          <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", paddingTop:22, borderTop:`1px solid ${T.line}`, marginBottom:22 }}>
            <span style={{ fontSize:fs(26), fontWeight:700, color:T.ink }}>{t("tableOrder.qty.label")}</span>
            <Stepper value={qty} onChange={setQty} />
          </div>
        </div>
        <div style={{ padding:"24px 44px 36px", borderTop:`1px solid ${T.line}`, display:"flex", alignItems:"center", gap:22, background:T.surface, flexShrink:0 }}>
          <div style={{ flexShrink:0 }}>
            <div style={{ fontSize:fs(20), color:T.inkMuted, fontWeight:500 }}>{t("tableOrder.detail.total")}</div>
            <div style={{ fontSize:fs(40), fontWeight:800, color:T.ink }}>{won(total)}</div>
          </div>
          <button disabled={!canAdd} onClick={() => onAdd({ ...item, qty, opts, lineTotal: total })}
            style={{ flex:1, minHeight:90, padding:"10px 20px", borderRadius:18, border:"none", cursor:"pointer",
              background:canAdd?T.accent:"#ddd", color:canAdd?T.accentInk:"#aaa", fontSize:fs(30), fontWeight:700, fontFamily:"inherit" }}>
            {t("tableOrder.detail.addToCart")}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── CartModal ────────────────────────────────────────────
function CartModal({ cart, onClose, onUpdateQty, onRemove, onCheckout }:
  { cart: CartLine[]; onClose: () => void; onUpdateQty: (i: number, q: number) => void; onRemove: (i: number) => void; onCheckout: () => void }) {
  const { t, won } = useI18n();
  const subtotal = cart.reduce((s, l) => s + l.lineTotal, 0);
  // 장바구니의 옵션 글자: 저장된 옵션 ID·선택 ID를 현재 언어로 보여 준다
  const optText = (l: CartLine) => l.options.flatMap(o => {
    const c = l.opts[o.id];
    if (!c) return [];
    return [t("tableOrder.cart.optionLine", {
      option: t(`tableOrder.option.${o.id}`),
      choice: t(`tableOrder.choice.${c.id}`, { price: won(c.p) }),
    })];
  }).join(" / ");
  return (
    <div style={{ position:"absolute", inset:0, background:"rgba(22,18,14,0.6)", display:"flex", alignItems:"center", justifyContent:"center", zIndex:50 }}
      onClick={onClose}>
      <div style={{ background:T.surface, borderRadius:32, width:920, maxHeight:"90%", display:"flex", flexDirection:"column", overflow:"hidden", boxShadow:"0 24px 64px rgba(0,0,0,0.35)" }}
        onClick={e => e.stopPropagation()}>
        <div style={{ padding:"32px 44px 24px", borderBottom:`1px solid ${T.line}`, display:"flex", justifyContent:"space-between", alignItems:"center", flexShrink:0 }}>
          <h2 style={{ fontSize:fs(36), fontWeight:800, color:T.ink, margin:0 }}>{t("tableOrder.cart.title")}</h2>
          <button onClick={onClose} aria-label={t("common.close")} style={{ width:60, height:60, borderRadius:"50%", background:"rgba(0,0,0,0.06)", border:"none", fontSize:fs(28), cursor:"pointer", color:T.ink }}>✕</button>
        </div>

        {cart.length === 0 ? (
          <div style={{ flex:1, display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", gap:24, padding:"80px 0" }}>
            <span aria-hidden="true" style={{ fontSize:fsd(100) }}>🍽</span>
            <div style={{ fontSize:fs(28), color:T.inkMuted }}>{t("tableOrder.cart.empty")}</div>
            <button onClick={onClose}
              style={{ background:T.surface, border:`1px solid ${T.line}`, borderRadius:18, padding:"18px 40px", fontSize:fs(26), fontWeight:700, cursor:"pointer", color:T.ink, fontFamily:"inherit" }}>
              {t("tableOrder.cart.browse")}
            </button>
          </div>
        ) : (
          <>
            <div style={{ flex:1, overflowY:"auto" }}>
              {cart.map((l, i) => (
                <div key={i} style={{ display:"grid", gridTemplateColumns:"120px 1fr auto", gap:24, padding:"24px 44px", borderBottom:`1px solid ${T.line}`, alignItems:"center" }}>
                  <div style={{ width:120, height:120, borderRadius:18, background:"#f5ece0", overflow:"hidden", flexShrink:0 }}>
                    <img src={l.img} alt={t(`tableOrder.menu.${l.id}.name`)} style={{ width:"100%", height:"100%", objectFit:"cover", display:"block" }} />
                  </div>
                  <div style={{ minWidth:0 }}>
                    <div style={{ fontSize:fs(28), fontWeight:700, color:T.ink, marginBottom:6 }}>{t(`tableOrder.menu.${l.id}.name`)}</div>
                    {Object.values(l.opts).length > 0 && (
                      <div style={{ fontSize:fs(22), color:T.inkMuted, marginBottom:6 }}>
                        {optText(l)}
                      </div>
                    )}
                    <div style={{ fontSize:fs(28), fontWeight:700, color:T.accent }}>{won(l.lineTotal)}</div>
                  </div>
                  <div style={{ display:"flex", flexDirection:"column", gap:14, alignItems:"flex-end" }}>
                    <Stepper value={l.qty} onChange={q => onUpdateQty(i, q)} />
                    <button onClick={() => onRemove(i)}
                      style={{ background:"none", border:"none", color:T.inkMuted, fontSize:fs(22), cursor:"pointer", textDecoration:"underline", fontFamily:"inherit" }}>{t("tableOrder.cart.remove")}</button>
                  </div>
                </div>
              ))}
            </div>
            <div style={{ padding:"24px 44px 36px", borderTop:`1px solid ${T.line}`, display:"flex", alignItems:"center", gap:22, flexShrink:0 }}>
              <div style={{ flexShrink:0 }}>
                <div style={{ fontSize:fs(20), color:T.inkMuted, fontWeight:500 }}>{t("tableOrder.cart.total")}</div>
                <div style={{ fontSize:fs(40), fontWeight:800, color:T.ink }}>{won(subtotal)}</div>
              </div>
              <button onClick={onCheckout}
                style={{ flex:1, minHeight:90, padding:"10px 20px", borderRadius:18, border:"none", cursor:"pointer", background:T.accent, color:T.accentInk, fontSize:fs(30), fontWeight:700, fontFamily:"inherit" }}>
                {t("tableOrder.cart.placeOrder", { count: cart.reduce((s, l) => s + l.qty, 0) })}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ─── OrdersModal ──────────────────────────────────────────
function OrdersModal({ orders, onClose }: { orders: PastOrder[]; onClose: () => void }) {
  const { t, won } = useI18n();
  const total = orders.reduce((s, o) => s + o.price, 0);
  return (
    <div style={{ position:"absolute", inset:0, background:"rgba(22,18,14,0.6)", display:"flex", alignItems:"center", justifyContent:"center", zIndex:50 }}
      onClick={onClose}>
      <div style={{ background:T.surface, borderRadius:32, width:880, maxHeight:"85%", display:"flex", flexDirection:"column", overflow:"hidden", boxShadow:"0 24px 64px rgba(0,0,0,0.35)" }}
        onClick={e => e.stopPropagation()}>
        <div style={{ padding:"32px 44px 24px", borderBottom:`1px solid ${T.line}`, display:"flex", justifyContent:"space-between", alignItems:"center", flexShrink:0 }}>
          <h2 style={{ fontSize:fs(36), fontWeight:800, color:T.ink, margin:0 }}>{t("tableOrder.orders.title")}</h2>
          <button onClick={onClose} aria-label={t("common.close")} style={{ width:60, height:60, borderRadius:"50%", background:"rgba(0,0,0,0.06)", border:"none", fontSize:fs(28), cursor:"pointer", color:T.ink }}>✕</button>
        </div>
        <div style={{ overflowY:"auto", flex:1 }}>
          {orders.map(o => (
            <div key={o.id} style={{ display:"grid", gridTemplateColumns:"minmax(80px, auto) 1fr auto", gap:24, alignItems:"center", padding:"24px 44px", borderBottom:`1px solid ${T.line}` }}>
              {/* 주문 시각은 모든 언어에서 24시간제 시:분으로 보여 준다 */}
              <div style={{ fontFamily:"monospace", fontSize:fs(22), color:T.inkMuted, textAlign:"center" }}>{o.time}</div>
              <div style={{ minWidth:0 }}>
                <div style={{ fontSize:fs(26), fontWeight:600, color:T.ink }}>{t(`tableOrder.menu.${o.itemId}.name`)} <span style={{ color:T.inkMuted, fontWeight:500 }}>× {o.qty}</span></div>
                <div style={{ fontSize:fs(22), marginTop:6, color:o.status==="served"?"#5a8a3d":T.accent }}>
                  {o.status === "served" ? t("tableOrder.orders.served") : t("tableOrder.orders.cooking")}
                </div>
              </div>
              <div style={{ fontSize:fs(26), fontWeight:700, color:T.ink }}>{won(o.price * o.qty)}</div>
            </div>
          ))}
        </div>
        <div style={{ padding:"24px 44px 36px", borderTop:`1px solid ${T.line}`, display:"flex", justifyContent:"space-between", alignItems:"center", flexShrink:0 }}>
          <div>
            <div style={{ fontSize:fs(20), color:T.inkMuted }}>{t("tableOrder.orders.totalSoFar")}</div>
            <div style={{ fontSize:fs(40), fontWeight:800, color:T.ink }}>{won(total)}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── CallStaffModal ───────────────────────────────────────
const CALL_REASONS: CallReasonId[] = ["water", "cutlery", "change", "bill", "other"];

function CallStaffModal({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const [sent, setSent] = useState(false);
  const [selected, setSelected] = useState<CallReasonId | null>(null);

  return (
    <div style={{ position:"absolute", inset:0, background:"rgba(22,18,14,0.6)", display:"flex", alignItems:"center", justifyContent:"center", zIndex:50 }}
      onClick={!sent ? onClose : undefined}>
      <div style={{ background:T.surface, borderRadius:32, width:760, overflow:"hidden", boxShadow:"0 24px 64px rgba(0,0,0,0.35)" }}
        onClick={e => e.stopPropagation()}>
        {sent ? (
          <div style={{ padding:"64px 52px 56px", display:"flex", flexDirection:"column", alignItems:"center", textAlign:"center", gap:14 }}>
            <div style={{ color:"#5a8a3d", marginBottom:12 }}>
              <svg aria-hidden="true" viewBox="0 0 24 24" width="100" height="100" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>
              </svg>
            </div>
            <h2 style={{ fontSize:fs(34), fontWeight:800, color:T.ink, margin:"4px 0" }}>{t("tableOrder.call.sentTitle")}</h2>
            <p style={{ fontSize:fs(24), color:T.inkMuted, marginBottom:24 }}>{t("tableOrder.call.sentDesc")}</p>
            <button onClick={onClose}
              style={{ width:"100%", minHeight:80, padding:"10px 20px", borderRadius:18, border:"none", cursor:"pointer", background:T.accent, color:T.accentInk, fontSize:fs(28), fontWeight:700, fontFamily:"inherit" }}>
              {t("common.confirm")}
            </button>
          </div>
        ) : (
          <>
            <div style={{ padding:"32px 44px 24px", borderBottom:`1px solid ${T.line}`, display:"flex", justifyContent:"space-between", alignItems:"center" }}>
              <h2 style={{ fontSize:fs(36), fontWeight:800, color:T.ink, margin:0 }}>{t("tableOrder.call.title")}</h2>
              <button onClick={onClose} aria-label={t("common.close")} style={{ width:60, height:60, borderRadius:"50%", background:"rgba(0,0,0,0.06)", border:"none", fontSize:fs(28), cursor:"pointer", color:T.ink }}>✕</button>
            </div>
            <p style={{ padding:"20px 44px 8px", fontSize:fs(24), color:T.inkMuted, margin:0 }}>{t("tableOrder.call.prompt")}</p>
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:16, padding:"18px 44px 32px" }}>
              {CALL_REASONS.map(id => (
                <button key={id} onClick={() => setSelected(id)}
                  style={{ background:selected===id?T.accentSoft:T.surface2,
                    border:`1.5px solid ${selected===id?T.accent:T.line}`,
                    borderRadius:18, padding:"30px 20px", fontSize:fs(26), fontWeight:600,
                    cursor:"pointer", color:selected===id?T.accent:T.ink, textAlign:"center", fontFamily:"inherit" }}>
                  {t(`tableOrder.call.reasons.${id}`)}
                </button>
              ))}
            </div>
            <div style={{ padding:"0 44px 44px" }}>
              <button disabled={!selected} onClick={() => setSent(true)}
                style={{ width:"100%", minHeight:80, padding:"10px 20px", borderRadius:18, border:"none", cursor:"pointer",
                  background:selected?T.accent:"#ddd", color:selected?T.accentInk:"#aaa", fontSize:fs(28), fontWeight:700, fontFamily:"inherit" }}>
                {t("tableOrder.call.submit")}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ─── CheckoutModal ────────────────────────────────────────
const PAY_METHODS: { id: PayMethodId; icon: string }[] = [
  { id:"card",  icon:"💳" },
  { id:"kakao", icon:"K" },
  { id:"naver", icon:"N" },
  { id:"later", icon:"⏱" },
];

function CheckoutModal({ cart, onClose, onDone }:
  { cart: CartLine[]; onClose: () => void; onDone: () => void }) {
  const { t, won } = useI18n();
  const [method, setMethod] = useState<PayMethodId>("card");
  const [done, setDone] = useState(false);
  const subtotal = cart.reduce((s, l) => s + l.lineTotal, 0);

  if (done) return (
    <div style={{ position:"absolute", inset:0, background:"rgba(22,18,14,0.6)", display:"flex", alignItems:"center", justifyContent:"center", zIndex:50 }}
      onClick={onDone}>
      <div style={{ background:T.surface, borderRadius:32, width:680, overflow:"hidden", boxShadow:"0 24px 64px rgba(0,0,0,0.35)" }}
        onClick={e => e.stopPropagation()}>
        <div style={{ padding:"64px 52px 56px", display:"flex", flexDirection:"column", alignItems:"center", textAlign:"center", gap:14 }}>
          <div style={{ color:"#5a8a3d", marginBottom:12 }}>
            <svg aria-hidden="true" viewBox="0 0 24 24" width="100" height="100" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10"/><polyline points="9 12 11 14 15 10"/>
            </svg>
          </div>
          <h2 style={{ fontSize:fs(34), fontWeight:800, color:T.ink, margin:"4px 0" }}>{t("tableOrder.checkout.doneTitle")}</h2>
          <p style={{ fontSize:fs(24), color:T.inkMuted, marginBottom:24 }}>{t("tableOrder.checkout.doneDesc")}</p>
          <button onClick={onDone}
            style={{ width:"100%", minHeight:80, padding:"10px 20px", borderRadius:18, border:"none", cursor:"pointer", background:T.accent, color:T.accentInk, fontSize:fs(28), fontWeight:700, fontFamily:"inherit" }}>
            {t("tableOrder.checkout.backToMenu")}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div style={{ position:"absolute", inset:0, background:"rgba(22,18,14,0.6)", display:"flex", alignItems:"center", justifyContent:"center", zIndex:50 }}
      onClick={onClose}>
      <div style={{ background:T.surface, borderRadius:32, width:880, maxHeight:"90%", display:"flex", flexDirection:"column", overflow:"hidden", boxShadow:"0 24px 64px rgba(0,0,0,0.35)" }}
        onClick={e => e.stopPropagation()}>
        <div style={{ padding:"32px 44px 24px", borderBottom:`1px solid ${T.line}`, display:"flex", justifyContent:"space-between", alignItems:"center", flexShrink:0 }}>
          <h2 style={{ fontSize:fs(36), fontWeight:800, color:T.ink, margin:0 }}>{t("tableOrder.checkout.title")}</h2>
          <button onClick={onClose} aria-label={t("common.close")} style={{ width:60, height:60, borderRadius:"50%", background:"rgba(0,0,0,0.06)", border:"none", fontSize:fs(28), cursor:"pointer", color:T.ink }}>✕</button>
        </div>
        <div style={{ overflowY:"auto", flex:1, padding:"24px 44px" }}>
          <div style={{ background:T.surface2, borderRadius:18, padding:"24px 28px", marginBottom:24 }}>
            <div style={{ fontSize:fs(20), fontWeight:700, color:T.inkMuted, marginBottom:16, letterSpacing:"0.05em" }}>{t("tableOrder.checkout.summary")}</div>
            {cart.map((l, i) => (
              <div key={i} style={{ display:"flex", justifyContent:"space-between", gap:16, padding:"8px 0", fontSize:fs(24), color:T.ink }}>
                <span>{t(`tableOrder.menu.${l.id}.name`)} × {l.qty}</span><span style={{ flexShrink:0 }}>{won(l.lineTotal)}</span>
              </div>
            ))}
            <div style={{ height:1, background:T.line, margin:"14px 0" }} />
            <div style={{ display:"flex", justifyContent:"space-between", fontSize:fs(30), fontWeight:800, color:T.ink }}>
              <span>{t("tableOrder.checkout.total")}</span><span>{won(subtotal)}</span>
            </div>
          </div>
          <div style={{ fontSize:fs(20), fontWeight:700, color:T.inkMuted, marginBottom:16, letterSpacing:"0.05em" }}>{t("tableOrder.checkout.methodTitle")}</div>
          {PAY_METHODS.map(m => (
            <button key={m.id} onClick={() => setMethod(m.id)}
              style={{ width:"100%", background:method===m.id?T.accentSoft:T.surface,
                border:`1.5px solid ${method===m.id?T.accent:T.line}`,
                borderRadius:16, padding:"18px 24px", display:"flex", alignItems:"center", gap:20,
                cursor:"pointer", fontFamily:"inherit", fontSize:fs(26), fontWeight:600, color:T.ink, marginBottom:14 }}>
              <span aria-hidden="true" style={{ width:60, height:60, borderRadius:14, background:T.surface2, display:"grid", placeItems:"center", fontSize:fs(28), fontWeight:800, flexShrink:0 }}>{m.icon}</span>
              <span style={{ flex:1, textAlign:"left" }}>{t(`tableOrder.checkout.methods.${m.id}`)}</span>
              <span style={{ width:28, height:28, borderRadius:"50%",
                border:`2px solid ${method===m.id?T.accent:T.line}`,
                background:method===m.id?T.accent:"transparent",
                boxShadow:method===m.id?`inset 0 0 0 5px ${T.surface}`:"none",
                display:"inline-block", flexShrink:0 }} />
            </button>
          ))}
        </div>
        <div style={{ padding:"24px 44px 36px", borderTop:`1px solid ${T.line}`, display:"flex", alignItems:"center", gap:22, flexShrink:0 }}>
          <div style={{ flexShrink:0 }}>
            <div style={{ fontSize:fs(20), color:T.inkMuted, fontWeight:500 }}>{t("tableOrder.checkout.amount")}</div>
            <div style={{ fontSize:fs(40), fontWeight:800, color:T.ink }}>{won(subtotal)}</div>
          </div>
          <button onClick={() => setDone(true)}
            style={{ flex:1, minHeight:90, padding:"10px 20px", borderRadius:18, border:"none", cursor:"pointer", background:T.accent, color:T.accentInk, fontSize:fs(30), fontWeight:700, fontFamily:"inherit" }}>
            {method === "later"
              ? t("tableOrder.checkout.payLaterOrder")
              : t("tableOrder.checkout.payWith", { method: t(`tableOrder.checkout.methods.${method}`) })}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── TextSizeOpener ───────────────────────────────────────
// 메뉴판 상단 바의 '가' 버튼. 예전에는 이 화면 전용 '큰 글씨'(1.15배) 토글이었으나, 같은 기능이므로
// 앱 공통 글자 크기를 누를 때마다 한 단계씩 바꾼다(보통 → 크게 → 매우 크게 → 보통).
// 이 버튼이 보이는 동안 공통 상단 바의 글자 크기 버튼은 숨긴다(중복 노출 방지).
function TextSizeOpener() {
  const { t } = useI18n();
  const { size, buttonProps, a11y } = useTextSizeCycleButton();
  useRegisterInlineTextSizeControl();
  const on = size !== "normal";
  return (
    <>
      <button {...buttonProps}
        style={{ background:on?T.accentSoft:"none", border:`1px solid ${on?T.accent:T.line}`, borderRadius:14, padding:"8px 22px", minWidth:64, minHeight:56,
          fontSize:fs(26), fontWeight:700, cursor:"pointer", color:on?T.accent:T.inkMuted, fontFamily:"inherit" }}>
        <span aria-hidden="true">{t("tableOrder.topbar.bigTextGlyph")}</span>
        {/* 현재 크기 이름: 가장 긴 이름만큼 자리를 잡아 두어 바뀌어도 버튼 폭이 그대로다 */}
        <TextSizeStateLabel style={{ marginLeft: 8, fontSize: fs(20) }} />
      </button>
      {a11y}
    </>
  );
}

// ─── Main ─────────────────────────────────────────────────
export default function TableOrderPage() {
  const navigate = useNavigate();
  const { t, won, lang } = useI18n();
  // 첫 화면(언어 선택 + 주문 시작)을 지나면 메뉴판을 보여 준다. 다시 들어오면 첫 화면부터 시작한다 (언어는 전역 상태라 유지된다)
  const [started, setStarted] = useState(false);
  const [activeCat, setActiveCat] = useState<CategoryId>("jeon");
  const [openItem, setOpenItem] = useState<Item | null>(null);
  const [showCart, setShowCart] = useState(false);
  const [showOrders, setShowOrders] = useState(false);
  const [showCall, setShowCall] = useState(false);
  const [showCheckout, setShowCheckout] = useState(false);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [orders, setOrders] = useState<PastOrder[]>(INITIAL_ORDERS);

  const items = ITEMS[activeCat] || [];
  const cartCount = cart.reduce((s, l) => s + l.qty, 0);
  const cartTotal = cart.reduce((s, l) => s + l.lineTotal, 0);
  // 글자 크기 설정(공통). '매우 크게'에서는 메뉴 카드를 3열(폭 약 224px) → 2열(폭 약 346px)로 줄여 메뉴명·가격이 들어가게 한다
  const { size: textSize } = useTextSize();
  const cols = textSize === "xlarge" ? 2 : 3;
  // 3열 카드에 일본어·중국어 금액 표기("20,000ウォン" / "20,000韩元")가 들어가도록 글자와 좌우 여백만 조금 줄인다 (2열은 폭이 넉넉해 줄이지 않는다)
  const cjk = cols === 3 && (lang === "ja" || lang === "zh-CN");
  const cardPriceSize = cols === 2 ? 32 : lang === "ja" ? 24 : lang === "zh-CN" ? 28 : 32;
  const cardPadX = cjk ? 16 : 24;

  const addToCart = (line: CartLine) => { setCart(prev => [...prev, line]); setOpenItem(null); };

  const handleCheckoutDone = () => {
    const time = formatClock(new Date());
    const newOrders: PastOrder[] = cart.map((line, i) => ({
      id: `order-${Date.now()}-${i}`,
      time,
      itemId: line.id,
      img: line.img,
      qty: line.qty,
      price: line.lineTotal,
      status: "cooking",
    }));
    setOrders(prev => [...prev, ...newOrders]);
    setCart([]);
    setShowCheckout(false);
  };
  const updateQty = (i: number, q: number) => {
    setCart(prev => {
      const next = [...prev];
      const unit = next[i].lineTotal / next[i].qty;
      next[i] = { ...next[i], qty: q, lineTotal: Math.round(unit * q) };
      return next;
    });
  };

  return (
    <div lang={lang} style={{
      width: "100%",
      height: "100%",
      display: "flex",
      flexDirection: "row",
      overflow: "hidden",
      background: T.bg,
      position: "relative",
      fontFamily: `"Apple SD Gothic Neo","Malgun Gothic","맑은 고딕","Noto Sans KR",-apple-system,BlinkMacSystemFont,sans-serif`,
    }}>
      {!started ? (
        <div style={{ flex:1 }}>
          <WelcomeScreen onStart={() => setStarted(true)} />
        </div>
      ) : (
      <>
        {/* ─── Sidebar ─── */}
        <aside style={{ width:320, background:T.sidebar, display:"flex", flexDirection:"column", flexShrink:0, overflow:"hidden" }}>
          <div style={{ padding:"30px 20px 24px", display:"flex", flexDirection:"column", alignItems:"center", gap:10, borderBottom:`1px solid rgba(255,255,255,0.07)`, flexShrink:0, textAlign:"center" }}>
            <div aria-hidden="true" style={{ width:86, height:86, borderRadius:"50%", background:T.accent, color:T.accentInk, display:"grid", placeItems:"center", fontWeight:800, fontSize:fs(36) }}>{RESTAURANT.logoMark}</div>
            <div style={{ fontSize:fs(26), fontWeight:800, color:T.sidebarInk, letterSpacing:"-0.01em" }}>{t("tableOrder.brand.name")}</div>
            <div style={{ fontSize:fs(20), color:T.sidebarMuted }}>{t("tableOrder.brand.branch")}</div>
          </div>
          <nav style={{ flex:1, overflowY:"auto", overflowX:"hidden", display:"flex", flexDirection:"column", padding:"10px 0", gap:2 }}>
            {CATEGORIES.map(c => (
              <button key={c.id} onClick={() => setActiveCat(c.id)}
                style={{ background:activeCat===c.id?T.bg:"none", border:"none",
                  color:activeCat===c.id?T.ink:T.sidebarMuted, textAlign:"left",
                  padding:"20px 28px", fontSize:fs(26), fontWeight:activeCat===c.id?700:500,
                  borderRadius:activeCat===c.id?"12px 0 0 12px":"12px",
                  cursor:"pointer", lineHeight:1.3, marginRight:activeCat===c.id?-1:0,
                  display:"flex", flexWrap:"wrap", alignItems:"center", gap:"6px 14px", fontFamily:"inherit", overflowWrap:"anywhere" }}>
                {t(`tableOrder.categories.${c.id}`)}
                {c.recommended && (
                  <span style={{ fontSize:fs(18), fontWeight:700, background:T.accent, color:T.accentInk, padding:"3px 12px", borderRadius:12, whiteSpace:"nowrap" }}>{t("tableOrder.recommended")}</span>
                )}
              </button>
            ))}
          </nav>
          <button onClick={() => setShowCall(true)}
            style={{ margin:"0 20px 24px", background:"rgba(255,255,255,0.06)", color:T.sidebarInk,
              border:"1px solid rgba(255,255,255,0.1)", borderRadius:18, padding:"18px 8px",
              fontSize:fs(22), fontWeight:600, display:"flex", flexDirection:"column", alignItems:"center", gap:10, cursor:"pointer", fontFamily:"inherit" }}>
            <svg aria-hidden="true" viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10 21a2 2 0 0 0 4 0"/>
            </svg>
            {t("tableOrder.sidebar.callStaff")}
          </button>
        </aside>

        {/* ─── Main ─── */}
        <main style={{ flex:1, minWidth:0, display:"flex", flexDirection:"column", overflow:"hidden" }}>
          {/* TopBar */}
          <header style={{ minHeight:100, padding:"0 36px", display:"flex", alignItems:"center", justifyContent:"space-between", gap:16, borderBottom:`1px solid ${T.line}`, flexShrink:0 }}>
            <div style={{ display:"flex", alignItems:"baseline", flexWrap:"wrap", columnGap:16, minWidth:0, padding:"8px 0" }}>
              <span style={{ fontSize:fs(38), fontWeight:800, color:T.accent }}>{t(`tableOrder.categories.${activeCat}`)}</span>
              <span style={{ fontSize:fs(24), color:T.inkMuted }}>{t("tableOrder.topbar.viewAll")}</span>
            </div>
            <div style={{ display:"flex", alignItems:"center", gap:18, flexShrink:0 }}>
              <TextSizeOpener />
              <div style={{ background:T.accent, color:T.accentInk, padding:"10px 26px 14px", borderRadius:"0 0 20px 20px", textAlign:"center", marginTop:-10 }}>
                <span style={{ display:"block", fontSize:fs(16), fontWeight:600, letterSpacing:"0.08em", opacity:.85 }}>{t("tableOrder.topbar.tableLabel")}</span>
                <span style={{ display:"block", fontSize:fs(30), fontWeight:800, lineHeight:1 }}>{RESTAURANT.tableNo}</span>
              </div>
            </div>
          </header>

          {/* Menu grid */}
          <div style={{ flex:1, overflowY:"auto", padding:24 }}>
            <div style={{ display:"grid", gridTemplateColumns:`repeat(${cols}, minmax(0, 1fr))`, gap:20, alignContent:"start" }}>
              {items.map(item => (
                <button key={item.id} onClick={() => setOpenItem(item)}
                  style={{ background:T.surface, border:`1px solid ${T.line}`, borderRadius:22, padding:0, minWidth:0,
                    cursor:"pointer", textAlign:"left", boxShadow:"0 2px 0 #ece3d0", overflow:"hidden", display:"flex", flexDirection:"column" }}>
                  <div style={{ aspectRatio:"4/3", background:"#f5ece0", position:"relative", overflow:"hidden", width:"100%" }}>
                    <img src={item.img} alt={t(`tableOrder.menu.${item.id}.name`)} style={{ width:"100%", height:"100%", objectFit:"cover", display:"block" }} />
                    {item.badge && (
                      <div style={{ position:"absolute", top:14, left:14 }}>
                        <Badge kind={item.badge}>
                          {item.badge==="best"?"👑 ":""}{t(`tableOrder.badge.${item.badge}`)}
                        </Badge>
                      </div>
                    )}
                  </div>
                  <div style={{ padding:`20px ${cardPadX}px 24px`, display:"flex", flexDirection:"column", gap:6, minWidth:0, width:"100%", boxSizing:"border-box" }}>
                    <div style={{ fontSize:fs(28), fontWeight:700, color:T.ink, lineHeight:1.3, overflowWrap:"anywhere" }}>{t(`tableOrder.menu.${item.id}.name`)}</div>
                    <div style={{ fontSize:fs(cardPriceSize), fontWeight:800, color:T.ink, letterSpacing:"-0.01em" }}>{won(item.price)}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* CartBar */}
          <footer style={{ minHeight:130, padding:"12px 32px", boxSizing:"border-box", borderTop:`1px solid ${T.line}`, display:"flex", alignItems:"center", justifyContent:"space-between", gap:14, background:T.surface2, flexShrink:0 }}>
            <button onClick={() => setShowOrders(true)}
              style={{ background:"transparent", border:`1px solid ${T.line}`, color:T.inkMuted,
                padding:"16px 24px", borderRadius:16, fontSize:fs(24), fontWeight:500, cursor:"pointer",
                display:"flex", alignItems:"center", gap:10, fontFamily:"inherit" }}>
              {t("tableOrder.footer.orders")}
            </button>
            <div style={{ display:"flex", gap:14 }}>
              {/* 홈버튼 제거됨 */}
              <button onClick={() => setShowCart(true)}
                style={{ background:T.accent, color:T.accentInk, padding:"8px 36px", minHeight:80,
                  borderRadius:16, fontSize:fs(26), fontWeight:700, cursor:"pointer", border:"none",
                  fontFamily:"inherit", display:"flex", alignItems:"center", gap:14, whiteSpace:"nowrap" }}>
                {t("tableOrder.footer.cart")}
                {cartCount > 0 && <span style={{ background:"rgba(255,255,255,0.25)", borderRadius:12, padding:"4px 14px", fontSize:fs(22), minWidth:36, textAlign:"center" }}>{cartCount}</span>}
                {cartCount > 0 && <span style={{ fontSize:fs(22), opacity:.9, fontWeight:600 }}>{won(cartTotal)}</span>}
              </button>
            </div>
          </footer>
        </main>

        {/* ─── Modals ─── */}
        {openItem && <ItemDetailModal item={openItem} onClose={() => setOpenItem(null)} onAdd={addToCart} />}
        {showCart && (
          <CartModal
            cart={cart}
            onClose={() => setShowCart(false)}
            onUpdateQty={updateQty}
            onRemove={i => setCart(cart.filter((_, idx) => idx !== i))}
            onCheckout={() => { setShowCart(false); setShowCheckout(true); }}
          />
        )}
        {showOrders && <OrdersModal orders={orders} onClose={() => setShowOrders(false)} />}
        {showCall && <CallStaffModal onClose={() => setShowCall(false)} />}
        {showCheckout && (
          <CheckoutModal
            cart={cart}
            onClose={() => setShowCheckout(false)}
            onDone={handleCheckoutDone}
          />
        )}
      </>
      )}
    </div>
  );
}

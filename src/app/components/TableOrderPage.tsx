import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { LanguageToggle, formatClock, useI18n, type MessageKey } from "../i18n";
import { TextSizeStateLabel, fs, fsd, useRegisterInlineTextSizeControl, useTextSize, useTextSizeCycleButton } from "../settings";
import { PracticeQrCode } from "./PracticeQrCode";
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
// price 는 그 줄의 합계(옵션 추가금·수량 포함)다.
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
          <button disabled={!canAdd} data-tbl-add="" onClick={() => onAdd({ ...item, qty, opts, lineTotal: total })}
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
                <div key={i} data-tbl-cart-row="" style={{ display:"grid", gridTemplateColumns:"120px 1fr auto", gap:24, padding:"24px 44px", borderBottom:`1px solid ${T.line}`, alignItems:"center" }}>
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
              <button onClick={onCheckout} data-tbl-cart-checkout=""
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
            <div key={o.id} data-tbl-order-row="" style={{ display:"grid", gridTemplateColumns:"minmax(80px, auto) 1fr auto", gap:24, alignItems:"center", padding:"24px 44px", borderBottom:`1px solid ${T.line}` }}>
              {/* 주문 시각은 모든 언어에서 24시간제 시:분으로 보여 준다 */}
              <div style={{ fontFamily:"monospace", fontSize:fs(22), color:T.inkMuted, textAlign:"center" }}>{o.time}</div>
              <div style={{ minWidth:0 }}>
                <div style={{ fontSize:fs(26), fontWeight:600, color:T.ink }}>{t(`tableOrder.menu.${o.itemId}.name`)} <span style={{ color:T.inkMuted, fontWeight:500 }}>× {o.qty}</span></div>
                <div style={{ fontSize:fs(22), marginTop:6, color:o.status==="served"?"#5a8a3d":T.accent }}>
                  {o.status === "served" ? t("tableOrder.orders.served") : t("tableOrder.orders.cooking")}
                </div>
              </div>
              <div style={{ fontSize:fs(26), fontWeight:700, color:T.ink }}>{won(o.price)}</div>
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
// 결제수단은 번역된 이름이 아니라 ID와 종류(kind)로 구분한다.
//   card  : 카드를 주문기에 넣는 결제 (카드 넣기 → 인식 → 승인 → 카드 뽑기)
//   qr    : 주문기 화면의 QR을 이용자가 휴대폰 결제 앱으로 스캔하는 간편결제 — 카페 주문기와 같은 방식 (QR 안내 → 확인 → 결제 확인 → 처리)
//   later : 후불. 결제가 아니라 주문 접수이므로 결제 단계 없이 바로 주문 완료
// 교육용 시뮬레이션이다. 실제 결제·카드 리더·카메라·외부 연결은 없다.
type PayKind = "card" | "qr" | "later";
const PAY_METHODS: { id: PayMethodId; icon: string; kind: PayKind }[] = [
  { id:"card",  icon:"💳", kind:"card"  },
  { id:"kakao", icon:"K",  kind:"qr"    },
  { id:"naver", icon:"N",  kind:"qr"    },
  { id:"later", icon:"⏱", kind:"later" },
];
// 간편결제 표식 색 (QR 위의 글자 표식용. 실제 로고는 쓰지 않는다)
const PAY_BRAND: Partial<Record<PayMethodId, { bg: string; ink: string; mark: string }>> = {
  kakao: { bg:"#fde24a", ink:"#2a1f17", mark:"K" },
  naver: { bg:"#2f9e58", ink:"#ffffff", mark:"N" },
};

// 결제 진행 상태 (화면에는 이 이름을 보여 주지 않는다)
//   select    결제수단 선택
//   guide     안내를 보여 주고 이용자의 조작(카드 넣기 / QR 스캔 뒤 확인)을 기다림 — 취소 가능
//   reading   카드 인식 중 · QR 결제 확인 중 (자동 진행, 취소 불가)
//   approving 결제 승인 처리 중 (자동 진행, 취소 불가) → 끝나면 주문을 한 번만 확정
//   paid      결제 완료. 카드는 '카드 뽑기'를 눌러야 넘어가고, 간편결제는 잠시 뒤 넘어간다
//   ordered   주문 완료
type PayPhase = "select" | "guide" | "reading" | "approving" | "paid" | "ordered";
const PAY_READ_MS = 2000;     // 인식 중 표시 시간
const PAY_APPROVE_MS = 2200;  // 승인 처리 중 표시 시간
const PAY_PAID_MS = 3000;     // 간편결제의 '결제 완료' 표시 시간 (카드는 이용자가 카드를 뽑을 때까지)
// 화면이 바뀐 직후의 누름은 무시한다. 앞 화면의 버튼을 연달아 누른 것이 같은 자리에 새로 나온 버튼
// (예: '카드로 결제' 자리의 '카드 넣기')까지 눌러 안내를 건너뛰는 일을 막는다.
const PAY_TAP_GUARD_MS = 600;
const PAY_STEP_ORDER: PayPhase[] = ["guide", "reading", "approving", "paid"];

// 한국어는 어절 단위로 줄을 바꾸고, 그 밖의 언어는 각 언어의 기본 규칙(구두점 금칙 포함)을 따른다.
const payWordBreak = (lang: string): "keep-all" | "normal" => (lang === "ko" ? "keep-all" : "normal");

/** 결제 진행 단계 표시 (1 안내 → 2 인식 → 3 승인 → 4 완료) */
function PaySteps({ kind, phase }: { kind: "card" | "qr"; phase: PayPhase }) {
  const { t, lang } = useI18n();
  const wb = payWordBreak(lang);
  const at = PAY_STEP_ORDER.indexOf(phase);
  return (
    <ol aria-label={t("tableOrder.checkout.pay.stepsLabel")}
      style={{ listStyle:"none", margin:0, padding:0, display:"grid", gridTemplateColumns:"repeat(4, minmax(0, 1fr))", gap:10 }}>
      {PAY_STEP_ORDER.map((id, i) => {
        const state = i < at ? "done" : i === at ? "now" : "todo";
        return (
          <li key={id} aria-current={state === "now" ? "step" : undefined}
            style={{ minWidth:0, display:"flex", flexDirection:"column", alignItems:"center", gap:8, padding:"12px 6px", borderRadius:16, textAlign:"center",
              background: state === "now" ? T.accentSoft : T.surface2,
              border:`2px solid ${state === "now" ? T.accent : T.line}` }}>
            <span aria-hidden="true" style={{ width:44, height:44, borderRadius:"50%", display:"grid", placeItems:"center", fontSize:fs(22), fontWeight:800,
              background: state === "done" ? "#5a8a3d" : state === "now" ? T.accent : T.line,
              color: state === "todo" ? T.inkMuted : "#fff" }}>{state === "done" ? "✓" : i + 1}</span>
            <span style={{ fontSize:fs(20), fontWeight: state === "now" ? 800 : 600, lineHeight:1.25, color: state === "todo" ? T.inkMuted : T.ink, wordBreak:wb, overflowWrap:"anywhere" }}>
              {t(`tableOrder.checkout.pay.steps.${kind}.${id as "guide" | "reading" | "approving" | "paid"}`)}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** 카드와 투입 방향 그림. 안내: 카드가 투입구 위에 있고 화살표가 아래로 / 인식·승인: 카드가 꽂혀 있음 / 완료: 화살표가 위로(카드 뽑기) */
function CardSlotArt({ phase, label }: { phase: PayPhase; label: string }) {
  const inserted = phase === "reading" || phase === "approving" || phase === "paid";
  const cardY = inserted ? 96 : 14;
  return (
    <svg role="img" aria-label={label} viewBox="0 0 520 300" style={{ display:"block", width:"100%", maxWidth:520, height:"auto" }}>
      {/* 카드 (칩이 있는 쪽이 먼저 들어간다) */}
      <g className="tbl-pay-card" style={{ transform:`translateY(${cardY}px)` }}>
        <rect x="170" y="0" width="180" height="150" rx="14" fill="#2f5d8a" />
        <rect x="170" y="22" width="180" height="22" fill="#1d3f61" />
        <rect x="196" y="96" width="46" height="36" rx="6" fill="#e9c46a" stroke="#b08a2e" strokeWidth="3" />
        <rect x="262" y="104" width="64" height="8" rx="4" fill="#cfe0ef" />
        <rect x="262" y="120" width="44" height="8" rx="4" fill="#cfe0ef" />
      </g>
      {/* 주문기 카드 투입구 (카드의 아랫부분을 가린다) */}
      <rect x="60" y="188" width="400" height="104" rx="18" fill="#2a1f17" />
      <rect x="140" y="188" width="240" height="16" rx="6" fill="#0d0906" />
      <circle cx="420" cy="252" r="10" fill={phase === "paid" ? "#7fc25a" : inserted ? "#f0c050" : "#6b5a4a"} className={inserted && phase !== "paid" ? "tbl-pay-blink" : undefined} />
      {/* 방향 화살표 */}
      {phase === "guide" && (
        <g className="tbl-pay-nudge-down" fill="none" stroke={T.accent} strokeWidth="12" strokeLinecap="round" strokeLinejoin="round">
          <path d="M420 40 V130" /><path d="M388 100 L420 134 L452 100" />
        </g>
      )}
      {phase === "paid" && (
        <g className="tbl-pay-nudge-up" fill="none" stroke="#5a8a3d" strokeWidth="12" strokeLinecap="round" strokeLinejoin="round">
          <path d="M420 150 V60" /><path d="M388 92 L420 58 L452 92" />
        </g>
      )}
    </svg>
  );
}

/**
 * 주문기 화면에 뜬 QR을 이용자가 휴대폰 결제 앱으로 스캔하는 그림 (카페 주문기의 QR 결제와 같은 방식).
 * QR은 카페와 같은 교육용 고정 무늬이며 주소·결제 정보를 담지 않는다.
 */
function PayQrArt({ phase, method, methodName, label }: { phase: PayPhase; method: PayMethodId; methodName: string; label: string }) {
  const brand = PAY_BRAND[method] ?? { bg: T.accentSoft, ink: T.ink, mark: "" };
  const busy = phase === "reading" || phase === "approving";
  // 글자가 커진 만큼 QR 그림은 조금 줄여 안내와 버튼이 한 화면에 들어오게 한다 (보통 300px, 매우 크게 246px)
  const size = "calc(300px - 180px * (var(--text-scale, 1) - 1))";
  return (
    <div role="img" aria-label={label} style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:16 }}>
      <div aria-hidden="true" style={{ display:"flex", alignItems:"center", gap:12, padding:"8px 20px 8px 8px", borderRadius:999, background:T.surface, border:`1px solid ${T.line}` }}>
        <span style={{ width:44, height:44, borderRadius:12, background:brand.bg, color:brand.ink, display:"grid", placeItems:"center", fontSize:fs(24), fontWeight:800 }}>{brand.mark}</span>
        <span style={{ fontSize:fs(24), fontWeight:800, color:T.ink }}>{methodName}</span>
      </div>
      <div aria-hidden="true" style={{ position:"relative", width:size, height:size, flexShrink:0, boxSizing:"border-box", padding:20, borderRadius:22, background:"#fff",
        border:`4px solid ${phase === "paid" ? "#5a8a3d" : busy ? T.accent : T.line}` }}>
        <div style={{ width:"100%", height:"100%", opacity: phase === "guide" ? 1 : 0.25 }}>
          <PracticeQrCode color={T.ink} />
        </div>
        {busy && (
          <div style={{ position:"absolute", inset:0, display:"grid", placeItems:"center" }}>
            <span className="tbl-pay-spinner" style={{ width:84, height:84, borderWidth:10 }} />
          </div>
        )}
        {phase === "paid" && (
          <div style={{ position:"absolute", inset:0, display:"grid", placeItems:"center", color:"#3f7326" }}>
            <svg viewBox="0 0 24 24" width="120" height="120" fill="#fff" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10"/><polyline points="8 12.5 11 15.5 16 9.5"/>
            </svg>
          </div>
        )}
      </div>
    </div>
  );
}

function CheckoutModal({ cart, onClose, onCancelToCart, onCommit }:
  { cart: CartLine[]; onClose: () => void; onCancelToCart: () => void; onCommit: (lines: CartLine[]) => void }) {
  const { t, won, lang } = useI18n();
  const wb = payWordBreak(lang);
  const [method, setMethod] = useState<PayMethodId>("card");
  const [phase, setPhase] = useState<PayPhase>("select");
  // 결제(또는 후불 주문)를 시작한 순간의 주문 내용. 이후 단계는 이 값만 쓰므로 항목·옵션·수량·금액이 끝까지 같다.
  const [snapshot, setSnapshot] = useState<CartLine[] | null>(null);
  const lines = snapshot ?? cart;
  const total = lines.reduce((s, l) => s + l.lineTotal, 0);
  const kind = PAY_METHODS.find(m => m.id === method)?.kind ?? "card";
  const methodName = t(`tableOrder.checkout.methods.${method}`);

  // 빠르게 여러 번 눌러도 시작·조작·주문 확정이 한 번씩만 일어나게 막는다 (state 반영을 기다리지 않는 잠금)
  const startedRef = useRef(false);
  const actedRef = useRef(false);
  const committedRef = useRef(false);
  const commitRef = useRef(onCommit);
  commitRef.current = onCommit;
  const linesRef = useRef(lines);
  linesRef.current = lines;

  const shownAtRef = useRef(0);
  useLayoutEffect(() => { shownAtRef.current = performance.now(); }, [phase]);
  const settled = () => performance.now() - shownAtRef.current >= PAY_TAP_GUARD_MS;

  const start = () => {
    if (startedRef.current || cart.length === 0) return;
    startedRef.current = true;
    setSnapshot(cart);
    if (kind === "later") {
      // 후불: 결제 과정 없이 주문만 접수한다
      committedRef.current = true;
      onCommit(cart);
      setPhase("ordered");
    } else {
      setPhase("guide");
    }
  };
  // 카드 넣기 / (QR 스캔 뒤) 확인 — 이 조작이 있어야만 결제 처리로 넘어간다
  const act = () => {
    if (phase !== "guide" || actedRef.current || !settled()) return;
    actedRef.current = true;
    setPhase("reading");
  };
  // 조작을 기다리는 동안에만 취소할 수 있다. 주문은 만들어지지 않았고 장바구니는 그대로다.
  const cancel = () => { if (phase === "guide" && !actedRef.current) onCancelToCart(); };
  // 결제 완료 → 주문 완료 (카드 뽑기 / 주문 확인하기)
  const finish = () => { if (phase === "paid" && settled()) setPhase("ordered"); };
  // 주문 완료 화면 닫기
  const closeDone = () => { if (settled()) onClose(); };

  // 자동으로 넘어가는 단계. 단계가 바뀔 때만 타이머를 새로 걸므로 언어·글자 크기를 바꿔도 처음부터 다시 세지 않는다.
  // 화면을 벗어나면(닫기·전체 메뉴·종료 등) 정리 함수가 타이머를 지워, 뒤늦게 주문이 확정되지 않는다.
  useEffect(() => {
    let ms = 0;
    let next: (() => void) | null = null;
    if (phase === "reading") { ms = PAY_READ_MS; next = () => setPhase("approving"); }
    else if (phase === "approving") {
      ms = PAY_APPROVE_MS;
      next = () => {
        // 승인이 끝난 뒤에만 주문 내역을 확정하고 장바구니를 비운다 (한 번만)
        if (!committedRef.current) { committedRef.current = true; commitRef.current(linesRef.current); }
        setPhase("paid");
      };
    } else if (phase === "paid" && kind === "qr") { ms = PAY_PAID_MS; next = () => setPhase("ordered"); }
    if (!next) return;
    const id = window.setTimeout(next, ms);
    return () => window.clearTimeout(id);
  }, [phase, kind]);

  // ── 대화상자: 단계가 바뀌면 그 단계의 주 버튼(없으면 창)으로 초점 이동 · Tab은 창 안에서만 · Esc는 닫기/취소 ──
  const boxRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    (box.querySelector<HTMLElement>("[data-autofocus]:not([disabled])") ?? box).focus({ preventScroll: true });
  }, [phase]);
  // 닫히면 초점을 메뉴판의 장바구니 버튼으로 돌려준다
  useEffect(() => () => {
    window.setTimeout(() => {
      if (document.activeElement && document.activeElement !== document.body) return;
      document.querySelector<HTMLElement>("[data-tbl-cart-open]")?.focus({ preventScroll: true });
    }, 0);
  }, []);
  const busy = phase === "reading" || phase === "approving";
  const dismiss = phase === "select" ? onClose : phase === "ordered" ? closeDone : phase === "guide" ? cancel : null;
  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") { if (dismiss) { e.preventDefault(); dismiss(); } return; }
    if (e.key !== "Tab") return;
    const items = Array.from(boxRef.current?.querySelectorAll<HTMLElement>("button:not([disabled])") ?? []);
    if (items.length === 0) { e.preventDefault(); return; }
    const first = items[0], last = items[items.length - 1];
    const inside = boxRef.current?.contains(document.activeElement) && document.activeElement !== boxRef.current;
    if (e.shiftKey && (!inside || document.activeElement === first)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && (!inside || document.activeElement === last)) { e.preventDefault(); first.focus(); }
  };

  const backdrop: React.CSSProperties = { position:"absolute", inset:0, background:"rgba(22,18,14,0.6)", display:"flex", alignItems:"center", justifyContent:"center", zIndex:50 };
  const primaryBtn: React.CSSProperties = { flex:1, minWidth:0, minHeight:96, padding:"12px 20px", borderRadius:18, border:"none", cursor:"pointer", background:T.accent, color:T.accentInk, fontSize:fs(32), fontWeight:800, fontFamily:"inherit", wordBreak:wb, overflowWrap:"anywhere" };

  // ── 주문 완료 ──
  if (phase === "ordered") return (
    <div style={backdrop} onClick={closeDone}>
      <div ref={boxRef} className="tbl-co-dialog" role="dialog" aria-modal="true" aria-labelledby="tbl-co-done-title" tabIndex={-1} onKeyDown={onKeyDown}
        style={{ background:T.surface, borderRadius:32, width:680, maxHeight:"92%", overflowY:"auto", boxShadow:"0 24px 64px rgba(0,0,0,0.35)", outline:"none" }}
        onClick={e => e.stopPropagation()}>
        <div style={{ padding:"64px 52px 56px", display:"flex", flexDirection:"column", alignItems:"center", textAlign:"center", gap:14 }}>
          <div style={{ color:"#5a8a3d", marginBottom:12 }}>
            <svg aria-hidden="true" viewBox="0 0 24 24" width="100" height="100" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10"/><polyline points="9 12 11 14 15 10"/>
            </svg>
          </div>
          <h2 id="tbl-co-done-title" style={{ fontSize:fs(34), fontWeight:800, color:T.ink, margin:"4px 0", wordBreak:wb }}>{t("tableOrder.checkout.doneTitle")}</h2>
          <p style={{ fontSize:fs(24), color:T.inkMuted, margin:0, wordBreak:wb }}>{t("tableOrder.checkout.doneDesc")}</p>
          {/* 선불 결제일 때만 결제 내용을 보여 준다. 후불은 결제한 것이 아니므로 표시하지 않는다. */}
          {kind !== "later" && (
            <p data-tbl-paid-summary="" style={{ fontSize:fs(24), fontWeight:700, color:T.ink, margin:"8px 0 0", padding:"14px 24px", borderRadius:14, background:T.surface2, wordBreak:wb, overflowWrap:"anywhere" }}>
              {t("tableOrder.checkout.pay.paidSummary", { method: methodName, amount: won(total) })}
            </p>
          )}
          <button onClick={closeDone} data-autofocus=""
            style={{ width:"100%", minHeight:80, marginTop:24, padding:"10px 20px", borderRadius:18, border:"none", cursor:"pointer", background:T.accent, color:T.accentInk, fontSize:fs(28), fontWeight:700, fontFamily:"inherit" }}>
            {t("tableOrder.checkout.backToMenu")}
          </button>
        </div>
      </div>
    </div>
  );

  // ── 결제 진행 (안내 → 인식 → 승인 → 결제 완료) ──
  if (phase !== "select" && (kind === "card" || kind === "qr")) {
    const k = kind;
    const mainText =
      phase === "guide" ? (k === "card" ? t("tableOrder.checkout.pay.card.guideTitle") : t("tableOrder.checkout.pay.qr.guideTitle", { method: methodName }))
      : phase === "reading" ? t(`tableOrder.checkout.pay.${k}.reading`)
      : phase === "approving" ? t("tableOrder.checkout.pay.approving")
      : t("tableOrder.checkout.pay.paid");
    const subText =
      phase === "guide" ? (k === "card" ? t("tableOrder.checkout.pay.card.guideDesc") : t("tableOrder.checkout.pay.qr.guideDesc", { method: methodName }))
      : phase === "reading" ? t(`tableOrder.checkout.pay.${k}.readingDesc`)
      : phase === "approving" ? t("tableOrder.checkout.pay.approvingDesc")
      : t(`tableOrder.checkout.pay.${k}.paidDesc`);
    const artLabel = k === "card"
      ? t(phase === "paid" ? "tableOrder.checkout.pay.card.artRemove" : "tableOrder.checkout.pay.card.artInsert")
      : t("tableOrder.checkout.pay.qr.art", { method: methodName });
    return (
      <div style={backdrop}>
        <div ref={boxRef} className="tbl-co-dialog" role="dialog" aria-modal="true" aria-labelledby="tbl-co-pay-title" tabIndex={-1} onKeyDown={onKeyDown} data-tbl-pay-phase={phase}
          style={{ background:T.surface, borderRadius:32, width:880, maxHeight:"94%", display:"flex", flexDirection:"column", overflow:"hidden", boxShadow:"0 24px 64px rgba(0,0,0,0.35)", outline:"none" }}>
          {/* 처리 상태는 여기 한 곳에서만 화면 읽기 프로그램에 알린다 (자동으로 바뀌는 단계만) */}
          <div className="tbl-sr-only" role="status" aria-live="polite" aria-atomic="true">
            {phase === "guide" ? "" : `${mainText} ${subText}`}
          </div>

          <div style={{ padding:"28px 44px 22px", borderBottom:`1px solid ${T.line}`, display:"flex", justifyContent:"space-between", alignItems:"center", gap:16, flexShrink:0 }}>
            <h2 id="tbl-co-pay-title" style={{ fontSize:fs(36), fontWeight:800, color:T.ink, margin:0, minWidth:0, wordBreak:wb, overflowWrap:"anywhere" }}>
              {t("tableOrder.checkout.pay.title", { method: methodName })}
            </h2>
            {phase === "guide" && (
              <button onClick={cancel} data-tbl-pay-close="" aria-label={t("tableOrder.checkout.pay.cancel")} style={{ width:60, height:60, borderRadius:"50%", background:"rgba(0,0,0,0.06)", border:"none", fontSize:fs(28), cursor:"pointer", color:T.ink, flexShrink:0 }}>✕</button>
            )}
          </div>

          <div style={{ overflowY:"auto", flex:1, minHeight:0, padding:"22px 44px", display:"flex", flexDirection:"column", gap:20 }}>
            {/* 결제수단 · 금액 */}
            <div style={{ background:T.surface2, borderRadius:18, padding:"18px 28px", display:"flex", alignItems:"center", justifyContent:"space-between", flexWrap:"wrap", gap:"8px 24px" }}>
              <div style={{ minWidth:0 }}>
                <div style={{ fontSize:fs(20), fontWeight:700, color:T.inkMuted }}>{t("tableOrder.checkout.methodTitle")}</div>
                <div data-tbl-pay-method="" style={{ fontSize:fs(30), fontWeight:800, color:T.ink, wordBreak:wb, overflowWrap:"anywhere" }}>{methodName}</div>
              </div>
              <div style={{ textAlign:"right", marginLeft:"auto" }}>
                <div style={{ fontSize:fs(20), fontWeight:700, color:T.inkMuted }}>{t("tableOrder.checkout.amount")}</div>
                <div data-tbl-pay-amount="" style={{ fontSize:fs(44), fontWeight:800, color:T.accent, whiteSpace:"nowrap" }}>{won(total)}</div>
              </div>
            </div>

            <PaySteps kind={k} phase={phase} />

            {/* 안내 문구 (보이는 글자. 알림은 위의 status 영역이 맡는다) */}
            <div style={{ textAlign:"center" }}>
              <p data-tbl-pay-main="" style={{ display:"flex", alignItems:"center", justifyContent:"center", gap:16, fontSize:fsd(48), fontWeight:800, lineHeight:1.25, color: phase === "paid" ? "#3f7326" : T.ink, margin:0, wordBreak:wb, overflowWrap:"anywhere" }}>
                {busy && <span aria-hidden="true" className="tbl-pay-spinner" />}
                {phase === "paid" && (
                  <svg aria-hidden="true" viewBox="0 0 24 24" width="56" height="56" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink:0 }}>
                    <circle cx="12" cy="12" r="10"/><polyline points="8 12.5 11 15.5 16 9.5"/>
                  </svg>
                )}
                <span style={{ minWidth:0 }}>{mainText}</span>
              </p>
              <p data-tbl-pay-sub="" style={{ fontSize:fs(26), fontWeight:600, lineHeight:1.45, color:T.inkMuted, margin:"12px 0 0", wordBreak:wb, overflowWrap:"anywhere", textWrap:"balance" }}>{subText}</p>
            </div>

            <div style={{ display:"flex", justifyContent:"center", background:T.surface2, borderRadius:22, padding:"20px 24px" }}>
              {k === "card" ? <CardSlotArt phase={phase} label={artLabel} /> : <PayQrArt phase={phase} method={method} methodName={methodName} label={artLabel} />}
            </div>

            <p style={{ fontSize:fs(20), color:T.inkMuted, textAlign:"center", margin:0, wordBreak:wb }}>{t("tableOrder.checkout.pay.notice")}</p>
          </div>

          <div style={{ padding:"20px 44px 32px", borderTop:`1px solid ${T.line}`, flexShrink:0 }}>
            {phase === "guide" && (
              <div style={{ display:"flex", gap:16 }}>
                <button onClick={cancel} data-tbl-pay-cancel=""
                  style={{ flexShrink:0, minHeight:96, padding:"12px 30px", borderRadius:18, border:`2px solid ${T.line}`, cursor:"pointer", background:T.surface, color:T.ink, fontSize:fs(28), fontWeight:700, fontFamily:"inherit", wordBreak:wb }}>
                  {t("tableOrder.checkout.pay.cancel")}
                </button>
                <button onClick={act} data-autofocus="" data-tbl-pay-act="" style={primaryBtn}>
                  {t(k === "card" ? "tableOrder.checkout.pay.card.insert" : "tableOrder.checkout.pay.qr.confirm")}
                </button>
              </div>
            )}
            {busy && (
              <div style={{ display:"flex", alignItems:"center", gap:16 }}>
                <button disabled aria-describedby="tbl-co-locked"
                  style={{ flexShrink:0, minHeight:96, padding:"12px 30px", borderRadius:18, border:`2px solid ${T.line}`, background:"#eee7da", color:"#9a8c7b", fontSize:fs(28), fontWeight:700, fontFamily:"inherit", cursor:"not-allowed", wordBreak:wb }}>
                  {t("tableOrder.checkout.pay.cancel")}
                </button>
                <p id="tbl-co-locked" style={{ flex:1, minWidth:0, margin:0, fontSize:fs(24), fontWeight:600, lineHeight:1.4, color:T.inkMuted, wordBreak:wb, overflowWrap:"anywhere" }}>
                  {t("tableOrder.checkout.pay.cancelLocked")}
                </p>
              </div>
            )}
            {phase === "paid" && k === "card" && (
              <div style={{ display:"flex" }}>
                <button onClick={finish} data-autofocus="" data-tbl-pay-act="" style={primaryBtn}>
                  {t("tableOrder.checkout.pay.card.remove")}
                </button>
              </div>
            )}
            {phase === "paid" && k === "qr" && (
              <div style={{ display:"flex" }}>
                <button onClick={finish} data-autofocus="" data-tbl-pay-act="" style={primaryBtn}>
                  {t("tableOrder.checkout.pay.qr.next")}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ── 결제수단 선택 ──
  return (
    <div style={backdrop} onClick={onClose}>
      <div ref={boxRef} className="tbl-co-dialog" role="dialog" aria-modal="true" aria-labelledby="tbl-co-title" tabIndex={-1} onKeyDown={onKeyDown}
        style={{ background:T.surface, borderRadius:32, width:880, maxHeight:"90%", display:"flex", flexDirection:"column", overflow:"hidden", boxShadow:"0 24px 64px rgba(0,0,0,0.35)", outline:"none" }}
        onClick={e => e.stopPropagation()}>
        <div style={{ padding:"32px 44px 24px", borderBottom:`1px solid ${T.line}`, display:"flex", justifyContent:"space-between", alignItems:"center", flexShrink:0 }}>
          <h2 id="tbl-co-title" style={{ fontSize:fs(36), fontWeight:800, color:T.ink, margin:0 }}>{t("tableOrder.checkout.title")}</h2>
          <button onClick={onClose} aria-label={t("common.close")} style={{ width:60, height:60, borderRadius:"50%", background:"rgba(0,0,0,0.06)", border:"none", fontSize:fs(28), cursor:"pointer", color:T.ink }}>✕</button>
        </div>
        <div style={{ overflowY:"auto", flex:1, padding:"24px 44px" }}>
          <div style={{ background:T.surface2, borderRadius:18, padding:"24px 28px", marginBottom:24 }}>
            <div style={{ fontSize:fs(20), fontWeight:700, color:T.inkMuted, marginBottom:16, letterSpacing:"0.05em" }}>{t("tableOrder.checkout.summary")}</div>
            {lines.map((l, i) => (
              <div key={i} style={{ display:"flex", justifyContent:"space-between", gap:16, padding:"8px 0", fontSize:fs(24), color:T.ink }}>
                <span>{t(`tableOrder.menu.${l.id}.name`)} × {l.qty}</span><span style={{ flexShrink:0 }}>{won(l.lineTotal)}</span>
              </div>
            ))}
            <div style={{ height:1, background:T.line, margin:"14px 0" }} />
            <div style={{ display:"flex", justifyContent:"space-between", fontSize:fs(30), fontWeight:800, color:T.ink }}>
              <span>{t("tableOrder.checkout.total")}</span><span>{won(total)}</span>
            </div>
          </div>
          <div style={{ fontSize:fs(20), fontWeight:700, color:T.inkMuted, marginBottom:16, letterSpacing:"0.05em" }}>{t("tableOrder.checkout.methodTitle")}</div>
          {PAY_METHODS.map(m => (
            <button key={m.id} onClick={() => setMethod(m.id)} aria-pressed={method === m.id} data-tbl-method={m.id}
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
            <div style={{ fontSize:fs(40), fontWeight:800, color:T.ink }}>{won(total)}</div>
          </div>
          <button onClick={start} data-tbl-pay-start=""
            style={{ flex:1, minHeight:90, padding:"10px 20px", borderRadius:18, border:"none", cursor:"pointer", background:T.accent, color:T.accentInk, fontSize:fs(30), fontWeight:700, fontFamily:"inherit" }}>
            {kind === "later"
              ? t("tableOrder.checkout.payLaterOrder")
              : t("tableOrder.checkout.payWith", { method: methodName })}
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

  // 주문 확정: 결제 화면이 넘겨준 주문 내용(결제를 시작한 순간의 값)으로 내역을 만들고 장바구니를 비운다.
  // 선불은 승인 시뮬레이션이 끝난 뒤, 후불은 '후불로 주문하기'를 누른 때에 결제 화면이 한 번만 부른다.
  const commitOrder = (lines: CartLine[]) => {
    const time = formatClock(new Date());
    const newOrders: PastOrder[] = lines.map((line, i) => ({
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
                <button key={item.id} data-tbl-item={item.id} onClick={() => setOpenItem(item)}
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
            <button data-tbl-orders-open="" onClick={() => setShowOrders(true)}
              style={{ background:"transparent", border:`1px solid ${T.line}`, color:T.inkMuted,
                padding:"16px 24px", borderRadius:16, fontSize:fs(24), fontWeight:500, cursor:"pointer",
                display:"flex", alignItems:"center", gap:10, fontFamily:"inherit" }}>
              {t("tableOrder.footer.orders")}
            </button>
            <div style={{ display:"flex", gap:14 }}>
              {/* 홈버튼 제거됨 */}
              <button onClick={() => setShowCart(true)} data-tbl-cart-open=""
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
            onCancelToCart={() => { setShowCheckout(false); setShowCart(true); }}
            onCommit={commitOrder}
          />
        )}
      </>
      )}
    </div>
  );
}

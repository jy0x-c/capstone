import React, { useState } from "react";
import { useNavigate } from "react-router";
import LanguageToggle, { LangProvider, useLang, formatWon, type Lang } from "./LanguageToggle";
import "./TableOrderMain.css";

// ─── Theme (막걸리 우드) ──────────────────────────────────
const T = {
  bg: "#f7f1e8", surface: "#ffffff", surface2: "#faf5ec",
  sidebar: "#2a1f17", sidebarInk: "#f7f1e8", sidebarMuted: "#8a7866",
  accent: "#b8472d", accentInk: "#ffffff", accentSoft: "#f4ddd5",
  ink: "#2a1f17", inkMuted: "#7d6c5b", line: "#e6dcc9",
};

/** 한국어/영어 중 현재 언어의 글자를 고른다 */
const pick = (lang: Lang, ko: string, en: string) => (lang === "en" ? en : ko);

/** 하위 화면에서 현재 언어와 금액 표시 함수를 꺼낸다 */
function useTableText() {
  const lang = useLang();
  return { lang, fmt: (n: number) => formatWon(n, lang) };
}

// ─── Types ────────────────────────────────────────────────
// 화면에 보이는 글자는 한국어(기본 필드)와 영어(…En 필드)를 함께 둔다.
// 옵션 선택 상태의 키는 한국어 name / n 을 그대로 쓴다.
interface Choice { n: string; nEn: string; p: number; }
interface Opt { name: string; nameEn: string; required: boolean; choices: Choice[]; }
interface Item { id: string; name: string; nameEn: string; img: string; price: number; badge: string | null; desc: string; descEn: string; options: Opt[]; }
interface CartLine extends Item { qty: number; opts: Record<string, Choice>; lineTotal: number; }
interface PastOrder { id: string; time: string; name: string; nameEn: string; img: string; qty: number; price: number; status: "served" | "cooking"; }

// ─── Data ─────────────────────────────────────────────────
const RESTAURANT = {
  name: { ko: "전과한잔", en: "Jeongwa Hanjan" },
  branch: { ko: "캠퍼스점", en: "Campus Branch" },
  tableNo: "A-7",
};

const CATEGORIES: { id: string; name: string; nameEn: string; badge?: string; badgeEn?: string }[] = [
  { id: "jeon",    name: "전류",    nameEn: "Pancakes", badge: "추천", badgeEn: "Pick" },
  { id: "set",     name: "세트메뉴", nameEn: "Set Menu" },
  { id: "bokkeum", name: "볶음류",  nameEn: "Stir-Fry" },
  { id: "tang",    name: "탕류",    nameEn: "Stews" },
  { id: "side",    name: "사이드",  nameEn: "Sides" },
  { id: "sari",    name: "사리추가", nameEn: "Add-ons" },
  { id: "drink",   name: "주류",    nameEn: "Drinks" },
];

const ITEMS: Record<string, Item[]> = {
  jeon: [
    { id:"j1", name:"해물듬뿍파전", nameEn:"Seafood Pajeon", img:"/images/haemul-pajeon.jpg", price:20000, badge:null,
      desc:"통통한 새우와 오징어, 부추가 가득 들어간 시그니처 파전", descEn:"Our signature green onion pancake packed with plump shrimp, squid, and chives",
      options:[{ name:"사이즈", nameEn:"Size", required:true, choices:[{n:"기본",nEn:"Regular",p:0},{n:"라지",nEn:"Large",p:5000}] }] },
    { id:"j2", name:"육전쫄면세트", nameEn:"Beef Jeon & Jjolmyeon Set", img:"/images/yukjeon-set.jpg", price:25000, badge:"BEST",
      desc:"한우 육전과 매콤 쫄면의 황금 조합", descEn:"A perfect pairing of Korean beef pancakes and spicy chewy noodles",
      options:[{ name:"매운맛", nameEn:"Spice Level", required:true, choices:[{n:"순한맛",nEn:"Mild",p:0},{n:"보통맛",nEn:"Medium",p:0},{n:"매운맛",nEn:"Hot",p:0}] }] },
    { id:"j3", name:"오징어순대전", nameEn:"Stuffed Squid Jeon", img:"/images/ojingeo-sundae.jpg", price:22000, badge:null,
      desc:"통오징어 속을 가득 채운 전라도식 별미", descEn:"A Jeolla-style specialty: whole squid stuffed and pan-fried", options:[] },
    { id:"j4", name:"치즈 두부김치전", nameEn:"Cheese Tofu Kimchi Jeon", img:"/images/cheese-kimchi-jeon.jpg", price:19000, badge:"NEW",
      desc:"모짜렐라 치즈가 듬뿍, 묵은지의 깊은 맛", descEn:"Loaded with mozzarella and the deep flavor of aged kimchi",
      options:[{ name:"치즈 추가", nameEn:"Extra Cheese", required:false, choices:[{n:"없음",nEn:"None",p:0},{n:"추가 (+3,000원)",nEn:"Add (+₩3,000)",p:3000}] }] },
    { id:"j5", name:"모듬전 한상", nameEn:"Assorted Jeon Platter", img:"/images/modum-jeon.jpg", price:28000, badge:null,
      desc:"동그랑땡·녹두전·고추전·표고전 모듬 구성", descEn:"Meat patties, mung bean, stuffed pepper, and shiitake pancakes", options:[] },
    { id:"j6", name:"들기름 메밀전병", nameEn:"Buckwheat Crepe Rolls", img:"/images/memil-jeonbyeong.jpg", price:16000, badge:null,
      desc:"강원도식 메밀전병, 고소한 들기름 향", descEn:"Gangwon-style buckwheat rolls with nutty perilla oil", options:[] },
  ],
  set: [
    { id:"s3", name:"혼술 세트 (1인)", nameEn:"Solo Drink Set (1 person)", img:"/images/honsul-set.jpg", price:22000, badge:"NEW",
      desc:"미니 파전 + 막걸리 1잔", descEn:"Mini pajeon + 1 glass of makgeolli", options:[] },
  ],
  bokkeum: [
    { id:"b1", name:"낙지볶음",   nameEn:"Spicy Stir-Fried Octopus",         img:"/images/nakji-bokkeum.jpg",    price:23000, badge:"매운맛", desc:"산낙지의 쫄깃함, 매콤 양념", descEn:"Chewy fresh octopus in a spicy sauce", options:[] },
    { id:"b2", name:"오삼불고기", nameEn:"Spicy Squid & Pork Belly",         img:"/images/osam-bulgogi.jpg",     price:26000, badge:null,    desc:"오징어와 삼겹살의 매콤한 조화", descEn:"A spicy mix of squid and pork belly", options:[] },
    { id:"b3", name:"제육볶음",   nameEn:"Spicy Stir-Fried Pork",            img:"/images/jeyuk-bokkeum.jpg",    price:19000, badge:null,    desc:"고추장 양념 제육", descEn:"Pork in gochujang (red pepper paste) sauce", options:[] },
    { id:"b4", name:"닭갈비",     nameEn:"Dakgalbi (Spicy Chicken)",         img:"/images/dakgalbi.jpg",         price:22000, badge:null,    desc:"춘천식 닭갈비, 떡 사리 포함", descEn:"Chuncheon-style spicy chicken, with rice cakes", options:[] },
    { id:"b5", name:"주꾸미볶음", nameEn:"Spicy Stir-Fried Webfoot Octopus", img:"/images/jjukkumi-bokkeum.jpg", price:24000, badge:"매운맛", desc:"통주꾸미 매콤볶음", descEn:"Whole webfoot octopus stir-fried in a spicy sauce", options:[] },
  ],
  tang: [
    { id:"t1", name:"들깨 수제비", nameEn:"Perilla Sujebi",  img:"/images/sujebi.jpg",      price:14000, badge:null,   desc:"고소한 들깨 국물의 수제비", descEn:"Hand-torn noodle soup in a nutty perilla broth", options:[] },
    { id:"t2", name:"꽃게탕",      nameEn:"Blue Crab Stew",  img:"/images/kkotge-tang.jpg", price:32000, badge:"BEST", desc:"통꽃게 한 마리가 들어간 시원한 탕", descEn:"A refreshing stew with a whole blue crab", options:[] },
    { id:"t4", name:"감자탕",      nameEn:"Pork Bone Stew",  img:"/images/gamja-tang.jpg",  price:35000, badge:null,   desc:"묵은지 감자탕 (2-3인)", descEn:"Pork bone stew with aged kimchi (serves 2-3)", options:[] },
  ],
  drink: [
    { id:"d1", name:"우리쌀 막걸리",  nameEn:"Uri Rice Makgeolli",    img:"/images/makgeolli-uri.jpg",    price:7000, badge:"BEST", desc:"깔끔하고 청량한 우리 농가 막걸리", descEn:"Clean, refreshing makgeolli from local farms", options:[] },
    { id:"d3", name:"느린마을 막걸리", nameEn:"Neurin Maeul Makgeolli", img:"/images/makgeolli-neurin.jpg", price:9000, badge:null,  desc:"부드럽고 은은한 단맛", descEn:"Smooth with a gentle sweetness", options:[] },
    { id:"d4", name:"소주", nameEn:"Soju", img:"/images/soju.jpg", price:5000, badge:null,
      desc:"참이슬 / 처음처럼 택1", descEn:"Choose one: Chamisul / Chum Churum",
      options:[{ name:"종류", nameEn:"Type", required:true, choices:[{n:"참이슬 후레쉬",nEn:"Chamisul Fresh",p:0},{n:"처음처럼",nEn:"Chum Churum",p:0},{n:"새로",nEn:"Saero",p:0}] }] },
    { id:"d5", name:"맥주", nameEn:"Beer", img:"/images/beer.jpg", price:5000, badge:null,
      desc:"카스 / 테라 / 켈리 택1", descEn:"Choose one: Cass / Terra / Kelly",
      options:[{ name:"종류", nameEn:"Type", required:true, choices:[{n:"카스",nEn:"Cass",p:0},{n:"테라",nEn:"Terra",p:0},{n:"켈리",nEn:"Kelly",p:0}] }] },
    { id:"d6", name:"사이다 / 콜라", nameEn:"Lemon-Lime Soda / Cola", img:"/images/soda.jpg", price:3000, badge:null, desc:"", descEn:"",
      options:[{ name:"종류", nameEn:"Type", required:true, choices:[{n:"사이다",nEn:"Lemon-Lime Soda",p:0},{n:"콜라",nEn:"Cola",p:0}] }] },
  ],
  side: [
    { id:"sd1", name:"도토리묵 무침", nameEn:"Acorn Jelly Salad",          img:"/images/dotori-muk.jpg",  price:12000, badge:null, desc:"", descEn:"", options:[] },
    { id:"sd2", name:"골뱅이무침",    nameEn:"Spicy Sea Snail Salad",      img:"/images/golbaengi.jpg",   price:18000, badge:null, desc:"소면 포함", descEn:"Served with thin noodles", options:[] },
    { id:"sd3", name:"계란말이",      nameEn:"Rolled Omelette",            img:"/images/gyeran-mari.jpg", price:9000,  badge:null, desc:"명란 / 치즈 선택", descEn:"Choice of pollock roe or cheese", options:[] },
    { id:"sd4", name:"감자전",        nameEn:"Potato Pancake",             img:"/images/gamja-jeon.jpg",  price:13000, badge:null, desc:"강원도 감자 100%", descEn:"100% Gangwon potatoes", options:[] },
    { id:"sd5", name:"두부김치",      nameEn:"Tofu with Stir-Fried Kimchi", img:"/images/dubu-kimchi.jpg", price:15000, badge:null, desc:"묵은지 볶음 + 두부", descEn:"Stir-fried aged kimchi + tofu", options:[] },
    { id:"sd6", name:"오뎅탕",        nameEn:"Fish Cake Soup",             img:"/images/odeng-tang.jpg",  price:11000, badge:null, desc:"어묵 모둠탕", descEn:"Assorted fish cake soup", options:[] },
  ],
  sari: [
    { id:"sr1", name:"쫄면 사리", nameEn:"Extra Jjolmyeon Noodles", img:"/images/jjolmyeon-sari.jpg", price:3000, badge:null, desc:"", descEn:"", options:[] },
    { id:"sr2", name:"라면 사리", nameEn:"Extra Ramyeon Noodles",   img:"/images/ramyeon-sari.jpg",    price:2000, badge:null, desc:"", descEn:"", options:[] },
    { id:"sr3", name:"우동 사리", nameEn:"Extra Udon Noodles",      img:"/images/udon-sari.jpg",       price:3000, badge:null, desc:"", descEn:"", options:[] },
    { id:"sr4", name:"떡 사리",   nameEn:"Extra Rice Cakes",        img:"/images/tteok-sari.jpg",      price:2000, badge:null, desc:"", descEn:"", options:[] },
    { id:"sr5", name:"치즈 사리", nameEn:"Extra Cheese",            img:"/images/cheese-sari.jpg",     price:3000, badge:null, desc:"", descEn:"", options:[] },
  ],
};

const INITIAL_ORDERS: PastOrder[] = [
  { id:"o1", time:"19:42", name:"우리쌀 막걸리", nameEn:"Uri Rice Makgeolli", img:"/images/makgeolli-uri.jpg", qty:2, price:14000, status:"served"  },
  { id:"o2", time:"19:42", name:"해물듬뿍파전",  nameEn:"Seafood Pajeon",     img:"/images/haemul-pajeon.jpg", qty:1, price:20000, status:"served"  },
  { id:"o3", time:"20:15", name:"도토리묵 무침", nameEn:"Acorn Jelly Salad",  img:"/images/dotori-muk.jpg",    qty:1, price:12000, status:"cooking" },
];

// ─── Badge ────────────────────────────────────────────────
// 배지 종류는 한국어 데이터 값(BEST / NEW / 매운맛)으로 정하고, 글자만 언어에 맞게 바꾼다
const badgeKind = (badge: string) => badge === "BEST" ? "best" : badge === "NEW" ? "new" : "spicy";
const badgeText = (badge: string, lang: Lang) => badge === "매운맛" ? pick(lang, "매운맛", "SPICY") : badge;

function Badge({ kind, children }: { kind: string; children: React.ReactNode }) {
  const s = kind === "best"
    ? { background: "linear-gradient(180deg,#f0c050 0%,#d49a26 100%)", color: "#2a1f17" }
    : kind === "new" ? { background: T.accent, color: T.accentInk }
    : { background: "#e64a3a", color: "#fff" };
  return (
    <span style={{ ...s, fontSize:22, fontWeight:800, padding:"5px 14px", borderRadius:6, letterSpacing:"0.03em", whiteSpace:"nowrap" }}>
      {children}
    </span>
  );
}

// ─── Stepper ──────────────────────────────────────────────
function Stepper({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <div style={{ display:"flex", alignItems:"center", gap:8, background:T.surface2, border:`1px solid ${T.line}`, borderRadius:20, padding:6 }}>
      <button onClick={() => onChange(Math.max(1, value - 1))}
        style={{ width:72, height:72, borderRadius:14, border:"none", background:T.surface, fontSize:32, fontWeight:700, cursor:"pointer", color:T.ink }}>−</button>
      <span style={{ minWidth:50, textAlign:"center", fontSize:28, fontWeight:700, color:T.ink }}>{value}</span>
      <button onClick={() => onChange(Math.min(99, value + 1))}
        style={{ width:72, height:72, borderRadius:14, border:"none", background:T.surface, fontSize:32, fontWeight:700, cursor:"pointer", color:T.ink }}>+</button>
    </div>
  );
}

// ─── WelcomeScreen ────────────────────────────────────────
// 식당 주문 첫 화면. 여기에서만 한국어/영어를 고르고, '주문 시작하기'를 누르면 메뉴판으로 넘어간다
function WelcomeScreen({ onStart, onLangChange }: { onStart: () => void; onLangChange: (lang: Lang) => void }) {
  const { lang } = useTableText();
  return (
    <div style={{ height:"100%", display:"flex", flexDirection:"column", alignItems:"center", padding:"56px 64px 72px", boxSizing:"border-box" }}>
      <LanguageToggle lang={lang} onChange={onLangChange} accent={T.accent} accentInk={T.accentInk} />

      <div style={{ flex:1, display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", gap:22, textAlign:"center" }}>
        <div style={{ width:200, height:200, borderRadius:"50%", background:T.accent, color:T.accentInk, display:"grid", placeItems:"center", fontWeight:800, fontSize:96, boxShadow:"0 12px 32px rgba(184,71,45,0.3)" }}>전</div>
        <div style={{ fontSize:76, fontWeight:800, color:T.ink, letterSpacing:"-0.01em", marginTop:16 }}>{RESTAURANT.name[lang]}</div>
        <div style={{ fontSize:36, color:T.inkMuted, fontWeight:600 }}>{RESTAURANT.branch[lang]}</div>
        <div style={{ marginTop:28, background:T.surface, border:`2px solid ${T.line}`, borderRadius:24, padding:"18px 44px", fontSize:36, fontWeight:700, color:T.ink }}>
          {pick(lang, "테이블", "Table")} <span style={{ color:T.accent, fontWeight:800 }}>{RESTAURANT.tableNo}</span>
        </div>
        <p style={{ margin:"36px 0 0", fontSize:40, fontWeight:700, color:T.ink, lineHeight:1.5, wordBreak:"keep-all" }}>
          {lang === "en"
            ? <>Welcome!<br />Order right from your table.</>
            : <>어서 오세요!<br />테이블에서 바로 주문하세요.</>}
        </p>
      </div>

      <button onClick={onStart}
        style={{ width:"100%", height:150, borderRadius:28, border:"none", cursor:"pointer", background:T.accent, color:T.accentInk,
          fontSize:52, fontWeight:800, fontFamily:"inherit", boxShadow:"0 10px 0 #8f3622", display:"flex", alignItems:"center", justifyContent:"center", gap:20 }}>
        {pick(lang, "주문 시작하기", "Start Order")}
        <span aria-hidden="true" style={{ fontSize:64, fontWeight:400, lineHeight:1 }}>›</span>
      </button>
    </div>
  );
}

// ─── ItemDetailModal ──────────────────────────────────────
function ItemDetailModal({ item, onClose, onAdd }: { item: Item; onClose: () => void; onAdd: (line: CartLine) => void }) {
  const { lang, fmt } = useTableText();
  const [qty, setQty] = useState(1);
  const [opts, setOpts] = useState<Record<string, Choice>>(() => {
    const init: Record<string, Choice> = {};
    item.options.forEach(o => { if (o.required) init[o.name] = o.choices[0]; });
    return init;
  });
  const optsExtra = Object.values(opts).reduce((s, c) => s + (c?.p || 0), 0);
  const total = (item.price + optsExtra) * qty;
  const canAdd = item.options.every(o => !o.required || opts[o.name]);
  const itemName = pick(lang, item.name, item.nameEn);
  const itemDesc = pick(lang, item.desc, item.descEn);

  return (
    <div style={{ position:"absolute", inset:0, background:"rgba(22,18,14,0.6)", display:"flex", alignItems:"center", justifyContent:"center", zIndex:50 }}
      onClick={onClose}>
      <div style={{ background:T.surface, borderRadius:32, width:880, maxHeight:"92%", display:"flex", flexDirection:"column", overflow:"hidden", boxShadow:"0 24px 64px rgba(0,0,0,0.35)" }}
        onClick={e => e.stopPropagation()}>
        <div style={{ height:340, background:"#f5ece0", flexShrink:0, position:"relative", overflow:"hidden" }}>
          <img src={item.img} alt={itemName} style={{ width:"100%", height:"100%", objectFit:"cover", display:"block" }} />
          <button onClick={onClose}
            style={{ position:"absolute", top:20, right:20, width:64, height:64, borderRadius:"50%", background:"rgba(0,0,0,0.25)", border:"none", fontSize:28, cursor:"pointer", color:"#fff" }}>✕</button>
        </div>
        <div style={{ overflowY:"auto", padding:"32px 44px 0", flex:1 }}>
          <div style={{ display:"flex", alignItems:"center", gap:14, marginBottom:10 }}>
            {item.badge && <Badge kind={badgeKind(item.badge)}>{item.badge==="BEST"?"👑 ":""}{badgeText(item.badge, lang)}</Badge>}
            <h2 style={{ fontSize:40, fontWeight:800, color:T.ink, margin:0 }}>{itemName}</h2>
          </div>
          {itemDesc && <p style={{ fontSize:24, color:T.inkMuted, lineHeight:1.6, margin:"10px 0 20px" }}>{itemDesc}</p>}
          <div style={{ fontSize:44, fontWeight:800, color:T.accent, marginBottom:24 }}>{fmt(item.price)}</div>

          {item.options.map(o => (
            <div key={o.name} style={{ borderTop:`1px solid ${T.line}`, paddingTop:22, marginBottom:22 }}>
              <div style={{ display:"flex", alignItems:"center", gap:12, marginBottom:18 }}>
                <span style={{ fontSize:26, fontWeight:700, color:T.ink }}>{pick(lang, o.name, o.nameEn)}</span>
                <span style={{ fontSize:20, fontWeight:700, padding:"5px 14px", borderRadius:14,
                  background:o.required?T.accentSoft:T.line, color:o.required?T.accent:T.inkMuted }}>
                  {o.required ? pick(lang, "필수", "Required") : pick(lang, "선택", "Optional")}
                </span>
              </div>
              <div style={{ display:"flex", flexWrap:"wrap", gap:12 }}>
                {o.choices.map(c => (
                  <button key={c.n} onClick={() => setOpts({ ...opts, [o.name]: c })}
                    style={{ background:opts[o.name]?.n===c.n?T.accentSoft:T.surface2,
                      border:`1.5px solid ${opts[o.name]?.n===c.n?T.accent:T.line}`,
                      borderRadius:16, padding:"16px 28px", fontSize:24,
                      fontWeight:opts[o.name]?.n===c.n?700:500, cursor:"pointer",
                      color:opts[o.name]?.n===c.n?T.accent:T.ink, display:"flex", alignItems:"center", gap:10, fontFamily:"inherit" }}>
                    {pick(lang, c.n, c.nEn)}{c.p > 0 && <span style={{ fontSize:20, opacity:.7 }}>+{fmt(c.p)}</span>}
                  </button>
                ))}
              </div>
            </div>
          ))}

          <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", paddingTop:22, borderTop:`1px solid ${T.line}`, marginBottom:22 }}>
            <span style={{ fontSize:26, fontWeight:700, color:T.ink }}>{pick(lang, "수량", "Quantity")}</span>
            <Stepper value={qty} onChange={setQty} />
          </div>
        </div>
        <div style={{ padding:"24px 44px 36px", borderTop:`1px solid ${T.line}`, display:"flex", alignItems:"center", gap:22, background:T.surface, flexShrink:0 }}>
          <div style={{ flexShrink:0 }}>
            <div style={{ fontSize:20, color:T.inkMuted, fontWeight:500 }}>{pick(lang, "합계", "Total")}</div>
            <div style={{ fontSize:40, fontWeight:800, color:T.ink }}>{fmt(total)}</div>
          </div>
          <button disabled={!canAdd} onClick={() => onAdd({ ...item, qty, opts, lineTotal: total })}
            style={{ flex:1, height:90, borderRadius:18, border:"none", cursor:"pointer",
              background:canAdd?T.accent:"#ddd", color:canAdd?T.accentInk:"#aaa", fontSize:30, fontWeight:700, fontFamily:"inherit" }}>
            {pick(lang, "장바구니 담기", "Add to Cart")}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── CartModal ────────────────────────────────────────────
function CartModal({ cart, onClose, onUpdateQty, onRemove, onCheckout }:
  { cart: CartLine[]; onClose: () => void; onUpdateQty: (i: number, q: number) => void; onRemove: (i: number) => void; onCheckout: () => void }) {
  const { lang, fmt } = useTableText();
  const subtotal = cart.reduce((s, l) => s + l.lineTotal, 0);
  // 장바구니의 옵션 글자: 저장된 한국어 옵션 이름으로 원래 옵션을 찾아 현재 언어로 보여 준다
  const optText = (l: CartLine) => Object.entries(l.opts).map(([k, v]) => {
    const opt = l.options.find(o => o.name === k);
    return `${opt ? pick(lang, opt.name, opt.nameEn) : k}: ${pick(lang, v.n, v.nEn)}`;
  }).join(" / ");
  return (
    <div style={{ position:"absolute", inset:0, background:"rgba(22,18,14,0.6)", display:"flex", alignItems:"center", justifyContent:"center", zIndex:50 }}
      onClick={onClose}>
      <div style={{ background:T.surface, borderRadius:32, width:920, maxHeight:"90%", display:"flex", flexDirection:"column", overflow:"hidden", boxShadow:"0 24px 64px rgba(0,0,0,0.35)" }}
        onClick={e => e.stopPropagation()}>
        <div style={{ padding:"32px 44px 24px", borderBottom:`1px solid ${T.line}`, display:"flex", justifyContent:"space-between", alignItems:"center", flexShrink:0 }}>
          <h2 style={{ fontSize:36, fontWeight:800, color:T.ink, margin:0 }}>{pick(lang, "장바구니", "Cart")}</h2>
          <button onClick={onClose} style={{ width:60, height:60, borderRadius:"50%", background:"rgba(0,0,0,0.06)", border:"none", fontSize:28, cursor:"pointer", color:T.ink }}>✕</button>
        </div>

        {cart.length === 0 ? (
          <div style={{ flex:1, display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", gap:24, padding:"80px 0" }}>
            <span style={{ fontSize:100 }}>🍽</span>
            <div style={{ fontSize:28, color:T.inkMuted }}>{pick(lang, "아직 담은 메뉴가 없어요", "Your cart is empty")}</div>
            <button onClick={onClose}
              style={{ background:T.surface, border:`1px solid ${T.line}`, borderRadius:18, padding:"18px 40px", fontSize:26, fontWeight:700, cursor:"pointer", color:T.ink, fontFamily:"inherit" }}>
              {pick(lang, "메뉴 보러가기", "Browse Menu")}
            </button>
          </div>
        ) : (
          <>
            <div style={{ flex:1, overflowY:"auto" }}>
              {cart.map((l, i) => (
                <div key={i} style={{ display:"grid", gridTemplateColumns:"120px 1fr auto", gap:24, padding:"24px 44px", borderBottom:`1px solid ${T.line}`, alignItems:"center" }}>
                  <div style={{ width:120, height:120, borderRadius:18, background:"#f5ece0", overflow:"hidden", flexShrink:0 }}>
                    <img src={l.img} alt={pick(lang, l.name, l.nameEn)} style={{ width:"100%", height:"100%", objectFit:"cover", display:"block" }} />
                  </div>
                  <div>
                    <div style={{ fontSize:28, fontWeight:700, color:T.ink, marginBottom:6 }}>{pick(lang, l.name, l.nameEn)}</div>
                    {Object.values(l.opts).length > 0 && (
                      <div style={{ fontSize:22, color:T.inkMuted, marginBottom:6 }}>
                        {optText(l)}
                      </div>
                    )}
                    <div style={{ fontSize:28, fontWeight:700, color:T.accent }}>{fmt(l.lineTotal)}</div>
                  </div>
                  <div style={{ display:"flex", flexDirection:"column", gap:14, alignItems:"flex-end" }}>
                    <Stepper value={l.qty} onChange={q => onUpdateQty(i, q)} />
                    <button onClick={() => onRemove(i)}
                      style={{ background:"none", border:"none", color:T.inkMuted, fontSize:22, cursor:"pointer", textDecoration:"underline", fontFamily:"inherit" }}>{pick(lang, "삭제", "Remove")}</button>
                  </div>
                </div>
              ))}
            </div>
            <div style={{ padding:"24px 44px 36px", borderTop:`1px solid ${T.line}`, display:"flex", alignItems:"center", gap:22, flexShrink:0 }}>
              <div style={{ flexShrink:0 }}>
                <div style={{ fontSize:20, color:T.inkMuted, fontWeight:500 }}>{pick(lang, "주문 합계", "Order Total")}</div>
                <div style={{ fontSize:40, fontWeight:800, color:T.ink }}>{fmt(subtotal)}</div>
              </div>
              <button onClick={onCheckout}
                style={{ flex:1, height:90, borderRadius:18, border:"none", cursor:"pointer", background:T.accent, color:T.accentInk, fontSize:30, fontWeight:700, fontFamily:"inherit" }}>
                {pick(lang, "주문하기", "Place Order")} ({cart.reduce((s, l) => s + l.qty, 0)})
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
  const { lang, fmt } = useTableText();
  const total = orders.reduce((s, o) => s + o.price, 0);
  return (
    <div style={{ position:"absolute", inset:0, background:"rgba(22,18,14,0.6)", display:"flex", alignItems:"center", justifyContent:"center", zIndex:50 }}
      onClick={onClose}>
      <div style={{ background:T.surface, borderRadius:32, width:880, maxHeight:"85%", display:"flex", flexDirection:"column", overflow:"hidden", boxShadow:"0 24px 64px rgba(0,0,0,0.35)" }}
        onClick={e => e.stopPropagation()}>
        <div style={{ padding:"32px 44px 24px", borderBottom:`1px solid ${T.line}`, display:"flex", justifyContent:"space-between", alignItems:"center", flexShrink:0 }}>
          <h2 style={{ fontSize:36, fontWeight:800, color:T.ink, margin:0 }}>{pick(lang, "주문 내역", "Order History")}</h2>
          <button onClick={onClose} style={{ width:60, height:60, borderRadius:"50%", background:"rgba(0,0,0,0.06)", border:"none", fontSize:28, cursor:"pointer", color:T.ink }}>✕</button>
        </div>
        <div style={{ overflowY:"auto", flex:1 }}>
          {orders.map(o => (
            <div key={o.id} style={{ display:"grid", gridTemplateColumns:"80px 1fr auto", gap:24, alignItems:"center", padding:"24px 44px", borderBottom:`1px solid ${T.line}` }}>
              <div style={{ fontFamily:"monospace", fontSize:22, color:T.inkMuted, textAlign:"center" }}>{o.time}</div>
              <div>
                <div style={{ fontSize:26, fontWeight:600, color:T.ink }}>{pick(lang, o.name, o.nameEn)} <span style={{ color:T.inkMuted, fontWeight:500 }}>× {o.qty}</span></div>
                <div style={{ fontSize:22, marginTop:6, color:o.status==="served"?"#5a8a3d":T.accent }}>
                  {o.status === "served" ? pick(lang, "● 서빙 완료", "● Served") : pick(lang, "● 조리 중", "● Cooking")}
                </div>
              </div>
              <div style={{ fontSize:26, fontWeight:700, color:T.ink }}>{fmt(o.price * o.qty)}</div>
            </div>
          ))}
        </div>
        <div style={{ padding:"24px 44px 36px", borderTop:`1px solid ${T.line}`, display:"flex", justifyContent:"space-between", alignItems:"center", flexShrink:0 }}>
          <div>
            <div style={{ fontSize:20, color:T.inkMuted }}>{pick(lang, "현재까지 총액", "Total so far")}</div>
            <div style={{ fontSize:40, fontWeight:800, color:T.ink }}>{fmt(total)}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── CallStaffModal ───────────────────────────────────────
const CALL_REASONS = [
  { id: "water",   ko: "물 / 잔 추가",  en: "Water / Glasses" },
  { id: "cutlery", ko: "수저 / 앞접시", en: "Utensils / Plates" },
  { id: "change",  ko: "주문 변경",     en: "Change Order" },
  { id: "bill",    ko: "계산서 요청",   en: "Request Bill" },
  { id: "other",   ko: "기타 문의",     en: "Other" },
];

function CallStaffModal({ onClose }: { onClose: () => void }) {
  const { lang } = useTableText();
  const [sent, setSent] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);

  return (
    <div style={{ position:"absolute", inset:0, background:"rgba(22,18,14,0.6)", display:"flex", alignItems:"center", justifyContent:"center", zIndex:50 }}
      onClick={!sent ? onClose : undefined}>
      <div style={{ background:T.surface, borderRadius:32, width:760, overflow:"hidden", boxShadow:"0 24px 64px rgba(0,0,0,0.35)" }}
        onClick={e => e.stopPropagation()}>
        {sent ? (
          <div style={{ padding:"64px 52px 56px", display:"flex", flexDirection:"column", alignItems:"center", textAlign:"center", gap:14 }}>
            <div style={{ color:"#5a8a3d", marginBottom:12 }}>
              <svg viewBox="0 0 24 24" width="100" height="100" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>
              </svg>
            </div>
            <h2 style={{ fontSize:34, fontWeight:800, color:T.ink, margin:"4px 0" }}>{pick(lang, "직원을 호출했어요", "We've called a staff member")}</h2>
            <p style={{ fontSize:24, color:T.inkMuted, marginBottom:24 }}>{pick(lang, "잠시만 기다려 주세요 — 곧 도와드릴게요", "Please wait a moment — we'll be right with you")}</p>
            <button onClick={onClose}
              style={{ width:"100%", height:80, borderRadius:18, border:"none", cursor:"pointer", background:T.accent, color:T.accentInk, fontSize:28, fontWeight:700, fontFamily:"inherit" }}>
              {pick(lang, "확인", "OK")}
            </button>
          </div>
        ) : (
          <>
            <div style={{ padding:"32px 44px 24px", borderBottom:`1px solid ${T.line}`, display:"flex", justifyContent:"space-between", alignItems:"center" }}>
              <h2 style={{ fontSize:36, fontWeight:800, color:T.ink, margin:0 }}>{pick(lang, "직원 호출", "Call Staff")}</h2>
              <button onClick={onClose} style={{ width:60, height:60, borderRadius:"50%", background:"rgba(0,0,0,0.06)", border:"none", fontSize:28, cursor:"pointer", color:T.ink }}>✕</button>
            </div>
            <p style={{ padding:"20px 44px 8px", fontSize:24, color:T.inkMuted, margin:0 }}>{pick(lang, "필요한 항목을 선택해 주세요", "What do you need?")}</p>
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:16, padding:"18px 44px 32px" }}>
              {CALL_REASONS.map(r => (
                <button key={r.id} onClick={() => setSelected(r.id)}
                  style={{ background:selected===r.id?T.accentSoft:T.surface2,
                    border:`1.5px solid ${selected===r.id?T.accent:T.line}`,
                    borderRadius:18, padding:"30px 20px", fontSize:26, fontWeight:600,
                    cursor:"pointer", color:selected===r.id?T.accent:T.ink, textAlign:"center", fontFamily:"inherit" }}>
                  {r[lang]}
                </button>
              ))}
            </div>
            <div style={{ padding:"0 44px 44px" }}>
              <button disabled={!selected} onClick={() => setSent(true)}
                style={{ width:"100%", height:80, borderRadius:18, border:"none", cursor:"pointer",
                  background:selected?T.accent:"#ddd", color:selected?T.accentInk:"#aaa", fontSize:28, fontWeight:700, fontFamily:"inherit" }}>
                {pick(lang, "호출하기", "Call")}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ─── CheckoutModal ────────────────────────────────────────
const PAY_METHODS = [
  { id:"card",  name:"신용카드",   nameEn:"Credit Card", icon:"💳" },
  { id:"kakao", name:"카카오페이", nameEn:"Kakao Pay",   icon:"K" },
  { id:"naver", name:"네이버페이", nameEn:"Naver Pay",   icon:"N" },
  { id:"later", name:"후불 결제",  nameEn:"Pay Later",   icon:"⏱" },
];

function CheckoutModal({ cart, onClose, onDone }:
  { cart: CartLine[]; onClose: () => void; onDone: () => void }) {
  const { lang, fmt } = useTableText();
  const [method, setMethod] = useState("card");
  const [done, setDone] = useState(false);
  const subtotal = cart.reduce((s, l) => s + l.lineTotal, 0);
  const methodName = (id: string) => {
    const m = PAY_METHODS.find(x => x.id === id);
    return m ? pick(lang, m.name, m.nameEn) : "";
  };

  if (done) return (
    <div style={{ position:"absolute", inset:0, background:"rgba(22,18,14,0.6)", display:"flex", alignItems:"center", justifyContent:"center", zIndex:50 }}
      onClick={onDone}>
      <div style={{ background:T.surface, borderRadius:32, width:680, overflow:"hidden", boxShadow:"0 24px 64px rgba(0,0,0,0.35)" }}
        onClick={e => e.stopPropagation()}>
        <div style={{ padding:"64px 52px 56px", display:"flex", flexDirection:"column", alignItems:"center", textAlign:"center", gap:14 }}>
          <div style={{ color:"#5a8a3d", marginBottom:12 }}>
            <svg viewBox="0 0 24 24" width="100" height="100" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10"/><polyline points="9 12 11 14 15 10"/>
            </svg>
          </div>
          <h2 style={{ fontSize:34, fontWeight:800, color:T.ink, margin:"4px 0" }}>{pick(lang, "주문이 완료됐어요", "Your order is complete")}</h2>
          <p style={{ fontSize:24, color:T.inkMuted, marginBottom:24 }}>{pick(lang, "조리가 시작되면 알려드릴게요", "We'll let you know when cooking starts")}</p>
          <button onClick={onDone}
            style={{ width:"100%", height:80, borderRadius:18, border:"none", cursor:"pointer", background:T.accent, color:T.accentInk, fontSize:28, fontWeight:700, fontFamily:"inherit" }}>
            {pick(lang, "메뉴로 돌아가기", "Back to Menu")}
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
          <h2 style={{ fontSize:36, fontWeight:800, color:T.ink, margin:0 }}>{pick(lang, "결제", "Payment")}</h2>
          <button onClick={onClose} style={{ width:60, height:60, borderRadius:"50%", background:"rgba(0,0,0,0.06)", border:"none", fontSize:28, cursor:"pointer", color:T.ink }}>✕</button>
        </div>
        <div style={{ overflowY:"auto", flex:1, padding:"24px 44px" }}>
          <div style={{ background:T.surface2, borderRadius:18, padding:"24px 28px", marginBottom:24 }}>
            <div style={{ fontSize:20, fontWeight:700, color:T.inkMuted, marginBottom:16, letterSpacing:"0.05em" }}>{pick(lang, "주문 요약", "Order Summary")}</div>
            {cart.map((l, i) => (
              <div key={i} style={{ display:"flex", justifyContent:"space-between", padding:"8px 0", fontSize:24, color:T.ink }}>
                <span>{pick(lang, l.name, l.nameEn)} × {l.qty}</span><span>{fmt(l.lineTotal)}</span>
              </div>
            ))}
            <div style={{ height:1, background:T.line, margin:"14px 0" }} />
            <div style={{ display:"flex", justifyContent:"space-between", fontSize:30, fontWeight:800, color:T.ink }}>
              <span>{pick(lang, "합계", "Total")}</span><span>{fmt(subtotal)}</span>
            </div>
          </div>
          <div style={{ fontSize:20, fontWeight:700, color:T.inkMuted, marginBottom:16, letterSpacing:"0.05em" }}>{pick(lang, "결제 수단", "Payment Method")}</div>
          {PAY_METHODS.map(m => (
            <button key={m.id} onClick={() => setMethod(m.id)}
              style={{ width:"100%", background:method===m.id?T.accentSoft:T.surface,
                border:`1.5px solid ${method===m.id?T.accent:T.line}`,
                borderRadius:16, padding:"18px 24px", display:"flex", alignItems:"center", gap:20,
                cursor:"pointer", fontFamily:"inherit", fontSize:26, fontWeight:600, color:T.ink, marginBottom:14 }}>
              <span style={{ width:60, height:60, borderRadius:14, background:T.surface2, display:"grid", placeItems:"center", fontSize:28, fontWeight:800, flexShrink:0 }}>{m.icon}</span>
              <span style={{ flex:1, textAlign:"left" }}>{pick(lang, m.name, m.nameEn)}</span>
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
            <div style={{ fontSize:20, color:T.inkMuted, fontWeight:500 }}>{pick(lang, "결제 금액", "Amount")}</div>
            <div style={{ fontSize:40, fontWeight:800, color:T.ink }}>{fmt(subtotal)}</div>
          </div>
          <button onClick={() => setDone(true)}
            style={{ flex:1, height:90, borderRadius:18, border:"none", cursor:"pointer", background:T.accent, color:T.accentInk, fontSize:30, fontWeight:700, fontFamily:"inherit" }}>
            {lang === "en" ? `Pay with ${methodName(method)}` : `${methodName(method)}로 결제`}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Main ─────────────────────────────────────────────────
export default function TableOrderPage() {
  const navigate = useNavigate();
  // 첫 화면(언어 선택 + 주문 시작)을 지나면 메뉴판을 보여 준다. 다시 들어오면 첫 화면·한국어부터 시작한다
  const [started, setStarted] = useState(false);
  const [lang, setLang] = useState<Lang>("ko");
  const [activeCat, setActiveCat] = useState("jeon");
  const [openItem, setOpenItem] = useState<Item | null>(null);
  const [showCart, setShowCart] = useState(false);
  const [showOrders, setShowOrders] = useState(false);
  const [showCall, setShowCall] = useState(false);
  const [showCheckout, setShowCheckout] = useState(false);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [orders, setOrders] = useState<PastOrder[]>(INITIAL_ORDERS);
  const [bigText, setBigText] = useState(false);

  const fmt = (n: number) => formatWon(n, lang);
  const items = ITEMS[activeCat] || [];
  const cartCount = cart.reduce((s, l) => s + l.qty, 0);
  const cartTotal = cart.reduce((s, l) => s + l.lineTotal, 0);
  const cat = CATEGORIES.find(c => c.id === activeCat);
  const fs = bigText ? 1.15 : 1;

  const addToCart = (line: CartLine) => { setCart(prev => [...prev, line]); setOpenItem(null); };

  const handleCheckoutDone = () => {
    const now = new Date();
    const time = `${String(now.getHours()).padStart(2,"0")}:${String(now.getMinutes()).padStart(2,"0")}`;
    const newOrders: PastOrder[] = cart.map((line, i) => ({
      id: `order-${Date.now()}-${i}`,
      time,
      name: line.name,
      nameEn: line.nameEn,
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
    <LangProvider value={lang}>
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
          <WelcomeScreen onStart={() => setStarted(true)} onLangChange={setLang} />
        </div>
      ) : (
      <>
        {/* ─── Sidebar ─── */}
        <aside style={{ width:320, background:T.sidebar, display:"flex", flexDirection:"column", flexShrink:0, overflow:"hidden" }}>
          <div style={{ padding:"30px 20px 24px", display:"flex", flexDirection:"column", alignItems:"center", gap:10, borderBottom:`1px solid rgba(255,255,255,0.07)`, flexShrink:0 }}>
            <div style={{ width:86, height:86, borderRadius:"50%", background:T.accent, color:T.accentInk, display:"grid", placeItems:"center", fontWeight:800, fontSize:36 }}>전</div>
            <div style={{ fontSize:26, fontWeight:800, color:T.sidebarInk, letterSpacing:"-0.01em" }}>{RESTAURANT.name[lang]}</div>
            <div style={{ fontSize:20, color:T.sidebarMuted }}>{RESTAURANT.branch[lang]}</div>
          </div>
          <nav style={{ flex:1, overflowY:"auto", display:"flex", flexDirection:"column", padding:"10px 0", gap:2 }}>
            {CATEGORIES.map(c => (
              <button key={c.id} onClick={() => setActiveCat(c.id)}
                style={{ background:activeCat===c.id?T.bg:"none", border:"none",
                  color:activeCat===c.id?T.ink:T.sidebarMuted, textAlign:"left",
                  padding:"20px 28px", fontSize:26*fs, fontWeight:activeCat===c.id?700:500,
                  borderRadius:activeCat===c.id?"12px 0 0 12px":"12px",
                  cursor:"pointer", lineHeight:1.3, marginRight:activeCat===c.id?-1:0,
                  display:"flex", alignItems:"center", gap:14, fontFamily:"inherit" }}>
                {pick(lang, c.name, c.nameEn)}
                {c.badge && (
                  <span style={{ fontSize:18, fontWeight:700, background:T.accent, color:T.accentInk, padding:"3px 12px", borderRadius:12 }}>{pick(lang, c.badge, c.badgeEn || c.badge)}</span>
                )}
              </button>
            ))}
          </nav>
          <button onClick={() => setShowCall(true)}
            style={{ margin:"0 20px 24px", background:"rgba(255,255,255,0.06)", color:T.sidebarInk,
              border:"1px solid rgba(255,255,255,0.1)", borderRadius:18, padding:"18px 8px",
              fontSize:22, fontWeight:600, display:"flex", flexDirection:"column", alignItems:"center", gap:10, cursor:"pointer", fontFamily:"inherit" }}>
            <svg viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10 21a2 2 0 0 0 4 0"/>
            </svg>
            {pick(lang, "직원 호출", "Call Staff")}
          </button>
        </aside>

        {/* ─── Main ─── */}
        <main style={{ flex:1, display:"flex", flexDirection:"column", overflow:"hidden" }}>
          {/* TopBar */}
          <header style={{ height:100, padding:"0 36px", display:"flex", alignItems:"center", justifyContent:"space-between", borderBottom:`1px solid ${T.line}`, flexShrink:0 }}>
            <div style={{ display:"flex", alignItems:"baseline", gap:16 }}>
              <span style={{ fontSize:38*fs, fontWeight:800, color:T.accent }}>{cat ? pick(lang, cat.name, cat.nameEn) : ""}</span>
              <span style={{ fontSize:24, color:T.inkMuted }}>{pick(lang, "전체보기", "View All")}</span>
            </div>
            <div style={{ display:"flex", alignItems:"center", gap:18 }}>
              <button onClick={() => setBigText(v => !v)}
                style={{ background:"none", border:`1px solid ${T.line}`, borderRadius:14, padding:"8px 22px", fontSize:bigText?32:26, fontWeight:700, cursor:"pointer", color:bigText?T.accent:T.inkMuted, fontFamily:"inherit" }}>{pick(lang, "가", "A")}</button>
              <div style={{ background:T.accent, color:T.accentInk, padding:"10px 26px 14px", borderRadius:"0 0 20px 20px", textAlign:"center", marginTop:-10 }}>
                <span style={{ display:"block", fontSize:16, fontWeight:600, letterSpacing:"0.08em", opacity:.85 }}>Table</span>
                <span style={{ display:"block", fontSize:30*fs, fontWeight:800, lineHeight:1 }}>{RESTAURANT.tableNo}</span>
              </div>
            </div>
          </header>

          {/* Menu grid */}
          <div style={{ flex:1, overflowY:"auto", padding:24 }}>
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:20, alignContent:"start" }}>
              {items.map(item => (
                <button key={item.id} onClick={() => setOpenItem(item)}
                  style={{ background:T.surface, border:`1px solid ${T.line}`, borderRadius:22, padding:0,
                    cursor:"pointer", textAlign:"left", boxShadow:"0 2px 0 #ece3d0", overflow:"hidden", display:"flex", flexDirection:"column" }}>
                  <div style={{ aspectRatio:"4/3", background:"#f5ece0", position:"relative", overflow:"hidden", width:"100%" }}>
                    <img src={item.img} alt={pick(lang, item.name, item.nameEn)} style={{ width:"100%", height:"100%", objectFit:"cover", display:"block" }} />
                    {item.badge && (
                      <div style={{ position:"absolute", top:14, left:14 }}>
                        <Badge kind={badgeKind(item.badge)}>
                          {item.badge==="BEST"?"👑 ":""}{badgeText(item.badge, lang)}
                        </Badge>
                      </div>
                    )}
                  </div>
                  <div style={{ padding:"20px 24px 24px", display:"flex", flexDirection:"column", gap:6 }}>
                    <div style={{ fontSize:28*fs, fontWeight:700, color:T.ink, lineHeight:1.3 }}>{pick(lang, item.name, item.nameEn)}</div>
                    <div style={{ fontSize:32*fs, fontWeight:800, color:T.ink, letterSpacing:"-0.01em" }}>{fmt(item.price)}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* CartBar */}
          <footer style={{ height:130, padding:"0 32px", borderTop:`1px solid ${T.line}`, display:"flex", alignItems:"center", justifyContent:"space-between", background:T.surface2, flexShrink:0 }}>
            <button onClick={() => setShowOrders(true)}
              style={{ background:"transparent", border:`1px solid ${T.line}`, color:T.inkMuted,
                padding:"16px 24px", borderRadius:16, fontSize:24, fontWeight:500, cursor:"pointer",
                display:"flex", alignItems:"center", gap:10, fontFamily:"inherit" }}>
              {pick(lang, "주문 내역", "Order History")}
            </button>
            <div style={{ display:"flex", gap:14 }}>
              {/* 홈버튼 제거됨 */}
              <button onClick={() => setShowCart(true)}
                style={{ background:T.accent, color:T.accentInk, padding:"0 36px", height:80,
                  borderRadius:16, fontSize:26, fontWeight:700, cursor:"pointer", border:"none",
                  fontFamily:"inherit", display:"flex", alignItems:"center", gap:14 }}>
                {pick(lang, "장바구니", "Cart")}
                {cartCount > 0 && <span style={{ background:"rgba(255,255,255,0.25)", borderRadius:12, padding:"4px 14px", fontSize:22, minWidth:36, textAlign:"center" }}>{cartCount}</span>}
                {cartCount > 0 && <span style={{ fontSize:22, opacity:.9, fontWeight:600 }}>{fmt(cartTotal)}</span>}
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
    </LangProvider>
  );
}

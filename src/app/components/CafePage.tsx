import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router";
import CafeStartScreen, { getOrderType, type OrderType } from "./CafeStartScreen";
import { OptionGroup, TempIcon, SizeIcon, ShotIcon, SweetIcon, ToppingIcon } from "./CafeOptionCards";
import { useI18n } from "../i18n";
import { useKioskNotice } from "./KioskNotice";
import { fs, fsd } from "../settings";
import { PracticeQrCode } from "./PracticeQrCode";

// 카테고리 ID. 화면 이름은 번역 리소스 cafe.tabs.<id>
type Tab = 'recommended' | 'coffee' | 'beverage' | 'tea' | 'food';
type Temp = 'HOT' | 'ICE';
type OptionsPhase = 'review' | 'payment';

/*
 * 메뉴별로 고를 수 있는 온도. 이 앱의 메뉴 규칙이며 실제 매장의 판매 정책을 옮긴 것이 아니다.
 * 첫 번째 값이 기본 온도이고(상품을 열거나 초기화하면 이 값으로 돌아감), 빈 배열은 온도가 없는 푸드다.
 */
const HOT_ICE: readonly Temp[] = ['HOT', 'ICE'];
const HOT_ONLY: readonly Temp[] = ['HOT'];
const ICE_ONLY: readonly Temp[] = ['ICE'];
const NO_TEMP: readonly Temp[] = [];

// 메뉴 이름은 번역 리소스 cafe.menu.m<id> 에 있다 (menuKey 참고)
interface MenuItem {
  id: number;
  price: number;
  emoji: string;
  gradient: string;
  temps: readonly Temp[];
  tabs: Tab[];
}

const defaultTemp = (menu: MenuItem): Temp | null => menu.temps[0] ?? null;
const isTempAllowed = (menu: MenuItem, temp: Temp | null) =>
  temp === null ? menu.temps.length === 0 : menu.temps.includes(temp);

type SizeOpt = 'regular' | 'large';
type ShotOpt = 0 | 1 | 2;
type SweetOpt = null | 'condensedMilk' | 'stevia';
type ToppingOpt = null | 'whip' | 'pearl';
interface PopupOptions { size: SizeOpt; shot: ShotOpt; sweetness: SweetOpt; topping: ToppingOpt }

// 옵션 종류와 추가 금액은 여기 한 곳에서만 정한다. 카드 표시·선택 옵션 문구·추가 금액 계산이 모두 이 표를 쓴다.
// labelKey는 번역 리소스 cafe.options.<labelKey>
interface PricedChoice<V> { value: V; labelKey: string; price: number }
const SIZE_CHOICES: PricedChoice<SizeOpt>[] = [
  { value: 'regular', labelKey: 'size.regular', price: 0 },
  { value: 'large',   labelKey: 'size.large',   price: 500 },
];
const SHOT_CHOICES: PricedChoice<ShotOpt>[] = [
  { value: 0, labelKey: 'shot.s0', price: 0 },
  { value: 1, labelKey: 'shot.s1', price: 500 },
  { value: 2, labelKey: 'shot.s2', price: 1000 },
];
const SWEET_CHOICES: PricedChoice<SweetOpt>[] = [
  { value: null,            labelKey: 'sweet.regular',       price: 0 },
  { value: 'condensedMilk', labelKey: 'sweet.condensedMilk', price: 700 },
  { value: 'stevia',        labelKey: 'sweet.stevia',        price: 600 },
];
const TOPPING_CHOICES: PricedChoice<ToppingOpt>[] = [
  { value: null,    labelKey: 'topping.none',  price: 0 },
  { value: 'whip',  labelKey: 'topping.whip',  price: 500 },
  { value: 'pearl', labelKey: 'topping.pearl', price: 700 },
];
const DEFAULT_OPTIONS: PopupOptions = { size: 'regular', shot: 0, sweetness: null, topping: null };

function choiceOf<V>(choices: PricedChoice<V>[], value: V): PricedChoice<V> {
  return choices.find(c => c.value === value) ?? choices[0];
}
const choiceKey = <V,>(c: PricedChoice<V>) => `cafe.options.${c.labelKey}`;
/** 기본값(표의 첫 항목)이 아닌 옵션만 "선택된 옵션" 문구에 넣는다. 번역 키를 돌려준다 */
function addedKey<V>(choices: PricedChoice<V>[], value: V): string | null {
  const c = choiceOf(choices, value);
  return c === choices[0] ? null : choiceKey(c);
}

interface CartItem {
  menu: MenuItem;
  temp: Temp | null;
  qty: number;
  optionExtra: number;
}

// temps: HOT_ICE = 둘 다 선택, HOT_ONLY = 따뜻하게만(생강차), ICE_ONLY = 차갑게만(아이스티·에이드·주스·스무디·쉐이크), NO_TEMP = 푸드
const MENUS: MenuItem[] = [
  { id:  1, price: 3500, emoji: '🍑', gradient: 'linear-gradient(135deg,#ffd6b8,#ff8c42)', temps: ICE_ONLY, tabs: ['recommended'] },           // 복숭아 아이스티
  { id:  2, price: 4500, emoji: '🍓', gradient: 'linear-gradient(135deg,#ffb3c1,#e63946)', temps: HOT_ICE,  tabs: ['recommended'] },           // 딸기 라떼
  { id:  3, price: 2500, emoji: '☕', gradient: 'linear-gradient(135deg,#d4c4a8,#8b6f47)', temps: HOT_ICE,  tabs: ['recommended', 'coffee'] }, // 아메리카노
  { id:  4, price: 3900, emoji: '🥛', gradient: 'linear-gradient(135deg,#f5e6c8,#d4a574)', temps: HOT_ICE,  tabs: ['recommended', 'coffee'] }, // 카페라떼
  { id:  5, price: 4000, emoji: '🍦', gradient: 'linear-gradient(135deg,#fff0c8,#f5c430)', temps: HOT_ICE,  tabs: ['coffee'] },                // 바닐라라떼
  { id:  6, price: 4200, emoji: '🍯', gradient: 'linear-gradient(135deg,#ffe8a0,#f0a020)', temps: HOT_ICE,  tabs: ['coffee'] },                // 연유라떼
  { id:  7, price: 4500, emoji: '🍫', gradient: 'linear-gradient(135deg,#c8a87a,#6b3a2a)', temps: HOT_ICE,  tabs: ['coffee'] },                // 카페모카
  { id:  8, price: 3000, emoji: '☕', gradient: 'linear-gradient(135deg,#e0dcd4,#a89880)', temps: HOT_ICE,  tabs: ['coffee'] },                // 디카페인 아메리카노
  { id:  9, price: 4400, emoji: '🥛', gradient: 'linear-gradient(135deg,#ece8e0,#c4b090)', temps: HOT_ICE,  tabs: ['coffee'] },                // 디카페인 카페라떼
  { id: 10, price: 4500, emoji: '🍦', gradient: 'linear-gradient(135deg,#f0ecd4,#d4b858)', temps: HOT_ICE,  tabs: ['coffee'] },                // 디카페인 바닐라라떼
  { id: 11, price: 4700, emoji: '🍯', gradient: 'linear-gradient(135deg,#e8e0b0,#c0a040)', temps: HOT_ICE,  tabs: ['coffee'] },                // 디카페인 연유라떼
  { id: 12, price: 5000, emoji: '🍫', gradient: 'linear-gradient(135deg,#b8a890,#5a3828)', temps: HOT_ICE,  tabs: ['coffee'] },                // 디카페인 카페모카
  { id: 13, price: 4500, emoji: '🍊', gradient: 'linear-gradient(135deg,#ff9a8b,#ff6b35)', temps: ICE_ONLY, tabs: ['recommended', 'beverage'] }, // 자몽에이드
  { id: 14, price: 4500, emoji: '🍇', gradient: 'linear-gradient(135deg,#d4f5c4,#52b788)', temps: ICE_ONLY, tabs: ['beverage'] },              // 청포도에이드
  { id: 15, price: 4800, emoji: '🥝', gradient: 'linear-gradient(135deg,#c8f7c5,#27ae60)', temps: ICE_ONLY, tabs: ['beverage'] },              // 키위주스
  { id: 22, price: 4500, emoji: '🍓', gradient: 'linear-gradient(135deg,#ffb3c1,#e63946)', temps: HOT_ICE,  tabs: ['beverage'] },              // 딸기라떼
  { id: 23, price: 5000, emoji: '🫐', gradient: 'linear-gradient(135deg,#c3b1e1,#6a0dad)', temps: ICE_ONLY, tabs: ['beverage'] },              // 블루베리 스무디
  { id: 24, price: 5000, emoji: '🥭', gradient: 'linear-gradient(135deg,#ffe066,#ff9900)', temps: ICE_ONLY, tabs: ['beverage'] },              // 망고 스무디
  { id: 25, price: 4800, emoji: '🥤', gradient: 'linear-gradient(135deg,#fff0f5,#f9a8d4)', temps: ICE_ONLY, tabs: ['beverage'] },              // 밀크쉐이크
  { id: 16, price: 3500, emoji: '🌿', gradient: 'linear-gradient(135deg,#b2f7ef,#0db39e)', temps: HOT_ICE,  tabs: ['recommended', 'tea'] },    // 페퍼민트
  { id: 17, price: 3500, emoji: '🌼', gradient: 'linear-gradient(135deg,#fff3cd,#ffc107)', temps: HOT_ICE,  tabs: ['tea'] },                   // 캐모마일
  { id: 18, price: 3500, emoji: '🍑', gradient: 'linear-gradient(135deg,#ffd6b8,#ff8c42)', temps: ICE_ONLY, tabs: ['tea'] },                   // 복숭아아이스티
  { id: 26, price: 3800, emoji: '🍋', gradient: 'linear-gradient(135deg,#fef9c3,#eab308)', temps: HOT_ICE,  tabs: ['tea'] },                   // 유자차
  { id: 27, price: 3800, emoji: '🫚', gradient: 'linear-gradient(135deg,#fde8c8,#d97706)', temps: HOT_ONLY, tabs: ['tea'] },                   // 생강차
  { id: 28, price: 3500, emoji: '🍵', gradient: 'linear-gradient(135deg,#d1fae5,#059669)', temps: HOT_ICE,  tabs: ['tea'] },                   // 녹차
  { id: 19, price: 2500, emoji: '🍪', gradient: 'linear-gradient(135deg,#f5deb3,#a0522d)', temps: NO_TEMP, tabs: ['food'] },                   // 쿠키
  { id: 20, price: 3000, emoji: '🌸', gradient: 'linear-gradient(135deg,#fce4ec,#ce93d8)', temps: NO_TEMP, tabs: ['recommended', 'food'] },    // 마카롱
  { id: 21, price: 4500, emoji: '🥐', gradient: 'linear-gradient(135deg,#fff3cd,#e8a020)', temps: NO_TEMP, tabs: ['food'] },                   // 크로플
  { id: 29, price: 5000, emoji: '🍰', gradient: 'linear-gradient(135deg,#fffde7,#f9a825)', temps: NO_TEMP, tabs: ['recommended', 'food'] },    // 치즈케이크
];

/** 메뉴 이름의 번역 키 */
const menuKey = (menu: MenuItem) => `cafe.menu.m${menu.id}`;

const SUB_TABS: Tab[] = ['recommended', 'coffee', 'beverage', 'tea', 'food'];

const MENU_IMAGE: Record<number, string> = {
  1:  '/images/menu/peach-tea.jpg',
  2:  '/images/menu/strawberry-latte.jpg',
  3:  '/images/menu/americano.jpg',
  4:  '/images/menu/cafe-latte.jpg',
  5:  '/images/menu/vanilla-latte.jpg',
  6:  '/images/menu/condensed-latte.jpg',
  7:  '/images/menu/cafe-mocha.jpg',
  8:  '/images/menu/decaf-americano.jpg',
  9:  '/images/menu/decaf-cafe-latte.jpg',
  10: '/images/menu/decaf-vanilla-latte.jpg',
  11: '/images/menu/decaf-condensed-latte.jpg',
  12: '/images/menu/decaf-cafe-mocha.jpg',
  13: '/images/menu/grapefruit-ade.png',
  14: '/images/menu/green-grape-ade.jpg',
  15: '/images/menu/kiwi-juice.jpg',
  16: '/images/menu/peppermint.jpg',
  17: '/images/menu/chamomile.jpg',
  18: '/images/menu/peach-tea.jpg',
  19: '/images/menu/cookie.jpg',
  20: '/images/menu/macaron.jpg',
  21: '/images/menu/croffle.jpg',
  22: '/images/menu/strawberry-latte.jpg',
  23: '/images/menu/blueberry-smoothie.jpg',
  24: '/images/menu/mango-smoothie.jpg',
  25: '/images/menu/milk-shake.png',
  26: '/images/menu/yuzu-tea.jpg',
  27: '/images/menu/ginger-tea.png',
  28: '/images/menu/green-tea.jpg',
  29: '/images/menu/cheesecake.jpg',
};

const Y = '#FFB800';
const BK = '#111111';

const MARK_STYLE: Record<string, { bg: string; color: string }> = {
  gray:   { bg: '#9e9e9e', color: '#fff' },
  blue:   { bg: '#1565c0', color: '#fff' },
  purple: { bg: '#7b1fa2', color: '#fff' },
  dark:   { bg: '#333',    color: '#fff' },
  yellow: { bg: '#FFD600', color: '#333' },
  green:  { bg: '#2e7d32', color: '#fff' },
  red:    { bg: '#c62828', color: '#fff' },
  orange: { bg: '#e65100', color: '#fff' },
};

/*
 * 작은 결제수단 타일. id는 선택 상태(selectedPayment)에 쓰는 값이고,
 * 이름은 번역 리소스 cafe.payment.tiles.<id>.name (hasSub이면 .sub, markText가 없으면 .mark)에서 가져온다.
 */
interface PayTile { id: string; markColor: string; markText?: string; hasSub?: boolean }

const PAY_ROW: PayTile[] = [
  { id: 'kakaoPay',  markColor: 'yellow', markText: 'Pay' },
  { id: 'payco',     markColor: 'red',    markText: 'PAY' },
  { id: 'naverPay',  markColor: 'green',  markText: 'Pay' },
  { id: 'zeroPay',   markColor: 'blue',   markText: 'zero' },
  { id: 'bcPaybook', markColor: 'red',    markText: 'Book' },
];

const BANK_ROW: PayTile[] = [
  { id: 'hanaPay',    markColor: 'green',  markText: 'Pay' },
  { id: 'kbPay',      markColor: 'yellow', markText: 'Pay' },
  { id: 'shinhanSol', markColor: 'blue',   markText: 'Pay', hasSub: true },
  { id: 'karrotPay',  markColor: 'orange', markText: 'Pay' },
  { id: 'alipay',     markColor: 'blue',   markText: "Int'l" },
];

const GIFT_ROW: PayTile[] = [
  { id: 'mobileGift', markColor: 'yellow', markText: '‖‖‖', hasSub: true },
  { id: 'prepaid',    markColor: 'yellow' },
  { id: 'cjGift',     markColor: 'purple', markText: 'Gift' },
  { id: 'hyundaiM',   markColor: 'gray',   markText: 'M·P', hasSub: true },
];

// 큰 결제 카드 두 개. id는 선택 상태와 카드결제 분기에 쓰는 값 (이름은 cafe.payment.main.<id>.name / .sub)
const MAIN_PAY = [{ id: 'card' }, { id: 'appCard' }] as const;

/** selectedPayment 값(큰 카드 또는 작은 타일의 id)을 화면에 보일 이름의 번역 키로 바꾼다 */
function paymentNameKey(selected: string | null): string | null {
  if (!selected) return null;
  if (MAIN_PAY.some(p => p.id === selected)) return `cafe.payment.main.${selected}.name`;
  return `cafe.payment.tiles.${selected}.name`;
}

export default function CafePage() {
  const navigate = useNavigate();

  const [activeSubTab, setActiveSubTab] = useState<Tab>('recommended');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [timer, setTimer] = useState(110);

  const [popupMenu, setPopupMenu] = useState<MenuItem | null>(null);
  // 온도가 없는 상품이면 null. 값은 항상 popupMenu.temps 안에서만 고른다
  const [popupTemp, setPopupTemp] = useState<Temp | null>(null);
  const [popupQty, setPopupQty] = useState(1);
  const [popupOptions, setPopupOptions] = useState<PopupOptions>(DEFAULT_OPTIONS);

  const [showOptions, setShowOptions] = useState(false);
  const [optionsPhase, setOptionsPhase] = useState<OptionsPhase>('review');
  const [selectedPayment, setSelectedPayment] = useState<string | null>(null);
  const [selectedDiscount, setSelectedDiscount] = useState<number | null>(null);

  const [showStampPopup, setShowStampPopup] = useState(false);
  const [stampPhone, setStampPhone] = useState('');
  const [showQRPopup, setShowQRPopup] = useState(false);
  const [showPayPopup, setShowPayPopup] = useState(false);
  const [payFull, setPayFull] = useState(false);
  const [showPayConfirm, setShowPayConfirm] = useState(false);
  const [showDone, setShowDone] = useState(false);

  const [orderNumber] = useState(() => Math.floor(Math.random() * 900) + 100);

  // 이용 방식. null이면 첫 화면(먹고가기·포장하기 선택)을 보여 준다
  const [orderType, setOrderType] = useState<OrderType | null>(null);
  const ordering = orderType !== null;

  // 화면 언어는 앱 전역 상태(useI18n)를 쓴다. 언어를 바꿔도 장바구니·옵션·진행 단계는 그대로 유지된다
  const { t, tx, lang, won } = useI18n();
  const { notify, notice } = useKioskNotice();
  // 일본어·중국어는 띄어쓰기가 없어 keep-all이면 줄이 바뀌지 않으므로 기본 줄바꿈을 쓴다
  const wordBreak = lang === 'ja' || lang === 'zh-CN' ? 'normal' as const : 'keep-all' as const;
  // 장바구니 가격 칸: 통화 표기가 긴 언어(ウォン, 韩元)에서만 넓힌다
  // 글자 크기 설정에 맞춰 칸 너비도 늘린다(보통일 때는 그대로). 머리글과 각 줄이 같은 값을 써서 칸이 맞는다
  const priceColWidth = `calc(${lang === 'ja' ? 150 : lang === 'zh-CN' ? 124 : 100}px * var(--text-scale, 1))`;
  // 수량 칸: 고정 크기 −/+ 버튼(88px)·간격과, 글자 크기를 따르는 수량 글자 몫
  const qtyColWidth = 'calc(106px + 44px * var(--text-scale, 1))';
  const tempName = (temp: Temp) => tx(`cafe.temp.${temp}`);

  // 주문 제한 시간은 이용 방식을 고른 뒤에만 센다 (첫 화면에서는 멈춤, 타이머는 항상 하나)
  // 0이 되어도 표시만 0초에서 멈출 뿐 아무것도 초기화하지 않는다. 그래서 언어 초기화(endSession)도 호출하지 않는다
  useEffect(() => {
    if (!ordering) return;
    const id = setInterval(() => setTimer(sec => Math.max(0, sec - 1)), 1000);
    return () => clearInterval(id);
  }, [ordering]);
  useEffect(() => { setTimer(110); }, [cart]);

  const totalPrice = cart.reduce((sum, item) => sum + (item.menu.price + item.optionExtra) * item.qty, 0);
  const totalQty = cart.reduce((sum, item) => sum + item.qty, 0);
  const filteredMenus = MENUS.filter(m => m.tabs.includes(activeSubTab));
  const optionExtra =
    choiceOf(SIZE_CHOICES, popupOptions.size).price +
    choiceOf(SHOT_CHOICES, popupOptions.shot).price +
    choiceOf(SWEET_CHOICES, popupOptions.sweetness).price +
    choiceOf(TOPPING_CHOICES, popupOptions.topping).price;
  const popupPrice = popupMenu ? (popupMenu.price + optionExtra) * popupQty : 0;
  const selectedOptionsText = [
    popupTemp ? tempName(popupTemp) : null,
    ...[
      addedKey(SIZE_CHOICES, popupOptions.size),
      addedKey(SHOT_CHOICES, popupOptions.shot),
      addedKey(SWEET_CHOICES, popupOptions.sweetness),
      addedKey(TOPPING_CHOICES, popupOptions.topping),
    ].map(key => (key ? tx(key) : null)),
  ].filter(Boolean).join(t('cafe.options.listSeparator')) || t('cafe.options.none');

  // 화면의 비활성 카드와 별개로, 허용되지 않은 온도는 상태에 들어가지 않게 한 번 더 막는다
  const selectTemp = (temp: Temp) => {
    if (popupMenu && isTempAllowed(popupMenu, temp)) setPopupTemp(temp);
  };

  const openPopup = (menu: MenuItem) => {
    if (menu.tabs.includes('food')) {
      setCart(prev => {
        const idx = prev.findIndex(c => c.menu.id === menu.id && c.temp === null && c.optionExtra === 0);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = { ...next[idx], qty: next[idx].qty + 1 };
          return next;
        }
        return [...prev, { menu, temp: null, qty: 1, optionExtra: 0 }];
      });
      return;
    }
    setPopupMenu(menu);
    setPopupTemp(defaultTemp(menu));
    setPopupQty(1);
    setPopupOptions(DEFAULT_OPTIONS);
    setTimer(110);
  };
  const resetOptions = () => {
    setPopupTemp(popupMenu ? defaultTemp(popupMenu) : null);
    setPopupOptions(DEFAULT_OPTIONS);
  };

  const addToCart = () => {
    if (!popupMenu) return;
    const newTemp = popupMenu.temps.length > 0 ? popupTemp : null;
    // 주문담기 단계 검증: 이 메뉴에서 고를 수 없는 온도(또는 온도 미선택)는 장바구니에 넣지 않는다
    if (!isTempAllowed(popupMenu, newTemp)) {
      setPopupTemp(defaultTemp(popupMenu));
      // 안내 문구는 번역 함수로 넘겨, 창이 떠 있는 동안 언어를 바꿔도 현재 언어로 보이게 한다
      const temps = popupMenu.temps;
      notify((i) => temps.length === 2
        ? i.t('cafe.options.tempEitherAlert', { a: i.tx(`cafe.temp.${temps[0]}`), b: i.tx(`cafe.temp.${temps[1]}`) })
        : i.t('cafe.options.tempOnlyAlert', { temp: temps.map((x) => i.tx(`cafe.temp.${x}`)).join(i.t('cafe.options.listSeparator')) }));
      return;
    }
    setCart(prev => {
      const idx = prev.findIndex(c => c.menu.id === popupMenu.id && c.temp === newTemp && c.optionExtra === optionExtra);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], qty: next[idx].qty + popupQty };
        return next;
      }
      return [...prev, { menu: popupMenu, temp: newTemp, qty: popupQty, optionExtra }];
    });
    setPopupMenu(null);
  };

  // ── 결제창(QR·카드)의 결과: '닫기(취소)'와 '확인(승인)'은 서로 다른 동작이다 ──
  //   취소: 창만 닫는다. 아래에 있던 결제수단 선택 화면으로 돌아가며, 주문 내역·금액·고른 결제수단은 그대로다.
  //   승인: 이용자가 창 안의 확인(승인 요청) 버튼을 직접 눌렀을 때만 '결제 처리됨' 안내로 넘어간다.
  // 창이 뜬 직후의 누름은 승인으로 치지 않는다. 앞 창(스탬프)의 버튼을 연달아 누른 것이
  // 같은 자리에 새로 나온 확인 버튼까지 눌러 결제가 되어 버리는 일을 막는다.
  const PAY_TAP_GUARD_MS = 600;
  const payPopupOpenedAt = useRef(0);
  const openPayPopup = () => {
    payPopupOpenedAt.current = performance.now();
    if (selectedPayment === 'card') setShowPayPopup(true);
    else setShowQRPopup(true);
  };
  const cancelPayPopup = () => { setShowQRPopup(false); setShowPayPopup(false); };
  const approvePayPopup = () => {
    if (!showQRPopup && !showPayPopup) return;
    if (performance.now() - payPopupOpenedAt.current < PAY_TAP_GUARD_MS) return;
    setShowQRPopup(false); setShowPayPopup(false);
    setShowPayConfirm(true);
  };
  // QR·카드 결제창이 떠 있는 동안 Esc(Android 뒤로가기 포함)는 취소(닫기)다
  useEffect(() => {
    if (!showQRPopup && !showPayPopup) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); setShowQRPopup(false); setShowPayPopup(false); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showQRPopup, showPayPopup]);

  const removeFromCart = (i: number) => setCart(prev => prev.filter((_, idx) => idx !== i));

  const updateQty = (i: number, delta: number) =>
    setCart(prev => prev.map((item, idx) => idx === i ? { ...item, qty: Math.max(1, item.qty + delta) } : item));

  const resetAll = () => {
    setCart([]); setShowOptions(false); setOptionsPhase('review');
    setSelectedPayment(null); setSelectedDiscount(null);
    setShowStampPopup(false); setStampPhone('');
    setShowQRPopup(false); setShowPayPopup(false); setPayFull(false);
    setShowPayConfirm(false); setShowDone(false); setActiveSubTab('recommended');
    setTimer(110);
  };

  // 첫 화면에서 이용 방식을 고르면 주문 시작 (장바구니는 그대로 두고 제한 시간만 처음부터)
  const chooseOrderType = (type: OrderType) => {
    setOrderType(type);
    setTimer(110);
  };

  // 주문 전체를 새로 시작: 기존 resetAll로 모두 비운 뒤 이용 방식 선택 화면으로
  const startNewOrder = () => {
    resetAll();
    setOrderType(null);
  };

  const goToCheckout = () => {
    if (cart.length > 0) { setShowOptions(true); setOptionsPhase('review'); }
  };

  const handleNext = () => {
    if (optionsPhase === 'review') setOptionsPhase('payment');
    else if (optionsPhase === 'payment' && selectedPayment) { setStampPhone(''); setShowStampPopup(true); }
  };

  const handleBack = () => {
    if (optionsPhase === 'review') setShowOptions(false);
    else if (optionsPhase === 'payment') setOptionsPhase('review');
  };

  const nextDisabled = optionsPhase === 'payment' && !selectedPayment;

  if (orderType === null) {
    return <CafeStartScreen onSelect={chooseOrderType} />;
  }
  const orderTypeInfo = getOrderType(orderType);
  const orderTypeLabel = tx(`cafe.start.orderTypes.${orderType}.label`);
  const menuName = (menu: MenuItem) => tx(menuKey(menu));
  const OrderTypeIcon = orderTypeInfo.icon;
  const paymentKey = paymentNameKey(selectedPayment);
  const paymentName = paymentKey ? tx(paymentKey) : '';

  return (
    <div lang={lang} style={{ display: 'flex', flexDirection: 'column', height: '100%', background: '#fff', overflow: 'hidden', fontFamily: '"Apple SD Gothic Neo", "Malgun Gothic", sans-serif', position: 'relative' }}>

      {/* ── 메인 헤더 ── */}
      <div style={{ background: Y, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '21px 30px', flexShrink: 0 }}>
        {/* 상단 홈버튼 제거됨 */}
        {/* 이용 방식 표시. 누르면 첫 화면에서 다시 고를 수 있음 (장바구니는 그대로) */}
        {/* 양쪽 칸이 같은 비율로 늘어나 가게 이름은 가운데에 있고, 글자가 커지면 버튼 칸도 넓어진다(그래도 모자라면 버튼 안에서 줄바꿈) */}
        <div style={{ flex: '1 1 0', minWidth: 260, display: 'flex' }}>
          <button onClick={() => setOrderType(null)} style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0 8px', background: '#fff', color: BK, border: 'none', borderRadius: 999, fontSize: fs(28), padding: '10px 20px', fontWeight: 800, cursor: 'pointer', textAlign: 'left' }}>
            <OrderTypeIcon size={32} strokeWidth={2.5} aria-hidden="true" style={{ flexShrink: 0 }} />
            <span style={{ whiteSpace: 'nowrap' }}>{orderTypeLabel}</span>
            <span style={{ fontSize: fs(24), fontWeight: 700, color: '#444', marginLeft: 4, whiteSpace: 'nowrap' }}>{t('cafe.header.change')}</span>
          </button>
        </div>
        <span style={{ fontSize: fsd(42), fontWeight: 900, color: '#fff', textShadow: '0 1px 2px rgba(0,0,0,0.15)', textAlign: 'center', padding: '0 12px', wordBreak }}>{t('cafe.name')}</span>
        {/* 가게 이름이 가운데에 오도록 두는 빈 칸. 진행 중 언어 변경은 공통 상단 바의 언어 버튼으로 한다 */}
        <div style={{ flex: '1 1 0', minWidth: 260 }} aria-hidden="true" />
      </div>

      {/* ── 카테고리 탭 ── */}
      <div style={{ display: 'flex', background: '#fff', borderBottom: `3px solid ${Y}`, flexShrink: 0 }}>
        {SUB_TABS.map(tab => (
          <button key={tab} onClick={() => setActiveSubTab(tab)} style={{
            flex: 1, textAlign: 'center', padding: '13px 4px', fontSize: fs(22),
            color: activeSubTab === tab ? Y : '#555', fontWeight: activeSubTab === tab ? 700 : 400,
            border: 'none', background: 'none', cursor: 'pointer',
            borderBottom: `3px solid ${activeSubTab === tab ? Y : 'transparent'}`,
            marginBottom: -3, whiteSpace: 'nowrap',
          }}>{tx(`cafe.tabs.${tab}`)}</button>
        ))}
      </div>

      {/* ── 메뉴 그리드 (3열) ── */}
      <div style={{ flex: 1, overflowY: 'auto', background: '#eee' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4 }}>
          {filteredMenus.map(menu => (
            <button key={menu.id} onClick={() => openPopup(menu)} data-cafe-menu={menu.id} style={{
              background: '#fff', border: 'none', padding: '20px 14px 16px',
              display: 'flex', flexDirection: 'column', alignItems: 'center', cursor: 'pointer',
            }}>
              <div style={{ position: 'relative', width: 210, height: 210, borderRadius: 30, background: MENU_IMAGE[menu.id] ? 'none' : menu.gradient, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: fsd(80), marginBottom: 10, overflow: 'hidden' }}>
                {MENU_IMAGE[menu.id]
                  ? <img src={MENU_IMAGE[menu.id]} alt={menuName(menu)} style={{ width: '100%', height: '100%', objectFit: 'cover' }}/>
                  : menu.emoji}
              </div>
              <span style={{ fontSize: fs(26), color: '#222', fontWeight: 600, textAlign: 'center', lineHeight: 1.3, wordBreak, marginBottom: 5 }}>{menuName(menu)}</span>
              <span style={{ fontSize: fs(24), color: '#555' }}>{won(menu.price)}</span>
            </button>
          ))}
        </div>
      </div>

      {/* ── 하단 영역 ── */}
      <div style={{ display: 'flex', background: '#f7f7f7', borderTop: '2px solid #ddd', flexShrink: 0 }}>

        {/* 왼쪽: 장바구니 */}
        <div style={{ flex: 3, borderRight: '1px solid #ddd' }}>
          <div style={{ display: 'flex', alignItems: 'center', padding: '12px 14px', background: '#efefef', borderBottom: '1px solid #ddd' }}>
            <div style={{ flex: 1, textAlign: 'center', fontSize: fs(24), color: '#555', fontWeight: 600 }}>{t('cafe.cart.colMenu')}</div>
            <div style={{ width: qtyColWidth, textAlign: 'center', fontSize: fs(24), color: '#555', fontWeight: 600 }}>{t('cafe.cart.colQty')}</div>
            <div style={{ width: priceColWidth, textAlign: 'center', fontSize: fs(24), color: '#555', fontWeight: 600 }}>{t('cafe.cart.colPrice')}</div>
          </div>
          {/* 장바구니 줄 수 제한이 없으므로, 목록은 약 3줄 높이까지만 늘어나고 그 이상은 이 안에서 스크롤된다 (위 메뉴 영역이 줄어들지 않게) */}
          {/* 글자가 커지면 한 줄도 높아지므로 최대 높이도 함께 늘린다(보통일 때 216px, 매우 크게일 때 약 365px) */}
          <div style={{ maxHeight: 'calc(216px * var(--text-scale, 1) * var(--text-scale, 1))', overflowY: 'auto' }}>
          {cart.length === 0 ? (
            <div style={{ padding: '24px 14px', textAlign: 'center', fontSize: fs(24), color: '#bbb' }}>{t('cafe.cart.empty')}</div>
          ) : cart.map((item, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', padding: '12px 14px', gap: 8, borderTop: i > 0 ? '1px solid #eee' : undefined }}>
              <button onClick={() => removeFromCart(i)} style={{
                width: 46, height: 46, borderRadius: '50%', border: `2px solid ${Y}`,
                background: '#fff', color: Y, fontSize: fs(22), fontWeight: 900,
                cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
                flexShrink: 0, lineHeight: 1,
              }}>✕</button>
              <span style={{ flex: 1, minWidth: 0, fontSize: fs(22), fontWeight: 600, color: '#222', lineHeight: 1.3, wordBreak }}>
                {item.temp ? t('cafe.cart.itemWithTemp', { temp: tempName(item.temp), name: menuName(item.menu) }) : menuName(item.menu)}
              </span>
              <div style={{ width: qtyColWidth, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                <button onClick={() => updateQty(i, -1)} style={{
                  width: 44, height: 44, borderRadius: '50%', border: 'none',
                  background: BK, color: '#fff', fontSize: fs(28), fontWeight: 700,
                  cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  lineHeight: 1, flexShrink: 0,
                }}>−</button>
                <span style={{ fontSize: fs(22), fontWeight: 600, color: Y, minWidth: 40, textAlign: 'center' }}>{t('cafe.cart.qty', { count: item.qty })}</span>
                <button onClick={() => updateQty(i, 1)} style={{
                  width: 44, height: 44, borderRadius: '50%', border: 'none',
                  background: BK, color: '#fff', fontSize: fs(28), fontWeight: 700,
                  cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  lineHeight: 1, flexShrink: 0,
                }}>+</button>
              </div>
              <span style={{ width: priceColWidth, textAlign: 'right', fontSize: fs(22), fontWeight: 600, color: '#333', flexShrink: 0 }}>
                {won((item.menu.price + item.optionExtra) * item.qty)}
              </span>
            </div>
          ))}
          </div>
        </div>

        {/* 오른쪽: 타이머 + 결제 */}
        <div style={{ flex: 2, display: 'flex', flexDirection: 'column', padding: '14px 18px', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <div style={{ fontSize: fs(22), color: '#777' }}>{t('cafe.cart.timeLeft')}</div>
              <div style={{ fontSize: fs(42), fontWeight: 700, color: Y, lineHeight: 1 }}>{t('cafe.cart.seconds', { count: timer })}</div>
            </div>
            <button onClick={resetAll} style={{
              width: 'calc(90px * var(--text-scale, 1))', height: 'calc(90px * var(--text-scale, 1))', flexShrink: 0, borderRadius: '50%', border: 'none',
              background: Y, color: '#fff', fontSize: fs(22), fontWeight: 700,
              cursor: 'pointer', lineHeight: 1.2, whiteSpace: 'pre-line',
            }}>{t('cafe.cart.clearAll')}</button>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: fs(24), color: '#555' }}>
            <span>{t('cafe.cart.selectedItems')}</span>
            <strong style={{ color: BK, fontSize: fs(28) }}>{t('cafe.cart.qty', { count: totalQty })}</strong>
          </div>
          <button onClick={goToCheckout} data-cafe-checkout="" style={{
            background: '#1a1a1a', color: Y, border: 'none', borderRadius: 14,
            padding: '18px 8px', cursor: 'pointer', fontSize: fs(24), fontWeight: 700,
            display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, lineHeight: 1.3,
          }}>
            <span style={{ fontSize: fs(30) }}>🛒</span>
            <span>{won(totalPrice)}</span>
            <span>{t('cafe.cart.checkout')}</span>
          </button>
        </div>
      </div>

      {/* ── 옵션 팝업 ── */}
      {popupMenu && (() => {
        // 온도 카드는 기존 순서(ICE, HOT)를 유지하고, 이 메뉴에서 고를 수 없는 온도는 비활성으로 보여 준다
        const onlyTemp = popupMenu.temps.length === 1 ? popupMenu.temps[0] : null;
        const tempChoices = (['ICE', 'HOT'] as const).map(temp => ({
          value: temp as Temp, label: tempName(temp), price: 0, icon: <TempIcon temp={temp} />,
          tone: temp === 'HOT' ? 'hot' as const : 'ice' as const,
          disabled: !popupMenu.temps.includes(temp),
        }));
        const sizeChoices = SIZE_CHOICES.map(c => ({ ...c, label: tx(choiceKey(c)), icon: <SizeIcon size={c.value} /> }));
        const shotChoices = SHOT_CHOICES.map(c => ({ ...c, label: tx(choiceKey(c)), icon: <ShotIcon shots={c.value} /> }));
        const sweetChoices = SWEET_CHOICES.map(c => ({ ...c, label: tx(choiceKey(c)), icon: <SweetIcon kind={c.value} /> }));
        const toppingChoices = TOPPING_CHOICES.map(c => ({ ...c, label: tx(choiceKey(c)), icon: <ToppingIcon kind={c.value} /> }));
        return (
          <div style={{ position: 'absolute', inset: 0, background: '#fff', zIndex: 100, display: 'flex', flexDirection: 'column' }}>

            {/* 헤더 */}
            <div style={{ background: '#FFD600', padding: '30px 42px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 24, flexShrink: 0 }}>
              <span style={{ fontSize: fs(33), fontWeight: 700, color: '#222', wordBreak }}>{t('cafe.options.header')}</span>
              <button onClick={() => setPopupMenu(null)} aria-label={t('cafe.options.close')} style={{ flexShrink: 0, width: 72, height: 72, background: '#e6b800', borderRadius: '50%', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: fs(39), fontWeight: 900, color: '#333', cursor: 'pointer' }}>✕</button>
            </div>

            {/* 상품 정보 */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 30, padding: '30px 42px', borderBottom: '1px solid #eee', flexShrink: 0 }}>
              <div style={{ width: 150, height: 150, borderRadius: 24, background: MENU_IMAGE[popupMenu.id] ? 'none' : popupMenu.gradient, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: fsd(72), flexShrink: 0, overflow: 'hidden' }}>
                {MENU_IMAGE[popupMenu.id]
                  ? <img src={MENU_IMAGE[popupMenu.id]} alt={menuName(popupMenu)} style={{ width: '100%', height: '100%', objectFit: 'cover' }}/>
                  : popupMenu.emoji}
              </div>
              <div style={{ flex: 1, minWidth: 0, wordBreak }}>
                <p style={{ margin: 0, fontSize: fs(39), fontWeight: 700, color: '#222' }}>
                  {popupTemp ? t('cafe.cart.itemWithTemp', { temp: tempName(popupTemp), name: menuName(popupMenu) }) : menuName(popupMenu)}
                </p>
                <p style={{ margin: '6px 0 0', fontSize: fs(45), fontWeight: 900, color: '#FF6600' }}>
                  {won(popupPrice)}
                  {optionExtra > 0 && <span style={{ fontSize: fs(30), color: '#aaa', fontWeight: 400, marginLeft: 12 }}>{t('cafe.options.extra', { price: won(optionExtra) })}</span>}
                </p>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 18, flexShrink: 0 }}>
                <button onClick={() => setPopupQty(q => Math.max(1, q - 1))} aria-label={t('cafe.options.qtyDown')} style={{ width: 78, height: 78, borderRadius: '50%', border: `2px solid ${BK}`, background: '#fff', fontSize: fs(48), fontWeight: 700, cursor: 'pointer', lineHeight: 1 }}>−</button>
                <span style={{ fontSize: fs(42), fontWeight: 700, minWidth: 48, textAlign: 'center' }} aria-label={t('cafe.options.qtyAria', { count: popupQty })}>{popupQty}</span>
                <button onClick={() => setPopupQty(q => q + 1)} aria-label={t('cafe.options.qtyUp')} style={{ width: 78, height: 78, borderRadius: '50%', border: `2px solid ${BK}`, background: '#fff', fontSize: fs(48), fontWeight: 700, cursor: 'pointer', lineHeight: 1 }}>+</button>
              </div>
            </div>

            {/* 선택된 옵션 바 */}
            <div style={{ margin: '18px 36px', background: '#FFF9C4', border: '2px solid #FFD600', borderRadius: 24, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '15px 30px', flexShrink: 0 }}>
              <div style={{ minWidth: 0, wordBreak }} aria-live="polite">
                <span style={{ fontSize: fs(30), color: '#666' }}>{t('cafe.options.selectedLabel')}</span>
                <span style={{ fontSize: fs(30), color: '#333', fontWeight: 600 }}>{selectedOptionsText}</span>
              </div>
              <button onClick={resetOptions} aria-label={t('cafe.options.resetAria')} style={{ flexShrink: 0, marginLeft: 18, background: '#333', color: '#fff', fontSize: fs(27), fontWeight: 700, borderRadius: 15, padding: '9px 24px', border: 'none', cursor: 'pointer', whiteSpace: 'nowrap' }}>{t('cafe.options.reset')}</button>
            </div>

            {/* 옵션 목록 */}
            <div style={{ flex: 1, overflowY: 'auto', paddingBottom: 24 }}>

              {popupMenu.temps.length > 0 && (
                <OptionGroup
                  name="cafe-opt-temp"
                  title={t('cafe.options.tempTitle')}
                  choices={tempChoices}
                  selected={popupTemp}
                  onSelect={v => { if (v) selectTemp(v); }}
                  showPrice={false}
                  headExtra={onlyTemp && (
                    <span className={`cafe-opt-only cafe-opt-only--${onlyTemp === 'HOT' ? 'hot' : 'ice'}`}>{t('cafe.options.tempOnlyTag', { temp: tempName(onlyTemp) })}</span>
                  )}
                  note={onlyTemp ? { id: 'cafe-opt-temp-note', text: t('cafe.options.tempOnlyNote', { temp: tempName(onlyTemp) }) } : undefined}
                />
              )}

              <OptionGroup name="cafe-opt-size" title={t('cafe.options.sizeTitle')} choices={sizeChoices}
                selected={popupOptions.size} onSelect={v => setPopupOptions(o => ({ ...o, size: v }))} />

              <OptionGroup name="cafe-opt-shot" title={t('cafe.options.shotTitle')} choices={shotChoices}
                selected={popupOptions.shot} onSelect={v => setPopupOptions(o => ({ ...o, shot: v }))} />

              <OptionGroup name="cafe-opt-sweet" title={t('cafe.options.sweetTitle')} choices={sweetChoices}
                selected={popupOptions.sweetness} onSelect={v => setPopupOptions(o => ({ ...o, sweetness: v }))} />

              <OptionGroup name="cafe-opt-topping" title={t('cafe.options.toppingTitle')} choices={toppingChoices}
                selected={popupOptions.topping} onSelect={v => setPopupOptions(o => ({ ...o, topping: v }))} />
            </div>

            {/* 하단 버튼 */}
            <div style={{ display: 'flex', borderTop: '1px solid #ddd', flexShrink: 0 }}>
              <button onClick={() => setPopupMenu(null)} style={{ flex: 1, background: '#222', color: '#fff', fontSize: fs(39), fontWeight: 700, padding: '42px 0', border: 'none', cursor: 'pointer' }}>{t('common.cancel')}</button>
              <button onClick={addToCart} data-cafe-add="" style={{ flex: 1, background: Y, color: '#fff', fontSize: fs(39), fontWeight: 700, padding: '42px 0', border: 'none', cursor: 'pointer' }}>{t('cafe.options.addToOrder')}</button>
            </div>
          </div>
        );
      })()}

      {/* ── 주문/결제 패널 ── */}
      {showOptions && (
        <div style={{ position: 'absolute', inset: 0, background: '#fff', zIndex: 50, display: 'flex', flexDirection: 'column' }}>
          <div style={{ background: Y, padding: '42px 48px', flexShrink: 0 }}>
            <h1 style={{ margin: 0, fontSize: fsd(57), fontWeight: 900, textAlign: 'center', color: BK }}>{t('cafe.name')}</h1>
            <div style={{ display: 'flex', justifyContent: 'center', marginTop: 18 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 12, background: '#fff', color: BK, borderRadius: 999, padding: '10px 30px', fontSize: fs(36), fontWeight: 800 }}>
                <OrderTypeIcon size={40} strokeWidth={2.5} aria-hidden="true" />
                {t('cafe.review.orderType', { label: orderTypeLabel })}
              </span>
            </div>
          </div>

          <div style={{ flex: 1, overflowY: 'auto', padding: 60 }}>

            {optionsPhase === 'review' && (
              <div>
                <p style={{ fontSize: fs(51), fontWeight: 700, marginBottom: 42, color: BK }}>{t('cafe.review.title')}</p>
                {cart.map((item, i) => (
                  // 글자가 커져 메뉴 이름 칸이 너무 좁아지면 수량·삭제 버튼 묶음이 다음 줄(오른쪽 정렬)로 내려간다. 보통 크기에서는 한 줄 그대로
                  <div key={i} style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 30, padding: '36px 0', borderBottom: '1px solid #eee' }}>
                    <div style={{ width: 102, height: 102, borderRadius: 20, overflow: 'hidden', flexShrink: 0, background: item.menu.gradient, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: fsd(56) }}>
                      {MENU_IMAGE[item.menu.id]
                        ? <img src={MENU_IMAGE[item.menu.id]} alt={menuName(item.menu)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        : item.menu.emoji}
                    </div>
                    <div style={{ flex: '1 1 calc(230px * var(--text-scale, 1) * var(--text-scale, 1))', minWidth: 0 }}>
                      <p style={{ margin: 0, fontWeight: 700, fontSize: fs(45) }}>{item.temp ? t('cafe.review.itemWithTemp', { name: menuName(item.menu), temp: tempName(item.temp) }) : menuName(item.menu)}</p>
                      <p style={{ margin: '6px 0 0', color: '#FF3300', fontSize: fs(39), fontWeight: 700 }}>{won((item.menu.price + item.optionExtra) * item.qty)}</p>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 30, flexShrink: 0, marginLeft: 'auto' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
                      <button onClick={() => updateQty(i, -1)} style={{ width: 84, height: 84, borderRadius: '50%', border: `2px solid ${BK}`, background: '#fff', fontSize: fs(45), fontWeight: 700, cursor: 'pointer' }}>−</button>
                      <span style={{ fontSize: fs(45), fontWeight: 700, minWidth: 54, textAlign: 'center' }}>{item.qty}</span>
                      <button onClick={() => updateQty(i, 1)} style={{ width: 84, height: 84, borderRadius: '50%', border: `2px solid ${BK}`, background: '#fff', fontSize: fs(45), fontWeight: 700, cursor: 'pointer' }}>+</button>
                    </div>
                    <button onClick={() => removeFromCart(i)} style={{ background: '#e53e3e', color: '#fff', border: 'none', borderRadius: 21, padding: '18px 30px', fontSize: fs(36), fontWeight: 700, cursor: 'pointer' }}>{t('cafe.review.remove')}</button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {optionsPhase === 'payment' && (() => {
              const stepBadge = (n: number, label: string) => (
                <div style={{ display: 'flex', alignItems: 'center', gap: 24, marginBottom: 24 }}>
                  <span style={{ background: Y, color: BK, fontSize: fs(33), fontWeight: 800, padding: '9px 30px', borderRadius: 60, whiteSpace: 'nowrap' }}>{t('cafe.payment.step', { n })}</span>
                  <span style={{ fontSize: fs(36), fontWeight: 600, color: '#222' }}>{label}</span>
                </div>
              );
              const markBadge = (mc: string, mt: string) => {
                const s = MARK_STYLE[mc] ?? MARK_STYLE.gray;
                return (
                  <span style={{ background: s.bg, color: s.color, fontSize: fs(24), fontWeight: 700, padding: '6px 12px', borderRadius: 9, flexShrink: 0, whiteSpace: 'nowrap' }}>{mt}</span>
                );
              };
              const smallTile = (key: string, mc: string, mt: string, main: string, sub: string | undefined, selected: boolean, onClick: () => void) => (
                <button key={key} onClick={onClick} data-cafe-tile={key} style={{
                  display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 9,
                  padding: '18px 9px', border: `2px solid ${selected ? Y : '#e0e0e0'}`,
                  borderRadius: 21, background: selected ? '#fffbe6' : '#fff',
                  cursor: 'pointer', textAlign: 'center',
                }}>
                  {markBadge(mc, mt)}
                  {/* 칸이 좁아 한 단어가 넘칠 때만 단어 안에서 줄을 바꾼다 */}
                  <span style={{ maxWidth: '100%', fontSize: fs(27), fontWeight: 600, color: '#222', lineHeight: 1.3, wordBreak, overflowWrap: 'anywhere' }}>{main}</span>
                  {sub && <span style={{ maxWidth: '100%', fontSize: fs(24), color: '#888', lineHeight: 1.2, overflowWrap: 'anywhere' }}>{sub}</span>}
                </button>
              );
              const payTile = (p: PayTile) => smallTile(
                p.id, p.markColor, p.markText ?? tx(`cafe.payment.tiles.${p.id}.mark`),
                tx(`cafe.payment.tiles.${p.id}.name`), p.hasSub ? tx(`cafe.payment.tiles.${p.id}.sub`) : undefined,
                selectedPayment === p.id, () => setSelectedPayment(p.id),
              );
              return (
                <div>
                  {stepBadge(1, t('cafe.payment.choose'))}

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24, marginBottom: 24 }}>
                    {[
                      { ...MAIN_PAY[0], icon: (
                        <svg viewBox="0 0 92 64" width={180} height={126}>
                          <rect x="14" y="14" width="62" height="42" rx="5" fill="#F0C14B" stroke="#B8862A" strokeWidth="1.5"/>
                          <rect x="22" y="22" width="14" height="10" rx="2" fill="#B8862A"/>
                          <rect x="22" y="42" width="42" height="3" rx="1.5" fill="#B8862A" opacity=".4"/>
                          <rect x="6" y="6" width="62" height="42" rx="5" fill="#F4D27A" stroke="#B8862A" strokeWidth="1.5"/>
                          <rect x="14" y="14" width="14" height="10" rx="2" fill="#B8862A"/>
                          <rect x="14" y="34" width="42" height="3" rx="1.5" fill="#B8862A" opacity=".4"/>
                        </svg>
                      )},
                      { ...MAIN_PAY[1], icon: (
                        <svg viewBox="0 0 92 64" width={180} height={126}>
                          <rect x="30" y="4" width="34" height="56" rx="6" fill="#E8EAF0" stroke="#9DA3B2" strokeWidth="1.5"/>
                          <rect x="34" y="22" width="26" height="18" rx="2.5" fill="#F0C14B" stroke="#B8862A" strokeWidth="1"/>
                          <rect x="36" y="26" width="6" height="4" rx="1" fill="#B8862A"/>
                          <rect x="36" y="34" width="18" height="2" rx="1" fill="#B8862A" opacity=".5"/>
                          <circle cx="47" cy="54" r="2" fill="#9DA3B2"/>
                        </svg>
                      )},
                    ].map(({ id, icon }) => (
                      <button key={id} onClick={() => setSelectedPayment(id)} data-cafe-tile={id} style={{
                        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12,
                        padding: '30px 18px', border: `3px solid ${selectedPayment === id ? Y : '#e0e0e0'}`,
                        borderRadius: 30, background: selectedPayment === id ? '#fffbe6' : '#fff',
                        cursor: 'pointer',
                      }}>
                        {icon}
                        <span style={{ fontSize: fs(39), fontWeight: 700, color: '#222' }}>{t(`cafe.payment.main.${id}.name`)}</span>
                        <span style={{ fontSize: fs(27), color: '#888' }}>{t(`cafe.payment.main.${id}.sub`)}</span>
                      </button>
                    ))}
                  </div>

                  {[PAY_ROW, BANK_ROW].map((row, ri) => (
                    <div key={ri} style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 15, marginBottom: 18 }}>
                      {row.map(payTile)}
                    </div>
                  ))}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 15, marginBottom: 18 }}>
                    {GIFT_ROW.map(payTile)}
                  </div>
                </div>
              );
            })()}
          </div>

          <div style={{ background: '#f8f8f8', borderTop: '1px solid #e0e0e0', padding: '30px 48px', flexShrink: 0 }}>
            {optionsPhase === 'payment' ? (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px 48px' }}>
                  <span style={{ fontSize: fs(36), color: '#666' }}>{t('cafe.payment.orderAmount')} <strong style={{ color: BK }}>{won(totalPrice)}</strong></span>
                  <span style={{ fontSize: fs(36), color: '#666' }}>{t('cafe.payment.amountDue')} <strong data-cafe-amount-due="" style={{ color: '#FF3300' }}>{won(totalPrice)}</strong></span>
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 24, fontSize: fs(39), fontWeight: 700 }}>
                <span>{t('cafe.review.total')}</span><span>{won(totalPrice)}</span>
              </div>
            )}
            <div style={{ display: 'flex', gap: 24 }}>
              <button onClick={startNewOrder} style={{ flex: 1, padding: '36px 0', borderRadius: 27, border: 'none', background: '#e53e3e', color: '#fff', fontSize: fs(39), fontWeight: 700, cursor: 'pointer' }}>{t('cafe.payment.cancelAll')}</button>
              <button onClick={handleBack} style={{ flex: 1, padding: '36px 0', borderRadius: 27, border: `2px solid ${BK}`, background: '#fff', color: BK, fontSize: fs(39), fontWeight: 700, cursor: 'pointer' }}>{t('cafe.payment.back')}</button>
              <button onClick={handleNext} disabled={nextDisabled} data-cafe-next="" style={{ flex: 1, padding: '36px 0', borderRadius: 27, border: 'none', background: nextDisabled ? '#ccc' : Y, color: nextDisabled ? '#fff' : BK, fontSize: fs(39), fontWeight: 700, cursor: nextDisabled ? 'default' : 'pointer' }}>{t('common.next')}</button>
            </div>
          </div>
        </div>
      )}

      {/* ── 스탬프 팝업 ── */}
      {showStampPopup && (() => {
        const goToPay = () => {
          setShowStampPopup(false);
          openPayPopup();
        };
        const pressKey = (key: string) => {
          if (key === '←') { setStampPhone(p => p.slice(0, -1)); return; }
          if (key === '010') { setStampPhone(''); return; }
          if (stampPhone.length < 8) setStampPhone(p => p + key);
        };
        const displayNum = '010-' + stampPhone.slice(0, 4) + (stampPhone.length > 4 ? '-' + stampPhone.slice(4) : '');
        const keys = ['1','2','3','4','5','6','7','8','9','010','0','←'];
        return (
          <div data-cafe-popup="stamp" style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.55)', zIndex: 250, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 36 }}>
            {/* 글자가 커져 화면보다 길어지면 창 안에서 스크롤된다 (위아래가 잘리지 않게) */}
            <div style={{ background: '#fff', borderRadius: 36, overflowX: 'hidden', overflowY: 'auto', width: '100%', maxHeight: '100%' }}>

              {/* 좌우 여백은 오른쪽 위 닫기 버튼(66px)과 제목이 겹치지 않을 만큼 둔다 */}
              <div style={{ background: Y, padding: '24px 110px 20px', position: 'relative', textAlign: 'center', wordBreak }}>
                <p style={{ margin: 0, fontSize: fs(40), fontWeight: 900, color: BK }}>{t('cafe.stamp.title')}</p>
                <p style={{ margin: '8px 0 0', fontSize: fs(22), color: '#444' }}>{t('cafe.stamp.sub')}</p>
                <button onClick={goToPay} style={{
                  position: 'absolute', top: 20, right: 28,
                  width: 66, height: 66, borderRadius: '50%',
                  background: BK, border: 'none', color: '#fff',
                  fontSize: fs(32), fontWeight: 900, cursor: 'pointer',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>✕</button>
              </div>

              <div style={{ padding: '20px 48px 16px', textAlign: 'center' }}>
                <p style={{ margin: 0, fontSize: fsd(60), fontWeight: 700, color: BK, letterSpacing: 4 }}>{displayNum}</p>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 0, borderTop: '1px solid #eee', borderLeft: '1px solid #eee' }}>
                {keys.map(k => (
                  <button key={k} onClick={() => pressKey(k)} style={{
                    padding: '28px 0', fontSize: fs(k === '←' ? 36 : 44), fontWeight: 600,
                    color: k === '←' ? '#888' : BK,
                    background: '#fff', border: 'none',
                    borderRight: '1px solid #eee', borderBottom: '1px solid #eee',
                    cursor: 'pointer',
                  }}>{k}</button>
                ))}
              </div>

              <div style={{ padding: '20px 40px 16px' }}>
                <button onClick={goToPay} style={{
                  width: '100%', padding: '24px 0', borderRadius: 20, border: 'none',
                  background: '#FF9500', color: '#fff', fontSize: fs(36), fontWeight: 700, cursor: 'pointer',
                }}>{t('cafe.stamp.save')}</button>
              </div>

              <p style={{ margin: '0 0 24px', padding: '0 40px', fontSize: fs(20), color: '#888', textAlign: 'center', lineHeight: 1.5, whiteSpace: 'pre-line' }}>
                {t('cafe.stamp.notice')}
              </p>
            </div>
          </div>
        );
      })()}

      {/* ── QR 팝업 ── */}
      {showQRPopup && (
        <div data-cafe-popup="qr" style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.6)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 72 }}>
          {/* 머리글과 확인 버튼은 고정하고, 글자가 커져 창이 화면보다 길어지면 가운데 내용만 스크롤된다 */}
          <div style={{ background: '#fff', borderRadius: 48, overflow: 'hidden', width: '100%', maxWidth: 960, maxHeight: '100%', display: 'flex', flexDirection: 'column' }}>

            <div style={{ background: Y, padding: '42px 48px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 24, flexShrink: 0 }}>
              <h2 style={{ margin: 0, fontSize: fs(48), fontWeight: 800, color: BK, wordBreak }}>{paymentName}</h2>
              <button onClick={cancelPayPopup} aria-label={t('common.close')} data-cafe-qr-close="" style={{ flexShrink: 0, background: BK, border: 'none', borderRadius: '50%', width: 84, height: 84, color: '#fff', fontSize: fs(42), fontWeight: 900, cursor: 'pointer' }}>✕</button>
            </div>

            <div style={{ flex: '1 1 auto', minHeight: 0, overflowY: 'auto' }}>
            <div style={{ padding: '42px 60px 24px', textAlign: 'center' }}>
              <p style={{ margin: 0, fontSize: fs(36), color: '#888' }}>{t('cafe.qr.amount')}</p>
              <p style={{ margin: '12px 0 0', fontSize: fsd(78), fontWeight: 900, color: '#e63946' }}>{won(totalPrice)}</p>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '24px 60px 48px', gap: 36 }}>
              {/* 글자가 커진 만큼 QR 그림은 조금 줄여(보통 480px, 매우 크게 390px) 안내 문구가 한 화면에 들어오게 한다 */}
              <div style={{ width: 'calc(480px - 300px * (var(--text-scale, 1) - 1))', height: 'calc(480px - 300px * (var(--text-scale, 1) - 1))', flexShrink: 0, border: '2px solid #eee', borderRadius: 30, padding: 30, background: '#fff' }}>
                <PracticeQrCode color={BK} />
              </div>
              <p style={{ margin: 0, fontSize: fs(42), fontWeight: 700, color: '#222', textAlign: 'center', wordBreak }}>{t('cafe.qr.scan')}</p>
              <p style={{ margin: 0, fontSize: fs(33), color: '#aaa', textAlign: 'center', lineHeight: 1.5, whiteSpace: 'pre-line', wordBreak }}>{t('cafe.qr.help')}</p>
              <p style={{ margin: 0, fontSize: fs(30), color: '#e53e3e', textAlign: 'center', wordBreak }}>{t('cafe.notice.noRealPayment')}</p>
            </div>
            </div>

            <div style={{ padding: '0 48px 48px', flexShrink: 0 }}>
              <button onClick={approvePayPopup} data-cafe-qr-confirm="" style={{ width: '100%', padding: '39px 0', borderRadius: 30, border: 'none', background: Y, color: BK, fontSize: fs(45), fontWeight: 700, cursor: 'pointer' }}>{t('common.confirm')}</button>
            </div>
          </div>
        </div>
      )}

      {/* ── 카드 결제 팝업 ── */}
      {showPayPopup && (
        <div data-cafe-popup="card" style={{ position: 'absolute', inset: 0, background: '#fff', zIndex: 200, display: 'flex', flexDirection: 'column' }}>

          <div style={{ background: Y, padding: '36px 48px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
            <h1 style={{ margin: 0, fontSize: fs(48), fontWeight: 700, color: BK, lineHeight: 1 }}>{t('cafe.card.title')}</h1>
            <button onClick={cancelPayPopup} aria-label={t('common.close')} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 6 }}>
              <svg viewBox="0 0 24 24" width={60} height={60} stroke={BK} strokeWidth={2.5} fill="none" strokeLinecap="round">
                <path d="M6 6 L18 18 M18 6 L6 18"/>
              </svg>
            </button>
          </div>

          <div style={{ flex: 1, overflowY: 'auto', padding: '0 48px 48px' }}>
            <div style={{ borderBottom: '1px solid #eee' }}>
              {[
                { k: t('cafe.card.total'), v: won(totalPrice), bold: true, color: '#e63946' },
                { k: t('cafe.card.installment'), v: t('cafe.card.lumpSum') },
                { k: t('cafe.card.cardNumber'), v: '' },
              ].map(({ k, v, bold, color }) => (
                <div key={k} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '33px 0', borderTop: '1px solid #eee' }}>
                  <span style={{ fontSize: fs(39), color: '#333', fontWeight: 500 }}>{k}</span>
                  <span style={{ fontSize: fs(39), fontWeight: bold ? 700 : 500, color: color ?? '#333' }}>{v}</span>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 30, margin: '42px 0' }}>
              <button onClick={cancelPayPopup} style={{ flex: 1, padding: '36px 0', borderRadius: 24, border: `2px solid ${BK}`, background: '#fff', color: BK, fontSize: fs(42), fontWeight: 700, cursor: 'pointer' }}>{t('common.cancel')}</button>
              <button onClick={approvePayPopup} data-cafe-card-approve="" style={{ flex: 1, padding: '36px 0', borderRadius: 24, border: 'none', background: Y, color: BK, fontSize: fs(42), fontWeight: 700, cursor: 'pointer' }}>{t('cafe.card.requestApproval')}</button>
            </div>

            <div style={{ marginBottom: 42 }}>
              <p style={{ margin: '0 0 18px', fontSize: fs(39), fontWeight: 600, color: '#222' }}>{t('cafe.card.insert')}</p>
              <p style={{ margin: 0, fontSize: fs(33), color: '#888', lineHeight: 1.5 }}>{t('cafe.card.insertNote')}</p>
            </div>

            <div style={{ background: '#f4f5f7', borderRadius: 42, padding: '42px 36px', position: 'relative' }}>
              <svg viewBox="0 0 280 205" width="100%" height={600}>
                <defs>
                  <linearGradient id="crdGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#283593"/>
                    <stop offset="100%" stopColor="#5c6bc0"/>
                  </linearGradient>
                </defs>
                <rect x="58" y="18" width="164" height="28" rx="16" fill="#dde0e8" stroke="#1a1a1a" strokeWidth="2"/>
                <rect x="58" y="38" width="164" height="66" rx="14" fill="#f5f5f7" stroke="#1a1a1a" strokeWidth="2.5"/>
                <rect x="74" y="63" width="120" height="15" rx="7.5" fill="#1a1a1a"/>
                <line x1="79" y1="67" x2="190" y2="67" stroke="#555" strokeWidth="1.5" strokeLinecap="round"/>
                <line x1="79" y1="74" x2="190" y2="74" stroke="#444" strokeWidth="0.8" strokeLinecap="round"/>
                <circle cx="210" cy="52" r="5.5" fill="#e53e3e"/>
                <circle cx="210" cy="52" r="3" fill="#fc8181" opacity="0.7"/>
                <polygon points="105,92 175,92 220,198 60,198" fill="url(#crdGrad)"/>
                <line x1="105" y1="92" x2="175" y2="92" stroke="rgba(255,255,255,0.4)" strokeWidth="2" strokeLinecap="round"/>
                <rect x="128" y="104" width="24" height="17" rx="2.5" fill="rgba(255,255,255,0.55)"/>
                <line x1="128" y1="110" x2="152" y2="110" stroke="rgba(255,255,255,0.85)" strokeWidth="1"/>
                <line x1="128" y1="116" x2="152" y2="116" stroke="rgba(255,255,255,0.85)" strokeWidth="1"/>
                <line x1="135" y1="104" x2="135" y2="121" stroke="rgba(255,255,255,0.85)" strokeWidth="1"/>
                <line x1="145" y1="104" x2="145" y2="121" stroke="rgba(255,255,255,0.85)" strokeWidth="1"/>
                <polygon points="235,130 248,155 241,155 241,182 229,182 229,155 222,155" fill="#e53e3e"/>
              </svg>
            </div>

            <p style={{ margin: '36px 0 0', fontSize: fs(33), color: '#e53e3e' }}>{t('cafe.notice.noRealPayment')}</p>
          </div>
        </div>
      )}

      {/* ── 결제 확인 팝업 ── */}
      {showPayConfirm && (
        <div data-cafe-popup="confirm" style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.55)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 60 }}>
          {/* 예/아니오 버튼은 창 아래에 고정하고, 글자가 커져 창이 화면보다 길어지면 위쪽 안내만 스크롤된다 */}
          <div style={{ background: '#fff', borderRadius: 54, padding: '72px 60px', width: '100%', maxWidth: 1020, textAlign: 'center', maxHeight: '100%', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', wordBreak }}>
            <div style={{ flex: '1 1 auto', minHeight: 0, overflowY: 'auto' }}>
            <p style={{ fontSize: fs(51), fontWeight: 700, lineHeight: 1.6, margin: '0 0 36px' }}>
              {t('cafe.confirm.paidAmount', { price: won(totalPrice) })}<br />
              {t('cafe.confirm.paidOk')}
            </p>
            <p style={{ fontSize: fs(51), fontWeight: 700, margin: '0 0 42px' }}>{t('cafe.confirm.askReceipt')}</p>
            <div style={{ background: '#f5f5f5', borderRadius: 27, padding: '30px 42px', marginBottom: 36, fontSize: fs(42), color: '#555', textAlign: 'left' }}>
              {t('cafe.confirm.receiptHelp')}
            </div>
            <p style={{ fontSize: fs(36), color: '#e53e3e', margin: '0 0 48px' }}>{t('cafe.notice.noRealPayment')}</p>
            </div>
            <div style={{ display: 'flex', gap: 30, flexShrink: 0 }}>
              <button onClick={() => { setShowPayConfirm(false); setShowDone(true); }} style={{ flex: 1, padding: '39px 0', borderRadius: 27, border: 'none', background: Y, color: BK, fontSize: fs(48), fontWeight: 700, cursor: 'pointer' }}>{t('common.yes')}</button>
              <button onClick={() => { setShowPayConfirm(false); setShowDone(true); }} style={{ flex: 1, padding: '39px 0', borderRadius: 27, border: `2px solid ${BK}`, background: '#fff', color: BK, fontSize: fs(48), fontWeight: 700, cursor: 'pointer' }}>{t('common.no')}</button>
            </div>
          </div>
        </div>
      )}

      {/* ── 완료 팝업 ── */}
      {showDone && (
        <div data-cafe-popup="done" style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.55)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 60 }}>
          {/* 새 주문 버튼은 창 아래에 고정하고, 글자가 커져 창이 화면보다 길어지면 위쪽 안내만 스크롤된다 */}
          <div style={{ background: '#fff', borderRadius: 54, padding: '84px 60px', width: '100%', maxWidth: 1020, textAlign: 'center', maxHeight: '100%', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', wordBreak }}>
            <div style={{ flex: '1 1 auto', minHeight: 0, overflowY: 'auto' }}>
            <div style={{ background: Y, borderRadius: 36, padding: '30px 60px', marginBottom: 48, display: 'inline-block' }}>
              <h2 style={{ fontSize: fsd(60), fontWeight: 900, margin: 0, color: BK }}>{t('cafe.done.title')}</h2>
            </div>
            <p style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, fontSize: fs(44), fontWeight: 800, color: BK, margin: '0 0 36px' }}>
              <OrderTypeIcon size={48} strokeWidth={2.5} aria-hidden="true" />
              {t('cafe.done.orderOf', { label: orderTypeLabel })}
            </p>
            <p style={{ fontSize: fs(42), color: '#666', margin: '0 0 12px' }}>{t('cafe.done.waitNumber')}</p>
            <p style={{ fontSize: fsd(192), fontWeight: 700, color: BK, margin: '0 0 42px', lineHeight: 1 }}>{orderNumber}</p>
            <p style={{ fontSize: fs(39), color: '#666', margin: '0 0 18px' }}>{t('cafe.done.waitReceipt')}</p>
            <p style={{ fontSize: fs(36), color: '#999', lineHeight: 1.5, margin: '0 0 72px', whiteSpace: 'pre-line' }}>
              {t('cafe.done.pickupHelp')}
            </p>
            </div>
            <button onClick={startNewOrder} style={{ flexShrink: 0, width: '100%', padding: '48px 0', borderRadius: 30, border: 'none', background: Y, color: BK, fontSize: fs(54), fontWeight: 700, cursor: 'pointer' }}>
              {t('cafe.done.newOrder')}
            </button>
          </div>
        </div>
      )}
      {notice}
    </div>
  );
}

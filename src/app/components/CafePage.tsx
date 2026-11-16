import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router";
import CafeStartScreen, { getOrderType, type OrderType } from "./CafeStartScreen";
import { OptionGroup, TempIcon, SizeIcon, ShotIcon, SweetIcon, ToppingIcon } from "./CafeOptionCards";
import { LangProvider, formatWon, type Lang } from "./LanguageToggle";

type Tab = '추천메뉴' | '커피' | '음료' | '티' | '푸드';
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

interface MenuItem {
  id: number;
  name: string;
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
type SweetOpt = null | '연유' | '스테비아';
type ToppingOpt = null | '휘핑' | '펄';
interface PopupOptions { size: SizeOpt; shot: ShotOpt; sweetness: SweetOpt; topping: ToppingOpt }

// 옵션 이름과 추가 금액은 여기 한 곳에서만 정한다. 카드 표시·선택 옵션 문구·추가 금액 계산이 모두 이 표를 쓴다.
interface PricedChoice<V> { value: V; label: string; labelEn: string; price: number }
const SIZE_CHOICES: PricedChoice<SizeOpt>[] = [
  { value: 'regular', label: '기본', labelEn: 'Regular', price: 0 },
  { value: 'large',   label: '라지', labelEn: 'Large',   price: 500 },
];
const SHOT_CHOICES: PricedChoice<ShotOpt>[] = [
  { value: 0, label: '기본',     labelEn: 'Regular',  price: 0 },
  { value: 1, label: '1샷 추가', labelEn: '+1 Shot',  price: 500 },
  { value: 2, label: '2샷 추가', labelEn: '+2 Shots', price: 1000 },
];
const SWEET_CHOICES: PricedChoice<SweetOpt>[] = [
  { value: null,       label: '보통',          labelEn: 'Regular',              price: 0 },
  { value: '연유',     label: '연유 추가',     labelEn: 'Add Condensed Milk',   price: 700 },
  { value: '스테비아', label: '스테비아 추가', labelEn: 'Add Stevia',           price: 600 },
];
const TOPPING_CHOICES: PricedChoice<ToppingOpt>[] = [
  { value: null,   label: '없음',      labelEn: 'None',              price: 0 },
  { value: '휘핑', label: '휘핑 추가', labelEn: 'Add Whipped Cream', price: 500 },
  { value: '펄',   label: '펄 추가',   labelEn: 'Add Pearls',        price: 700 },
];
const DEFAULT_OPTIONS: PopupOptions = { size: 'regular', shot: 0, sweetness: null, topping: null };

function choiceOf<V>(choices: PricedChoice<V>[], value: V): PricedChoice<V> {
  return choices.find(c => c.value === value) ?? choices[0];
}
const choiceLabel = <V,>(c: PricedChoice<V>, lang: Lang) => (lang === 'en' ? c.labelEn : c.label);
/** 기본값(표의 첫 항목)이 아닌 옵션만 "선택된 옵션" 문구에 넣는다 */
function addedLabel<V>(choices: PricedChoice<V>[], value: V, lang: Lang): string | null {
  const c = choiceOf(choices, value);
  return c === choices[0] ? null : choiceLabel(c, lang);
}

interface CartItem {
  menu: MenuItem;
  temp: Temp | null;
  qty: number;
  optionExtra: number;
}

// temps: HOT_ICE = 둘 다 선택, HOT_ONLY = 따뜻하게만(생강차), ICE_ONLY = 차갑게만(아이스티·에이드·주스·스무디·쉐이크), NO_TEMP = 푸드
const MENUS: MenuItem[] = [
  { id:  1, name: '복숭아 아이스티', price: 3500, emoji: '🍑', gradient: 'linear-gradient(135deg,#ffd6b8,#ff8c42)', temps: ICE_ONLY, tabs: ['추천메뉴'] },
  { id:  2, name: '딸기 라떼',       price: 4500, emoji: '🍓', gradient: 'linear-gradient(135deg,#ffb3c1,#e63946)', temps: HOT_ICE,  tabs: ['추천메뉴'] },
  { id:  3, name: '아메리카노',          price: 2500, emoji: '☕', gradient: 'linear-gradient(135deg,#d4c4a8,#8b6f47)', temps: HOT_ICE, tabs: ['추천메뉴', '커피'] },
  { id:  4, name: '카페라떼',            price: 3900, emoji: '🥛', gradient: 'linear-gradient(135deg,#f5e6c8,#d4a574)', temps: HOT_ICE, tabs: ['추천메뉴', '커피'] },
  { id:  5, name: '바닐라라떼',          price: 4000, emoji: '🍦', gradient: 'linear-gradient(135deg,#fff0c8,#f5c430)', temps: HOT_ICE, tabs: ['커피'] },
  { id:  6, name: '연유라떼',            price: 4200, emoji: '🍯', gradient: 'linear-gradient(135deg,#ffe8a0,#f0a020)', temps: HOT_ICE, tabs: ['커피'] },
  { id:  7, name: '카페모카',            price: 4500, emoji: '🍫', gradient: 'linear-gradient(135deg,#c8a87a,#6b3a2a)', temps: HOT_ICE, tabs: ['커피'] },
  { id:  8, name: '디카페인 아메리카노', price: 3000, emoji: '☕', gradient: 'linear-gradient(135deg,#e0dcd4,#a89880)', temps: HOT_ICE, tabs: ['커피'] },
  { id:  9, name: '디카페인 카페라떼',   price: 4400, emoji: '🥛', gradient: 'linear-gradient(135deg,#ece8e0,#c4b090)', temps: HOT_ICE, tabs: ['커피'] },
  { id: 10, name: '디카페인 바닐라라떼', price: 4500, emoji: '🍦', gradient: 'linear-gradient(135deg,#f0ecd4,#d4b858)', temps: HOT_ICE, tabs: ['커피'] },
  { id: 11, name: '디카페인 연유라떼',   price: 4700, emoji: '🍯', gradient: 'linear-gradient(135deg,#e8e0b0,#c0a040)', temps: HOT_ICE, tabs: ['커피'] },
  { id: 12, name: '디카페인 카페모카',   price: 5000, emoji: '🍫', gradient: 'linear-gradient(135deg,#b8a890,#5a3828)', temps: HOT_ICE, tabs: ['커피'] },
  { id: 13, name: '자몽에이드',      price: 4500, emoji: '🍊', gradient: 'linear-gradient(135deg,#ff9a8b,#ff6b35)', temps: ICE_ONLY, tabs: ['추천메뉴', '음료'] },
  { id: 14, name: '청포도에이드',    price: 4500, emoji: '🍇', gradient: 'linear-gradient(135deg,#d4f5c4,#52b788)', temps: ICE_ONLY, tabs: ['음료'] },
  { id: 15, name: '키위주스',        price: 4800, emoji: '🥝', gradient: 'linear-gradient(135deg,#c8f7c5,#27ae60)', temps: ICE_ONLY, tabs: ['음료'] },
  { id: 22, name: '딸기라떼',        price: 4500, emoji: '🍓', gradient: 'linear-gradient(135deg,#ffb3c1,#e63946)', temps: HOT_ICE,  tabs: ['음료'] },
  { id: 23, name: '블루베리 스무디', price: 5000, emoji: '🫐', gradient: 'linear-gradient(135deg,#c3b1e1,#6a0dad)', temps: ICE_ONLY, tabs: ['음료'] },
  { id: 24, name: '망고 스무디',     price: 5000, emoji: '🥭', gradient: 'linear-gradient(135deg,#ffe066,#ff9900)', temps: ICE_ONLY, tabs: ['음료'] },
  { id: 25, name: '밀크쉐이크',      price: 4800, emoji: '🥤', gradient: 'linear-gradient(135deg,#fff0f5,#f9a8d4)', temps: ICE_ONLY, tabs: ['음료'] },
  { id: 16, name: '페퍼민트',       price: 3500, emoji: '🌿', gradient: 'linear-gradient(135deg,#b2f7ef,#0db39e)', temps: HOT_ICE,  tabs: ['추천메뉴', '티'] },
  { id: 17, name: '캐모마일',       price: 3500, emoji: '🌼', gradient: 'linear-gradient(135deg,#fff3cd,#ffc107)', temps: HOT_ICE,  tabs: ['티'] },
  { id: 18, name: '복숭아아이스티', price: 3500, emoji: '🍑', gradient: 'linear-gradient(135deg,#ffd6b8,#ff8c42)', temps: ICE_ONLY, tabs: ['티'] },
  { id: 26, name: '유자차',         price: 3800, emoji: '🍋', gradient: 'linear-gradient(135deg,#fef9c3,#eab308)', temps: HOT_ICE,  tabs: ['티'] },
  { id: 27, name: '생강차',         price: 3800, emoji: '🫚', gradient: 'linear-gradient(135deg,#fde8c8,#d97706)', temps: HOT_ONLY, tabs: ['티'] },
  { id: 28, name: '녹차',           price: 3500, emoji: '🍵', gradient: 'linear-gradient(135deg,#d1fae5,#059669)', temps: HOT_ICE,  tabs: ['티'] },
  { id: 19, name: '쿠키',       price: 2500, emoji: '🍪', gradient: 'linear-gradient(135deg,#f5deb3,#a0522d)', temps: NO_TEMP, tabs: ['푸드'] },
  { id: 20, name: '마카롱',     price: 3000, emoji: '🌸', gradient: 'linear-gradient(135deg,#fce4ec,#ce93d8)', temps: NO_TEMP, tabs: ['추천메뉴', '푸드'] },
  { id: 21, name: '크로플',     price: 4500, emoji: '🥐', gradient: 'linear-gradient(135deg,#fff3cd,#e8a020)', temps: NO_TEMP, tabs: ['푸드'] },
  { id: 29, name: '치즈케이크', price: 5000, emoji: '🍰', gradient: 'linear-gradient(135deg,#fffde7,#f9a825)', temps: NO_TEMP, tabs: ['추천메뉴', '푸드'] },
];

// 영어 화면에서 쓰는 메뉴 이름 (id 기준). 한국어 이름은 MENUS의 name을 그대로 쓴다
const MENU_NAME_EN: Record<number, string> = {
  1: 'Peach Iced Tea',      2: 'Strawberry Latte',     3: 'Americano',               4: 'Cafe Latte',
  5: 'Vanilla Latte',       6: 'Condensed Milk Latte', 7: 'Cafe Mocha',              8: 'Decaf Americano',
  9: 'Decaf Cafe Latte',   10: 'Decaf Vanilla Latte', 11: 'Decaf Condensed Milk Latte', 12: 'Decaf Cafe Mocha',
  13: 'Grapefruit Ade',    14: 'Green Grape Ade',     15: 'Kiwi Juice',              22: 'Strawberry Latte',
  23: 'Blueberry Smoothie', 24: 'Mango Smoothie',     25: 'Milkshake',               16: 'Peppermint Tea',
  17: 'Chamomile Tea',     18: 'Peach Iced Tea',      26: 'Yuja (Citron) Tea',       27: 'Ginger Tea',
  28: 'Green Tea',         19: 'Cookie',              20: 'Macaron',                 21: 'Croffle',
  29: 'Cheesecake',
};
const menuName = (menu: MenuItem, lang: Lang) => (lang === 'en' ? MENU_NAME_EN[menu.id] ?? menu.name : menu.name);

const SUB_TABS: Tab[] = ['추천메뉴', '커피', '음료', '티', '푸드'];
const TAB_LABEL: Record<Lang, Record<Tab, string>> = {
  ko: {
    '추천메뉴': '추천메뉴',
    '커피': '커피(Coffee)',
    '음료': '음료(Beverage)',
    '티': '티(Tea)',
    '푸드': '푸드(Food)',
  },
  en: {
    '추천메뉴': 'Recommended',
    '커피': 'Coffee',
    '음료': 'Beverage',
    '티': 'Tea',
    '푸드': 'Food',
  },
};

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

const STEP1_DATA = [
  { markColor: 'gray',   markText: '통신A',  main: '통신사 VIP',       sub: '통합 월1회' },
  { markColor: 'blue',   markText: '통신B',  main: '통신사 우주패스',   sub: '월간 혜택' },
  { markColor: 'purple', markText: '포인트', main: '멀티플렉스 포인트', sub: '적립/사용' },
  { markColor: 'dark',   markText: '자동차', main: '자동차 멤버스',     sub: '제휴 할인' },
  { markColor: 'blue',   markText: '멤버십', main: '통신 멤버십',       sub: '할인/적립 월4회' },
  { markColor: 'yellow', markText: '쿠폰',   main: '메가쿠폰',          sub: 'APP 연동 쿠폰' },
];

// main/sub는 한국어, mainEn/subEn은 영어 화면 글자. 선택 상태의 키에는 한국어 main을 그대로 쓴다
interface PayTile { markColor: string; markText: string; main: string; mainEn: string; sub?: string; subEn?: string }

const PAY_ROW: PayTile[] = [
  { markColor: 'yellow', markText: 'Pay',  main: '카카오페이', mainEn: 'Kakao Pay' },
  { markColor: 'red',    markText: 'PAY',  main: '페이코',     mainEn: 'PAYCO' },
  { markColor: 'green',  markText: 'Pay',  main: '네이버페이', mainEn: 'Naver Pay' },
  { markColor: 'blue',   markText: 'zero', main: '제로페이',   mainEn: 'Zero Pay' },
  { markColor: 'red',    markText: 'Book', main: 'BC 페이북',  mainEn: 'BC Paybook' },
];

const BANK_ROW: PayTile[] = [
  { markColor: 'green',  markText: 'Pay',   main: '하나 Pay',  mainEn: 'Hana Pay' },
  { markColor: 'yellow', markText: 'Pay',   main: 'KB Pay',    mainEn: 'KB Pay' },
  { markColor: 'blue',   markText: 'Pay',   main: '신한 SOL',  mainEn: 'Shinhan SOL', sub: '1천원결제 5백P', subEn: '500P per ₩1,000' },
  { markColor: 'orange', markText: 'Pay',   main: '당근 페이', mainEn: 'Karrot Pay' },
  { markColor: 'blue',   markText: "Int'l", main: '알리페이',  mainEn: 'Alipay' },
];

const GIFT_ROW: PayTile[] = [
  { markColor: 'yellow', markText: '‖‖‖', main: '모바일상품권', mainEn: 'Mobile Gift Card', sub: '교환권/금액권', subEn: 'Item / Amount' },
  { markColor: 'yellow', markText: '선불', main: '선불카드',     mainEn: 'Prepaid Card' },
  { markColor: 'purple', markText: 'Gift', main: 'CJ기프트카드', mainEn: 'CJ Gift Card' },
  { markColor: 'gray',   markText: 'M·P',  main: '현대M포인트',  mainEn: 'Hyundai M Point', sub: '20% 사용', subEn: 'Use 20%' },
];

// 큰 결제 카드 두 개. id는 선택 상태와 '카드결제' 분기에 쓰는 값이라 한국어 그대로 둔다
const MAIN_PAY = [
  { id: '카드결제', name: { ko: '카드결제', en: 'Card Payment' }, sub: { ko: '삼성페이 / 애플페이', en: 'Samsung Pay / Apple Pay' } },
  { id: '앱카드',   name: { ko: '앱카드',   en: 'App Card' },     sub: { ko: 'QR / 바코드',         en: 'QR / Barcode' } },
] as const;

/** selectedPayment 값('카드결제' 또는 '0-1-페이코' 같은 타일 키)을 화면에 보일 이름으로 바꾼다 */
function paymentLabel(selected: string | null, lang: Lang): string {
  if (!selected) return '';
  const main = MAIN_PAY.find(p => p.id === selected);
  if (main) return main.name[lang];
  const tile = [...PAY_ROW, ...BANK_ROW, ...GIFT_ROW].find(t => selected.endsWith(`-${t.main}`));
  if (tile) return lang === 'en' ? tile.mainEn : tile.main;
  return selected;
}

const TEXT = {
  ko: {
    tempOnly: (temps: string) => `이 메뉴는 ${temps}만 선택할 수 있습니다. 온도를 다시 확인해 주세요.`,
    or: ' 또는 ',
    change: '변경',
    cafeName: '진흥원 카페',
    colMenu: '메뉴', colQty: '수량', colPrice: '가격',
    cartEmpty: '담은 메뉴가 없습니다',
    qty: (n: number) => `${n}개`,
    timeLeft: '남은시간',
    seconds: (n: number) => `${n}초`,
    clearAll: <>전체<br/>삭제</>,
    selectedItems: '선택한 상품',
    checkout: '결제하기',
    optionHeader: '선택하신 상품의 옵션을 모두 선택해주세요',
    closeOptions: '옵션 화면 닫기',
    optionExtra: (p: string) => `옵션 +${p}`,
    qtyDown: '수량 줄이기', qtyUp: '수량 늘리기',
    qtyAria: (n: number) => `수량 ${n}개`,
    selectedOptions: '선택된 옵션: ',
    none: '없음',
    resetOptions: '옵션 초기화',
    reset: '↺ 초기화',
    tempTitle: 'HOT / ICE 선택',
    tempOnlyTag: (t: string) => `${t} 전용`,
    tempOnlyNote: (t: string) => `이 메뉴는 ${t}만 선택할 수 있습니다.`,
    sizeTitle: '사이즈 선택', shotTitle: '샷 추가', sweetTitle: '당도 선택', toppingTitle: '토핑 선택',
    cancel: '취소',
    addToOrder: '주문담기',
    orderType: (label: string) => `이용 방식: ${label}`,
    orderList: '주문 내역',
    remove: '삭제',
    choosePayment: '결제수단을 선택해주세요.',
    orderAmount: '주문금액',
    amountDue: '결제할 금액:',
    payAmount: '결제 금액',
    cancelAll: '전체취소',
    back: '이전',
    next: '다음',
    stampTitle: '스탬프 적립',
    stampSub: '앱 가입 시 적립된 스탬프 확인 및 사용 가능',
    stampSave: '적립',
    stampNotice: <>입력하신 번호는 스탬프 적립, 혜택 제공을 위해 수집 이용됩니다.<br/>APP 회원가입 시, 동일한 번호의 스탬프 이력이 자동 연동됩니다.<br/>스탬프 적립 후 6개월간 미사용 시 수집 정보는 자동 삭제됩니다.</>,
    scanQR: 'QR 코드를 스캔해주세요',
    scanHelp: <>앱을 열어 QR 코드를 카메라로 스캔하시거나<br/>화면에 기기를 가까이 대주세요.</>,
    practiceOnly: '※ 실제 주문·결제는 진행되지 않습니다.',
    ok: '확인',
    cardTitle: '카드 결제 (간편 결제)',
    totalPay: '총 결제금액', installment: '할부개월', lumpSum: '일시불', cardNumber: '카드번호',
    requestApproval: '승인 요청',
    insertCard: '다음 그림과 같이 신용/체크카드를 넣어주세요.',
    insertCardNote: '(삼성페이는 카드 리더기에, 애플페이는 NFC 리더기에 휴대폰을 터치해주세요.)',
    paidAmount: (p: string) => `결제 금액 : ${p}`,
    paidOk: '결제가 정상적으로 처리되었습니다.',
    askReceipt: '영수증을 출력 하시겠습니까?',
    receiptHelp: <>예 : 출력&nbsp;&nbsp;/&nbsp;&nbsp;아니오 : 미출력</>,
    yes: '예', no: '아니오',
    payDone: '결제 완료!',
    orderOf: (label: string) => `${label} 주문`,
    waitNumber: '대기번호',
    waitReceipt: '영수증 출력이 완료될 때까지 기다려 주세요.',
    pickupHelp: <>상품제조가 완료되어 대기번호가 호출되면<br />픽업대로 오시기 바랍니다. 감사합니다.</>,
    newOrder: '새 주문하기',
  },
  en: {
    tempOnly: (temps: string) => `Only ${temps} is available for this item. Please check the temperature again.`,
    or: ' or ',
    change: 'Change',
    cafeName: 'Jinheungwon Cafe',
    colMenu: 'Item', colQty: 'Qty', colPrice: 'Price',
    cartEmpty: 'No items added yet',
    qty: (n: number) => `${n}`,
    timeLeft: 'Time left',
    seconds: (n: number) => `${n}s`,
    clearAll: <>Clear<br/>All</>,
    selectedItems: 'Items',
    checkout: 'Checkout',
    optionHeader: 'Please choose all options for your item',
    closeOptions: 'Close options',
    optionExtra: (p: string) => `Options +${p}`,
    qtyDown: 'Decrease quantity', qtyUp: 'Increase quantity',
    qtyAria: (n: number) => `Quantity ${n}`,
    selectedOptions: 'Selected options: ',
    none: 'None',
    resetOptions: 'Reset options',
    reset: '↺ Reset',
    tempTitle: 'Choose HOT / ICE',
    tempOnlyTag: (t: string) => `${t} only`,
    tempOnlyNote: (t: string) => `Only ${t} is available for this item.`,
    sizeTitle: 'Size', shotTitle: 'Extra Shot', sweetTitle: 'Sweetness', toppingTitle: 'Topping',
    cancel: 'Cancel',
    addToOrder: 'Add to Order',
    orderType: (label: string) => `Order type: ${label}`,
    orderList: 'Your Order',
    remove: 'Remove',
    choosePayment: 'Please choose a payment method.',
    orderAmount: 'Order total',
    amountDue: 'Amount due:',
    payAmount: 'Total',
    cancelAll: 'Cancel All',
    back: 'Back',
    next: 'Next',
    stampTitle: 'Collect Stamps',
    stampSub: 'Check and use the stamps saved with your app membership',
    stampSave: 'Collect',
    stampNotice: <>Your number is collected to save stamps and provide benefits.<br/>When you join the app, stamps saved under the same number are linked automatically.<br/>If stamps are not used for 6 months, the collected information is deleted automatically.</>,
    scanQR: 'Please scan the QR code',
    scanHelp: <>Open the app and scan the QR code with your camera,<br/>or hold your device close to the screen.</>,
    practiceOnly: '※ This is practice only. No real order or payment is made.',
    ok: 'OK',
    cardTitle: 'Card Payment (Easy Pay)',
    totalPay: 'Total', installment: 'Installments', lumpSum: 'Single payment', cardNumber: 'Card number',
    requestApproval: 'Request Approval',
    insertCard: 'Please insert your credit/debit card as shown below.',
    insertCardNote: '(For Samsung Pay, touch your phone to the card reader. For Apple Pay, touch it to the NFC reader.)',
    paidAmount: (p: string) => `Amount: ${p}`,
    paidOk: 'Your payment was successful.',
    askReceipt: 'Would you like a receipt?',
    receiptHelp: <>Yes: Print&nbsp;&nbsp;/&nbsp;&nbsp;No: Don't print</>,
    yes: 'Yes', no: 'No',
    payDone: 'Payment Complete!',
    orderOf: (label: string) => `Order: ${label}`,
    waitNumber: 'Order Number',
    waitReceipt: 'Please wait until your receipt is printed.',
    pickupHelp: <>When your order is ready and your number is called,<br />please come to the pickup counter. Thank you.</>,
    newOrder: 'New Order',
  },
};

export default function CafePage() {
  const navigate = useNavigate();

  const [activeSubTab, setActiveSubTab] = useState<Tab>('추천메뉴');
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

  // 화면 언어. 첫 화면에서만 바꿀 수 있고, 카페에 다시 들어오면 한국어로 시작한다
  const [lang, setLang] = useState<Lang>('ko');
  const t = TEXT[lang];
  const won = (n: number) => formatWon(n, lang);

  // 주문 제한 시간은 이용 방식을 고른 뒤에만 센다 (첫 화면에서는 멈춤, 타이머는 항상 하나)
  useEffect(() => {
    if (!ordering) return;
    const id = setInterval(() => setTimer(t => Math.max(0, t - 1)), 1000);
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
    popupTemp,
    addedLabel(SIZE_CHOICES, popupOptions.size, lang),
    addedLabel(SHOT_CHOICES, popupOptions.shot, lang),
    addedLabel(SWEET_CHOICES, popupOptions.sweetness, lang),
    addedLabel(TOPPING_CHOICES, popupOptions.topping, lang),
  ].filter(Boolean).join(', ') || t.none;

  // 화면의 비활성 카드와 별개로, 허용되지 않은 온도는 상태에 들어가지 않게 한 번 더 막는다
  const selectTemp = (t: Temp) => {
    if (popupMenu && isTempAllowed(popupMenu, t)) setPopupTemp(t);
  };

  const openPopup = (menu: MenuItem) => {
    if (menu.tabs.includes('푸드')) {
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
      alert(t.tempOnly(popupMenu.temps.join(t.or)));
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

  const removeFromCart = (i: number) => setCart(prev => prev.filter((_, idx) => idx !== i));

  const updateQty = (i: number, delta: number) =>
    setCart(prev => prev.map((item, idx) => idx === i ? { ...item, qty: Math.max(1, item.qty + delta) } : item));

  const resetAll = () => {
    setCart([]); setShowOptions(false); setOptionsPhase('review');
    setSelectedPayment(null); setSelectedDiscount(null);
    setShowStampPopup(false); setStampPhone('');
    setShowQRPopup(false); setShowPayPopup(false); setPayFull(false);
    setShowPayConfirm(false); setShowDone(false); setActiveSubTab('추천메뉴');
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
    return <CafeStartScreen onSelect={chooseOrderType} lang={lang} onLangChange={setLang} />;
  }
  const orderTypeInfo = getOrderType(orderType);
  const orderTypeLabel = orderTypeInfo.label[lang];
  const OrderTypeIcon = orderTypeInfo.icon;

  return (
    <LangProvider value={lang}>
    <div lang={lang} style={{ display: 'flex', flexDirection: 'column', height: '100%', background: '#fff', overflow: 'hidden', fontFamily: '"Apple SD Gothic Neo", "Malgun Gothic", sans-serif', position: 'relative' }}>

      {/* ── 메인 헤더 ── */}
      <div style={{ background: Y, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '21px 30px', flexShrink: 0 }}>
        {/* 상단 홈버튼 제거됨 */}
        {/* 이용 방식 표시. 누르면 첫 화면에서 다시 고를 수 있음 (장바구니는 그대로) */}
        <div style={{ width: 260, display: 'flex' }}>
          <button onClick={() => setOrderType(null)} style={{ display: 'flex', alignItems: 'center', gap: 8, background: '#fff', color: BK, border: 'none', borderRadius: 999, fontSize: 28, padding: '10px 20px', fontWeight: 800, cursor: 'pointer', whiteSpace: 'nowrap' }}>
            <OrderTypeIcon size={32} strokeWidth={2.5} aria-hidden="true" />
            {orderTypeLabel}
            <span style={{ fontSize: 24, fontWeight: 700, color: '#444', marginLeft: 4 }}>{t.change}</span>
          </button>
        </div>
        <span style={{ fontSize: 42, fontWeight: 900, color: '#fff', textShadow: '0 1px 2px rgba(0,0,0,0.15)' }}>{t.cafeName}</span>
        {/* 언어 버튼 자리. 언어는 첫 화면에서만 고르므로 버튼은 없애고, 가게 이름이 가운데에 오도록 빈 칸만 둔다 */}
        <div style={{ width: 260 }} aria-hidden="true" />
      </div>

      {/* ── 카테고리 탭 ── */}
      <div style={{ display: 'flex', background: '#fff', borderBottom: `3px solid ${Y}`, flexShrink: 0 }}>
        {SUB_TABS.map(tab => (
          <button key={tab} onClick={() => setActiveSubTab(tab)} style={{
            flex: 1, textAlign: 'center', padding: '13px 4px', fontSize: 22,
            color: activeSubTab === tab ? Y : '#555', fontWeight: activeSubTab === tab ? 700 : 400,
            border: 'none', background: 'none', cursor: 'pointer',
            borderBottom: `3px solid ${activeSubTab === tab ? Y : 'transparent'}`,
            marginBottom: -3, whiteSpace: 'nowrap',
          }}>{TAB_LABEL[lang][tab]}</button>
        ))}
      </div>

      {/* ── 메뉴 그리드 (3열) ── */}
      <div style={{ flex: 1, overflowY: 'auto', background: '#eee' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4 }}>
          {filteredMenus.map(menu => (
            <button key={menu.id} onClick={() => openPopup(menu)} style={{
              background: '#fff', border: 'none', padding: '20px 14px 16px',
              display: 'flex', flexDirection: 'column', alignItems: 'center', cursor: 'pointer',
            }}>
              <div style={{ position: 'relative', width: 210, height: 210, borderRadius: 30, background: MENU_IMAGE[menu.id] ? 'none' : menu.gradient, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 80, marginBottom: 10, overflow: 'hidden' }}>
                {MENU_IMAGE[menu.id]
                  ? <img src={MENU_IMAGE[menu.id]} alt={menuName(menu, lang)} style={{ width: '100%', height: '100%', objectFit: 'cover' }}/>
                  : menu.emoji}
              </div>
              <span style={{ fontSize: 26, color: '#222', fontWeight: 600, textAlign: 'center', lineHeight: 1.3, wordBreak: 'keep-all', marginBottom: 5 }}>{menuName(menu, lang)}</span>
              <span style={{ fontSize: 24, color: '#555' }}>{won(menu.price)}</span>
            </button>
          ))}
        </div>
      </div>

      {/* ── 하단 영역 ── */}
      <div style={{ display: 'flex', background: '#f7f7f7', borderTop: '2px solid #ddd', flexShrink: 0 }}>

        {/* 왼쪽: 장바구니 */}
        <div style={{ flex: 3, borderRight: '1px solid #ddd' }}>
          <div style={{ display: 'flex', alignItems: 'center', padding: '12px 14px', background: '#efefef', borderBottom: '1px solid #ddd' }}>
            <div style={{ flex: 1, textAlign: 'center', fontSize: 24, color: '#555', fontWeight: 600 }}>{t.colMenu}</div>
            <div style={{ width: 150, textAlign: 'center', fontSize: 24, color: '#555', fontWeight: 600 }}>{t.colQty}</div>
            <div style={{ width: 100, textAlign: 'center', fontSize: 24, color: '#555', fontWeight: 600 }}>{t.colPrice}</div>
          </div>
          {/* 장바구니 줄 수 제한이 없으므로, 목록은 약 3줄 높이까지만 늘어나고 그 이상은 이 안에서 스크롤된다 (위 메뉴 영역이 줄어들지 않게) */}
          <div style={{ maxHeight: 216, overflowY: 'auto' }}>
          {cart.length === 0 ? (
            <div style={{ padding: '24px 14px', textAlign: 'center', fontSize: 24, color: '#bbb' }}>{t.cartEmpty}</div>
          ) : cart.map((item, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', padding: '12px 14px', gap: 8, borderTop: i > 0 ? '1px solid #eee' : undefined }}>
              <button onClick={() => removeFromCart(i)} style={{
                width: 46, height: 46, borderRadius: '50%', border: `2px solid ${Y}`,
                background: '#fff', color: Y, fontSize: 22, fontWeight: 900,
                cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
                flexShrink: 0, lineHeight: 1,
              }}>✕</button>
              <span style={{ flex: 1, fontSize: 22, fontWeight: 600, color: '#222', lineHeight: 1.3, wordBreak: 'keep-all' }}>
                {item.temp ? `(${item.temp}) ` : ''}{menuName(item.menu, lang)}
              </span>
              <div style={{ width: 150, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                <button onClick={() => updateQty(i, -1)} style={{
                  width: 44, height: 44, borderRadius: '50%', border: 'none',
                  background: BK, color: '#fff', fontSize: 28, fontWeight: 700,
                  cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  lineHeight: 1, flexShrink: 0,
                }}>−</button>
                <span style={{ fontSize: 22, fontWeight: 600, color: Y, minWidth: 40, textAlign: 'center' }}>{t.qty(item.qty)}</span>
                <button onClick={() => updateQty(i, 1)} style={{
                  width: 44, height: 44, borderRadius: '50%', border: 'none',
                  background: BK, color: '#fff', fontSize: 28, fontWeight: 700,
                  cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  lineHeight: 1, flexShrink: 0,
                }}>+</button>
              </div>
              <span style={{ width: 100, textAlign: 'right', fontSize: 22, fontWeight: 600, color: '#333', flexShrink: 0 }}>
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
              <div style={{ fontSize: 22, color: '#777' }}>{t.timeLeft}</div>
              <div style={{ fontSize: 42, fontWeight: 700, color: Y, lineHeight: 1 }}>{t.seconds(timer)}</div>
            </div>
            <button onClick={resetAll} style={{
              width: 90, height: 90, borderRadius: '50%', border: 'none',
              background: Y, color: '#fff', fontSize: 22, fontWeight: 700,
              cursor: 'pointer', lineHeight: 1.2,
            }}>{t.clearAll}</button>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 24, color: '#555' }}>
            <span>{t.selectedItems}</span>
            <strong style={{ color: BK, fontSize: 28 }}>{t.qty(totalQty)}</strong>
          </div>
          <button onClick={goToCheckout} style={{
            background: '#1a1a1a', color: Y, border: 'none', borderRadius: 14,
            padding: '18px 8px', cursor: 'pointer', fontSize: 24, fontWeight: 700,
            display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, lineHeight: 1.3,
          }}>
            <span style={{ fontSize: 30 }}>🛒</span>
            <span>{won(totalPrice)}</span>
            <span>{t.checkout}</span>
          </button>
        </div>
      </div>

      {/* ── 옵션 팝업 ── */}
      {popupMenu && (() => {
        // 온도 카드는 기존 순서(ICE, HOT)를 유지하고, 이 메뉴에서 고를 수 없는 온도는 비활성으로 보여 준다
        const onlyTemp = popupMenu.temps.length === 1 ? popupMenu.temps[0] : null;
        const tempChoices = (['ICE', 'HOT'] as const).map(t => ({
          value: t as Temp, label: t, price: 0, icon: <TempIcon temp={t} />,
          tone: t === 'HOT' ? 'hot' as const : 'ice' as const,
          disabled: !popupMenu.temps.includes(t),
        }));
        const sizeChoices = SIZE_CHOICES.map(c => ({ ...c, label: choiceLabel(c, lang), icon: <SizeIcon size={c.value} /> }));
        const shotChoices = SHOT_CHOICES.map(c => ({ ...c, label: choiceLabel(c, lang), icon: <ShotIcon shots={c.value} /> }));
        const sweetChoices = SWEET_CHOICES.map(c => ({ ...c, label: choiceLabel(c, lang), icon: <SweetIcon kind={c.value} /> }));
        const toppingChoices = TOPPING_CHOICES.map(c => ({ ...c, label: choiceLabel(c, lang), icon: <ToppingIcon kind={c.value} /> }));
        return (
          <div style={{ position: 'absolute', inset: 0, background: '#fff', zIndex: 100, display: 'flex', flexDirection: 'column' }}>

            {/* 헤더 */}
            <div style={{ background: '#FFD600', padding: '30px 42px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
              <span style={{ fontSize: 33, fontWeight: 700, color: '#222' }}>{t.optionHeader}</span>
              <button onClick={() => setPopupMenu(null)} aria-label={t.closeOptions} style={{ width: 72, height: 72, background: '#e6b800', borderRadius: '50%', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 39, fontWeight: 900, color: '#333', cursor: 'pointer' }}>✕</button>
            </div>

            {/* 상품 정보 */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 30, padding: '30px 42px', borderBottom: '1px solid #eee', flexShrink: 0 }}>
              <div style={{ width: 150, height: 150, borderRadius: 24, background: MENU_IMAGE[popupMenu.id] ? 'none' : popupMenu.gradient, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 72, flexShrink: 0, overflow: 'hidden' }}>
                {MENU_IMAGE[popupMenu.id]
                  ? <img src={MENU_IMAGE[popupMenu.id]} alt={menuName(popupMenu, lang)} style={{ width: '100%', height: '100%', objectFit: 'cover' }}/>
                  : popupMenu.emoji}
              </div>
              <div style={{ flex: 1 }}>
                <p style={{ margin: 0, fontSize: 39, fontWeight: 700, color: '#222' }}>
                  {popupTemp ? `(${popupTemp}) ` : ''}{menuName(popupMenu, lang)}
                </p>
                <p style={{ margin: '6px 0 0', fontSize: 45, fontWeight: 900, color: '#FF6600' }}>
                  {won(popupPrice)}
                  {optionExtra > 0 && <span style={{ fontSize: 30, color: '#aaa', fontWeight: 400, marginLeft: 12 }}>{t.optionExtra(won(optionExtra))}</span>}
                </p>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
                <button onClick={() => setPopupQty(q => Math.max(1, q - 1))} aria-label={t.qtyDown} style={{ width: 78, height: 78, borderRadius: '50%', border: `2px solid ${BK}`, background: '#fff', fontSize: 48, fontWeight: 700, cursor: 'pointer', lineHeight: 1 }}>−</button>
                <span style={{ fontSize: 42, fontWeight: 700, minWidth: 48, textAlign: 'center' }} aria-label={t.qtyAria(popupQty)}>{popupQty}</span>
                <button onClick={() => setPopupQty(q => q + 1)} aria-label={t.qtyUp} style={{ width: 78, height: 78, borderRadius: '50%', border: `2px solid ${BK}`, background: '#fff', fontSize: 48, fontWeight: 700, cursor: 'pointer', lineHeight: 1 }}>+</button>
              </div>
            </div>

            {/* 선택된 옵션 바 */}
            <div style={{ margin: '18px 36px', background: '#FFF9C4', border: '2px solid #FFD600', borderRadius: 24, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '15px 30px', flexShrink: 0 }}>
              <div style={{ minWidth: 0, wordBreak: 'keep-all' }} aria-live="polite">
                <span style={{ fontSize: 30, color: '#666' }}>{t.selectedOptions}</span>
                <span style={{ fontSize: 30, color: '#333', fontWeight: 600 }}>{selectedOptionsText}</span>
              </div>
              <button onClick={resetOptions} aria-label={t.resetOptions} style={{ flexShrink: 0, marginLeft: 18, background: '#333', color: '#fff', fontSize: 27, fontWeight: 700, borderRadius: 15, padding: '9px 24px', border: 'none', cursor: 'pointer', whiteSpace: 'nowrap' }}>{t.reset}</button>
            </div>

            {/* 옵션 목록 */}
            <div style={{ flex: 1, overflowY: 'auto', paddingBottom: 24 }}>

              {popupMenu.temps.length > 0 && (
                <OptionGroup
                  name="cafe-opt-temp"
                  title={t.tempTitle}
                  choices={tempChoices}
                  selected={popupTemp}
                  onSelect={v => { if (v) selectTemp(v); }}
                  showPrice={false}
                  headExtra={onlyTemp && (
                    <span className={`cafe-opt-only cafe-opt-only--${onlyTemp === 'HOT' ? 'hot' : 'ice'}`}>{t.tempOnlyTag(onlyTemp)}</span>
                  )}
                  note={onlyTemp ? { id: 'cafe-opt-temp-note', text: t.tempOnlyNote(onlyTemp) } : undefined}
                />
              )}

              <OptionGroup name="cafe-opt-size" title={t.sizeTitle} choices={sizeChoices}
                selected={popupOptions.size} onSelect={v => setPopupOptions(o => ({ ...o, size: v }))} />

              <OptionGroup name="cafe-opt-shot" title={t.shotTitle} choices={shotChoices}
                selected={popupOptions.shot} onSelect={v => setPopupOptions(o => ({ ...o, shot: v }))} />

              <OptionGroup name="cafe-opt-sweet" title={t.sweetTitle} choices={sweetChoices}
                selected={popupOptions.sweetness} onSelect={v => setPopupOptions(o => ({ ...o, sweetness: v }))} />

              <OptionGroup name="cafe-opt-topping" title={t.toppingTitle} choices={toppingChoices}
                selected={popupOptions.topping} onSelect={v => setPopupOptions(o => ({ ...o, topping: v }))} />
            </div>

            {/* 하단 버튼 */}
            <div style={{ display: 'flex', borderTop: '1px solid #ddd', flexShrink: 0 }}>
              <button onClick={() => setPopupMenu(null)} style={{ flex: 1, background: '#222', color: '#fff', fontSize: 39, fontWeight: 700, padding: '42px 0', border: 'none', cursor: 'pointer' }}>{t.cancel}</button>
              <button onClick={addToCart} style={{ flex: 1, background: Y, color: '#fff', fontSize: 39, fontWeight: 700, padding: '42px 0', border: 'none', cursor: 'pointer' }}>{t.addToOrder}</button>
            </div>
          </div>
        );
      })()}

      {/* ── 주문/결제 패널 ── */}
      {showOptions && (
        <div style={{ position: 'absolute', inset: 0, background: '#fff', zIndex: 50, display: 'flex', flexDirection: 'column' }}>
          <div style={{ background: Y, padding: '42px 48px', flexShrink: 0 }}>
            <h1 style={{ margin: 0, fontSize: 57, fontWeight: 900, textAlign: 'center', color: BK }}>{t.cafeName}</h1>
            <div style={{ display: 'flex', justifyContent: 'center', marginTop: 18 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 12, background: '#fff', color: BK, borderRadius: 999, padding: '10px 30px', fontSize: 36, fontWeight: 800 }}>
                <OrderTypeIcon size={40} strokeWidth={2.5} aria-hidden="true" />
                {t.orderType(orderTypeLabel)}
              </span>
            </div>
          </div>

          <div style={{ flex: 1, overflowY: 'auto', padding: 60 }}>

            {optionsPhase === 'review' && (
              <div>
                <p style={{ fontSize: 51, fontWeight: 700, marginBottom: 42, color: BK }}>{t.orderList}</p>
                {cart.map((item, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 30, padding: '36px 0', borderBottom: '1px solid #eee' }}>
                    <div style={{ width: 102, height: 102, borderRadius: 20, overflow: 'hidden', flexShrink: 0, background: item.menu.gradient, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 56 }}>
                      {MENU_IMAGE[item.menu.id]
                        ? <img src={MENU_IMAGE[item.menu.id]} alt={menuName(item.menu, lang)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        : item.menu.emoji}
                    </div>
                    <div style={{ flex: 1 }}>
                      <p style={{ margin: 0, fontWeight: 700, fontSize: 45 }}>{menuName(item.menu, lang)}{item.temp ? ` (${item.temp})` : ''}</p>
                      <p style={{ margin: '6px 0 0', color: '#FF3300', fontSize: 39, fontWeight: 700 }}>{won((item.menu.price + item.optionExtra) * item.qty)}</p>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
                      <button onClick={() => updateQty(i, -1)} style={{ width: 84, height: 84, borderRadius: '50%', border: `2px solid ${BK}`, background: '#fff', fontSize: 45, fontWeight: 700, cursor: 'pointer' }}>−</button>
                      <span style={{ fontSize: 45, fontWeight: 700, minWidth: 54, textAlign: 'center' }}>{item.qty}</span>
                      <button onClick={() => updateQty(i, 1)} style={{ width: 84, height: 84, borderRadius: '50%', border: `2px solid ${BK}`, background: '#fff', fontSize: 45, fontWeight: 700, cursor: 'pointer' }}>+</button>
                    </div>
                    <button onClick={() => removeFromCart(i)} style={{ background: '#e53e3e', color: '#fff', border: 'none', borderRadius: 21, padding: '18px 30px', fontSize: 36, fontWeight: 700, cursor: 'pointer' }}>{t.remove}</button>
                  </div>
                ))}
              </div>
            )}

            {optionsPhase === 'payment' && (() => {
              const stepBadge = (n: number, label: string) => (
                <div style={{ display: 'flex', alignItems: 'center', gap: 24, marginBottom: 24 }}>
                  <span style={{ background: Y, color: BK, fontSize: 33, fontWeight: 800, padding: '9px 30px', borderRadius: 60 }}>STEP{n}</span>
                  <span style={{ fontSize: 36, fontWeight: 600, color: '#222' }}>{label}</span>
                </div>
              );
              const markBadge = (mc: string, mt: string) => {
                const s = MARK_STYLE[mc] ?? MARK_STYLE.gray;
                return (
                  <span style={{ background: s.bg, color: s.color, fontSize: 24, fontWeight: 700, padding: '6px 12px', borderRadius: 9, flexShrink: 0, whiteSpace: 'nowrap' }}>{mt}</span>
                );
              };
              const smallTile = (mc: string, mt: string, main: string, sub: string | undefined, selected: boolean, onClick: () => void) => (
                <button onClick={onClick} style={{
                  display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 9,
                  padding: '18px 9px', border: `2px solid ${selected ? Y : '#e0e0e0'}`,
                  borderRadius: 21, background: selected ? '#fffbe6' : '#fff',
                  cursor: 'pointer', textAlign: 'center',
                }}>
                  {markBadge(mc, mt)}
                  <span style={{ fontSize: 27, fontWeight: 600, color: '#222', lineHeight: 1.3, wordBreak: 'keep-all' }}>{main}</span>
                  {sub && <span style={{ fontSize: 24, color: '#888', lineHeight: 1.2 }}>{sub}</span>}
                </button>
              );
              return (
                <div>
                  {stepBadge(1, t.choosePayment)}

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
                    ].map(({ id, name, sub, icon }) => (
                      <button key={id} onClick={() => setSelectedPayment(id)} style={{
                        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12,
                        padding: '30px 18px', border: `3px solid ${selectedPayment === id ? Y : '#e0e0e0'}`,
                        borderRadius: 30, background: selectedPayment === id ? '#fffbe6' : '#fff',
                        cursor: 'pointer',
                      }}>
                        {icon}
                        <span style={{ fontSize: 39, fontWeight: 700, color: '#222' }}>{name[lang]}</span>
                        <span style={{ fontSize: 27, color: '#888' }}>{sub[lang]}</span>
                      </button>
                    ))}
                  </div>

                  {[PAY_ROW, BANK_ROW].map((row, ri) => (
                    <div key={ri} style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 15, marginBottom: 18 }}>
                      {row.map((p, i) => smallTile(p.markColor, p.markText, lang === 'en' ? p.mainEn : p.main, lang === 'en' ? p.subEn : p.sub, selectedPayment === `${ri}-${i}-${p.main}`, () => setSelectedPayment(`${ri}-${i}-${p.main}`)))}
                    </div>
                  ))}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 15, marginBottom: 18 }}>
                    {GIFT_ROW.map((p, i) => smallTile(p.markColor, p.markText, lang === 'en' ? p.mainEn : p.main, lang === 'en' ? p.subEn : p.sub, selectedPayment === `gift-${i}-${p.main}`, () => setSelectedPayment(`gift-${i}-${p.main}`)))}
                  </div>
                </div>
              );
            })()}
          </div>

          <div style={{ background: '#f8f8f8', borderTop: '1px solid #e0e0e0', padding: '30px 48px', flexShrink: 0 }}>
            {optionsPhase === 'payment' ? (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
                <div style={{ display: 'flex', gap: 48 }}>
                  <span style={{ fontSize: 36, color: '#666' }}>{t.orderAmount} <strong style={{ color: BK }}>{won(totalPrice)}</strong></span>
                  <span style={{ fontSize: 36, color: '#666' }}>{t.amountDue} <strong style={{ color: '#FF3300' }}>{won(totalPrice)}</strong></span>
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 24, fontSize: 39, fontWeight: 700 }}>
                <span>{t.payAmount}</span><span>{won(totalPrice)}</span>
              </div>
            )}
            <div style={{ display: 'flex', gap: 24 }}>
              <button onClick={startNewOrder} style={{ flex: 1, padding: '36px 0', borderRadius: 27, border: 'none', background: '#e53e3e', color: '#fff', fontSize: 39, fontWeight: 700, cursor: 'pointer' }}>{t.cancelAll}</button>
              <button onClick={handleBack} style={{ flex: 1, padding: '36px 0', borderRadius: 27, border: `2px solid ${BK}`, background: '#fff', color: BK, fontSize: 39, fontWeight: 700, cursor: 'pointer' }}>{t.back}</button>
              <button onClick={handleNext} disabled={nextDisabled} style={{ flex: 1, padding: '36px 0', borderRadius: 27, border: 'none', background: nextDisabled ? '#ccc' : Y, color: nextDisabled ? '#fff' : BK, fontSize: 39, fontWeight: 700, cursor: nextDisabled ? 'default' : 'pointer' }}>{t.next}</button>
            </div>
          </div>
        </div>
      )}

      {/* ── 스탬프 팝업 ── */}
      {showStampPopup && (() => {
        const goToPay = () => {
          setShowStampPopup(false);
          if (selectedPayment === '카드결제') setShowPayPopup(true);
          else setShowQRPopup(true);
        };
        const pressKey = (key: string) => {
          if (key === '←') { setStampPhone(p => p.slice(0, -1)); return; }
          if (key === '010') { setStampPhone(''); return; }
          if (stampPhone.length < 8) setStampPhone(p => p + key);
        };
        const displayNum = '010-' + stampPhone.slice(0, 4) + (stampPhone.length > 4 ? '-' + stampPhone.slice(4) : '');
        const keys = ['1','2','3','4','5','6','7','8','9','010','0','←'];
        return (
          <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.55)', zIndex: 250, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 36 }}>
            <div style={{ background: '#fff', borderRadius: 36, overflow: 'hidden', width: '100%' }}>

              <div style={{ background: Y, padding: '24px 40px 20px', position: 'relative', textAlign: 'center' }}>
                <p style={{ margin: 0, fontSize: 40, fontWeight: 900, color: BK }}>{t.stampTitle}</p>
                <p style={{ margin: '8px 0 0', fontSize: 22, color: '#444' }}>{t.stampSub}</p>
                <button onClick={goToPay} style={{
                  position: 'absolute', top: 20, right: 28,
                  width: 66, height: 66, borderRadius: '50%',
                  background: BK, border: 'none', color: '#fff',
                  fontSize: 32, fontWeight: 900, cursor: 'pointer',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>✕</button>
              </div>

              <div style={{ padding: '20px 48px 16px', textAlign: 'center' }}>
                <p style={{ margin: 0, fontSize: 60, fontWeight: 700, color: BK, letterSpacing: 4 }}>{displayNum}</p>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 0, borderTop: '1px solid #eee', borderLeft: '1px solid #eee' }}>
                {keys.map(k => (
                  <button key={k} onClick={() => pressKey(k)} style={{
                    padding: '28px 0', fontSize: k === '←' ? 36 : 44, fontWeight: 600,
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
                  background: '#FF9500', color: '#fff', fontSize: 36, fontWeight: 700, cursor: 'pointer',
                }}>{t.stampSave}</button>
              </div>

              <p style={{ margin: '0 0 24px', padding: '0 40px', fontSize: 20, color: '#888', textAlign: 'center', lineHeight: 1.5 }}>
                {t.stampNotice}
              </p>
            </div>
          </div>
        );
      })()}

      {/* ── QR 팝업 ── */}
      {showQRPopup && (
        <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.6)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 72 }}>
          <div style={{ background: '#fff', borderRadius: 48, overflow: 'hidden', width: '100%', maxWidth: 960 }}>

            <div style={{ background: Y, padding: '42px 48px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <h2 style={{ margin: 0, fontSize: 48, fontWeight: 800, color: BK }}>{paymentLabel(selectedPayment, lang)}</h2>
              <button onClick={() => { setShowQRPopup(false); setShowPayConfirm(true); }} style={{ background: BK, border: 'none', borderRadius: '50%', width: 84, height: 84, color: '#fff', fontSize: 42, fontWeight: 900, cursor: 'pointer' }}>✕</button>
            </div>

            <div style={{ padding: '42px 60px 24px', textAlign: 'center' }}>
              <p style={{ margin: 0, fontSize: 36, color: '#888' }}>{t.payAmount}</p>
              <p style={{ margin: '12px 0 0', fontSize: 78, fontWeight: 900, color: '#e63946' }}>{won(totalPrice)}</p>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '24px 60px 48px', gap: 36 }}>
              <div style={{ width: 480, height: 480, border: '2px solid #eee', borderRadius: 30, padding: 30, background: '#fff' }}>
                <svg viewBox="0 0 21 21" width="100%" height="100%" shapeRendering="crispEdges">
                  {[
                    '111111101101001111111','100000100010101000001','101110101001001011101',
                    '101110100110001011101','101110101011101011101','100000100100001000001',
                    '111111101010111111111','000000001101000000000','101011110100101001010',
                    '010100000010010110101','110010111001001001010','001001000110100100101',
                    '100100101000010010010','010010000101001011001','111111100010000100100',
                    '100000101101011010010','101110100010100101101','101110101001001000110',
                    '101110100110110110001','100000101000000001100','111111100110101010010',
                  ].map((row, r) =>
                    row.split('').map((cell, c) =>
                      cell === '1' ? <rect key={`${r}-${c}`} x={c} y={r} width="1" height="1" fill={BK} /> : null
                    )
                  )}
                </svg>
              </div>
              <p style={{ margin: 0, fontSize: 42, fontWeight: 700, color: '#222' }}>{t.scanQR}</p>
              <p style={{ margin: 0, fontSize: 33, color: '#aaa', textAlign: 'center', lineHeight: 1.5 }}>{t.scanHelp}</p>
              <p style={{ margin: 0, fontSize: 30, color: '#e53e3e' }}>{t.practiceOnly}</p>
            </div>

            <div style={{ padding: '0 48px 48px' }}>
              <button onClick={() => { setShowQRPopup(false); setShowPayConfirm(true); }} style={{ width: '100%', padding: '39px 0', borderRadius: 30, border: 'none', background: Y, color: BK, fontSize: 45, fontWeight: 700, cursor: 'pointer' }}>{t.ok}</button>
            </div>
          </div>
        </div>
      )}

      {/* ── 카드 결제 팝업 ── */}
      {showPayPopup && (
        <div style={{ position: 'absolute', inset: 0, background: '#fff', zIndex: 200, display: 'flex', flexDirection: 'column' }}>

          <div style={{ background: Y, padding: '36px 48px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
            <h1 style={{ margin: 0, fontSize: 48, fontWeight: 700, color: BK, lineHeight: 1 }}>{t.cardTitle}</h1>
            <button onClick={() => { setShowPayPopup(false); }} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 6 }}>
              <svg viewBox="0 0 24 24" width={60} height={60} stroke={BK} strokeWidth={2.5} fill="none" strokeLinecap="round">
                <path d="M6 6 L18 18 M18 6 L6 18"/>
              </svg>
            </button>
          </div>

          <div style={{ flex: 1, overflowY: 'auto', padding: '0 48px 48px' }}>
            <div style={{ borderBottom: '1px solid #eee' }}>
              {[
                { k: t.totalPay,    v: won(totalPrice), bold: true, color: '#e63946' },
                { k: t.installment, v: t.lumpSum },
                { k: t.cardNumber,  v: '' },
              ].map(({ k, v, bold, color }) => (
                <div key={k} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '33px 0', borderTop: '1px solid #eee' }}>
                  <span style={{ fontSize: 39, color: '#333', fontWeight: 500 }}>{k}</span>
                  <span style={{ fontSize: 39, fontWeight: bold ? 700 : 500, color: color ?? '#333' }}>{v}</span>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 30, margin: '42px 0' }}>
              <button onClick={() => setShowPayPopup(false)} style={{ flex: 1, padding: '36px 0', borderRadius: 24, border: `2px solid ${BK}`, background: '#fff', color: BK, fontSize: 42, fontWeight: 700, cursor: 'pointer' }}>{t.cancel}</button>
              <button onClick={() => { setShowPayPopup(false); setShowPayConfirm(true); }} style={{ flex: 1, padding: '36px 0', borderRadius: 24, border: 'none', background: Y, color: BK, fontSize: 42, fontWeight: 700, cursor: 'pointer' }}>{t.requestApproval}</button>
            </div>

            <div style={{ marginBottom: 42 }}>
              <p style={{ margin: '0 0 18px', fontSize: 39, fontWeight: 600, color: '#222' }}>{t.insertCard}</p>
              <p style={{ margin: 0, fontSize: 33, color: '#888', lineHeight: 1.5 }}>{t.insertCardNote}</p>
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

            <p style={{ margin: '36px 0 0', fontSize: 33, color: '#e53e3e' }}>{t.practiceOnly}</p>
          </div>
        </div>
      )}

      {/* ── 결제 확인 팝업 ── */}
      {showPayConfirm && (
        <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.55)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 60 }}>
          <div style={{ background: '#fff', borderRadius: 54, padding: '72px 60px', width: '100%', maxWidth: 1020, textAlign: 'center' }}>
            <p style={{ fontSize: 51, fontWeight: 700, lineHeight: 1.6, margin: '0 0 36px' }}>
              {t.paidAmount(won(totalPrice))}<br />
              {t.paidOk}
            </p>
            <p style={{ fontSize: 51, fontWeight: 700, margin: '0 0 42px' }}>{t.askReceipt}</p>
            <div style={{ background: '#f5f5f5', borderRadius: 27, padding: '30px 42px', marginBottom: 36, fontSize: 42, color: '#555', textAlign: 'left' }}>
              {t.receiptHelp}
            </div>
            <p style={{ fontSize: 36, color: '#e53e3e', margin: '0 0 48px' }}>{t.practiceOnly}</p>
            <div style={{ display: 'flex', gap: 30 }}>
              <button onClick={() => { setShowPayConfirm(false); setShowDone(true); }} style={{ flex: 1, padding: '39px 0', borderRadius: 27, border: 'none', background: Y, color: BK, fontSize: 48, fontWeight: 700, cursor: 'pointer' }}>{t.yes}</button>
              <button onClick={() => { setShowPayConfirm(false); setShowDone(true); }} style={{ flex: 1, padding: '39px 0', borderRadius: 27, border: `2px solid ${BK}`, background: '#fff', color: BK, fontSize: 48, fontWeight: 700, cursor: 'pointer' }}>{t.no}</button>
            </div>
          </div>
        </div>
      )}

      {/* ── 완료 팝업 ── */}
      {showDone && (
        <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.55)', zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 60 }}>
          <div style={{ background: '#fff', borderRadius: 54, padding: '84px 60px', width: '100%', maxWidth: 1020, textAlign: 'center' }}>
            <div style={{ background: Y, borderRadius: 36, padding: '30px 60px', marginBottom: 48, display: 'inline-block' }}>
              <h2 style={{ fontSize: 60, fontWeight: 900, margin: 0, color: BK }}>{t.payDone}</h2>
            </div>
            <p style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, fontSize: 44, fontWeight: 800, color: BK, margin: '0 0 36px' }}>
              <OrderTypeIcon size={48} strokeWidth={2.5} aria-hidden="true" />
              {t.orderOf(orderTypeLabel)}
            </p>
            <p style={{ fontSize: 42, color: '#666', margin: '0 0 12px' }}>{t.waitNumber}</p>
            <p style={{ fontSize: 192, fontWeight: 700, color: BK, margin: '0 0 42px', lineHeight: 1 }}>{orderNumber}</p>
            <p style={{ fontSize: 39, color: '#666', margin: '0 0 18px' }}>{t.waitReceipt}</p>
            <p style={{ fontSize: 36, color: '#999', lineHeight: 1.5, margin: '0 0 72px' }}>
              {t.pickupHelp}
            </p>
            <button onClick={startNewOrder} style={{ width: '100%', padding: '48px 0', borderRadius: 30, border: 'none', background: Y, color: BK, fontSize: 54, fontWeight: 700, cursor: 'pointer' }}>
              {t.newOrder}
            </button>
          </div>
        </div>
      )}
    </div>
    </LangProvider>
  );
}

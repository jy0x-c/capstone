// 결제 취소·지연 완료·중복 확정 회귀 검증 (카페 QR/카드 결제창, 식당 QR 간편결제)
//
// 확인하는 것
//   - 결제창을 확인 없이 닫으면(X · 취소 · Esc) 결제 성공 안내·완료 화면으로 가지 않는다
//   - 닫은 뒤 오래 기다려도 뒤늦게 완료되지 않는다 · 주문 내용과 금액이 그대로다
//   - 다시 열어 확인하면 정상 완료된다 · 확인을 연달아 눌러도 한 번만 확정된다
//
// 실행 (Node 22 이상, 별도 패키지 없음)
//   1) npm run build && npx vite preview --port 5199 --strictPort
//   2) chrome --headless=new --remote-debugging-port=9333 --window-size=1080,1920 about:blank
//   3) node scripts/check-payment-cancel.mjs [--url http://localhost:5199/] [--cdp http://127.0.0.1:9333] [--all]
//      --all : 카페의 QR 결제수단 전체(기본은 앱카드·카카오페이·네이버페이)
//
// Android 앱(디버그 APK)에서 실행
//   1) 기기·에뮬레이터에 APK를 설치해 실행한 뒤, WebView 디버깅 소켓을 PC 포트로 연결한다
//        adb shell cat /proc/net/unix | grep webview_devtools_remote     (소켓 이름 확인)
//        adb forward tcp:9444 localabstract:webview_devtools_remote_<pid>
//   2) node scripts/check-payment-cancel.mjs --android [--serial emulator-5554] [--all] [--methods id,id|none]
//      누르기는 adb shell input tap(Android 입력 이벤트)으로, Esc는 KEYCODE_ESCAPE로 보낸다.
//      화면 크기·배율은 바꾸지 않는다. 에뮬레이터·adb 입력은 실제 손가락 터치가 아닌 모의 입력이다.
//
// 실제 마우스·키보드 입력 이벤트로 조작한다. 화면 글자가 아니라 data-* 표식으로 찾으므로 언어와 무관하다.
// 실패가 있으면 종료 코드 1.

const arg = (name, def) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : def; };
const ANDROID = process.argv.includes("--android");
const SERIAL = arg("--serial", "");
const URL_BASE = arg("--url", ANDROID ? "https://localhost/" : "http://localhost:5199/");
const CDP = arg("--cdp", ANDROID ? "http://127.0.0.1:9444" : "http://127.0.0.1:9333");
const ADB = process.env.ADB || (process.env.LOCALAPPDATA ? `${process.env.LOCALAPPDATA}/Android/Sdk/platform-tools/adb.exe` : "adb");
const { execFile } = await import("node:child_process");
const adb = (...a) => new Promise((res, rej) => execFile(ADB, [...(SERIAL ? ["-s", SERIAL] : []), ...a], { encoding: "utf8" }, (e, out) => (e ? rej(e) : res(out))));
const ALL = process.argv.includes("--all");
/** 닫은 뒤 '뒤늦은 완료'가 없는지 지켜보는 시간. 앱의 결제 처리 시간(식당 인식 2.0초 + 승인 2.2초 + 완료 3.0초)보다 길게 둔다. */
const LATE_WAIT_MS = 9000;

// ── 작은 CDP 클라이언트 ─────────────────────────────
const targets = await (await fetch(`${CDP}/json`)).json();
const ws = new WebSocket(targets.find((t) => t.type === "page" && (!ANDROID || t.url.startsWith(URL_BASE))).webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let seq = 0; const pending = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); const p = pending.get(d.id); if (!p) return; pending.delete(d.id); d.error ? p.rej(new Error(JSON.stringify(d.error))) : p.res(d.result); };
const send = (method, params = {}) => new Promise((res, rej) => { const id = ++seq; pending.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params })); });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function ev(expr) {
  const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? JSON.stringify(r.exceptionDetails));
  return r.result.value;
}
async function waitFor(expr, ms = 8000) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await ev(expr)) return; await sleep(60); } throw new Error("waitFor timeout: " + expr); }
/** 요소 한가운데 좌표. 다른 것에 가려 있으면 오류 (실제로 누를 수 없는 버튼을 통과시키지 않는다) */
async function point(sel) {
  const p = await ev(`(()=>{const e=${sel.startsWith("(") ? sel : `document.querySelector(${JSON.stringify(sel)})`}; if(!e) return null; e.scrollIntoView({block:'nearest'});
    const r=e.getBoundingClientRect(); const x=r.left+r.width/2, y=r.top+r.height/2; const h=document.elementFromPoint(x,y); return h&&(e===h||e.contains(h)) ? [x,y] : 'covered';})()`);
  if (!p) throw new Error("not found: " + sel);
  if (p === "covered") throw new Error("covered: " + sel);
  return p;
}
// Android: 화면 좌표 = CSS 좌표 × devicePixelRatio + 웹뷰 위치. 웹뷰 위치는 보정용 터치 한 번으로 잰다.
let screenMap = null;
async function toScreen([x, y]) {
  if (!screenMap) {
    const dpr = await ev(`(()=>{window.__cal=null; window.addEventListener('touchstart',e=>{const t=e.touches[0]; window.__cal=[t.clientX,t.clientY]},{capture:true,once:true}); return devicePixelRatio})()`);
    const size = (await adb("shell", "wm", "size")).match(/(\d+)x(\d+)\s*$/m);
    const sx = Math.round(size[1] / 2), sy = 40 + Math.round(size[2] / 2);
    await adb("shell", "input", "tap", String(sx), String(sy));
    await waitFor("!!window.__cal", 4000);
    const cal = await ev("window.__cal");
    screenMap = { dpr, ox: sx - cal[0] * dpr, oy: sy - cal[1] * dpr };
  }
  return [Math.round(x * screenMap.dpr + screenMap.ox), Math.round(y * screenMap.dpr + screenMap.oy)];
}
async function tapAt(p) {
  if (ANDROID) { const [sx, sy] = await toScreen(p); await adb("shell", "input", "tap", String(sx), String(sy)); return; }
  const [x, y] = p;
  await send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", clickCount: 1 });
  await send("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", clickCount: 1 });
}
async function tap(sel, wait = 350) { const p = await point(sel); await tapAt(p); if (wait) await sleep(wait); return p; }
/** 같은 자리를 쉬지 않고 n번 누른다 (연타) */
async function burst(p, n = 5) {
  if (ANDROID) { // 한 셸에서 n개의 터치를 동시에 보낸다 (하나씩 보내면 사이가 벌어져 연타가 되지 않는다)
    const [sx, sy] = await toScreen(p);
    await adb("shell", Array.from({ length: n }, () => `input tap ${sx} ${sy} &`).join(" ") + " wait");
    return;
  }
  for (let i = 0; i < n; i++) await tapAt(p);
}
/** 요소를 누르자마자 같은 자리를 n번 더 누른다. (Android: adb 명령 하나가 0.5초 넘게 걸리므로 n+1번을 한꺼번에 보낸다) */
async function tapBurst(sel, n) {
  const p = await point(sel);
  if (ANDROID) { await burst(p, n + 1); return p; }
  await tapAt(p); await burst(p, n); return p;
}
async function key(k, code, vk) {
  if (ANDROID) { await adb("shell", "input", "keyevent", k === "Escape" ? "111" : String(vk)); await sleep(500); return; }
  await send("Input.dispatchKeyEvent", { type: "keyDown", key: k, code, windowsVirtualKeyCode: vk });
  await send("Input.dispatchKeyEvent", { type: "keyUp", key: k, code, windowsVirtualKeyCode: vk });
  await sleep(350);
}

// ── 결과 기록 ───────────────────────────────────────
let failed = 0, passed = 0;
function check(label, ok, detail = "") {
  if (ok) passed++; else failed++;
  console.log(`${ok ? "  ok  " : "  FAIL"} ${label}${detail ? "  — " + detail : ""}`);
}
const N = `((s)=>(s||'').split(/\\s+/).join(' ').trim())`;

async function enter(hash) {
  if (ANDROID) { screenMap = null; await ev(`location.hash=''`); await send("Page.navigate", { url: URL_BASE }); await sleep(300); await send("Page.reload"); await sleep(500); }
  else { await send("Page.navigate", { url: "about:blank" }); await sleep(150); await send("Page.navigate", { url: URL_BASE }); }
  await waitFor(`!!document.querySelector('.splash-cta-start')`);
  await ev(`document.querySelector('.splash-cta-start').click()`); await sleep(300);
  await ev(`location.hash=${JSON.stringify(hash)}`); await sleep(700);
}

// ════════════════════════════════════════════════════
// 카페
// ════════════════════════════════════════════════════
const cafePopups = () => ev(`[...document.querySelectorAll('[data-cafe-popup]')].map(e=>e.dataset.cafePopup).join('+')||'none'`);
const cafeDue = () => ev(`${N}(document.querySelector('[data-cafe-amount-due]')?.innerText)`);
const cafeSelected = (id) => ev(`!!document.querySelector('[data-cafe-tile="${id}"]') && getComputedStyle(document.querySelector('[data-cafe-tile="${id}"]')).backgroundColor !== 'rgb(255, 255, 255)'`);
async function cafeToPayScreen() {
  await enter("#/cafe");
  await tap(".cafe-start-btn", 600);
  const ids = await ev(`[...document.querySelectorAll('[data-cafe-menu]')].slice(0,2).map(e=>e.dataset.cafeMenu)`);
  for (const id of ids) { await tap(`[data-cafe-menu="${id}"]`, 400); await tap("[data-cafe-add]", 400); }
  await tap("[data-cafe-checkout]", 400); // 주문 확인
  await tap("[data-cafe-next]", 400);     // 결제수단 선택
}
/** 결제수단 선택 화면에서: 수단 고르기 → 다음 → 스탬프 창 건너뛰기 → 결제창 */
async function cafeOpenPay(id, { burstStamp = false } = {}) {
  await tap(`[data-cafe-tile="${id}"]`, 250);
  await tap("[data-cafe-next]", 400);
  const p = await point(`(document.querySelector('[data-cafe-popup="stamp"] button'))`);
  if (burstStamp) { await burst(p, 6); await sleep(400); } else { await tapAt(p); await sleep(400); }
}
/** 취소로 판정되는 상태: 결제창·성공 안내·완료 화면이 없고, 결제수단 선택 화면이 금액 그대로 보인다 */
async function cafeExpectCancelled(label, due, id) {
  const pop = await cafePopups();
  check(`${label}: 성공 안내·완료로 가지 않음`, pop === "none", `popups=${pop}`);
  check(`${label}: 결제수단 선택 화면으로 복귀, 금액 유지`, (await cafeDue()) === due && await cafeSelected(id), `due=${await cafeDue()}`);
}

async function cafeQr(id) {
  console.log(`\n[카페 QR] ${id}`);
  await cafeToPayScreen();
  const due = await cafeDue();
  check("결제할 금액 표시", !!due, due);

  // 스탬프 창 버튼 연타가 QR 확인까지 눌러 버리지 않는다
  await cafeOpenPay(id, { burstStamp: true });
  check("스탬프 창 연타 뒤에도 QR 안내에서 대기 (확인 전 성공 없음)", (await cafePopups()) === "qr", await cafePopups());
  const qrAmount = await ev(`${N}(document.querySelector('[data-cafe-popup="qr"]').innerText)`);
  check("QR 창에 같은 결제 금액 표시", qrAmount.includes(due), "");

  // 1) 열자마자 X
  await tap("[data-cafe-qr-close]");
  await cafeExpectCancelled("열자마자 X", due, id);
  // 2) 잠시 뒤 X
  await cafeOpenPay(id); await sleep(2500);
  await tap("[data-cafe-qr-close]");
  await cafeExpectCancelled("2.5초 뒤 X", due, id);
  // 3) Esc
  await cafeOpenPay(id); await key("Escape", "Escape", 27);
  await cafeExpectCancelled("Esc", due, id);
  // 4) 닫은 뒤 오래 기다리기
  await sleep(LATE_WAIT_MS);
  await cafeExpectCancelled(`닫고 ${LATE_WAIT_MS / 1000}초 뒤(지연 완료 없음)`, due, id);
  // X 직후 같은 자리·확인 자리를 연달아 눌러도 성공이 되지 않는다
  await cafeOpenPay(id); await sleep(700);
  const confirmPt = await point("[data-cafe-qr-confirm]");
  await tap("[data-cafe-qr-close]", 0); await burst(confirmPt, 4); await sleep(500);
  check("X 직후 확인 자리 연타: 성공 없음", !/confirm|done/.test(await cafePopups()), await cafePopups());
  if ((await cafePopups()) !== "none") { console.log("    (화면 정리 실패 — 이 수단의 나머지 검사를 건너뜀)"); return; }

  // 5·6) 다시 열어 확인 연타 → 한 번만 '처리됨' 안내
  await cafeOpenPay(id); await sleep(700);
  await tapBurst("[data-cafe-qr-confirm]", 4); await sleep(500);
  check("확인 뒤에만 결제 처리 안내 (연타해도 한 번)", (await cafePopups()) === "confirm", await cafePopups());
  check("처리 안내의 금액 일치", (await ev(`${N}(document.querySelector('[data-cafe-popup="confirm"]').innerText)`)).includes(due));
  // 승인 뒤 영수증 창: 어느 쪽을 눌러도 이미 승인된 결제는 완료로 이어진다
  await tap(`(document.querySelectorAll('[data-cafe-popup="confirm"] button')[1])`, 500);
  check("승인 뒤 영수증 '아니오' → 완료 화면 (승인 유지)", (await cafePopups()) === "done", await cafePopups());
}

async function cafeCard() {
  console.log(`\n[카페 카드 결제창]`);
  await cafeToPayScreen();
  const due = await cafeDue();
  await cafeOpenPay("card", { burstStamp: true });
  check("스탬프 창 연타 뒤에도 카드 안내에서 대기", (await cafePopups()) === "card", await cafePopups());
  await tap(`(document.querySelector('[data-cafe-popup="card"] button'))`);
  await cafeExpectCancelled("카드창 X", due, "card");
  await cafeOpenPay("card");
  await tap(`(document.querySelectorAll('[data-cafe-popup="card"] button')[1])`);
  await cafeExpectCancelled("카드창 취소", due, "card");
  await sleep(LATE_WAIT_MS);
  await cafeExpectCancelled("닫고 기다린 뒤", due, "card");
  await cafeOpenPay("card"); await sleep(700);
  await tapBurst("[data-cafe-card-approve]", 4); await sleep(500);
  check("승인 요청 뒤에만 결제 처리 안내", (await cafePopups()) === "confirm", await cafePopups());
}

// ════════════════════════════════════════════════════
// 식당 · 테이블 주문
// ════════════════════════════════════════════════════
const D = `document.querySelector('.tbl-co-dialog')`;
const tblPhase = () => ev(`(()=>{const d=${D}; if(!d) return 'none'; return d.dataset.tblPayPhase || (d.querySelector('[data-tbl-pay-start]') ? 'select' : 'ordered')})()`);
const tblBadge = () => ev(`${N}(document.querySelector('[data-tbl-cart-open]').innerText)`);
const tblCartRows = () => ev(`[...document.querySelectorAll('[data-tbl-cart-row]')].map(r=>${N}(r.innerText)).join(' / ')`);
async function tblOrderCount() {
  await tap("[data-tbl-orders-open]", 400);
  const n = await ev(`document.querySelectorAll('[data-tbl-order-row]').length`);
  await tap(`(document.querySelector('[data-tbl-order-row]').parentElement.parentElement.querySelector('button'))`, 350);
  return n;
}
async function tblAdd(i) { await tap(`(document.querySelectorAll('[data-tbl-item]')[${i}])`, 400); await tap("[data-tbl-add]", 400); }
async function tblOpenGuide(method) {
  await tap("[data-tbl-cart-open]", 400);
  const rows = await tblCartRows();
  await tap("[data-tbl-cart-checkout]", 400);
  await tap(`.tbl-co-dialog [data-tbl-method="${method}"]`, 250);
  await tap(".tbl-co-dialog [data-tbl-pay-start]", 800);
  return rows;
}
async function tblExpectCancelled(label, rows, badge, orders) {
  check(`${label}: 결제창 닫힘, 완료로 가지 않음`, (await tblPhase()) === "none", await tblPhase());
  check(`${label}: 장바구니 창으로 복귀, 항목·옵션·수량·금액 동일`, (await tblCartRows()) === rows && rows !== "", "");
  await tap(`(document.querySelector('[data-tbl-cart-row]').parentElement.parentElement.querySelector('button'))`, 350); // 장바구니 창 닫기
  check(`${label}: 장바구니 합계 유지`, (await tblBadge()) === badge, await tblBadge());
  check(`${label}: 주문이 만들어지지 않음`, (await tblOrderCount()) === orders);
}

async function tblQr(method) {
  console.log(`\n[식당 QR] ${method}`);
  await enter("#/table-order");
  await tap(".table-welcome-start", 500);
  await tblAdd(0); await tblAdd(1);
  const badge = await tblBadge();
  const orders = await tblOrderCount();

  // 결제 버튼 연타가 QR 안내의 확인까지 눌러 버리지 않는다
  await tap("[data-tbl-cart-open]", 400);
  const rows = await tblCartRows();
  await tap("[data-tbl-cart-checkout]", 400);
  await tap(`.tbl-co-dialog [data-tbl-method="${method}"]`, 250);
  await tapBurst(".tbl-co-dialog [data-tbl-pay-start]", 5); await sleep(700);
  check("결제 버튼 연타 뒤에도 QR 안내에서 대기", (await tblPhase()) === "guide", await tblPhase());
  check("QR 그림과 결제 금액 표시", await ev(`!!${D}.querySelector('svg[viewBox="0 0 21 21"]') && !!${N}(${D}.querySelector('[data-tbl-pay-amount]').innerText)`));
  await sleep(4000);
  check("확인을 누르지 않으면 넘어가지 않음 (4초 대기)", (await tblPhase()) === "guide", await tblPhase());

  // 1) X
  await tap(".tbl-co-dialog [data-tbl-pay-close]", 400);
  await tblExpectCancelled("X", rows, badge, orders);
  // 2) 잠시 뒤 결제 취소 버튼
  await tblOpenGuide(method); await sleep(2500);
  await tap(".tbl-co-dialog [data-tbl-pay-cancel]", 400);
  await tblExpectCancelled("2.5초 뒤 결제 취소", rows, badge, orders);
  // 3) Esc
  await tblOpenGuide(method); await key("Escape", "Escape", 27);
  await tblExpectCancelled("Esc", rows, badge, orders);
  // 4) 닫은 뒤 오래 기다리기
  await sleep(LATE_WAIT_MS);
  check(`닫고 ${LATE_WAIT_MS / 1000}초 뒤: 지연 완료 없음`, (await tblPhase()) === "none" && (await tblBadge()) === badge && (await tblOrderCount()) === orders);
  // X 직후 확인 자리 연타
  await tblOpenGuide(method);
  const actPt = await point(".tbl-co-dialog [data-tbl-pay-act]");
  await tap(".tbl-co-dialog [data-tbl-pay-close]", 0); await burst(actPt, 4); await sleep(LATE_WAIT_MS);
  check("X 직후 확인 자리 연타: 결제·주문 없음", (await tblPhase()) === "none" && (await tblBadge()) === badge);
  await ev(`document.querySelector('[data-tbl-cart-row]')?.parentElement.parentElement.querySelector('button').click()`); await sleep(300);
  check("  (주문 수 그대로)", (await tblOrderCount()) === orders);

  // 5·6) 다시 열어 확인 연타 → 처리 → 완료, 주문은 한 번만
  await tblOpenGuide(method);
  await tapBurst(".tbl-co-dialog [data-tbl-pay-act]", 5);
  const seen = []; const t0 = Date.now();
  while (Date.now() - t0 < 15000) { const ph = await tblPhase(); if (seen.at(-1) !== ph) seen.push(ph); if (ph === "ordered") break; await sleep(50); }
  check("확인 뒤 순서: 결제 확인 → 처리 → 결제 완료 → 주문 완료", seen.join(">") === "reading>approving>paid>ordered", seen.join(">"));
  await sleep(700);
  await tap(".tbl-co-dialog [data-autofocus]", 500);
  check("결제 후 장바구니 비움", (await tblBadge()) !== badge, await tblBadge());
  check("주문 내역에 한 번만 반영 (2줄 추가)", (await tblOrderCount()) === orders + 2);
  await sleep(LATE_WAIT_MS);
  check("완료 뒤 기다려도 중복 주문 없음", (await tblOrderCount()) === orders + 2);
}

// ── 실행 ────────────────────────────────────────────
await send("Page.enable"); await send("Runtime.enable");
if (!ANDROID) await send("Emulation.setDeviceMetricsOverride", { width: 1080, height: 1920, deviceScaleFactor: 1, mobile: false });
try {
  let cafeIds = ["appCard", "kakaoPay", "naverPay"];
  if (ALL) {
    await cafeToPayScreen();
    cafeIds = await ev(`[...document.querySelectorAll('[data-cafe-tile]')].map(e=>e.dataset.cafeTile).filter(id=>id!=='card')`);
  }
  const only = arg("--methods", "");   // 예: --methods cjGift,foodTicket (카페 QR 결제수단 일부만)
  if (only) cafeIds = only === "none" ? [] : cafeIds.filter((id) => only.split(",").includes(id));
  for (const id of cafeIds) await cafeQr(id);
  await cafeCard();
  for (const m of ["kakao", "naver"]) await tblQr(m);
} catch (e) {
  failed++;
  console.log("  FAIL (중단) " + (e?.message ?? e));
}
console.log(`\n결과: 통과 ${passed} · 실패 ${failed}`);
ws.close();
process.exit(failed ? 1 : 0);

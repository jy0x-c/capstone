import { useNavigate } from "react-router";
import { Globe } from "lucide-react";
import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { useI18n, useLanguageDialog, useRegisterInlineLanguageSelector, type LanguageDialogControl } from "../i18n";
import { useKioskNotice } from "./KioskNotice";
import { fs, fsd, useTextSize } from "../settings";
import "./BankMain.css";

type Service = "withdrawal" | "balance" | "transfer" | "deposit" | "passbook" | "utility" | null;
type Step =
  | "main" | "warning" | "insert" | "pin"
  | "withdrawal-amount" | "transfer-bank" | "transfer-account" | "transfer-amount"
  | "deposit-insert" | "passbook-insert"
  | "confirm" | "complete" | "balance-result";

// 은행은 언어와 무관한 ID로 다루고, 표시 이름은 bank.banks.<id> 번역 키로 그린다.
const BANKS = ["jeonbuk", "kb", "shinhan", "woori", "hana", "nh", "ibk", "kakao", "toss"] as const;
type BankId = (typeof BANKS)[number];
const MY_BANK: BankId = "jeonbuk";
const MY_ACCOUNT_MASKED = "****-**-123456";
const QUICK_AMOUNTS = [50000, 100000, 200000, 300000, 500000, 700000];
const TRANSFER_AMOUNTS = [10000, 30000, 50000, 100000, 200000, 500000];
const MOCK_BALANCE = 1245300;

/**
 * 번역문을 화면 요소로 바꾼다. "\n"은 <br />로, "[[...]]" 구간은 mark()가 돌려주는 요소(강조 글씨 등)로 그린다.
 * 강조·줄바꿈이 들어가는 문장도 조각으로 나누지 않고 한 문장으로 번역하기 위함이다.
 */
function rich(text: string, mark?: (inner: string) => ReactNode): ReactNode {
  return text.split(/(\[\[.*?\]\]|\n)/).map((part, i) => {
    if (part === "\n") return <br key={i} />;
    if (part.startsWith("[[") && part.endsWith("]]")) {
      const inner = part.slice(2, -2);
      return <Fragment key={i}>{mark ? mark(inner) : inner}</Fragment>;
    }
    return <Fragment key={i}>{part}</Fragment>;
  });
}
const accent = (inner: string) => <span className="accent">{inner}</span>;

/*
 * 은행 화면의 글자 크기 (BankMain.css의 --bank-fs-k 와 같은 규칙).
 * 22px보다 큰 글자는 22px를 넘는 부분만 --bank-fs-k(0.72) 비율로 줄인 뒤 사용자 글자 배율을 곱한다.
 * 화면확대(저시력) 모드의 큰 버튼 글자는 일부러 크게 두므로 이 도우미를 쓰지 않는다(fs 그대로).
 */
const bankPx = (px: number) => (px <= 22 ? `${px}px` : `(22px + ${px - 22}px * var(--bank-fs-k, 0.72))`);
const bfs = (px: number) => `calc(${bankPx(px)} * var(--text-scale, 1))`;
const bfsd = (px: number) => `calc(${bankPx(px)} * var(--text-scale-display, 1))`;

// ─── Shared ATM outer wrapper ────────────────────────────────────────────────
// ATM canvas: 1280×800 → scale(1080/1280) → 1080×675 visually, centered in the service area
// screenClassName: 일반 첫 화면만 "atm-screen--home"을 붙여 캔버스 높이를 1164px로 쓴다 (BankMain.css)
// 글자 크기 설정: 글자는 fs()/fsd()로 키우고(축소 배율과 별개), 캔버스 높이는 BankMain.css에서
// 글자 배율만큼 늘려 커진 글자가 들어갈 자리를 만든다 (보통 크기에서는 기존과 같다).
function AtmPage({ children, onHome, screenClassName, overlay }: { children: React.ReactNode; onHome?: () => void; screenClassName?: string; overlay?: ReactNode }) {
  const atmScale = 1080 / 1280;
  const { t, lang } = useI18n();

  return (
    <div style={{
      width: "100%",
      height: "100%",
      background: "linear-gradient(to bottom, #cfe6f5 0%, #e8f3fa 22%, #ffffff 55%, #ffffff 100%)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      position: "relative",
      overflow: "hidden",
    }}>
      {/* lang 속성: BankMain.css의 :lang() 규칙(비한국어 글자 크기 보정)이 현재 표시 언어를 따르게 한다 */}
      <div lang={lang} className={screenClassName ? `atm-screen ${screenClassName}` : "atm-screen"} style={{ transform: `scale(${atmScale})`, transformOrigin: "center center" }}>
        <header className="atm-header">
          <div className="slogan-slot">
            <img src="/jb-logo-kr.jpg" alt={t("bank.logoAlt")} style={{ height: "100%", width: "100%", objectFit: "contain" }} />
          </div>
          <div className="logo-slot">
            <img src="/jb-logo-en.jpg" alt={t("bank.logoAlt")} style={{ height: "100%", width: "100%", objectFit: "contain" }} />
          </div>
        </header>
        {children}
      </div>
      {/* 화면 전체를 덮는 창(언어 선택): 축소된 캔버스 밖에 그려야 프레임 전체를 덮는다 */}
      {overlay}
    </div>
  );
}

// Body area below the 110px header — 1280 × 690px coordinate space
// bottom padding 138px reserves room for the cancel bar (128px)
const body: React.CSSProperties = {
  position: "absolute",
  top: 110, left: 0, right: 0, bottom: 0,
  display: "flex", flexDirection: "column", alignItems: "center",
  padding: "28px 120px 138px",
};
const bodyNoCancelBar: React.CSSProperties = {
  ...body,
  padding: "28px 120px 28px",
};
// PIN screen only: title + hint + 4 dots + 4-row keypad must fit above the 128px cancel bar
// (available 110+14 → 800−128 = 538px; content ≈ 525px, keypad keys stay 72px / 40px text)
const pinBody: React.CSSProperties = {
  ...body,
  padding: "14px 120px 138px",
};
// deposit-insert / passbook-insert have a cancel bar, so keep body's 138px bottom padding
// (bodyNoCancelBar's 28px let the centered content run under the 128px bar)
const insertBody: React.CSSProperties = {
  ...body,
  justifyContent: "center", alignItems: "center", gap: 28,
};

/**
 * 첫 화면 오른쪽 아래의 언어 선택 버튼 (🌐 언어 선택 / Language).
 * - 누르면 공통 언어 선택 창이 열린다. 언어 상태는 전역 하나를 그대로 쓴다.
 * - 이 버튼이 화면에 있는 동안에는 공통 상단 바의 언어 버튼이 숨겨진다(중복 방지).
 *   첫 화면을 벗어나 이 버튼이 사라지면 등록이 풀려 상단 바 버튼이 다시 보인다.
 * - 선택 창 자체는 축소된 ATM 캔버스 밖(AtmPage의 overlay)에 그려 화면 전체를 덮는다.
 */
function BankLanguageButton({ buttonProps }: { buttonProps: LanguageDialogControl["buttonProps"] }) {
  const { t } = useI18n();
  useRegisterInlineLanguageSelector();
  return (
    <button {...buttonProps} type="button" className="btn green two-line bank-lang-btn">
      <Globe size={44} strokeWidth={2.4} aria-hidden="true" />
      <span className="bank-lang-btn-text" aria-hidden="true">{rich(t("bank.home.languages"))}</span>
    </button>
  );
}

function AtmNumpad({ onInput }: { onInput: (d: string) => void }) {
  const { t } = useI18n();
  const keys = ["1","2","3","4","5","6","7","8","9","clear","0","delete"];
  return (
    // 글자 크기를 키우면 키도 같은 비율로 커진다 (보통 180×72px, 매우 크게 234×94px)
    <div style={{ display: "grid", gridTemplateColumns: "repeat(3, calc(180px * var(--text-scale, 1)))", gap: 10 }}>
      {keys.map(key => (
        <button key={key} onClick={() => onInput(key)} aria-label={key === "delete" ? t("bank.keypad.delete") : undefined} style={{
          minHeight: "calc(72px * var(--text-scale, 1))", borderRadius: 12, padding: "0 4px", lineHeight: 1.15,
          border: "2px solid",
          borderColor: key === "clear" ? "#dc2626" : key === "delete" ? "#d97706" : "#c1c8d4",
          background:
            key === "clear" ? "linear-gradient(to bottom, #fca5a5, #ef4444)" :
            key === "delete" ? "linear-gradient(to bottom, #fde68a, #f59e0b)" :
            "linear-gradient(to bottom, #f9fafb, #e2e8f0)",
          color: key === "clear" || key === "delete" ? "#fff" : "#111827",
          fontSize: bfs(40), fontWeight: 700,
          cursor: "pointer", fontFamily: "inherit",
          boxShadow: "0 2px 4px rgba(0,0,0,0.15), 0 1px 0 rgba(255,255,255,0.7) inset",
        }}>
          {key === "clear" ? t("bank.keypad.clear") : key === "delete" ? "←" : key}
        </button>
      ))}
    </div>
  );
}

function AtmCancelBar({
  onCancel, onBack, onConfirm,
}: {
  onCancel: () => void;
  onBack?: () => void;
  onConfirm?: { label: string; onClick: () => void };
}) {
  const { t } = useI18n();
  return (
    <div style={{
      position: "absolute", bottom: 0, left: 0, right: 0, height: 128,
      background: "#374151",
      display: "flex", alignItems: "center", justifyContent: "space-between",
      padding: "0 48px", gap: 16,
    }}>
      <div>
        {onBack && (
          <button onClick={onBack} style={{
            minHeight: 104, paddingInline: 44, borderRadius: 999,
            border: "3px solid #9ca3af",
            background: "linear-gradient(to bottom, #ffffff, #e5e7eb)",
            color: "#111827", fontSize: bfs(36), fontWeight: 800,
            cursor: "pointer", fontFamily: "inherit",
          }}>{t("bank.back")}</button>
        )}
      </div>
      <div style={{ display: "flex", gap: 14 }}>
        {onConfirm && (
          <button onClick={onConfirm.onClick} style={{
            minHeight: 104, paddingInline: 44, borderRadius: 999,
            border: "2px solid rgba(255,255,255,0.35)",
            background: "linear-gradient(to bottom, #4ade80, #16a34a, #166534)",
            color: "#fff", fontSize: bfs(36), fontWeight: 700,
            cursor: "pointer", fontFamily: "inherit",
          }}>{onConfirm.label}</button>
        )}
        <button onClick={onCancel} style={{
          minHeight: 104, paddingInline: 44, borderRadius: 999,
          border: "2px solid rgba(255,255,255,0.35)",
          background: "linear-gradient(to bottom, #fca5a5, #ef4444, #991b1b)",
          color: "#fff", fontSize: bfs(36), fontWeight: 700,
          cursor: "pointer", fontFamily: "inherit",
        }}>{t("bank.cancelReturn")}</button>
      </div>
    </div>
  );
}

// ─── Page component ───────────────────────────────────────────────────────────
export default function BankPage() {
  const navigate = useNavigate();
  const { t, tx, lang, won } = useI18n();
  const { notify, notice } = useKioskNotice();
  const { scale: textScale } = useTextSize();
  const [step, setStep] = useState<Step>("main");
  const [service, setService] = useState<Service>(null);
  const [pin, setPin] = useState("");
  const [withdrawalAmount, setWithdrawalAmount] = useState(0);
  const [transferBank, setTransferBank] = useState<BankId | "">("");
  const [transferAccount, setTransferAccount] = useState("");
  const [transferAmount, setTransferAmount] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  // 첫 화면의 다국어 버튼이 여는 공통 언어 선택 창
  const languageDialog = useLanguageDialog();

  // 비밀번호 4자리를 다 누른 뒤 다음 화면으로 넘어가기 전의 짧은 대기. 화면을 떠나면 정리한다.
  const pinTimerRef = useRef<number | null>(null);
  const stepRef = useRef(step);
  stepRef.current = step;
  useEffect(() => () => { if (pinTimerRef.current !== null) window.clearTimeout(pinTimerRef.current); }, []);

  const reset = () => {
    setStep("main"); setService(null); setPin("");
    setWithdrawalAmount(0); setTransferBank(""); setTransferAccount(""); setTransferAmount(0);
  };

  const selectService = (svc: Service) => { setService(svc); setStep("warning"); };

  // ← 이전 from a later step: clear the old 4-digit PIN so it can be entered again
  const goBackToPin = () => { setPin(""); setStep("pin"); };

  const handlePin = (d: string) => {
    if (d === "clear") { setPin(""); return; }
    if (d === "delete") { setPin(p => p.slice(0, -1)); return; }
    if (pin.length >= 4) return;
    const next = pin + d;
    setPin(next);
    if (next.length === 4) {
      if (pinTimerRef.current !== null) window.clearTimeout(pinTimerRef.current);
      pinTimerRef.current = window.setTimeout(() => {
        pinTimerRef.current = null;
        // 그 사이 취소·이전으로 비밀번호 화면을 떠났으면 넘어가지 않는다
        if (stepRef.current !== "pin") return;
        if (service === "withdrawal") setStep("withdrawal-amount");
        else if (service === "balance") setStep("balance-result");
        else if (service === "transfer") setStep("transfer-bank");
        else if (service === "deposit") setStep("deposit-insert");
        else if (service === "passbook") setStep("passbook-insert");
        else if (service === "utility") setStep("confirm");
      }, 400);
    }
  };

  const handleAccount = (d: string) => {
    if (d === "clear") { setTransferAccount(""); return; }
    if (d === "delete") { setTransferAccount(p => p.slice(0, -1)); return; }
    if (transferAccount.length < 14) setTransferAccount(p => p + d);
  };

  // ── MAIN (화면확대 모드) ──────────────────────────────────────────────────────
  if (step === "main" && zoomed) {
    const notReady = () => notify((i) => i.t("bank.notReady"));
    // 한국어는 글자 사이를 띄운 4글자 표기라 자간이 넓다. 다른 언어는 단어가 길어 자간·크기를 줄인다.
    const zoomText: React.CSSProperties = lang === "ko" ? {} : { fontSize: fs(46), letterSpacing: "0.02em", lineHeight: 1.15 };
    const activeStyle: React.CSSProperties = {
      background: "linear-gradient(to bottom, #5a8fe0, #2856c8, #1a3d9a)",
      border: "3px solid rgba(255,255,255,0.35)",
      color: "#fff",
      borderRadius: 20,
      fontSize: fs(56),
      fontWeight: 800,
      letterSpacing: "0.18em",
      padding: "0 16px",
      cursor: "pointer",
      fontFamily: "inherit",
      boxShadow: "0 6px 18px rgba(30,60,160,0.35), 0 2px 0 rgba(255,255,255,0.25) inset",
    };
    const inactiveStyle: React.CSSProperties = {
      background: "linear-gradient(to bottom, #d0dcf0, #b0c4e0)",
      border: "3px solid rgba(150,175,210,0.5)",
      color: "#fff",
      borderRadius: 20,
      fontSize: fs(56),
      fontWeight: 800,
      letterSpacing: "0.18em",
      padding: "0 16px",
      cursor: "default",
      fontFamily: "inherit",
      boxShadow: "0 4px 12px rgba(100,130,180,0.2)",
    };
    const cancelStyle: React.CSSProperties = {
      background: "linear-gradient(to bottom, #e07040, #c04820, #8c2810)",
      border: "3px solid rgba(255,255,255,0.3)",
      color: "#fff",
      borderRadius: 20,
      fontSize: fs(56),
      fontWeight: 800,
      letterSpacing: "0.25em",
      padding: "0 16px",
      cursor: "pointer",
      fontFamily: "inherit",
      boxShadow: "0 6px 18px rgba(160,60,20,0.35), 0 2px 0 rgba(255,255,255,0.2) inset",
    };
    return (
      <AtmPage>
        {notice}
        <div style={{
          position: "absolute",
          top: 110, left: 0, right: 0, bottom: 0,
          padding: "24px 32px",
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gridTemplateRows: "repeat(4, 1fr)",
          gap: "20px",
        }}>
          <button style={{ ...activeStyle, ...zoomText }} onClick={() => selectService("withdrawal")}>{t("bank.zoom.withdrawal")}</button>
          <button style={{ ...inactiveStyle, ...zoomText }} onClick={notReady}>{t("bank.zoom.creditCard")}</button>
          <button style={{ ...activeStyle, ...zoomText }} onClick={() => selectService("balance")}>{t("bank.zoom.balance")}</button>
          <button style={{ ...activeStyle, ...zoomText }} onClick={() => selectService("passbook")}>{t("bank.zoom.passbook")}</button>
          <button style={{ ...activeStyle, ...zoomText }} onClick={() => selectService("transfer")}>{t("bank.zoom.transfer")}</button>
          <button style={{ ...inactiveStyle, ...zoomText }} onClick={notReady}>{t("bank.zoom.cardlessDeposit")}</button>
          <button style={{ ...activeStyle, ...zoomText }} onClick={() => selectService("deposit")}>{t("bank.zoom.deposit")}</button>
          <button style={{ ...cancelStyle, ...zoomText }} onClick={() => setZoomed(false)}>{t("bank.zoom.cancel")}</button>
        </div>
      </AtmPage>
    );
  }

  // ── MAIN ─────────────────────────────────────────────────────────────────────
  if (step === "main") {
    // (준비 중 안내는 화면확대 모드의 비활성 버튼에서만 쓴다. 일반 첫 화면의 비활성 메뉴는 눌리지 않는다.)
    return (
      <AtmPage onHome={() => navigate("/")} screenClassName="atm-screen--home" overlay={languageDialog.dialog}>
        <div className="atm-body">
          <div className="side-col left-col">
            {/* 활성 메뉴는 Tab·Enter로도 고를 수 있도록 button (모양은 .btn 그대로) */}
            <button type="button" className="btn" onClick={() => selectService("withdrawal")}>{rich(t("bank.home.withdrawal"))}</button>
            <button type="button" className="btn" onClick={() => selectService("balance")}>{rich(t("bank.home.balance"))}</button>
            <button type="button" className="btn small-text two-line" onClick={() => selectService("transfer")}>{rich(t("bank.home.transfer"))}</button>
            <div className="btn disabled">{rich(t("bank.home.creditCard"))}</div>
            <div className="btn small-text two-line disabled">{rich(t("bank.home.history"))}</div>
          </div>
          <div className="center-col">
            <div className="poster-frame" aria-label={t("bank.aria.poster")} style={{ overflow: "hidden", padding: 0 }}>
              <img src="/voice-phishing.jpeg" alt={t("bank.home.posterAlt")} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            </div>
            {/* 포스터 이미지의 안내문은 한국어(+작은 중국어)뿐이라, 다른 언어에서는 같은 내용을 글로 덧붙인다 */}
            {lang !== "ko" && <p className="poster-caption">{t("bank.home.posterCaption")}</p>}
            <div className="info-block">
              <div className="info-row"><span className="k">{t("bank.home.atmNo")}</span><span className="s">:</span><span className="v">052917</span></div>
              <div className="info-row"><span className="k">{t("bank.home.hours")}</span><span className="s">:</span><span className="v" /></div>
              <div className="info-notes">
                <div>{t("bank.home.dispenseNote")}</div>
                <div>{t("bank.home.depositNote")}</div>
              </div>
            </div>
            <button className="btn-zoom" type="button" onClick={() => setZoomed(true)}>
              <span className="zoom-icon">+</span>
              <span className="label-stack">
                <span>{t("bank.home.zoom")}</span>
                <span className="label-sub">{t("bank.home.zoomSub")}</span>
              </span>
            </button>
          </div>
          <div className="side-col right-col">
            <button type="button" className="btn" onClick={() => selectService("deposit")}>{rich(t("bank.home.deposit"))}</button>
            <button type="button" className="btn" onClick={() => selectService("passbook")}>{rich(t("bank.home.passbook"))}</button>
            <div className="btn smaller-text two-line disabled">{rich(t("bank.home.utility"))}</div>
            <div className="btn disabled">{rich(t("bank.home.noCard"))}</div>
            <BankLanguageButton buttonProps={languageDialog.buttonProps} />
          </div>
        </div>
      </AtmPage>
    );
  }

  // ── WARNING ───────────────────────────────────────────────────────────────────
  if (step === "warning") {
    return (
      <AtmPage>
        <div className="atm-body dialog">
          <section className="warning-panel">
            <h1 className="warning-title">{rich(t("bank.warning.title"), accent)}</h1>
            <div className="warning-body">{rich(t("bank.warning.body"), accent)}</div>
            <div className="slot-illus" aria-label={t("bank.aria.slotIllus")}>
              <div className="slot-shape" />
              <div className="slot-label">
                <div className="col"><span className="ko">{t("bank.slot.card")}</span><span className="en">{t("bank.slot.cardSub")}</span></div>
                <div className="col"><span className="ko">{t("bank.slot.receipt")}</span><span className="en">{t("bank.slot.receiptSub")}</span></div>
                <span className="icon" aria-hidden="true"></span>
              </div>
            </div>
          </section>
          <div className="action-row">
            <button type="button" className="action-btn cancel" onClick={() => setStep("main")}>{t("common.cancel")}</button>
            <button type="button" className="action-btn confirm" onClick={() => setStep("insert")}>{t("common.confirm")}</button>
          </div>
        </div>
      </AtmPage>
    );
  }

  // ── INSERT (카드 / 통장 삽입) ─────────────────────────────────────────────────
  if (step === "insert") {
    return (
      <AtmPage>
        <div className="atm-body insert">
          <section className="insert-panel">
            <div className="insert-titlebar">
              <h1>{t("bank.insert.title")}</h1>
            </div>
            <p className="insert-prompt">{rich(t("bank.insert.prompt"), accent)}</p>
            <div className="illus-row">
              {/* 통장 */}
              <div className="illus-side passbook">
                <div className="slot-bar">
                  <span className="label">
                    <span className="ko">{t("bank.slot.passbook")}</span>
                    <span className="en">{t("bank.slot.passbookSub")}</span>
                    <span className="ic" aria-hidden="true"></span>
                  </span>
                </div>
                <div className="book" aria-label={t("bank.aria.passbookIllus")}>
                  <div className="col">
                    <div className="line med"></div>
                    <div className="line short"></div>
                    <div className="line med"></div>
                    <div className="line short"></div>
                    <div className="line med"></div>
                  </div>
                  <div className="col">
                    <div className="line short"></div>
                    <div className="line med"></div>
                    <div className="line short"></div>
                    <div className="line med"></div>
                    <div className="line short"></div>
                  </div>
                </div>
              </div>
              {/* 왼쪽 커넥터 */}
              <div className="connector left">
                <svg viewBox="0 0 110 22" preserveAspectRatio="none">
                  <polyline
                    points="0,11 90,11 90,4 108,11 90,18 90,11"
                    fill="rgba(140,160,185,.45)"
                    stroke="rgba(110,135,165,.6)"
                    strokeWidth="1"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
              {/* ATM 일러스트 */}
              <div className="atm-illus">
                <div className="body">
                  <div className="screen-top">
                    <div className="brand-tag"></div>
                  </div>
                  <div className="screen-bot"></div>
                  <div className="keypad">
                    {Array.from({ length: 9 }).map((_, i) => <span key={i}></span>)}
                  </div>
                  <div className="slot-detail" aria-hidden="true">
                    <svg viewBox="0 0 56 40" preserveAspectRatio="none">
                      <path
                        d="M6 22 L22 22 L30 14 L50 14"
                        fill="none"
                        stroke="#1a1d24"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </div>
                  <div className="ring left" aria-hidden="true"></div>
                  <div className="ring right" aria-hidden="true"></div>
                </div>
              </div>
              {/* 오른쪽 커넥터 */}
              <div className="connector right">
                <svg viewBox="0 0 110 22" preserveAspectRatio="none">
                  <polyline
                    points="0,11 90,11 90,4 108,11 90,18 90,11"
                    fill="rgba(140,160,185,.45)"
                    stroke="rgba(110,135,165,.6)"
                    strokeWidth="1"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
              {/* 카드 슬롯 */}
              <div className="illus-side cardslot">
                <div className="slot-bar" aria-hidden="true"></div>
                <div className="card-back" aria-hidden="true"></div>
                <div className="card-front">
                  <span className="ko">{t("bank.slot.card")}</span>
                  <span className="en">{t("bank.slot.cardSub")}</span>
                  <span className="ko"></span>
                  <span className="en"></span>
                  <span className="ic" aria-hidden="true"></span>
                </div>
              </div>
            </div>
          </section>
          <div className="action-row">
            <button type="button" className="action-btn cancel" onClick={() => setStep("main")}>{t("common.cancel")}</button>
            <button type="button" className="action-btn confirm" onClick={() => setStep("pin")}>{t("bank.insert.done")}</button>
          </div>
        </div>
      </AtmPage>
    );
  }

  // ── PIN ───────────────────────────────────────────────────────────────────────
  if (step === "pin") {
    return (
      <AtmPage>
        <div style={pinBody}>
          <p style={{ margin: 0, marginBottom: 8, lineHeight: 1.2, fontSize: bfsd(52), fontWeight: 800, color: "#1a2a4a" }}>{t("bank.pin.title")}</p>
          <p style={{ margin: 0, marginBottom: 14, lineHeight: 1.2, fontSize: bfs(34), color: "#6b7280" }}>{t("bank.pin.hint")}</p>
          <div style={{ display: "flex", gap: 24, marginBottom: 18 }}>
            {[0,1,2,3].map(i => (
              <div key={i} style={{
                width: 64, height: 64, borderRadius: "50%",
                border: `5px solid ${pin.length > i ? "#166534" : "#9ca3af"}`,
                background: pin.length > i ? "#166534" : "#fff",
                transition: "all 0.15s",
              }} />
            ))}
          </div>
          <AtmNumpad onInput={handlePin} />
        </div>
        <AtmCancelBar onCancel={reset} />
      </AtmPage>
    );
  }

  // ── WITHDRAWAL AMOUNT ─────────────────────────────────────────────────────────
  if (step === "withdrawal-amount") {
    return (
      <AtmPage>
        <div style={body}>
          <p style={{ fontSize: bfsd(52), fontWeight: 800, color: "#1a2a4a", marginBottom: 10, alignSelf: "flex-start" }}>{t("bank.withdrawal.title")}</p>
          <p style={{ fontSize: bfs(34), color: "#374151", marginBottom: 18, alignSelf: "flex-start" }}>
            {rich(t("bank.withdrawal.balance", { amount: won(MOCK_BALANCE) }), inner => <strong style={{ color: "#166534" }}>{inner}</strong>)}
          </p>
          {/* 일본어·중국어 금액("200,000韓元")은 글자를 키우면 3열 버튼에 들어가지 않아 2열로 놓는다 */}
          <div style={{ display: "grid", gridTemplateColumns: textScale > 1 && (lang === "ja" || lang === "zh-CN") ? "repeat(2, 1fr)" : "repeat(3, 1fr)", gap: 12, width: "100%", marginBottom: 16 }}>
            {QUICK_AMOUNTS.map(amount => (
              <button key={amount} onClick={() => { setWithdrawalAmount(amount); setStep("confirm"); }}
                style={{
                  minHeight: 88, borderRadius: 14, cursor: "pointer",
                  border: "3px solid #d1d5db",
                  background: "linear-gradient(to bottom, #f9fafb, #e5e7eb)",
                  // 일본어 표기("700,000ウォン")는 폭이 넓어 버튼(약 338px)에 맞게 조금 줄인다
                  fontSize: bfs(lang === "ja" ? 34 : 40), lineHeight: 1.15, padding: "4px 10px", fontWeight: 700, color: "#111827",
                  boxShadow: "0 2px 6px rgba(0,0,0,0.12), 0 1px 0 rgba(255,255,255,0.8) inset",
                  fontFamily: "inherit",
                }}>
                {won(amount)}
              </button>
            ))}
          </div>
          <div style={{
            width: "100%", padding: "14px 24px",
            background: "#eff6ff", border: "2px solid #bfdbfe",
            borderRadius: 12, fontSize: bfs(28), color: "#1d4ed8", fontWeight: 600,
          }}>
            💡 {t("bank.withdrawal.otherAmount")}
          </div>
        </div>
        <AtmCancelBar onCancel={reset} onBack={goBackToPin} />
      </AtmPage>
    );
  }

  // ── BALANCE RESULT ────────────────────────────────────────────────────────────
  if (step === "balance-result") {
    return (
      <AtmPage onHome={() => navigate("/")}>
        <div style={{ ...bodyNoCancelBar, justifyContent: "center", alignItems: "center", gap: 28 }}>
          <p style={{ fontSize: bfsd(52), fontWeight: 800, color: "#1a2a4a" }}>{t("bank.balance.title")}</p>
          <div style={{
            minWidth: 700, maxWidth: "100%", padding: "36px 60px",
            background: "linear-gradient(to bottom, #f0fdf4, #dcfce7)",
            border: "3px solid #86efac", borderRadius: 20, textAlign: "center",
          }}>
            <p style={{ fontSize: bfs(30), color: "#6b7280", marginBottom: 8 }}>{t("bank.balance.account", { bank: tx(`bank.banks.${MY_BANK}`), account: MY_ACCOUNT_MASKED })}</p>
            <p style={{ fontSize: bfs(30), color: "#6b7280", marginBottom: 12 }}>{t("bank.balance.label")}</p>
            {/* 일본어 표기("1,245,300ウォン")는 폭이 넓어 상자(안쪽 580px)에 맞게 줄인다 */}
            <p style={{ fontSize: bfsd(lang === "ja" ? 58 : 72), fontWeight: 800, color: "#166534" }}>{won(MOCK_BALANCE)}</p>
          </div>
          <button onClick={reset} style={{
            minWidth: 500, minHeight: 88, padding: "0 40px", borderRadius: 999,
            background: "linear-gradient(to bottom, #4ade80, #16a34a, #166534)",
            border: "2px solid rgba(255,255,255,0.4)",
            color: "#fff", fontSize: bfs(48), fontWeight: 700,
            cursor: "pointer", fontFamily: "inherit",
            display: "flex", alignItems: "center", justifyContent: "center", gap: 12,
          }}>{t("bank.startOver")}</button>
        </div>
      </AtmPage>
    );
  }

  // ── TRANSFER: BANK ────────────────────────────────────────────────────────────
  if (step === "transfer-bank") {
    return (
      <AtmPage>
        <div style={body}>
          <p style={{ fontSize: bfsd(52), fontWeight: 800, color: "#1a2a4a", marginBottom: 20, alignSelf: "flex-start" }}>{t("bank.transfer.bankTitle")}</p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12, width: "100%" }}>
            {BANKS.map(bank => (
              <button key={bank} onClick={() => { setTransferBank(bank); setStep("transfer-account"); }}
                style={{
                  minHeight: 82, borderRadius: 14, cursor: "pointer",
                  border: `3px solid ${transferBank === bank ? "#166534" : "#d1d5db"}`,
                  background: transferBank === bank
                    ? "linear-gradient(to bottom, #bbf7d0, #4ade80)"
                    : "linear-gradient(to bottom, #f9fafb, #e5e7eb)",
                  // 영어 은행명은 길어 버튼(약 338px) 안에 들어가도록 줄이고 두 줄까지 허용한다
                  fontSize: bfs(lang === "en" ? 28 : 34), fontWeight: 700,
                  ...(lang === "ko" ? {} : { lineHeight: 1.15, padding: "0 10px", overflowWrap: "anywhere" as const }),
                  color: transferBank === bank ? "#166534" : "#111827",
                  boxShadow: "0 2px 6px rgba(0,0,0,0.12), 0 1px 0 rgba(255,255,255,0.8) inset",
                  fontFamily: "inherit",
                }}>
                {tx(`bank.banks.${bank}`)}
              </button>
            ))}
          </div>
        </div>
        <AtmCancelBar onCancel={reset} onBack={goBackToPin} />
      </AtmPage>
    );
  }

  // ── TRANSFER: ACCOUNT NUMBER ──────────────────────────────────────────────────
  if (step === "transfer-account") {
    return (
      <AtmPage>
        <div style={body}>
          <p style={{ margin: 0, lineHeight: 1.2, fontSize: bfsd(48), fontWeight: 800, color: "#1a2a4a", marginBottom: 8, alignSelf: "flex-start" }}>{t("bank.transfer.accountTitle")}</p>
          <p style={{ margin: 0, lineHeight: 1.2, fontSize: bfs(30), color: "#166534", fontWeight: 700, marginBottom: 12, alignSelf: "flex-start" }}>{t("bank.transfer.selectedBank", { bank: transferBank ? tx(`bank.banks.${transferBank}`) : "" })}</p>
          <div style={{
            // 보통 크기에서는 기존처럼 84px(세로 공간이 모자라 조금 줄어든다), 글자를 키우면 상자도 함께 높아진다
            width: "100%", height: `calc(84px * var(--text-scale, 1))`, marginBottom: 14,
            background: "#f1f5f9", border: "3px solid #cbd5e1", borderRadius: 12,
            display: "flex", alignItems: "center", justifyContent: "center", overflowWrap: "anywhere",
            fontSize: bfs(46), fontWeight: 700, color: "#111827", letterSpacing: "0.08em",
          }}>
            {transferAccount || "─ ─ ─ ─ ─ ─ ─ ─"}
          </div>
          <AtmNumpad onInput={handleAccount} />
        </div>
        <AtmCancelBar
          onCancel={reset}
          onBack={() => setStep("transfer-bank")}
          onConfirm={transferAccount.length >= 10
            ? { label: t("bank.next"), onClick: () => setStep("transfer-amount") }
            : undefined}
        />
      </AtmPage>
    );
  }

  // ── TRANSFER: AMOUNT ──────────────────────────────────────────────────────────
  if (step === "transfer-amount") {
    return (
      <AtmPage>
        <div style={body}>
          <p style={{ fontSize: bfsd(48), fontWeight: 800, color: "#1a2a4a", marginBottom: 14, alignSelf: "flex-start" }}>{t("bank.transfer.amountTitle")}</p>
          <div style={{
            width: "100%", minHeight: 84, marginBottom: 14,
            background: "#f1f5f9", border: "3px solid #cbd5e1", borderRadius: 12,
            display: "flex", alignItems: "center", justifyContent: "flex-end",
            padding: "0 32px",
            fontSize: bfs(50), fontWeight: 700, color: "#111827",
          }}>
            {won(transferAmount)}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12, width: "100%", marginBottom: 14 }}>
            {TRANSFER_AMOUNTS.map(amt => (
              <button key={amt} onClick={() => setTransferAmount(amt)}
                style={{
                  minHeight: 76, borderRadius: 14, cursor: "pointer",
                  border: `3px solid ${transferAmount === amt ? "#166534" : "#d1d5db"}`,
                  background: transferAmount === amt
                    ? "linear-gradient(to bottom, #bbf7d0, #4ade80)"
                    : "linear-gradient(to bottom, #f9fafb, #e5e7eb)",
                  fontSize: bfs(36), fontWeight: 700,
                  color: transferAmount === amt ? "#166534" : "#111827",
                  fontFamily: "inherit",
                }}>
                {/* 만원 단위 단축 표기: ko "1만원" · en "₩10,000" · ja "1万ウォン" · zh-CN "1万韩元" */}
                {amt >= 10000 ? t("bank.transfer.quickAmount", { man: amt / 10000, amount: won(amt) }) : won(amt)}
              </button>
            ))}
          </div>
          {transferAmount > 0 && (
            <button onClick={() => setStep("confirm")} style={{
              width: "100%", minHeight: 76, borderRadius: 999,
              background: "linear-gradient(to bottom, #4ade80, #16a34a, #166534)",
              border: "2px solid rgba(255,255,255,0.4)",
              color: "#fff", fontSize: bfs(38), fontWeight: 700,
              cursor: "pointer", fontFamily: "inherit",
            }}>{t("bank.next")}</button>
          )}
        </div>
        <AtmCancelBar onCancel={reset} onBack={() => setStep("transfer-account")} />
      </AtmPage>
    );
  }

  // ── DEPOSIT INSERT ────────────────────────────────────────────────────────────
  if (step === "deposit-insert") {
    return (
      <AtmPage>
        <div style={insertBody}>
          <div style={{
            width: 180, height: 180, borderRadius: "50%",
            background: "linear-gradient(to bottom, #fed7aa, #f97316)",
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 90, boxShadow: "0 8px 24px rgba(0,0,0,0.2)",
          }}>💵</div>
          <p style={{ fontSize: bfs(52), fontWeight: 700, color: "#1a2a4a", textAlign: "center", lineHeight: 1.6 }}>
            {rich(t("bank.depositInsert.prompt"))}
          </p>
          <button onClick={() => setStep("complete")} style={{
            minHeight: 90, paddingInline: 80, borderRadius: 999,
            background: "linear-gradient(to bottom, #fdba74, #f97316, #c2410c)",
            border: "2px solid rgba(255,255,255,0.4)",
            color: "#fff", fontSize: bfs(42), fontWeight: 700,
            cursor: "pointer", fontFamily: "inherit",
          }}>{t("bank.depositInsert.done")}</button>
        </div>
        <AtmCancelBar onCancel={reset} onBack={goBackToPin} />
      </AtmPage>
    );
  }

  // ── PASSBOOK INSERT ───────────────────────────────────────────────────────────
  if (step === "passbook-insert") {
    return (
      <AtmPage>
        <div style={insertBody}>
          <div style={{
            width: 180, height: 180, borderRadius: "50%",
            background: "linear-gradient(to bottom, #99f6e4, #0d9488)",
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 90, boxShadow: "0 8px 24px rgba(0,0,0,0.2)",
          }}>📔</div>
          <p style={{ fontSize: bfs(52), fontWeight: 700, color: "#1a2a4a", textAlign: "center", lineHeight: 1.6 }}>
            {rich(t("bank.passbookInsert.prompt"))}
          </p>
          <button onClick={() => setStep("complete")} style={{
            minHeight: 90, paddingInline: 80, borderRadius: 999,
            background: "linear-gradient(to bottom, #5eead4, #0d9488, #115e59)",
            border: "2px solid rgba(255,255,255,0.4)",
            color: "#fff", fontSize: bfs(42), fontWeight: 700,
            cursor: "pointer", fontFamily: "inherit",
          }}>{t("bank.passbookInsert.done")}</button>
        </div>
        <AtmCancelBar onCancel={reset} onBack={goBackToPin} />
      </AtmPage>
    );
  }

  // ── CONFIRM ───────────────────────────────────────────────────────────────────
  if (step === "confirm") {
    return (
      <AtmPage>
        <div style={body}>
          <p style={{ fontSize: bfsd(52), fontWeight: 800, color: "#1a2a4a", marginBottom: 18, alignSelf: "flex-start" }}>{t("bank.confirm.title")}</p>
          <div style={{
            width: "100%", padding: "22px 40px", marginBottom: 18,
            background: "#f8fafc", border: "3px solid #e2e8f0", borderRadius: 16,
          }}>
            <div style={{
              display: "flex", justifyContent: "space-between", gap: 24,
              paddingBottom: 14, borderBottom: "2px solid #e2e8f0", marginBottom: 14,
            }}>
              <span style={{ fontSize: bfs(34), color: "#6b7280" }}>{t("bank.confirm.serviceType")}</span>
              <span style={{ fontSize: bfs(34), fontWeight: 700, textAlign: "right", overflowWrap: "anywhere", minWidth: 0, color: "#111827" }}>{service && service !== "balance" ? tx(`bank.service.${service}`) : ""}</span>
            </div>
            {service === "withdrawal" && (
              <div style={{ display: "flex", justifyContent: "space-between", gap: 24 }}>
                <span style={{ fontSize: bfs(34), color: "#6b7280" }}>{t("bank.confirm.withdrawAmount")}</span>
                <span style={{ fontSize: bfs(42), fontWeight: 800, textAlign: "right", overflowWrap: "anywhere", minWidth: 0, color: "#166534" }}>{won(withdrawalAmount)}</span>
              </div>
            )}
            {service === "transfer" && (<>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 24, marginBottom: 10 }}>
                <span style={{ fontSize: bfs(34), color: "#6b7280" }}>{t("bank.confirm.toBank")}</span>
                <span style={{ fontSize: bfs(34), fontWeight: 700, textAlign: "right", overflowWrap: "anywhere", minWidth: 0 }}>{transferBank ? tx(`bank.banks.${transferBank}`) : ""}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 24, marginBottom: 10 }}>
                <span style={{ fontSize: bfs(34), color: "#6b7280" }}>{t("bank.confirm.accountNo")}</span>
                <span style={{ fontSize: bfs(34), fontWeight: 700, textAlign: "right", overflowWrap: "anywhere", minWidth: 0 }}>{transferAccount}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 24 }}>
                <span style={{ fontSize: bfs(34), color: "#6b7280" }}>{t("bank.confirm.transferAmount")}</span>
                <span style={{ fontSize: bfs(42), fontWeight: 800, textAlign: "right", overflowWrap: "anywhere", minWidth: 0, color: "#166534" }}>{won(transferAmount)}</span>
              </div>
            </>)}
            {service === "utility" && (
              <p style={{ fontSize: bfs(34), color: "#6b7280", textAlign: "center" }}>{t("bank.confirm.utilityHint")}</p>
            )}
          </div>
          <div style={{ display: "flex", gap: 14, width: "100%" }}>
            <button onClick={() => {
              if (service === "withdrawal") setStep("withdrawal-amount");
              else if (service === "transfer") setStep("transfer-amount");
              else goBackToPin();
            }} style={{
              flex: 1, minHeight: 104, borderRadius: 999,
              background: "linear-gradient(to bottom, #6b7280, #4b5563)",
              border: "3px solid #374151",
              color: "#fff", fontSize: bfs(36), fontWeight: 800,
              cursor: "pointer", fontFamily: "inherit",
            }}>{t("bank.back")}</button>
            <button onClick={() => setStep("complete")} style={{
              flex: 2, minHeight: 104, borderRadius: 999,
              background: "linear-gradient(to bottom, #4ade80, #16a34a, #166534)",
              border: "2px solid rgba(255,255,255,0.4)",
              color: "#fff", fontSize: bfs(38), fontWeight: 700,
              cursor: "pointer", fontFamily: "inherit",
            }}>{t("bank.confirm.proceed")}</button>
          </div>
        </div>
        <AtmCancelBar onCancel={reset} />
      </AtmPage>
    );
  }

  // ── COMPLETE ──────────────────────────────────────────────────────────────────
  if (step === "complete") {
    return (
      <AtmPage>
        <div style={{ ...bodyNoCancelBar, justifyContent: "center", alignItems: "center", gap: 18 }}>
          <div style={{
            width: 140, height: 140, borderRadius: "50%",
            background: "linear-gradient(to bottom, #bbf7d0, #4ade80)",
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 80, boxShadow: "0 8px 24px rgba(0,0,0,0.15)",
          }}>✓</div>
          <p style={{ fontSize: bfsd(58), fontWeight: 800, color: "#166534", textAlign: "center" }}>{t("bank.complete.title")}</p>
          {service === "withdrawal" && <p style={{ fontSize: bfs(38), color: "#374151" }}>{t("bank.complete.withdrawal", { amount: won(withdrawalAmount) })}</p>}
          {service === "transfer" && <p style={{ fontSize: bfs(38), color: "#374151" }}>{t("bank.complete.transfer", { amount: won(transferAmount) })}</p>}
          {service === "deposit" && <p style={{ fontSize: bfs(38), color: "#374151" }}>{t("bank.complete.deposit")}</p>}
          {service === "passbook" && <p style={{ fontSize: bfs(38), color: "#374151" }}>{t("bank.complete.passbook")}</p>}
          <div style={{
            // 보통 크기에서는 80% 폭 그대로, 글자가 커지면 한 줄에 들어가도록 100%까지 넓어진다
            minWidth: "80%", maxWidth: "100%", padding: "14px 28px",
            background: "#fefce8", border: "3px solid #fde68a",
            borderRadius: 14, fontSize: bfs(34), color: "#854d0e", fontWeight: 600, textAlign: "center",
          }}>
            {service === "withdrawal" ? `💵 ${t("bank.complete.takeCash")}` :
              service === "passbook" ? `📔 ${t("bank.complete.takePassbook")}` :
              `💳 ${t("bank.complete.takeCard")}`}
          </div>
          <button onClick={reset} style={{
            minWidth: 500, minHeight: 86, padding: "0 40px", borderRadius: 999,
            background: "linear-gradient(to bottom, #4ade80, #16a34a, #166534)",
            border: "2px solid rgba(255,255,255,0.4)",
            color: "#fff", fontSize: bfs(46), fontWeight: 700,
            cursor: "pointer", fontFamily: "inherit",
            display: "flex", alignItems: "center", justifyContent: "center", gap: 12,
          }}>{t("bank.startOver")}</button>
        </div>
      </AtmPage>
    );
  }

  return null;
}

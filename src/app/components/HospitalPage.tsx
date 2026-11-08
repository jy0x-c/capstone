import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { MouseEvent, ReactNode } from "react";
import {
  ArrowDown, Check, ClipboardCheck, CreditCard, Delete, Hospital, House, Info, LoaderCircle, Pencil,
} from "lucide-react";
import BackButton from "./BackButton";
import "./BackButton.css";
import "./HospitalPage.css";

// JB병원 접수·수납 연습 (실제 병원·결제와 연결되지 않는 교육용 시뮬레이션)
// 접수: 번호 입력 → 진료실 선택 → 접수 확인 → 접수 완료
// 수납: 번호 입력 → 진료비 확인 → 카드 넣기 → 수납 완료
// 입력한 번호는 이 화면의 상태에만 두고 어디에도 저장하거나 보내지 않는다.

// ═══════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════
type Screen =
  | "main"
  | "input"          // 연습용 휴대전화번호 입력 (접수·수납 공용)
  | "rec_clinic"     // 진료실 선택
  | "rec_confirm"    // 접수 내용 확인
  | "rec_done"       // 접수 완료·대기번호
  | "pay_info"       // 진료비 확인
  | "pay_card"       // 카드 넣기 연습
  | "pay_done";      // 수납 완료

type Flow = "reception" | "payment";

/** 확인 화면의 '수정'으로 들어온 상태. '이전 화면'을 누르면 prev로 되돌리고 확인 화면으로 돌아간다. */
type Edit = { field: "phone" | "clinic"; prev: string } | null;

// ═══════════════════════════════════════════════════
// CONSTANTS
// ═══════════════════════════════════════════════════
const CLINICS = [
  { id: "1", name: "1진료실", doctor: "김나* 원장" },
  { id: "2", name: "2진료실", doctor: "이영* 원장" },
  { id: "3", name: "3진료실", doctor: "박지* 원장" },
];

const PAYMENT_AMOUNT = 7000;
const PHONE_PREFIX = "010";
const PHONE_LEN = 11;
/** '카드 넣기'를 누른 뒤 수납 완료로 넘어가기까지의 '결제 처리 중' 시간 */
const CARD_PROCESS_MS = 2000;
/** 화면이 바뀐 직후 이 시간 안의 누름은 무시한다. 같은 자리의 다음 화면 버튼이 두 번 눌리는 것을 막는다. */
const TAP_GUARD_MS = 400;

const FLOW_NAME: Record<Flow, string> = { reception: "진료 접수", payment: "진료비 수납" };

/** 흐름별 단계 표시 문구 (1·2·3단계 순서). 흐름마다 따로 두어 접수·수납 문구가 섞이지 않는다. */
const FLOW_STEPS: Record<Flow, readonly [string, string, string]> = {
  reception: ["환자 정보 입력", "진료실 선택", "접수 완료"],
  payment: ["환자 정보 입력", "진료비 확인", "결제 완료"],
};

// ═══════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════
function formatPhone(d: string): string {
  if (d.length <= 3) return d;
  if (d.length <= 7) return `${d.slice(0, 3)}-${d.slice(3)}`;
  return `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}`;
}

// ═══════════════════════════════════════════════════
// SMALL PARTS
// ═══════════════════════════════════════════════════
/** 병원 머리글: 왼쪽 '이전 화면', 가운데 병원명, 오른쪽 '병원 처음으로'. 버튼이 없는 칸은 비워 병원명을 가운데에 둔다. */
function HospitalHeader({ onBack, onHome }: { onBack?: () => void; onHome?: () => void }) {
  return (
    <header className="hosp-header">
      <div className="hosp-header-side">
        {onBack && <BackButton onClick={onBack} label="이전" />}
      </div>
      <p className="hosp-header-title">
        <Hospital size={44} strokeWidth={2.5} aria-hidden="true" />
        JB병원
      </p>
      <div className="hosp-header-side hosp-header-side--end">
        {onHome && (
          <button type="button" className="kiosk-back-btn hosp-home-btn" onClick={onHome}>
            <House size={48} strokeWidth={2.5} aria-hidden="true" />
            <span>처음으로</span>
          </button>
        )}
      </div>
    </header>
  );
}

/** 접수·수납 단계 표시: 세 단계를 같은 너비로 나란히 두고 현재 단계만 파란 글자·굵은 선으로 강조한다. */
function FlowSteps({ flow, current }: { flow: Flow; current: 1 | 2 | 3 }) {
  return (
    <ol className="hosp-steps" aria-label={`${FLOW_NAME[flow]} 단계`}>
      {FLOW_STEPS[flow].map((label, i) => {
        const isCurrent = i + 1 === current;
        return (
          <li key={label} className={isCurrent ? "hosp-steps-item is-current" : "hosp-steps-item"}
            aria-current={isCurrent ? "step" : undefined}>
            <span>{i + 1}. {label}</span>
          </li>
        );
      })}
    </ol>
  );
}

function PracticeNote({ children }: { children: ReactNode }) {
  return (
    <p className="hosp-note">
      <Info size={40} strokeWidth={2.5} aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}

function SummaryRow({ label, children, action }: { label: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="hosp-row">
      <div className="hosp-row-text">
        <span className="hosp-row-label">{label}</span>
        <span className="hosp-row-value">{children}</span>
      </div>
      {action}
    </div>
  );
}

function EditButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className="hosp-edit-btn" onClick={onClick}>
      <Pencil size={36} strokeWidth={2.5} aria-hidden="true" />
      {children}
    </button>
  );
}

/** 입력한 숫자와 남은 칸(_)을 함께 보여 준다. 칸 너비가 고정이라 숫자를 눌러도 번호가 움직이지 않는다. */
function PhoneSlots({ digits }: { digits: string }) {
  const parts: ReactNode[] = [];
  for (let i = 0; i < PHONE_LEN; i++) {
    if (i === 3 || i === 7) parts.push(<span key={`dash${i}`} className="hosp-phone-dash">-</span>);
    const d = digits[i];
    parts.push(
      <span key={i} className={d ? "hosp-phone-digit" : "hosp-phone-digit is-empty"}>{d ?? "_"}</span>,
    );
  }
  return <span className="hosp-phone-slots" aria-hidden="true">{parts}</span>;
}

function NumberPad({ onDigit, onDelete, full, canDelete }: {
  onDigit: (d: string) => void; onDelete: () => void; full: boolean; canDelete: boolean;
}) {
  const key = (d: string) => (
    <button key={d} type="button" className="hosp-key" onClick={() => onDigit(d)} disabled={full}>{d}</button>
  );
  return (
    <div className="hosp-keypad">
      {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map(key)}
      <span aria-hidden="true" />
      {key("0")}
      <button type="button" className="hosp-key hosp-key--delete" onClick={onDelete} disabled={!canDelete}
        aria-label="한 글자 지우기">
        <Delete size={48} strokeWidth={2.5} aria-hidden="true" />
        <span>지우기</span>
      </button>
    </div>
  );
}

// ═══════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════
export default function HospitalPage() {
  const [screen, setScreen] = useState<Screen>("main");
  const [flow, setFlow] = useState<Flow>("reception");
  const [digits, setDigits] = useState(PHONE_PREFIX);
  const [clinicId, setClinicId] = useState("");
  const [edit, setEdit] = useState<Edit>(null);
  const [ticketNo, setTicketNo] = useState(0);
  const [cardPhase, setCardPhase] = useState<"ready" | "processing">("ready");

  const phoneDone = digits.length === PHONE_LEN;
  const clinic = CLINICS.find(c => c.id === clinicId);
  const confirmScreen: Screen = flow === "reception" ? "rec_confirm" : "pay_info";

  // ── 빠른 두 번 누름 방지 ─────────────────────────
  const shownAt = useRef(0);
  useLayoutEffect(() => { shownAt.current = performance.now(); }, [screen]);
  function blockEarlyTap(e: MouseEvent) {
    if (performance.now() - shownAt.current < TAP_GUARD_MS) {
      e.stopPropagation();
      e.preventDefault();
    }
  }

  // ── 카드 결제 처리 ───────────────────────────────
  // '카드 넣기'를 누른 뒤에만 타이머가 돈다. 이전 화면·병원 처음으로·다른 메뉴로 나가면 정리되어
  // 다른 화면을 수납 완료로 바꾸지 않는다.
  useEffect(() => {
    if (screen !== "pay_card" || cardPhase !== "processing") return;
    const t = window.setTimeout(() => setScreen("pay_done"), CARD_PROCESS_MS);
    return () => window.clearTimeout(t);
  }, [screen, cardPhase]);

  // ── 이동 ─────────────────────────────────────────
  function resetPractice() {
    setDigits(PHONE_PREFIX); setClinicId(""); setEdit(null); setTicketNo(0); setCardPhase("ready");
  }
  function goHospitalHome() {
    resetPractice(); setScreen("main");
  }
  function startFlow(next: Flow) {
    resetPractice(); setFlow(next); setScreen("input");
  }

  // 번호 입력
  function addDigit(d: string) {
    setDigits(prev => (prev.length < PHONE_LEN ? prev + d : prev));
  }
  function delDigit() {
    setDigits(prev => (prev.length > PHONE_PREFIX.length ? prev.slice(0, -1) : prev)); // 010은 지우지 않음
  }
  function inputNext() {
    if (!phoneDone) return;
    if (edit) { setEdit(null); setScreen(confirmScreen); return; }
    setScreen(flow === "reception" ? "rec_clinic" : "pay_info");
  }
  function inputBack() {
    if (edit?.field === "phone") { setDigits(edit.prev); setEdit(null); setScreen(confirmScreen); return; }
    goHospitalHome();
  }

  // 진료실 선택
  function clinicNext() {
    if (!clinicId) return;
    setEdit(null); setScreen("rec_confirm");
  }
  function clinicBack() {
    if (edit?.field === "clinic") { setClinicId(edit.prev); setEdit(null); setScreen("rec_confirm"); return; }
    setScreen("input");
  }

  // 확인 화면의 수정 버튼
  function editPhone() {
    setEdit({ field: "phone", prev: digits }); setScreen("input");
  }
  function editClinic() {
    setEdit({ field: "clinic", prev: clinicId }); setScreen("rec_clinic");
  }

  function submitReception() {
    if (!phoneDone || !clinic) return;
    setTicketNo(Math.floor(Math.random() * 20) + 1); // 연습용 대기번호
    setScreen("rec_done");
  }

  // 수납
  function openCard() {
    setCardPhase("ready"); setScreen("pay_card");
  }
  function leaveCard() {
    setCardPhase("ready"); setScreen("pay_info");
  }
  function insertCard() {
    if (cardPhase !== "ready") return;
    setCardPhase("processing");
  }

  // ══════════════════════════════════════════════════
  // SCREENS
  // ══════════════════════════════════════════════════

  // ── 병원 첫 화면 ──────────────────────────────────
  if (screen === "main") return (
    <div className="hosp-page" onClickCapture={blockEarlyTap}>
      <header className="hosp-main-hero">
        <p className="hosp-main-welcome">환영합니다</p>
        <h1 className="hosp-main-name">
          <Hospital size={96} strokeWidth={2.25} aria-hidden="true" />
          JB병원
        </h1>
      </header>

      <main className="hosp-main-body">
        <p className="hosp-main-question">원하시는 업무를 선택해 주세요.</p>

        <div className="hosp-main-buttons">
          <button type="button" className="hosp-main-btn hosp-main-btn--reception" onClick={() => startFlow("reception")}>
            <span className="hosp-main-btn-icon" aria-hidden="true">
              <ClipboardCheck size={84} strokeWidth={2.25} />
            </span>
            <span className="hosp-main-btn-text">
              <span className="hosp-main-btn-label">접수하기</span>
              <span className="hosp-main-btn-sub">진료실을 골라 접수합니다</span>
            </span>
          </button>

          <button type="button" className="hosp-main-btn hosp-main-btn--payment" onClick={() => startFlow("payment")}>
            <span className="hosp-main-btn-icon" aria-hidden="true">
              <CreditCard size={84} strokeWidth={2.25} />
            </span>
            <span className="hosp-main-btn-text">
              <span className="hosp-main-btn-label">수납하기</span>
              <span className="hosp-main-btn-sub">진료비를 카드로 냅니다</span>
            </span>
          </button>
        </div>

        <PracticeNote>실제 접수나 결제가 이루어지지 않는 연습 화면입니다.</PracticeNote>
      </main>
    </div>
  );

  // ── 번호 입력 (접수·수납 공용) ─────────────────────
  if (screen === "input") {
    const remaining = PHONE_LEN - digits.length;
    return (
      <div className="hosp-page" onClickCapture={blockEarlyTap}>
        <HospitalHeader onBack={inputBack} onHome={goHospitalHome} />

        <main className="hosp-body">
          <FlowSteps flow={flow} current={1} />
          <h1 className="hosp-title hosp-title--long">연습용 휴대전화번호를<br />입력해 주세요.</h1>

          <p className="hosp-example">
            <span className="hosp-example-num">예시: 010-1234-5678</span>
            <span className="hosp-example-note">실제 개인정보를 입력하지 않아도 됩니다.</span>
          </p>

          <div className="hosp-phone-field">
            <PhoneSlots digits={digits} />
            <span className="hosp-sr-only">입력한 번호 {formatPhone(digits)}</span>
          </div>
          <p className={phoneDone ? "hosp-helper is-done" : "hosp-helper"} aria-live="polite">
            {phoneDone
              ? <><Check size={40} strokeWidth={3.5} aria-hidden="true" />번호를 모두 입력했습니다.</>
              : `남은 숫자 ${remaining}개를 눌러 주세요.`}
          </p>

          <NumberPad onDigit={addDigit} onDelete={delDigit}
            full={phoneDone} canDelete={digits.length > PHONE_PREFIX.length} />
        </main>

        <div className="hosp-actions">
          <button type="button" className="hosp-primary" onClick={inputNext} disabled={!phoneDone}>
            다음
          </button>
        </div>
      </div>
    );
  }

  // ── 진료실 선택 ────────────────────────────────────
  if (screen === "rec_clinic") return (
    <div className="hosp-page" onClickCapture={blockEarlyTap}>
      <HospitalHeader onBack={clinicBack} onHome={goHospitalHome} />

      <main className="hosp-body">
        <FlowSteps flow="reception" current={2} />
        <h1 className="hosp-title">진료실을 선택해 주세요.</h1>
        <p className="hosp-sub">접수할 진료실 하나를 눌러 주세요.</p>

        <div className="hosp-clinic-list" role="group" aria-label="진료실">
          {CLINICS.map(c => {
            const selected = c.id === clinicId;
            return (
              <button key={c.id} type="button" aria-pressed={selected}
                className={selected ? "hosp-clinic is-selected" : "hosp-clinic"}
                onClick={() => setClinicId(c.id)}>
                <span className="hosp-clinic-num" aria-hidden="true">{c.id}</span>
                <span className="hosp-clinic-text">
                  <span className="hosp-clinic-name">{c.name}</span>
                  <span className="hosp-clinic-doctor">{c.doctor}</span>
                </span>
                <span className="hosp-clinic-mark" aria-hidden="true">
                  <span className="hosp-clinic-check">
                    {selected && <Check size={52} strokeWidth={4} />}
                  </span>
                  <span className="hosp-clinic-state">{selected ? "선택됨" : ""}</span>
                </span>
              </button>
            );
          })}
        </div>

        <p className={clinic ? "hosp-helper hosp-helper--list is-done" : "hosp-helper hosp-helper--list"} aria-live="polite">
          {clinic ? `선택한 진료실: ${clinic.name}` : "진료실을 선택하면 ‘다음’을 누를 수 있습니다."}
        </p>
      </main>

      <div className="hosp-actions">
        <button type="button" className="hosp-primary" onClick={clinicNext} disabled={!clinic}>
          다음
        </button>
      </div>
    </div>
  );

  // ── 접수 확인 ──────────────────────────────────────
  if (screen === "rec_confirm") return (
    <div className="hosp-page" onClickCapture={blockEarlyTap}>
      <HospitalHeader onBack={() => setScreen("rec_clinic")} onHome={goHospitalHome} />

      <main className="hosp-body">
        {/* 아직 '접수하기'를 누르기 전이므로 '접수 완료'가 아닌 2단계로 둔다 */}
        <FlowSteps flow="reception" current={2} />
        <h1 className="hosp-title">접수 내용을 확인해 주세요.</h1>

        <div className="hosp-summary">
          <SummaryRow label="병원">JB병원</SummaryRow>
          <SummaryRow label="휴대전화번호 (연습용)" action={<EditButton onClick={editPhone}>번호 수정</EditButton>}>
            {formatPhone(digits)}
          </SummaryRow>
          <SummaryRow label="진료실" action={<EditButton onClick={editClinic}>진료실 수정</EditButton>}>
            {clinic?.name ?? "-"}
            {clinic && <span className="hosp-row-extra">{clinic.doctor}</span>}
          </SummaryRow>
        </div>

        <p className="hosp-guide">내용을 확인한 뒤 접수하기를 눌러 주세요.</p>
      </main>

      <div className="hosp-actions">
        <button type="button" className="hosp-primary" onClick={submitReception} disabled={!phoneDone || !clinic}>
          <ClipboardCheck size={52} strokeWidth={2.5} aria-hidden="true" />
          접수하기
        </button>
      </div>
    </div>
  );

  // ── 접수 완료 ──────────────────────────────────────
  if (screen === "rec_done") return (
    <div className="hosp-page" onClickCapture={blockEarlyTap}>
      <HospitalHeader />

      <main className="hosp-body">
        <FlowSteps flow="reception" current={3} />
        <span className="hosp-done-icon" aria-hidden="true"><Check size={96} strokeWidth={3.5} /></span>
        <h1 className="hosp-title">접수 연습이 완료되었습니다.</h1>

        <section className="hosp-ticket" aria-label="접수증">
          <p className="hosp-ticket-head">JB병원 접수증</p>
          <div className="hosp-ticket-body">
            <p className="hosp-ticket-main">
              <span className="hosp-ticket-label">대기번호 (연습용)</span>
              <span className="hosp-ticket-number">
                {ticketNo}<span className="hosp-ticket-unit">번</span>
              </span>
            </p>
            <div className="hosp-ticket-row">
              <span className="hosp-ticket-row-label">진료실</span>
              <span className="hosp-ticket-row-value">{clinic?.name ?? "-"}</span>
            </div>
            <p className="hosp-ticket-msg">진료 순서가 되면 안내해 드립니다.</p>
          </div>
        </section>

        <PracticeNote>연습용 번호이며 실제 접수는 이루어지지 않았습니다.</PracticeNote>
      </main>

      <div className="hosp-actions">
        <button type="button" className="hosp-primary" onClick={goHospitalHome}>
          <House size={52} strokeWidth={2.5} aria-hidden="true" />
          처음으로
        </button>
      </div>
    </div>
  );

  // ── 진료비 확인 ────────────────────────────────────
  if (screen === "pay_info") return (
    <div className="hosp-page" onClickCapture={blockEarlyTap}>
      <HospitalHeader onBack={() => setScreen("input")} onHome={goHospitalHome} />

      <main className="hosp-body">
        <FlowSteps flow="payment" current={2} />
        <h1 className="hosp-title">진료비를 확인해 주세요.</h1>

        <div className="hosp-summary">
          <SummaryRow label="병원">JB병원</SummaryRow>
          <SummaryRow label="휴대전화번호 (연습용)" action={<EditButton onClick={editPhone}>번호 수정</EditButton>}>
            {formatPhone(digits)}
          </SummaryRow>
          <div className="hosp-row">
            <div className="hosp-row-text">
              <span className="hosp-row-label">진료비</span>
              <span className="hosp-row-value hosp-row-value--amount">{PAYMENT_AMOUNT.toLocaleString()}원</span>
            </div>
          </div>
        </div>

        <PracticeNote>연습용 금액이며 실제 결제되지 않습니다.</PracticeNote>
      </main>

      <div className="hosp-actions">
        <button type="button" className="hosp-primary" onClick={openCard}>
          <CreditCard size={52} strokeWidth={2.5} aria-hidden="true" />
          카드로 결제하기
        </button>
      </div>
    </div>
  );

  // ── 카드 넣기 ──────────────────────────────────────
  if (screen === "pay_card") {
    const processing = cardPhase === "processing";
    return (
      <div className="hosp-page" onClickCapture={blockEarlyTap}>
        <HospitalHeader onBack={leaveCard} onHome={goHospitalHome} />

        <main className="hosp-body">
          {/* 카드 넣기 안내와 결제 처리 중은 아직 결제 전이므로 '결제 완료'가 아닌 2단계로 둔다 */}
          <FlowSteps flow="payment" current={2} />
          <div className="hosp-heading" aria-live="polite">
            <h1 className="hosp-title">{processing ? "결제 처리 중입니다" : "카드를 넣어 주세요."}</h1>
            <p className="hosp-sub">
              {processing ? "잠시만 기다려 주세요." : "아래 ‘카드 넣기’ 버튼을 눌러 주세요."}
            </p>
          </div>

          <div className={processing ? "hosp-card-scene is-processing" : "hosp-card-scene"} aria-hidden="true">
            <div className="hosp-card-visual">
              <span className="hosp-card-chip" />
              <span className="hosp-card-label">연습용 카드</span>
            </div>
            {!processing && <ArrowDown className="hosp-card-arrow" size={80} strokeWidth={3} />}
            <div className="hosp-reader">
              <span className="hosp-reader-slot" />
              <span className="hosp-reader-led" />
              <span className="hosp-reader-text">카드 투입구</span>
            </div>
          </div>

          <div className="hosp-amount">
            <span className="hosp-amount-label">결제금액</span>
            <strong className="hosp-amount-value">{PAYMENT_AMOUNT.toLocaleString()}원</strong>
          </div>

          <PracticeNote>실제 카드나 카드 정보가 필요 없는 연습입니다.</PracticeNote>
        </main>

        <div className="hosp-actions">
          <button type="button" className={processing ? "hosp-primary is-busy" : "hosp-primary"}
            onClick={insertCard} disabled={processing}>
            {processing
              ? <><LoaderCircle className="hosp-spin" size={52} strokeWidth={2.5} aria-hidden="true" />결제 처리 중…</>
              : <><CreditCard size={52} strokeWidth={2.5} aria-hidden="true" />카드 넣기</>}
          </button>
        </div>
      </div>
    );
  }

  // ── 수납 완료 ──────────────────────────────────────
  if (screen === "pay_done") return (
    <div className="hosp-page" onClickCapture={blockEarlyTap}>
      <HospitalHeader />

      <main className="hosp-body">
        <FlowSteps flow="payment" current={3} />
        <span className="hosp-done-icon" aria-hidden="true"><Check size={96} strokeWidth={3.5} /></span>
        <h1 className="hosp-title">수납 연습이 완료되었습니다.</h1>

        <section className="hosp-ticket" aria-label="영수증">
          <p className="hosp-ticket-head">JB병원 영수증 (연습용)</p>
          <div className="hosp-ticket-body">
            <p className="hosp-ticket-main">
              <span className="hosp-ticket-label">결제금액</span>
              <span className="hosp-ticket-number hosp-ticket-number--amount">
                {PAYMENT_AMOUNT.toLocaleString()}<span className="hosp-ticket-unit">원</span>
              </span>
            </p>
            <div className="hosp-ticket-row">
              <span className="hosp-ticket-row-label">결제 방법</span>
              <span className="hosp-ticket-row-value">카드 (연습)</span>
            </div>
          </div>
        </section>

        <PracticeNote>실제 결제는 이루어지지 않았습니다.</PracticeNote>
      </main>

      <div className="hosp-actions">
        <button type="button" className="hosp-primary" onClick={goHospitalHome}>
          <House size={52} strokeWidth={2.5} aria-hidden="true" />
          처음으로
        </button>
      </div>
    </div>
  );

  return null;
}

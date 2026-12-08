import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { MouseEvent, ReactNode } from "react";
import {
  ArrowDown, Check, ClipboardCheck, CreditCard, Delete, Hospital, House, Info, LoaderCircle, Pencil,
} from "lucide-react";
import BackButton from "./BackButton";
import { formatNumber, useI18n } from "../i18n";
import type { MessageKey } from "../i18n";
import { fs } from "../settings";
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
/** 진료실 이름·의사 표기는 번역 리소스(hospital.clinics.<id>)에 있다. no는 카드 왼쪽에 크게 보이는 번호. */
const CLINICS = [
  { id: "room1", no: 1 },
  { id: "room2", no: 2 },
  { id: "room3", no: 3 },
] as const;

const PAYMENT_AMOUNT = 7000;
const PHONE_PREFIX = "010";
const PHONE_LEN = 11;
const PHONE_EXAMPLE = "010-1234-5678";
/** '카드 넣기'를 누른 뒤 수납 완료로 넘어가기까지의 '결제 처리 중' 시간 */
const CARD_PROCESS_MS = 2000;
/** 화면이 바뀐 직후 이 시간 안의 누름은 무시한다. 같은 자리의 다음 화면 버튼이 두 번 눌리는 것을 막는다. */
const TAP_GUARD_MS = 400;

const FLOW_LABEL: Record<Flow, MessageKey> = {
  reception: "hospital.steps.receptionLabel",
  payment: "hospital.steps.paymentLabel",
};

/** 흐름별 단계 표시 문구의 번역 키 (1·2·3단계 순서). 흐름마다 따로 두어 접수·수납 문구가 섞이지 않는다. */
const FLOW_STEPS: Record<Flow, readonly [MessageKey, MessageKey, MessageKey]> = {
  reception: ["hospital.steps.reception.s1", "hospital.steps.reception.s2", "hospital.steps.reception.s3"],
  payment: ["hospital.steps.payment.s1", "hospital.steps.payment.s2", "hospital.steps.payment.s3"],
};

/** 번역문에서 값이 들어갈 자리를 표시해 앞뒤 글자(단위)를 나누는 데 쓰는 표식 */
const SLOT = "\u0001";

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
  const { t } = useI18n();
  return (
    <header className="hosp-header">
      <div className="hosp-header-side">
        {onBack && <BackButton onClick={onBack} label={t("hospital.header.back")} />}
      </div>
      <p className="hosp-header-title">
        <Hospital size={44} strokeWidth={2.5} aria-hidden="true" />
        {t("hospital.name")}
      </p>
      <div className="hosp-header-side hosp-header-side--end">
        {onHome && (
          <button type="button" className="kiosk-back-btn hosp-home-btn" onClick={onHome}>
            <House size={48} strokeWidth={2.5} aria-hidden="true" />
            <span>{t("hospital.header.home")}</span>
          </button>
        )}
      </div>
    </header>
  );
}

/** 접수·수납 단계 표시: 세 단계를 같은 너비로 나란히 두고 현재 단계만 파란 글자·굵은 선으로 강조한다. */
function FlowSteps({ flow, current }: { flow: Flow; current: 1 | 2 | 3 }) {
  const { t } = useI18n();
  return (
    <ol className="hosp-steps" aria-label={t(FLOW_LABEL[flow])}>
      {FLOW_STEPS[flow].map((labelKey, i) => {
        const isCurrent = i + 1 === current;
        return (
          <li key={labelKey} className={isCurrent ? "hosp-steps-item is-current" : "hosp-steps-item"}
            aria-current={isCurrent ? "step" : undefined}>
            <span>{t("hospital.steps.numbered", { n: i + 1, label: t(labelKey) })}</span>
          </li>
        );
      })}
    </ol>
  );
}

/**
 * 큰 숫자와 작은 단위 글자. 단위가 숫자 앞에 오는 언어(₩7,000, No. 7)와 뒤에 오는 언어(7,000원, 7번)를
 * 모두 같은 모양으로 그린다. text는 SLOT 자리에 숫자가 들어가는 번역문이다.
 */
function UnitValue({ text, value }: { text: string; value: string }) {
  const [before = "", after = ""] = text.split(SLOT);
  return (
    <>
      {before.trim() && (
        <span className="hosp-ticket-unit" style={{ marginLeft: 0, marginRight: 8 }}>{before.trim()}</span>
      )}
      {value}
      {after.trim() && <span className="hosp-ticket-unit">{after.trim()}</span>}
    </>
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
  const { t } = useI18n();
  const key = (d: string) => (
    <button key={d} type="button" className="hosp-key" onClick={() => onDigit(d)} disabled={full}>{d}</button>
  );
  return (
    <div className="hosp-keypad">
      {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map(key)}
      <span aria-hidden="true" />
      {key("0")}
      <button type="button" className="hosp-key hosp-key--delete" onClick={onDelete} disabled={!canDelete}
        aria-label={t("hospital.input.deleteLabel")}>
        <Delete size={48} strokeWidth={2.5} aria-hidden="true" />
        <span>{t("hospital.input.delete")}</span>
      </button>
    </div>
  );
}

// ═══════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════
export default function HospitalPage() {
  const { t, tx, tn, lang, won } = useI18n();
  const [screen, setScreen] = useState<Screen>("main");
  const [flow, setFlow] = useState<Flow>("reception");
  const [digits, setDigits] = useState(PHONE_PREFIX);
  const [clinicId, setClinicId] = useState("");
  const [edit, setEdit] = useState<Edit>(null);
  const [ticketNo, setTicketNo] = useState(0);
  const [cardPhase, setCardPhase] = useState<"ready" | "processing">("ready");

  const phoneDone = digits.length === PHONE_LEN;
  const clinic = CLINICS.find(c => c.id === clinicId);
  const clinicName = clinic ? tx(`hospital.clinics.${clinic.id}.name`) : "-";
  const clinicDoctor = clinic ? tx(`hospital.clinics.${clinic.id}.doctor`) : "";
  const confirmScreen: Screen = flow === "reception" ? "rec_confirm" : "pay_info";
  // 금액: 숫자는 크게, 통화 표기(원·₩·ウォン·韩元)는 작게 나눠 그린다.
  const amountNumber = formatNumber(PAYMENT_AMOUNT, lang);
  const amountText = won(PAYMENT_AMOUNT).replace(amountNumber, SLOT);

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
    const timer = window.setTimeout(() => setScreen("pay_done"), CARD_PROCESS_MS);
    return () => window.clearTimeout(timer);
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
        <p className="hosp-main-welcome">{t("hospital.main.welcome")}</p>
        <h1 className="hosp-main-name">
          <Hospital size={96} strokeWidth={2.25} aria-hidden="true" />
          {t("hospital.name")}
        </h1>
      </header>

      <main className="hosp-main-body">
        <p className="hosp-main-question">{t("hospital.main.question")}</p>

        <div className="hosp-main-buttons">
          <button type="button" className="hosp-main-btn hosp-main-btn--reception" onClick={() => startFlow("reception")}>
            <span className="hosp-main-btn-icon" aria-hidden="true">
              <ClipboardCheck size={84} strokeWidth={2.25} />
            </span>
            <span className="hosp-main-btn-text">
              <span className="hosp-main-btn-label">{t("hospital.main.reception")}</span>
              <span className="hosp-main-btn-sub">{t("hospital.main.receptionSub")}</span>
            </span>
          </button>

          <button type="button" className="hosp-main-btn hosp-main-btn--payment" onClick={() => startFlow("payment")}>
            <span className="hosp-main-btn-icon" aria-hidden="true">
              <CreditCard size={84} strokeWidth={2.25} />
            </span>
            <span className="hosp-main-btn-text">
              <span className="hosp-main-btn-label">{t("hospital.main.payment")}</span>
              <span className="hosp-main-btn-sub">{t("hospital.main.paymentSub")}</span>
            </span>
          </button>
        </div>

        <PracticeNote>{t("hospital.main.note")}</PracticeNote>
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
          {/* 번역문의 줄바꿈(\n)을 그대로 줄바꿈으로 보여 준다 */}
          <h1 className="hosp-title hosp-title--long" style={{ whiteSpace: "pre-line" }}>{t("hospital.input.title")}</h1>

          <p className="hosp-example">
            <span className="hosp-example-num">{t("hospital.input.example", { number: PHONE_EXAMPLE })}</span>
            <span className="hosp-example-note">{t("hospital.input.exampleNote")}</span>
          </p>

          <div className="hosp-phone-field">
            <PhoneSlots digits={digits} />
            <span className="hosp-sr-only">{t("hospital.input.entered", { number: formatPhone(digits) })}</span>
          </div>
          <p className={phoneDone ? "hosp-helper is-done" : "hosp-helper"} aria-live="polite">
            {phoneDone
              ? <><Check size={40} strokeWidth={3.5} aria-hidden="true" />{t("hospital.input.done")}</>
              : tn("hospital.input.remaining", remaining)}
          </p>

          <NumberPad onDigit={addDigit} onDelete={delDigit}
            full={phoneDone} canDelete={digits.length > PHONE_PREFIX.length} />
        </main>

        <div className="hosp-actions">
          <button type="button" className="hosp-primary" onClick={inputNext} disabled={!phoneDone}>
            {t("common.next")}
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
        <h1 className="hosp-title">{t("hospital.clinic.title")}</h1>
        <p className="hosp-sub">{t("hospital.clinic.sub")}</p>

        <div className="hosp-clinic-list" role="group" aria-label={t("hospital.clinic.groupLabel")}>
          {CLINICS.map(c => {
            const selected = c.id === clinicId;
            return (
              <button key={c.id} type="button" aria-pressed={selected}
                className={selected ? "hosp-clinic is-selected" : "hosp-clinic"}
                onClick={() => setClinicId(c.id)}>
                <span className="hosp-clinic-num" aria-hidden="true">{c.no}</span>
                <span className="hosp-clinic-text">
                  <span className="hosp-clinic-name">{tx(`hospital.clinics.${c.id}.name`)}</span>
                  <span className="hosp-clinic-doctor">{tx(`hospital.clinics.${c.id}.doctor`)}</span>
                </span>
                <span className="hosp-clinic-mark" aria-hidden="true">
                  <span className="hosp-clinic-check">
                    {selected && <Check size={52} strokeWidth={4} />}
                  </span>
                  {/* 영어 'Selected'는 136px 칸에 꼭 맞아 글자만 조금 줄인다 */}
                  <span className="hosp-clinic-state" style={lang === "en" ? { fontSize: fs(27) } : undefined}>
                    {selected ? t("hospital.clinic.selected") : ""}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        <p className={clinic ? "hosp-helper hosp-helper--list is-done" : "hosp-helper hosp-helper--list"} aria-live="polite">
          {clinic ? t("hospital.clinic.chosen", { name: clinicName }) : t("hospital.clinic.hint")}
        </p>
      </main>

      <div className="hosp-actions">
        <button type="button" className="hosp-primary" onClick={clinicNext} disabled={!clinic}>
          {t("common.next")}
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
        <h1 className="hosp-title">{t("hospital.confirm.title")}</h1>

        <div className="hosp-summary">
          <SummaryRow label={t("hospital.confirm.hospital")}>{t("hospital.name")}</SummaryRow>
          <SummaryRow label={t("hospital.confirm.phone")}
            action={<EditButton onClick={editPhone}>{t("hospital.confirm.editPhone")}</EditButton>}>
            {formatPhone(digits)}
          </SummaryRow>
          <SummaryRow label={t("hospital.confirm.clinic")}
            action={<EditButton onClick={editClinic}>{t("hospital.confirm.editClinic")}</EditButton>}>
            {clinicName}
            {clinic && <span className="hosp-row-extra">{clinicDoctor}</span>}
          </SummaryRow>
        </div>

        <p className="hosp-guide">{t("hospital.confirm.guide")}</p>
      </main>

      <div className="hosp-actions">
        <button type="button" className="hosp-primary" onClick={submitReception} disabled={!phoneDone || !clinic}>
          <ClipboardCheck size={52} strokeWidth={2.5} aria-hidden="true" />
          {t("hospital.confirm.submit")}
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
        <h1 className="hosp-title">{t("hospital.receptionDone.title")}</h1>

        <section className="hosp-ticket" aria-label={t("hospital.receptionDone.ticketLabel")}>
          <p className="hosp-ticket-head">{t("hospital.receptionDone.ticketHead")}</p>
          <div className="hosp-ticket-body">
            <p className="hosp-ticket-main">
              <span className="hosp-ticket-label">{t("hospital.receptionDone.waitingNo")}</span>
              <span className="hosp-ticket-number">
                <UnitValue text={t("hospital.receptionDone.number", { number: SLOT })} value={String(ticketNo)} />
              </span>
            </p>
            <div className="hosp-ticket-row">
              <span className="hosp-ticket-row-label">{t("hospital.receptionDone.clinic")}</span>
              <span className="hosp-ticket-row-value">{clinicName}</span>
            </div>
            <p className="hosp-ticket-msg">{t("hospital.receptionDone.message")}</p>
          </div>
        </section>

        <PracticeNote>{t("hospital.receptionDone.note")}</PracticeNote>
      </main>

      <div className="hosp-actions">
        <button type="button" className="hosp-primary" onClick={goHospitalHome}>
          <House size={52} strokeWidth={2.5} aria-hidden="true" />
          {t("hospital.header.home")}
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
        <h1 className="hosp-title">{t("hospital.payInfo.title")}</h1>

        <div className="hosp-summary">
          <SummaryRow label={t("hospital.confirm.hospital")}>{t("hospital.name")}</SummaryRow>
          <SummaryRow label={t("hospital.confirm.phone")}
            action={<EditButton onClick={editPhone}>{t("hospital.confirm.editPhone")}</EditButton>}>
            {formatPhone(digits)}
          </SummaryRow>
          <div className="hosp-row">
            <div className="hosp-row-text">
              <span className="hosp-row-label">{t("hospital.payInfo.fee")}</span>
              <span className="hosp-row-value hosp-row-value--amount">{won(PAYMENT_AMOUNT)}</span>
            </div>
          </div>
        </div>

        <PracticeNote>{t("hospital.payInfo.note")}</PracticeNote>
      </main>

      <div className="hosp-actions">
        <button type="button" className="hosp-primary" onClick={openCard}>
          <CreditCard size={52} strokeWidth={2.5} aria-hidden="true" />
          {t("hospital.payInfo.payByCard")}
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
            <h1 className="hosp-title">{t(processing ? "hospital.card.processingTitle" : "hospital.card.title")}</h1>
            <p className="hosp-sub">
              {t(processing ? "hospital.card.processingSub" : "hospital.card.sub")}
            </p>
          </div>

          <div className={processing ? "hosp-card-scene is-processing" : "hosp-card-scene"} aria-hidden="true">
            <div className="hosp-card-visual">
              <span className="hosp-card-chip" />
              <span className="hosp-card-label">{t("hospital.card.cardLabel")}</span>
            </div>
            {!processing && <ArrowDown className="hosp-card-arrow" size={80} strokeWidth={3} />}
            <div className="hosp-reader">
              <span className="hosp-reader-slot" />
              <span className="hosp-reader-led" />
              <span className="hosp-reader-text">{t("hospital.card.slot")}</span>
            </div>
          </div>

          <div className="hosp-amount">
            <span className="hosp-amount-label">{t("hospital.card.amount")}</span>
            <strong className="hosp-amount-value">{won(PAYMENT_AMOUNT)}</strong>
          </div>

          <PracticeNote>{t("hospital.card.note")}</PracticeNote>
        </main>

        <div className="hosp-actions">
          <button type="button" className={processing ? "hosp-primary is-busy" : "hosp-primary"}
            onClick={insertCard} disabled={processing}>
            {processing
              ? <><LoaderCircle className="hosp-spin" size={52} strokeWidth={2.5} aria-hidden="true" />{t("hospital.card.processing")}</>
              : <><CreditCard size={52} strokeWidth={2.5} aria-hidden="true" />{t("hospital.card.insert")}</>}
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
        <h1 className="hosp-title">{t("hospital.payDone.title")}</h1>

        <section className="hosp-ticket" aria-label={t("hospital.payDone.receiptLabel")}>
          <p className="hosp-ticket-head">{t("hospital.payDone.receiptHead")}</p>
          <div className="hosp-ticket-body">
            <p className="hosp-ticket-main">
              <span className="hosp-ticket-label">{t("hospital.payDone.amount")}</span>
              <span className="hosp-ticket-number hosp-ticket-number--amount">
                <UnitValue text={amountText} value={amountNumber} />
              </span>
            </p>
            <div className="hosp-ticket-row">
              <span className="hosp-ticket-row-label">{t("hospital.payDone.method")}</span>
              <span className="hosp-ticket-row-value">{t("hospital.payDone.methodCard")}</span>
            </div>
          </div>
        </section>

        <PracticeNote>{t("hospital.payDone.note")}</PracticeNote>
      </main>

      <div className="hosp-actions">
        <button type="button" className="hosp-primary" onClick={goHospitalHome}>
          <House size={52} strokeWidth={2.5} aria-hidden="true" />
          {t("hospital.header.home")}
        </button>
      </div>
    </div>
  );

  return null;
}

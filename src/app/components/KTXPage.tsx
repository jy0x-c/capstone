import { useMemo, useState, useEffect } from "react";
import BackButton from "./BackButton";
import { useNavigate } from "react-router";
import {
  CalendarDays,
  ChevronDown,
  Clock,
  CreditCard,
  MapPinned,
  Menu,
  Smartphone,
  Train,
  Users,
  Check,
} from "lucide-react";
import { useI18n, formatDate, type Lang, type MessageKey } from "../i18n";
import { useKioskNotice } from "./KioskNotice";
import { fs, fsd, useTextSize } from "../settings";

// ═══════════════════════════════════════════════════
// TYPES & CONSTANTS
// ═══════════════════════════════════════════════════
type StationId =
  | "jeonju" | "seoul" | "yongsan" | "gwangmyeong" | "suseo" | "yeongdeungpo" | "suwon"
  | "pyeongtaek" | "cheonanAsan" | "daejeon" | "dongdaegu" | "busan" | "mokpo" | "gangneung";
type TrainType = "ktxSancheon" | "ktx" | "mugunghwa" | "itxSaemaeul" | "itxMaeum";
type TripForm = { departure: StationId; arrival: StationId; travelDate: string; passengers: number };
// 열차 이름은 type(번역 키) + 열차 번호(no)로 표시한다. sep은 이름과 번호 사이 구분자.
type TrainSchedule = { id: string; type: TrainType; no?: string; sep?: string; departureTime: string; arrivalTime: string; durationMin: number; price: number };
type PaymentChannel = "card" | "simple" | null;
type CardPhase = "swipe" | "notice";
type EasyPhase = "select" | "processing";

const PURPLE = "#7C3AED";
const PURPLE_LIGHT = "#F3EEFF";

// 역은 언어와 무관한 id로 식별하고, 표시 이름은 ktx.station.<id> 번역 키를 쓴다.
const stationOptions: StationId[] = ["jeonju", "seoul", "yongsan", "gwangmyeong", "suseo", "yeongdeungpo", "suwon", "pyeongtaek", "cheonanAsan", "daejeon", "dongdaegu", "busan", "mokpo", "gangneung"];

const baseSchedules: TrainSchedule[] = [
  { id: "ktxSancheon-1", type: "ktxSancheon", departureTime: "06:25", arrivalTime: "08:13", durationMin: 108, price: 34400 },
  { id: "ktx-504", type: "ktx", no: "504", sep: " ", departureTime: "07:26", arrivalTime: "09:10", durationMin: 104, price: 34400 },
  { id: "mugunghwa-1572", type: "mugunghwa", no: "1572", sep: "-", departureTime: "08:17", arrivalTime: "11:58", durationMin: 221, price: 17600 },
  { id: "ktxSancheon-2", type: "ktxSancheon", departureTime: "09:11", arrivalTime: "10:59", durationMin: 108, price: 34400 },
  { id: "ktxSancheon-3", type: "ktxSancheon", departureTime: "10:02", arrivalTime: "11:36", durationMin: 94, price: 34400 },
  { id: "itxSaemaeul-1", type: "itxSaemaeul", departureTime: "10:17", arrivalTime: "13:29", durationMin: 192, price: 26200 },
  { id: "ktxSancheon-4", type: "ktxSancheon", departureTime: "11:38", arrivalTime: "13:26", durationMin: 108, price: 34400 },
  { id: "itxMaeum-1", type: "itxMaeum", departureTime: "12:34", arrivalTime: "15:40", durationMin: 186, price: 26200 },
  { id: "ktx-586", type: "ktx", no: "586", sep: " ", departureTime: "12:54", arrivalTime: "15:18", durationMin: 144, price: 32900 },
  { id: "ktx-510", type: "ktx", no: "510", sep: "-", departureTime: "13:18", arrivalTime: "15:03", durationMin: 105, price: 34400 },
  { id: "ktx-582", type: "ktx", no: "582", sep: "-", departureTime: "13:27", arrivalTime: "15:52", durationMin: 145, price: 32900 },
  { id: "ktx-512", type: "ktx", no: "512", sep: "-", departureTime: "14:18", arrivalTime: "16:01", durationMin: 103, price: 34400 },
  { id: "ktxSancheon-5", type: "ktxSancheon", departureTime: "14:57", arrivalTime: "17:22", durationMin: 145, price: 32900 },
  { id: "mugunghwa-1574", type: "mugunghwa", no: "1574", sep: "-", departureTime: "15:03", arrivalTime: "18:52", durationMin: 229, price: 17600 },
  { id: "ktxSancheon-6", type: "ktxSancheon", departureTime: "15:21", arrivalTime: "17:03", durationMin: 102, price: 34400 },
  { id: "itxSaemaeul-2", type: "itxSaemaeul", departureTime: "15:44", arrivalTime: "19:06", durationMin: 202, price: 26200 },
  { id: "ktx-516", type: "ktx", no: "516", sep: "-", departureTime: "16:17", arrivalTime: "18:01", durationMin: 104, price: 34400 },
  { id: "itxMaeum-2", type: "itxMaeum", departureTime: "17:19", arrivalTime: "20:27", durationMin: 188, price: 26200 },
  { id: "ktxSancheon-7", type: "ktxSancheon", departureTime: "17:56", arrivalTime: "19:36", durationMin: 100, price: 34400 },
  { id: "ktx-520", type: "ktx", no: "520", sep: "-", departureTime: "19:28", arrivalTime: "21:13", durationMin: 105, price: 34400 },
  { id: "mugunghwa-1576", type: "mugunghwa", no: "1576", sep: "-", departureTime: "19:57", arrivalTime: "23:37", durationMin: 220, price: 17600 },
  { id: "ktxSancheon-8", type: "ktxSancheon", departureTime: "20:15", arrivalTime: "22:41", durationMin: 146, price: 32900 },
  { id: "ktxSancheon-9", type: "ktxSancheon", departureTime: "20:46", arrivalTime: "22:34", durationMin: 108, price: 34400 },
  { id: "ktxSancheon-10", type: "ktxSancheon", departureTime: "21:43", arrivalTime: "23:26", durationMin: 103, price: 34400 },
  { id: "ktxSancheon-11", type: "ktxSancheon", departureTime: "23:11", arrivalTime: "00:44", durationMin: 93, price: 34400 },
];

const SEAT_COLS_LEFT = ["D", "C"] as const;
const SEAT_COLS_RIGHT = ["B", "A"] as const;
const SEAT_ROW_COUNT = 14;

type CarConfig = { car: number; totalSeats: number; tag: "family" | null };
const CAR_CONFIGS: CarConfig[] = [
  { car: 5, totalSeats: 56, tag: null },
  { car: 6, totalSeats: 56, tag: null },
  { car: 7, totalSeats: 56, tag: null },
  { car: 8, totalSeats: 56, tag: "family" },
  { car: 9, totalSeats: 56, tag: null },
  { car: 10, totalSeats: 56, tag: null },
  { car: 11, totalSeats: 56, tag: null },
  { car: 12, totalSeats: 56, tag: null },
];

const stepMeta: { step: number; labelKey: MessageKey }[] = [
  { step: 1, labelKey: "ktx.steps.journey" },
  { step: 2, labelKey: "ktx.steps.train" },
  { step: 3, labelKey: "ktx.steps.seat" },
  { step: 4, labelKey: "ktx.steps.payment" },
  { step: 5, labelKey: "ktx.steps.ticket" },
];

const EASY_PAY_OPTIONS = [
  { id: "toss", color: "#0064FF", textColor: "#fff" },
  { id: "kakao", color: "#FAE100", textColor: "#1A1A1A" },
  { id: "naver", color: "#03C75A", textColor: "#fff" },
];

/** "YYYY-MM-DD" 값을 언어에 맞게 표기. 한국어는 기존 표기(입력값 그대로)를 유지한다. */
function displayDate(iso: string, lang: Lang): string {
  if (lang === "ko" || !iso) return iso;
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  return formatDate(new Date(y, m - 1, d), lang);
}

function getOccupiedSeatIds(car: number): Set<string> {
  const occupied = new Set<string>();
  for (let row = 1; row <= SEAT_ROW_COUNT; row++) {
    for (const col of [...SEAT_COLS_LEFT, ...SEAT_COLS_RIGHT]) {
      const n = (car * 13 + row * 3 + col.charCodeAt(0)) % 7;
      if (n === 0 || n === 2) occupied.add(`${row}${col}`);
    }
  }
  return occupied;
}

// ═══════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════
export default function KTXPage() {
  const navigate = useNavigate();
  const { t, tx, tn, lang, won } = useI18n();
  // 안내창(좌석 수 초과, 입력 확인). 문구는 번역 함수로 넘겨, 떠 있는 동안 언어를 바꿔도 현재 언어로 보인다.
  const { notify, notice } = useKioskNotice();
  // 글자를 키우면(크게·매우 크게) 좌석 지도가 보일 높이를 확보하도록 고정 영역(헤더·호차 선택·하단 요약)의 여백만 줄인다.
  // 보통 크기에서는 기존 여백 그대로다.
  const { scale: textScale } = useTextSize();
  const roomy = textScale <= 1;
  const today = new Date().toISOString().split("T")[0];

  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [form, setForm] = useState<TripForm>({ departure: "jeonju", arrival: "yongsan", travelDate: today, passengers: 1 });
  const [selectedTrain, setSelectedTrain] = useState<TrainSchedule | null>(null);
  const [selectedSeats, setSelectedSeats] = useState<string[]>([]);
  const [carIndex, setCarIndex] = useState(() => CAR_CONFIGS.findIndex(c => c.car === 8));
  const [paymentChannel, setPaymentChannel] = useState<PaymentChannel>(null);
  const [cardPhase, setCardPhase] = useState<CardPhase>("swipe");
  const [easyPhase, setEasyPhase] = useState<EasyPhase>("select");
  const [easyBrand, setEasyBrand] = useState<typeof EASY_PAY_OPTIONS[number] | null>(null);

  const currentCar = CAR_CONFIGS[carIndex] ?? CAR_CONFIGS[0];
  const occupiedSeatIds = useMemo(() => getOccupiedSeatIds(currentCar.car), [currentCar.car]);
  const seatPrice = selectedTrain ? selectedTrain.price : 0;
  const totalPrice = seatPrice * form.passengers;
  const canProceedToPayment = selectedSeats.length === form.passengers;
  const availableCountInCar = currentCar.totalSeats - occupiedSeatIds.size - selectedSeats.length;

  const filteredSchedules = baseSchedules.map(train => ({
    ...train,
    price: form.departure === "jeonju" && form.arrival === "yongsan" ? train.price : Math.round(train.price * 0.8),
  }));

  useEffect(() => {
    if (step !== 4 || paymentChannel !== "card") return;
    setCardPhase("swipe");
    const t1 = setTimeout(() => setCardPhase("notice"), 1600);
    const t2 = setTimeout(() => completePurchase(), 3400);
    return () => { clearTimeout(t1); clearTimeout(t2); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, paymentChannel]);

  useEffect(() => {
    if (step !== 4 || paymentChannel !== "simple" || easyPhase !== "processing") return;
    const timer = setTimeout(() => completePurchase(), 2600);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, paymentChannel, easyPhase]);

  // ── 언어별 표시 문자열 (state에는 id·숫자만 두고 렌더링 때 번역) ──
  const stationName = (id: StationId) => tx(`ktx.station.${id}`);
  const trainName = (train: TrainSchedule) => {
    const name = tx(`ktx.train.${train.type}`);
    return train.no ? `${name}${train.sep ?? "-"}${train.no}` : name;
  };
  const trainBadge = (train: TrainSchedule) =>
    train.type === "ktx" && train.no ? train.no
      : train.type === "ktxSancheon" ? t("ktx.train.ktxSancheonShort")
        : trainName(train);
  const durationText = (min: number) =>
    t("ktx.duration", { h: Math.floor(min / 60), m: min % 60, mm: String(min % 60).padStart(2, "0") });
  const dateText = displayDate(form.travelDate, lang);
  const seatText = t("ktx.seatInfo", { car: currentCar.car, seats: selectedSeats.join(", ") });
  const routeText = t("ktx.pay.routeValue", { from: stationName(form.departure), to: stationName(form.arrival) });
  const passengersText = tn("ktx.passengers", form.passengers);

  function toggleSeat(seatId: string) {
    if (occupiedSeatIds.has(seatId)) return;
    if (selectedSeats.includes(seatId)) {
      setSelectedSeats(prev => prev.filter(s => s !== seatId));
      return;
    }
    if (selectedSeats.length >= form.passengers) {
      const limit = form.passengers;
      notify((i) => i.tn("ktx.seat.limit", limit));
      return;
    }
    setSelectedSeats(prev => [...prev, seatId]);
  }

  function goToCar(nextIndex: number) {
    const i = Math.max(0, Math.min(CAR_CONFIGS.length - 1, nextIndex));
    setCarIndex(i);
    setSelectedSeats([]);
  }

  function completePurchase() {
    setStep(5);
    setPaymentChannel(null);
    setCardPhase("swipe");
    setEasyPhase("select");
    setEasyBrand(null);
  }

  function handleBackByStep() {
    if (step === 1) { navigate("/"); return; }
    if (step === 2) { setStep(1); return; }
    if (step === 3) { setStep(2); setSelectedSeats([]); setCarIndex(CAR_CONFIGS.findIndex(c => c.car === 8)); return; }
    if (step === 4) {
      if (paymentChannel === "simple" && easyPhase === "processing") { setEasyPhase("select"); return; }
      setPaymentChannel(null); setCardPhase("swipe"); setEasyPhase("select"); setEasyBrand(null);
      if (!paymentChannel) setStep(3);
      return;
    }
    if (step === 5) { navigate("/"); }
  }

  return (
    <div style={{
      height: "100%", display: "flex", flexDirection: "column", overflow: "hidden",
      background: "linear-gradient(180deg,#dff2ff 0%,#f7fbff 100%)"
    }}>

      {/* ── 헤더 ── */}
      <div style={{
        background: "linear-gradient(135deg,#0b5cab 0%,#1784d8 58%,#44b3e8 100%)",
        padding: roomy ? "36px 36px 24px" : "24px 36px 18px", flexShrink: 0, color: "white"
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 24, marginBottom: roomy ? 24 : 16 }}>
          {step > 1 && <BackButton onClick={handleBackByStep} label={t("ktx.header.prev")} />}
          <div style={{ flex: 1, minWidth: 0 }}>
            <p style={{ fontWeight: "700", fontSize: fs(45), margin: 0 }}>{t("ktx.header.title")}</p>
            <p style={{ fontSize: fs(33), opacity: .75, margin: 0 }}>{t("ktx.header.step", { step, label: t(stepMeta[step - 1].labelKey) })}</p>
          </div>
          <Train size={60} style={{ opacity: .7 }} />
        </div>
        <div style={{ display: "flex", gap: 12 }}>
          {stepMeta.map(item => {
            const active = item.step === step;
            const done = item.step < step;
            return (
              <div key={item.step} style={{
                flex: 1, borderRadius: 18, padding: roomy ? "12px 0" : "6px 0", textAlign: "center",
                fontSize: fs(33), fontWeight: "700",
                background: active ? "white" : done ? "rgba(255,255,255,0.3)" : "rgba(255,255,255,0.1)",
                color: active ? "#1565C0" : "white",
              }}>
                {item.step}
              </div>
            );
          })}
        </div>
      </div>

      {/* ════════════════════════════════════════════
          STEP 3: 좌석 선택
          ════════════════════════════════════════════ */}
      {step === 3 && selectedTrain && (
        <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>

          {/* 호차 헤더 */}
          <div style={{
            background: "#123c69", color: "white", padding: roomy ? "36px 48px" : "18px 48px",
            display: "flex", alignItems: "center", justifyContent: "space-between", flexShrink: 0
          }}>
            <p style={{ fontWeight: "700", fontSize: fs(42), margin: 0, flex: 1, textAlign: "center" }}>
              {t("ktx.seat.title", { car: currentCar.car })}
            </p>
            <div style={{ display: "flex", gap: 24, opacity: .8 }}>
              <Clock size={48} /><Menu size={48} />
            </div>
          </div>

          {/* 호차 선택 컨트롤 */}
          <div style={{ background: "white", borderBottom: "1px solid #e8e8e8", padding: roomy ? "30px 36px" : "18px 36px", flexShrink: 0 }}>
            <div style={{ position: "relative", marginBottom: roomy ? 24 : 16 }}>
              <select
                value={currentCar.car}
                onChange={e => { const idx = CAR_CONFIGS.findIndex(c => c.car === Number(e.target.value)); if (idx >= 0) goToCar(idx); }}
                style={{
                  width: "100%", border: "2px solid #e0e0e0", borderRadius: 30, padding: roomy ? "24px 144px 24px 36px" : "14px 144px 14px 36px",
                  fontSize: fs(42), fontWeight: "600", appearance: "none", background: "white", cursor: "pointer"
                }}
              >
                {CAR_CONFIGS.map(c => (
                  <option key={c.car} value={c.car}>{t(c.tag === "family" ? "ktx.seat.carOptionFamily" : "ktx.seat.carOption", { car: c.car, total: c.totalSeats })}</option>
                ))}
              </select>
              <ChevronDown size={48} style={{ position: "absolute", right: 30, top: "50%", transform: "translateY(-50%)", color: "#888", pointerEvents: "none" }} />
            </div>

            <div style={{ display: "flex", gap: 24, alignItems: "stretch" }}>
              <button onClick={() => goToCar(carIndex - 1)} disabled={carIndex <= 0}
                style={{
                  flex: 1, border: "2px solid #e0e0e0", borderRadius: 30, padding: roomy ? "24px 0" : "14px 0",
                  fontSize: fs(39), fontWeight: "700", background: "white", cursor: "pointer", opacity: carIndex <= 0 ? .4 : 1
                }}>
                {carIndex > 0 ? t("ktx.seat.carShort", { car: CAR_CONFIGS[carIndex - 1].car }) : "—"}
              </button>
              <div style={{ flex: 1.5, minWidth: 0, textAlign: "center", display: "flex", flexDirection: "column", justifyContent: "center" }}>
                <p style={{ fontWeight: "700", fontSize: fs(36), color: "#111", margin: 0 }}>{trainName(selectedTrain)}</p>
                <p style={{ fontSize: fs(33), color: "#888", margin: 0 }}>{t("ktx.seat.remaining", { left: Math.max(0, availableCountInCar), total: currentCar.totalSeats })}</p>
              </div>
              <button onClick={() => goToCar(carIndex + 1)} disabled={carIndex >= CAR_CONFIGS.length - 1}
                style={{
                  flex: 1, border: "2px solid #e0e0e0", borderRadius: 30, padding: roomy ? "24px 0" : "14px 0",
                  fontSize: fs(39), fontWeight: "700", background: "white", cursor: "pointer", opacity: carIndex >= CAR_CONFIGS.length - 1 ? .4 : 1
                }}>
                {carIndex < CAR_CONFIGS.length - 1 ? t("ktx.seat.carShort", { car: CAR_CONFIGS[carIndex + 1].car }) : "—"}
              </button>
            </div>
          </div>

          {/* 범례 */}
          <div style={{
            background: "#fafafa", borderBottom: "1px solid #ececec", padding: roomy ? "18px 36px" : "10px 36px",
            display: "flex", gap: roomy ? 36 : "4px 30px", justifyContent: "center", flexShrink: 0, flexWrap: "wrap"
          }}>
            {[
              { color: "#ccc", border: "none", labelKey: "ktx.seat.legend.unavailable" as const },
              { color: "white", border: "3px solid #1565C0", labelKey: "ktx.seat.legend.available" as const },
              { color: "#1565C0", border: "none", labelKey: "ktx.seat.legend.selected" as const },
            ].map(({ color, border, labelKey }) => (
              <span key={labelKey} style={{ display: "inline-flex", alignItems: "center", gap: 12, fontSize: fs(33), color: "#666" }}>
                <span style={{ width: 30, height: 30, borderRadius: "50%", background: color, border: border ?? undefined, display: "inline-block" }} />
                {t(labelKey)}
              </span>
            ))}
          </div>

          {/* 좌석 맵 */}
          <div style={{ flex: 1, overflowY: "auto", padding: roomy ? "30px 36px" : "16px 36px" }}>
            <p style={{ textAlign: "center", fontSize: fs(36), color: "#666", marginBottom: roomy ? 24 : 12 }}>
              {t("ktx.seat.count", { selected: selectedSeats.length, total: form.passengers })}
            </p>

            {/* 열 헤더 */}
            <div style={{
              display: "grid", gridTemplateColumns: "4.5rem 1fr 1fr 4.5rem 1fr 1fr",
              gap: "0 12px", textAlign: "center", marginBottom: 12, fontSize: fs(33), color: "#aaa", fontWeight: "600"
            }}>
              <div /><div>{t("ktx.seat.window")}</div><div>{t("ktx.seat.aisle")}</div><div /><div>{t("ktx.seat.aisle")}</div><div>{t("ktx.seat.window")}</div>
            </div>

            {/* 좌석 행 */}
            {Array.from({ length: SEAT_ROW_COUNT }, (_, i) => i + 1).map(row => (
              <div key={row} style={{
                display: "grid", gridTemplateColumns: "4.5rem 1fr 1fr 4.5rem 1fr 1fr",
                gap: "0 12px", marginBottom: 18, alignItems: "center"
              }}>
                <div style={{ textAlign: "center", fontSize: fs(33), color: "#aaa", fontWeight: "600" }}>{row}</div>

                {SEAT_COLS_LEFT.map(col => {
                  const id = `${row}${col}`;
                  const occupied = occupiedSeatIds.has(id);
                  const selected = selectedSeats.includes(id);
                  return (
                    <button key={id} type="button" disabled={occupied} onClick={() => toggleSeat(id)}
                      style={{
                        borderRadius: 24, padding: "18px 0", minHeight: 108,
                        border: occupied ? "none" : selected ? "3px solid #0d47a1" : "3px solid #1565C0",
                        background: occupied ? "#ddd" : selected ? "#1565C0" : "white",
                        color: occupied ? "#aaa" : selected ? "white" : "#111",
                        fontSize: fs(36), fontWeight: "700", cursor: occupied ? "not-allowed" : "pointer",
                      }}>
                      {id}
                    </button>
                  );
                })}

                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", color: "#1565C0" }}>
                  <span style={{ fontSize: fs(24), lineHeight: 1 }}>▲</span>
                  <span style={{ fontSize: fs(24), lineHeight: 1 }}>▲</span>
                </div>

                {SEAT_COLS_RIGHT.map(col => {
                  const id = `${row}${col}`;
                  const occupied = occupiedSeatIds.has(id);
                  const selected = selectedSeats.includes(id);
                  return (
                    <button key={id} type="button" disabled={occupied} onClick={() => toggleSeat(id)}
                      style={{
                        borderRadius: 24, padding: "18px 0", minHeight: 108,
                        border: occupied ? "none" : selected ? "3px solid #0d47a1" : "3px solid #1565C0",
                        background: occupied ? "#ddd" : selected ? "#1565C0" : "white",
                        color: occupied ? "#aaa" : selected ? "white" : "#111",
                        fontSize: fs(36), fontWeight: "700", cursor: occupied ? "not-allowed" : "pointer",
                      }}>
                      {id}
                    </button>
                  );
                })}
              </div>
            ))}

            {currentCar.tag === "family" && (
              <div style={{
                margin: "24px 0", borderRadius: 30, background: "#f0f0f0", padding: "24px 36px",
                fontSize: fs(36), color: "#666", lineHeight: 1.5
              }}>
                {t("ktx.seat.familyNotice")}
              </div>
            )}
          </div>

          {/* 선택 완료 버튼 */}
          <div style={{ padding: roomy ? "36px 48px 60px" : "22px 48px 30px", background: "white", borderTop: "1px solid #ececec", flexShrink: 0 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 24, marginBottom: roomy ? 30 : 18 }}>
              <span style={{ fontSize: fs(39), color: "#666", minWidth: 0 }}>
                {selectedSeats.length > 0
                  ? t("ktx.seat.pickedWithSeats", { count: form.passengers, seats: selectedSeats.join(", ") })
                  : t("ktx.seat.picked", { count: form.passengers })}
              </span>
              <span style={{ fontWeight: "800", fontSize: fs(51), color: "#123c69", flexShrink: 0, whiteSpace: "nowrap" }}>
                {won(totalPrice)}
              </span>
            </div>
            <button
              onClick={() => setStep(4)}
              disabled={!canProceedToPayment}
              style={{
                width: "100%", borderRadius: 42, padding: roomy ? "42px 0" : "30px 0",
                fontWeight: "700", fontSize: fs(48), border: "none", cursor: "pointer",
                background: canProceedToPayment ? "#123c69" : "#ddd",
                color: canProceedToPayment ? "white" : "#aaa",
              }}>
              {t("ktx.seat.done")}
            </button>
          </div>
        </div>
      )}

      {/* ════════════════════════════════════════════
          STEP 4: 결제
          ════════════════════════════════════════════ */}
      {step === 4 && selectedTrain && (
        <>
          {/* 카드 결제 처리 화면 */}
          {paymentChannel === "card" && (
            <div style={{
              flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
              gap: 96, padding: "0 96px", background: "white"
            }}>
              {cardPhase === "swipe" ? (
                <>
                  <div style={{ fontSize: fsd(192), animation: "cardBounce .8s ease-in-out infinite alternate" }}>💳</div>
                  <p style={{ fontSize: fs(54), fontWeight: "600", color: "#555", textAlign: "center" }}>{t("ktx.pay.cardReading")}</p>
                </>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 72, textAlign: "center" }}>
                  <div style={{
                    width: 264, height: 264, borderRadius: "50%", background: PURPLE_LIGHT,
                    display: "flex", alignItems: "center", justifyContent: "center"
                  }}>
                    <CreditCard size={132} style={{ color: PURPLE }} />
                  </div>
                  <div>
                    <p style={{ fontWeight: "700", fontSize: fsd(60), color: "#111", marginBottom: 24 }}>{t("ktx.pay.practice")}</p>
                    <p style={{ fontSize: fs(45), color: "#888" }}>{t("ktx.pay.noCharge")}</p>
                  </div>
                </div>
              )}
              <style>{`@keyframes cardBounce{from{transform:translateY(0) rotate(-6deg)}to{transform:translateY(-54px) rotate(6deg)}}`}</style>
            </div>
          )}

          {/* 간편결제 — 브랜드 선택 */}
          {paymentChannel === "simple" && easyPhase === "select" && (
            <div style={{ flex: 1, display: "flex", flexDirection: "column", padding: "60px 48px", gap: 48, overflowY: "auto" }}>
              {/* 요약 카드 */}
              <div style={{
                background: "white", borderRadius: 48, padding: 48,
                border: "1px solid #e8e8e8", boxShadow: "0 1px 6px rgba(0,0,0,0.06)"
              }}>
                <p style={{
                  fontWeight: "700", fontSize: fs(48), color: "#111", marginBottom: 36, paddingBottom: 30,
                  borderBottom: "1px solid #f0f0f0"
                }}>{t("ktx.pay.infoTitle")}</p>
                {[
                  { id: "route", label: t("ktx.pay.row.route"), value: routeText },
                  { id: "date", label: t("ktx.pay.row.date"), value: dateText },
                  { id: "train", label: t("ktx.pay.row.train"), value: trainName(selectedTrain) },
                  { id: "seat", label: t("ktx.pay.row.seat"), value: seatText },
                  { id: "passengers", label: t("ktx.pay.row.passengers"), value: passengersText },
                ].map(({ id, label, value }) => (
                  <div key={id} style={{ display: "flex", justifyContent: "space-between", gap: 24, marginBottom: 18 }}>
                    <span style={{ fontSize: fs(39), color: "#aaa", flexShrink: 0 }}>{label}</span>
                    <span style={{ fontSize: fs(39), fontWeight: "600", color: "#333", textAlign: "right", maxWidth: "60%", overflowWrap: "anywhere" }}>{value}</span>
                  </div>
                ))}
                <div style={{
                  display: "flex", justifyContent: "space-between", borderTop: "1px solid #f0f0f0",
                  paddingTop: 30, marginTop: 12
                }}>
                  <span style={{ fontWeight: "700", fontSize: fs(45), color: "#111" }}>{t("ktx.pay.total")}</span>
                  <span style={{ fontWeight: "900", fontSize: fsd(60), color: PURPLE, whiteSpace: "nowrap" }}>{won(totalPrice)}</span>
                </div>
              </div>

              <p style={{ textAlign: "center", fontSize: fs(42), color: "#555", fontWeight: "600" }}>
                {t("ktx.pay.chooseEasy")}
              </p>

              {EASY_PAY_OPTIONS.map(opt => (
                <button key={opt.id}
                  onClick={() => { setEasyBrand(opt); setEasyPhase("processing"); }}
                  style={{
                    width: "100%", borderRadius: 48, padding: "72px 0",
                    display: "flex", alignItems: "center", justifyContent: "center",
                    background: opt.color, border: "none", cursor: "pointer",
                    boxShadow: "0 2px 8px rgba(0,0,0,0.12)",
                  }}>
                  <span style={{ fontWeight: "700", fontSize: fs(66), color: opt.textColor }}>{tx(`ktx.pay.brand.${opt.id}`)}</span>
                </button>
              ))}
            </div>
          )}

          {/* 간편결제 — 처리 중 */}
          {paymentChannel === "simple" && easyPhase === "processing" && easyBrand && (
            <div style={{
              flex: 1, display: "flex", flexDirection: "column", alignItems: "center",
              justifyContent: "center", gap: 96, padding: "0 96px", background: "white"
            }}>
              <div style={{ textAlign: "center" }}>
                <p style={{ fontWeight: "700", fontSize: fsd(66), color: "#111", marginBottom: 24 }}>{tx(`ktx.pay.brand.${easyBrand.id}`)}</p>
                <p style={{ fontWeight: "700", fontSize: fsd(60), color: "#111", marginBottom: 24 }}>{t("ktx.pay.practice")}</p>
                <p style={{ fontSize: fs(45), color: "#888" }}>{t("ktx.pay.noCharge")}</p>
              </div>
              <div style={{ display: "flex", gap: 24 }}>
                {[0, 1, 2].map(i => (
                  <div key={i} style={{
                    width: 30, height: 30, borderRadius: "50%", background: easyBrand.color,
                    animation: `dp 1s ${i * .2}s ease-in-out infinite`,
                  }} />
                ))}
              </div>
              <style>{`@keyframes dp{0%,100%{opacity:.3;transform:scale(.8)}50%{opacity:1;transform:scale(1.2)}}`}</style>
            </div>
          )}

          {/* 결제 수단 선택 */}
          {!paymentChannel && (
            <div style={{ flex: 1, overflowY: "auto", padding: "48px" }}>
              {/* 요약 카드 */}
              <div style={{
                background: "white", borderRadius: 48, padding: 48, marginBottom: 48,
                border: "1px solid #e8e8e8", boxShadow: "0 1px 6px rgba(0,0,0,0.06)"
              }}>
                <p style={{
                  fontWeight: "700", fontSize: fs(48), color: "#111", marginBottom: 36, paddingBottom: 30,
                  borderBottom: "1px solid #f0f0f0"
                }}>{t("ktx.pay.confirmTitle")}</p>
                {[
                  { id: "route", label: t("ktx.pay.row.route"), value: routeText },
                  { id: "date", label: t("ktx.pay.row.date"), value: dateText },
                  { id: "train", label: t("ktx.pay.row.train"), value: trainName(selectedTrain) },
                  { id: "seat", label: t("ktx.pay.row.seat"), value: seatText },
                  { id: "passengers", label: t("ktx.pay.row.passengers"), value: passengersText },
                ].map(({ id, label, value }) => (
                  <div key={id} style={{ display: "flex", justifyContent: "space-between", gap: 24, marginBottom: 18 }}>
                    <span style={{ fontSize: fs(39), color: "#aaa", flexShrink: 0 }}>{label}</span>
                    <span style={{ fontSize: fs(39), fontWeight: "600", color: "#333", textAlign: "right", maxWidth: "60%", overflowWrap: "anywhere" }}>{value}</span>
                  </div>
                ))}
                <div style={{
                  display: "flex", justifyContent: "space-between", borderTop: "1px solid #f0f0f0",
                  paddingTop: 30, marginTop: 12
                }}>
                  <span style={{ fontWeight: "700", fontSize: fs(45), color: "#111" }}>{t("ktx.pay.total")}</span>
                  <span style={{ fontWeight: "900", fontSize: fsd(60), color: "#1565C0", whiteSpace: "nowrap" }}>{won(totalPrice)}</span>
                </div>
              </div>

              <p style={{ textAlign: "center", fontSize: fs(42), color: "#555", fontWeight: "600", marginBottom: 36 }}>
                {t("ktx.pay.chooseMethod")}
              </p>

              {/* 카드 결제 */}
              <button
                onClick={() => setPaymentChannel("card")}
                style={{
                  width: "100%", borderRadius: 48, padding: "96px 0",
                  display: "flex", flexDirection: "column", alignItems: "center", gap: 36, marginBottom: 36,
                  background: "#123c69", border: "none", cursor: "pointer",
                  boxShadow: "0 4px 12px rgba(18,60,105,0.3)"
                }}>
                <CreditCard size={132} style={{ color: "white" }} />
                <span style={{ color: "white", fontWeight: "700", fontSize: fs(60) }}>{t("ktx.pay.card")}</span>
              </button>

              {/* 간편 결제 */}
              <button
                onClick={() => { setPaymentChannel("simple"); setEasyPhase("select"); setEasyBrand(null); }}
                style={{
                  width: "100%", borderRadius: 48, padding: "96px 0",
                  display: "flex", flexDirection: "column", alignItems: "center", gap: 36,
                  background: PURPLE_LIGHT, border: `3px solid ${PURPLE}`, cursor: "pointer",
                  boxShadow: "0 2px 8px rgba(124,58,237,0.15)"
                }}>
                <Smartphone size={132} style={{ color: PURPLE }} />
                <span style={{ color: PURPLE, fontWeight: "700", fontSize: fs(60) }}>{t("ktx.pay.easy")}</span>
              </button>
            </div>
          )}
        </>
      )}

      {/* ════════════════════════════════════════════
          STEP 1, 2, 5
          ════════════════════════════════════════════ */}
      {(step === 1 || step === 2 || step === 5) && (
        <div style={{ flex: 1, overflowY: "auto", padding: "36px" }}>

          {/* STEP 1 — 여정 입력 */}
          {step === 1 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 36 }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: roomy ? 36 : 24 }}>
                {/* 출발역 */}
                <div style={{ background: "white", border: "1px solid #e0eeff", borderRadius: 48, padding: roomy ? 36 : 24 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 18, marginBottom: 24, color: "#1565C0" }}>
                    <MapPinned size={42} /><label style={{ fontSize: fs(39), fontWeight: "700" }}>{t("ktx.journey.departure")}</label>
                  </div>
                  <select value={form.departure} onChange={e => setForm(p => ({ ...p, departure: e.target.value as StationId }))}
                    style={{
                      width: "100%", border: "1px solid #e0e0e0", borderRadius: 30, padding: roomy ? "18px 24px" : "18px 14px",
                      fontSize: fs(42), background: "#fafafa"
                    }}>
                    {stationOptions.map(s => <option key={s} value={s}>{stationName(s)}</option>)}
                  </select>
                </div>
                {/* 도착역 */}
                <div style={{ background: "white", border: "1px solid #e0eeff", borderRadius: 48, padding: roomy ? 36 : 24 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 18, marginBottom: 24, color: "#1565C0" }}>
                    <Train size={42} /><label style={{ fontSize: fs(39), fontWeight: "700" }}>{t("ktx.journey.arrival")}</label>
                  </div>
                  <select value={form.arrival} onChange={e => setForm(p => ({ ...p, arrival: e.target.value as StationId }))}
                    style={{
                      width: "100%", border: "1px solid #e0e0e0", borderRadius: 30, padding: roomy ? "18px 24px" : "18px 14px",
                      fontSize: fs(42), background: "#fafafa"
                    }}>
                    {stationOptions.map(s => <option key={s} value={s}>{stationName(s)}</option>)}
                  </select>
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 36 }}>
                {/* 날짜 */}
                <div style={{ background: "white", border: "1px solid #e8e8e8", borderRadius: 48, padding: 36 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 18, marginBottom: 24, color: "#555" }}>
                    <CalendarDays size={42} /><label htmlFor="ktx-travel-date" style={{ fontSize: fs(39), fontWeight: "700" }}>{t("ktx.journey.date")}</label>
                  </div>
                  {/* 날짜 상자 안의 표기(연-월-일 순서 등)는 브라우저·OS가 정한다. 선택한 날짜는 아래에 앱 언어로 다시 보여 준다. */}
                  <input id="ktx-travel-date" type="date" min={today} value={form.travelDate}
                    aria-describedby="ktx-travel-date-text"
                    onChange={e => setForm(p => ({ ...p, travelDate: e.target.value }))}
                    style={{ width: "100%", border: "1px solid #e0e0e0", borderRadius: 30, padding: "18px 24px", fontSize: fs(39) }} />
                  <p id="ktx-travel-date-text" aria-live="polite"
                    style={{ margin: "14px 6px 0", fontSize: fs(30), fontWeight: "600", color: "#1565C0", overflowWrap: "anywhere" }}>
                    {form.travelDate
                      ? t("ktx.journey.dateSelected", { date: formatDate(new Date(`${form.travelDate}T00:00:00`), lang) })
                      : t("ktx.journey.dateEmpty")}
                  </p>
                </div>
                {/* 인원 */}
                <div style={{ background: "white", border: "1px solid #e8e8e8", borderRadius: 48, padding: 36 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 18, marginBottom: 24, color: "#555" }}>
                    <Users size={42} /><label style={{ fontSize: fs(39), fontWeight: "700" }}>{t("ktx.journey.passengers")}</label>
                  </div>
                  <select value={form.passengers} onChange={e => setForm(p => ({ ...p, passengers: Number(e.target.value) }))}
                    style={{ width: "100%", border: "1px solid #e0e0e0", borderRadius: 30, padding: "18px 24px", fontSize: fs(42) }}>
                    {[1, 2, 3, 4].map(n => <option key={n} value={n}>{tn("ktx.passengers", n)}</option>)}
                  </select>
                </div>
              </div>

              <div style={{
                borderRadius: 48, padding: 48,
                background: "linear-gradient(135deg,#08335f 0%,#115f9d 55%,#2ca2d7 100%)", color: "white"
              }}>
                <p style={{ fontWeight: "700", fontSize: fs(42), margin: "0 0 36px" }}>
                  {t("ktx.journey.route", { from: stationName(form.departure), to: stationName(form.arrival) })}
                </p>
                <button
                  onClick={() => {
                    if (form.departure === form.arrival || !form.travelDate || form.passengers < 1) {
                      notify((i) => i.t("ktx.journey.invalid"));
                      return;
                    }
                    setStep(2);
                  }}
                  style={{
                    width: "100%", background: "white", color: "#1565C0", borderRadius: 36,
                    padding: "36px 0", fontSize: fs(48), fontWeight: "800", border: "none", cursor: "pointer"
                  }}>
                  {t("ktx.journey.search")}
                </button>
              </div>
            </div>
          )}

          {/* STEP 2 — 열차 선택 */}
          {step === 2 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
              <div style={{ background: "#e8f4ff", border: "1px solid #c0deff", borderRadius: 36, padding: 30 }}>
                <p style={{ fontSize: fs(39), fontWeight: "700", color: "#1a1a1a", margin: 0 }}>
                  {tn("ktx.list.summary", form.passengers, { from: stationName(form.departure), to: stationName(form.arrival), date: dateText })}
                </p>
              </div>
              {filteredSchedules.map(train => (
                <button key={train.id}
                  onClick={() => { setSelectedTrain(train); setSelectedSeats([]); setCarIndex(CAR_CONFIGS.findIndex(c => c.car === 8)); setStep(3); }}
                  style={{
                    width: "100%", textAlign: "left", background: "white", border: "1px solid #e0e0e0",
                    borderRadius: 48, padding: 36, cursor: "pointer", boxShadow: "0 1px 4px rgba(0,0,0,0.06)"
                  }}>
                  {/* 글자를 키웠을 때 이름·가격이 한 줄에 다 들어가지 않으면 가격을 다음 줄 오른쪽으로 내린다 */}
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: roomy ? 24 : "6px 24px", flexWrap: roomy ? undefined : "wrap" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: roomy ? 30 : "12px 30px", minWidth: 0, flexWrap: roomy ? undefined : "wrap" }}>
                      <div style={{ background: "#e3f0ff", borderRadius: 30, padding: "18px 24px", textAlign: "center", minWidth: 168, flexShrink: 0 }}>
                        <p style={{ fontSize: fs(30), fontWeight: "700", color: "#1565C0", margin: 0 }}>{t("ktx.train.label")}</p>
                        <p style={{ fontSize: fs(lang === "en" ? 33 : 39), fontWeight: "800", color: "#1565C0", margin: 0 }}>
                          {trainBadge(train)}
                        </p>
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <p style={{ fontWeight: "800", fontSize: fs(42), color: "#111", margin: 0, overflowWrap: "anywhere" }}>{trainName(train)}</p>
                        <p style={{ fontSize: fs(36), color: "#666", margin: 0 }}>{train.departureTime} → {train.arrivalTime}</p>
                        <p style={{ fontSize: fs(33), color: "#aaa", margin: 0 }}>{durationText(train.durationMin)}</p>
                      </div>
                    </div>
                    <p style={{ fontWeight: "800", fontSize: fs(45), color: "#1565C0", flexShrink: 0, marginLeft: "auto" }}>
                      {won(train.price)}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* STEP 5 — 예매 완료 */}
          {step === 5 && selectedTrain && (
            <div style={{ display: "flex", flexDirection: "column", gap: 36 }}>
              <div style={{ background: "#ecfdf5", border: "1px solid #a7f3d0", borderRadius: 48, padding: 48 }}>
                <p style={{ fontSize: fs(51), fontWeight: "800", color: "#065f46", margin: "0 0 12px" }}>{t("ktx.ticket.doneTitle")}</p>
                <p style={{ fontSize: fs(39), color: "#374151", lineHeight: 1.5, margin: 0 }}>
                  {t("ktx.ticket.doneDesc")}
                </p>
              </div>

              <div style={{
                background: "white", borderRadius: 48, border: "1px solid #e0eeff",
                boxShadow: "0 2px 8px rgba(0,0,0,0.08)", overflow: "hidden"
              }}>
                <div style={{
                  background: "linear-gradient(135deg,#0b5cab 0%,#1784d8 58%,#44b3e8 100%)",
                  padding: "36px 48px", color: "white"
                }}>
                  <p style={{ fontSize: fs(39), fontWeight: "700", margin: 0 }}>{t("ktx.ticket.mobileTicket")}</p>
                  <p style={{ fontSize: fsd(60), fontWeight: "800", margin: "6px 0 0" }}>{trainName(selectedTrain)}</p>
                </div>

                <div style={{ padding: 48, display: "flex", flexDirection: "column", gap: 36 }}>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 30 }}>
                    {[
                      { id: "depart", label: t("ktx.ticket.depart"), station: stationName(form.departure), time: selectedTrain.departureTime },
                      { id: "arrive", label: t("ktx.ticket.arrive"), station: stationName(form.arrival), time: selectedTrain.arrivalTime },
                    ].map(({ id, label, station, time }) => (
                      <div key={id} style={{ background: "#f8f8f8", borderRadius: 36, padding: 36, minWidth: 0 }}>
                        <p style={{ fontSize: fs(36), fontWeight: "700", color: "#aaa", margin: "0 0 12px" }}>{label}</p>
                        <p style={{ fontSize: fsd(lang === "en" ? 48 : 54), fontWeight: "800", color: "#111", margin: "0 0 6px", overflowWrap: "anywhere" }}>{station}</p>
                        <p style={{ fontSize: fs(39), color: "#888", margin: 0 }}>{time}</p>
                      </div>
                    ))}
                  </div>

                  <div style={{
                    border: "2px dashed #c0deff", borderRadius: 36, padding: 36,
                    display: "flex", flexDirection: "column", gap: 18, fontSize: fs(39)
                  }}>
                    {[
                      { id: "date", k: t("ktx.ticket.row.date"), v: dateText },
                      { id: "duration", k: t("ktx.ticket.row.duration"), v: durationText(selectedTrain.durationMin) },
                      { id: "seat", k: t("ktx.ticket.row.seat"), v: seatText },
                      { id: "passengers", k: t("ktx.ticket.row.passengers"), v: passengersText },
                      { id: "amount", k: t("ktx.ticket.row.amount"), v: won(totalPrice) },
                      { id: "ticketNo", k: t("ktx.ticket.row.ticketNo"), v: `KR-${selectedTrain.departureTime.replace(":", "")}-${currentCar.car}${selectedSeats[0] ?? "A1"}` },
                    ].map(({ id, k, v }) => (
                      <div key={id} style={{ display: "flex", justifyContent: "space-between", gap: 24 }}>
                        <strong style={{ color: "#555", flexShrink: 0 }}>{k}</strong>
                        <span style={{ color: "#333", textAlign: "right", maxWidth: "65%" }}>{v}</span>
                      </div>
                    ))}
                  </div>

                  <div style={{
                    display: "flex", alignItems: "center", justifyContent: "center", gap: 24,
                    background: "#fff9e0", border: "1px solid #fcd34d", borderRadius: 30, padding: "30px 36px"
                  }}>
                    <span style={{ fontSize: fs(36), color: "#92400e", fontWeight: "600" }}>
                      {t("ktx.ticket.notice")}
                    </span>
                  </div>

                  <button onClick={() => {
                    setStep(1);
                    setSelectedTrain(null);
                  }}
                    style={{
                      width: "100%", borderRadius: 36, padding: "42px 0", background: "#123c69",
                      color: "white", fontWeight: "700", fontSize: fs(45), border: "none", cursor: "pointer"
                    }}>
                    {t("ktx.ticket.rebook")}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
      {notice}
    </div>
  );
}

import { useNavigate } from "react-router";
import { Coffee, Building2, Landmark, Train, Bus, UtensilsCrossed, ClipboardList, Brain, Hospital, Home as HomeIcon } from "lucide-react";
import ExitButton from "./ExitButton";

const menuItems = [
  { id: "cafe", title: "카페", icon: Coffee, color: "bg-yellow-600", path: "/cafe" },
  { id: "bank", title: "은행", icon: Building2, color: "bg-blue-600", path: "/bank" },
  { id: "bus", title: "버스 예매", icon: Bus, color: "bg-green-600", path: "/bus" },
  { id: "ktx", title: "기차 예매", icon: Train, color: "bg-purple-600", path: "/ktx" },
  { id: "public", title: "무인민원\n발급기", icon: Landmark, color: "bg-red-600", path: "/public" },
  { id: "lotteria", title: "패스트푸드", icon: UtensilsCrossed, color: "bg-orange-600", path: "/lotteria" },
  { id: "table-order", title: "식당 주문", icon: ClipboardList, color: "bg-teal-600", path: "/table-order" },
  { id: "hospital", title: "병원", icon: Hospital, color: "bg-rose-600", path: "/hospital" },
  { id: "empty", title: "브레인게임", icon: Brain, color: "bg-gray-500", path: "/game" },
];

export default function Home() {
  const navigate = useNavigate();

  return (
    <div className="h-full bg-gradient-to-b from-blue-50 to-blue-100 flex flex-col">
      <div className="pt-8 pb-8 px-10 flex-shrink-0 flex flex-col gap-6">
        <div className="flex items-center justify-between">
        <button
          onClick={() => {
            window.location.href = window.location.pathname;
          }}
          style={{
            display: "flex",
            alignItems: "center",
            gap: "12px",
            background: "#ffffff",
            color: "#334155",
            border: "2px solid #cbd5e1",
            borderRadius: "20px",
            padding: "16px 28px",
            fontSize: "26px",
            fontWeight: "700",
            cursor: "pointer",
            boxShadow: "0 2px 6px rgba(0,0,0,0.08)",
          }}
        >
          <HomeIcon size={28} strokeWidth={2.5} color="#1d4ed8" />
          <span>처음 화면으로</span>
        </button>
        <ExitButton />
        </div>

        <h1 className="text-center text-gray-800 font-bold" style={{ fontSize: "72px" }}>
          키오스크 연습
        </h1>
      </div>

      <div className="flex-1 min-h-0 px-8 pb-8">
        <div className="grid grid-cols-3 grid-rows-3 gap-6 h-full">
          {menuItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => navigate(item.path)}
                className={`${item.color} text-white rounded-3xl flex flex-col items-center justify-center gap-5 shadow-lg active:scale-95 transition-all duration-200`}
              >
                <Icon size={120} strokeWidth={2} />
                <span style={{ fontSize: "48px", fontWeight: "700", textAlign: "center", wordBreak: "keep-all", lineHeight: 1.3, whiteSpace: "pre-line" }}>
                  {item.title}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

import { useNavigate } from "react-router";
import { Coffee, Building2, Landmark, Train, Bus, UtensilsCrossed, ClipboardList, Brain, Hospital, Home as HomeIcon } from "lucide-react";
import ExitButton from "./ExitButton";
import { LanguageButton, useI18n, type MessageKey } from "../i18n";
import { TextSizeButton, fs, fsd } from "../settings";

// 표시 이름은 번역 리소스(home.services.<id>)에서 가져온다.
const menuItems: { id: string; titleKey: MessageKey; icon: typeof Coffee; color: string; path: string }[] = [
  { id: "cafe", titleKey: "home.services.cafe", icon: Coffee, color: "bg-yellow-600", path: "/cafe" },
  { id: "bank", titleKey: "home.services.bank", icon: Building2, color: "bg-blue-600", path: "/bank" },
  { id: "bus", titleKey: "home.services.bus", icon: Bus, color: "bg-green-600", path: "/bus" },
  { id: "ktx", titleKey: "home.services.ktx", icon: Train, color: "bg-purple-600", path: "/ktx" },
  { id: "public", titleKey: "home.services.public", icon: Landmark, color: "bg-red-600", path: "/public" },
  { id: "lotteria", titleKey: "home.services.lotteria", icon: UtensilsCrossed, color: "bg-orange-600", path: "/lotteria" },
  { id: "table-order", titleKey: "home.services.table-order", icon: ClipboardList, color: "bg-teal-600", path: "/table-order" },
  { id: "hospital", titleKey: "home.services.hospital", icon: Hospital, color: "bg-rose-600", path: "/hospital" },
  { id: "game", titleKey: "home.services.game", icon: Brain, color: "bg-gray-500", path: "/game" },
];

export default function Home() {
  const navigate = useNavigate();
  const { t, endSession } = useI18n();

  return (
    <div className="h-full bg-gradient-to-b from-blue-50 to-blue-100 flex flex-col">
      <div className="pt-8 pb-8 px-10 flex-shrink-0 flex flex-col gap-6">
        <div className="flex items-center justify-between flex-wrap" style={{ rowGap: 12 }}>
        <button
          onClick={() => {
            // 새 사용자를 위한 초기화: 언어를 한국어로 되돌리고 시작 화면부터 다시 연다.
            endSession();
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
            fontSize: fs(26),
            whiteSpace: "nowrap",
            fontWeight: "700",
            cursor: "pointer",
            boxShadow: "0 2px 6px rgba(0,0,0,0.08)",
          }}
        >
          <HomeIcon size={28} strokeWidth={2.5} color="#1d4ed8" />
          <span>{t("common.frame.restart")}</span>
        </button>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginLeft: "auto" }}>
          <LanguageButton variant="stacked" />
          <TextSizeButton variant="stacked" />
          <ExitButton />
        </div>
        </div>

        <h1 className="text-center text-gray-800 font-bold" style={{ fontSize: fsd(72) }}>
          {t("home.title")}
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
                <span style={{ fontSize: fs(48), fontWeight: "700", textAlign: "center", wordBreak: "keep-all", lineHeight: 1.3, whiteSpace: "pre-line" }}>
                  {t(item.titleKey)}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

import { Outlet, useLocation, useNavigate } from "react-router";
import { useEffect, useState } from "react";
import { Home, Grid3X3 } from "lucide-react";
import { KIOSK_PORTRAIT_W, KIOSK_PORTRAIT_H } from "../kioskDimensions";
import ExitButton from "./ExitButton";
import { LanguageButton, LanguageScope, useI18n } from "../i18n";
import { TextSizeButton, fs, useTextSize } from "../settings";

/** 브레인게임은 다국어 적용 대상이 아니므로 게임 경로에서는 화면 전체(공통 상단 바 포함)를 한국어로 고정한다. */
function isGamePath(pathname: string) {
  return pathname === "/game" || pathname.startsWith("/game/");
}

export default function PhoneFrame() {
  const location = useLocation();
  // 게임에서 나오면 사용자가 골랐던 언어가 다시 적용된다 (선택 언어는 Provider에 그대로 보존).
  return (
    <LanguageScope force={isGamePath(location.pathname) ? "ko" : null}>
      <PhoneFrameContent />
    </LanguageScope>
  );
}

function PhoneFrameContent() {
  const [scale, setScale] = useState(1);
  const location = useLocation();
  const navigate = useNavigate();
  const { t, endSession } = useI18n();
  // 글자를 키우면 버튼이 넓어지므로, 크게 이상에서는 바의 빈 여백·간격만 조금 줄여 가능한 한 한 줄을 유지한다
  // (글자 크기·버튼 높이는 그대로). 그래도 넘치면 오른쪽 묶음이 아랫줄로 내려간다.
  const roomy = useTextSize().scale <= 1;
  const barGap = roomy ? 16 : 10;

  const isHome = location.pathname === "/";

  useEffect(() => {
    function updateScale() {
      const isLandscape = window.innerWidth > window.innerHeight;
      if (isLandscape) {
        // 세로는 꽉 차게, 좌우 여백만 생기도록 높이 기준으로만 스케일
        setScale(window.innerHeight / KIOSK_PORTRAIT_H);
      } else {
        setScale(Math.min(window.innerWidth / KIOSK_PORTRAIT_W, window.innerHeight / KIOSK_PORTRAIT_H));
      }
    }
    updateScale();
    window.addEventListener("resize", updateScale);
    return () => window.removeEventListener("resize", updateScale);
  }, []);

  return (
    <div style={{
      width: "100vw",
      height: "100vh",
      background: "#1f1f24",
      overflow: "hidden",
      position: "relative",
    }}>
      <div style={{
        width: KIOSK_PORTRAIT_W,
        height: KIOSK_PORTRAIT_H,
        position: "absolute",
        top: "50%",
        left: "50%",
        transform: `translate(-50%, -50%) scale(${scale})`,
        transformOrigin: "center center",
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        backgroundColor: "#ffffff",
      }}>
        {/* 모든 키오스크 화면에서 항상 보이는 시스템 상단 바 (겹침 방지, 중립 테마) */}
        {!isHome && (
          <div style={{
            width: "100%",
            minHeight: 100,
            background: "#f1f5f9", // 무난한 라이트 그레이 (어떤 테마와도 안 부딪힘)
            borderBottom: "2px solid #cbd5e1",
            display: "flex",
            alignItems: "center",
            // 글자를 키워 한 줄에 다 들어가지 않으면 오른쪽 설정·종료 묶음이 아랫줄(오른쪽 정렬)로 내려간다
            flexWrap: "wrap",
            padding: roomy ? "10px 24px" : "10px 12px",
            columnGap: barGap, // 버튼 간격
            rowGap: 10,
            boxShadow: "0 4px 12px rgba(0,0,0,0.05)",
            zIndex: 99999,
            flexShrink: 0,
          }}>
            <div style={{ display: "flex", alignItems: "center", gap: barGap }}>
            {/* 버튼 1: 3x3 전체 메뉴로 이동 */}
            <button
              onClick={() => navigate("/")}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
                background: "#0f172a", // 메인 동작이므로 어두운 색상으로 강조
                color: "#ffffff",
                border: "none",
                borderRadius: 16,
                padding: roomy ? "16px 24px" : "16px 18px",
                fontSize: fs(24),
                fontWeight: 700,
                cursor: "pointer",
                boxShadow: "0 4px 6px rgba(0,0,0,0.1)",
                transition: "all 0.15s ease",
              }}
              onMouseEnter={(e) => e.currentTarget.style.transform = "scale(1.02)"}
              onMouseLeave={(e) => e.currentTarget.style.transform = "scale(1)"}
            >
              <Grid3X3 size={28} strokeWidth={2.5} />
              <span>{t("common.frame.allMenu")}</span>
            </button>

            {/* 버튼 2: 스플래시 화면으로 완전 복귀 */}
            <button
              onClick={() => {
                // 새 사용자를 위한 초기화: 언어를 한국어로 되돌리고 시작 화면부터 다시 연다.
                endSession();
                window.location.href = window.location.pathname;
              }}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
                background: "#ffffff",
                color: "#334155",
                border: "2px solid #cbd5e1",
                borderRadius: 16,
                padding: roomy ? "14px 20px" : "14px 16px", // 테두리 두께 고려하여 패딩 미세조정
                fontSize: fs(24),
                fontWeight: 700,
                cursor: "pointer",
                boxShadow: "0 2px 4px rgba(0,0,0,0.02)",
                transition: "all 0.15s ease",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = "#f8fafc";
                e.currentTarget.style.borderColor = "#94a3b8";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = "#ffffff";
                e.currentTarget.style.borderColor = "#cbd5e1";
              }}
            >
              <Home size={28} strokeWidth={2.5} color="#1d4ed8" />
              <span>{t("common.frame.restart")}</span>
            </button>
            </div>

            {/* 우측 묶음: 사용자 설정(언어·글자 크기) + 프로그램 종료 */}
            <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: roomy ? 12 : barGap }}>
              {/* 언어 선택 (서비스 첫 화면에 직접 선택기가 있거나 브레인게임이면 숨겨진다) */}
              <LanguageButton placement="frame" variant="stacked" />
              {/* 글자 크기 (서비스에 고유 글자 크기 버튼이 있으면 숨겨진다) */}
              <TextSizeButton placement="frame" variant="stacked" />
              {/* 프로그램 종료 (확인창을 거쳐 현재 앱 창만 닫음) */}
              <ExitButton />
            </div>
          </div>
        )}

        {/* 기존 키오스크 화면들이 렌더링되는 영역 */}
        <div style={{ flex: 1, position: "relative", overflow: "hidden", width: "100%", backgroundColor: "#ffffff" }}>
          <Outlet />
        </div>
      </div>
    </div>
  );
}

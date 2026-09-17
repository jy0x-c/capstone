import { Outlet, useLocation, useNavigate } from "react-router";
import { useEffect, useState } from "react";
import { Home, Grid3X3 } from "lucide-react";
import { KIOSK_PORTRAIT_W, KIOSK_PORTRAIT_H } from "../kioskDimensions";

export default function PhoneFrame() {
  const [scale, setScale] = useState(1);
  const location = useLocation();
  const navigate = useNavigate();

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
            height: 100,
            background: "#f1f5f9", // 무난한 라이트 그레이 (어떤 테마와도 안 부딪힘)
            borderBottom: "2px solid #cbd5e1",
            display: "flex",
            alignItems: "center",
            padding: "0 32px",
            gap: 16, // 버튼 간격
            boxShadow: "0 4px 12px rgba(0,0,0,0.05)",
            zIndex: 99999,
            flexShrink: 0,
          }}>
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
                padding: "16px 28px",
                fontSize: 24,
                fontWeight: 700,
                cursor: "pointer",
                boxShadow: "0 4px 6px rgba(0,0,0,0.1)",
                transition: "all 0.15s ease",
              }}
              onMouseEnter={(e) => e.currentTarget.style.transform = "scale(1.02)"}
              onMouseLeave={(e) => e.currentTarget.style.transform = "scale(1)"}
            >
              <Grid3X3 size={28} strokeWidth={2.5} />
              <span>전체 메뉴</span>
            </button>

            {/* 버튼 2: 스플래시 화면으로 완전 복귀 */}
            <button
              onClick={() => {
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
                padding: "14px 24px", // 테두리 두께 고려하여 패딩 미세조정
                fontSize: 24,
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
              <Home size={28} strokeWidth={2.5} />
              <span>처음 화면으로</span>
            </button>
            
            <div style={{ flex: 1 }} />
            
            {/* 우측 안내 문구 (시스템 바임을 명확히 함) */}
            <span style={{ fontSize: 24, color: "#64748b", fontWeight: 700, letterSpacing: "-0.5px" }}>
              키오스크 연습 시뮬레이터
            </span>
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

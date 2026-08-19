import { Outlet } from "react-router";
import { useEffect, useState } from "react";
import { KIOSK_PORTRAIT_W, KIOSK_PORTRAIT_H } from "../kioskDimensions";

export default function PhoneFrame() {
  const [scale, setScale] = useState(1);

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
      }}>
        <Outlet />
      </div>
    </div>
  );
}
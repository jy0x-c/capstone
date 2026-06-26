import { Outlet } from "react-router";
import { useEffect, useState } from "react";

const KIOSK_W = 848;
const KIOSK_H = 1506;

export default function PhoneFrame() {
  const [scale, setScale] = useState(1);

  useEffect(() => {
    function updateScale() {
      const scaleX = window.innerWidth / KIOSK_W;
      const scaleY = window.innerHeight / KIOSK_H;
      setScale(Math.min(scaleX, scaleY));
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
        width: KIOSK_W,
        height: KIOSK_H,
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
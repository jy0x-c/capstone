import { Outlet } from "react-router";
import { useEffect, useState } from "react";
import { KIOSK_LANDSCAPE_W, KIOSK_LANDSCAPE_H, KIOSK_PORTRAIT_W, KIOSK_PORTRAIT_H } from "../kioskDimensions";

const LAND_W = KIOSK_LANDSCAPE_W;
const LAND_H = KIOSK_LANDSCAPE_H;
const PORT_W = KIOSK_PORTRAIT_W;
const PORT_H = KIOSK_PORTRAIT_H;

export default function LandscapeFrame() {
  const [isLandscape, setIsLandscape] = useState(() => window.innerWidth > window.innerHeight);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    function update() {
      const landscape = window.innerWidth > window.innerHeight;
      setIsLandscape(landscape);
      const w = landscape ? LAND_W : PORT_W;
      const h = landscape ? LAND_H : PORT_H;
      setScale(Math.min(window.innerWidth / w, window.innerHeight / h));
    }
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  const kioskW = isLandscape ? LAND_W : PORT_W;
  const kioskH = isLandscape ? LAND_H : PORT_H;

  return (
    <div style={{
      width: "100vw",
      height: "100vh",
      overflow: "hidden",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      background: isLandscape ? "white" : "#1f1f24",
    }}>
      <div style={{
        width: kioskW * scale,
        height: kioskH * scale,
        overflow: "hidden",
        flexShrink: 0,
        position: "relative",
      }}>
        <div style={{
          width: kioskW,
          height: kioskH,
          transform: `scale(${scale})`,
          transformOrigin: "top left",
          position: "absolute",
          top: 0,
          left: 0,
        }}>
          <Outlet />
        </div>
      </div>
    </div>
  );
}

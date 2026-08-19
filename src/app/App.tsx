import { useState, useEffect } from "react";
import { RouterProvider } from "react-router";
import { router } from "./routes";
import SplashScreen from "./components/SplashScreen";

const KIOSK_W = 1080;
const KIOSK_H = 1920;

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    function updateScale() {
      const isLandscape = window.innerWidth > window.innerHeight;
      if (isLandscape) {
        setScale(window.innerHeight / KIOSK_H);
      } else {
        setScale(Math.min(window.innerWidth / KIOSK_W, window.innerHeight / KIOSK_H));
      }
    }
    updateScale();
    window.addEventListener("resize", updateScale);
    return () => window.removeEventListener("resize", updateScale);
  }, []);

  if (showSplash) {
    return (
      <div style={{ width: "100vw", height: "100vh", background: "#1f1f24", overflow: "hidden", position: "relative" }}>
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
          <SplashScreen onStart={() => setShowSplash(false)} />
        </div>
      </div>
    );
  }

  return <RouterProvider router={router} />;
}
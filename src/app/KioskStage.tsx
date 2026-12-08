import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { KIOSK_PORTRAIT_W, KIOSK_PORTRAIT_H } from "./kioskDimensions";

/*
 * 공통 화면 맞춤 (시작 화면과 모든 서비스 화면이 함께 쓴다).
 *
 * - 앱은 1080×1920(세로 FHD) 기준 좌표로 그리고, 실제로 쓸 수 있는 영역에 맞춰 통째로 확대·축소한다.
 *   배율 = min(가용 폭 / 1080, 가용 높이 / 1920). 폭과 높이를 모두 보므로 가로 화면에서도 잘리지 않는다.
 * - 가용 영역은 기기 모델·해상도를 가정하지 않고 실제로 잰다.
 *     · 화면 전체를 덮는 컨테이너의 안쪽 크기 (ResizeObserver) — 시스템 바를 뺀 WebView 크기를 따른다
 *     · visualViewport — 화면 키보드처럼 레이아웃은 그대로 두고 보이는 영역만 줄이는 경우
 *   100vh 에는 의존하지 않는다.
 * - 회전·창 크기 변경·앱 복귀(visibilitychange / pageshow / Capacitor resume) 때 다시 계산한다.
 * - 안전영역(env(safe-area-inset-*))은 이 컨테이너의 padding 한 곳에서만 적용한다.
 * - 이 배율은 사용자 글자 크기 배율(--text-scale)과 별개다. 글자를 키워도 화면 맞춤 배율은 바뀌지 않는다.
 *
 * 진단: 개발자 도구 콘솔에서 __kioskViewport() 를 실행하면 현재 값을 볼 수 있다 (화면에는 표시하지 않는다).
 */

export interface KioskViewportInfo {
  innerWidth: number;
  innerHeight: number;
  visualViewport: { width: number; height: number; offsetLeft: number; offsetTop: number; scale: number } | null;
  devicePixelRatio: number;
  /** 화면 맞춤에 쓴 가용 영역 (CSS px) */
  available: { width: number; height: number };
  /** 기준 좌표 크기 */
  stage: { width: number; height: number };
  /** 화면에 그려진 프레임 크기 (CSS px) */
  rendered: { width: number; height: number };
  /** 화면 맞춤 배율 */
  scale: number;
  /** 사용자 글자 크기 배율 (화면 맞춤과 무관) */
  textScale: number;
  orientation: "portrait" | "landscape";
}

declare global {
  interface Window {
    /** 화면 맞춤 진단 정보. 콘솔에서 __kioskViewport() 로 확인한다. */
    __kioskViewport?: () => KioskViewportInfo;
  }
}

interface Fit {
  scale: number;
  x: number;
  y: number;
  availW: number;
  availH: number;
}

const W = KIOSK_PORTRAIT_W;
const H = KIOSK_PORTRAIT_H;

function measure(box: HTMLElement | null): Fit {
  let availW = box?.clientWidth || window.innerWidth;
  let availH = box?.clientHeight || window.innerHeight;
  let offX = 0;
  let offY = 0;
  // 화면 키보드 등으로 보이는 영역만 줄어든 경우 (확대/축소 중이 아닐 때만 신뢰한다)
  const vv = window.visualViewport;
  if (vv && Math.abs(vv.scale - 1) < 0.01 && vv.width > 0 && vv.height > 0) {
    if (vv.height < availH - 1) { availH = vv.height; offY = vv.offsetTop; }
    if (vv.width < availW - 1) { availW = vv.width; offX = vv.offsetLeft; }
  }
  const scale = Math.max(0.01, Math.min(availW / W, availH / H));
  return {
    scale,
    x: offX + (availW - W * scale) / 2,
    y: offY + (availH - H * scale) / 2,
    availW,
    availH,
  };
}

function sameFit(a: Fit, b: Fit) {
  return Math.abs(a.scale - b.scale) < 0.0005 && Math.abs(a.x - b.x) < 0.5 && Math.abs(a.y - b.y) < 0.5
    && Math.abs(a.availW - b.availW) < 0.5 && Math.abs(a.availH - b.availH) < 0.5;
}

const ROOT_STYLE: CSSProperties = {
  position: "fixed",
  top: 0,
  right: 0,
  bottom: 0,
  left: 0,
  boxSizing: "border-box",
  // 시스템 바·노치가 화면을 덮는 구성일 때만 값이 생긴다 (여기 한 곳에서만 적용)
  paddingTop: "env(safe-area-inset-top, 0px)",
  paddingRight: "env(safe-area-inset-right, 0px)",
  paddingBottom: "env(safe-area-inset-bottom, 0px)",
  paddingLeft: "env(safe-area-inset-left, 0px)",
  background: "#1f1f24",
  overflow: "hidden",
};

export function KioskStage({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState<Fit>(() => measure(null));
  const fitRef = useRef(fit);

  useLayoutEffect(() => {
    const box = boxRef.current;
    function update() {
      const next = measure(box);
      if (sameFit(fitRef.current, next)) return;
      fitRef.current = next;
      setFit(next);
    }
    update();

    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(update);
    if (box && ro) ro.observe(box);
    const vv = window.visualViewport;
    // 앱 복귀 직후에는 시스템 바가 아직 자리 잡지 않았을 수 있어 한 번 더 잰다
    let timer: number | undefined;
    const onReturn = () => {
      update();
      window.clearTimeout(timer);
      timer = window.setTimeout(update, 300);
    };
    const onVisibility = () => { if (!document.hidden) onReturn(); };

    window.addEventListener("resize", update);
    window.addEventListener("orientationchange", onReturn);
    window.addEventListener("pageshow", onReturn);
    document.addEventListener("visibilitychange", onVisibility);
    document.addEventListener("resume", onReturn); // Capacitor(Android) 앱 복귀
    vv?.addEventListener("resize", update);
    vv?.addEventListener("scroll", update);
    return () => {
      ro?.disconnect();
      window.clearTimeout(timer);
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", onReturn);
      window.removeEventListener("pageshow", onReturn);
      document.removeEventListener("visibilitychange", onVisibility);
      document.removeEventListener("resume", onReturn);
      vv?.removeEventListener("resize", update);
      vv?.removeEventListener("scroll", update);
    };
  }, []);

  // 진단 정보: 화면에는 보이지 않고 콘솔에서만 확인한다
  useLayoutEffect(() => {
    const info = (): KioskViewportInfo => {
      const f = fitRef.current;
      const vv = window.visualViewport;
      const textScale = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--text-scale")) || 1;
      return {
        innerWidth: window.innerWidth,
        innerHeight: window.innerHeight,
        visualViewport: vv
          ? { width: vv.width, height: vv.height, offsetLeft: vv.offsetLeft, offsetTop: vv.offsetTop, scale: vv.scale }
          : null,
        devicePixelRatio: window.devicePixelRatio,
        available: { width: f.availW, height: f.availH },
        stage: { width: W, height: H },
        rendered: { width: W * f.scale, height: H * f.scale },
        scale: f.scale,
        textScale,
        orientation: f.availW > f.availH ? "landscape" : "portrait",
      };
    };
    window.__kioskViewport = info;
    console.debug("[kiosk] viewport", info());
    return () => { if (window.__kioskViewport === info) delete window.__kioskViewport; };
  }, [fit]);

  return (
    <div style={ROOT_STYLE}>
      <div ref={boxRef} style={{ position: "relative", width: "100%", height: "100%", overflow: "hidden" }}>
        <div
          data-kiosk-stage=""
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: W,
            height: H,
            // 배율은 여기 한 곳에서만 적용한다 (안쪽에 화면 맞춤용 transform을 겹치지 않는다)
            transform: `translate(${fit.x}px, ${fit.y}px) scale(${fit.scale})`,
            transformOrigin: "top left",
            overflow: "hidden",
            ...style,
          }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}

import { useLayoutEffect, useRef } from "react";
import { LanguageButton, useI18n } from "../i18n";
import { TextSizeButton } from "../settings";
import "./SplashScreen.css";

interface SplashScreenProps {
  onStart: () => void;
}

/** 가운데 장식 그림(.splash-art)의 원래 크기. SplashScreen.css의 값과 같아야 한다. */
const ART_W = 938;
const ART_H = 640;
/** 이보다 작게 줄여야 하면 그림을 아예 숨긴다 (알아볼 수 없는 크기로 남기지 않는다) */
const ART_MIN_SCALE = 0.3;

/*
 * 시작 화면 (KioskStage의 1080×1920 기준 좌표에 직접 그린다. 안쪽에 별도 확대 transform을 두지 않는다).
 *
 * 위에서부터 [언어·글자 크기] → [앱 이름] → [제목·안내] → [장식 그림] → [시작하기·로고] 순서의 일반 문서 흐름이다.
 * 글자가 커지거나 줄이 늘어나면 남는 높이를 쓰는 장식 그림이 먼저 줄어들고, 시작 버튼은 항상 자기 자리를 지킨다.
 */
export default function SplashScreen({ onStart }: SplashScreenProps) {
  const { t } = useI18n();
  const heroRef = useRef<HTMLDivElement>(null);
  const artRef = useRef<HTMLDivElement>(null);

  // 장식 그림을 남은 자리(.splash-hero)에 맞춰 줄인다. 그림이 시작 버튼 영역을 침범하지 않는다.
  useLayoutEffect(() => {
    const hero = heroRef.current;
    const art = artRef.current;
    if (!hero || !art) return;
    function fitArt() {
      if (!hero || !art) return;
      const k = Math.min(1, hero.clientWidth / ART_W, hero.clientHeight / ART_H);
      art.style.setProperty("--splash-art-scale", String(Math.max(0, k)));
      art.style.visibility = k < ART_MIN_SCALE ? "hidden" : "visible";
    }
    fitArt();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(fitArt);
    ro.observe(hero);
    return () => ro.disconnect();
  }, []);

  return (
    <div className="splash-root" data-screen-label="00 Splash">
      <div className="splash-main">
        {/* 언어·글자 크기 선택: 맨 윗줄 오른쪽. 제목과 같은 문서 흐름에 있어 글자를 키워도 겹치지 않는다. */}
        <div className="splash-lang">
          <LanguageButton />
          <TextSizeButton />
        </div>

        <span className="splash-eyebrow">{t("home.splash.eyebrow")}</span>

        <div className="splash-title-block">
          <h1 className="splash-app-title">
            {t("home.splash.titleLine1")}<br />
            {t("home.splash.titleLine2")}
          </h1>
          <p className="splash-tagline">
            {t("home.splash.taglineLine1")}<br />
            {t("home.splash.taglineLine2")}
          </p>
        </div>

        <div className="splash-hero" ref={heroRef} role="img" aria-label={t("home.splash.heroAlt")}>
          <div className="splash-art" ref={artRef}>
          <span className="splash-blob b1" aria-hidden="true"></span>
          <span className="splash-blob b2" aria-hidden="true"></span>
          <span className="splash-blob b3" aria-hidden="true"></span>
          <span className="splash-blob b4" aria-hidden="true"></span>

          <div className="splash-kiosk-card">
            <div className="splash-topbar" aria-hidden="true">
              <span className="splash-dot" style={{ background: "#FF5F57" }}></span>
              <span className="splash-dot" style={{ background: "#FEBC2E" }}></span>
              <span className="splash-dot" style={{ background: "#28C840" }}></span>
              <span className="splash-pulse"></span>
            </div>
            <h2>&nbsp;{t("home.splash.cardTitle")}</h2>
            <span className="splash-sub">{t("home.splash.cardSub")}</span>

            <div className="splash-menu">
              <div className="splash-menu-item">
                <span className="splash-chip" style={{ background: "#E07A11" }} aria-hidden="true">
                  <svg viewBox="0 0 24 24">
                    <path d="M5 9 H17 V14 a5 5 0 0 1 -5 5 H10 a5 5 0 0 1 -5 -5 Z" />
                    <path d="M17 10 H20 a3 3 0 0 1 0 6 H17" />
                  </svg>
                </span>
                {t("home.splash.cardCafe")}
              </div>
              <div className="splash-menu-item splash-active">
                <span className="splash-chip" style={{ background: "#1F50EE" }} aria-hidden="true">
                  <svg viewBox="0 0 24 24">
                    <path d="M6 7 H18 V19 H6 Z" />
                    <path d="M6 11 H18" />
                    <path d="M10 15 H14" />
                  </svg>
                </span>
                {t("home.splash.cardBank")}
              </div>
              <div className="splash-menu-item">
                <span className="splash-chip" style={{ background: "#1F9A45" }} aria-hidden="true">
                  <svg viewBox="0 0 24 24">
                    <path d="M5 9 a3 3 0 0 1 3 -3 H16 a3 3 0 0 1 3 3 V17 H5 Z" />
                    <path d="M5 13 H19" />
                    <circle cx="9" cy="19" r="1.5" />
                    <circle cx="15" cy="19" r="1.5" />
                  </svg>
                </span>
                {t("home.splash.cardTransport")}
              </div>
            </div>
          </div>
          </div>
        </div>
      </div>

        <div className="splash-cta-area">
          <button type="button" className="splash-cta-start" onClick={onStart}>
            {t("home.splash.start")}
            <span className="splash-arrow-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <path d="M5 12 H19 M13 6 L19 12 L13 18" />
              </svg>
            </span>
          </button>

          <footer className="splash-footer">
            <img
              className="splash-sponsor-logo"
              src="/jb-logo-cropped.png"
              width={1357}
              height={302}
              alt={t("home.splash.sponsorAlt")}
            />
          </footer>
        </div>
    </div>
  );
}

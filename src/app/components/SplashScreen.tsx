import { LanguageButton, useI18n } from "../i18n";
import { TextSizeButton } from "../settings";
import "./SplashScreen.css";

interface SplashScreenProps {
  onStart: () => void;
}

export default function SplashScreen({ onStart }: SplashScreenProps) {
  const { t } = useI18n();
  return (
    <div className="splash-root">
      {/* 언어·글자 크기 선택: 상단 제목 줄의 오른쪽 (1.35배 확대되는 splash-frame 밖에 두어 다른 화면과 같은 크기로 보인다) */}
      <div className="splash-lang">
        <LanguageButton />
        <TextSizeButton />
      </div>
      <div className="splash-frame" data-screen-label="00 Splash">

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

        <div className="splash-hero" role="img" aria-label={t("home.splash.heroAlt")}>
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
              alt={t("home.splash.sponsorAlt")}
            />
          </footer>
        </div>

      </div>
    </div>
  );
}

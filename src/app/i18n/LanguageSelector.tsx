import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { Check, Globe, X } from "lucide-react";
import { useFrameLanguageButtonVisible, useI18n, useRegisterInlineLanguageSelector } from "./LanguageProvider";
import { LANGS, LANGUAGE_NAMES, type Lang } from "./types";
import "./LanguageSelector.css";

/*
 * 언어 선택 UI 두 가지 (기준 해상도 1080×1920).
 *
 * 1) <LanguageButton>  : [🌐 현재 언어] 버튼. 누르면 큰 선택 창이 열린다.
 *    공통 상단 바, 홈, 시작 화면처럼 가로 공간이 좁은 곳에 쓴다.
 * 2) <LanguageToggle>  : 네 언어를 바로 고르는 선택기. 서비스 첫 화면처럼 공간이 넉넉한 곳에 쓴다.
 *    이 선택기가 화면에 있는 동안에는 공통 상단 바의 버튼이 자동으로 숨겨져 중복되지 않는다.
 *
 * 언어 이름은 번역하지 않고 자국어 표기(한국어 / English / 日本語 / 简体中文)로 보여 준다.
 */

interface LanguageButtonProps {
  /** frame: 공통 상단 바 안 (화면 안에 직접 놓인 선택기가 있으면 숨김) / standalone: 홈·시작 화면 */
  placement?: "frame" | "standalone";
  /** 1080px보다 넓은 캔버스를 축소해 그리는 화면에서 크기 보정용 배율 */
  boost?: number;
  /** stacked: 아이콘 위·글자 아래 (좁은 상단 바용) / inline: 아이콘 옆 글자 */
  variant?: "inline" | "stacked";
  className?: string;
  style?: CSSProperties;
}

export interface LanguageDialogControl {
  open: boolean;
  /** 선택 창을 닫는다 (포커스는 옮기지 않는다) */
  dismiss: () => void;
  /** 선택 창을 여는 <button>에 그대로 펼쳐 넣는 속성 */
  buttonProps: {
    ref: RefObject<HTMLButtonElement | null>;
    "aria-haspopup": "dialog";
    "aria-expanded": boolean;
    "aria-label": string;
    onClick: () => void;
  };
  /** 함께 그릴 선택 창 (닫혀 있으면 null) */
  dialog: ReactNode;
}

/**
 * 공통 언어 선택 창(한국어 / English / 日本語 / 简体中文)과 그것을 여는 버튼의 동작 묶음.
 * 공통 [🌐 현재 언어] 버튼과, 서비스 화면 고유의 언어 버튼(은행 첫 화면)이 함께 쓴다.
 * 언어 상태는 전역(LanguageProvider) 하나뿐이며 여기서 따로 들고 있지 않는다.
 *
 * 선택 창(dialog)은 position: fixed 로 화면 맞춤 프레임 전체를 덮는다. 버튼이 따로 축소(transform)된 캔버스 안에
 * 있으면 창도 그 캔버스에 갇히므로, 그런 화면에서는 dialog를 캔버스 밖에 그린다 (은행: AtmPage의 overlay).
 */
export function useLanguageDialog(): LanguageDialogControl {
  const { lang, t, setLang } = useI18n();
  const [open, setOpen] = useState(false);
  const openerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const hintId = useId();

  function close() {
    setOpen(false);
    openerRef.current?.focus();
  }

  function choose(next: Lang) {
    setLang(next);
    close();
  }

  useEffect(() => {
    if (!open) return;
    const dialog = dialogRef.current;
    // 기본 포커스는 현재 선택된 언어
    dialog?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus();

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
        openerRef.current?.focus();
        return;
      }
      if (!dialog) return;
      const buttons = Array.from(dialog.querySelectorAll<HTMLButtonElement>("button"));
      if (buttons.length === 0) return;
      const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
      if (e.key === "Tab") {
        // 선택 창 안에서만 포커스가 돌도록 고정
        e.preventDefault();
        const step = e.shiftKey ? -1 : 1;
        buttons[(index + step + buttons.length) % buttons.length].focus();
      } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        const choices = buttons.filter((b) => b.hasAttribute("aria-pressed"));
        const at = choices.indexOf(document.activeElement as HTMLButtonElement);
        if (at === -1) return;
        e.preventDefault();
        const step = e.key === "ArrowDown" ? 1 : -1;
        choices[(at + step + choices.length) % choices.length].focus();
      }
    }
    document.addEventListener("keydown", onKeyDown, true);
    return () => document.removeEventListener("keydown", onKeyDown, true);
  }, [open]);

  const content = open ? (
    <div className="kiosk-lang-backdrop" onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={hintId}
        className="kiosk-lang-dialog"
      >
        <div className="kiosk-lang-head">
          <Globe size={56} strokeWidth={2.2} aria-hidden="true" />
          <h2 id={titleId} className="kiosk-lang-title">{t("common.language.title")}</h2>
        </div>
        <p id={hintId} className="kiosk-lang-hint">{t("common.language.hint")}</p>

        <div className="kiosk-lang-list" role="group" aria-labelledby={titleId}>
          {LANGS.map((code) => {
            const on = code === lang;
            return (
              <button
                key={code}
                type="button"
                lang={code}
                className={`kiosk-lang-choice${on ? " kiosk-lang-choice--on" : ""}`}
                aria-pressed={on}
                onClick={() => choose(code)}
              >
                <span className="kiosk-lang-choice-name">{LANGUAGE_NAMES[code]}</span>
                {on && (
                  <span className="kiosk-lang-choice-mark">
                    <Check size={40} strokeWidth={3.5} aria-hidden="true" />
                    <span lang={lang}>{t("common.language.selected")}</span>
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <button type="button" className="kiosk-lang-close" onClick={close}>
          <X size={40} strokeWidth={3} aria-hidden="true" />
          <span>{t("common.language.close")}</span>
        </button>
      </div>
    </div>
  ) : null;

  return {
    open,
    dismiss: () => setOpen(false),
    buttonProps: {
      ref: openerRef,
      "aria-haspopup": "dialog",
      "aria-expanded": open,
      "aria-label": t("common.language.buttonLabel", { current: LANGUAGE_NAMES[lang] }),
      onClick: () => setOpen(true),
    },
    dialog: content,
  };
}

export function LanguageButton({ placement = "standalone", boost = 1, variant = "inline", className, style }: LanguageButtonProps) {
  const { lang, locked } = useI18n();
  const frameVisible = useFrameLanguageButtonVisible();
  const { open, dismiss, buttonProps, dialog } = useLanguageDialog();

  const hidden = locked || (placement === "frame" && !frameVisible);

  useEffect(() => {
    if (hidden && open) dismiss();
  }, [hidden, open, dismiss]);

  if (hidden) return null;

  return (
    <>
      <button
        {...buttonProps}
        type="button"
        className={`kiosk-lang-btn${variant === "stacked" ? " kiosk-lang-btn--stacked" : ""}${className ? ` ${className}` : ""}`}
        style={boost === 1 ? style : ({ "--klb-k": boost, ...style } as CSSProperties)}
      >
        <Globe size={Math.round((variant === "stacked" ? 32 : 34) * boost)} strokeWidth={2.4} aria-hidden="true" />
        <span lang={lang} aria-hidden="true">{LANGUAGE_NAMES[lang]}</span>
      </button>
      {dialog}
    </>
  );
}

interface LanguageToggleProps {
  /** 선택된 버튼 바탕색 (화면별 강조색) */
  accent?: string;
  /** 선택된 버튼 글자색 */
  accentInk?: string;
  className?: string;
  style?: CSSProperties;
}

/** 서비스 첫 화면에 두는 [🌐 한국어 | English | 日本語 | 简体中文] 직접 선택기 */
export function LanguageToggle({ accent = "#111111", accentInk = "#ffffff", className, style }: LanguageToggleProps) {
  const { lang, t, setLang, locked } = useI18n();
  useRegisterInlineLanguageSelector();

  return (
    <div
      role="group"
      aria-label={t("common.language.groupLabel")}
      className={`kiosk-lang-toggle${className ? ` ${className}` : ""}`}
      style={{ "--klt-accent": accent, "--klt-accent-ink": accentInk, ...style } as CSSProperties}
    >
      <span aria-hidden="true" className="kiosk-lang-toggle-icon">
        <Globe size={36} strokeWidth={2.25} />
      </span>
      {LANGS.map((code) => {
        const on = code === lang;
        return (
          <button
            key={code}
            type="button"
            lang={code}
            className={`kiosk-lang-toggle-btn${on ? " kiosk-lang-toggle-btn--on" : ""}`}
            aria-pressed={on}
            disabled={locked}
            onClick={() => setLang(code)}
          >
            {LANGUAGE_NAMES[code]}
          </button>
        );
      })}
    </div>
  );
}

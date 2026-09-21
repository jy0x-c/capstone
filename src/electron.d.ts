export {};

declare global {
  interface Window {
    /** Electron preload(electron/preload.cjs)가 노출하는 제한된 API. 브라우저(Vite) 실행 시에는 없음. */
    kioskApp?: {
      close: () => void;
    };
  }
}

# 키오스크 연습앱

고령층 및 키오스크 이용이 어려운 사용자를 위한 **키오스크 UI 시뮬레이션 앱**입니다.  
실제 키오스크와 유사한 환경을 제공하여 사전 연습을 돕고, 두뇌 트레이닝 게임도 포함되어 있습니다.

---

## 화면 구성

| 화면 | 경로 | 설명 |
|---|---|---|
| 홈 | `/` | 전체 메뉴 진입점 (3×3 그리드) |
| 카페 | `/cafe` | 카테고리 선택 → 메뉴 선택 → 장바구니 → 결제 |
| 버스 예매 | `/bus` | 터미널 선택 → 시간표 → 좌석 → 결제 |
| 기차 예매 | `/ktx` | KTX 노선 선택 → 좌석 배치도 → 결제 |
| 은행 | `/bank` | 입금·출금·이체 등 금융 거래 시뮬레이션 |
| 무인민원발급기 | `/public` | 주민등록등본 등 민원서류 발급 시뮬레이션 |
| 패스트푸드 | `/lotteria` | 햄버거 세트 주문 시뮬레이션 |
| 식당 주문 | `/table-order` | 테이블 오더 방식 주문 시뮬레이션 |
| 병원 | `/hospital` | 접수·수납 시뮬레이션 |
| 두뇌 트레이닝 | `/game` | 미니게임 5종 모음 |

### 두뇌 트레이닝 게임 (5종)

| 게임 | 경로 | 카테고리 |
|---|---|---|
| 카드 짝 맞추기 | `/game/card` | 기억력 |
| 초성 게임 | `/game/chosung` | 언어력 |
| 부분 그림 맞추기 | `/game/partial` | 판단력 |
| 흐릿한 그림 맞추기 | `/game/blurry` | 집중력 |
| 색깔 맞추기 | `/game/color` | 순발력 |

---

## 기술 스택

| 분류 | 항목 |
|---|---|
| 프레임워크 | React 18 + Vite 6 + TypeScript |
| 스타일 | Tailwind CSS v4, shadcn/ui (Radix UI) |
| 라우팅 | React Router v7 (Hash Router) |
| 모바일 빌드 | Capacitor 8 → Android APK |
| 데스크탑 빌드 | Electron → Windows EXE |
| CI/CD | GitHub Actions |
| 주요 라이브러리 | React Hook Form, React DnD, Motion, Recharts, Sonner |

---

## 로컬 실행

```bash
# 의존성 설치
npm install

# 개발 서버 실행 (http://localhost:5173)
npm run dev
```

> 화면 비율은 **1080×1920 세로형** 기준으로 설계되어 있습니다.  
> 브라우저 DevTools에서 모바일 세로 뷰로 확인하는 것을 권장합니다.

---

## 빌드

### 웹 빌드
```bash
npm run build
# 결과물: dist/
```

### Android APK
GitHub Actions에서 자동 빌드됩니다.  
`main` 브랜치에 push하거나 Actions 탭에서 수동 실행(`workflow_dispatch`) 시 APK가 생성됩니다.

- 워크플로우: `.github/workflows/build-apk.yml`
- 결과물: Actions → 해당 실행 → Artifacts → `kiosk-debug-apk`

> **주의:** 현재 **디버그 서명 빌드**만 지원합니다. 릴리즈 배포 시 키스토어 서명 설정이 추가로 필요합니다.

### Windows EXE
GitHub Actions에서 자동 빌드됩니다.

- 워크플로우: `.github/workflows/build-exe.yml`
- 결과물: Actions → 해당 실행 → Artifacts → `kiosk-windows-installer`

로컬에서 빌드하려면:
```bash
npm run electron:build
# 결과물: dist/*.exe
```

---

## 프로젝트 구조

```
├── src/
│   ├── app/
│   │   ├── App.tsx              # 앱 진입점 (스플래시 → 라우터)
│   │   ├── routes.ts            # 라우트 정의
│   │   └── components/          # 페이지 및 UI 컴포넌트
│   │       ├── Home.tsx
│   │       ├── CafePage.tsx
│   │       ├── BusPage.tsx
│   │       ├── KTXPage.tsx
│   │       ├── BankPage.tsx
│   │       ├── HospitalPage.tsx
│   │       ├── LotteriaPage.tsx
│   │       ├── TableOrderPage.tsx
│   │       ├── PublicPage.tsx
│   │       ├── GameListPage.tsx
│   │       ├── CardGame.tsx
│   │       ├── ChosungGame.tsx
│   │       ├── PictureGame.tsx
│   │       ├── BlurryGame.tsx
│   │       ├── ColorGame.tsx
│   │       ├── PhoneFrame.tsx   # 전체 화면을 감싸는 폰 프레임 레이아웃
│   │       └── ui/              # shadcn/ui 컴포넌트 (50+)
│   └── styles/
│       └── theme.css            # CSS 변수 (색상, 반경 등 디자인 토큰)
├── android/                     # Capacitor Android 프로젝트
├── electron/
│   └── main.cjs                 # Electron 메인 프로세스
├── public/                      # 정적 이미지 리소스
├── assets/
│   └── icon.png                 # 앱 아이콘
├── capacitor.config.ts
├── vite.config.ts
└── .github/workflows/
    ├── build-apk.yml
    └── build-exe.yml
```

---

## 알려진 이슈

### APK 설치 실패 (`앱이 설치되지 않았습니다`)
기기에 다른 서명으로 빌드된 키오스크 앱이 이미 설치된 경우, 서명 불일치로 설치가 거부됩니다.

**해결 방법:** 기존 앱을 완전히 삭제한 후 재설치

> 현재 빌드는 디버그 서명이므로, 이전에 릴리즈 서명된 APK가 설치되어 있으면 충돌이 발생합니다.  
> 릴리즈 배포가 필요한 경우 키스토어 생성 및 서명 설정이 필요합니다.

---

## 개발 참고

- 린트, 테스트, 타입체크 스크립트는 별도로 구성되어 있지 않습니다.
- UI 컴포넌트(`src/app/components/ui/`)는 shadcn/ui 생성 파일이므로 직접 수정보다 props/composition으로 확장하는 것을 권장합니다.
- 다크 모드는 `:root`에 `.dark` 클래스 추가로 지원됩니다.
- 경로 별칭: `@` → `src/`

# 키오스크 한걸음

고령층·디지털 취약계층이 생활 속 무인기기 이용 절차를 연습하는 교육용 앱입니다. 선행 프로젝트를 기반으로 기관 자문과 피드백을 반영하여 가독성, 조작 편의성, 다국어, 결제 시뮬레이션을 개선하였습니다. 문해교육기관 수업과 개인 반복 학습을 지원합니다.

실제 주문·예약·금융거래·결제를 수행하지 않습니다. QR은 교육용 고정 무늬이며 결제 API·카드리더·물리 프린터와 연동하지 않습니다. 실제 개인정보 대신 교육용 예시 값을 입력하세요.

## 콘텐츠

홈은 **생활 서비스 8종 + 두뇌게임 진입 메뉴 = 9개 메뉴**입니다. 두뇌게임은 별도로 7종입니다. Hash Router를 사용하므로 브라우저에서는 `/#/cafe` 형태로 접근합니다.

| 서비스 | 경로 | 내용 |
|---|---|---|
| 카페 | `/cafe` | 먹고가기·포장하기, 메뉴·옵션, 장바구니, 카드·QR 모의 결제 |
| 패스트푸드 | `/lotteria` | 메뉴·옵션, 장바구니 수량 조정, 모의 결제 |
| 식당 테이블 주문 | `/table-order` | 카드·카카오페이·네이버페이 모의 결제, 후불 주문 |
| 은행 | `/bank` | 입금·출금·잔액조회·송금 등 거래 절차 |
| 병원 | `/hospital` | 교육용 환자 정보 입력, 접수·수납 |
| 무인민원발급기 | `/public` | 4열×3행 메뉴와 증명서 발급 절차 |
| 버스 | `/bus` | 전주 터미널 발권, 날짜·목적지·시간, 28석 좌석 선택, 모의 결제·수령 |
| KTX | `/ktx` | 노선·열차·좌석 선택과 모의 결제 |
| 두뇌게임 목록 | `/game` | 아래 7종 게임 선택 |

| 두뇌게임 | 경로 |
|---|---|
| 카드 짝 맞추기 | `/game/card` |
| 초성 게임 | `/game/chosung` |
| 부분 그림 맞추기 | `/game/partial` |
| 흐릿한 그림 맞추기 | `/game/blurry` |
| 색깔 맞추기 | `/game/color` |
| 색칠 공부 | `/game/coloring` |
| 조각 퍼즐 | `/game/puzzle` |

두뇌게임은 인지 활동과 학습 참여를 지원합니다. 인지능력 향상·치매 예방·교육 효과를 임상 또는 사용자 실험으로 입증한 결과는 없습니다.

## 주요 개선 사항

- 공통 전체 메뉴·시작 화면 이동, 뒤로가기, 프로그램 종료 확인.
- 글자 크기 **보통·크게·매우 크게** 순환, 버튼 내부 줄바꿈과 충분한 터치 영역.
- `KioskStage`에서 1080×1920 기준 화면을 실제 가용 영역에 비율을 유지하며 맞춤. 화면 배율과 글자 배율은 별도로 관리.
- 시작 버튼 겹침 수정, 은행 기본 글자·언어 버튼 개선, 버스 목록 간격 조정, 민원 마지막 행 제거, 패스트푸드 별도 수량 단계 제거.
- 한국어·영어·일본어·중국어 간체 지원. **두뇌게임은 한국어 유지**. 로컬 번역 리소스를 사용하며 실행 중 외부 번역 API를 호출하지 않음. AI 번역 검수 진행, 원어민 검수 미완료.
- 이미지·글꼴·번역 등 실행 리소스를 포함하여 설치된 Windows·Android 앱의 오프라인 이용 지원.
- 퀴즈 선택지 확대, 중앙 정답·오답 피드백, 부분·흐릿한 그림·색깔 게임 문제/보기 영역 1:1 구성.
- 조각 퍼즐의 Pointer Events 기반 드래그, 잘못 놓기 복귀 및 선택 후 칸 누르기 보조 조작.
- 카드 삽입→인식→처리→완료, QR 안내→확인의 교육용 흐름. 카페 QR 닫기와 승인 분리, 지연 완료·중복 주문 방지.
- Android 뒤로가기·종료 처리와 화면 이탈 시 타이머 정리.

## 개발 환경 및 실행

Node.js 22 이상과 npm을 사용합니다. React 18·TypeScript·Vite 6, Tailwind CSS v4·Radix UI, React Router v7 기반이며 Windows는 Electron, Android는 Capacitor 8을 사용합니다.

```bash
npm ci
npm run dev
```

기본 개발 서버: `http://localhost:5173`.

### 웹 빌드

```bash
npm run build
```

출력: `dist/`. 일반 브라우저에서는 실행 환경 제약으로 프로그램 종료 버튼이 창을 직접 닫지 못할 수 있습니다.

### Windows

개발 서버 실행 후 다른 터미널에서:

```bash
npm run electron:dev
```

Windows 설치 파일 빌드:

```bash
npm run electron:build
```

출력은 `package.json` 기준 `%USERPROFILE%/kiosk-simulator-release/`입니다. 전체 화면으로 실행하고 화면의 종료 확인 또는 담당자 단축키 `Ctrl+Shift+Q`로 종료합니다. 설치 제품명은 ‘키오스크 시뮬레이터’입니다.

### Android APK

Android SDK와 Java 21이 필요합니다. Android Studio에서 SDK 및 `android/local.properties`를 설정합니다.

```bash
npm run build
npx cap sync android
```

Windows PowerShell:

```powershell
cd android
.\gradlew.bat assembleDebug
```

출력: `android/app/build/outputs/apk/debug/Kiosk.apk`. 직접 설치·검증용 디버그 APK이며 Play 스토어 배포본이 아닙니다. 앱 표시명은 ‘키오스크 연습앱’입니다. Windows에서 경로 검사 오류가 나면 공백·한글 없는 개발 경로를 사용하거나 환경 확인 후 `-Pandroid.overridePathCheck=true` 옵션을 검토하세요.

### GitHub Actions

`main` 푸시 또는 수동 실행으로 아래 워크플로가 실행됩니다. 성공한 실행의 Artifacts에서 내려받을 수 있으며 실제 성공 여부는 해당 실행 결과를 확인하세요.

- `.github/workflows/build-apk.yml`: `kiosk-debug-apk`
- `.github/workflows/build-exe.yml`: `kiosk-windows-installer`

## 검증 기록과 한계

아래는 **2026-12-08까지 전달·기록된 검증 보고**입니다. README 작성 시 전체 에뮬레이터 검사를 재실행한 결과는 아닙니다. 기능 소스 기준은 `f058990`입니다.

| 환경·대상 | 기록된 결과 |
|---|---|
| PC Chrome 모의 검증 | 4개 언어×3개 글자 크기, 대표 화면·표시 영역 변경, 게임·결제 성공/취소 점검 |
| Android 11(API 30)·WebView 137.0.7151.89 에뮬레이터 | 동일 최종 APK로 결제 회귀 277항목 통과 |
| 같은 APK의 카페 후속 창 | 스탬프·영수증·주문번호 19항목 통과 |
| 같은 APK의 처리 중 종료·재실행 | 식당·패스트푸드·KTX 23항목 통과 |

- Android 입력은 **adb 모의 터치**이며 실제 손가락 터치가 아닙니다.
- 보고 대상 APK SHA256: `ccc2efebe7166d3c2ae75c813397f893a1c075e783f3bf4588d7ee0b6a7413ab`. 새로 빌드한 APK에 이 검증 결과를 자동 적용하지 않습니다.
- 자문 당시 NAK-10 실행 점검과 별개로 **최신 수정본의 NAK-10 및 다른 Android 실기기 최종 검증은 미완료**입니다.
- **WebView 83에서는 CSS 표시 문제가 남아 있습니다.** 실제 기기의 WebView 버전·업데이트 가능 여부·가용 표시 영역을 확인해야 합니다.
- Google Play 스토어 공개, 기관 최종 인수, 물리 프린터 영수증 출력은 완료하지 않았습니다.
- 학습자 클릭·오류·소요시간 자동 수집과 관리자 분석은 향후 확장 사항입니다.

### 결제 회귀 스크립트

정식 npm test/lint/type-check 스크립트는 없습니다. `scripts/check-payment-cancel.mjs`로 결제 취소·지연 완료·중복 확정을 점검합니다. Node.js 22 이상과 Chrome 디버깅 세션이 필요합니다.

```bash
npm run build
npx vite preview --port 5199 --strictPort
```

다른 터미널에서 전용 테스트 프로필의 Chrome을 실행한 후 검사합니다.

```bash
chrome --headless=new --remote-debugging-port=9333 --user-data-dir=chrome-kiosk-test-profile --window-size=1080,1920 about:blank
node scripts/check-payment-cancel.mjs --all
```

`chrome`은 환경에 맞는 실행 파일 경로로 바꿔 주세요. 테스트 탭을 조작하므로 전용 프로필을 사용하세요. Android는 디버그 앱의 WebView 소켓을 `adb forward`로 연결한 후 `--android` 옵션을 사용합니다. 자세한 명령은 스크립트 상단 주석을 참고하세요.

## 코드 구조

```text
src/app/App.tsx          시작 화면·전역 설정
src/app/routes.ts       Hash Router 경로
src/app/KioskStage.tsx  실제 가용 영역 측정·화면 맞춤
src/app/components/     서비스·게임·공통 UI
src/app/i18n/           언어 상태·번역 리소스·표시 형식
src/app/settings/       글자 크기 상태·공통 제어
src/app/native/         Android 종료 연결
src/styles/             테마·로컬 글꼴
public/                 이미지 등 정적 리소스
android/                Capacitor Android 프로젝트
electron/               Windows 실행·종료·로컬 리소스 로딩
scripts/                결제 회귀 검증
```

리소스 출처와 라이선스는 [ATTRIBUTIONS.md](ATTRIBUTIONS.md)를 참고하세요.

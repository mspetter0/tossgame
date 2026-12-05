# 🧠 브레인 펄스 60 (Brain Pulse 60)

60초 동안 **순발력 · 집중력 · 기억력 · 계산력** 네 가지 스테이지를 연속으로 통과하는
두뇌·순발력 챌린지. 앱인토스(Apps in Toss) 미니앱 출시용 WebView 프로젝트다.

| 항목 | 값 |
| --- | --- |
| 프로젝트 경로 | `projects/toss-brain-challenge/` |
| 스택 | Vite 5 + React 18 + TypeScript (순수 CSR) |
| SDK | `@apps-in-toss/web-framework` 3.12.1 |
| 뷰포트 | 390×844 세로 고정(최대 460px 중앙 정렬) |
| 빌드 산출물 | `dist/` (gzip 기준 JS 약 84KB + 폰트 141KB) |
| 앱 번들 | `apps-in-toss.config.ts` → `npx ait build` → `brain-pulse-60.ait` (241KB, 빌드 완료) |

## 게임 구성

| 스테이지 | 이름 | 규칙 | 15초 안에 |
| --- | --- | --- | --- |
| 1 | 순간 반응 | 초록 신호가 켜지는 순간 탭. 가짜 신호(함정)는 참아야 한다 | 평균 반응 점수(0~100) |
| 2 | 색깔 함정 | 글자 내용이 아니라 **글자의 색**을 고른다 (Stroop) | 정답 +5~+9, 오답 −5 |
| 3 | 순간 기억 | 3×3(4개) → 4×4(5개) → 4×4(6개) 타일 순서를 따라 누른다 | 타일당 부분 점수 |
| 4 | 스피드 암산 | 사칙연산 정답을 빠르게 고른다 | 정답 +5~+9, 오답 −5 |

- 4개 스테이지 × 15초 = **정확히 60초**. 스테이지 전환 배너 1.05초는 타이머를 멈춘 채 보여준다.
- 실수 1회를 막아주는 **실수 방어 쉴드**(리워드 광고)와, 결과 화면의 **15초 보너스 타임**(최대 +60점)이 있다.
- 점수는 스테이지별 0~100점, 기본 만점 400점 + 보너스 60점 = **460점 만점**.
- 등급: S+ ≥355 / S ≥320 / A ≥275 / B ≥225 / C ≥165 / 그 외 D.
- 백분위는 총점을 정규분포(평균 206, 표준편차 56)로 환산한 추정치다. 서버 랭킹이 붙으면 `src/lib/score.ts:percentileTop`만 교체하면 된다.

## 리텐션·수익화 루프

- **일일 최고 기록 / 연속 도전(Streak)**: 날짜별 최고 점수와 연속 일수를 로컬(토스에서는 `Storage`)에 저장.
- **오늘의 리더보드**: 날짜 시드로 생성되는 42명의 예시 랭킹 + 내 기록. 앱인토스 게임센터 리더보드(`Game.setLeaderboardScore` / `Game.openLeaderboard`) 어댑터가 함께 연결돼 있다.
- **리워드 광고 2개 지면**: 시작 전 쉴드, 결과 후 보너스 타임. 앱인토스에서는 `loadFullScreenAd` → `showFullScreenAd`로 실제 광고를 노출하고 `userEarnedReward`를 받은 경우에만 보상한다. 웹 미리보기에서는 3초 시뮬레이션으로 대체된다.
- **공유 카드**: 1080×1350 PNG를 캔버스로 생성해 저장/공유. (앱인토스를 벗어나는 링크 이동은 하지 않는다.)

## 앱인토스 규격 대응

| 가이드 항목 | 구현 위치 |
| --- | --- |
| Safe Area / 상단 우측 캡슐(··· \| X) 침범 금지 | `styles/base.css`의 `env(safe-area-inset-*)`, 모든 상단 헤더에 `--toss-capsule-w: 108px` · `--toss-capsule-h: 44px` 예약 (실측 캡슐 약 81×32px + 우측 여백 10px → 안전 여백 108×44) |
| 사운드 On/Off + 백그라운드 즉시 정지·복귀 | `lib/audio.ts` (Web Audio 합성), `visibilitychange`·`pagehide` 처리 |
| 사용자 식별·저장소 | `toss/sdkAdapter.ts` — `User.getAnonymousKey`(러너 태그) + `Storage`, 웹은 `localStorage` 폴백 |
| 종료 확인 모달 / 뒤로가기 | `graniteEvent('backEvent')` → `ExitDialog` |
| 광고 사전 로딩 | 앱 시작 시 `bridge.ads.preload()`, 광고 종료 후 재로딩 |
| 햅틱 | `Device.triggerHaptic` (정답 tap / 오답 error / 완료 success) |
| 세로 고정 | `Screen.setOrientation({ type: 'portrait' })` |
| 금지 항목 | `eval`·`iframe`·외부 도메인 이동 없음, CSR 정적 빌드, 번들 수 MB 이내 |

## 🎨 스토어 등록 자산

앱인토스 콘솔 2단계(카테고리 및 노출)에 필요한 이미지. `store-assets/`에 HTML 원본과 렌더 스크립트가 있고,
`python3 store-assets/render_assets.py`로 다시 만들 수 있다(Playwright 1932×828 → LANCZOS 1/2 축소).

| 파일 | 규격 | 내용 |
| --- | --- | --- |
| `store-assets/logo_600x600.png` | 600×600 PNG | 앱 로고 — 토스 블루 오브 + `60` + 민트 펄스 라인, 궤도 링 |
| `store-assets/thumbnail_1932x828.png` | 1932×828 PNG | 노출 썸네일 — 브랜드·`60초 두뇌·순발력 챌린지` + 4개 미니게임 카드 + 두뇌 리포트 카드(등급 A·298점·상위 5%·레이더·영역별 바) |

### 미리보기 및 스크린샷 (앱인토스 콘솔 2단계)

세로 636×1048 4장 + 가로 1504×741 1장, RGB PNG(투명 없음). `downloads/`에도 같은 파일이 복사되어 있다.

| 파일 | 규격 | 내용 |
| --- | --- | --- |
| `store-assets/toss_preview_1_home_636x1048.png` | 636×1048 | 「하루 60초, 내 두뇌 순위는?」 + 홈 화면(오늘 최고 363점·연속 1일) |
| `store-assets/toss_preview_2_play_636x1048.png` | 636×1048 | 「4가지 두뇌·순발력 챌린지」 + 색깔 함정 인게임(정답 6·콤보 6) |
| `store-assets/toss_preview_3_result_636x1048.png` | 636×1048 | 「4가지 영역 정밀 두뇌 리포트」 + S+ 363점·레이더·영역별 바 |
| `store-assets/toss_preview_4_share_636x1048.png` | 636×1048 | 「오늘의 랭킹 & 결과 카드 공유」 + NEW BEST 결과 카드 원본 |
| `store-assets/toss_preview_wide_1504x741.png` | 1504×741 | 가로 통합 — 좌측 타이틀·4게임 배지, 우측 홈·플레이·결과 3화면 |

캡처 원본은 `store-assets/_capture/`(390×844 @2x), 재생성은 아래 두 단계.

```bash
python3 tools/capture_preview.py          # 실제 플레이 → 화면 캡처(홈·플레이·결과·공유 카드·리더보드)
python3 store-assets/render_previews.py   # HTML → 636×1048 / 1504×741 PNG
```

## 🌐 웹 공개 배포 (GitHub Pages)

| 항목 | 값 |
| --- | --- |
| 저장소 | https://github.com/mspetter0/tossgame (Public) |
| 라이브 URL | **https://mspetter0.github.io/tossgame/** |
| 배포 방식 | `main` = 소스, `gh-pages` = `dist/` 빌드 산출물 (+`.nojekyll`) · Pages 소스 `gh-pages / (root)` |
| base 경로 | `vite.config.ts`의 `base: './'` — `/tossgame/` 서브패스와 `.ait` 번들 양쪽에서 그대로 동작 |

### 소스 수정 후 재배포

```bash
cd projects/toss-brain-challenge
git add -A && git commit -m "..." && git push origin main   # 소스
bash tools/deploy_pages.sh                                  # 빌드 → gh-pages 강제 푸시
```

`tools/deploy_pages.sh`가 `npm run build` → `dist/`+`.nojekyll` 커밋 → `gh-pages` 강제 푸시까지 처리한다.
Pages 반영은 보통 30~60초이며, `https://api.github.com/repos/mspetter0/tossgame/pages`의 `status`가 `built`가 되면 반영 완료다.

## 🪟 Microsoft Store (MSIX · PWA) 준비

같은 웹앱을 **Microsoft Store에 PWA(MSIX)로 출시**할 수 있게 PWA 요건을 갖추고, 등록에 필요한 선언 정보를 정리했다.
자세한 절차·복사용 입력값은 **`MS_STORE_GUIDE.md`** 에 있다.

| 항목 | 위치 |
| --- | --- |
| 웹 앱 매니페스트 | `public/manifest.webmanifest` (이름·start_url `./`·standalone·192/512 아이콘·maskable·가로/세로 스크린샷) |
| 서비스 워커 | `public/sw.js` (앱 셸 프리캐시 + 오프라인 폴백) · 등록은 `index.html` 인라인 스크립트 |
| 아이콘 | `public/icons/` — `tools/make_pwa_icons.py` 로 `store-assets/logo_600x600.png` 에서 생성 |
| 개인정보 처리방침 | `public/privacy.html` → https://mspetter0.github.io/tossgame/privacy.html |
| 스토어 스크린샷 | `store-assets/ms-appwindow/` (1920×1080 · 1366×768 · 1080×1920) — `tools/capture_store_wide.py` |
| 스토어 로고·와이드 타일 | `store-assets/ms-icons/` — `store-assets/render_ms_icons.py` |
| PWABuilder 옵션 파일 | `store-assets/msix-options.json` |
| PWA 요건 검증 | `python3 tools/verify_pwa.py https://mspetter0.github.io/tossgame/` (28항목) |

### 데스크톱·설치형 앱에서 달라지는 것

- 700px 이상 넓은 창에서는 세로 화면을 **중앙의 둥근 창**으로 보여 준다(`styles/desktop.css`). 폰·앱인토스 웹뷰는 그대로다.
- 설치형 앱(PWA·MSIX)에는 광고 지면이 없으므로, '실수 방어 쉴드'·'15초 보너스 타임'을 누르면 **바로 지급**하고 문구도 "광고" 대신 "무료/누르면"으로 바뀐다(`lib/reward.ts`).
  브라우저 미리보기에서는 기존처럼 3초 광고 시뮬레이션이 보이고, 앱인토스에서는 실제 보상형 광고가 나온다.

## 실행

```bash
cd projects/toss-brain-challenge
npm ci
npm run dev      # http://127.0.0.1:5191
npm run build    # tsc --noEmit && vite build
npm run preview  # http://127.0.0.1:5192
```

### 광고 그룹 ID 주입

```bash
echo 'VITE_AIT_REWARDED_AD_GROUP_ID=발급받은_광고그룹_ID' > .env.local
```

값이 없으면 앱인토스 안에서는 "지금은 광고를 불러올 수 없어요" 안내만 나오고,
일반 브라우저에서는 3초 시뮬레이션으로 동작한다.

## 구조

```
src/
  App.tsx                  화면 전환·프로필·광고·공유 오케스트레이션
  screens/                 Home / Play / Result / Bonus
  rounds/                  Reflex · Stroop · Memory · SpeedQuiz(암산·혼합)
  components/              아이콘, 리더보드 시트, 공유 시트, 다이얼로그
  game/types.ts            라운드 정의·점수 타입
  game/questions.ts        문제 생성기(색깔·사칙연산)
  lib/score.ts             등급·백분위·일일 랭킹 시뮬레이션
  lib/profile.ts           저장 프로필(최고점·연속일·쉴드·보너스)
  lib/audio.ts             Web Audio 사운드 엔진
  lib/shareCard.ts         결과 카드 캔버스 렌더러
  toss/sdkAdapter.ts       앱인토스 SDK 브릿지 + 웹 폴백
  styles/                  디자인 토큰·화면 스타일
tools/                     Playwright 검증 스크립트
screenshots/               검증 스크린샷
```

## 검증 결과 (390×844, Playwright)

- 최초 화면 표시 **0.15초**, 홈 스크롤 오버플로 0px
- 4개 라운드 실제 플레이: 반응 7회 적중(100점), 색깔 49문항 정답(100점), 기억 3문제 완료(100점), 암산 52문항 정답(100점)
- 결과 화면: 점수·등급(A/S+)·백분위·레이더·영역 바·리더보드 정상
- 리워드 광고 시뮬레이션 → 쉴드 지급/소모, 보너스 +60점 상한 동작
- 사운드 On/Off, 종료 확인 모달, 공유 카드 PNG 생성, 새로고침 후 기록 유지
- 콘솔 에러 0건

## 남은 외부 작업

1. 앱인토스 콘솔에 `brain-pulse-60` 앱 등록 (게임)
2. 게임 등급분류 취득 (게관위 3만원 코스 권장 — `TOSS_LAUNCH_GUIDE.md`)
3. 리워드 광고 그룹 ID 발급 → `.env.local`
4. 게임센터 리더보드 등록
5. `.ait` 빌드·업로드·QR 테스트·심사 요청

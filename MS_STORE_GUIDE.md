# Microsoft Store(MSIX · PWA) 출시 가이드 — 브레인 펄스 60

이 문서는 《브레인 펄스 60》을 **Microsoft Store에 PWA(MSIX)로 올릴 때 그대로 입력할 값**을 정리한 것이다.
2026-12-05 기준 Microsoft Learn 문서와 Partner Center 화면을 확인해 작성했고, 실제 배포·검증 결과를 함께 적었다.

> **한 줄 요약**
> 웹앱 배포와 PWA 요건은 **끝났고 검증도 통과**했다(배포본 28항목 전부 PASS).
> 남은 일은 **① PWABuilder에서 `.msixbundle` 생성 → ② Partner Center 제출(가격·속성·등급·패키지·목록)** 두 가지다.
> 개인 개발자 등록은 **2025-09부터 무료**(기존 $19 폐지, 신분증+셀피 인증)다.

---

## 0. 지금 상태

| 항목 | 상태 | 위치 / 값 |
| --- | --- | --- |
| 웹앱 배포(main·gh-pages) | ✅ 완료 | https://mspetter0.github.io/tossgame/ |
| PWA 구성(manifest·서비스 워커·아이콘) | ✅ 완료 | `public/manifest.webmanifest`, `public/sw.js`, `public/icons/` |
| 배포본 요건 검증(Playwright 28항목) | ✅ 28/28 PASS | `tools/verify_pwa.py` |
| 앱인토스 `.ait` 빌드 호환 | ✅ 정상 | `npx ait build` → `brain-pulse-60.ait` (1,303,470B) |
| 개인정보 처리방침 URL | ✅ 게시 | https://mspetter0.github.io/tossgame/privacy.html |
| 제품 ID(Partner Center) | ✅ 발급됨 | 아래 1항 |
| 스토어 이미지(스크린샷·로고·타일) | ✅ 생성 | `store-assets/ms-appwindow/`, `store-assets/ms-icons/` |
| 스토어 문구·등급 답안 | ✅ 작성 | 이 문서 4·5항 (복사해서 붙여넣기) |
| `.msixbundle` 패키지 생성 | ⏳ **막힘** | PWABuilder 패키징 서비스 자체 오류 (2-3항) |
| Partner Center 제출 | ⬜ 남음 | 사용자 직접 |

---

## 1. 제품 ID — Partner Center → 제품 관리 → 제품 ID

그대로 복사한다. **PWABuilder와 Partner Center 값이 한 글자라도 다르면 업로드가 거부된다.**

| 필드 | 값 |
| --- | --- |
| Package/Identity/Name (Package ID) | `4135CF60.60` |
| Package/Identity/Publisher (Publisher ID) | `CN=4958BF0B-0CC0-42A2-8C66-40435DA683E8` |
| Package/Properties/PublisherDisplayName | `임민수` |
| Store ID | `9NJ0B15NT5BV` |
| 예약한 제품 이름 | `브레인 펄스 60` (앱 매니페스트의 `name`과 같게) |

> `PublisherDisplayName`은 스토어에 **공개**되는 개발자 이름이다. 이 값은 임민수 님으로 이미 확정·발급되어 있다.

---

## 2. `.msixbundle` 만들기 (PWABuilder)

### 2-1. 절차

1. https://www.pwabuilder.com 접속 → 입력창에 `https://mspetter0.github.io/tossgame/` 입력 → **Start**
2. 리포트 카드에서 아래가 초록불인지 확인 (2026-12-05 확인: 모두 통과)
   - Has Service Worker ✓, Has Logic ✓, Offline Support ✓, Shortcuts ✓
   - Manifest 진행도 31/46 — 남은 항목은 모두 선택 사항(`related_applications`, IARC 등급, `share_target` 등)
3. 우측 상단 **Package For Stores** → **Microsoft Store** 카드의 **Generate Package**
4. **All Settings**를 눌러 아래 표 값을 채운다
5. **Download Package** → zip 안의 **`.msixbundle` + `.classic.appxbundle` 두 개를 모두** 업로드한다

### 2-2. 입력값 (그대로 복사)

| 필드 | 값 | 비고 |
| --- | --- | --- |
| Package ID | `4135CF60.60` | 필수 |
| Publisher ID | `CN=4958BF0B-0CC0-42A2-8C66-40435DA683E8` | 필수 |
| Publisher display name | `임민수` | 필수 |
| App name | `브레인 펄스 60` | **예약한 제품 이름과 같아야 함** |
| App version | `1.0.1` | 비우면 기본값 유지 |
| Classic app version | `1.0.0` | 앱 버전보다 낮아야 함 |
| Icon URL | `https://mspetter0.github.io/tossgame/icons/icon-512.png` | 자동 입력됨 |
| Icon background color | Transparent | 아이콘이 꽉 찬 이미지라 투명 유지 |
| Language | `Korean - ko` | 기본 선택됨 |
| Target device families | Desktop **만** | Holographic(HoloLens)·Surface Hub 해제 |
| Enable App URI Handler | 체크 유지 | 사이트에서 앱 설치 여부를 감지할 수 있게 함 |

### 2-3. ⚠️ 패키지 생성이 막힌 상태 (2026-12-05 22:00~22:12 KST 시도)

브라우저에서 4번 값을 모두 넣고 **Download Package**를 눌렀지만, PWABuilder의 Windows 패키징 서버가
**자기 쪽 manifest 조회 호출에서 실패**해 zip이 나오지 않았다(약 2분 대기 후 조용히 종료).

```
POST https://pwabuilder-windows-docker.azurewebsites.net/msix/generatezip
→ 500 System.InvalidOperationException:
   Unable to fetch manifest via manifest finder service.
   The call to https://pwabuilder.com/api/manifests/findManifestLegacyApiV2?site=https%3A%2F%2Fmspetter0.github.io%2Ftossgame%2F failed
```

같은 manifest 조회 URL을 직접 호출하면 **HTTP 200으로 우리 매니페스트를 정상 반환**한다(우리 사이트 문제가 아니다).
→ **PWABuilder 서비스 쪽 일시 장애**로 판단된다. 몇 시간 뒤 다시 시도하면 대개 복구된다.

**복구 후 바로 쓸 수 있는 재현 명령** (옵션 파일: `store-assets/msix-options.json`)

```bash
curl -X POST https://pwabuilder-windows-docker.azurewebsites.net/msix/generatezip \
  -H 'Content-Type: application/json' \
  -H 'Origin: https://www.pwabuilder.com' \
  --data-binary @store-assets/msix-options.json \
  -o brain-pulse-60-msix.zip
```

이 옵션 파일은 위 2-2 값과 동일하며, 서비스가 **옵션 검증은 통과**시킨 상태다(실패 지점이 옵션이 아니라 manifest 조회였다).
성공하면 `brain-pulse-60-msix.zip` 안에 `.msixbundle`과 `.classic.appxbundle`이 들어 있다.

> 브라우저에서 하면 확실하다. zip이 안 받아지면 브라우저 다운로드 차단만 풀어 주면 된다.

---

## 3. Partner Center 제출 — 단계별 입력값

`Partner Center → 앱 및 게임 → 브레인 펄스 60(4135CF60.60) → Start your submission`

### 3-1. 가격 및 가용성 (Pricing and availability)

| 항목 | 값 |
| --- | --- |
| 가격 | 무료 |
| 시장 | 대한민국 + 영어권(미국·영국·캐나다·호주) 권장, 나머지는 기본 |
| 무료 평가판 | 없음 |
| 출시 시점 | 수동 게시(심사 통과 후 직접 공개) 권장 |

### 3-2. 속성 (Properties)

| 항목 | 값 |
| --- | --- |
| 범주 | 게임 → 퍼즐 및 퀴즈 (`Games > Puzzle & trivia`) |
| 개인정보 처리방침 URL | `https://mspetter0.github.io/tossgame/privacy.html` |
| 지원 연락처 | **이메일 필요** (아래 3-3 참고) |
| 웹사이트 | `https://mspetter0.github.io/tossgame/` |
| 시스템 요구 사항 | Windows 10 2004(빌드 19041) 이상, Microsoft Edge(WebView2) 포함 |
| 저작권/상표 | `© 2026 임민수` |
| 앱 권한 고지 | 계정·결제·카메라·위치·연락처 접근 없음 |

### 3-3. 지원 이메일 — 결정 필요

스토어 제품 페이지에 **그대로 공개**되므로 임의로 정하지 않았다. 다음 중 하나를 정해 넣는다.

- 전용 주소 새로 만들기(권장): 예 `brainpulse60@outlook.com` — 개인 메일 노출을 피할 수 있다.
- 이미 쓰는 주소 사용: `dla208563@gmail.com`(구글) 또는 `lmslove1260@naver.com`(네이버)

### 3-4. 연령 등급 (Age ratings · IARC 설문)

설문은 아래 4항대로 모두 "없음/아니요"로 답하면 된다. 결과는 **전체이용가**로 나올 것이 예상된다.

### 3-5. 패키지 (Packages)

- `.msixbundle`과 `.classic.appxbundle` **둘 다** 업로드
- `runFullTrust`·`packageManagement` 같은 제한된 기능 경고가 뜨는데 **PWA 패키지에서는 정상이며 무시 가능**(PWABuilder 공식 안내)
- 업로드가 "display name you have not reserved"로 거부되면 → 2-2의 **App name**을 Partner Center에 예약한 이름과 똑같이 맞춰 다시 생성

### 3-6. 스토어 목록 (Store listings)

5항의 문구와 6항의 이미지를 그대로 올린다.

### 3-7. 제출 옵션 (Submission options · 인증 노트)

```
PWA(웹앱)를 MSIX로 감싼 패키지입니다. 설치 후 Microsoft Edge(WebView2) 엔진에서 실행됩니다.
- 로그인·계정 생성 없음, 개인정보 수집 없음(개인정보 처리방침: https://mspetter0.github.io/tossgame/privacy.html)
- 광고 없음: 이 패키지에는 광고 SDK가 포함되어 있지 않습니다.
- 인앱 결제·구독 없음. 모든 기능을 무료로 사용할 수 있습니다.
- 세로 화면 게임이며, 60초 안에 4개 스테이지를 진행합니다. 오프라인에서도 서비스 워커 캐시로 실행됩니다.
- 앱인토스(토스 미니앱)용 동일 서비스가 별도로 있습니다.
```

---

## 4. 연령 등급 설문 답안 (IARC · 게임)

Partner Center의 연령 등급 설문은 IARC 공통 문항이다. 이 게임의 실제 화면과 코드 기준 답은 다음과 같다.

| 설문 영역 | 답 | 근거 |
| --- | --- | --- |
| 폭력성(유혈·신체 훼손) | 없음 | 그래픽 요소는 숫자·색·타일뿐 |
| 공포·불안 조성 요소 | 없음 | 어두운 배경이지만 위협적 표현 없음 |
| 성적 콘텐츠·노출 | 없음 | 없음 |
| 비속어·욕설 | 없음 | 없음 |
| 약물·알코올·담배 | 없음 | 없음 |
| 도박·모의 도박(카지노·베팅) | 없음 | 점수·랭킹만 있고 확률형 보상 없음 |
| 차별·혐오 표현 | 없음 | 없음 |
| 사용자 간 상호작용(채팅·게시물) | 없음 | 멀티플레이·채팅·UGC 없음 |
| 위치 정보 공유 | 없음 | 위치 권한 요청 없음 |
| 개인정보 공유(제3자 전송) | 없음 | 개인정보 수집 자체가 없음 |
| 디지털 구매(인앱 결제) | 없음 | 결제 기능 없음 |
| 광고 포함 | **아니요** | 웹·스토어 패키지에는 광고 없음(앱인토스 버전만 보상형 광고) |
| 무료 이용 | 예 | 전 기능 무료 |
| 등급 결과(예상) | **전체이용가** | IARC 3+ / PEGI 3 / ESRB Everyone 예상 |

> 앱인토스 버전에는 보상형 광고가 있으므로, 나중에 토스 쪽 등급 정보를 낼 때는 "광고 있음"으로 답해야 한다.

---

## 5. 스토어 목록 문구 (복사용)

### 5-1. 제품 이름

```
브레인 펄스 60
```

### 5-2. 짧은 설명 (270자 이내 권장)

```
60초 동안 순발력·집중력·기억력·계산력을 시험하는 두뇌 챌린지. 4개 스테이지 15초씩, 매일 점수를 갱신하고 백분위 랭킹에 도전하세요.
```

### 5-3. 전체 설명 (10,000자 이내 · 일반 텍스트)

```
60초, 두뇌를 최대 출력으로.

브레인 펄스 60은 15초짜리 미니게임 네 개를 쉬지 않고 이어 붙인 두뇌·순발력 챌린지입니다. 스테이지가 바뀌어도 타이머는 멈추지 않고, 정확히 60초 뒤에 점수와 두뇌 리포트가 나옵니다.

■ 네 가지 스테이지
1. 순간 반응 — 초록 신호가 켜지는 순간 탭. 가짜 신호에 속으면 감점됩니다.
2. 색깔 함정 — 글자의 내용이 아니라 글자의 색을 골라야 합니다(스투룹 효과).
3. 순간 기억 — 3x3에서 4x4까지, 타일이 켜진 순서를 그대로 따라 누릅니다.
4. 스피드 암산 — 사칙연산 정답을 최대한 빠르게 고릅니다.

■ 점수와 등급
스테이지별 0~100점, 만점 400점 + 보너스 60점 = 460점. 등급은 S+부터 D까지, 총점은 백분위로 환산되어 "오늘 상위 몇 %"를 보여 줍니다.

■ 매일 달라지는 기록
오늘의 최고 기록, 연속 도전 일수, 오늘의 리더보드가 기기에 저장됩니다. 하루 60초면 충분합니다.

■ 두뇌 리포트
결과 화면에서 순발력·집중력·기억력·계산력 네 영역의 레이더 차트와 영역별 점수를 한눈에 확인하고, 결과 카드로 저장하거나 공유할 수 있습니다.

■ 이런 분께
- 하루 1분 투자로 머리를 깨우고 싶은 분
- 출퇴근·대기 시간에 짧게 몰입할 게임을 찾는 분
- 기록 갱신과 순위 경쟁을 좋아하는 분

■ 참고
- 로그인과 회원가입이 없습니다.
- 개인정보를 수집하지 않습니다. 게임 기록은 이용자의 기기에만 저장됩니다.
- 광고가 없고, 인앱 결제도 없습니다.
- 인터넷이 끊겨도 이미 설치한 화면은 오프라인으로 실행됩니다.
```

### 5-4. 앱 기능 (Product features · 선택)

```
· 4개 스테이지 · 정확히 60초 두뇌 챌린지
· 순발력·집중력·기억력·계산력 4영역 두뇌 리포트
· 매일 갱신되는 최고 기록과 연속 도전
· 오늘의 백분위 랭킹과 결과 카드 공유
· 로그인·광고·인앱 결제 없음, 오프라인 실행
```

### 5-5. 검색 키워드 (최대 7개)

```
두뇌, 순발력, 암산, 기억력, 두뇌훈련, 미니게임, 60초
```

### 5-6. 이 버전의 새로운 기능

```
첫 출시입니다. 4개 스테이지 60초 챌린지, 영역별 두뇌 리포트, 오늘의 리더보드, 결과 카드 공유를 포함합니다.
```

### 5-7. 저작권 및 상표

```
© 2026 임민수
```

---

## 6. 스토어 이미지 — 파일과 규격

### 6-1. 스크린샷 (PNG · 1366×768 이상 · 1장 필수, 4장 이상 권장)

Microsoft 가이드: **PNG**, Desktop 1366×768 이상, 가로/세로 모두 허용, 이미지에 **로고·마케팅 문구를 넣지 말 것**.

| 순서 | 파일 | 규격 | 내용 |
| --- | --- | --- | --- |
| 1 | `store-assets/ms-appwindow/store-1920x1080-home.png` | 1920×1080 | 홈 — 오늘 최고 기록·4스테이지·시작 버튼 |
| 2 | `store-assets/ms-appwindow/store-1920x1080-play.png` | 1920×1080 | 색깔 함정 스테이지 인게임 |
| 3 | `store-assets/ms-appwindow/store-1920x1080-result.png` | 1920×1080 | S+ 등급 두뇌 리포트 |
| 4 | `store-assets/ms-appwindow/store-1080x1920-home.png` | 1080×1920(세로) | 폰 비율 홈 — 세로 스크린샷 허용 시 |
| 5 | `store-assets/ms-appwindow/store-1080x1920-play.png` | 1080×1920 | 폰 비율 인게임 |
| 6 | `store-assets/ms-appwindow/store-1080x1920-result.png` | 1080×1920 | 폰 비율 결과 |

- 최소 규격만 지키고 싶으면 `store-assets/ms-appwindow/store-1366x768-*.png` 3장을 써도 된다.
- `store-assets/ms_store_1920x1080_*.png`(타이틀·폰 목업 합성본)은 앱인토스·홍보용으로 만든 것이다.
  마이크로소프트 가이드가 스크린샷에 마케팅 문구를 넣지 말라고 하므로 **스토어에는 위 원본을 쓰는 편이 안전**하다.
- 캡션(200자 이내) 예: `60초 동안 4개 스테이지 — 순발력·집중력·기억력·계산력`

### 6-2. 스토어 로고 (PNG · 50MB 이하)

| 파일 | 규격 | 용도 |
| --- | --- | --- |
| `store-assets/ms-icons/ms_logo_300x300.png` | 300×300 | 1:1 앱 타일 아이콘(강력 권장) |
| `store-assets/ms-icons/ms_logo_150x150.png` | 150×150 | 스토어 목록 보조 |
| `store-assets/ms-icons/ms_logo_71x71.png` | 71×71 | 작은 목록 |
| `store-assets/ms-icons/ms_logo_44x44.png` | 44×44 | 초소형 |
| `store-assets/ms-icons/ms_tile_310x150.png` | 310×150 | 와이드 타일(브랜드+부제) |

### 6-3. 다시 만들기

```bash
cd projects/toss-brain-challenge
python3 tools/make_pwa_icons.py                 # manifest 아이콘(192/512/maskable)
python3 tools/capture_store_wide.py             # 스크린샷 3해상도(1920×1080·1366×768·1080×1920)
python3 store-assets/render_ms_icons.py         # 스토어 로고·와이드 타일
python3 store-assets/render_previews.py ms_store # 합성 스크린샷
```

---

## 7. 개인정보 처리방침

- URL: **https://mspetter0.github.io/tossgame/privacy.html** (배포됨, HTTP 200 확인)
- 원본: `public/privacy.html`
- 요지: 회원가입·로그인 없음, 개인정보 수집 없음, 게임 기록(최고점·연속일·쉴드·사운드 설정)은 기기 저장소에만,
  제3자 제공·처리 위탁 없음, 웹·스토어 버전은 광고·분석 도구 없음, 아동 정보 수집 없음, 기록 삭제 방법 안내.
- 영문 요약(English summary)을 페이지 하단에 함께 넣어 두었다(해외 심사 대응).
- 문의처는 "각 배포처 제품 페이지의 지원 항목"으로 안내하고 있다. 3-3에서 정한 이메일을 스토어 지원 연락처에 넣으면 된다.

---

## 8. 배포·검증 결과 (2026-12-05)

### 8-1. 배포

| 항목 | 값 |
| --- | --- |
| 소스(main) | `622e72d`(PWA 구성) → `5c8f87e`(서비스 워커 인라인 등록·narrow 스크린샷) → `430628b`(이 문서) |
| 배포(gh-pages) | `dist/` 강제 푸시, Pages `status: built` |
| 라이브 | https://mspetter0.github.io/tossgame/ |

### 8-2. PWA 요건 검증 — `python3 tools/verify_pwa.py https://mspetter0.github.io/tossgame/`

**28/28 PASS** (콘솔 에러 0)

| 검증 | 결과 |
| --- | --- |
| manifest.webmanifest | HTTP 200 · `application/manifest+json` |
| 필수 필드(name·short_name·start_url·scope·display·theme·background·icons) | 모두 있음 |
| start_url · scope · display | `./` · `./` · `standalone` |
| 아이콘 192/512 (+maskable 2종) | 4종 모두 HTTP 200 |
| 스크린샷 6장(가로 3·세로 3) | 모두 HTTP 200 |
| sw.js | HTTP 200 |
| 서비스 워커 | `activated`, scope `https://mspetter0.github.io/tossgame/` |
| 프리캐시 | 10개 자산(해시 JS/CSS/폰트 포함) |
| 오프라인 | 네트워크 끊고 새로고침해도 홈 화면 렌더 |
| 데스크톱 창 | 1366×768에서 앱이 중앙 460×712 둥근 창으로 표시 |

### 8-3. 빌드 호환

| 명령 | 결과 |
| --- | --- |
| `npm run build` | 정상 (tsc --noEmit + vite build, JS 115KB + vendor 141KB) |
| `npx ait build` | 정상 — `brain-pulse-60.ait` **1,303,470B** (앱인토스 한도 100MB) |

> `.ait`가 기존 242KB에서 1.3MB로 늘었다. 늘어난 부분은 스토어용 아이콘·스크린샷이고, 앱인토스 한도에는 문제없다.

---

## 9. 제출 후 · 자주 막히는 곳

### 9-1. 심사

- 제출 후 보통 **24~48시간** 안에 인증 결과가 온다.
- 반려되면 사유가 "인증 노트" 형태로 오고, 고친 뒤 다시 제출하면 된다(제출 1회당 번들 1개).

### 9-2. 자주 막히는 곳

| 증상 | 원인 / 해결 |
| --- | --- |
| `This package's manifest uses a display name that you have not reserved` | PWABuilder의 **App name ≠ Partner Center 예약 이름**. 이름을 똑같이 맞춰 다시 생성 |
| 패키지 업로드 거부(Package ID 불일치) | `4135CF60.60`이 아니라 `4135CF60.BrainPulse60` 같은 값이 들어갔는지 확인 |
| `runFullTrust` 제한 기능 경고 | PWA 패키지의 정상 경고. 무시 가능 |
| 스크린샷 업로드 거부 | PNG인지, 1366×768 이상인지 확인(JPG는 거부) |
| 설치 후 흰 화면 | 그 PC에 Microsoft Edge(WebView2)가 없거나 오래된 경우. Windows 업데이트 후 재시도 |
| PWABuilder가 zip을 안 준다 | 2-3항. 서비스 장애이므로 시간을 두고 재시도(옵션 파일로 직접 호출 가능) |
| 오프라인에서 안 열린다 | 첫 실행을 온라인에서 한 번 해야 서비스 워커가 캐시를 채운다 |

### 9-3. 스토어에 올린 뒤 할 수 있는 일

- 스토어 제품 URL(`https://apps.microsoft.com/detail/9NJ0B15NT5BV`)이 생기면, **앱인토스 콘솔의 '등급 정보'**에 그 URL을 넣는 경로를 쓸 수 있다.
  (`TOSS_LAUNCH_GUIDE.md` 2-B — 게관위 심의 3만원을 아끼는 경로. 단, 앱인토스가 Microsoft Store URL을 인정하는지는 등록 화면에서 확인 필요.)

---

## 10. 참고 링크

- Microsoft Store 개인 개발자 무료 등록: https://storedeveloper.microsoft.com
- 계정 만들기(Learn): https://learn.microsoft.com/windows/apps/publish/partner-center/open-a-developer-account
- MSIX/PWA 제출 시작: https://learn.microsoft.com/windows/apps/publish/get-started
- 스토어 목록 필드: https://learn.microsoft.com/windows/apps/publish/publish-your-app/msix/add-and-edit-store-listing-info
- 스크린샷·이미지 규격: https://learn.microsoft.com/windows/apps/publish/publish-your-app/msix/screenshots-and-images
- PWABuilder Windows 패키징 도움말: https://github.com/pwa-builder/pwabuilder/blob/main/docs/builder/faq.md
- PWABuilder 사이트: https://www.pwabuilder.com

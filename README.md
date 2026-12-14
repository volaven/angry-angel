# 합격하시든가, 쓰레기로 남으시든가

성인 공무원 수험생용 독립 웹앱. 프로젝트 상태: **구현·콘텐츠 검수 진행 중**.
원본 매쓰히어로즈 프로젝트는 수정하지 않으며 저장 키는 `siyeon-exam.v1`이다.

## 모바일 앱과 캐릭터 선택

시작 화면의 **시연** 또는 **해린**을 누른 뒤 문제 풀기로 입장한다. 학습 메뉴의 **캐릭터 선택**에서도 동료를 바꿀 수 있다. 기존 사용자의 선택 의상·오답·답안·호감도는 유지된다. 해린에게는 별도의 해금 조건이 없다.

시연의 [평상복](reports/mobile-rig/entry-casual.png)과 [라텍스 에어로빅 체육복](reports/mobile-rig/entry-aerobics.png)은 캐릭터 선택 첫 쪽에서 바로 입을 수 있다. 둘째 쪽의 한복과 영국식 제복은 각각 호감도 30점과 60점에 열린다. 해린은 반바지와 반스타킹을 착용하고 [9급 공무원 국어 수험서](reports/mobile-rig/study-offline.png)를 든다.

- [Android 8 이상용 오프라인 APK 빌드](android/README.md) · [검증 보고서](reports/mobile-rig/README.md)
- [시연의 SVG와 모델](assets/siyeon-live2d/README.md) · [해린의 원화와 모델](assets/haerin/README.md) · [모델 제작 절차](scripts/cubism-export/README.md)
- 개발 서버에서 [표정과 몸짓 미리보기](http://127.0.0.1:4176/previews/siyeon-rig/?actor=haerin&pose=question)를 열면 학습 기록을 변경하지 않고 각 표정과 동작을 확인할 수 있다. 이 미리보기는 설치 패키지에서 제외된다.

## 실행

```powershell
npm ci
npm run dev
```

개발 화면: http://127.0.0.1:4176

```powershell
npm run build
npx vite preview --host 127.0.0.1 --port 4180 --strictPort
```

오프라인 설치를 포함한 빌드 화면: http://127.0.0.1:4180
첫 온라인 방문에서 서비스워커 설치가 완료되어야 오프라인으로 사용할 수 있다.
`dist`는 HTTP/HTTPS 정적 서버에 배포한다. 파일을 더블클릭하는 `file://` 방식은 지원하지 않는다.

## 현재 제공 범위

- 2024 가형·2025 나형 일반행정 5과목 200문항 원문/정답 연결.
- 국어·영어 80문항은 해설과 보기별 설명을 추가하여 출제 가능.
- 한국사·행정법총론·행정학개론 120문항은 검수 대기이며 출제하지 않는다.
- 모의고사 흐름·답안 수정·시간 제한·일괄 채점은 구현했고 합성 테스트로 검증했다. 연도별 100문항 검수가 끝날 때까지 실제 기출 모의고사 시작은 잠긴다.
- 과목 학습, 오답 보관소, 일일 과제, 이어하기, 독설/순화 텍스트, 빠른 응답 감지, 호감도와 의상 해금.
- 기본 표정 8종과 보상 의상 4종. 앱용 WebP와 얼굴·손·실루엣 기준점 등록.
- 2026-10-30 요청에 따라 음성 재생·음성 조작을 제거했다. 기존 음성 원본은 보존하지만 배포 빌드·오프라인 캐시에서는 제외한다.

## 출처와 검수

첨부 ZIP의 2025 PDF와 2024 HWP를 보존했다. 2024 PDF와 최종정답은 공개 문서 사본을 확보하고 공식 게시물 메타데이터와 비교했다. 공식 서버의 첨부 직접 다운로드가 실패했으므로 **파일 크기 일치가 공식 원본의 암호학적 동일성 증명은 아니다.**

`sources/official-provenance.json`, `sources/mirror-provenance.json`, `reports/content-status.json`을 함께 확인한다. 답을 모델 추론으로 정하지 않고 최종정답 문서에서 읽었다. 해설은 별도 작성했다. 법령 해설과 시험 이후 개정 여부 확인은 남아 있다.

문제은행 재생성 시 `scripts/build_bank.py` 후 `scripts/review_english_2025.py`, `scripts/review_english_2024.py`, `scripts/review_korean_2024.py`, `scripts/apply_reviews.py` 순으로 실행한다. 2025 국어 해설은 `sources/explanations.json`에 보존되어 있다.

## 푸시 서버

Node 22 이상이 필요하다. 개발 중에는 별도 터미널에서 `cd server; npm ci; node index.mjs`를 실행한다. Vite는 `/push-api`를 4186 포트로 전달한다.

VAPID 키 생성:

```powershell
cd server
npx web-push generate-vapid-keys --json
```

키를 프로젝트 루트 `.env`에 설정한다(`.env.example` 참고). 비밀키는 브라우저 코드에 넣지 않는다.

```powershell
docker compose up --build -d
```

운영에서는 HTTPS 서버의 `/push-api/`를 `127.0.0.1:4186`으로 프록시하고 나머지는 `dist`를 제공한다. SQLite는 Docker 볼륨에 보관된다. 실제 VAPID 발송·휴대전화 수신·Docker 실행은 검증하지 않았다. 로컬 HTTP API와 예약 계산만 검증했다.

## 검증

```powershell
npm test
node --test server/scheduler.test.mjs
node scripts/server-audit.mjs
npm run test:ui
npm run test:flow
node scripts/offline-audit.mjs
```

UI 검사는 설치된 Edge를 사용한다. 개발 서버 4176, 빌드 서버 4180, 푸시 서버 4186을 먼저 실행한다. 스크린샷은 `reports/screens`에 저장된다. 실제 휴대전화 시험은 별도로 필요하다.

위 웹 버전의 검사 내역과 현재 Android 설치본의 검증 결과는 구분해 기록한다.


## 화면 이관 (2026-10-30)

시작 → 학습 메뉴 → 과목/연도/복습 → 문제 → 수동 다음 → 결과 흐름을 분리했다.
화면 계약은 `src/ui-contract.ts`, 메뉴 복원은 `src/navigation.ts`, 보기 입력은 `src/activity-input.ts`, 문항 표현은 `src/presentation.ts`에서 관리한다.
학습 저장 키 `siyeon-exam.v1`은 그대로 사용하고 메뉴 위치만 `siyeon-exam.ui.v1`에 별도로 보관한다.
가로 화면은 문제 70% / 시연 30%, 휴대전화 세로는 단일 열이다. 실전 모의고사 종료 시각은 일시정지해도 바뀌지 않는다.

80문항의 원본 문제은행은 수정하지 않고 `src/question-presentations.json`으로 표시용 지시문·본문·답 카드·자료를 보정한다.
자료 생성은 `.venv/Scripts/python.exe scripts/build-presentations.py`, 원문 연결 검사는 `scripts/presentation-source-audit.py`를 실행한다.
기존 한국사·법·행정학 120문항과 모의고사 시작은 계속 잠겨 있다.

검증 보고서와 화면별 대응표: [reports/ui-migration.md](reports/ui-migration.md).
전후 캡처: [reports/ui-v2/index.html](reports/ui-v2/index.html).
12개 규격의 DOM 측정은 `reports/ui-contract-audit.json`, 오프라인 확인은 `reports/offline-audit.json`에 기록한다.
실제 휴대전화/태블릿 검증과 전체 문항의 사람에 의한 교정은 별도 남아 있다.

## 스크롤 없는 화면과 이미지 UI (2026-11-02)

앱 내부는 고정 화면과 페이지 이동으로 구성한다. 문제의 **지문 / 답안 / 해설 / 자료**를 전환하며 긴 내용은 이전·다음 쪽으로 읽는다. 긴 보기의 마지막 조각에서 답을 선택할 수 있다. 모의고사에는 문항 이동 탭을 추가하고 제출 전 해설은 잠근다.

큰 자료는 전체 보기와 확대 구역 페이지를 제공한다. 외부 PDF는 별도 문서다. 페이지 분할 시 실제 글꼴과 소수점 너비를 측정하고 밑줄·시·대화·공백을 보존한다. 회전·재실행 시 문항과 읽던 내용 위치를 복구하며 기존 학습 기록과 음성 제거 상태를 유지한다.

서고 배경, 메뉴 그림 4종, 문서 프레임, 대화 프레임, 버튼의 **8종 이미지**를 사용한다. 원본은 `assets/ui-v3`, 앱용 파일은 `public/ui-v3`에 있다. 최초 버튼 원본은 보존하고 여백을 고친 v2만 배포한다.

- 현재 검증 보고서: [reports/paged-ui.md](reports/paged-ui.md)
- 전후 캡처: [reports/ui-v3/index.html](reports/ui-v3/index.html)
- 화면·내용 검사: `npm run test:ui`
- 흐름·회전·확대·복원 검사: `npm run test:flow`
- 오프라인 검사: `node scripts/offline-audit.mjs` (완성 빌드 서버 4180 필요)

이전 v2 보고서는 과거 상태의 기록이다. 실제 모바일 기기의 터치와 브라우저 도구막대는 별도 검증이 필요하다. 검수 대기 120문항은 여전히 잠겨 있다.


## 가로 전용·큰 학습 글씨·과목 판타지 카드 (2026-11-02 v4)

모든 앱 화면은 가로 전용이다. 세로·정사각 화면에는 기기 회전 안내를 표시한다. 앱 입력·연출·읽기 시간은 멈추고, 가로 복귀 시 같은 문항과 읽던 위치로 돌아온다. 모의고사는 실제 종료 시각을 유지하고 안내에도 남은 시간을 표시한다.

문제 본문·보기·해설은 화면 높이 600px 이하 20px, 601~900px 24px, 901px 이상 28px이다. 지시문은 각각 24/30/36px이며 넘치는 내용은 페이지로 나눈다. 상단 試와 시연의 시험관리실은 제거했고 설치 앱 짧은 이름은 합격하시든가다.

국어·영어·한국사·행정법총론은 내장 이미지 생성 도구로 제작한 판타지 배경 카드를 사용한다. 과목명과 잠금 이유는 실제 텍스트다. 행정학개론과 기존 콘텐츠 잠금은 유지한다. PNG 원본·프롬프트·생성 목록은 assets/ui-v4, 배포 WebP는 public/ui-v4에 보관한다.

- 현재 검증: [reports/landscape-ui.md](reports/landscape-ui.md)
- 전후 화면: [reports/ui-v4/index.html](reports/ui-v4/index.html)
- npm test / npm run test:ui / npm run test:flow
- 오프라인: npx tsx scripts/landscape-offline-audit.mjs (빌드 서버 4180)
- 보고서 갱신: node scripts/landscape-report.mjs

v2/v3 보고서는 해당 시점의 증거다. 이번 v4의 세로 화면 검증 대상은 회전 안내이며, 실제 기기 터치·설치 방향 적용은 별도 검증이 필요하다.

## 2026-11-03 큰 조작부·2D 시연

큰 학습 글씨, 고정 조작줄, 독립 머리·팔·눈 깜빡임을 적용했습니다. [검증 보고서](reports/GAME-UI-V5.md)와 [디자인 기준](DESIGN.md)을 참고하세요. 기존 음성 제거와 콘텐츠 잠금은 유지합니다.

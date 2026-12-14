# 두 캐릭터와 모바일 앱 검증

2026년 12월 14일 · 웹 빌드 `63dd180c32b2` · [Android 설치본 검증](android/README.md)

## 사용 방법

시작 화면에서 두 초상 중 하나를 누르고 문제를 푼다. 시연은 엄격한 시험 감독관이고, 해린은 작년 시험을 겪은 동료 수험생이다. 캐릭터를 바꾸어도 호감도와 진행 중인 문제를 공유한다. 기존 저장에 선택 정보가 없으면 시연으로 시작한다. 해린으로 바꾸어도 시연의 선택 의상은 저장된다.

[Android 시작 화면](android/entry.webp) · [캐릭터 선택](characters.png) · [문제](android/play.webp) · [오답](android/reaction.webp) · [정답](correct.png) · [해린 확대](haerin-grin.png)

## 추가 의상

[캐릭터 선택 첫 쪽](outfits-casual.png)에서 시연의 [평상복](entry-casual.png)과 [라텍스 에어로빅 체육복](entry-aerobics.png)을 호감도 0점으로 선택했다. 두 의상 모두 네트워크를 끊고 다시 불러온 뒤 선택 표시와 시작 화면의 모델을 확인했다. 두 번째 쪽에서 이전 보상 의상 두 벌의 잠금도 확인했다.

[평상복 대기](casual-idle.png) · [평상복 수줍음](casual-blush.png) · [체육복 대기](aerobics-idle.png) · [체육복 수줍음](aerobics-blush.png) · [해린의 수험서](study-offline.png)

## 검사 결과

| 환경 | 확인한 내용 |
| --- | --- |
| Android 15 에뮬레이터 | 개발 서명 APK의 자산 411개를 대조했다. [평상복](android/casual-play.webp)과 [체육복](android/aerobics-play.webp)으로 각각 앱을 다시 열어 선택 의상과 기존 답안 3개를 확인했다. 해린으로 바꿔 4번째 답을 선택한 뒤 다시 열어 기록을 확인했다. |
| Edge 159 | [독립 세션에서 검증](browser.json)했다. 시연의 16개 모습과 해린의 8개 모습, 정지·재생·확대·본 표시와 동작 줄이기, 미리보기의 저장 0건을 확인했다. |
| 오프라인 | 서비스 워커 등록 뒤 네트워크를 끊고 새로고침했다. 시연에서 해린으로 전환한 뒤 재실행하고 세 번 연속 오답과 정답을 입력했다. 답안 4개와 실행 ID가 유지됐다. [한숨](sigh.png) · [경멸](contempt.png) · [외면](ignore.png) |
| 입력 및 복구 | 단위 검사 20개, 탭 왕복 20회, 회전 중 일시정지, 정답 보상 중복 방지, 모의고사 만료, 복습 재등록을 검사했다. 출제 가능 80문항과 검수 대기 120문항이 유지됐다. |
| 시작 화면 | 568×320, 667×375, 844×390, 915×364, 1024×768, 1440×900에서 캐릭터 전환·설정·문제 풀기 버튼이 화면 안에 있는지 확인했다. |
| 렌더러 | WASM 요청을 막고 부위별 대체 동작을 확인했다. 다음에는 모든 리그 자산을 차단하고 정적 대체 이미지를 확인했다. |
| 모델 변환 | [시연](../../assets/siyeon-live2d/cubism/validation.json)과 [해린](../../assets/haerin/cubism/validation.json)의 CMO3 및 MOC3를 Ayatsuri2D로 다시 읽었다. 검사한 정점의 최대 오차는 0px였다. 각각 1,800프레임과 2,595프레임의 WASM 반복 계산에서 선형 메모리 크기가 유지됐다. |
| 원화 | 레이어 PSD를 두 개의 판독기로 검사했다. 시연은 67개 레이어에 SVG 55개, 해린은 25개 레이어에 SVG 25개를 사용한다. [시연의 축](joints-on.png) · [해린의 축](haerin-bones.png) |

처음 로딩하는 동안 부위별 이미지가 고해상도 모델로 한 차례 교체될 수 있다. 동작 줄이기 검사는 이 차이를 동작 재생으로 오인하지 않도록 동일한 렌더러가 준비된 뒤 프레임을 비교한다.

**남은 검증**은 실물 단말기의 장시간 발열과 터치, 공식 Live2D Cubism Editor 및 Core에서의 호환성이다. 독립 도구로 제작한 편집 파일을 직접 고칠 때는 PSD와 모델 원본을 별도로 보관한다. Android 개발 서명 APK는 스토어 배포본이 아니다. Android 앱은 기기에 별도 저장하며 웹 푸시는 웹에서만 제공한다.

## 다시 실행

저장소 루트에서 `npm ci`, `npm run build`를 실행한다. 개발 서버 4176과 빌드 서버 4180을 열고 Edge가 설치된 PC에서 다음을 실행한다.

```powershell
npm test
npm run test:flow
npm run test:rig
```

일반 빌드에는 저장소의 모델과 WASM을 그대로 사용한다. 원화나 동작을 변경할 때는 다음 순서로 출력한다. 원본을 덮어쓸 수 있으니 편집본을 별도 보관한다.

```powershell
npm ci --prefix scripts/cubism-source
npm --prefix scripts/cubism-source run build
npm --prefix scripts/cubism-source run verify
node scripts/cubism-source/vectorize.mjs
npm --prefix scripts/cubism-source run build:outfits
npm --prefix scripts/cubism-source run verify:outfits
npm --prefix scripts/cubism-source run build:haerin
npm --prefix scripts/cubism-source run verify:haerin
node --import tsx scripts/siyeon-motions.mjs
node --import tsx scripts/siyeon-motions.mjs --haerin
```

이후 [모델 내보내기](../../scripts/cubism-export/README.md) 지침에 따라 두 모델을 만든 다음 `npm run art:runtime`과 `npm run build`를 실행한다. 앱은 원본 아틀라스의 아래쪽 빈 영역을 제거해 전송하고 UV 비율을 보정한다. GPU 한도와 기기 메모리에 따라 축소본을 사용한다. [재생기 소스 및 고지](../../scripts/cubism-wasm/README.md)도 저장소에 포함했다.

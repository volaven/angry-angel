# 시연 편집 원본

[지정한 3a9a513 커밋](https://github.com/volaven/angry-angel/commit/3a9a51396ef904f72899bd400eab1ce732733e6d)의 시연 캐릭터 원화를 사용했다. 원본 해시와 레이어 위치는 [parts.json](psd/parts.json), 부위별 기준점과 SVG 체크섬은 [manifest.json](svg/manifest.json)에 있다.

- [편집용 Siyeon.cmo3](cubism/Siyeon.cmo3)에는 아트메시 67개와 회전 디포머 11개가 있다. 몸통 아래 다섯 의상의 목과 팔를 연결했다. 눈꺼풀은 고개의 방향을 따라가고, 호흡과 머리카락 끝은 메시의 정점을 움직인다.
- [재생용 Siyeon.model3.json](cubism/Siyeon.model3.json)은 같은 폴더의 MOC3, PNG, 표정 16개, 동작 8개를 참조한다. 옮길 때 폴더 구조를 유지한다.
- [SVG 55개](svg/)에는 픽셀을 내장하지 않았다. 동일한 부위가 여러 자세에서 쓰이면 하나의 파일을 공유한다. 색과 선을 바꿀 때 해당 SVG를 편집한다.
- [Siyeon_vector.psd](psd/Siyeon_vector.psd)는 SVG를 1024×1536 레이어로 다시 조립한 모델 입력 파일이다. [Siyeon_import.psd](psd/Siyeon_import.psd)는 벡터화 전 그림이다. [PSD 사용 안내](psd/README.md)에서 눈꺼풀의 방향을 확인할 수 있다.

## 평상복과 라텍스 에어로빅 체육복

기본 사서복과 같은 은발과 책, 팔짱을 유지한다. 아래 원화는 원본 PSD의 기본 자세를 참고해 이미지 생성 도구로 만들었다. 평상복은 가디건과 청바지, 체육복은 청록색 라텍스에 레깅스와 레그워머를 조합했다.

| 원화 | 제작 지시문 |
| --- | --- |
| [평상복](art/casual.png) | [평상복 프롬프트](art/casual.txt) |
| [체육복](art/aerobics.png) | [체육복 프롬프트](art/aerobics.txt) |
| [수줍음과 눈 깜빡임](art/expression.png) | [표정 프롬프트](art/expression.txt) |

두 의상은 책을 안은 자세에 맞춰 앞팔을 팔꿈치 기준 ±3도, 고개를 목 기준 ±4도로 움직인다. 의상별로 대기·수줍음의 얼굴 두 개를 사용하고, 문제와 채점의 동작은 공통 모션으로 재생한다. 두 자세에서 같은 앞팔과 눈꺼풀 SVG를 쓴다. 원본 가져오기용 PSD와 기존 12개 자세의 순서를 유지했다.

프로젝트 루트에서 두 의상의 등록을 갱신할 때는 다음 명령을 사용한다. 기본 의상부터 전체를 다시 만들 때는 첫 번째 명령에서 build:outfits 대신 build:siyeon을 사용한다.

```powershell
npm --prefix scripts/cubism-source run build:outfits
node --import tsx scripts/siyeon-motions.mjs
npm --prefix scripts/cubism-source run verify:outfits
```

모델을 다시 내보낸 뒤 앱용 텍스처를 갱신한다. PSD는 작업 전에 별도 복사한다.

## 자세 및 움직임

`ParamPose`는 0부터 대기, 질문, 한숨, 경멸, 외면, 정답, 격려, 수줍음 순이다. 8·9는 한복, 10·11은 영국식 제복의 대기와 수줍음이다. 12·13은 평상복, 14·15는 체육복의 대기와 수줍음이다. 중간 숫자를 보간하면 다른 표정이 비칠 수 있어 정수로 전환한다. 예를 들어 `correct.exp3.json`을 선택한 뒤 `correct.motion3.json`을 재생한다. 대기 동작은 16초 주기로 호흡과 눈 깜빡임을 반복한다.

| 파라미터 | 대상 |
| --- | --- |
| ParamBodyAngleZ, ParamBreath | 몸통 회전과 호흡 |
| ParamAngleZ, ParamAngleY | 목 기울기와 고개 높이 |
| ParamArm, ParamHairFront | 앞팔 회전과 머리카락의 후행 동작 |
| ParamEyeLOpen, ParamEyeROpen | 배우 기준 좌우 눈 열림. 1이 뜬 눈 |

[모델 검사 결과](cubism/validation.json)는 [Ayatsuri2D](https://github.com/Ayatsuri2D/ayatsuri_2d)로 작성하고 다시 읽은 결과다. 공식 Cubism Editor 및 Core에서 직접 확인하지 않았다. 편집 전에 복사본을 만들고 호환성 문제가 있으면 레이어 PSD를 사용한다.

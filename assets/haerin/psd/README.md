# 해린 원화와 파츠

`Haerin_vector.psd`는 1024×1536 RGBA 8비트의 편집용 파일이다. 각 레이어는 `../svg`의 패스형 SVG를 렌더링한 픽셀로, Cubism에서 움직이는 영역을 분리하기 위한 구조다. 원본 PNG는 `../art`에 있다.

- 뒤부터 `default_Tail`(묶은 머리), `default_Body`(몸과 책), `default_Arm`(연필과 손, 팔)을 공통으로 쓴다.
- `Pose_idle`부터 `Pose_blush`까지 8개 그룹 중 한 그룹만 켠다. 기본값은 `Pose_idle`이다. 머리는 아랫입술, 시선, 눈썹, 홍조를 포함하는 표정 단위로 전환한다.
- `_LidR`는 배우의 오른눈(화면 왼쪽), `_LidL`는 배우의 왼눈(화면 오른쪽)이다. 눈을 감은 `sigh`에는 별도 눈꺼풀이 없다. 나머지는 눈을 감을 때 해당 파츠 불투명도를 올린다.
- SVG는 25개이며 `../svg/manifest.json`의 `asset`과 파일 이름이 같다. `rect`와 회전 기준점은 좌상단 원점 512×768 단위다. PSD 좌표는 두 배로 계산한다. `shoulder`는 기존 캐릭터 호환 키로, 해린은 실제로 소매와 몸이 겹치는 팔꿈치를 축으로 삼았다.

## 재생성

프로젝트 루트와 `scripts/cubism-source`에서 각각 의존성을 설치한 뒤 루트에서 실행한다.

```sh
npm --prefix scripts/cubism-source run build:haerin
npm --prefix scripts/cubism-source run verify:haerin
```

원본 세 장(기존 전신, 수험서와 반바지 전신, 표정 시트)에서 파츠별 좌표를 지정하고 얼굴을 눈과 코 기준으로 맞추는 코드는 `scripts/cubism-source/haerin.mjs`에 있다. 이 과정은 PSD와 SVG, 앱용 WebP를 갱신한다. Cubism 모델과 아틀라스는 그 다음 단계에서 다시 내보낸다. 한 장의 원화에서 분리해 가려진 면이 적으므로 고개와 팔을 크게 움직일 때는 접합부를 확인해야 한다.

검사 코드는 두 PSD 판독기의 RGBA 해시, 기본 표시 상태, SVG 및 WebP 25쌍의 해시와 크기, 전신 8장을 확인한다. 재생성 후 `scripts/cubism-source/_qa/haerin-review.png`에서 눈을 뜬 모습과 감은 모습을 대조할 수 있다.

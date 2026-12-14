# 시연과 해린의 편집용 모델과 재생용 모델

## 해린

[해린의 모델 폴더](../../assets/haerin/cubism/)는 시연과 독립적입니다. [해린 전용 PSD](../../assets/haerin/psd/Haerin_vector.psd)와 [기준점](../../assets/haerin/svg/manifest.json)을 사용합니다. 아래의 재현 준비를 마친 뒤 모델을 다시 생성하거나 검증할 때 다음 명령을 사용하세요.

```sh
cargo run --locked --manifest-path scripts/cubism-export/Cargo.toml -- --haerin
cargo run --locked --manifest-path scripts/cubism-export/Cargo.toml -- --haerin --verify
node scripts/cubism-export/verify-haerin.mjs
```

해린은 기본 자세 8개와 의상 1개를 가지고 있습니다. 공통 레이어 3개와 머리 8개, 눈꺼풀 14개를 합쳐 아트메시 25개입니다. 몸통에서 팔과 목이 나뉘고, 목에서 포니테일 회전축이 한 번 더 나뉩니다. 묶은 머리가 고개를 따라가되 머리끈을 중심으로 회전을 일부 상쇄하면서 끝이 늦게 흔들리도록 `ParamHairFront`와 `ParamAngleZ`를 연결했습니다.

시연과 같은 9개 파라미터를 사용합니다. 해린의 `ParamPose`는 0~7이며, 목은 최대 ±4도, 연필을 쥔 팔은 최대 ±3도 움직입니다. [WASM 검증](verify-haerin.mjs)은 앱에서 사용하는 같은 모듈을 불러와 8개 표정과 개별 눈꺼풀, 포니테일의 독립 회전, 전체 동작 키, 1,800프레임 연속 재생 중 메모리 변화 여부를 확인합니다.

## 시연

[시연의 모델 폴더](../../assets/siyeon-live2d/cubism/)에 있는 파일은 같은 리그를 공유합니다.

- `Siyeon.cmo3`에 아트메시 67개, 회전 디포머 11개, 파라미터별 키폼을 기록했습니다.
- `Siyeon.model3.json`은 `Siyeon.moc3`, 4096×4096 PNG 아틀라스, 표정 16개, 동작 8개를 참조합니다. 재생용 파일을 옮길 때는 상대 경로를 유지하세요.
- [벡터 원본](../../assets/siyeon-live2d/svg/)에서 출력한 [레이어 PSD](../../assets/siyeon-live2d/psd/Siyeon_vector.psd)로 편집용 모델을 만듭니다. 메시 위에 입히는 텍스처는 픽셀 이미지입니다. 선이나 색을 고칠 때는 SVG 원본을 사용하세요.

## 움직임 조정

몸통 회전축 아래에 의상별 목과 어깨를 연결했습니다. 눈꺼풀과 머리는 같은 목 축을 따릅니다. 숨을 들이마시면 몸통 윗부분과 목, 어깨가 함께 올라갑니다. 머리카락은 얼굴 아래쪽 메시의 꼭짓점만 움직입니다. 1024×1536 원본의 중심은 (512, 768)이며 모델 좌표 1단위는 1536px입니다.

| 파라미터 | 범위 | 동작 |
| --- | --- | --- |
| ParamPose | 0~15 정수 | 자세와 의상을 함께 선택 |
| ParamAngleZ | ±30도 | 목을 좌우로 기울임. 일상복과 에어로빅복은 최대 ±4도 |
| ParamAngleY | ±30 | 양수일 때 고개를 들어 올림. 원본 기준 최대 12px, 일상복과 에어로빅복은 최대 4.8px |
| ParamBodyAngleZ | ±10도 | 몸통과 모든 자식 축을 함께 회전 |
| ParamArm | ±1 | 어깨를 중심으로 팔을 최대 ±12도 회전. 일상복과 에어로빅복은 최대 ±3도 |
| ParamBreath | 0~1 | 들숨에 따라 상체를 최대 5px 높임 |
| ParamHairFront | ±1 | 머리카락 끝을 좌우로 최대 8px 움직임 |
| ParamEyeLOpen, ParamEyeROpen | 0~1 | 인물 기준 좌우 눈을 독립적으로 감고 뜸 |

한숨 자세는 처음부터 눈을 감은 원화입니다. 이 자세에는 눈꺼풀 레이어가 없습니다. `ParamPose`는 [목록](../../assets/siyeon-live2d/cubism/validation.json)의 순서대로 선택합니다. 표정 파일로 즉시 덮어써야 다른 자세가 중간에 비치지 않습니다. 자세와 동작은 별개입니다. 예를 들어 `blush.exp3.json`으로 자세를 설정하고 `blush.motion3.json`으로 동작을 재생합니다.

기존 자세 번호 0~11은 그대로 유지합니다. 일상복은 `casual-idle`(12)과 `casual-blush`(13), 에어로빅복은 `aerobics-idle`(14)과 `aerobics-blush`(15)입니다. 각 의상은 몸통 레이어 하나를 공유하며, 두 자세에 각각 팔과 머리, 좌우 눈꺼풀 레이어가 있습니다. 목과 어깨의 회전축은 해당 의상의 `-idle` 자세에서 가져옵니다.

## 재현

저장소 루트에서 실행합니다. Rust 2024 에디션을 지원하는 Cargo와 [Ayatsuri2D](https://github.com/Ayatsuri2D/ayatsuri_2d/tree/8e2f6b12c3c6225f16f3dc6d6d40d7e59c490c25)의 MIT 라이선스 `core`, `format`, `import` 크레이트를 사용합니다. 전체 편집기를 설치하지 않아도 됩니다.

```sh
git clone https://github.com/Ayatsuri2D/ayatsuri_2d.git ../.siyeon-ayatsuri
git -C ../.siyeon-ayatsuri checkout --detach 8e2f6b12c3c6225f16f3dc6d6d40d7e59c490c25
cargo run --locked --manifest-path scripts/cubism-export/Cargo.toml -- --verify
```

`--verify`는 이미 출력된 모델을 다시 읽고 검증 보고서만 갱신합니다. 다음 명령은 모델을 다시 출력하므로 수작업으로 고친 사본은 다른 곳에 보관하세요. 표정과 동작 파일은 이미 포함되어 있습니다. [동작 곡선](../../src/siyeon-motion.ts)을 변경한 경우에만 호환되는 Node에서 `node --experimental-strip-types scripts/siyeon-motions.mjs`를 먼저 실행합니다.

```sh
cargo run --locked --manifest-path scripts/cubism-export/Cargo.toml
```

다른 PSD를 사용하려면 명령 끝에 `-- assets/siyeon-live2d/psd/Siyeon_import.psd`처럼 경로를 붙입니다. 레이어 명칭과 캔버스 크기는 동일해야 합니다. 목과 어깨의 축 위치는 [SVG 매니페스트](../../assets/siyeon-live2d/svg/manifest.json)의 512×768 기준 좌표입니다.

## 검증 범위

CMO3를 다시 읽어 아틀라스를 구성한 후 MOC3를 출력합니다. 두 포맷 모두 Ayatsuri로 다시 읽어 16개 자세와 양쪽 눈, 개별 회전축 및 메시 변형의 최솟값과 최댓값을 검사합니다. UV 영역별로 PSD 원본과 아틀라스의 알파 및 색 성분을 비교하고 표정 번호와 동작 키의 시간, 파라미터 범위를 확인합니다. [자동 검증 결과](../../assets/siyeon-live2d/cubism/validation.json)에 최대 오차를 기록합니다.

공식 Live2D Cubism Editor와 Cubism Core에서 직접 연 파일의 결과는 검증하지 않았습니다. 제작에 사용한 공개 구현과 공식 도구 간 호환성은 별도 확인이 필요합니다.

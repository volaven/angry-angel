# 시연과 해린의 MOC3 재생기

WebAssembly 모듈은 앱에 내장한 `Siyeon.moc3`와 `Haerin.moc3`의 파라미터와 회전 변형기를 계산해 화면에 나타나는 삼각형을 그리기 순서대로 반환합니다. [Ayatsuri2D의 고정 버전](https://github.com/Ayatsuri2D/ayatsuri_2d/tree/8e2f6b12c3c6225f16f3dc6d6d40d7e59c490c25)에서 MIT 라이선스의 core, format, import, openmoc3 구성 요소를 사용합니다. [의존성 고지](NOTICES.txt)는 빌드 때 모듈에도 포함합니다. 이 모듈은 앱의 시연과 해린 전용이며, 마스크를 사용하는 모델과 다른 파라미터 구성을 가진 모델은 지원하지 않습니다.

## 빌드와 검증

일반 앱 빌드는 저장된 `public/characters/rigs/vector/siyeon.wasm`을 사용합니다. 모듈을 다시 만들 때만 Rust와 Node.js가 필요합니다. 위 버전의 Ayatsuri2D를 저장소 옆의 `.siyeon-ayatsuri` 폴더에 두고 이 폴더에서 실행합니다.

```powershell
rustup target add wasm32-unknown-unknown
node build.mjs
node verify.mjs
```

검사기는 시연의 16개 포즈 순서가 SVG 매니페스트와 일치하는지 확인하고 각 텍스처를 사용하는 메시를 검사합니다. 양쪽 눈의 독립 동작, 나머지 파라미터별 좌표 변화, 잘린 파일의 처리와 재로딩도 확인합니다. 추가로 연속 1,800프레임 동안 선형 메모리와 출력 버퍼 주소가 유지되는지 확인합니다. 이 검증은 공개한 모듈과 모델에 한정하며 공식 Cubism SDK 실행 검증은 포함하지 않습니다.

## 호출 순서

1. `reserve(moc.byteLength)`가 반환한 바이트 주소에 모델을 복사한 뒤 `load()`가 1인지 확인합니다. 크기 상한은 16 MiB입니다.
2. 매 프레임 `frame(pose, breath, bodyZ, headZ, headY, arm, hair, eyeL, eyeR)`에 모델 파라미터 값을 전달합니다. 시연의 포즈는 0~15, 해린은 0~7, 호흡과 두 눈은 0~1, 몸통은 ±10도, 머리 각도는 ±30도, 팔과 머리카락은 ±1입니다. 눈은 1일 때 뜹니다.
3. 반환값은 현재 보이는 메시의 수입니다. 정점 개수는 `vertices()`로 읽습니다. `new Float32Array(memory.buffer, data(), vertices() * 6)`에는 정점당 x, y, u, v, 불투명도, 텍스처 인덱스가 들어 있습니다. 무대는 512×768이며 무대와 텍스처 모두 왼쪽 위가 원점입니다. 다음 프레임에 같은 버퍼를 다시 씁니다.
4. `notices()`와 `notices_len()`으로 고지문 UTF-8 바이트의 시작 주소와 크기를 얻을 수 있습니다.

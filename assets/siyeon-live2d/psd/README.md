# 시연의 Cubism 편집용 원화

현재 게임의 다섯 의상은 [Siyeon_vector.psd](Siyeon_vector.psd)에서 편집합니다. 새 평상복은 `Outfit_casual`, 라텍스 에어로빅 체육복은 `Outfit_aerobics` 그룹입니다. 각 그룹에 몸통 하나와 대기·수줍음 두 자세가 있습니다. 두 새 그룹에서는 자세 안에 팔·머리·오른눈꺼풀·왼눈꺼풀이 나란히 들어 있습니다. `shoulder`는 두 팔을 포갠 자세의 팔꿈치 위치입니다. 머리를 돌릴 때 눈꺼풀도 같은 축으로 돌립니다.

아래는 기존 세 의상의 원본 보존용 파일에 대한 설명입니다. 두 파일은 [벡터화와 의상 등록](../README.md) 과정으로 연결됩니다.

[Siyeon_import.psd](Siyeon_import.psd)는 [지정 커밋의 원화](https://github.com/volaven/angry-angel/tree/3a9a51396ef904f72899bd400eab1ce732733e6d/assets/character-v2)를 1024×1536 픽셀, RGB 8비트, 투명 배경의 레이어 PSD로 조립한 파일입니다. [Cubism의 PSD 가져오기](https://docs.live2d.com/en/cubism-editor-manual/psd-import/)로 열어 편집할 수 있습니다. PSD는 이미지와 부위별 위치를 담고 있습니다. 자체적으로 변형기나 애니메이션을 실행하지는 않습니다.

1. 처음에는 `Outfit_default` 안의 `default_Body`와 `Pose_idle`만 보입니다. 의상 폴더는 하나만 켜고, 그 안에서 몸통과 원하는 포즈 하나를 표시합니다.
2. 팔 레이어는 `_Arm`, 머리와 두 눈꺼풀은 `_Face` 폴더에 있습니다. 머리를 기울일 때는 눈꺼풀도 함께 회전시킵니다.
3. 시연 기준 왼쪽 눈은 `_LidL`(화면 오른쪽), 오른쪽 눈은 `_LidR`입니다. 각 눈을 뜨면 해당 눈꺼풀 레이어의 불투명도를 0으로, 감으면 100%로 설정합니다. 한숨 표정은 이미 눈을 감고 있습니다. [표정 비교표](blink-review.png)에서 두 상태를 확인할 수 있습니다.

세 몸통, 12개 팔, 12개 머리, 22개 눈꺼풀을 합쳐 49개 레이어입니다. [parts.json](parts.json)에 원본 경로, 부위별 좌표, 눈꺼풀의 파라미터와 체크섬을 기록했습니다. 무대 좌표 512×768에 2를 곱하면 PSD 좌표가 됩니다. 앞머리와 눈동자, 책과 옷은 원화의 일부로 남아 있습니다.

프로젝트 루트에서 다음 명령으로 다시 만들 수 있습니다.

```powershell
npm ci --prefix scripts/cubism-source
npm run build --prefix scripts/cubism-source
npm run verify --prefix scripts/cubism-source
```

검사기는 두 PSD 파서로 49개 부위의 RGBA와 그룹 가시성을 확인하고, 조립한 기본 표정을 저장된 합성 이미지와 대조합니다. 표정 비교표도 이때 갱신됩니다.

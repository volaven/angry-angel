# 재수생 해린

해린은 작년 시험에서 같은 함정에 걸린 적이 있는 수험생이다. 동료와 문제를 풀 때 연필을 먼저 들고, 맞히면 살짝 웃으며 고개를 끄덕인다. 눈을 감고 한숨을 쉰 뒤 연속 오답에는 상대를 흘겨보거나 시선을 돌린다.

## 원화와 편집

사용자가 첨부한 이미지에서 검은 포니테일과 파란 트레이닝복, 시선을 참고했다. 내장 이미지 생성 도구로 성인 재수생 전신을 만들고 이 전신을 바탕으로 표정 여덟 가지를 제작했다. 원본 참조 사진이나 화면 글자는 앱에 포함하지 않았다.

| 자료 | 파일 | 제작 지시문 |
| --- | --- | --- |
| 전신 | [base.png](art/base.png) | [전신 프롬프트](art/base.txt) |
| 반바지·반스타킹·9급 공무원 국어 수험서 | [exam-kit.png](art/exam-kit.png) | [의상 교체 프롬프트](art/exam-kit.txt) |
| 표정 8개 | [expressions.png](art/expressions.png) | [표정 프롬프트](art/expressions.txt) |

[SVG 25개](svg/)를 [레이어 PSD](psd/Haerin_vector.psd)로 조립했다. [레이어 구성](psd/README.md)과 [기준점](svg/manifest.json)을 확인한다. 조정할 때는 [Haerin.cmo3](cubism/Haerin.cmo3) 복사본을 사용하고, 재생할 때는 [Haerin.model3.json](cubism/Haerin.model3.json)과 하위 파일을 함께 유지한다.

## 동작

아트메시 25개와 회전 디포머 4개를 연결했다. 몸통을 중심으로 고개와 연필 쥔 팔이 움직인다. 후두부의 빨간 고무줄에 연결된 포니테일은 고개를 따라가면서 조금 늦게 흔들린다.

- `ParamPose` 정수 0~7에 대기, 질문, 한숨, 경멸, 외면, 정답, 격려, 수줍음이 연결된다. 자세와 동작은 별도다. 질문할 때는 먼저 `question.exp3.json`으로 얼굴을 고른 뒤 `question.motion3.json`을 재생한다.
- `ParamBodyAngleZ`, `ParamBreath`는 몸통과 호흡, `ParamAngleZ`, `ParamAngleY`는 고개를 제어한다. `ParamEyeLOpen`과 `ParamEyeROpen`은 0이 감은 눈이다. 한숨은 원화에서 양눈이 감겨 있다.
- `ParamHairFront`와 `ParamArm`의 범위는 각각 −1~1이다. 포니테일의 독립 회전은 최대 6도, 팔꿈치를 축으로 한 연필 동작은 최대 3도다. 큰 동작으로 수정할 때는 소매와 목의 경계를 다시 확인한다.

[모델 검사 결과](cubism/validation.json)는 [Ayatsuri2D](https://github.com/Ayatsuri2D/ayatsuri_2d)로 내보내고 재입력한 결과다. 공식 Cubism Editor 및 Core에서는 별도 확인이 필요하다.

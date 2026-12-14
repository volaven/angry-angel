# Android 설치본 검증

2026년 12월 14일에 Android 15(API 35) Pixel 6 에뮬레이터와 Android System WebView 124.0.6367.219에서 확인했습니다. 실제 휴대전화에서는 시험하지 않았습니다.

| 확인 항목 | 결과 |
| --- | --- |
| 설치와 서명 | 개발용 서명 APK 56,699,349바이트, v2 서명 검증 및 기존 설치본 업데이트 성공 |
| 자산 | 웹 빌드 `29bcc5fc5e82`의 탑재 대상 395개 파일을 APK 내부와 SHA-256으로 대조해 모두 일치 |
| 표시 | 가로 2400×1080에서 카메라 영역을 제외한 WebView 866×412 CSS 픽셀, 문서 높이 412픽셀 |
| 캐릭터 | 시작 화면에서 시연을 확인하고 해린을 터치해 전환. 두 캐릭터 모두 `data-rig="ready"`, `data-renderer="moc3"` 확인 |
| 움직임 | 해린의 대기·질문·오답 반응을 각각 150ms 간격으로 6회 관찰. 각 상황에서 캐릭터 캔버스의 6개 프레임이 모두 달랐고 질문에서 외면 표정으로 전환 |
| 학습 복구 | 3개 답안을 기록한 뒤 앱을 강제 종료하고 다시 열었을 때 해린 선택과 표정, 실행 ID, 답안이 모두 일치 |
| 원문과 탐색 | 자료 탭의 원본 문제지 링크로 내장 PDF 열람 후 시스템 뒤로 가기로 문제 복귀 |
| 파일 저장 | 앱 설정에서 웹 푸시 조작이 숨겨지고 기록 내보내기 시 시스템 파일 선택기가 열림. JSON 파일 저장과 내용 확인은 앞선 단일 캐릭터 설치본에서 수행 |

## 다시 확인하는 방법

1. 프로젝트 루트에서 `npm.cmd run build` 후 `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\android\build-apk.ps1 -UseExistingDist -Offline`을 실행합니다. Gradle 캐시가 없다면 첫 실행에서 `-Offline`을 뺍니다.
2. 전용 테스트 기기를 지정해 `adb -s <기기> install -r android/app/build/outputs/apk/debug/app-debug.apk`로 설치합니다. 시작 화면에서 해린을 선택하고 오늘의 과제에서 연속 오답을 세 번 입력합니다. 이번 검증에서는 앞선 설치본의 오답 두 개에 이어 세 번째 답을 입력했습니다.
3. WebView 검사기에서 `document.querySelector('.character-stage').dataset`의 actor와 renderer를 확인합니다. 앱을 강제 종료했다가 다시 열어 학습 상태와 자료 탭의 PDF를 확인합니다.
4. 설정에서 기록 내보내기를 눌러 시스템 파일 선택기를 확인합니다. 테스트 기록, 설치 ID와 토큰은 이 보고서에 포함하지 않았습니다.

APK SHA-256은 `C235792A48D60E41B3104E46B5C08EDE3166F1518DFC6BF27B0E4279D836D2D4`입니다.

[시작 화면](entry.webp) · [문제 화면](play.webp) · [연속 오답 반응](reaction.webp)

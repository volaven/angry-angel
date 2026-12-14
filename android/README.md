# 합격하시든가 Android 앱

- 앱 ID는 `com.volaven.angryangel`이며 Android 8.0(API 26) 이상과 최신 Android System WebView가 필요합니다.
- 가로 전체 화면과 화면 노치 여백을 적용합니다. 시스템이 가로 고정을 무시하면 웹앱의 회전 안내가 나타납니다.
- 앱 내부의 HTTPS 주소에서 설치 파일에 담긴 문제, 글꼴, 이미지, 캐릭터를 불러옵니다. 기기에서 별도 서버가 필요하지 않습니다. 인터넷 권한을 요청하지 않으며 공식 외부 링크는 브라우저에서 엽니다.
- 기출문제·정답 PDF는 내장 뷰어에서 페이지 이동과 확대를 지원합니다. 안드로이드 뒤로 가기로 자료와 시연 대화를 먼저 닫고 이전 화면으로 돌아갑니다.
- 기록은 앱 전용 저장소에 남습니다. 브라우저의 학습 기록과 자동 동기화되지 않습니다. 설정의 기록 내보내기를 누르면 기기의 파일 저장 창이 열립니다.
- 패키지에 웹 서비스 워커와 웹 푸시를 포함하지 않습니다. 앱에서 음성은 재생하지 않습니다.

## Windows에서 설치용 테스트 APK 만들기

Node.js와 npm, JDK 17 또는 21, Android SDK Platform 36과 Build Tools 36.0.0을 준비합니다. Android Studio 기본 설치 경로와 사용자 SDK 경로를 자동으로 확인하며 다른 위치를 사용하는 경우 JAVA_HOME과 ANDROID_HOME을 지정합니다.

프로젝트 최상위 폴더에서 다음을 실행합니다.

```powershell
npm.cmd ci
.\android\build-apk.ps1
```

이미 웹 빌드를 마쳤고 Gradle 의존성이 캐시에 있다면 `.\android\build-apk.ps1 -UseExistingDist -Offline`으로 서명 검증과 배포 파일 일치 검사까지 다시 실행할 수 있습니다. macOS나 Linux에서는 웹 빌드 후 `sh android/gradlew -p android :app:assembleDebug`를 사용합니다.

결과물은 `android/app/build/outputs/apk/debug/app-debug.apk`입니다. Android의 로컬 개발용 키로 서명한 테스트 설치본입니다. 스토어 배포용 서명키와 개인 키 파일은 저장소에 포함하지 않습니다.

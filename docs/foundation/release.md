# 스토어 릴리스

Play 와 App Store 에 올릴 바이너리를 만드는 절차다. 서명 · 버전 · 빌드 커맨드 · 산출물 확인 · 콘솔에 적을 값을
다룬다. 앱 안에서 받는 OTA 업데이트를 발행하는 절차는 `features/live-update.md` 에 있다.

관련 결정은 Android 서명 [[ADR-008]], 바이너리 크기 [[ADR-009]], 회전 잠금과 iOS 씬 [[ADR-010]], 지문과 버전
[[ADR-011]], 브랜치 [[ADR-188]] 이다.

## 관련 소스

| 파일 | 하는 일 |
|---|---|
| `apps/mobile/app.json` | 스토어 버전 `expo.version` · `ios.buildNumber` · `android.versionCode`. 두 플랫폼이 같이 쓰는 지문 재료 |
| `apps/mobile/package.json` | OTA 버전 `version`. 스토어 버전과 따로 올린다([[ADR-011]]) |
| `apps/mobile/.fingerprintignore` | 지문 계산에서 빼는 경로. 빌드 중에만 생기는 Kotlin 세션 파일(아래 Android 산출물 확인) |
| `apps/mobile/android/app/build.gradle` | `versionCode` · `versionName`(빌드가 실제로 읽는 값) · 릴리스 서명 · 축소 설정 |
| `apps/mobile/android/gradle.properties` | R8 · 리소스 축소 켜기 · 기본 ABI 넷 |
| `apps/mobile/android/keystore.properties` | 업로드 키 경로와 비밀번호. 커밋하지 않는다 |
| `apps/mobile/android/app/src/main/AndroidManifest.xml` | 세로 잠금 · 권한 |
| `apps/mobile/ios/app/Info.plist` | `CFBundleShortVersionString` · `CFBundleVersion`(빌드가 실제로 읽는 값) · 씬 매니페스트 · 방향 · 백그라운드 모드(`processing` 과 허용 태스크 식별자, [[ADR-056]] 결정 20) |
| `apps/mobile/ios/app.xcodeproj/project.pbxproj` | 서명 설정 · `Strip Embedded Frameworks` 빌드 단계 |
| `apps/mobile/ios/app/AppDelegate.swift` · `SceneDelegate.swift` | 회전 제한 · 창 만들기 |
| `apps/mobile/ios/app/app.entitlements` | `aps-environment` |
| `apps/mobile/scripts/__tests__/ios-signing-settings.test.mjs` | iOS 서명 설정이 남아 있는지 검사 |
| `apps/mobile/src/__tests__/orientation-policy.test.ts` · `ios-scene-policy.test.ts` | 회전 잠금과 씬 설정이 남아 있는지 검사 |

## 네이티브 프로젝트는 커밋돼 있고, `expo prebuild` 를 돌리지 않는다

`apps/mobile/android/` 와 `apps/mobile/ios/` 는 저장소에 커밋돼 있다. `expo prebuild` 를 돌리면 이 디렉터리를 다시 만들면서 손으로 넣은
값이 지워진다. Android 릴리스 서명 연결, iOS 서명 설정, `Strip Embedded Frameworks` 단계, 씬
대리자, 회전 잠금이 지워진다. 그래서 `apps/mobile/app.json` 의 네이티브 설정(예: `orientation`)은 네이티브 파일과 다를 수 있다.
네이티브 설정을 바꿀 때는 `apps/mobile/android/` · `apps/mobile/ios/` 의 파일을 직접 고친다.

## 버전

| 값 | 어디 | 지금 | 규칙 |
|---|---|---|---|
| 스토어 버전 | `apps/mobile/app.json` `expo.version` · `build.gradle` `versionName` · `Info.plist` `CFBundleShortVersionString` | 1.0.14 | `x.y.z` 세 자리. 스토어 판마다 `z` 를 올리고, 사용자가 겪는 변화가 큰 판만 `y` 를 올려 `z` 를 0 으로 둔다(아래) |
| Android `versionCode` | `build.gradle` · `apps/mobile/app.json` | 26 · 26 | 올리기만 한다. 한 번 올린 번호는 다시 못 쓴다 |
| iOS 빌드 번호 | `Info.plist` `CFBundleVersion` · `apps/mobile/app.json` `ios.buildNumber` | 18 · 18 | 올리기만 한다 |
| OTA 버전 | `apps/mobile/package.json` `version` | `features/live-update.md` 참고 | 스토어 버전과 따로 올린다 |

스토어 버전은 지금까지 판마다 끝자리만 올렸다. 1.0.14 다음 판은 기록을 기기에만 두던 방식에서 서버에도 두는 방식으로 바뀌고,
업데이트 뒤 처음 켤 때 기기 변환과 처음 동기화를 한다. 처리방침도 이 판 때문에 2.0 으로 올렸다. 사용자가 겪는 변화가 커서 가운데
자리를 올린 1.1.0 으로 낸다(사용자 지정 2026-12-14). 처음에는 1.0.15 로 불렀고, 그 이름으로 적은 이슈 · 커밋이 남아 있다.

빌드 번호는 두 파일에 있다. 빌드가 실제로 읽는 것은 `build.gradle` 과 `Info.plist` 이고, `apps/mobile/app.json` 만 고치면
옛 번호로 나간다. `apps/mobile/app.json` 은 두 플랫폼이 같이 쓰는 지문 재료라서, 한 플랫폼의 번호만 올려도 다른 플랫폼의
지문이 바뀐다.

## 브랜치

스토어 바이너리는 develop 에서 딴 `release/x.y.z` 에서 빌드한다([[ADR-188]] 결정 5). 버전 올림 · 빌드 · 심사 반려
수정은 이 브랜치에서만 한다. 그동안 develop 은 다음 버전의 작업을 계속 받으므로, 심사 중에 들어온 작업이 같은
바이너리에 섞이지 않는다.

release 를 따면 그 자리에서 새 버전의 마일스톤을 만든다. 그 뒤 develop 에 들어가는 것은 다음 버전으로 나간다. 바이너리를
올리면 **그 자리에서 지문을 등록한다**(아래 `업로드하면 곧바로: 지문 등록`). 그 다음 이 브랜치의 끝에서 `patch/x.y.z` 를
따고, 그 버전에 게시 직후 낼 고침을 거기에 모은다([[ADR-188]] 결정 12).
스토어에 게시되면 이 브랜치를 main 으로 PR 해 merge commit 으로 머지하고, 곧바로 main 을 develop 과 `patch/x.y.z` 로
머지한다. 이어서 `patch/x.y.z` 를 main 으로 낸다.

## 빌드하기 전에

1. `release/x.y.z` 에서 버전과 빌드 번호를 먼저 올리고 커밋한다. 그 트리에서 두 플랫폼을 빌드한다. 빌드하고 나서 번호를
   올리면 지문이 바뀌어 두 바이너리를 모두 다시 빌드해야 한다.
2. 스토어 게시 뒤에는 `apps/mobile/package.json` 의 `scripts` 에 줄을 더하지 않는다. `scripts` 도 지문 재료다. 앱 스크립트는
   `apps/mobile` 에서 `node scripts/<이름>.mjs` 로 부른다. 저장소 루트의 `package.json` 은 지문 재료가 아니다.
3. 빌드하는 트리의 지문을 적어 둔다. 업로드 직전에 바이너리 안의 지문과 같은지 본다(아래 산출물 확인).

```bash
cd apps/mobile
pnpm exec expo-updates runtimeversion:resolve --platform ios
pnpm exec expo-updates runtimeversion:resolve --platform android
```

두 값이 다르면 그 바이너리는 OTA 를 받지 못하고, 다음 OTA 발행이 그 스토어 사용자에게 닫을 수 없는 스토어
업데이트 모달을 띄운다([[ADR-011]]). 심사에 올린 바이너리의 지문은 `IN_REVIEW_RUNTIME_VERSIONS` 에 넣는다.
그 절차는 `features/live-update.md` 의 `스토어 게시 뒤 옛 바이너리 잠그기` 에 있다.

4. 본 체크아웃 `apps/mobile/.env` 의 `EXPO_PUBLIC_ENHANCEMENT_RECOMPUTE` 에 아래 표의 요청이 모두 있는지 본다. 이 값은 빌드할 때
   JS 번들에 구워진다. 빠진 채로 빌드하면 그 바이너리로 업데이트한 기기가 지난 날을 다시 받지 않는다. 이 값은 지문
   재료가 아니다(2026-11-05 에 넣기 전후로 두 플랫폼 지문을 재서 같았다).

   | id | 왜 거나 | 걷는 때 |
   |---|---|---|
   | `starforce-stars-876` | 스타포스 첫 성 · 끝 성 칸이 생기기 전에 받은 날을 채운다([[ADR-100]] 결정 8) | 정하지 않았다 |
   | `superior-starforce-1029` | 슈페리얼 장비의 스타포스가 값 없이 빠진 날을 찾아, 그 날의 스타포스 합계만 다시 매긴다([[ADR-100]] 결정 10). `superiorOnly` 요청이다 | 정하지 않았다 |
   | `event-world-special2-932` | 스페셜2 가 월드 표에 없어 일반 월드로 굳은 2025-11-20 ~ 2025-12-18 을 네 종류 모두 다시 판정한다([[ADR-100]] 결정 5). `from` · `to` 가 그 두 날이다 | 정하지 않았다 |

   `starforce-stars-876` 과 `superior-starforce-1029` 의 `to` 는 `2099-12-31` 이다. 기기가 오늘 날짜로 자르므로 배포일을 미리 정하지 않아도 배포 전에 받은 날까지 모두 받는다.
   id 를 바꾸면 이미 끝낸 기기도 다시 받으니 그대로 둔다. 요청이 남아 있는 동안은 새로 설치한 기기도 첫 조회 때 그
   기간을 한 번 받는다.

## 빌드 캐시

ccache · Gradle 빌드 캐시 · watchman 을 켜 둔다. 이유와 확인 방법은 [[ADR-006]] 결정 13 에 있다.

이 맥에서는 Gradle · pnpm · CocoaPods 캐시와 Xcode DerivedData 가 외장 SSD(`/Volumes/MapleDev`)로 가는 링크다. 경로는 그대로지만
MapleDev 가 안 열려 있으면 링크가 끊겨 `pod install` · Gradle · Xcode 빌드가 실패한다. 빌드하기 전에
`mount | grep " on /Volumes/MapleDev "` 로 열려 있는지 본다([[ADR-188]] 결정 18).

| 무엇 | 어디 | 켜는 법 |
|---|---|---|
| ccache(iOS) | `apps/mobile/ios/Podfile.properties.json` 의 `apple.ccacheEnabled` | `brew install ccache` 뒤 `pod install`. 래퍼가 `/opt/homebrew/bin/ccache` 를 그대로 부르므로 ccache 가 없으면 빌드가 안 된다 |
| Gradle 빌드 캐시 | `~/.gradle/gradle.properties` 의 `org.gradle.caching=true` | 저장소 밖이라 지문이 안 움직인다 |
| watchman | `.watchmanconfig` | `brew install watchman`. Metro 와 jest 가 쓴다 |

개발용 Android 빌드는 ABI 하나만 굽는다. 릴리스는 아래 `릴리스마다` 의 ABI 둘을 그대로 쓴다.

```bash
ORG_GRADLE_PROJECT_reactNativeArchitectures=arm64-v8a pnpm android
```

## Android

### 처음 한 번: 업로드 키 만들기

이미 쓰는 업로드 키가 있다면 이 절은 건너뛴다. 키는 저장소 밖에 만든다([[ADR-008]] 결정 2). 비밀번호와 별칭은
다시 볼 수 없으므로 먼저 암호 관리자에 넣어 둔다.

```bash
mkdir -p ~/keys
keytool -genkeypair -v \
  -keystore ~/keys/maple-routine-upload.jks \
  -alias upload \
  -keyalg RSA -keysize 2048 -validity 10000 \
  -storetype PKCS12
```

- `-validity 10000`(약 27년). Play 는 2033-10-22 이후까지 유효한 키를 요구한다.
- 인증서 소유자 정보는 `CN=MapleRoutine, O=Maple Routine, L=Seoul, ST=Seoul, C=KR` 을 썼다. 한글은 넣지 않는다.
- 마지막 확인 질문의 기본값이 `아니오` 라서, 엔터만 치면 처음부터 다시 묻는다. `y` 를 입력한다.

그 다음 `apps/mobile/android/keystore.properties` 를 만든다. `storeFile` 은 절대 경로이고, PKCS12 라 두 비밀번호는 같은 값이다.

```properties
storeFile=/Users/<user>/keys/maple-routine-upload.jks
storePassword=<비밀번호>
keyAlias=upload
keyPassword=<같은 비밀번호>
```

### 릴리스마다

```bash
# 앱 폴더에서 돌린다.
cd apps/mobile

# 1. expo-updates 의 임베드 에셋 목록을 지워 다시 만들게 한다.
#    이 Gradle 태스크는 입력을 선언하지 않아서, 한 번 만들어지면 UP-TO-DATE 로 건너뛴다.
#    목록이 오래되면 새 그림이 오류도 로그도 없이 빈칸으로 나온다.
rm -rf android/app/build/generated/assets/createReleaseUpdatesResources

# 2. AAB 를 빌드한다. ABI 플래그를 빼지 않는다(ADR-009 결정 5).
cd android && ./gradlew bundleRelease -PreactNativeArchitectures=armeabi-v7a,arm64-v8a

# 3. 산출물
#    android/app/build/outputs/bundle/release/app-release.aab
```

디버그 심볼과 R8 매핑은 따로 할 일이 없다. 둘 다 AAB 안에 들어 있어 Play 가 알아서 쓴다([[ADR-009]] 결정 6 · 7).

### 산출물 확인

```bash
# 앱 폴더(apps/mobile)에서 돌린다.
# 서명. 키스토어 설정을 못 읽어도 빌드는 성공하므로 직접 본다(ADR-008 결정 4).
keytool -printcert -jarfile android/app/build/outputs/bundle/release/app-release.aab

# 지문. 빌드하기 전에 적어 둔 android 값과 같아야 한다.
unzip -p android/app/build/outputs/bundle/release/app-release.aab base/assets/fingerprint
```

`소유자: CN=MapleRoutine, O=Maple Routine, L=Seoul, ST=Seoul, C=KR` 이 나오면 업로드 키로 서명된 것이다. 아무것도
안 나오면 `keystore.properties` 를 못 읽은 것이다.

Android 빌드를 한 번도 하지 않은 트리(새 워크트리 등)에서는 첫 빌드가 다른 지문을 넣는다. 지문은 빌드 초반에
계산되는데, 그 뒤 빌드가 `apps/mobile/android/` 와 `node_modules/expo-updates/expo-updates-gradle-plugin/` 안에 산출물을
만들고, 그 산출물도 지문 재료다. 스토어 바이너리는 산출물이 이미 있는 트리에서 빌드됐다. 첫 빌드의 지문이 다르면
`createReleaseUpdatesResources` 를 지우고 한 번 더 빌드한다(1.0.12+6 에서 확인).

본 체크아웃에서도 첫 `bundleRelease` 가 다른 지문을 넣은 적이 있다(v1.0.13, 2026-11-06). Gradle 로그의
`createReleaseUpdatesResources` 다음 줄에 지문 재료가 JSON 으로 찍힌다. 이것과 CLI 의 `fingerprintSources` 를
`(type, filePath)` 로 맞대면 `android` 디렉터리 해시 하나만 달랐다. 원인은 Kotlin 데몬이 빌드하는 동안만
`android/.kotlin/sessions/` 에 두는 세션 파일이다. 빌드가 끝나면 지워져서 CLI 로는 재현되지 않는다. 그래서 앱 폴더의
`apps/mobile/.fingerprintignore` 가 `android/.kotlin/**` 를 지문에서 뺀다. 세션 파일을 하나 만들어 두고 재면 빼기 전에는 지문이
바뀌고 뺀 뒤에는 그대로다. 이 줄을 넣어도 v1.0.13 의 두 지문은 바뀌지 않았다. `apps/mobile/.fingerprintignore` 는 줄마다 경로
하나이고 주석을 읽지 않으므로, 이유는 이 문서에 적는다.

R8 이 켜져 있으므로 릴리스 빌드를 실기기에 깔고 주요 화면을 모두 눌러 본 뒤에 올린다([[ADR-009]] 결정 7).
debug 빌드에서는 R8 이 돌지 않아 문제가 재현되지 않는다. 이전 OTA 번들이 임베드 번들을 가릴 수 있으니,
확인할 때는 새 `versionCode` 로 깔아 OTA 상태를 초기화한다.

## iOS

### 서명 설정

Xcode 자동 서명을 쓴다. `project.pbxproj` 에 네 값이 있어야 한다.

| 값 | 어디 | 없거나 틀리면 |
|---|---|---|
| `DEVELOPMENT_TEAM = TQPKW249G7` | 타깃의 Debug · Release | `Signing for "app" requires a development team` 으로 아카이브가 실패한다 |
| `CODE_SIGN_STYLE = Automatic` | 타깃의 Debug · Release | |
| `"CODE_SIGN_IDENTITY[sdk=iphoneos*]" = "Apple Development"` | 프로젝트의 Debug · Release | 템플릿의 옛 문자열 `"iPhone Developer"` 가 남아 있으면 아카이브는 통과하고 export 에서 error 90034 로 실패한다 |
| `PRODUCT_NAME` | 타깃 | 지금 `app`. 한글로 두면 번들 경로가 NFD 로 저장되어 서명 경로와 어긋나고, 업로드가 error 90034 로 거부된다. 홈 화면 이름은 `CFBundleDisplayName`(`메이플 루틴`)이 정한다 |

Release 의 `CODE_SIGN_IDENTITY` 를 `"Apple Distribution"` 으로 바꾸면 안 된다. 자동 서명과 충돌해 빌드가
실패한다. 자동 서명에서는 아카이브를 개발 인증서로 서명하고, export 단계에서 Xcode 가 배포 인증서로 다시
서명한다.

이 값들은 `pbxproj` 에만 있어서 `expo prebuild` 가 지우고, 다음 아카이브 때까지 아무 증상이 없다.
`apps/mobile/scripts/__tests__/ios-signing-settings.test.mjs` 가 팀과 자동 서명이 두 구성에 있는지, 옛 문자열이 돌아오지
않았는지 본다.

`apps/mobile/ios/app/app.entitlements` 의 `aps-environment` 는 `development` 로 둔다. App Store 용 export 가 배포 프로파일로
다시 서명하면서 `production` 으로 바꿔 넣는다. 손으로 `production` 으로 고치면 개발 빌드가 깨진다.

### 아카이브

Xcode 화면이 아니라 CLI 로 빌드한다. 실패 지점이 로그에 남고, 같은 트리에서 GUI 아카이브가 CLI 와 다른 지문을
낸 적이 있다. `-archivePath` 를 `~/Library/Developer/Xcode/Archives/<날짜>/` 아래로 주면 Organizer 에도 그대로
나타난다.

```bash
# 1. 이미 쓴 빌드 번호를 로컬 아카이브에서 확인한다.
#    task = distribute 이고 uploadEvent.state = success 인 uploadedBuildNumber 는 다시 못 쓴다.
#    task = validate 만 있는 것은 검증만 한 것이라 그 번호를 아직 쓸 수 있다.
for a in ~/Library/Developer/Xcode/Archives/*/*.xcarchive; do
  plutil -p "$a/Info.plist" | grep -e uploadedBuildNumber -e '"title"' -e '"state"'
done

# 2. 아카이브
cd apps/mobile/ios
xcodebuild -workspace app.xcworkspace -scheme app \
  -configuration Release -destination 'generic/platform=iOS' \
  -archivePath "$HOME/Library/Developer/Xcode/Archives/$(date +%Y-%m-%d)/MapleRoutine-<버전>-<빌드>.xcarchive" \
  archive
```

JS 번들은 `Bundle React Native code and images` 빌드 단계가 매 빌드 새로 만든다. 임베드 프레임워크는
`Strip Embedded Frameworks` 단계가 심볼을 제거하고 다시 서명한다([[ADR-009]] 결정 8).

### export 와 업로드

업로드 전에 export 를 돌려 배포 서명을 확인한다. 아카이브는 개발 인증서로도 성공하고, 배포 인증서로는
export 단계에서 바뀐다.

```bash
xcodebuild -exportArchive -archivePath <위 경로> \
  -exportPath <저장소 밖 경로> -exportOptionsPlist <저장소 밖 경로>/ExportOptions.plist \
  -allowProvisioningUpdates
# ExportOptions: method app-store-connect · destination export · teamID TQPKW249G7 · signingStyle automatic
```

- `destination` 을 `upload` 로 바꿔 한 번 더 돌리면 Xcode 에 로그인된 계정으로 업로드된다.
- `ExportOptions.plist` 는 저장소 안에 두지 않는다. `apps/mobile/ios/` 안의 추적되지 않는 파일도 지문 재료라서, 거기 두면
  바이너리의 지문과 트리 계산값이 달라진다.
- `-allowProvisioningUpdates` 가 없으면 오래된 프로파일 그대로 진행해 실패한다(Push Notifications capability 가 없다는
  오류). 이 플래그를 주면 xcodebuild 가 프로파일을 새로 받는다.

### 산출물 확인

```bash
A=<아카이브>/Products/Applications/app.app
plutil -p "$A/Info.plist" | grep -E 'CFBundleVersion|CFBundleShortVersionString'
codesign -dv --verbose=2 "$A" 2>&1 | grep -E 'Identifier|Authority|TeamIdentifier'
cat "$A/EXUpdates.bundle/fingerprint"                          # 빌드하기 전에 적어 둔 ios 값과 같아야 한다
find "$A/Frameworks" -name "React" -exec ls -lh {} \;          # 12 MB 에 가까우면 심볼이 제거되지 않았다
codesign -dvv <export 경로>/*.ipa 2>&1 | grep Authority        # Apple Distribution 이어야 한다
```

업로드할 때 `GoogleMobileAds.framework` · `UserMessagingPlatform.framework` 의 dSYM 이 없다는 경고가 나온다. 이
둘은 dSYM 없이 배포되는 프레임워크라서 생기는 경고이고, 업로드를 막지 않는다.

### Xcode Cloud 는 쓰지 않는다

iOS 는 로컬 아카이브로 낸다. Xcode Cloud 워크플로는 꺼 두었다(2026-08-04).

## 업로드하면 곧바로: 지문 등록

스토어 바이너리를 업로드하면(App Store Connect · Play Console) **그 자리에서** 지문을 서버의 받는 지문 목록에 넣는다
([[ADR-011]] 결정 6). 업로드한 순간부터 TestFlight 와 심사가 그 바이너리를 쓰는데, 앱은 자기 지문이 서버
`latest-<platform>.json` 의 `acceptedRuntimeVersions` 에 없으면 닫을 수 없는 스토어 업데이트 모달로 막는다. 1.0.14 는
심사 제출 때까지 미뤘다가 TestFlight 로 받은 앱이 켜자마자 막혔다(#1086).

1.1.0 바이너리를 올린 뒤부터는 심사자와 테스터가 DB 박스의 서버 develop 을 쓴다. 그때부터 그 서버의 배포 시각은 사용자에게
묻는다. 올리기 전에는 시험 요청만 받아 묻지 않고 배포한다([[ADR-016]] 결정 3).

목록은 그 바이너리가 묻는 주소의 박스에 있다. 1.0.14 까지의 바이너리는 루트 주소로 묻고 목록이 앱 박스(`ubuntu@158.179.175.230`)에
있다. 1.1.0 바이너리는 api 주소로 묻고, 목록이 전환까지 DB 박스(`ubuntu@152.69.225.126`)에 있다([[ADR-099]] 결정 43). 아래
2번의 박스와 3번의 주소를 그 바이너리에 맞춰 쓴다. 다른 박스에 넣으면 TestFlight 와 심사의 앱이 켜자마자 막힌다.

| 업로드한 바이너리 | 2번의 박스 | 3번의 주소 |
|---|---|---|
| 1.0.14 까지 | `ubuntu@158.179.175.230`(앱 박스) | `https://mapleroutine.store` |
| 1.1.0 (전환까지) | `ubuntu@152.69.225.126`(DB 박스) | `https://api.mapleroutine.store` |

1. 바이너리에서 지문을 읽는다. 빌드하기 전에 적어 둔 값과 같아야 한다.

   ```bash
   cat <아카이브>/Products/Applications/app.app/EXUpdates.bundle/fingerprint
   unzip -p apps/mobile/android/app/build/outputs/bundle/release/app-release.aab base/assets/fingerprint
   ```

2. 서버 목록 끝에 더한다. 원본을 먼저 백업하고, 임시 파일에 쓴 뒤 바꿔 끼워 중간 상태가 읽히지 않게 한다. 아직 올리지
   않은 플랫폼의 지문도 함께 넣어도 된다.

   ```bash
   ssh ubuntu@158.179.175.230 'B=~/ota-backups/<날짜>-before-in-review-<버전>; mkdir -p $B
     cp -p /srv/maple-routine-ota/latest-ios.json /srv/maple-routine-ota/latest-android.json $B/
     python3 - <<PY
   import json, os
   add = {"ios": "<iOS 지문>", "android": "<Android 지문>"}
   for p, fp in add.items():
       path = f"/srv/maple-routine-ota/latest-{p}.json"
       d = json.load(open(path))
       acc = d.get("acceptedRuntimeVersions") or [d["runtimeVersion"]]
       if fp not in acc: acc.append(fp)
       d["acceptedRuntimeVersions"] = acc
       with open(path + ".tmp", "w") as f: json.dump(d, f, indent=2, ensure_ascii=False); f.write("\n")
       os.chmod(path + ".tmp", 0o644); os.replace(path + ".tmp", path)
   PY'
   ```

3. 운영 응답에서 두 지문이 함께 보이는지 본다. 앞의 지문(지금 스토어 버전)이 그대로 있어야 기존 사용자가 안 잠긴다.

   ```bash
   curl -s "https://mapleroutine.store/v1/ota/latest?platform=ios&t=$(date +%s)"
   curl -s "https://mapleroutine.store/v1/ota/latest?platform=android&t=$(date +%s)"
   ```

   1.1.0 을 올렸으면 주소를 `https://api.mapleroutine.store` 로 바꿔 묻는다. DB 박스의 목록에는 1.0.14 의 지문이 앞의 지문으로
   들어 있다. 1.0.14 는 api 를 묻지 않으므로 그 지문은 남아도 된다.

4. 같은 값을 `apps/mobile/scripts/ota-runtime-version.mjs` 의 `IN_REVIEW_RUNTIME_VERSIONS` 에 넣고, 그 테스트
   (`apps/mobile/scripts/__tests__/ota-runtime-version.test.mjs`)도 고친다. 발행 스크립트가 발행할 때마다 목록을 통째로 다시 쓰므로,
   상수에 없으면 다음 OTA 발행이 2번에서 더한 값을 지운다. 이 커밋은 다음 OTA 를 발행할 트리에 들어가야 해서 그 버전의
   핫픽스 기준 트리에서 딴 `hotfix/<slug>` 로 main 에 넣고, 곧바로 main 을 develop 에 머지한다. 기준 트리가 main 의 끝이
   아니면 핫픽스 기준 커밋을 이 커밋으로 옮긴다(`CLAUDE.md` · [[ADR-188]] 결정 6). 1.1.0 을 올렸으면 DB 박스에 발행하는
   트리에도 이 값이 있어야 한다. 그 트리의 발행이 DB 박스의 목록을 다시 쓰고, 앱 박스에 발행하는 hotfix 트리는 그 목록을
   건드리지 않기 때문이다.

심사에서 반려돼 네이티브를 고쳐 다시 구우면 지문이 바뀐다. 그때는 2번과 4번을 새 지문으로 다시 한다. 게시를 확인하면 이 값을
비우는 절차는 `features/live-update.md` 의 `스토어 게시 뒤 옛 바이너리 잠그기` 에 있다.

## 콘솔에 적을 값

### 개인정보 처리방침

- 처리방침 원본은 `PRIVACY.md` 이고 `https://mapleroutine.store/privacy` 와 `https://info.mapleroutine.store/privacy` 에 같은
  페이지로 게시한다. 스토어 등록정보는 루트 주소다. 앱 안에서는 설정의 앱 정보 화면(`SettingsAboutScreen`)의 행이 인앱 브라우저로
  연다. 1.0.14 까지의 앱은 루트 주소를, 1.1.0 부터는 info 주소를 연다([[ADR-015]] 결정 11).
- 문의 주소는 `https://mapleroutine.store/support` 다.

### 수집 신고(Play 데이터 안전 · App Store 개인정보 라벨)

지금 develop 의 앱은 기기 간 동기화로 사용자가 적은 기록 전부를 보낸다([[ADR-099]] 결정 67). 1.0.14 까지 보내던 드롭 판매가
경로는 1.1.0 서버에 없고, 서버가 드롭 기록을 받을 때 판매가를 적는다. 아래 표는 1.0.14 를 낼 때의 신고다. 1.1.0 을 낼 때는
이 절 끝의 `1.1.0 에서 바꿀 것` 대로 고친다.

계정 정보는 보낸다. 쓰기 요청마다 신원 헤더 하나(넥슨 로그인 세션 또는 메인 키의 메이플 ID 해시)가 간다
(`features/auth/server-identity.ts`). 메인 계정의 메이플 ID 해시 목록을 알리고, 넥슨 로그인 사용자가 부계정을 추가하거나 지우면 그
계정의 메이플 ID 해시 목록으로 등록하거나 해제한다(`features/server-sync/accounts.ts` · `features/account-manage/store.ts`,
[[ADR-101]] 결정 6 · 25). 메이플 ID 는 원문이 아니라 SHA-256 해시다([[ADR-017]] 결정 11).

사용 로그도 보낸다. 방문 · 화면 이름과 체류 시간 · 드롭과 가계부 저장 횟수를 플랫폼 · 앱 버전과 함께 묶어 보낸다
(`features/usage-log/`, [[ADR-158]]).

| 신고 항목 | 왜 |
|---|---|
| 사용자 ID | 넥슨 로그인 세션이나 메이플 ID 의 해시를 보낸다. 되돌릴 수 없는 해시여도 한 사람의 기록을 묶는 값이다 |
| 기타 사용자 생성 콘텐츠 | 1.0.14 는 사용자가 적은 판매가와 아이템 · 기간 · 월드 · 반지 레벨을 보낸다. 지금 develop 은 기기 간 동기화로 사용자가 적은 기록 전부를 보내고, 1.1.0 에서 그 범위로 다시 적는다(PR #1201) |
| 광고 ID | 앱에 `AD_ID` 권한이 들어 있다 |
| 기기 식별자 | Firebase 가 FCM 등록 토큰을 보관한다 |
| 앱 상호작용(Play) · 제품 상호작용(App Store) | 사용 로그. 어느 화면을 얼마나 봤는지, 드롭 · 가계부를 몇 번 저장했는지 |
| 진단(Play `앱 정보 및 성능` · App Store `기타 진단 데이터`) | 강화 합계에서 빠진 줄의 날짜 · 종류 · 사유 · 장비 이름 · 줄 수([[ADR-102]]). 앱의 계산 오류를 찾는 데 쓴다 |

Play 는 `수집함 · 공유하지 않음 · 필수 · 앱 기능과 분석`(사용 로그와 진단은 `분석`), `전송 중 암호화`, `삭제 요청 가능` 으로
적는다. 삭제는 앱 설정의 `계정 삭제` 가 한다. 서버는 30일 유예 뒤 사람과 열쇠를 지우고 보낸 기록은 사람과의 연결을 끊어 남긴다. 드롭에는 ocid 해시가 남는다([[ADR-101]] 결정 24). 1.1.0 은 동기화한 기록도 지우고, 남는 판매가에 ocid 해시가 없다(PR #1201).
메일로는 받지 않는다. 운영자가 메일만으로 사람을 찾을 수 없어서다. 넥슨 로그인이 바이너리에 있으므로 계정 생성 방법은
`OAuth` 이고, 잠근 채로 내도 그렇게 적는다. OTA 로 풀면 심사 없이 계정이 생기기 때문이다. 계정 삭제 URL 과 데이터 삭제 URL 은
`https://mapleroutine.store/support` 다. 그 페이지의 `계정을 삭제하고 싶습니다` 절이 앱에서 지우는 순서와 지우는 데이터 · 남는
데이터를 적는다. App Store 는 `사용자에게 연결됨`, `추적 아님` 으로 적고, 사용 로그의 목적은 `분석` 이다. 제3자에게 넘기지 않고, 광고
식별자와 엮지 않고, 맞춤 광고에 쓰지 않기 때문이다. 이 셋 중 하나라도 바뀌면 ATT 동의 창이 필요하다.

수집하는 내용을 바꿀 때는 처리방침 게시 → 앱 발행 → 콘솔 양식 갱신 순서를 지킨다. 아직 수집하지 않는 것을
신고하면 양식과 실제 동작이 달라 정책 위반이 된다.

**1.1.0 에서 바꿀 것**(사용자 선택 2026-11-24). 1.1.0 부터 사용자가 만든 기록을 서버에 두고 기기끼리 맞춘다([[ADR-099]]).

| 항목 | 바꾸는 것 |
|---|---|
| 기타 사용자 생성 콘텐츠 | 동기화하는 기록 전부(보스 수익 · 드롭 · 가계부 · 인벤토리 · 강화 합계 · 파티 스케줄 · 계산기 기록 · 메모 등)로 넓힌다. 목적은 `앱 기능`, 필수, 사용자에게 연결됨 |
| 게임플레이 콘텐츠(App Store) | 새로 신고한다. 넥슨에서 받은 보스 처치 · 강화 · 컨텐츠 진행 기록을 서버에 둔다 |
| 금융 정보 | 신고하지 않는다(사용자 선택). 가계부의 `캐시` 지출 금액이 서버에 가지만 게임 안의 지출 기록이다 |
| 계정을 지우지 않고 일부 데이터 삭제(Play) | `예` 로 바꾼다. 앱의 `데이터 삭제` 가 서버의 기록도 지운다([[ADR-099]] 결정 16) |
| 계정 삭제로 지우는 것의 설명 | 동기화한 기록도 지우고, 남는 드롭 판매가에 ocid 해시가 없다고 고친다 |
| 심사 메모 | 아래 `심사 메모 (App Store)` 의 Network 문단과 `[ACCOUNT DELETION]` 을 1.1.0 의 내용으로 고쳐 두었다 |

사용자 ID · 기기 식별자 · 앱 상호작용 · 진단 · 광고 ID · 추적 없음 · 전송 중 암호화는 그대로다.

### 앱 액세스 권한(Play)

Play 에는 심사 메모 칸이 없다. 심사자에게 주는 안내는 `정책 및 프로그램 > 앱 콘텐츠 > 앱 액세스 권한` 에 적는다. 넥슨 로그인도
API 키도 없으면 로그인 화면밖에 볼 수 없어 `일부 기능이 제한됨` 으로 두고, 안내 항목 하나에 테스트 키와 들어가는 순서를 적는다.
사용자 이름 · 비밀번호 칸은 비운다. 심사자에게 넥슨 계정을 줄 수 없고, 부계정 추가 말고는 키 하나로 모든 기능을 볼 수 있기 때문이다
(아래 `심사에서 넥슨 로그인`). 순서는 아래 심사 메모의 `[SIGN-IN ...]` 과 `[HOW TO REVIEW]` 를 옮긴다. 나머지 절(개인정보 · 비제휴)은 옮기지
않는다. Play 에서는 데이터 보안 양식과 자세한 설명이 그 일을 한다. 테스트 키는 App Store 와 같이 저장소에 적지 않는다.

### 심사에서 넥슨 로그인

심사자에게 넥슨 계정을 줄 수 없다. 넥슨 계정은 개인 계정이라 심사용으로 내줄 수 없다(사용자 확인 2026-11-05). 그래서
아래처럼 한다.

- 테스트 API 키를 데모 계정 대신 준다. 가이드라인 2.1 은 로그인이 있는 앱에 데모 계정을 요구한다. 넥슨 로그인으로만 쓰는 기능은
  계정 관리의 부계정 추가 하나라서, 그것 말고는 키 하나로 모든 기능을 볼 수 있다. 키로 시작하는 법을 심사 메모 첫 절
  `[SIGN-IN ...]` 에 먼저 적는다.
- 넥슨 로그인 흐름은 화면 녹화로 보인다. 심사자가 해 볼 수 없는 것이 넥슨 로그인이라서, API 키 로그인이 아니라 넥슨 로그인을
  찍는다. 넥슨 버튼을 누르고 넥슨 로그인(동의 화면이 뜨면 그것까지)을 지나 앱으로 돌아오는 데까지 찍어, App Review 정보의 첨부로
  준다. 영상만으로는 심사자가 직접 해 보는 것을 대신하지 못해서 키 경로와 함께 준다.
  - 그 버전의 출시 빌드(Release)를 시뮬레이터에 깔고 support 넥슨 계정으로 찍는다. 업데이트 확인은 빌드한 워크트리에서만 끈다. 끄지
    않으면 지문이 아직 서버 목록에 없어 켜자마자 스토어 업데이트 창에 막힌다. 녹화와 자르는 법은 아래 명령과 같다.
  - App Store Connect 는 첨부를 내려받게 해 주지 않는다. 그래서 만든 영상의 사본을 `~/.maple-routine/backups/review-attachments/`
    에 둔다. 1.0.13 때 영상은 사본이 없어 지운 뒤 되살리지 못했다.

  ```bash
  xcrun simctl io <udid> recordVideo --codec h264 --force raw.mp4     # 끝나면 pkill -INT -f "simctl io .* recordVideo"
  # 시뮬레이터 녹화는 화면이 바뀔 때만 장면을 적는다. 먼저 fps=30 으로 고르게 맞춰야 멈춘 구간이 잘리지 않는다.
  ffmpeg -i raw.mp4 -vf "fps=30,trim=start=<누르기 2초 전>:end=<끝>,setpts=PTS-STARTPTS,format=yuv420p" \
    -c:v libx264 -crf 22 -an -movflags +faststart nexon-login-review.mp4
  ```
- 넥슨 로그인은 이용자 본인의 메이플스토리 데이터를 넥슨에서 읽으려는 로그인이다. 그래서 가이드라인 4.8 의 예외(특정 제3자
  서비스의 클라이언트이고, 사용자가 그 서비스 계정으로 로그인해 자기 콘텐츠를 보는 앱)에 든다. Sign in with Apple 같은 다른
  로그인을 따로 두지 않는 이유이고, 심사 메모의 `[LOGIN SERVICES]` 에 적는다.
- 테스트 키는 App Store Connect 의 로그인 정보 칸이 아니라 심사 메모에 붙인다. 계정이 아니라 키 하나를 붙여 넣는 방식이라서다.
- 부계정 추가(1.0.14)는 심사 메모에 따로 적지 않는다(사용자 선택 2026-11-17). 1.0.13 메모의 `Nothing in this version requires NEXON
  sign-in` 문장은 사실과 달라져 지웠다. 넥슨 로그인으로만 쓰는 기능이 더 생기면 이 절을 다시 정한다.

### 스토어 아이콘

Play 스토어 아이콘(512×512)은 `apps/mobile/assets/icon.png` 를 정확히 절반으로 줄인 32비트 PNG 로 만든다. Android 런처
아이콘은 전경에 여백이 들어가 있어 스토어 아이콘으로 쓰면 안 된다. 모서리는 Play 가 마스크를 씌우므로 미리
둥글리지 않는다.

```bash
python3 -c "from PIL import Image; Image.open('apps/mobile/assets/icon.png').convert('RGBA').resize((512,512), Image.LANCZOS).save('play-store-icon-512.png')"
```

## 스토어 등록정보 문구

칸은 스토어마다 다르다. Play 는 짧은 설명 · 자세한 설명 · 출시 노트 셋이고, App Store 는 여기에 프로모션
텍스트 · 키워드 · 심사 메모가 더 있다. 프로모션 텍스트는 심사 없이 언제든 바꿀 수 있다.

쓰는 규칙은 이렇다.

- 앱에 없는 기능을 적지 않는다. 화면에서 눌러 확인한 것만 적는다.
- 가격(`무료`) · 순위(`1위`) · 설치 유도(`지금 다운로드`) 문구를 넣지 않고, 다른 앱이나 플랫폼을 언급하지 않는다.
  HTML 이 적용되지 않으므로 불릿은 문자(`■` `▶` `•`)로 쓴다.
- 넥슨 로그인 입구(`features/auth/nexon-login-enabled.ts` 의 `NEXON_LOGIN_ENABLED`)는 1.0.13 부터 열려 있다. 그래서 문구는
  넥슨 로그인과 API 키 두 방법으로 시작한다고 적는다. 입구를 잠근 채로 내는 빌드가 생기면 문구에 넥슨 로그인을 쓰지 않고,
  심사 메모에 잠가 둔 것과 OTA 로 연다는 것을 밝힌다. 밝히지 않으면 숨긴 기능(App Store 가이드라인 2.3.1)으로 보일 수 있다.
  계정 삭제는 잠금과 관계없이 모든 사용자에게 열려 있다([[ADR-017]] 결정 8).
- 앱 안에서는 컨텐츠라고 부르지만 짧은 설명에서만 `숙제` 를 쓴다. 스토어에서는 `메이플 숙제` 로 검색하기
  때문이다.
- 비제휴 고지는 앱 설정 화면 · 안내 사이트 · `PRIVACY.md` 와 같은 영문 문구를 쓴다.
- 출시 노트는 `■ 변경 사항` · `■ 새로운 기능` · `■ 개선 사항` 묶음이고, 버그 수정은 개선 사항 마지막 줄에 둔다. 변경 항목이 없는
  버전은 `■ 변경 사항` 을 뺀다. 순서와 내용은
  `packages/core/constants/release-notes.ts` 의 그 버전 노트를 따른다.
- 심사용 테스트 키는 저장소에 적지 않는다. App Store Connect 에 직접 붙이고, 붙이기 전에 그 키로 앱이 열리는지
  본다. 개발 단계 키면 `DevelopmentStageKeyModal` 이 막아 심사가 첫 화면에서 끝난다.

아래는 1.1.0 원문이다. 1.0.14 와 달라진 것은 프로모션 텍스트 · 키워드(`대리강화`) · 출시 노트와, 자세한 설명의 `■ 기기 간 동기화` 절 ·
공유 탭 · 강화 비용 보정 · 부계정 키 문장 · `▶ 개인정보` 문단이다. 웹은 아직 열지 않아 설명에 적지 않았다. 1.1.0 은 사용자가 만든 기록을
서버에 두고 같은 사람의 기기끼리 맞추고, 판매가는 서버가 드롭 기록을 받을 때 적는다([[ADR-099]] 결정 1 · 2). 그래서 1.0.14 의
`앱에서 만든 기록은 이용자의 기기에 저장되며` 와 `드롭 기록에 적은 판매가는 운영자 서버로 전송되고` 를 [[ADR-099]] 결정 16 의 글(사용자 확인
2026-11-24)로 바꿨다.

### 짧은 설명 (Play, 80자)

```
메이플스토리 일일·주간 숙제와 보스 수익, 아이템 드롭을 캐릭터별로 관리
```

### 프로모션 텍스트 (App Store, 170자)

```
같은 넥슨 ID나 같은 계정의 API 키를 쓰는 기기끼리 기록이 맞춰져, 휴대폰을 바꿔도 보스 수익·가계부·파티 스케줄이 그대로 이어집니다. 컨텐츠 스케줄러에는 메이플 ID마다 보는 공유 탭이 생겼고, 하단 바와 주요 화면을 새로 다듬었습니다.
```

### 자세한 설명 (4000자)

```
메이플스토리 플레이어를 위한 루틴 관리 앱입니다. 오늘 숙제가 남은 캐릭터는 누구인지, 이번 주 보스로 얼마를 벌고 강화에 얼마를 썼는지, 본캐부터 부캐까지 한 곳에서 확인하세요. 여러 메이플 ID의 캐릭터를 함께 관리할 수 있고, 넥슨 ID로 로그인하면 다른 넥슨 계정도 부계정으로 더할 수 있습니다. 적은 기록은 같은 넥슨 ID나 같은 계정의 API 키를 쓰는 기기끼리 맞춰져, 휴대폰을 바꿔도 그대로 이어집니다.

넥슨 ID로 로그인하거나 넥슨 오픈 API 키를 입력해 시작합니다. 자세한 내용은 아래 ‘이용 전 준비 사항’에 적었습니다.


■ 기기 간 동기화

보스 수익, 아이템 드롭, 가계부, 인벤토리, 강화 기록, 파티 스케줄이 같은 넥슨 ID로 로그인하거나 같은 계정의 API 키를 쓰는 기기끼리 맞춰집니다. 한 기기에서 고치거나 지운 기록은 다른 기기에도 그대로 반영되고, 새 기기에서 시작해도 쌓아 온 기록을 이어서 봅니다.


■ today

앱을 켜면 위젯 화면이 먼저 섭니다. 대표 캐릭터, 오늘 남은 숙제, 이번 주 보스 수익, 결정석 판매 한도, 리셋까지 남은 시간, 다음 파티 스케줄을 한눈에 봅니다. 시세를 아직 적지 않은 드롭 아이템과 아이템 드롭이 끊긴 기간도 여기서 알려드립니다. 대표 캐릭터가 할 행동과 표정은 캐릭터마다 고를 수 있습니다.


■ 파티 스케줄

파티 보스 일정을 요일별 목록으로 관리합니다. 한 번만 있는 일정과 매주 반복하는 일정을 나눠 등록하고, 일정마다 캐릭터와 보스를 묶어 둡니다. 시작 전에 알림을 받을 수 있고, 알림을 누르면 그 일정이 바로 열립니다.


■ 컨텐츠 스케줄러

일일·주간 컨텐츠의 진행 상태를 캐릭터별로 보여줍니다. 몬스터파크 7/14처럼 남은 횟수까지 그대로 표시됩니다. 몬스터파크·에픽 던전·메이플 유니온처럼 메이플 ID가 함께 쓰는 컨텐츠는 공유 탭에서 메이플 ID마다 한 번씩 봅니다. 게임 스케줄러에 등록해 둔 것을 그대로 따라가는 자동 모드와, 추적할 컨텐츠를 직접 고르는 수동 모드 중에서 선택할 수 있습니다.


■ 보스 스케줄러

주간·월간 보스 처치 현황을 캐릭터별로 정리합니다. 캐릭터마다 주간 12마리 한도를 몇 칸이나 썼는지 배지로 보이고, 보스별 파티 구성도 함께 관리할 수 있습니다.


■ 보스 수익

처치한 보스의 결정석 수익을 자동으로 계산합니다. 파티원 수로 나누거나 내 몫을 %로 적어 실제 수령액으로 집계되고, 캐릭터별·기간별 합계와 메이플 ID마다 주간 결정석 판매 한도(90개) 소진량을 한 화면에 모아 봅니다. 한도를 넘긴 처치는 0 메소로 셉니다. 지난 기록도 그대로 남아 날짜별로 되짚어볼 수 있습니다.


■ 아이템 드롭

보스별 드롭 아이템을 아이콘에서 탭 한 번으로 기록합니다. 보스 반지 상자·칠흑 장신구 상자처럼 개봉 결과가 갈리는 아이템은 실제로 나온 것을 골라 저장하고, 기록한 아이템은 시세로 환산돼 보스 수익 합계에 더해집니다. 전 기간 히스토리에서 언제 무엇이 떴는지 한 번에 볼 수 있습니다.


■ 인벤토리

팔지 않고 가진 아이템을 게임 인벤토리처럼 칸으로 모아 봅니다. 가격을 적지 않은 보스 드롭, 보관한 솔 에르다 조각, 다른 경로로 얻은 아이템이 한 곳에 모이고, 칸을 눌러 팔거나 남은 개수를 고칩니다.


■ 가계부

수익과 지출을 한 달 또는 한 주 달력으로 봅니다. 보스 수익과 아이템 드롭 기록은 다시 적지 않아도 처치한 날짜에 그대로 들어옵니다.

지출은 세 가지 방법으로 적습니다. 스타포스·큐브·잠재 재설정에 쓴 메소는 강화 사용 내역에서 읽어 자동으로 잡히고, 주문서와 컨텐츠 입장료·버프 아이템은 목록에서 골라 적고, 그 밖의 지출은 직접 적습니다. 다른 캐릭터나 챌린저스 월드로 메소를 옮길 때 든 수수료도 지출로 적을 수 있습니다. 대리강화를 맡겼다면 강화 장비 줄에서 실제로 낸 금액으로 비용을 고칠 수 있습니다.

아이템을 사고팔 때는 자주 거래되는 아이템을 그림 목록에서 고르고 메모를 남길 수 있습니다. 사고판 기록은 거래 내역에서 기간·캐릭터·아이템 이름으로 찾아봅니다.

사냥 수입은 계산기로 냅니다. 사냥터와 시간, 사용한 버프를 고르면 캐릭터에 붙어 있는 메소 획득량과 레벨 차이 페널티까지 반영해 금액을 계산합니다. 직접 입력도 됩니다.


■ 통계

수입과 지출을 주간·월간으로 모아 봅니다. 순수익과 그 추이, 캐릭터별 수익, 수입·지출 내역, 보스별 수익, 사냥 수입, 시작 날짜부터 쌓인 누적 순수익을 카드로 보여줍니다.


■ 유틸리티

MASPI(베타)로 드롭 아이템의 일일 기준가와 시세 지수를 그래프로 봅니다. 판매 분배금 계산기로 함께 잡은 아이템을 판 값을 인원수로 나눠 보고, 정산 금액을 바로 복사합니다. 주간 보스 수입 계산기로는 캐릭터별로 보스를 골라 한 주 결정석 수입을 계산하고, 결과를 기록으로 남겨 둘 수 있습니다.


■ 넥슨 공지 알림

게임 공지 사항과 업데이트 안내, 썬데이 메이플, 캐시 아이템 소식을 앱에서 받아봅니다. 받을 종류는 설정에서 하나씩 켜고 끌 수 있습니다.


■ 테마

머쉬맘·혼테일·레테·렌·엔젤릭버스터·검은마법사 여섯 가지 테마로 앱 전체 색을 바꿀 수 있습니다. 캐릭터 얼굴의 머리가 원 밖으로 나오는 오버 프레임도 켤 수 있습니다. 처음 실행할 땐 기기의 다크 모드 설정을 따라갑니다.


▶ 이용 전 준비 사항

이 앱은 넥슨이 공개한 오픈 API로 게임 데이터를 읽어 옵니다. 넥슨 ID로 로그인하면 바로 시작할 수 있습니다. 로그인 대신 openapi.nexon.com에서 발급한 본인의 개인 API 키를 입력해도 됩니다. 키 발급 방법은 앱의 키 입력 화면에서 안내합니다.

다른 넥슨 계정의 캐릭터도 함께 보려면 넥슨 ID로 로그인한 뒤 설정의 계정 관리에서 그 계정의 API 키를 부계정으로 추가해 주세요. API 키는 입력한 기기에만 저장되므로, 다른 기기에서도 부계정 캐릭터를 보려면 그 기기에도 키를 추가해 주세요.

자동 모드에서는 게임 클라이언트의 ‘스케줄러’에 등록한 항목만 보입니다. 등록하지 않은 것은 API로 조회되지 않기 때문입니다. 직접 고르고 싶다면 설정에서 수동 모드로 바꿔 주세요.


▶ 개인정보

별도 회원가입이 없고, 아이디·비밀번호를 받지 않습니다. 앱에서 만든 기록(보스 수익 · 드롭 · 가계부 · 파티 스케줄 등)은 기기와 운영자 서버에 함께 두어, 같은 이용자의 기기끼리 같은 기록을 보여 줍니다. 기기를 바꾸거나 잃어도 기록을 되살리기 위해서입니다. 메이플 ID와 캐릭터 식별자는 되돌릴 수 없는 값(해시)으로만 보내고, API 키와 캐릭터명은 보내지 않습니다. 넥슨 ID로 로그인하면 넥슨의 보안 지침에 따라 로그인 토큰을 운영자 서버가 보관합니다. 드롭 기록에 적은 판매가는 아이템 시세 통계에 쓰입니다. 앱을 고치는 데 참고하려고 어느 화면을 얼마나 보는지 같은 사용 기록도 함께 전송됩니다. 앱에서 기록을 지우면 서버와 다른 기기에서도 지워지고, 계정은 설정에서 언제든 삭제할 수 있습니다.

개인정보 처리방침: https://mapleroutine.store/privacy
문의: https://mapleroutine.store/support


※ 본 앱은 NEXON Korea Corp.의 공식 서비스가 아닌 개인 개발 앱입니다.
Maple Routine is not associated with NEXON Korea
Data based on NEXON Open API
```

### 키워드 (App Store, 100자)

```
메이플스토리,일일퀘,일퀘,주간보스,결정석,아이템드롭,숙제,주간숙제,시세,스케줄러,몬스터파크,메소,가계부,강화비용,스타포스,큐브,사냥터,메획,보스파티,분배금,넥슨,반지상자,대리강화
```

앱 이름의 낱말(`메이플` · `루틴`)은 이미 색인되므로 키워드에 다시 넣지 않는다. 쉼표도 글자 수에 들어간다.

### 출시 노트 (500자)

Play 와 App Store 에 같은 글을 넣는다. 1.1.0 은 App Store 의 `이 버전의 업데이트 사항` 을 Play 에 그대로 붙여 넣었다
(사용자, 2026-12-16). 그래서 아래 글의 `iOS 시스템 탭 바` 줄도 Play 에 함께 나간다.

```
■ 변경 사항
• 앱에서 만든 기록을 서버에도 저장합니다. 업데이트 후 처음 실행하면 이 기기의 기록을 올리는 동안 잠시 기다립니다.

■ 새로운 기능
• 같은 넥슨 ID로 로그인하거나 같은 계정의 API 키를 쓰는 기기끼리 기록이 연동됩니다.
• 컨텐츠 스케줄러에 메이플 ID마다 보는 공유 탭이 추가되었습니다.
• 사냥 수입을 직접 입력할 때도 소재 개수를 적을 수 있습니다.
• 가계부 강화 비용을 대리강화로 낸 금액으로 고칠 수 있습니다.

■ 개선 사항
• 하단 바를 iOS 시스템 탭 바처럼 바꾸고 탭 이동을 빠르게 했습니다.
• 스케줄러 · 보스 관리 · 파티 스케줄 · 통계 · 유틸리티 화면을 새로 다듬었습니다.
• 보스 관리 · 컨텐츠 관리는 ‘저장’을 눌러야 저장됩니다.
• 가계부 하루 목록에서 같은 날 같은 분류의 기록을 한 줄로 묶습니다.
• 첫 실행의 그림 받기와 로그인 뒤 기록 받기를 빠르게 했습니다.
• 여러 버그를 수정했습니다.
```

### 심사 메모 (App Store)

```
[SIGN-IN - PLEASE USE THE TEST API KEY]
No sign-up of our own; the app never asks for an ID or password. Users start in one of two ways that open the same features: "넥슨ID 로그인" (Sign in with NEXON) or a personal NEXON Open API key issued at openapi.nexon.com. NEXON accounts are personal, so we cannot provide one. The test key below is a service-stage key (the app rejects development-stage keys by design).

TEST API KEY:
<App Store Connect 에 직접 붙인다>

NEXON SIGN-IN SCREEN RECORDING:
<영상 링크. App Review 정보에 첨부했으면 "Attached." 로 바꾼다>

[HOW TO REVIEW - about 3 minutes]
1. On the sign-in screen, tap "API 키로 시작하기" (Start with API key) at the very bottom, below the blue NEXON button.
2. In the dialog, tap "그래도 API 키로 시작하기" (Continue with API key).
3. Paste the test key into the sheet and tap "확인" (Confirm). Please paste rather than type.
4. Select one or more characters and tap "계속하기" (Continue). Data loads for several seconds.
5. If asked for the MVP grade, tap "다음" (Next), then "시작하기" (Start).
6. You land on "today". Bottom bar: today, 스케줄러 (Scheduler), 수입·지출 (Income and expense: boss income, cashbook, stats, inventory), 유틸리티 (Utility: MASPI, a beta item price index, and two calculators), 더보기 (More; the gear icon opens settings).
7. Item drops: tap a boss row on 보스 수입 (Boss income). Cashbook entries: the floating + button on 가계부 (Cashbook). Trade history: the 거래 내역 (Trade history) button at the top of 가계부.

[EXPECTED BEHAVIOR, NOT BUGS]
- In the default "자동" (auto) mode, only content registered in the game's in-game Scheduler appears, because NEXON's API returns nothing else. "수동" (manual) mode in settings lets the user pick content.
- NEXON's API data and MASPI values are as of the previous day.
- Weekly data resets Thursday 00:00 KST, so values may legitimately be zero right after a reset.

[PERMISSIONS / THIRD PARTIES]
- Notifications (optional): NEXON notice alerts, party schedule reminders, and a daily 21:00 reminder of unfinished schedules (can be turned off). Reminders are scheduled on the device.
- Network: NEXON Open API. For NEXON sign-in users, NEXON's guidelines keep the login token on our server (api.mapleroutine.store), which calls NEXON on the user's behalf. Our server also serves app notices, game reference data, and daily item price statistics (MASPI). The records users create in the app (boss income, drops, cashbook, inventory, party schedules, notes and more) are stored on our server so that the same user's devices show the same records. Requests are keyed by our session or a SHA-256 hash of the Maple ID; NEXON identifiers are sent only as SHA-256 hashes, and character names are not sent. The app also sends a first-party usage log (screens viewed, save counts, platform, app version). No third-party analytics. Push uses Firebase Cloud Messaging topics. No ads.
- The API key stays on the device and is never sent, not even as a hash.

[LOGIN SERVICES]
Sign in with NEXON is used only to read the user's own MapleStory data from NEXON; the app is a client for NEXON's game-data service (Guideline 4.8). An API key can be used instead.

[ACCOUNT DELETION]
더보기 (More) > gear icon > 앱 정보 및 계정 (App info and account) > 계정 삭제 (Delete account), for every user. The session is removed and the user is signed out at once; after 30 days our server deletes the user's identifiers and the records synced to the server (signing in again before then offers to cancel). Drop sale prices and the usage log remain without the link to the user. Records on the device are kept; 데이터 삭제 (Delete data) on the same screen deletes chosen records on the server and the device.

[AFFILIATION] Not affiliated with or endorsed by NEXON Korea Corp. "Data based on NEXON Open API" is shown at the bottom of Settings.

[CONTACT] If the test key stops working, email support.mapleroutine@gmail.com for a replacement.
```

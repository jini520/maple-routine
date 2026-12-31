# OTA 업데이트

스토어 심사 없이 JS 번들과 에셋을 바꿔 내보내는 기능이다. `expo-updates` 를 쓰고, v1.0.13 바이너리부터
매니페스트는 우리 서버(`/v1/ota/manifest` · `/v1/ota/latest`)가, 번들과 에셋은 같은 앱 박스의 nginx
(`/ota/files/`)가 내준다. 1.0.12 바이너리는 Cloudflare Worker 와 GitHub Releases `live-update-rn` 을 묻고, 그쪽에는
더 이상 발행하지 않는다([[ADR-011]] 결정 2). 앱은 켤 때와, 마지막 확인 뒤 1시간이 지나 백그라운드에서 돌아올 때 새
번들이 있는지 확인한다. 작은 번들은 묻지 않고 받은 뒤 적용할지를 사용자에게 묻는다. 받아 둔 번들을 적용하지 않은 채
10분 넘게 나갔다 돌아오면 묻지 않고 적용한다.

왜 이렇게 만들었는지는 [[ADR-011]](프로토콜 · 발행 · 버전)과 [[ADR-012]](모달 · 적용)에 있다.

## 관련 소스

| 파일 | 하는 일 |
|---|---|
| `native/ports.ts` 의 `LiveUpdatePort` | 확인 · 받기 · 적용 계약 |
| `native/adapters/rn-live-update.ts` | `expo-updates` 구현. `/latest` 로 스토어 업데이트 필요 판정, 표시 버전 결정 |
| `native/live-update.ts` | `isNewerVersion` · 적용 순서(`applyLiveUpdate`) |
| `features/live-update/store.ts` | 상태 열다섯 가지 · 확인 · 묻지 않고 받기 · 적용 · 완료 안내 판정 · 부팅 순서 · 복귀 확인과 복귀 적용(`checkOnReturn`) |
| `features/live-update/use-running-app-version.ts` | 화면에 보이는 앱 버전 |
| `app/UpdatePromptModal.tsx` | 동의 모달. 잠금이 풀린 뒤는 `navigation/AppNavigation.tsx`, 잠긴 동안은 `app/AppShell.tsx` 의 `LockedUpdatePrompt` 가 띄운다 |
| `app/settings/AppUpdateSection.tsx` | `앱 정보` 화면의 현재 버전 · 상태 · `업데이트 확인` |
| `boot.ts` 의 `loadGameData` | 게임 데이터 사본을 읽은 뒤 `checkOnBoot()` 호출 |
| `app/AppShell.tsx` · `hooks/useReturnToForeground.ts` | 앱이 백그라운드에서 돌아오면 나가 있던 시간을 넘겨 `checkOnReturn(awayMs)` 호출 |
| `app/BootSplash.tsx` · `hooks/useBootSplashDone.ts` | 처음 실행에서 OTA 를 적용하는 동안 스플래시를 붙들고, 다 걷힌 뒤에야 모달을 그리게 한다 |
| `native/modal-gate.ts` · `lib/native-modal-gate.ts` | 재시작 직전에 떠 있는 RN `Modal` 을 모두 닫고 iOS 가 다 닫을 때까지 기다린다. 실패하면 되돌린다. core 의 함수가 `ModalGatePort` 로 앱의 게이트를 부른다 |
| `lib/app-version.ts` | 버전 형식 읽기(`x.y.z` · `x.y.z+n`) · 화면 표기 `x.y.z(n)` |
| `storage/last-run-bundle-version.ts` | 마지막으로 실행한 번들 버전(Preferences `lastRunBundleVersion`). 완료 안내 판정에 쓴다 |
| `storage/sqlite/db.ts` 의 `closeBossProfitDb` | 적용 전에 SQLite 를 닫는다. 5초 타임아웃 |
| 서버 `modules/ota/` | 매니페스트와 `latest` 를 `/srv/maple-routine-ota` 에서 읽어 준다 |
| `apps/mobile/scripts/ota-retention.mjs` | 발행 뒤 서버에 남길 파일 고르기(최근 세 번의 발행과 지금 매니페스트) |
| `workers/ota-manifest/` | 1.0.12 바이너리 전용 매니페스트 Worker(`/manifest` · `/latest`). 얼려 두었다 |
| `apps/mobile/scripts/publish-rn-ota.mjs` | 발행 스크립트 |
| `apps/mobile/scripts/ota-runtime-version.mjs` | `IN_REVIEW_RUNTIME_VERSIONS` · `PINNED_RUNTIME_VERSIONS` · 플랫폼 인자 해석 |
| `apps/mobile/scripts/release-note-gap.mjs` | 노트가 없으면 발행을 막는 검사 |
| `apps/mobile/app.json` 의 `runtimeVersion` · `updates` | `fingerprint` 정책 · 매니페스트 주소 · 자동 확인 끔(`checkAutomatically: NEVER`) |

## 앱이 하는 일

| 상태 | 언제 | 화면 |
|---|---|---|
| `checking` | 부팅하거나, 앱이 돌아왔거나, `업데이트 확인` 을 눌렀을 때 | 카드 상태 줄 |
| `up-to-date` | 받을 것이 없고 지문도 맞을 때 | 카드 `최신 버전입니다` |
| `update-available` | 새 번들이 5MB 를 넘을 때 | 모달: 버전 배지 · 다운로드 크기 · `자세히 보기`(핵심 목록) · `다운로드` · 오른쪽 위 닫기 X |
| `confirm-cellular` | 셀룰러에서 받으려 할 때 | 모달. 지금은 도달하지 않는다([[ADR-012]] 결정 5) |
| `downloading` | `다운로드` 를 누른 뒤 받는 중 | 모달: 진행률 막대. 배경을 눌러도 안 닫힌다 |
| `background-downloading` | 5MB 이하 번들을 묻지 않고 받는 중 | 카드 상태 줄만 |
| `ready-to-apply` | 다 받았을 때 | 모달: `지금 적용 (재시작)` · 오른쪽 위 닫기 X |
| `applying` | 적용 중. 10분 넘게 나갔다 돌아와 묻지 않고 적용할 때도 이 상태다 | 모달: 스피너와 `적용하고 있어요`. 버튼 없음 |
| `store-required` | 기기 지문이 받아 주는 목록에 없을 때 | 닫을 수 없는 모달: `스토어로 이동` 하나 |
| `check-error` | 확인 실패 | 카드 상태 줄만 |
| `background-download-error` | 묻지 않고 받다가 실패 | 카드 상태 줄만. 다음 확인 때 다시 받는다 |
| `download-error` | `다운로드` 를 누른 뒤 받기 실패 | 모달(배지 색 `error`): `다시 시도`(다시 받기) · 오른쪽 위 닫기 X |
| `apply-error` | 적용 실패나 12초 초과 | 모달(배지 색 `error`): `다시 시도`(적용만 다시) · 오른쪽 위 닫기 X |
| `unsupported` | 개발 서버처럼 런타임이 없을 때 | 카드 `이 플랫폼에서는 지원되지 않습니다` |

받는 크기는 매니페스트 `extra.sizeBytes` 이고, gzip 으로 압축한 번들의 크기다. 5MB(5,000,000 바이트) 이하면 묻지 않고
받는다([[ADR-012]] 결정 2).

`업데이트를 마쳤어요` 는 상태가 아니라 `justUpdated` 값으로 띄운다. 부팅 때 `lastRunBundleVersion` 과 지금 버전을
`isNewerVersion` 으로 비교해 정하고, 확인이 끝나기를 기다리지 않는다. 저장된 값이 없거나 버전이 내려갔으면(자동 롤백)
띄우지 않는다. 받아 둔 업데이트와 겹치면 완료 안내가 먼저고, 닫으면(`dismissUpdated`) 그 모달이 뜬다. 부팅에 함께 뜰 수
있는 MVP 등급 창과 기록 시작일 창도 완료 안내를 닫은 뒤에 뜬다. 스토어 업데이트가 필요하면
그쪽이 이긴다. 이 판정과 `자세히 보기` 는 [[ADR-052]] 의 릴리스 노트 결정을 따른다.

모든 가운데 모달은 부팅 스플래시(`BootSplash`)가 다 걷힌 뒤에만 그린다(`useBootSplashDone`, [[ADR-062]] 결정 16).

적용은 DB 닫기, 모달 닫기, 커버, 재시작 순서다(`applyLiveUpdate`, [[ADR-012]] 결정 6). `적용하고 있어요` 모달이 떠 있는 채
재시작하면 아이폰에서 그 모달의 투명한 화면이 남아 재시작한 앱의 터치를 모두 막는다. 그래서 재시작 직전에 모달을 닫고
iOS 가 다 닫을 때까지 기다린다([[ADR-012]] 결정 13).

### 부팅 순서

OTA 부팅 확인은 `boot.ts` 의 `loadGameData()` 가 게임 데이터 사본을 읽은 뒤 `checkOnBoot({ locked, firstRun })` 로
부른다([[ADR-012]] 결정 12).

| 켜진 상황 | 하는 일 |
|---|---|
| 사본이 있음 | 앱을 바로 열고, 확인은 따로 돈다 |
| 사본이 아예 없음(처음 실행) | `BootSplash` 를 붙든 채 확인한다. 새 번들이 있으면 크기와 상관없이 받아 바로 재시작하고, 재시작 뒤 완료 안내는 띄우지 않는다. 실패하거나 20초(`FIRST_RUN_HOLD_MS`)가 지나면 스플래시를 걷고 게임 데이터로 넘어간다 |
| 계약 판이 바뀌어 잠김 | 게임 데이터 받기가 확인을 기다린다(상한 5초, `BOOT_CHECK_WAIT_MS`). 새 번들이 있으면 먼저 받고 잠금 화면 위에서 적용을 묻는다(`LockedUpdatePrompt`). 닫기 X 로 닫으면 게임 데이터를 받는다 |

### 앱이 돌아올 때

앱이 백그라운드에서 돌아오면 `AppShell` 이 `checkOnReturn()` 을 부른다. 마지막 확인을 시작한 지
1시간(`RETURN_CHECK_INTERVAL_MS`)이 지났고 상태가 `SETTLED` 에 있을 때만 확인한다. 부팅 확인과 `업데이트 확인` 버튼도
마지막 확인으로 센다. 확인한 뒤는 부팅 때와 같다. 5MB 이하는 받아 두고 적용을 묻고, 스토어 업데이트가 필요하면 닫을 수
없는 모달이 뜬다([[ADR-012]] 결정 14).

아이폰은 앱을 백그라운드에 오래 남겨 두고 다시 열면 이어서 돈다. 부팅 때만 확인하면 앱을 직접 끄지 않는 사용자가 OTA 를
며칠 늦게 받는다. 돌아올 때마다 확인하지 않는 것은 확인 한 번에 서버 요청이 두 번 가기 때문이다.

받아 두고 적용하지 않은 번들이 있으면(`updatePending`) 확인보다 적용이 먼저다. 백그라운드에 10분(`RETURN_APPLY_AWAY_MS`)
넘게 나가 있다가 돌아왔고 상태가 `SETTLED` 이거나 `ready-to-apply` 면, 묻지 않고 `지금 적용 (재시작)` 과 같은 순서로
적용한다. `업데이트 준비 완료` 를 닫기 X 로 닫은 경우와 답하지 않고 나간 경우 둘 다다. 다시 시작한 앱은 `업데이트를
마쳤어요` 를 띄운다. 실패하면 모달 없이 화면과 상태를 되돌리고, 다음에 10분 넘게 나갔다 돌아올 때 다시 적용한다
([[ADR-012]] 결정 15).

앱을 종료하지 않고 JS 만 다시 시작하는 것은 종료에 네이티브 코드가 필요해서다. iOS 에는 종료 API 가 없고, 안드로이드의
`BackHandler.exitApp()` 은 프로세스를 남긴다. 나갈 때가 아니라 돌아올 때 적용하는 것은, 안드로이드가 권한 창이나 넥슨 로그인
브라우저가 뜰 때도 `background` 를 알리기 때문이다. 나갈 때 다시 시작하면 그 흐름이 끊긴다.

화면에 보이는 버전은 OTA 번들이면 매니페스트 `extra.appVersion`, 스토어 바이너리의 번들이면 바이너리
버전이다([[ADR-011]] 결정 10).

## OTA 로 나갈 수 있는 변경

| 바꾼 것 | OTA |
|---|---|
| JS 코드 · 에셋 이미지 · `apps/mobile/src/data/` JSON | 나간다 |
| 네이티브 의존성 · 권한 · `AndroidManifest.xml` · `Info.plist` · `apps/mobile/app.json` 의 네이티브 설정 | 나가지 않는다. 스토어 바이너리를 새로 빌드한다 |
| `apps/mobile/package.json` 의 `version` | 지문이 안 바뀐다. OTA 버전은 여기서 올린다 |
| `apps/mobile/package.json` 의 `scripts` · `apps/mobile/app.json` 의 어떤 값이든 | 지문이 바뀐다. 스토어 바이너리가 그 번들을 받지 못한다 |

## OTA 발행 절차

이 절은 위에서부터 순서대로 따른다. 지문이 다른 트리에서 발행하면 스토어 사용자 전체가 닫을 수 없는 스토어
업데이트 모달에 막히고, 되돌리려면 맞는 트리에서 다시 발행해야 한다. 정적 검사를 다 통과한 번들이 안드로이드
그림을 전부 빈칸으로 만든 적도 있다(1.0.7).

### 시작하기 전에: 지금 상태부터 본다

메모나 이전 대화에 적힌 버전을 믿지 않는다. 발행할 때마다 아래 네 가지를 직접 확인한다.

1. 지금 서버에 발행돼 있는 것. 캐시를 피하려고 `t=` 를 붙인다. 두 값이 `null` 이면 아직 서버로 발행된 적이 없다.
   주소는 발행할 트리의 `apps/mobile/app.json` 에 있는 매니페스트 주소의 서버다(아래 `서버와 Worker` 의 주소 표). main 과 develop 은
   모두 api 다.

   ```bash
   curl -s "https://api.mapleroutine.store/v1/ota/latest?platform=ios&t=$(date +%s)"
   curl -s "https://api.mapleroutine.store/v1/ota/latest?platform=android&t=$(date +%s)"
   ```

2. 스토어에 게시된 버전. iOS 는 `https://itunes.apple.com/lookup?bundleId=com.mapleroutine.app&country=kr`
   의 `version` 이다. `country=kr` 이 없으면 빈 결과가 온다. Android 는 Play 상세 페이지의 버전이다.
3. 그 스토어 바이너리를 빌드한 커밋. 커밋 메시지가 `chore(release):` 로 시작하는 버전 올림 커밋이다.
4. develop 에만 있고 main 에 없는 앱 코드. main 에서 발행하면 이것이 빠진다. 발행하기 전에 빠지는 PR 을 사용자에게
   알린다. 알리지 않으면 사용자는 머지한 것이 모두 나간다고 알고, 빠진 것을 내려고 발행을 한 번 더 하게 된다.
   첫 명령이 아무것도 내지 않으면 빠지는 것이 없다. 둘째 명령이 그 PR 을 낸다(main 을 받은 `chore/merge-…` 는 뺀다).

   ```bash
   git diff --stat origin/main origin/develop -- apps/mobile/src packages/core packages/tokens | tail -1
   git log --merges --first-parent --format=%s origin/main..origin/develop -- apps/mobile/src packages/core packages/tokens
   ```

### 발행할 트리를 고른다

OTA 번들은 스토어 바이너리와 지문이 같은 트리에서만 받힌다. 그래서 발행 트리는 **스토어 바이너리를 빌드한 커밋
위에 JS 변경만 더한 트리**다. main 은 출시된 것만 담으므로([[ADR-188]] 결정 1) 이 트리는 main 에서 딴
`hotfix/<slug>` 다.

- main 에서 `hotfix/<slug>` 를 딴다. 고침 · 버전 올림 · 노트를 그 브랜치에 커밋하고 그 트리에서 발행한다
  ([[ADR-188]] 결정 6).
- 릴리즈 대기 버전의 첫 OTA 는 `patch/x.y.z` 의 트리에서 낸다. 그 버전이 게시되고 release 가 main 에 머지된 뒤, main 을
  머지한 `patch/x.y.z` 를 main 으로 PR 하고 그 트리에서 발행한다([[ADR-188]] 결정 12).
- 사용자가 그 변경을 어느 버전에 내기로 했는지 이슈 마일스톤으로 확인한다. 마일스톤이 다음 스토어 버전이면
  OTA 로 내지 않고 develop 으로 보낸다.
- develop 에 모인 새 버전의 작업을 사용자가 OTA 로 내기로 하면, main 에서 딴 `hotfix/<slug>` 에 develop 을 머지하고 그
  트리에서 발행한다([[ADR-188]] 결정 6). 그 이슈의 마일스톤은 이 OTA 의 것으로 옮긴다. 발행하기 전에 아래 `준비` 4 로
  그 트리의 지문이 스토어 바이너리와 같은지 잰다. develop 에 네이티브 변경이 있으면 지문이 달라 이 방법으로 낼 수 없다.

### 준비

1. 스크립트의 `OTA_HOST` 로 `ssh` 가 비밀번호 없이 열려야 한다. 루트 · api 두 주소 모두 앱 박스(`ubuntu@158.179.175.230`)가
   낸다(아래 `서버와 Worker` 의 주소 표). 스크립트가 rsync 로 그 박스의 `/srv/maple-routine-ota` 에 올린다.
   디렉터리가 없으면 서버 README 의 OTA 절대로 만든다. macOS 의 기본 rsync 는 openrsync 라 GNU rsync 의 옵션 일부를
   모른다(`--chmod=F644` 가 그랬다). 그래서 스크립트는 올릴 파일의 권한을 로컬에서 644 로 맞추고 rsync 에는 `-a` 만 준다.
2. `apps/mobile/package.json` 의 `version` 을 올린다. 새 버전이면 `x.y.z`, 같은 버전의 버그 수정이면 `x.y.z+n`
   (`n` 은 1 부터)이다. `apps/mobile/app.json` 의 `expo.version` 은 건드리지 않는다. 그 값은 스토어 버전이고 지문
   재료다.
3. `packages/core/constants/release-notes.ts` 에 노트를 쓴다. 기본 버전(`1.0.12+5` 면 `1.0.12`)의 노트에 `items` 와
   `highlights` 가 둘 다 있어야 한다. 패치면 기본 버전 노트의 `highlights` 는 그대로 두고, `items` 끝에 그 패치의
   줄을 더하며 문장 끝에 `(1.0.13(6) 추가)` 처럼 화면 표기의 패치 버전을 붙인다(사용자 지정 2026-11-09). 5MB 이하
   OTA 는 묻지 않고 받아 `highlights` 를 펼치는 모달이 뜨지 않고, 사용자는 업데이트를 마친 뒤 노트 화면의 `items`
   만 본다. 그래서 `highlights` 를 패치 줄로 바꾸면 기본 버전의 핵심 줄만 사라지고 패치 내용은 어디에도 안 보인다.
4. 스토어 바이너리를 빌드한 트리에서, 그 바이너리를 스토어에 올린 뒤에 발행한다. 발행할 트리의 지문이
   스토어 바이너리의 지문과 같은지 확인한다. 다르면 번들이 가지 않을 뿐 아니라,
   `latest-<platform>.json` 이 새 지문으로 덮여 그 스토어의 사용자 모두가 닫을 수 없는 스토어 업데이트
   모달에 막힌다.

   ```bash
   cd apps/mobile
   pnpm exec expo-updates runtimeversion:resolve --platform ios
   pnpm exec expo-updates runtimeversion:resolve --platform android
   ```

   비교할 값은 스토어 바이너리 안의 `EXUpdates.bundle/fingerprint`(iOS 아카이브)와
   `base/assets/fingerprint`(AAB)다. 지금 발행돼 있는 값은 아래로도 볼 수 있다.

   ```bash
   curl -s "https://api.mapleroutine.store/v1/ota/latest?platform=ios&t=$(date +%s)"
   ```

5. 워크트리에서 발행한다면 git 이 무시하는 다음 파일을 **스토어 바이너리를 빌드한 체크아웃**에서 복사한다. 모두 지문 재료라서
   빠지거나 다르면 코드가 같아도 지문이 달라진다. 본 체크아웃이 develop 에 있으면 그 파일이 바이너리를 빌드한 때와 다를 수
   있다. 1.1.0+1 은 본 체크아웃에서 복사해 iOS 지문이 달랐고, 1.1.0 을 빌드한 워크트리에서 복사해 맞췄다.

   | 파일 | 바뀌는 지문 |
   |---|---|
   | `apps/mobile/.env` | 둘 다. `apps/mobile/app.config.js` 가 읽는다 |
   | `apps/mobile/android/keystore.properties` | android |
   | `apps/mobile/ios/.xcode.env.local` | ios |
   | `apps/mobile/ios/app.xcodeproj/project.xcworkspace/` · `apps/mobile/ios/app.xcworkspace/xcshareddata/` | ios. 빌드한 체크아웃에 있는 쪽만 둔다 |

   워크트리를 새로 만들어 node_modules 를 깔았다면 main 에서 딴 hotfix 라도
   `node_modules/@react-native-masked-view/masked-view/android/src/main/AndroidManifest.xml` 도 바이너리를 빌드한 체크아웃에서
   복사한다. 새로 깐 파일에는 `package` 속성이 있고 바이너리를 빌드한 체크아웃의 파일에는 없다. 스토어 바이너리는 속성이 없는
   쪽으로 빌드됐고, 이 파일 하나로 두 지문이 함께 바뀐다(1.0.12+6 · 1.1.0+7 에서 확인).

   node_modules 는 발행하는 트리에서 저장소 루트의 `pnpm install --frozen-lockfile` 로 깐다. 다른 체크아웃의 node_modules 를
   복제하면 그 체크아웃의 패치(`apps/mobile/patches/`)와 패키지 버전이 함께 따라와, 패치가 고친 네이티브 파일 때문에 그 플랫폼의
   지문이 달라진다. 같은 디스크의 pnpm 패키지 저장소에서 파일을 가져와 깔아서 새로 까는 데 30초가 안 걸린다(이 맥에서 23초).

6. 업로드했지만 아직 게시되지 않은 스토어 바이너리가 있으면 그 지문이 `IN_REVIEW_RUNTIME_VERSIONS` 에 있는지 본다
   ([[ADR-011]] 결정 6). 없이 발행하면 발행이 서버 목록을 다시 쓰면서 그 지문을 지워 TestFlight 와 심사 담당자의 앱이 잠긴다.
7. `PINNED_RUNTIME_VERSIONS` 는 비어 있어야 한다. 값이 있으면 스크립트가 멈춘다([[ADR-011]] 결정 7).
8. `apps/mobile/.env` 의 `EXPO_PUBLIC_ENHANCEMENT_RECOMPUTE` 에 `foundation/release.md` 의 `빌드하기 전에` 4 의 표에 있는 요청이
   모두 있는지 본다. OTA 번들에도 이 값이 구워진다. 빠지면 그 OTA 를 받은 기기가 지난 날을 다시 받지 않는다.

### 실행

```bash
node apps/mobile/scripts/publish-rn-ota.mjs                    # 두 플랫폼
node apps/mobile/scripts/publish-rn-ota.mjs --platform ios     # 한 플랫폼만. --platform=android 도 된다
```

`--platform` 을 주면 빌드, 지문 계산, 매니페스트와 `latest-<platform>.json` 쓰기, 왕복 확인이 모두 그
플랫폼에만 적용된다. 두 스토어의 바이너리가 따로 게시될 때 쓴다. 모르는 값을 주면 바로 멈춘다.

스크립트가 하는 일은 이 순서다.

| 단계 | 하는 일 | 멈추는 경우 |
|---|---|---|
| 빌드 전 | `apps/mobile/package.json` 버전 형식 확인, 노트 확인, 고정한 지문 확인 | 형식이 틀림 · 노트나 `highlights` 가 없음 · `PINNED_RUNTIME_VERSIONS` 에 값이 있음 |
| `[1/5]` | `npx expo export --platform … --output-dir dist` | |
| `[2/5]` | `npx expo-updates runtimeversion:resolve` 로 플랫폼별 지문 계산 | 지문이 파일 이름으로 쓸 수 없는 값임 |
| `[3/5]` | 서버 `files/` 에 이미 있는 파일 이름 조회 | 디렉터리를 읽지 못함 |
| `[4/5]` | 없는 파일만 올린다. 번들은 `bundle-<platform>-<sha256>.hbc` 이름으로, gzip 압축본은 그 뒤에 `.gz` 를 붙여 올린다 | |
| `[5/5]` | `manifest-<platform>-<지문>.json` 과 `latest-<platform>.json` 을 덮어 올린다. 이어서 `releases.json` 에 이번 발행을 적고, 최근 세 번의 발행과 지금 매니페스트가 쓰지 않는 파일을 지운다 | |
| `[6/6]` | 기기와 같은 헤더로 매니페스트를 요청하고, 번들을 서버에서 내려받아 푼 내용의 해시를 비교한다 | `appVersion` 이 안 맞음 · 응답이 200 이 아님 · 번들이 gzip 으로 오지 않음 · 번들 해시가 다름 |

마지막 줄에 `완료: <버전> 배포됨 (ios=… android=…)` 이 찍히면 끝이다.

### 발행 뒤

- 실기기에서 업데이트를 받고 그림이 제대로 나오는지 본다. 정적 검사를 다 통과했는데 안드로이드
  이미지가 모두 빈칸으로 나온 적이 있다([[ADR-011]] 결정 7).
- `[6/6]` 에서 멈췄고 메시지가 지문을 가리키면, 발행 도중이나 뒤에 `apps/mobile/android/` · `apps/mobile/ios/` · `apps/mobile/app.json` 이
  바뀌지 않았는지 본다. 네이티브를 바꾼 것이라면 그 변경은 OTA 로 나가지 않는다. 스토어 바이너리를 새로
  빌드해야 한다.
- 스토어 심사에서 반려돼 네이티브를 고쳐 다시 빌드했다면 지문이 바뀐다. 새 바이너리를 빌드한 트리에서 다시
  발행하고, `IN_REVIEW_RUNTIME_VERSIONS` 의 값도 새 지문으로 바꾼다.
- 서버에는 최근 세 번의 발행이 쓰는 파일만 남는다. 그보다 옛 번들로 되돌리려면 그 커밋에서 다시 발행한다.
- 버전 올림과 노트를 `chore(release): OTA <버전> ...` 커밋으로 `hotfix/<slug>` 에 남기고 PR 로 main 에 넣는다.
  머지는 merge commit 으로 한다. squash 하면 발행한 트리의 커밋이 main 에서 사라져, 다음 발행 때 같은 트리를 다시
  만들 수 없다. 머지 전에 `node scripts/adr-number.mjs` 가 종료 코드 0 으로 끝나는지 본다([[ADR-188]] 결정 8).
- main 에 머지한 뒤 곧바로 main 을 develop 으로 머지한다([[ADR-188]] 결정 7). 미루면 다음 스토어 바이너리에 이
  고침이 빠진다.

### 서버로 처음 발행한 기록

v1.0.13 바이너리부터 서버에서 받는다. 첫 발행은 1.0.13+1(2026-11-06)이다.

- 스크립트는 `[6/6]` 까지 통과했다. 처음에는 `[4/5]` 에서 멈췄다. openrsync 가 `--chmod=F644` 를 몰라서다(위 `준비` 1).
  `[5/5]` 전에 멈추면 매니페스트와 `latest` 를 쓰지 않으므로 기기에는 아무 일이 없다.
- 실기기가 gzip 으로 온 번들을 받아 적용하는지는 아직 보지 않았다. 안드로이드는 `expo-updates` 가 압축을 푸는
  코드를 확인했고, iOS 는 기기에서 확인하지 않았다([[ADR-011]] 결정 13). iOS 가 받지 못하면 다음 실행에도 옛
  번들이 뜬다. 서버 쪽에서는 nginx `access.log` 에서 기기가 `bundle-<platform>-*.hbc` 를 200 으로 받아 갔는지 본다.
- 1.0.12 바이너리는 서버를 묻지 않는다. 서버로 발행해도 1.0.12 사용자에게는 아무 일이 없다. 1.0.12 는 발행이 아니라
  이슈 #810 의 손 절차로 2026-11-06 에 잠갔다.

### 스토어 게시 뒤 옛 바이너리 잠그기

1. 새 바이너리를 **업로드하면 그 자리에서** 지문을 등록한다(`foundation/release.md` 의 `업로드하면 곧바로: 지문 등록`).
   서버 `latest-<platform>.json` 목록에 손으로 더하고, 같은 값을 `IN_REVIEW_RUNTIME_VERSIONS` 에 커밋한다. 이 커밋은 핫픽스
   기준 트리에서 딴 `hotfix/<slug>` 로 main 에 머지한다. 심사 동안 내는 OTA 는 그 트리에서 발행하므로, 값이
   `release/x.y.z` 에만 있으면 그 발행이 TestFlight 와 심사 담당자의 앱을 잠근다.
2. 게시를 조회로 확인한다(iTunes Lookup `country=kr` 의 `version` · Play 상세 페이지의 버전).
3. `release/x.y.z` 를 main 에 머지한 뒤, main 에서 딴 `hotfix/<slug>` 에서 그 플랫폼의 값을 비우고 커밋한다. 그
   트리에서 그 플랫폼의 OTA 를 한 번 발행한다. 이 트리의 발행 지문이 새 바이너리의 것이라 `latest-<platform>.json` 의
   목록에서 옛 지문이 빠지고, 그때부터 옛 바이너리가 잠긴다. 값을 비우는 것은 정리다. 이 트리에서는 그 값이 발행 지문과
   같아 한 번만 실린다. **옛 트리에서 값을 비우면 안 된다.** 목록이 옛 지문 하나가 되어 새 바이너리가 잠긴다.

잠그기 전에 잠금 코드가 들어 있는 번들을 실기기에서 확인한다. 옛 지문을 뺀 뒤에는 발행 스크립트로 그
바이너리를 고칠 수 없다.

v1.0.13 은 이 절차를 건너뛰었다. 서버의 `latest-<platform>.json` 이 아직 없어 심사 중인 1.0.13 바이너리가 잠길 일이
없었기 때문이다. 1.0.12 의 `latest` 는 GitHub 에 있어서 #810 의 손 절차로 잠갔다(2026-11-06). v1.0.14 부터는 이 절차를
그대로 쓴다. 1.0.13 은 2026-11-20 에 patch 의 첫 OTA 1.0.14+1 로 잠갔다(사용자 선택, 잠금과 patch 고침을 한 번에 냈다).
발행 뒤 서버 목록에는 1.0.14 지문만 남았다.

## 서버와 Worker

| 경로 | 내주는 곳 | 응답 |
|---|---|---|
| `GET /v1/ota/manifest` | 서버 | 요청 헤더 `expo-platform` · `expo-runtime-version` 에 맞는 `manifest-<platform>-<지문>.json` 에 `expo-protocol-version: 1` 을 붙여 준다. 없거나 헤더 값이 이상하면 204 |
| `GET /v1/ota/latest?platform=` | 서버 | `latest-<platform>.json`. 아직 없으면 `{ "runtimeVersion": null, "appVersion": null }` |
| `GET /ota/files/<이름>` | nginx | 번들과 에셋. 번들은 `gzip_static` 이 옆의 `.gz` 를 `content-encoding: gzip` 으로 내준다 |

`workers/ota-manifest/` 는 1.0.12 바이너리만 묻는다. 같은 두 경로(`/manifest` · `/latest`)를 GitHub Releases
`live-update-rn` 에서 읽어 준다. 발행 스크립트는 더 이상 그쪽에 쓰지 않는다. 1.0.12 는 2026-11-06 에 잠갔고(그 릴리스의
`latest-<platform>.json` 이 v1.0.13 의 지문만 받는다). Worker 나 릴리스를 지우면 1.0.12 의 잠금이 풀리므로, Worker 요청이
끊긴 뒤에 걷는다([[ADR-011]] 결정 2, 이슈 #810 2단계).

매니페스트 주소(`apps/mobile/app.json` 의 `expo.updates.url`)는 네이티브 설정이라, 바꾸면 스토어 바이너리를 새로 빌드해야 한다.
`apps/mobile/ios/app/Supporting/Expo.plist` 의 `EXUpdatesURL` 과 `AndroidManifest.xml` 의 `EXPO_UPDATE_URL` 도 같은 값이어야 한다.
`apps/mobile/src/__tests__/server-domain-policy.test.ts` 가 셋이 같은지와, 발행 스크립트의 `FILES_BASE` 가 같은 서버인지 본다.

| 바이너리 | 매니페스트 주소 | 번들 · 에셋 주소(`FILES_BASE`) | 올리는 박스(`OTA_HOST`) | 발행하는 트리 |
|---|---|---|---|---|
| 1.0.13 · 1.0.14 | `https://mapleroutine.store/v1/ota/manifest` | `https://mapleroutine.store/ota/files` | 없다 | 없다. 잠근 바이너리라 더 내지 않는다(아래) |
| 1.1.0 부터 | `https://api.mapleroutine.store/v1/ota/manifest` | `https://api.mapleroutine.store/ota/files` | 앱 박스 | main 에서 딴 hotfix · 릴리즈 대기 단계의 patch |

- 1.1.0 의 주소는 도메인을 나누며 api 로 바꿨다([[ADR-016]] 결정 14). 매니페스트 주소는 지문 재료라서 1.1.0 의 지문은 1.0.14
  와 다르다. 1.1.0 은 새 스토어 바이너리이므로 그래야 맞다. 그래서 1.1.0 부터의 트리에서 발행한 번들은 1.0.14 바이너리가 받지 못한다.
- 1.0.14 까지의 바이너리는 1.1.0 전환 때 잠가서(아래) 발행하는 트리가 없다. 발행 스크립트는 받는 지문 목록을 그 트리의 지문과
  `IN_REVIEW_RUNTIME_VERSIONS` 로 다시 쓴다. 두 주소가 같은 목록을 읽으므로, 옛 트리에서 발행하면 1.0.14 의 잠금이 풀리고 1.1.0 의
  지문이 목록에서 빠질 수 있다.
- 발행 스크립트의 왕복 확인(`[6/6]`)은 그 트리의 `apps/mobile/app.json` 에 있는 매니페스트 주소로 묻는다. 1.1.0 부터의 트리에서 내면 api 로 묻는다.
- 두 주소의 OTA 는 앱 박스 한 곳에 있다. 루트와 api 의 `/v1/ota/` 가 같은 서버로 가고, `latest-<platform>.json` 과 번들 · 에셋도
  같은 `/srv/maple-routine-ota` 를 읽는다. 1.1.0 전환(2026-12-17) 때 1.1.0 의 목록을 DB 박스에서 앱 박스로 옮기고 1.0.14 의
  지문을 뺐다([[ADR-099]] 결정 43 · 64). 그래서 1.0.14 바이너리는 루트로 물어도 1.1.0 지문만 든 목록을 받아 스토어 업데이트
  모달을 본다.

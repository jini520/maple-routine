# 프로젝트: 메이플 루틴 (Maple Routine)

## 기술 스택
- React Native(Expo · Hermes · Metro) 앱 하나로 Android 와 iOS 를 낸다 ([[ADR-005]])
- pnpm 작업 공간. 앱은 `apps/mobile` 에, 웹(Next.js, 아직 내지 않음)은 `apps/web` 에, 앱과 웹이 함께 쓰는 로직은 `packages/core` 에, 글자 계단(`typography.cjs`) · 아이콘 좌표(`icon-paths.ts`) · 스플래시의 잎과 이름 글자(`splash-leaf.ts` · `splash-wordmark.ts`) · 보스 난이도 배지 색(`difficulty-badge.ts`) · 고가 드롭의 오로라 색(`aurora.ts`) · 고가 드롭 연출의 배경색과 아이템 자리(`drop-effect.ts`)는 `packages/tokens` 에 있다. 앱과 웹은 core 를 `@maple-routine/core/<경로>` 로 가져온다. 패키지는 루트에서 `pnpm install` 로 한 번에 깐다 ([[ADR-005]] 결정 4)
- TypeScript
- NativeWind (Tailwind v3 문법을 RN 스타일로 컴파일)

## 아키텍처 규칙
- CRITICAL: `features/*` 코드에서 로컬 저장소·네이티브 API(알림 · 푸시 · 클립보드 등)에 직접 접근하지 말 것. 반드시 `storage/`·`native/` 어댑터 레이어를 거칠 것. `app/` 은 `storage/` 에서 타입만 가져오고 저장된 값은 `features/` 를 거칠 것 ([[ADR-004]] 결정 1 · 8)
- CRITICAL: 게임 레퍼런스 수치 데이터(보스 목록·결정 가격·드랍 테이블. 원본은 서버 표이고 앱 번들에는 없다. 테스트 fixture 는 `packages/core/__fixtures__/game-data/`)는 AI가 임의로 추정해 하드코딩하지 말 것. 반드시 사용자(도메인 전문가) 확인을 거쳐 반영할 것 ([[ADR-019]] 결정 1)
- CRITICAL: **넥슨 Open API 를 부르거나 그 응답을 다루는 코드를 쓰기 전에 `docs/foundation/nexon-api/agent-guide.md` 를 읽고 따를 것.** 넥슨이 AI 에이전트용으로 낸 가이드의 원문이다. 재시도하면 안 되는 에러 코드나 식별자(ocid)를 다루는 법처럼, 코드만 봐서는 알 수 없는 넥슨 쪽 규칙이 거기 있다. 가이드가 우선이지만, 메이플스토리 경로를 직접 불러 잰 `docs/foundation/nexon-api.md` 의 실측이 더 맞을 수 있다. 둘이 다르면 어느 쪽을 따를지 스스로 정하지 말고 사용자에게 물을 것
- 화면은 `app/`, 기능별 상태·로직은 `features/`, 공용 UI는 `components/`, 타입은 `types/`, 범용 유틸은 `lib/`에 분리
- CRITICAL: `packages/core` 는 `react-native` · Expo 같은 플랫폼 패키지를 가져오지 말 것. 웹도 core 를 쓰기 때문이다. 플랫폼 기능은 `native/ports.ts` 에 포트를 두고 앱의 어댑터를 꽂는다. `packages/core/__tests__/package-boundary-policy.test.ts` 가 검사한다 ([[ADR-005]] 결정 8)

## 문서
- 설계 문서는 기능 단위로 계층화됨. `docs/README.md`가 인덱스(기능→문서→소스 파일)다. 작업 전 여기서 read/write 대상 문서를 판단할 것
- `docs/features/*`(기능마다 지금 하는 일. 앱과 웹이 한 문서를 함께 쓰고, 화면과 UX 가 갈리는 곳은 문서 안에서 `## 앱` · `## 웹` 으로 나눈다([[ADR-003]] 결정 11)) · `docs/foundation/*`(공통 토대: product·architecture·navigation·design-system(규칙 문서는 `design-system/` 아래)·nexon-api·error-resilience·game-data·server·server-sync·release·writing) · `docs/persistence/*`(기기 저장소)
- ADR: `docs/ADR.md` 가 인덱스이고 전문은 `docs/adr/` 에 파일 하나씩 있다. 필요한 ADR만 열고 **ADR 전체를 컨텍스트에 로드하지 말 것**. 파일 이름 규칙 · 카테고리 표 · 문서 형식은 `docs/ADR.md` 머리에 있다
- CRITICAL: ADR 파일 이름은 `ADR-{번호목록}_{카테고리}_{기능}.md` 다(예: `ADR-001+010_boss-profit_drop-records.md`). 번호는 세 자리이고 여러 개면 `+` 로 잇는다. 카테고리는 카테고리 표의 slug 만 쓰고, 기능은 코드에 있는 이름을 영어 slug 로 쓴다. 대괄호 · 쉼표 · 공백 · 한글은 넣지 않는다. 대괄호는 zsh 의 패턴 문자이고, 한글은 macOS 와 GitHub 의 유니코드 정규화가 달라 같은 파일이 다른 이름으로 잡히기 때문이다
- CRITICAL: **한 기능의 결정은 한 파일에 둔다.** 그 기능의 결정이 바뀌면 새 파일을 만들지 말고, 새 번호를 파일 이름에 `+NNN` 으로 덧붙인 뒤 같은 파일에 이어 쓸 것. 문서끼리는 경로가 아니라 번호(`[[ADR-NNN]]`)로 가리킨다. 파일 이름은 바뀌어도 번호는 남기 때문이다
- CRITICAL: ADR 상태는 **🟢 유효 · ⚪ 미구현 둘뿐**이다. 결정 일부가 뒤집히면 죽은 결정을 본문에서 지우고 남은 결정만으로 다시 쓸 것(옛 내용은 git 히스토리에 있다). 결정이 전부 죽으면 파일을 지우고, 인덱스 행과 문서의 `[[…]]` 인용도 걷는다. 죽은 정책이 파일에 남아 있으면 다음 세션이 그것을 읽고 되살리기 때문이다
- CRITICAL: 문서·주석·앱 문구를 **읽히게 쓸 것** ([[ADR-003]] 결정 3~6). 셋을 지킨다. ① **코드에 실제로 있는 것의 이름**을 쓴다(그 말로 `apps/mobile/src/` · `packages/core/` 를 검색해 안 나오면 바꾼다. `벽지`·`층`·`갈래` 같은 비유 금지). ② **결론만 쓰지 말고 이유를 같은 자리에** 쓴다. 한 문장에 개념을 셋 넣지 말고 문장을 나눈다. ③ **장식 기호를 쓰지 않는다**. `—`(문장을 끊거나 괄호로) · `«»`(없애고 볼드로) · `「」`(앱 문구는 곡선 따옴표 `‘’`, 문서는 백틱). 가운뎃점 `·` 은 그대로 쓴다
- CRITICAL: **소스 주석에 `[[ADR-NNN]]` 을 쓰지 말 것** ([[ADR-003]] 결정 8). 참조는 한 방향이다. ADR 이 파일 경로·심볼을 가리키는 것은 결정이 코드를 관리하는 일이고, 그 반대에는 권한이 없다. 인용 대신 **이유를 그 자리에 한 줄로** 적고, 적을 이유가 없으면 주석째 지울 것. 찾는 길은 `docs/README.md` 가 기능→문서→소스로 낸다.
- 주석은 JSDoc(`/** */`)으로 **역할만** 쓸 것 ([[ADR-003]] 결정 9 · 10). 태그는 `@param`(위치 인자) · `@example`(쓰는 법, 실제 호출부에서) · `@returns`(자명하지 않을 때) · `@see` 넷. `@use` 는 JSDoc 태그가 아니다. 경위·계측값·라이브러리 소스 인용은 안 적고, **어기면 버그가 나는 값만** 한 줄로 남긴다. 문장은 `~한다` 보다 **명사로 끝낼 것**(`무한 반복시키는 훅`)
- ADR 규칙은 `__tests__/adr-policy.test.ts` 가 검사한다. 파일 이름 · 카테고리 · 번호 중복 · 배지 · 번호 기록 · 인덱스 · `[[ADR-NNN]] 결정 N` 인용, 그리고 소스(`docs/` · `*.md` 밖의 저장소 파일)에 ADR 번호가 없는지 본다. 결정은 **`### 결정 N.` 제목**으로 쓸 것(그래야 `결정 N` 인용을 검사할 수 있다)
- ADR 의 `## 테스트` 표에 그 결정을 지키는 테스트와 확인하는 것을 적을 것. 값 하나를 그대로 비교하거나 입출력이 뻔한 테스트는 만들지 않는다
- CRITICAL: **문서는 항상 최신 결정을 담는다.** 대화에서 결정이 정해지거나 바뀌면 그 자리에서 해당 ADR 과 문서를 고칠 것. 메모리나 이슈에만 적고 끝내지 않는다. 메모리는 다음 세션의 Claude 만 읽고 이슈는 닫히면 묻히므로, 문서와 다른 결정이 남으면 다음 작업이 문서에 남은 옛 결정을 따른다. 아직 구현하지 않은 결정은 ⚪ 미구현 ADR 로 적는다. 결정을 고칠 때는 그 결정을 적은 모든 문서(ADR · `docs/features/*` · `docs/persistence/*` · 이 파일)를 검색해 함께 고친다
- CRITICAL: **결정이 전제를 바꾸면 새 이름이 아니라 옛 전제의 말로 `docs/` 전체(ADR 포함)와 `CLAUDE.md` · `README.md` 를 찾아, 그 전제 위에 쓴 문장을 같은 작업에서 고칠 것.** 문장을 더할 때는 같은 문단의 어긋나는 문장도 함께 고친다. 새 이름으로 찾으면 이미 고친 문서만 나와서, 기기 간 동기화를 구현한 뒤에도 `기록은 기기에만 있다` 는 문장이 문서 곳곳에 남았다 ([[ADR-188]] 결정 14)
- CRITICAL: **구현하기 전의 결정과 앞으로 바뀔 일은 ⚪ ADR 에만 적을 것.** 🟢 ADR 과 `docs/features` · `docs/foundation` · `docs/persistence` 는 지금 트리에 구현된 것만 적고, 그 고침은 구현과 같은 PR 에 넣는다. 문서만 먼저 머지할 때는 ⚪ ADR 만 넣는다. 🟢 문서에 `(1.0.15 에서 바뀐다)` 같은 메모를 달면 구현한 PR 이 자기 문서만 고쳐 메모가 남고, 기능 문서에 먼저 적은 동작은 구현되기 전에 지금 동작으로 읽히기 때문이다. `adr-policy.test.ts` 가 ⚪ ADR 밖의 버전 메모를 잡는다 ([[ADR-188]] 결정 15)
- 정책을 바꾸면 옛 내용은 지우고 지금 구현된 내용만 남길 것. 옛 내용은 git 히스토리에 있다. 문서 하단의 "폐기된 정책 (history)" 섹션은 재작성하면서 걷는다
- `docs/features/*`를 읽고 작업할 때 '열린 질문' 항목이 이미 구현됐는지 확인하고, 완료됐으면 열린 질문에서 제거·정리할 것
- ADR 을 구현하면 ⚪ 를 🟢 로 바꾸고 `docs/ADR.md` 인덱스도 맞출 것. 결정을 뒤집을 땐 위 규칙대로 같은 파일에 새 번호를 덧붙여 다시 쓴다

## 브랜치 전략
- CRITICAL: **main 은 출시된 것만 담는다.** main 에 바로 커밋하거나 작업 브랜치를 main 으로 PR 하지 말 것. main 에는 `release/x.y.z` 와 `hotfix/<slug>` 만 merge commit 으로 머지한다. main 의 끝이 스토어 바이너리와 그 위의 OTA 와 같아야 핫픽스를 따자마자 그 트리에서 발행할 수 있기 때문이다 ([[ADR-188]] 결정 1)
- CRITICAL: **모든 작업은 develop 에서 따고 develop 으로 PR 할 것.** develop 이 GitHub 기본 브랜치이고 새 버전(다음 스토어 버전)을 모은다. 몇 버전인지와 마일스톤은 문서에 적지 않고 아래 규칙대로 작업 전에 확인한다. 브랜치 이름은 `feat/` · `fix/` · `chore/` · `docs/` · `refactor/` 에 영어 slug 를 붙이고, 이슈가 있으면 끝에 번호를 단다(`fix/tracking-mode-unavailable-877`). 본 체크아웃은 develop 에 두고 작업은 `.claude/worktrees/` 의 워크트리에서 한다 ([[ADR-188]] 결정 2 · 3)
- CRITICAL: **작업 브랜치는 이슈 하나 · PR 하나이고, 머지하면 GitHub 가 지운다.** 클라우드 스레드도 세션 이름(`claude/project-thread-*`)이 아니라 위 이름으로 딴다. 두 저장소는 머지 뒤 head 브랜치 자동 삭제를 켜 두었고, main 은 ruleset 으로 삭제를 막아 두었다. main 을 head 로 develop 에 PR 해도 main 이 남는 것은 그 규칙 때문이다. release · patch 를 main 이 아닌 긴 브랜치(patch · develop)로 머지할 때는 그 끝에서 `chore/merge-<release|patch>-x.y.z` 를 따서 PR 한다. 바로 PR 하면 머지할 때 심사 중인 release · patch 가 지워진다. 2026-12-02 에 머지된 브랜치가 두 저장소에 85개 쌓였다 ([[ADR-188]] 결정 19)
- CRITICAL: **이슈에 없는 작업은 시키지 않아도 설계 → 이슈 → 문서 → 테스트 → 구현 순서로 할 것.** 고를 것은 설계 단계에서 묻는다. 이슈에는 마일스톤을 붙인다. 문서는 사용자 확인을 받은 뒤 테스트로 넘어간다. 화면을 바꾸는 작업은 바로 아래 화면 순서를 따른다. 문서를 나중에 채우면 문서와 다른 구현이 그대로 머지되기 때문이다 ([[ADR-188]] 결정 4)
- CRITICAL: **화면을 고치라는 지시를 받으면 시키지 않아도 파악 → 이슈 → 시안 → 확정 → 문서 → 테스트 → 구현 → 리뷰 순서로 할 것.** ① 지금 코드 · 문서 · Figma 화면을 읽는다. ② 이슈를 만들고 마일스톤으로 어느 버전의 일인지 정한다. ③ Figma 에서 그 화면의 페이지(`App/<화면>` · `Web/<화면>`)에 앱과 웹 시안을 모두 그린다. ④ 사용자가 고르면 남은 안을 지운다. ⑤ ADR(웹은 [[ADR-335]])과 기능 문서를 고치고 확인받는다. ⑥ 테스트를 먼저 쓴다. ⑦ 앱과 웹을 모두 구현하고 시안과 같은지 확인한다. ⑧ `/review` 를 하고 문서를 다시 읽어 구현한 ⚪ 를 🟢 로 바꾼 뒤 PR 한다. 무엇을 바꿀지는 시안을 보고 정하므로 시안이 문서보다 앞이다. 문서를 먼저 쓰면 시안을 고칠 때마다 문서를 다시 고치게 되고, 앱과 웹을 함께 보지 않으면 한쪽이 옛 모양으로 남는다 ([[ADR-188]] 결정 17)
- CRITICAL: **스토어 출시는 develop 에서 `release/x.y.z` 를 따서 할 것.** 버전 올림 · 스토어 빌드 · 심사 반려 수정은 그 브랜치에서만 한다. release 를 따면 새 버전의 마일스톤을 만들고, 바이너리를 올리면 **그 자리에서 지문을 등록한 뒤**(아래 규칙) 그 끝에서 `patch/x.y.z` 를 딴다. 게시되면 main 에 머지한다. 심사를 기다리는 동안 develop 에 들어온 작업이 같은 바이너리에 섞이지 않게 하려는 것이다 ([[ADR-188]] 결정 5)
- CRITICAL: **스토어 바이너리를 업로드하면(TestFlight 포함) 그 자리에서 지문을 서버 받는 지문 목록에 넣을 것.** 서버 `latest-<platform>.json` 에 손으로 더하고 `IN_REVIEW_RUNTIME_VERSIONS` 에도 커밋한다. 앱은 자기 지문이 그 목록에 없으면 닫을 수 없는 스토어 업데이트 모달로 막아서, 미루면 TestFlight 와 심사가 켜자마자 막힌다(1.0.14 에서 실제로 막혔다). 절차는 `docs/foundation/release.md` 의 `업로드하면 곧바로: 지문 등록` ([[ADR-011]] 결정 6)
- CRITICAL: **핫픽스는 main 에서 `hotfix/<slug>` 를 딸 것.** develop 에서 따면 출시하지 않은 작업이 함께 main 으로 가고, 그 안에 네이티브 변경이 있으면 지문이 달라 OTA 로도 못 낸다. ([[ADR-188]] 결정 6)
- CRITICAL: **규칙에 버전 숫자를 적지 말고 역할로 부르며, 작업 전에 어느 버전의 일인지 정할 것.** 운영 버전은 main(숫자는 main 의 `apps/mobile/app.json` `expo.version`), 릴리즈 대기 버전은 main 에 머지되지 않은 `release/x.y.z`, 새 버전은 develop(숫자는 가장 큰 `vx.y.z` 마일스톤)이다. 운영 버전의 고침은 hotfix · `v<운영>+N`, 릴리즈 대기 버전의 고침은 `patch/x.y.z` · `v<대기>+1`, 새 버전의 작업은 develop · `v<새>` 이다. 이슈 마일스톤으로 정하고 없거나 둘에 걸치면 묻는다. 고침은 이슈 · 문서 · 테스트 · 코드를 모두 그 브랜치에 둔다. 새 버전이 앱과 서버를 새 표로 바꾸는 동안(#947)은 운영 · 대기 버전의 고침에 새 표 · 새 기능을 넣지 않고 새 버전에 옛 표 · 옛 앱 호환을 넣지 않는다. 서버도 같은 모양이라 운영 서버의 고침은 서버 main 에서 딴 hotfix 로, 새 버전의 작업은 서버 develop 으로 한다. 서버만 고치는 일의 앱 저장소 문서는 앱 develop 으로 PR 한다. 숫자를 규칙에 적으면 단계가 바뀔 때 낡기 때문이다 ([[ADR-188]] 결정 11)
- CRITICAL: **릴리즈 대기 단계에는 심사 중인 버전의 고침을 `patch/x.y.z` 에 모을 것.** release 를 따고 게시되기 전까지는 운영(main) · 릴리즈 대기(release) · 새 버전(develop) 셋이 함께 있다. 바이너리를 올리면 release 의 끝에서 `patch/x.y.z` 를 따고 main 을 머지한다. 게시 직후 OTA 로 낼 고침은 작업 브랜치를 patch 에서 따서 patch 로 PR 한다. release 는 심사에 올린 바이너리 그대로 두고 반려 수정만 넣는다. patch 에 머지하면 patch 를 develop 으로, main 에 hotfix 가 머지되면 main 을 develop 과 patch 로, release 에 반려 수정이 들어가면 release 를 patch 로 머지한다. 게시되면 release 를 main 에 머지하고 main 을 develop · patch 로 머지한 다음, patch 를 main 으로 PR 해 그 트리에서 첫 OTA 를 내고 머지한다. 머지하면 GitHub 가 patch 를 지운다. patch 로 가는 PR 의 `Closes` 는 이슈를 닫지 않으므로 손으로 닫는다 ([[ADR-188]] 결정 12)
- CRITICAL: **release 나 hotfix 를 main 에 머지하면 곧바로 main 을 develop 으로 머지할 것.** 미루면 다음 스토어 바이너리에 그 고침이 빠진다. 같은 ADR 에 양쪽이 다른 번호를 붙였으면 파일 하나로 합치고 번호를 모두 이어 붙인다. **그 뒤 열려 있는 작업 브랜치는 다음 커밋 전에 develop 을 머지하고 그 위에서 이어 갈 것.** 핫픽스와 겹치는 파일이 없어도 받는다. 작업 브랜치의 테스트가 핫픽스가 든 코드에서 돌아야 하기 때문이다 ([[ADR-188]] 결정 7)
- CRITICAL: **ADR 새 번호는 손으로 고르지 말고 `node scripts/adr-number.mjs` 로 받을 것.** 핫픽스는 develop 에서 이미 쓴 번호가 브랜치에 보이지 않는다. 스크립트는 origin 의 main · develop · release · hotfix 와 열린 PR, 이 맥의 모든 워크트리를 보고 다음 번호를 낸다. 받은 번호로 곧바로 파일을 만들고, 머지 직전에 다시 돌려 종료 코드 0 을 확인한다 ([[ADR-188]] 결정 8)
- 서버 저장소(`maple-routine-server`)도 같은 모양이다. develop 은 새 버전의 앱이 쓸 서버다. develop 에 지금 앱과 호환되지 않는 변경이 있는 동안(지금은 #947 의 새 표)에는 develop 을 운영에 배포하지 않고, 운영 서버의 고침과 기능은 main 에서 딴 hotfix 로 낸다. 서버 `README.md` 의 배포 · 운영 절차와 서버 `CLAUDE.md` 규칙의 고침도 그동안은 hotfix 다. hotfix 작업과 배포가 main 의 문서를 읽기 때문이다. 그 버전의 앱이 release 를 딸 때 서버도 `release/x.y.z` 를 따서 심사용 서버를 띄우고, 게시되면 main 에 머지해 배포한다. 서버에는 patch 가 없다. 서버의 규칙은 그 저장소의 `CLAUDE.md` 에 있다 ([[ADR-188]] 결정 9)

## 개발 프로세스
- CRITICAL: **사용자에게 묻기 전에 관련된 문서 · 지금 코드 · 로직 · 실제 값을 모두 확인하고, 다듬은 질문을 한 번에 낼 것.** 그 주제의 ADR 결정을 뒤 결정까지 읽고, 그 값을 쓰는 곳과 읽는 곳을 모두 찾고, 운영 DB 와 기기 백업의 값을 본다. 저장소를 다루면 기기 표의 칸이 서버 표의 어느 칸에 대응하는지 먼저 적는다. 질문 · 보기 · 근거에 든 경우가 실제로 생기는지 확인하고, 정한 기준에서 따라 나오는 것은 묻지 않는다. 답 하나로 끝나도록 그 답에 딸린 것까지 한 질문에 담는다. 덜 확인한 질문은 사용자가 되묻게 만들고, 답을 받은 뒤 다시 조사해 고치게 되어 사용자가 같은 것을 두 번 판단하기 때문이다 ([[ADR-188]] 결정 10)
- CRITICAL: **작업 중에 찾은 잘못 · 경고 · 실패는 지금 작업과 관계가 없어도 같은 작업에서 고칠 것.** ① 동작과 관계없는 문서 · 주석 · 테스트 이름이 잘못된 것을 발견하면 즉시 고친다. ② 린트 · 포매터 · 타입 검사가 경고나 오류를 내면 경고까지 즉시 고친다. ③ 테스트가 실패하면 바꾼 것 때문이 아니어도 원인을 찾아 즉시 고친다. 어떻게 고칠지가 사용자가 정할 일(게임 수치 · 앱 문구)이면 남겨 두지 말고 그 자리에서 묻는다. `동작과 관계없다` · `이번 작업과 상관없다` 며 보고만 하고 남기면 사용자가 다시 시켜야 고쳐지고, 그사이 다음 작업이 잘못된 문서와 주석을 따르기 때문이다. 전역 `CLAUDE.md` 의 `Surgical Changes` 보다 이것이 먼저다 ([[ADR-188]] 결정 13)
- CRITICAL: **구현을 마치면 머지하기 전에 `/review` 로 코드 리뷰를 할 것.** 코드(앱 · 서버 · 테스트 · 스크립트)를 바꾼 PR 은 모두 거치고, 서브에이전트가 구현한 PR 도 머지하는 쪽이 돌린다. 위반이 나오면 고친 뒤에 머지한다. 서버 저장소에는 이 명령이 없어서, 서버의 구현은 앱 저장소에서 서버 브랜치를 주어 리뷰하고 서버 `CLAUDE.md` 의 규칙으로 본다 ([[ADR-188]] 결정 16)
- CRITICAL: 작업 전 관련 문서를 먼저 작성/갱신하고(docs-first), 작업 완료 후 문서를 다시 점검해 완료된 항목을 반영(체크)할 것
- CRITICAL: 새 기능 구현 시 반드시 테스트를 먼저 작성하고, 테스트가 통과하는 구현을 작성할 것 (TDD)
- CRITICAL: 작업 중 검증은 **변경 영향 범위의 경로만** 지정해 돌릴 것(저장소 루트에서 `pnpm exec jest <바꾼 디렉터리…>`). 전체 실행은 750여 스위트·9,300여 테스트로 1분 남짓 걸린다. 개발 환경의 Node 는 26 LTS 다. Node 24.14.0 은 V8 GC 크래시로 jest 작업 프로세스가 죽어 **아무 스위트나 `failed to run`(SIGSEGV)** 으로 떨어지므로 쓰지 않는다. 공유 상수·유틸을 뽑아 다른 소비자를 건드렸으면 그 경로도 함께 넣을 것. 배선 누락은 `pnpm typecheck` 가 전역으로 잡으므로 그것 때문에 전체를 돌릴 필요는 없다
- CRITICAL: **맥에서 작업할 때 만드는 캐시 · 임시 파일 · 백업 · 워크트리는 모두 외장 SSD(`/Volumes/MapleDev`)에 두고, 작업이 끝나면 지울 것.** ① 시작하기 전에 `mount | grep " on /Volumes/MapleDev "` 로 SSD 가 열려 있는지 본다. T7 은 꽂혀 있는데 안 열렸으면 `diskutil mount MapleDev` 로 열고, T7 이 없으면 일을 시작하지 말고 어떻게 할지 사용자에게 묻는다. ② `.claude/worktrees` · Xcode DerivedData · npm · Gradle · CocoaPods 캐시 · `~/.maple-routine/backups` 는 링크로 SSD 를 가리키므로 경로 그대로 쓰고, 링크를 새로 만들거나 지우지 않는다. 링크가 없는 큰 임시 파일(빌드 사본 · APK · 녹화 · DB 사본)은 스크래치패드가 아니라 `/Volumes/MapleDev/tmp/<세션 id>/` 에 만든다. 기기 앱 데이터 백업은 가장 최근 것 하나만 남긴다. ③ 작업이 끝나면 마지막에 그 작업의 워크트리 · 임시 파일 · 작업용으로 만든 시뮬레이터를 지운다. 남길 이유가 있으면 사용자에게 이유를 말하고, 남긴 것과 지워도 되는 때를 메모리의 장부(`project_kept_data_ledger.md`)에 적는다. 옮겨도 작업이 내장에 다시 만들면 내장 디스크가 다시 찬다. SSD 가 안 열려 있으면 링크가 끊겨 npm · pod · Gradle · Xcode 빌드와 워크트리 만들기가 실패한다 ([[ADR-188]] 결정 18)
- CRITICAL: **디자인을 고치거나 새 시안을 만들 때는 `docs/foundation/design-system.md` 의 `디자인 작업 전에` 를 먼저 읽고 따를 것.** 글자는 `docs/foundation/design-system/typography.md` 의 역할표에서 크기와 두께를 고른다. 표에 없는 크기나 두께를 새로 만들지 않고, 맞는 역할이 없으면 사용자에게 묻는다. 눈대중으로 값을 고르면 같은 역할이 화면마다 갈리기 때문이다
- 디자인 시안은 Figma `maple-routine` 에서 그 화면의 페이지(`App/<화면>` · `Web/<화면>`)에 이슈 섹션을 두고 부품 인스턴스로 그릴 것. 사용자가 고르면 고르지 않은 안은 지우고, 고른 안은 구현해 그 페이지의 부품과 화면을 바꾼 뒤 섹션을 지운다. 따로 모은 시안 페이지는 없다(움직임 · 실제 웹 동작을 봐야 할 때만 아티팩트). 절차는 `docs/foundation/design-system/figma.md`. 앱 시안에는 앱의 테마 전부(지금 `job-themes.json` 의 6개)를 함께 보여 줄 것. 웹 시안은 앱 테마를 쓰지 않고 라이트 · 다크 둘을 보인다. 모바일 폭은 앱 디자인 그대로 쓰고, 넓은 화면은 앱의 흐름 · 부품을 그대로 둔 채 배치만 넓은 폭에 맞게 다시 놓는다. 테두리 없는 원칙과 앱 부품의 모양(세그먼트 · 버튼 · 스테퍼 등)은 그대로 쓴다([[ADR-086]] 결정 6 · [[ADR-335]] 결정 1). 배경 그림이 있는 테마는 `apps/mobile/src/assets/themes/` 의 그림을 깔고 그 위에 놓는다. 테마마다 라이트 · 다크와 색이 달라 한 테마에서만 보면 다른 테마에서 깨지는 것을 놓친다(`docs/foundation/design-system.md` 시안)
- 낮은 화면에서 어떻게 보이는지 다루는 시안이면 갤럭시 Z 폴드8 외부 화면 · 아이폰 듀오 외부 화면 · 아이폰 SE 2 를 함께 그릴 것. 셋 다 키보드가 올라오면 남는 높이가 가장 작은 축이다(`docs/foundation/design-system.md` 시안)
- CRITICAL: **OTA 를 발행할 때는 `docs/features/live-update.md` 의 `OTA 발행 절차` 를 처음부터 순서대로 따를 것.** 메모리에 적힌 버전을 믿지 말고 서버 `/v1/ota/latest` 와 스토어 버전부터 직접 확인한다. 스토어 바이너리와 지문이 다른 트리에서 발행하면 스토어 사용자 전체가 잠기기 때문이다. 스토어 바이너리를 빌드할 때는 `docs/foundation/release.md` 를 본다
- 커밋 메시지는 conventional commits 형식을 따를 것 (feat:, fix:, docs:, refactor:)

## 명령어
모두 저장소 루트에서 돌린다. Expo CLI 를 직접 부르는 명령(`expo export` · `expo-updates`)만 `apps/mobile` 에서 돌린다.

pnpm install     # 패키지 설치(작업 공간 전체)
pnpm start       # 개발 서버(Metro)
pnpm ios         # 개발 빌드를 시뮬레이터 · 기기에 올림(안드로이드는 pnpm android)
pnpm web         # 웹 개발 서버(next dev). 정적 내보내기는 pnpm build:web
pnpm lint        # ESLint (저장소 전체)
pnpm test        # 테스트 (전체, 최종 확인용)

pnpm typecheck                                  # 타입 (전역, 5초. 저장소 루트 · core · 앱 · 웹을 tsgo 로)
pnpm exec oxlint apps/mobile/src apps/web/src packages/core  # 린트 (작업 중, 1초). 최종은 pnpm lint
pnpm exec jest packages/core/lib apps/mobile/src/app/utility # 테스트. **영향 범위만** 지정하는 것이 기본

스토어 빌드는 `docs/foundation/release.md` 를 따른다. `build` 스크립트는 없다.

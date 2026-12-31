# MVP 등급

메이플 ID 마다 MVP 등급을 받아 두고, 그 등급으로 경매장 수수료의 처음 값과 스타포스 비용을 계산한다.
등급을 묻는 모달과 주간 확인, 설정에서 이력을 고치는 화면이 여기에 속한다. 왜 이렇게 만들었는지는
[[ADR-050]] 에 있다.

수수료를 실제로 떼는 계산은 각 기능이 맡는다. 아이템 판매 · 조각 · 사냥 · 강화 지출은 가계부, 드롭 판매가는
드롭 기록, 파티 모달의 송금 수수료는 보스 스케줄러에 있다. 온보딩의 MVP 화면 순서는 [[ADR-026]] 에 있다.

## 관련 소스

| 파일 | 하는 일 |
|---|---|
| `lib/mvp/grades.ts` | 등급 일곱의 경매장 수수료 · 스타포스 할인 표(서버 게임 데이터의 `mvpGrades` 칸) · 요율 조회 · 등급이 없을 때의 요율 · 가장 높은 등급 · 혜택 한 줄 |
| `lib/mvp/history.ts` | 그 날의 등급 · 등급 변경 · 지우기 · 고치기 · 고치기에서 고를 수 있는 날 · 두 이력의 등급이 갈리는 첫 날(`firstChangedDate`) |
| `lib/mvp/membership.ts` | 이름이나 ocid 로 메이플 ID 소속 찾기 |
| `lib/mvp/fees.ts` · `lib/mvp/starforce.ts` | 기록의 자동 요율 · 스타포스 줄의 MVP 할인 |
| `lib/enhancement/cost.ts` | 스타포스 시도 비용에 붙이는 MVP 할인(`withMvpDiscount`) |
| `storage/mvp-grades.ts` | `mvp_grade_history` 읽기 · 쓰기 · 등급 빈 줄 지우기. 등급은 등급 표의 줄 id 로 적고 key 로 되읽는다 |
| `storage/character-accounts.ts` | `character_accounts` 읽기 · 쓰기. 소속을 어느 넥슨 계정의 목록에서 봤는지도 적는다 |
| `storage/mvp-grade-prefs.ts` | `isMvpWeeklyCheckOff` · `mvpLastCheckedWeekCode` · `isMvpBulkApplyAsked` · `mvpOnboardingPending` |
| `features/mvp-grade/character-list.ts` | `character/list` 를 받고 소속을 기록한다(`fetchAndRecordCharacterList`). 목록을 받는 곳은 모두 이것을 거친다. 화면이 그리는 목록은 `fetchCharacterListCached` 가 쿼리 `characterList(credentialKey)` 로 5분 안에 같은 응답을 나눠 쓰고, 그 안에서도 이 함수를 부른다. 로그인 · 키 검증처럼 지금 답이 필요한 자리만 매번 받는다 |
| `features/mvp-grade/ask.ts` · `flow-store.ts` | 묻는 규칙 · 모달의 답을 저장하는 흐름 |
| `features/mvp-grade/ask-copy.ts` | 묻는 모달의 제목 · 설명과 확인 자리의 체크 줄 문구. 앱과 웹이 같이 쓴다 |
| `features/mvp-grade/settings-copy.ts` | 설정의 등급 변경 · 기록 고치기 · 기록 지우기 확인 · 읽기 실패 문구. 앱과 웹이 같이 쓴다 |
| `features/mvp-grade/accounts.ts` | 추적 캐릭터의 ID · ID 표시(대표 캐릭터 · 초상) |
| `features/mvp-grade/store.ts` · `fee-context.ts` · `auto-fee.ts` | 화면이 읽는 등급 정보 · 폼마다의 자동 요율 |
| `features/mvp-grade/bulk-apply.ts` · `recalculate-fees.ts` · `tasks.ts` | 일괄 적용과 다시 계산의 대상 목록, 이어서 하는 작업 둘 |
| `features/mvp-grade/after-change.ts` | 등급 이력을 바꾼 뒤 등급 정보를 다시 읽고 다시 계산을 돌린다 |
| `features/mvp-grade/empty-rows.ts` | 앱을 켤 때 등급이 빈 줄을 지우고, 지웠으면 다시 계산을 돌린다 |
| `features/mvp-grade/settings-store.ts` | 설정 목록과 ID 이력 페이지가 함께 읽는 상태 |
| `features/mvp-grade/save-history.ts` | 설정에서 고친 이력 적기(`saveMvpGradeHistory`). 고칠 기록을 먼저 받고, 적은 뒤 다시 계산을 돌린다 |
| `features/mvp-grade/receive-records.ts` | 등급을 저장하기 전에 고친 등급이 적용되는 기록을 서버에서 받는다(`receiveRecordsFrom`) |
| `features/mvp-grade/onboarding.ts` · `onboarding-draft.ts` | 온보딩에서 MVP 화면으로 갈지 · 두 화면이 함께 쓰는 고르던 값 |
| `app/mvp-grade/MvpGradeHost.tsx` · `MvpGradeModal.tsx` · `MvpGradeCards.tsx` | `AppShell` 의 모달과 고르기 · 확인 카드 |
| `app/mvp-grade/MvpGradeOnboarding.tsx` | 온보딩의 고르기 · 확인 화면 |
| `app/mvp-grade/MvpGradeSheets.tsx` · `GradeTimelineRow.tsx` | 등급 변경 · 기록 고치기 시트와 타임라인 한 줄 |
| `app/settings/SettingsMvpGradeScreen.tsx` · `SettingsMvpGradeHistoryScreen.tsx` | 설정의 목록 페이지 · ID 이력 페이지 |
| `components/molecules/MvpGradeGrid` · `MvpPlate` | 7칸 격자 · 명패 |
| `components/organisms/FeeRow` · `CalendarPopover` | 수수료 줄 · 시작 날짜를 고르는 달력 |
| `lib/assets/asset-lookup.ts` 의 `mvpPlateAsset` | 명패 여섯. MVP 등급 표의 명패 칸(`plateAssetId`)으로 찾는다. 일반은 그림이 없다 |

## 등급과 혜택

| 등급 | 경매장 수수료 | 스타포스 할인 |
|---|---|---|
| 일반 | 5% | 없음 |
| 브론즈 | 5% | 없음 |
| 실버 | 3% | 3% |
| 골드 | 3% | 5% |
| 다이아 | 3% | 10% |
| 레드 | 3% | 10% |
| 블랙 | 3% | 10% |

고르지 않은 메이플 ID 는 일반으로 계산한다.

## 저장하는 것

| 저장 | 내용 | 데이터 삭제 |
|---|---|---|
| SQLite `mvp_grade_history` | 메이플 ID 마다 `(시작 날짜, 등급)` 줄. 시작 날짜는 등급을 달성한 날이고 아무 요일이나 된다 | 남긴다 |
| SQLite `character_accounts` | `(ocid, 이름, 메이플 ID)` 와 처음 본 날 · 마지막으로 본 날 | 남긴다 |
| `isMvpWeeklyCheckOff` | `앞으로 등급은 직접 바꿀게요` | 남긴다 |
| `mvpLastCheckedWeekCode` | 마지막으로 확인한 주의 주차 값 | 남긴다 |
| `isMvpBulkApplyAsked` | 일괄 적용을 물었는지 | 남긴다 |
| `mvpOnboardingPending` | 온보딩 MVP 화면에 들어갔는지 | 남긴다 |

## 기록의 등급을 찾는 순서

1. 기록의 캐릭터가 속한 메이플 ID 를 찾는다. 스타포스 줄은 이름으로, 나머지는 ocid 로 찾는다.
2. 찾았으면 그 ID 의 이력에서 기록 날짜 이하의 가장 늦은 줄을 쓴다.
3. 소속을 모르면 그 날짜에 등급이 있는 ID 가운데 가장 높은 등급을 쓴다.
4. 등급이 없으면 스타포스는 할인 없이, 자동 수수료는 일반 요율(5%)로 계산한다.

메이플 ID 기록(인벤토리에서 판 아이템)은 그 메이플 ID 의 등급으로 찾는다([[ADR-209]] 결정 3). 캐릭터도 메이플 ID 도 없이 적힌 옛 아이템 판매만 대표 캐릭터(없으면 추적 목록의 첫 캐릭터)로 찾는다.

## 수수료 줄

| 곳 | 줄 | 처음 값 |
|---|---|---|
| 가계부 아이템 판매 | 판매 수수료 | 자동 |
| 가계부 조각 정산 | 판매 수수료 | 자동 |
| 사냥 폼 둘의 조각 판매 | 판매 수수료. 조각 가격이 없어도 보인다 | 자동 |
| 드롭 판매가 입력 카드 | 판매 수수료 · 분배 수수료. 혼자면 분배 줄이 없다 | 자동 |
| 파티 모달 | 송금 수수료 | 자동 |

- 자동을 켜면 등급 명패와 요율, 끄면 `없음 · 3% · 5%`(파티 모달은 `0% · 3% · 5%`) 세그먼트가 보인다.
- 자동인 기록은 등급 이력이 바뀔 때마다 다시 계산되고, 끝나면 `자동 수수료 기록 N건을 다시 계산했어요` 가 뜬다.
- 가계부 폼에서 캐릭터를 고르기 전에는 `캐릭터를 선택해 주세요` 가 흐리게 보인다.
- 아이템 판매는 캐릭터를 골라야 저장된다.
- 판매 분배금 계산기에는 수수료 자동이 없다.

## 묻는 때와 화면

| 경우 | 화면 |
|---|---|
| 온보딩(캐릭터 설정 뒤) | 온보딩 화면 둘. 고르기 `다음` → 확인 `다음`. 확인이 저장하고 기록 시작일 단계로 간다. 그 단계가 없으면 확인은 `시작하기` 로 저장하고 앱을 연다(`features/app-entry.md` 의 `온보딩 화면`) |
| 업데이트 뒤 처음 | today 위 모달. 고르기 → 확인. 지난 기록이 있으면 일괄 적용 체크박스. 일부만 받은 기기는 서버에 드롭이나 가계부 기록이 있어도 보인다. 기록 시작일을 묻는 모달이 함께 서야 하면 이 모달이 먼저다 |
| 새 메이플 ID 를 추적 | 그 ID 만 담은 모달. 고르기 → 확인 |
| 목요일이 지난 뒤 | 주간 확인 모달. 확인 → (수정) → 고르기 → 확인 |

모달을 띄울지는 앱이 열릴 때, 앱으로 돌아올 때, 캐릭터 관리에서 저장한 뒤에 판단한다. 바깥을 누르거나
뒤로가기로는 닫히지 않는다. 넥슨 로그인이 만료되면 저장이 거절되므로, 이 모달을 내리고 로그인 만료 모달을 띄운다(`features/auth.md` 의
`저장된 수단으로 조회할 수 없게 되면`).

확인의 버튼은 서버가 등급과 확인한 주를 받을 때까지 스피너를 그리고, 모달은 받은 뒤에 닫힌다(`foundation/server-sync.md` 의
`손으로 적는 저장`). 받지 않으면 `저장하지 못했습니다` 토스트가 뜨고 고른 등급을 든 채 남는다. 다른 기기가 먼저 적어 거절되면 거절 문구가
뜨고 모달이 닫힌다.

## 설정

`설정 > MVP 등급` 을 누르면 목록 페이지가 열린다.

| 페이지 | 보여 주는 것 | 누르면 |
|---|---|---|
| 목록 | ID 마다 지금 등급 한 줄과 `이력 N건 보기`, 맨 아래 `매주 등급 확인` 스위치 | `변경`: 등급 변경 시트 · `이력 N건 보기`: ID 이력 페이지 |
| ID 이력 | 지금 등급 · 혜택 · 시작 날짜, 연도로 나눈 타임라인 | `등급 변경`: 등급 변경 시트 · 줄: 기록 고치기 시트 |

등급은 달성한 날부터 바뀌므로 시작 날짜는 아무 요일이나 된다. 한 등급은 다음 기록의 전날까지 이어지고, 등급이 빈
기간은 없다. 지난 기간 하나만 다른 등급이었으면 등급 변경으로 그 기간의 첫날과 다음 날을 차례로 적는다. 자세한 규칙은
[[ADR-050]] 결정 2 · 14 에 있다.

등급 변경 · 기록 고치기 · 기록 지우기는 서버가 받은 뒤에 기기에 남는다. `저장` 과 지우기 확인의 버튼은 서버가 받을 때까지 스피너를
그리고, 시트 · 창은 받은 뒤에 닫힌다. 받지 않으면 `등급 기록을 저장하지 못했습니다` 토스트가 뜨고 고른 값을 든 채 남는다.

`매주 등급 확인` 스위치는 스피너를 그리지 않는다. 누르면 바로 넘어가고, 서버가 받지 않으면 저장된 값으로 되돌아가며
`저장하지 못했습니다` 토스트가 뜬다. 답을 기다리는 사이에 다시 누르면 마지막에 누른 값만 서버에 간다. 알림 설정의 스위치와 같은
모양이다.

새로 로그인해 기록의 일부만 받은 기기는 저장하기 전에 고친 등급이 적용되는 첫 날부터의 기록을 서버에서 받는다(`foundation/server-sync.md` 의
`받은 범위`). `지난 기록에도 수수료 적용하기` 를 켰으면 남은 기록을 모두 받는다. 받는 동안 `기록을 불러오고 있어요` 창이 서고, 받지 못하면 등급을
저장하지 않고 `작업을 마치지 못했습니다` 토스트를 띄운다. 일부만 받은 채 다시 계산하면 받지 않은 달의 수수료가 옛 등급으로 남는다.

## 웹

웹은 온보딩 창의 MVP 등급 고르기 · 확인, 앱의 모달 자리에 서는 묻는 창, 설정의 MVP 등급 창들이 있다. 온보딩 창의 모양은
`features/app-entry.md` 의 `### 온보딩 창` 에 있다. 묻는 메이플 ID · 고르던 값 · 저장은 앱과 같은 `flow-store.ts` · `onboarding-draft.ts`
를 쓰고, 설정의 목록과 이력은 앱과 같은 `settings-store.ts` 를 쓴다.

| 파일 | 하는 일 |
|---|---|
| `apps/web/src/components/organisms/MvpGradeCards.tsx` | 고르기 · 확인 카드, 체크 줄(`앞으로 등급은 직접 바꿀게요` · `지난 기록에도 수수료 적용하기`), ID 머리, 시작일 줄 |
| `apps/web/src/components/organisms/MvpAskModal.tsx` | 묻는 창. 고르기와 확인을 오간다 |
| `apps/web/src/app/mvp-grade/mvp-grade-host.tsx` | 물을 것을 재고 묻는 창을 세우는 자리 |
| `apps/web/src/app/onboarding/onboarding-host.tsx` | 온보딩 창의 단계와 저장 |
| `apps/web/src/components/organisms/MvpGradeSettingsModals.tsx` | 설정의 MVP 등급 · 이력 · 등급 변경 · 기록 고치기 창과 기록 지우기 확인 |
| `apps/web/src/components/molecules/GradeTimelineRow.tsx` | 이력 타임라인의 한 줄 |
| `apps/web/src/app/settings/app/mvp-grade-settings-host.tsx` | 설정의 MVP 등급 창들을 차례로 세우고 이력을 저장하는 자리 |

### 묻는 창

- 묻는 창은 높이가 내용을 따르는 480 창이다. 온보딩의 MVP 단계와 같은 카드를 쓰고, 설정의 MVP 등급 창과 폭이 같다([[ADR-335]] 결정 35).
  고르기 카드는 등급 칸 아래에 혜택과 적용 시작일을 두고, 확인 카드는 한 열로 쌓는다. 머리는 왕관 배지 · 제목 · 설명이고, 제목 · 설명과 체크 줄 문구는 앱
  모달과 같은 core `features/mvp-grade/ask-copy.ts` 다. 답을 받아야 끝나는 흐름이라 X 가 없고 창 밖을 눌러도 닫히지 않는다.
- 업데이트 뒤 처음 · 새 메이플 ID · 주간 확인을 앱과 같은 규칙으로 묻는다. 재는 때는 로그인 뒤 진입 단계를 마쳤을 때, 탭으로 돌아왔을 때,
  설정의 캐릭터 관리에서 저장한 뒤다.
- 앱처럼 끝나지 않은 작업이 먼저다. 작업 확인을 마쳤고 도는 작업도 이어서 하기 창도 없을 때만 잰다. 묻는 창의 답이 새 작업을 만들어
  순서가 꼬이기 때문이다.

### 설정의 창

`설정 > MVP 등급` 을 누르면 MVP 등급 창이 선다. 창은 한 번에 하나이고, 이력 · 등급 변경 · 기록 고치기 · 지우기 확인은 닫으면 연 창으로
돌아간다. 창을 겹쳐 세우면 어느 창의 닫기가 무엇을 닫는지 읽히지 않는다.

| 창 | 폭 | 내용 | 누르면 |
|---|---|---|---|
| MVP 등급 | 480 | 제목 옆 FAQ 물음표, ID 마다 머리 · 지금 등급 한 줄 · `이력 N건 보기`, 맨 아래 `매주 등급 확인` 스위치 | `변경`: 등급 변경 창 · `이력 N건 보기`: 이력 창 |
| MVP 등급 이력 | 480 | 제목 옆 FAQ 물음표, ID 머리, 지금 등급 · 혜택 · 시작 날짜 칸, `등급 변경`, `이력 N건` 과 연도로 나눈 타임라인 | `등급 변경`: 등급 변경 창 · 줄: 기록 고치기 창 |
| 등급 변경 · 기록 고치기 | 480 | 시작일 줄 · 일곱 칸 격자 · 혜택 한 줄 · 고른 날의 뜻 한 줄, `저장`. 기록 고치기는 아래 빨간 글자 `이 기록 지우기` | `이 기록 지우기`: 지우기 확인 |
| 기록 지우기 확인 | 400 | 경고 배지 · `등급 기록을 지울까요?` · `그대로 두기`, 아래 빨간 글자 `기록 지우기` | |

- 시작일 줄은 본문 첫 줄이다. 앱 시트는 머리 오른쪽에 두지만 웹 창의 머리 오른쪽에는 닫기 X 가 선다.
- 읽지 못하면 MVP 등급 창이 `다시 시도` 를 둔다. 실패를 빈 목록으로 보이면 메이플 ID 가 없는 것처럼 읽힌다.
- 저장하면 앱처럼 자동 수수료를 다시 계산한다. 0.3초 넘게 걸리면 작업 진행 창이 서고, 끝나면 연 창으로 돌아간다.

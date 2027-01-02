# 캐릭터

앱이 다루는 캐릭터를 정하고 보여 주는 기능이다. 네 부분으로 나뉜다.

| 부분 | 하는 일 | 결정 |
|---|---|---|
| 추적 캐릭터 | 앱 전체가 함께 쓰는 추적 목록. 후보 자격 판정 · 조회 불가 표시 · 월드 이전 처리 | [[ADR-028]] |
| 캐릭터 관리 | 추적 목록 · 순서 · 대표를 고치는 화면과 today 헤더 버튼 | [[ADR-029]] |
| 캐릭터 선택 | 스케줄러 · 관리 화면이 고른 캐릭터와 초상화 레일 | [[ADR-030]] |
| 초상화 | 얼굴 원 · 진행 링 · 곡선 글자로 만든 캐릭터 초상화 부품 | [[ADR-031]] |

처음 켰을 때의 캐릭터 설정 화면은 [[ADR-026]], 캐릭터를 고르는 계정의 인증 수단은 [[ADR-024]] 에 있다.

## 관련 소스

| 파일 | 하는 일 |
|---|---|
| `storage/character-selection.ts` | 추적 목록(`trackedCharacters`) · 대표 저장, 옛 키 이관 · 옛 `lastSelectedCharacter` 지우기 |
| `storage/schedule-probe-ledger.ts` | (ocid, 날짜) 조회 원장(`scheduleProbe:{ocid}`)과 조회 불가 표식 |
| `storage/character-profiles.ts` | 지워지지 않는 이름 · 얼굴 표(`character_profiles`) |
| `features/schedule-sync/character-roster.ts` | 후보 목록을 단계마다 나눠 내보낸다(`getCharacterPickerRoster`). 메이플 ID 의 캐릭터(`resolveRegisteredCharacters`)와 추적 캐릭터의 메이플 ID(`resolveTrackedCharacterContext`)는 넥슨 계정마다 받은 `character/list` 응답에서 찾는다. 캐릭터는 그 캐릭터가 속한 넥슨 계정의 자격으로 부른다([[ADR-101]] 결정 4) |
| `features/schedule-sync/read-schedule.ts` | 쿼리 캐시를 렌더 밖에서 읽는다(`readCharacterBasic` · `readScheduleEntry` · `readCachedBasicOcids`). 후보 목록의 첫 그리기, 캐릭터 관리의 위 목록, 가계부 시트의 캐릭터 이름이 쓴다 |
| `features/schedule-sync/character-basic-fetch.ts` | `character/basic` 통과 지점(`fetchCharacterBasicCached`). 5분 안은 쿼리 캐시 `characterBasic(ocid)` 의 값을 돌려주고, 받은 값은 그 열쇠와 `character_profiles` 에 넣는다. 이름은 부르는 쪽이 넘긴 `character/list` 의 것으로 바꾼다 |
| `features/mvp-grade/character-list.ts` | `character/list` 를 5분 안에 한 번만 받는다(`fetchCharacterListCached`, 쿼리 `characterList(credentialKey)`). 넥슨 계정마다 받고, 한 계정이 실패해도 다른 계정의 목록은 낸다(`fetchCharacterListsCached`). 캐릭터 관리의 계정 목록과 후보 목록이 나눠 쓴다 |
| `features/schedule-sync/character-eligibility.ts` | 후보 자격 판정(`resolveCharacterEligibility`) |
| `features/schedule-sync/stranded-characters.ts` | `character/list` 에 없는 추적 ocid 를 따로 조회한다 |
| `features/character-profile/resolve.ts` | 표시할 이름 · 얼굴을 찾는다(`resolveDisplayProfiles`). 표 → 쿼리 캐시 → 옛 Preferences 키 순이고, 찾은 것은 표에 심는다. 얼굴 없이 채운 값은 심지 않는다([[ADR-142]] 결정 10) |
| `features/schedule-sync/seed-basic.ts` | 추적 캐릭터의 빈 `characterBasic` 을 `character_profiles` 와 `character/list` 의 값으로 채운다([[ADR-022]] 결정 9) |
| `features/character-manage/world-leap.ts` · `world-leap-store.ts` · `app/WorldLeapNoticeModal.tsx` | 월드 이전 판정과 확인 모달 |
| `app/settings/SettingsCharactersScreen.tsx` | 캐릭터 관리 화면 |
| `components/organisms/CharacterManage/` | 캐릭터 관리 본문. 고른 목록과 후보를 한 격자에 그린다. 태블릿은 두 열이고 열마다 격자가 하나씩이다 |
| `components/organisms/CharacterRow/` | 캐릭터 관리의 카드 한 장 |
| `components/organisms/AccountSelect/` | 메이플 ID 드롭다운 |
| `features/character-manage/use-character-manage.ts` · `use-account-rosters.ts` · `use-known-profiles.ts` · `use-selection-draft.ts` | 캐릭터 관리 화면 로직. 앱의 캐릭터 관리 · 캐릭터 설정과 웹의 온보딩 창이 함께 쓴다 |
| `features/character-manage/derivations.ts` · `grid-split.ts` | 계정 요약 · 넥슨 계정 묶음(`groupAccountSummaries`) · 위 목록 뷰 · 격자 순서에서 고른 목록 자르기 |
| `lib/maple-id-name.ts` | 메이플 ID 의 이름. 사용자가 바꾼 이름이 있으면 그것, 없으면 `메이플ID-` 와 ID 앞 8자다. 앱 전체가 이 이름을 쓴다([[ADR-101]] 결정 8) |
| `features/maple-id/names.ts` | 사용자가 바꾼 메이플 ID 이름을 든 스토어와 화면이 쓰는 이름 훅(`useMapleIdNameOf`) |
| `app/today/CharacterManageButton.tsx` | today 헤더의 초상화 버튼 |
| `app/settings/reload-tab-stores.ts` | 저장 뒤 보스 · 보스 수익 탭 스토어를 다시 읽힌다 |
| `features/character-selection/store.ts` · `use-selection.ts` | 페이지마다 고른 캐릭터와 대표 표식을 갖는 스토어, 화면이 고른 캐릭터를 읽고 쓰는 훅(`useCharacterSelection`) |
| `features/maple-id/inactive.ts` | 숨길 메이플 ID(`loadHiddenMapleIds`)와 기록이 숨는가. 비활성화된 메이플 ID 와 쓸 수 있는 키가 없는 부계정의 메이플 ID 를 함께 든다 |
| `features/character-manage/deactivation.ts` | 이번 저장으로 비활성화되는 메이플 ID 와, 새 계정을 등록한 뒤 캐릭터 관리에서 열 메이플 ID |
| `features/character-manage/open-after-link.ts` | 넥슨 ID 를 연동한 뒤 캐릭터 관리에서 열 메이플 ID(`linkedMapleIdToOpen`) |
| `features/character-manage/copy.ts` | 비활성화 확인 창의 글. 앱과 웹이 함께 쓴다 |
| `app/settings/DeactivateMapleIdModal.tsx` · 웹 `components/organisms/DeactivateMapleIdModal.tsx` | 비활성화 확인 창 |
| `components/organisms/CharacterManage/use-reveal-account-select.ts` | 새 계정을 등록하고 왔을 때 화면 밖에 있는 드롭다운이 보이게 굴린다 |
| `features/character-selection/untrack.ts` | 추적 캐릭터 일부를 뺀다. 하나도 남지 않으면 진입 단계를 다시 판정한다. 부계정 삭제와 무효가 된 부계정 키가 부른다 |
| `features/character-selection/selected-character.ts` | 고른 캐릭터가 목록에 없을 때 대신 보여 줄 캐릭터 |
| `lib/scheduler/tracked-order.ts` | 추적 목록 저장 순서로 정렬(`orderByTracked`) |
| `features/content-scheduler/content-completion.ts` | 진행 링이 세는 완료 판정 |
| `components/organisms/CharacterRail/` | 초상화 레일 |
| `components/organisms/CharacterPortrait/` | 초상화 · 링 · 곡선 글자 |
| `packages/tokens/portrait-metrics.ts` · `portrait-arc.ts` | 초상화 치수 표와 링 · 글자 호 계산. 웹 레일도 읽는다 |
| `components/molecules/CharacterAvatar/` | 얼굴 원과 그림이 없을 때의 실루엣, 오버 프레임 마스크 |
| `components/atoms/DiskCachedImage/` · `hooks/useRetryAfterFailure.ts` | 넥슨 캐릭터 그림을 기기 디스크에 남겨 그리는 그림과, 못 받았을 때 다시 받는 때 |
| `lib/face-crop.ts` | 얼굴을 자르는 좌표와 오버 프레임 마스크 치수(`OVER_FRAME`) |
| `features/over-frame/store.ts` · `storage/over-frame.ts` | 오버 프레임 켜기 · 끄기(Preferences `overFrame`) |

## 추적 캐릭터

| 항목 | 동작 |
|---|---|
| 목록 | 앱 전체에 하나. 저장된 순서가 화면 순서다. 최소 1개. 동기화로 받은 뒤 비어도 캐릭터 설정으로 간다([[ADR-028]] 결정 6) |
| 동기화 | 넥슨 스케줄러 API 는 추적 캐릭터만 부른다 |
| 후보 자격 | `access_flag` 가 `true` 이거나 최근 14일 안에 캐릭터 단위 항목을 하나라도 완료한 캐릭터. 추적 중이면 자격이 없어도 남긴다 |
| 후보 표시 | 쿼리 캐시에 든 `characterBasic`(그 계정 소속으로 기록된 것만) → `character/list` → 캐릭터마다 자격 확인 순서로, 확인된 캐릭터만 차례로 보여 준다 |
| 이름 | `character/list` 의 이름을 쓴다. `character/basic` 은 닉네임을 바꾼 뒤에도 옛 이름을 준다([[ADR-028]] 결정 7) |
| 후보 조회 실패 | 새로 부른 `character/basic` 이 하나도 성공하지 못하면 실패로 알린다. 보일 후보가 없으면 `캐릭터 목록을 불러오지 못했습니다` 와 `다시 시도`, 있으면 그 위에 `목록이 최신이 아닙니다` 와 `다시 시도` 다. 점검 중이면 버튼 없이 `점검이 끝난 뒤 다시 불러와주세요` 다. 일부만 실패하면 알리지 않는다([[ADR-028]] 결정 5) |
| 기록 | 추적에서 빼도 보스 수익 · 가계부 기록은 남는다. 이름과 얼굴은 `character_profiles` 에서 읽는다 |
| 비활성화 | 추적 캐릭터가 하나도 없는 메이플 ID 다. 저장하지 않고 추적 목록과 캐릭터의 메이플 ID 로 계산한다. 그 메이플 ID 의 기록은 캐릭터 관리의 드롭다운과 계정 관리 밖의 모든 곳에서 숨고, 캐릭터를 고르고 저장하면 다시 보인다([[ADR-028]] 결정 11 · 12) |
| 조회 불가 | 지우지 않는다. `조회 불가` 배지를 달고 얼굴 원을 흐린 뒤 경고 아이콘으로 덮으며, 스케줄러에서 고르면 `캐릭터 관리로 이동하기` 안내를 보여 준다 |
| 월드 이전 | 추적 캐릭터가 조회 불가가 되고 이름 · 직업이 같은 캐릭터가 다른 월드에 하나 있으면 모달로 묻는다. 짝이 없거나 같은 월드이거나 옛 월드를 모르면 묻지 않고 `조회 불가` 만 남는다. 여러 캐릭터는 모달 하나에 모은다. 2캐릭터부터 제목은 `n캐릭터가 월드를 옮긴 것 같아요` 이고 캐릭터마다 얼굴 · 이름 · `옛 월드 → 새 월드` 가 선다. 주 버튼은 `변경`(2캐릭터부터 `모두 변경`)이고, 옮겨 간 캐릭터를 모두 이미 관리 중이면 `목록에서 빼기` 다. 미루려면 오른쪽 위 닫기 X 로 닫는다. 닫은 캐릭터는 앱을 다시 켤 때까지 묻지 않는다. 주 버튼은 추적 목록(옛 캐릭터가 대표였으면 대표까지) · 두 캐릭터의 연결 · 수동 모드면 새 캐릭터의 추적 목록을 캐릭터 수만큼 한 요청으로 저장하고, 서버가 받지 않으면 `저장하지 못했습니다` 토스트를 띄운 채 모달이 그대로 남는다. 다른 기기 때문에 거절되면 모달을 닫는다. 두 캐릭터가 이어지면 다음 회차가 옛 캐릭터의 기록을 새 캐릭터로 옮긴다([[ADR-028]] 결정 10 · [[ADR-101]] 결정 22) |

## 캐릭터 관리

여는 곳은 설정 탭 톱니바퀴 → 앱 설정의 `캐릭터 관리` 행과 today 헤더의 초상화 버튼이다. 스케줄러와 보스
수익의 빈 상태 버튼, 조회 불가 안내도 설정 탭을 거쳐 이 화면을 연다.

| 영역 | 보이는 것 | 누르면 |
|---|---|---|
| `선택된 캐릭터 N개` | 모든 메이플 ID 의 추적 캐릭터. 저장 순서. 왼쪽 끌기 핸들 · 오른쪽 대표 별과 `✕` | 핸들: 순서 변경 · 별: 대표 지정 · `✕`: 후보로 되돌림 |
| 메이플 ID 드롭다운 | 넥슨 계정마다 묶은 메이플 ID. 행은 대표 캐릭터 얼굴 · 메이플 ID 이름 · 그 아래 대표 캐릭터 줄(월드 엠블럼 · 월드 · 레벨 · 이름). 넥슨 계정이 둘 이상일 때만 묶음 위에 `넥슨 ID 계정` · `API 키 1 계정` 라벨([[ADR-101]] 결정 8 · 11). 고른 캐릭터가 하나도 없는 메이플 ID 는 줄 오른쪽에 `비활성화` 배지가 선다 | 다른 메이플 ID 의 후보를 연다 |
| `캐릭터 추가` | 고른 메이플 ID 의 후보. 레벨 내림차순 | 카드: 위 목록 끝으로 옮긴다 |
| 하단 `저장` | 목록 · 순서 · 대표가 바뀌었고 1개 이상일 때만 켜진다 | 저장하고 화면을 나간다. 이번 저장으로 비활성화되는 메이플 ID 가 있으면 먼저 확인을 받는다 |

확인 창의 제목은 `메이플 ID를 비활성화할까요?`, 설명은 `관리하는 캐릭터가 없어서 기록이 모든 화면에서 숨겨져요. 캐릭터를 다시 추가하면 보여요.`
이고, 그 아래에 비활성화될 메이플 ID 의 줄이 선다. `저장` 은 저장하고, 오른쪽 위 X 는 저장하지 않고 고르던 목록으로 돌아간다([[ADR-028]] 결정 13).

저장은 목록 · 순서 · 대표를, 수동 모드면 새로 더한 캐릭터의 추적 목록까지 한 요청으로 서버에 보내고, 서버가 받은 뒤에 기기에 남긴다
(`foundation/server-sync.md` 의 `손으로 적는 저장`). 저장하는 동안 진행 창이 선다. 서버가 받지 않으면 `저장하지 못했습니다` 토스트가
뜨고 고른 것을 둔 채 화면에 남는다. 다른 기기 때문에 거절된 저장은 거절 문구가 뜨고 화면을 나간다. 서버가 받으면 새로 더한 캐릭터를
넥슨에서 받는다.

계정 관리에서 API 키를 추가하거나 넥슨 ID 를 연동하면 그 계정의 메이플 ID 를 고른 채 이 화면이 열린다. 메이플 ID 가 여럿이면 대표 캐릭터의
레벨이 가장 높은 것이다. 웹은 메이플 ID 를 주소에 싣지 않고 창의 스토어(`useCharacterManageWindow`)에 맡긴다. 주소는 방문 기록과 서버 로그에 남기 때문이다.

두 층은 각각 테두리 없는 카드 하나에 담고, 행과 메이플 ID 드롭다운은 그 안의 `card-inset` 칸이다. 대표 별과
`✕` 는 각자 40×44 누름 상자로 붙어 서서, 별을 누르려다 `✕` 가 눌리지 않는다. 이유는 [[ADR-029]] 결정 4 · 13 에 있다.
온보딩의 캐릭터 설정 화면도 같은 본문을 쓴다.

태블릿은 두 목록을 두 열로 놓는다. 왼쪽 카드가 `선택된 캐릭터`, 오른쪽 카드가 메이플 ID 드롭다운과 `캐릭터 추가` 다([[ADR-191]] 결정 1). 열마다
격자가 따로라, 고르거나 뺀 카드는 폰처럼 미끄러져 옮겨 가지 않고 다른 열에 바로 나타난다. 순서는 폰과 같이 왼쪽 열 안에서 핸들을 끌어 바꾼다.

들어올 때 `character/list` 는 한 번만 받는다. 계정 목록과 고른 계정의 후보 목록이 같은 `characterList` 쿼리를 5분 안에
나눠 쓴다([[ADR-142]] 결정 8). 위 목록의 이름 · 레벨 · 직업은 쿼리 캐시의 `characterBasic(ocid)` 에서 읽는다.

넥슨이 점검 중이고 얼굴을 모르는 캐릭터가 있으면 `선택된 캐릭터` 머리 아래에 `API 점검이 끝나면 캐릭터 정보가 갱신됩니다` 가 선다
([[ADR-022]] 결정 9). 아래 칸은 후보를 조회하는 동안 `캐릭터 목록을 불러오고 있어요` 를 보이고, 후보가 모두 이미 선택돼 있을 때만
`표시할 캐릭터가 없어요` 를 보인다.

today 헤더의 버튼은 지름 48 원 안에 대표 캐릭터 얼굴 한 장을 그린다. 추적 캐릭터가 없으면 사람 아이콘을 그린다([[ADR-147]] 결정 2).
얼굴의 머리는 원 밖으로 나온다([[ADR-219]] 결정 12).

## 캐릭터 선택

컨텐츠 스케줄러 · 컨텐츠 관리 · 보스 스케줄러 · 보스 관리 · 주간 보스 수입 계산기가 위쪽의 초상화 레일에서 캐릭터를 고른다.
고른 캐릭터는 그 페이지에 있는 동안만 남고 저장하지 않는다. 페이지를 떠났다 오거나 앱을 다시 켜면 첫 번째 캐릭터로 연다
([[ADR-059]] 결정 16).

| 화면 | 고른 캐릭터 |
|---|---|
| 컨텐츠 스케줄러 · 보스 스케줄러 | 페이지마다 따로 든다(`useCharacterSelection(page)`). 컨텐츠에서 고른 캐릭터는 보스로 가져가지 않는다 |
| 컨텐츠 관리 · 보스 관리 | 그 스케줄러에서 열면 스케줄러의 캐릭터로 열고, 관리에서 바꾼 것은 돌아가도 남는다 |
| 다른 곳에서 연 보스 관리 · 주간 보스 수입 계산기 | 화면 안에만 든다. 열 때마다 첫 번째 캐릭터다 |

| 항목 | 동작 |
|---|---|
| 레일 | 추적 캐릭터를 저장 순서로 가로로 늘어놓는다. 스크롤바는 없다 |
| 고른 캐릭터 | 나머지 초상화를 불투명도 0.3 으로 흐리게 한다. 다른 캐릭터를 누를 때만 햅틱을 낸다 |
| 진행 링 | 컨텐츠 스케줄러는 왼쪽 일일 · 오른쪽 주간, 보스 스케줄러는 주간 하나. 관리 화면에는 없다 |
| 고른 캐릭터가 목록에 없을 때 | 첫 번째 캐릭터를 보여 준다 |

## 초상화

| 규격 | 쓰는 곳 | 특징 |
|---|---|---|
| `rail` (68×70) | 스케줄러 레일 | 진행 링(12시에서 시작) · 얼굴 아래 호에 레벨과 이름. 누르면 캐릭터를 고른다. 얼굴 뒤 바탕색 없음 |
| `compact` (40×40) | 보스 수익 캐릭터 아코디언 | 글자가 없고, 처치 한도만큼 나뉜 칸 링을 `ProgressRing` 으로 그린다. 얼굴 뒤 바탕색 없음 |

치수는 `packages/tokens/portrait-metrics.ts` 표 한 곳에 있다. 웹 초상화 레일도 이 표를 읽는다. 링이 없는 칸에는 두께 2 의 빈 링을 둔다. 그림이 없을 때 무엇을
그릴지는 초상화를 쓰는 쪽이 정해 넘긴다.

줄의 왼쪽 끝에 서는 얼굴은 좌우를 뒤집어 오른쪽의 이름과 금액을 보게 한다. 넥슨 그림의 캐릭터가 왼쪽을 보기
때문이다. 그림이 없어 대신 서는 실루엣도 그 자리의 캐릭터와 같은 쪽을 본다. 레일과 today 머리의 캐릭터 관리 버튼은 뒤집지 않는다([[ADR-155]] 결정 11).

링을 두른 초상화(캐릭터 레일 · 보스 수입 카드 머리) 말고는 모든 얼굴이 머리를 원 밖으로 그린다(오버 프레임). 원 위로 지름만큼, 양옆으로 지름만큼 넓혀 자르고, 양옆은 원 위
끝에서 지름의 75% 높이까지 내려온다. 두 초상화는 얼굴 바로 바깥에 링이 있어서 원 안에만 그린다([[ADR-219]] 결정 12). 오버 프레임은 테마 페이지에서 끌 수 있다([[ADR-219]] 결정 13).

얼굴 그림은 기기 디스크에 남겨 두고 그린다. 한 번 받은 그림은 앱이 백그라운드에서 돌아와도 네트워크 없이 선다. 못 받으면 3초 뒤에
한 번 다시 받고, 그래도 못 받으면 앱이 포그라운드로 돌아올 때마다 다시 받는다. today 대표 캐릭터 위젯의 멈춘 전신 그림과 통계 단상의
전신 그림도 같은 방법으로 그린다([[ADR-463]] 결정 16).

## 웹

웹에는 온보딩 창의 캐릭터 설정과 설정의 캐릭터 관리 창이 있다. 두 창은 같은 두 열 본문이다. 온보딩 창의 모양은
`features/app-entry.md` 의 `### 온보딩 창` 에, 캐릭터 관리 창은 `features/settings.md` 에 있다. 목록 · 순서 · 대표를 고치는 로직은 앱의
캐릭터 관리와 같은 `use-character-manage.ts` 다.

| 파일 | 하는 일 |
|---|---|
| `apps/web/src/components/organisms/CharacterSetupColumns.tsx` | 고른 캐릭터와 추가할 캐릭터를 두 칸으로 나란히 둔 본문 |
| `apps/web/src/components/organisms/CharacterManageModal.tsx` | 캐릭터 관리 720 × 640 창 |
| `apps/web/src/features/session/character-manage-window.ts` · `apps/web/src/app/settings/app/character-manage-window-host.tsx` · `characters-host.tsx` | 캐릭터 관리 창이 열려 있는가, 셸이 세우는 창의 자리(로그아웃하면 닫는다), 창과 저장의 배선 |
| `apps/web/src/components/organisms/AccountSelect.tsx` | 메이플 ID 고르기. 넥슨 계정마다 묶은 목록을 펼친다 |
| `apps/web/src/components/organisms/CharacterRail.tsx` | 웹 초상화 레일. 앱 `rail` 규격의 칸을 웹 색으로 그린다. 좁음 · 중간 폭의 스케줄러 · 보스 관리 페이지 · 주간 보스 수입 계산기가 쓴다 |
| `apps/web/src/components/organisms/WorldLeapNoticeModal.tsx` · `apps/web/src/app/world-leap-notice-host.tsx` | 월드 이전을 묻는 창과, 셸이 세우는 그 창의 배선. 판정 · 저장 · 문구는 앱과 같다 |
| `apps/web/src/components/molecules/CharacterRow.tsx` · `CharacterFace.tsx` | 캐릭터 한 줄과 오버 프레임 얼굴. 마스크 상자 밖의 그림은 잘라서 스크롤 영역을 늘리지 않는다 |

상단 바의 얼굴, 설정의 `캐릭터 관리` 행, 스케줄러 · 보스 수입의 `캐릭터 선택하기` 와 `캐릭터 관리로 이동` 은 모두 보던 페이지 위에
캐릭터 관리 창을 연다. 설정 페이지로 옮겨 가지 않는다. 창은 셸이 세운다. today 머리의 캐릭터 관리 버튼은 웹에 없고, 상단 바의 얼굴이
그 자리를 한다.

두 칸의 상태 문구는 앱과 같다. 창에는 점검 띠가 서지 않아, 점검 중이면 추가할 캐릭터 칸이 앱의 캐릭터 설정처럼 점검이라고 알린다. 얼굴을
모르는 캐릭터가 있으면 `선택된 캐릭터` 머리 아래에 앱과 같은 문구가 선다([[ADR-022]] 결정 9).

웹의 오버 프레임 얼굴은 그림을 CSS 마스크로 자르고, 마스크 상자(원 위로 지름만큼, 양옆으로 지름만큼) 밖의 그림은 상자에서 자른다.
마스크는 보이는 모양만 자르고 레이아웃 영역은 그대로 두어서, 자르지 않으면 원 아래로 내려간 그림이 스크롤 상자의 스크롤 높이를 늘려
스크롤 끝에 빈 자리가 생긴다. 상자 밖은 마스크가 이미 가리던 곳이라 보이는 모양은 같다.

# 게임 데이터

보스 · 결정석 가격 · 드롭 표 · 컨텐츠 · 지출 목록 · 강화 비용 같은 게임 수치와 그 그림을 정리한다. 서버가 기준이고 앱
번들에는 없다. 앱은 서버에서 받아 기기에 두고, 다 받기 전에는 잠금 화면만 그린다. 값을 누가 정하는지와 key · 기간 규칙은
[[ADR-019]] 에, 서버 표와 앱이 받는 방법은 [[ADR-020]] 에 이유가 있다. 화면의 FAQ 문구도 게임 수치는 아니지만 같은
방법으로 받는다([[ADR-150]] 결정 5). 앱을 다시 내지 않고 고치기 위해서다.

게임 수치는 사용자가 확인한 값만 쓴다. AI 가 추정한 값을 넣지 않는다. 값과 그림 · 크롭은 서버 관리 화면에서 고친다.

## 관련 소스

| 파일 | 하는 일 |
|---|---|
| `types/game-data.ts` | 칸 이름(`GAME_DATA_SECTIONS`)과 칸마다의 형식 |
| `lib/game-data/table.ts` | 칸 하나의 현재 값(`gameTable` · `createTable` · `derive`) |
| `lib/game-data/initial.ts` | 표의 첫 값. 앱과 웹은 빈 표이고, jest 는 앱 · core · 웹 모두 `packages/core/__fixtures__/game-data/initial.ts` 로 바꿔 fixture 로 시작한다 |
| `lib/game-data/sections.ts` | 칸 스물의 표와 계약 검사(`SECTIONS`) · 사본 계약 판(`GAME_DATA_CONTRACT`) |
| `lib/assets/asset-files.ts` | 그림 목록(`assets` 칸)과 받은 그림의 `{ uri, width, height }` |
| `lib/assets/asset-pack.ts` | 서버가 작은 그림을 묶은 파일(`assets` 칸의 `pack`)을 그림마다 나누는 함수 |
| `lib/assets/image-crops.ts` | 크롭 표(`imageCrops` 칸) |
| `lib/assets/asset-lookup.ts` | 그림 칸의 id · 앱 그림 key 를 그림 · 크롭으로 바꾸는 조회. 크롭으로 잘라 쓰는 그림은 서버가 자른 그림을 찾는다([[ADR-020]] 결정 19) |
| `lib/assets/app-images.ts` | 붙일 표가 없는 앱 그림(`appImages` 칸)의 key 와 드롭 연출 프레임 |
| `lib/item-catalog.ts` | 아이템 표(`items` 칸). key · 줄 id 로 찾기, 묶음(`itemGroupOf`) · 반지 레벨 줄(`ringLevelOf`) · 같은 물건의 원래 줄(`originalItemOf`), 넥슨 API 이름으로 찾기(`findItemByApiName`)와 기록의 아이템 이름(`recordedItemNameOf`) |
| `lib/game-rules.ts` | 게임 규칙(`gameRules` 칸) |
| `features/game-data/sync.ts` | 켤 때 사본 읽기 · 잠근 채 받기 · 돌아올 때 조용히 받기(`startGameData` · `refreshGameData`) · 칸 구독 훅(`useGameTable`) |
| `app/game-data/GameDataLock.tsx` | 다 받기 전의 잠금 화면 |
| `app/LockStepRow.tsx` | 잠금 화면의 단계 줄. 처음 동기화 잠금 화면도 같은 줄을 쓴다 |
| `server/game-data.ts` | `GET /v1/game-data` 를 ETag 와 함께 받고 칸마다 검사한다 |
| `storage/game-data-copy.ts` | 기기 사본(SQLite `game_data_sections` · `game_data_meta`) |
| `storage/adapters/rn-asset-files.ts` | 그림 파일(문서 디렉터리 `game-assets/`) |
| `packages/core/__fixtures__/game-data/` | 테스트가 쓰는 칸 스물. DB 박스 서버(운영 DB 사본)의 응답을 2026-11-21 에 떠 둔 것이고, 울티마 폴리스(지역 · 사냥터 24곳 · 코어 아이템 · 그림 둘)는 2026-12-20, 울티마 폴리스 일일 퀘스트 줄은 2026-12-30 운영 서버의 값으로 더했다. `webFiles` 는 2026-12-29 운영 응답에서 fixture 에 원본이 있는 56장을 옮겼다. 서버가 그림을 자르기([[ADR-020]] 결정 19) 전의 응답이라 보스 초상 · 지도는 원본이 들어 있고, 테스트에서는 원본을 크롭대로 그린다 |
| `lib/boss/boss-profit-period.ts` | 줄의 유효 기간 판정(`isEffectiveIn` · `isEffectiveAnytimeIn`) |

## 칸 스물

| 칸 | 담는 것 | 조회 모듈 | 관리 화면 |
|---|---|---|---|
| `bosses` | 보스 27개(key · 이름 · 짧은 이름 `shortName` · 시즌 보스 여부 `isSeasonBoss` · 초상 · 유효 기간)와 난이도 줄 61개(`bossDifficulties`. 주기 · 요구 레벨 · 파티 인원 상한 · 유효 기간). 보스 key 마스터 표다. 보스마다 난이도를 묶고 주기 하나를 정하는 일은 `lib/boss/bosses` 가 한다. 다른 칸은 난이도를 난이도 줄 id 로 가리킨다(`bossDifficultyIdOf` · `bossDifficultyOfId`) | `lib/boss/bosses` · `lib/boss/catalog` | `/bosses` |
| `bossDrops` | 보스 난이도마다의 보상 줄 420개(`bossDifficultyRewards`. 난이도 줄 id · 분류(고정 보상 · 장비 · 소비) · 아이템 줄 id · 고정 보상 수량 `quantity` · 유효 기간). 보스 key · 아이템 key 로 묶어 보이는 일은 조회 모듈이 하고, 모르는 줄을 가리키는 보상은 뺀다 | `lib/boss/boss-drops` | `/boss-drops` |
| `dropBoxes` | 개봉 결과를 직접 고르는 상자 9개(반지 상자 5 · 장신구 상자 4)의 아이템 줄 id · 반지 레벨 범위(`dropBoxes`)와 개봉 후보 줄(`dropBoxContents`). 후보는 같은 물건의 원래 아이템 key 로 선다(상자 연마석은 생명의 연마석) | `lib/boss/boss-drops` | `/drop-boxes` |
| `crystalPrices` | 보스 난이도마다 결정석 가격 줄 109개(`bossCrystalPrices`. 난이도 줄 id · 가격 · 유효 기간). 한 난이도에 기간 줄이 여럿일 수 있다 | `lib/boss/boss-crystal-prices` | `/crystal-prices` |
| `worlds` | 월드 20개의 key · 넥슨 표기 이름 · 엠블럼 · 챌린저스 여부(`isChallengers`) · 이벤트 월드 여부(`isEvent`)와 열린 기간 줄(`worldOpenPeriods`. 월드마다 여러 줄, [[ADR-100]] 결정 9). 월드 key 마스터 표다 | `lib/world/worlds` | `/worlds` |
| `spendCatalog` | 가계부 지출 목록. 추가 리워드 종류 둘(`spendRewardTypes`) · 묶음 14(`spendGroups`. 카드 제목 · 분류 줄 id · 열림 `isActive`) · 타일 65(`spendTiles`) · 항목 81(`spendItems`. 묶음 · 타일 줄 id · 세라자르 주화 `rewardCoinQuantity` · 유효 기간)과 항목의 축 값(`spendItemOptions`) · 추가 리워드 종류(`spendItemRewardTypes`). 항목에 묶음 · 타일 · 분류 key 와 축 값 · 형태를 붙이는 일은 조회 모듈이 한다. 항목의 줄인 이름은 없다([[ADR-099]] 결정 60) | `lib/cashbook/spend-catalog` | `/spend-catalog` |
| `cashbookCategories` | 가계부 수입 · 지출 분류 15개(`cashbookCategories`. 줄 id · 이름 · 카드 제목 · 그림 · 설명 · 단위)와 아이템 종류 4개(`cashbookItemTypes`. 장비 · 소비 · 기타 · 캐시의 이름 · 단위 · 관세 여부). 지출 묶음은 분류를 줄 id 로 가리킨다(`findCashbookCategoryById`) | `lib/cashbook/categories` | `/cashbook-categories` |
| `symbolCosts` | 심볼 묶음 4(`symbolGroups`. 최고 레벨 · 고를 때 서는 레벨 `defaultFromLevel` · `defaultToLevel`) · 심볼 15(`symbols`. 묶음 줄 id) · 레벨별 강화 비용 줄 195개(`symbolLevelCosts`. 심볼 줄 id · 강화 전 레벨 `fromLevel` · 유효 기간. 울티마 폴리스는 알려진 1 → 2 만 있다) | `lib/cashbook/symbol-costs` | `/symbol-costs` |
| `hexaMatrix` | 직업 49(`jobs`. 직업 48 과 모든 직업을 뜻하는 `전직업`) · 헥사 코어 종류 6(`hexaCoreTypes`. 넥슨 타입 · 최고 레벨 · 차례) · 코어 578(`hexaCores`. 직업 · 종류 줄 id · 같은 종류 안의 차례) · 종류별 레벨 비용 줄 180개(`hexaCoreLevelCosts`. 조각 · 솔 에르다 수량) · 헥사 스탯 4 와 활성화 조각. 한 직업의 코어 목록은 그 직업의 코어와 `전직업` 의 코어를 종류의 차례, 같은 종류 안에서는 코어의 차례로 세운다([[ADR-099]] 결정 35). 코어 그림은 `skills/` 에 있다 | `lib/cashbook/hexa-matrix` | `/hexa-matrix` |
| `contents` | 컨텐츠 분류 8(`contentCategories`. 참고 태그 · 태그 숨김 `hidesCountTag` · 주간 완료 한도 `weeklyMaxCount` · 공유 위젯 차례 `sharedSortOrder`) · 컨텐츠 42개(`contents`. 분류 줄 id · 주기 `cycle` · 넥슨 이름 · 이름 · 짧은 이름 · 배경 · 지역 아이콘 · 완료 방법 `checkType` · 최대 횟수 `maxCount` · 요구 레벨 · 공유 범위 · 유효 기간). 컨텐츠 key 마스터 표다. 완료 판정 · 공유 위젯 · 등록 판정 · 최근 활동 판정이 `checkType` 과 공유 범위로 가른다([[ADR-099]] 결정 34 · 42 · 52) | `lib/scheduler/contents` · `scheduler-content-scope` · `content-categories` | `/contents` |
| `enhancementCosts` | 잠재 재설정 비용 32줄(레벨 구간 시작 `minRequiredLevel`) · 소울 잠재 재설정 비용 4줄 · 스타포스 단계 30줄(`starforceCostSteps`) · 슈페리얼 계열 3줄(스타포스 1회 비용) · 슈페리얼 장비 50개(계열 줄 id `seriesId`). 식은 `lib/enhancement/cost.ts` 에 있고, 규칙 셋은 `gameRules` 칸에 있다 | `lib/enhancement/cost` | `/enhancement-costs` |
| `mvpGrades` | MVP 등급 7개(`mvpGrades`. 줄 id · key · 경매장 수수료 · 스타포스 할인 · 명패 그림). 순서가 등급의 높낮이다. MVP 등급 기록은 기기 변환까지 등급 key 를 적는다 | `lib/mvp/grades` | `/mvp-grades` |
| `huntingGrounds` | 사냥 지역 22(`huntingRegions`. 지역이 떨어뜨리는 코어의 아이템 줄 id `coreItemId`. 코어가 안 나오는 지역은 비어 있다) · 사냥터 432(`huntingGrounds`. 지역 줄 id · 포스 요구치 `requiredForce` · 몬스터 수 `mobQuantity` · 인기 여부 `isPopular`) · 몬스터 레벨 줄 484(`huntingGroundLevels`. 사냥터 줄 id · `mobLevel`). 계산 상수는 `lib/cashbook/hunting-meso.ts` 에 있다. 지역 안에 사냥터, 사냥터 안에 레벨을 묶는 일은 조회 모듈이 한다 | `lib/cashbook/hunting-grounds` | `/hunting-grounds` · `/items`(코어) |
| `huntLoot` | 가계부 사냥 전리품 판매의 아이템 6줄(`huntLootItems`. 조각 1 · 소비 2 · 이벤트 3). 아이템 줄 id · 분류 `type` · NPC 개당 가격 · 유효 기간이고, 이름 · 그림은 아이템 표에서 읽는다 | `lib/cashbook/hunt-loot` | `/hunt-loot` · `/items` |
| `assets` | 앱이 받는 그림 약 1,600장의 id · 파일 이름 · 내용 해시 · 바이트(`sizeBytes`) · 가로 · 세로. 내용이 같은 그림이 여러 줄일 수 있다. 보스 초상 · 컨텐츠 배경 초상 · 지도는 서버가 크롭대로 자른 그림이 `cut:<크롭 종류>:<원본 그림 id>` id 로 들고, 잘라 쓰기만 하는 원본과 어느 칸도 가리키지 않는 그림은 없다([[ADR-020]] 결정 19). png 그림은 서버가 무손실 webp 로 바꿔 같은 id 로 싣는다([[ADR-020]] 결정 20). 스케줄러 타일 모양으로 자른 그림은 `files` 가 아니라 `webFiles` 에 같은 모양으로 든다. 앱은 이 그림을 화면을 연 뒤에 받는다([[ADR-580]] 결정 6). 16KB 이하의 그림을 한 파일로 묶은 `pack`(파일 이름 · 해시 · 바이트 · 묶은 수 · 묶는 크기 상한)도 싣는다([[ADR-020]] 결정 18). 1.1.0 응답에는 서버 경로가 없어, 테스트가 경로로 그림을 찾을 때는 1.0.14 응답에서 뜬 `packages/core/__fixtures__/asset-paths.json` 을 쓴다 | `lib/assets/asset-files` | `/images` |
| `imageCrops` | 보스 초상(카드 · 원형 아이콘)과 컨텐츠 지역 지도의 크롭 91줄. 타일 크롭은 1.1.0 앱이 모르는 종류라 싣지 않는다(`imageCrops`. 종류 `type` · 그림 id · 폭 `widthPercent` · 위치 `positionXPercent` · `positionYPercent`). 표에 없는 그림은 상자를 덮는다. 서버는 이 크롭대로 그림을 잘라 `assets` 칸에 싣고, 앱 · 웹은 자른 그림을 크롭의 세로 위치에 놓는다 | `lib/assets/image-crops` | `/images` |
| `faqs` | 화면 FAQ 의 묶음(`faqSheets`. key · 제목)과 문항(`faqItems`. 묶음 줄 id · 질문 · 답 글). 묶음 하나가 시트 하나다([[ADR-150]]). 답 글은 빈 줄로 문단을 나누고, 조회 모듈이 문단 블록으로 바꿔 시트에 넘긴다 | `lib/faq/faqs` | `/faqs` |
| `gameRules` | 게임 규칙 아홉(주간 보스 선택 한도 · 주간 결정석 판매 한도 · 기본 파티 인원 상한 · 관세율 · 세라자르 주화 가격 · 메소마켓 수수료율 · 감정비용 무료 상한 · 감정비용 계수 · 파괴 방지 추가분)의 한 줄. 1.0.14 까지는 `bosses` · `spendCatalog` · `enhancementCosts` 의 `rules` 에 나뉘어 있었다([[ADR-099]] 결정 65) | `lib/game-rules` | 규칙을 쓰는 화면(보스 · 지출 카탈로그 · 강화 비용) |
| `appImages` | 붙일 표가 없는 앱 그림 72장의 key 와 그림 id. 결정석 칩 · 강화 다섯 · 메소 주머니 · 포스 · 모르는 캐릭터 · 드롭 연출 프레임 등이다([[ADR-187]] 결정 8) | `lib/assets/app-images` | `/app-images` |
| `items` | 아이템 764개(key · 이름 · 묶음 · 그림 · 드롭 여부 `isDrop` · 고가 여부 `isValuable` · 강화 장비 여부 `isEquipment` · 착용 레벨)와 묶음 40(종류 · 차례), 특수스킬 반지의 레벨 줄, 같은 물건의 다른 줄(상자에서 나온 연마석). 이름 차례다. 1.0.14 까지의 `dropItems` · `equipmentItems` 칸이 여기로 합쳐졌다([[ADR-099]] 결정 65). 드롭 아이템 · 강화 장비 조회는 이 표에서 칸 하나로 고른다. 인벤토리 넣기와 가계부 아이템 고르기는 여기서 고르고, 상자 · 레벨 줄 · 같은 물건의 다른 줄을 빼는 일과 장신구를 장비로 옮기는 일은 고르는 쪽이 한다([[ADR-187]] 결정 10). 가계부의 펼친 강화 줄도 장비 그림을 여기서 찾는다([[ADR-047]] 결정 21) | `lib/item-catalog` · `lib/drop/drop-items` · `lib/equipment/equipment-items` | `/items` |

응답은 서버 표의 줄을 그대로 펼친 목록이다. 보스 · 난이도 · 분류로 묶거나 지역 안에 사냥터를 묶는 일은 조회 모듈이 한다.
부르는 쪽은 값이 기기 사본에서 왔는지 서버 응답인지 모른다.

표의 줄 수는 2026-12-26 에 루나 쁘띠 펫 46종을 넣은 뒤 서버가 내는 값이다. 테스트 fixture 는 2026-11-21 에 떠서 시즌 보스
힐데와 울티마 폴리스의 심볼, 루나 쁘띠 펫이 없고 크롭도 82줄이라 이 수보다 적다.

## 앱 안의 값과 서버 응답

칸의 모양은 서버가 정하고([[ADR-099]] 결정 39 · 43 · 59 ~ 63 · 65), 앱은 받은 값을 그 모양 그대로 둔다. 앱은
`api.mapleroutine.store` 의 서버를 본다. 이 주소는 앱 박스의 운영 서버로 간다([[ADR-016]] 결정 14).

- 칸마다 앱 안의 값(`GameData[K]`)은 서버 응답과 같다(사용자 선택 2026-11-21). 타입(`types/game-data.ts`)은 응답의 칸 이름을 그대로
  쓴다. 배열 이름은 표 이름이고(`bossDifficulties`), 그림 목록(`assets` 칸)만 `files`, 앱 그림(`appImages` 칸)만 `images` 다. 다른
  표의 줄은 줄 id 로 가리킨다(`bossDifficultyId`). 받은 값을 다른 모양으로 바꿔 두지 않는다. 바꿔 두면 앱 안의 이름과 서버 · 관리
  화면의 이름이 갈린다.
- 쓰는 쪽은 조회 모듈을 거치고 표의 배열을 직접 돌지 않는다. 조회 모듈은 표 값이 바뀔 때마다 줄 id 와 key 로 찾는 표를 한 번
  만들어 둔다(`derive`). key 가 없는 보스 난이도 줄은 보스 key 와 난이도 글자로 찾는다(`bossDifficultyIdOf`).
- 계약 판(`GAME_DATA_CONTRACT`)은 칸의 모양이 바뀔 때 올린다. 판이 다른 사본은 켤 때 쓰지 않고, 잠금 화면이 새 모양을 처음부터
  받는다(아래 `값이 기기에 반영되는 순서`). 지금 판은 `2026-11-24` 다.
- 테스트 fixture(`packages/core/__fixtures__/game-data/`)는 서버 응답을 떠서 칸마다 나눠 둔다(위 `관련 소스` 표). 운영 DB 의 값이라 게임
  수치를 지어 넣지 않는다. 칸마다 계약을 통과한 값이 서버 응답과 같은지는 `lib/game-data/__tests__/sections.spec.ts` 가 본다.
- 컨텐츠의 완료 조건은 앱 코드가 컨텐츠 key 로 가르지 않고 `contents.checkType` 으로 읽는다([[ADR-099]] 결정 34, [[ADR-033]] 결정 5).
  공유 컨텐츠 위젯은 공유 범위가 캐릭터가 아니고 `checkType` 이 `count_only` · `both` 인 컨텐츠만 그린다. 최근 활동 판정은
  `checkType` 이 `score` 인 컨텐츠를 세지 않는다. 지하 수로의 점수는 주간 초기화 뒤에도 줄지 않아 최근에 했는지 가를 수 없기
  때문이다(`lib/scheduler/scheduler-content-scope.ts`).

## 번들에 남는 것

게임 수치가 아니라 앱 코드와 함께 바뀌는 값이다. 서버로 옮기지 않는다.

| 파일 | 담는 것 |
|---|---|
| `apps/mobile/src/data/job-themes.json` · `apps/mobile/src/assets/themes/` | 테마 색 토큰과 배경. 잠금 화면도 테마로 그린다 |
| `packages/core/constants/release-notes.ts` | 업데이트 노트 |
| `apps/mobile/src/assets/utility/` · `apps/mobile/src/assets/nexon/` | 도구 아이콘 · 넥슨 로그인 단추 |

## 값이 기기에 반영되는 순서

1. 켤 때 `startGameData` 가 기기 사본을 읽는다. 계약 판이 `GAME_DATA_CONTRACT` 와 같고 칸 스물이 계약을 지키면 표를
   세우고 바로 연다.
2. 사본이 없거나 읽을 수 없으면 잠금 화면을 세운다. 먼저 OTA 부팅 확인(`checkOnBoot`)이 끝나기를 기다린다. 새 번들이
   계약 판을 바꾸면 먼저 받은 게임 데이터를 재시작 뒤 또 받기 때문이다. 그다음 게임 데이터를 받는다. 처음 실행(사본이
   아예 없음)이거나 받을 양이 5MB 를 넘으면 받을 크기를 보여 주고 `확인` 을 기다린다(`confirmGameData`). 확인하면 기기에
   없는 그림을 넷씩 받는다. 16KB 이하의 작은 그림이 묶음에 든 수의 절반 넘게 없으면(처음 실행) 서버가 묶은 파일 하나로
   받아 나누고, 큰 그림은 그동안 한 장씩 받는다. 작은 그림 1,400여 장을 한 장씩 받으면 요청의 왕복이 시간을 다 쓰기
   때문이다([[ADR-020]] 결정 18). 다 받으면 사본을 한 트랜잭션으로 쓰고 표를 바꾼 뒤 풀린다. 실패하면 `다시 시도` 를 기다린다.
   그림이 한 장이라도 실패하면 새 그림을 더 받지 않고, 받고 있던 그림이 끝난 뒤 실패로 남는다. 받던 그림의 진행이
   실패를 덮으면 `다시 시도` 가 사라지고 99% 에서 멈추기 때문이다([[ADR-020]] 결정 12).
   풀린 뒤 처음 동기화를 마치지 않았으면 같은 자리에 처음 동기화의 잠금 화면이 선다. 앱이 잠깐 열렸다 다시 잠기지 않게
   하려는 것이다(`server-sync.md` 의 `처음 동기화 잠금`).
3. 연 뒤에는 켤 때와 백그라운드에서 돌아올 때 사본의 ETag 로 묻는다. 304 면 아무것도 받지 않는다. 바뀌었으면 조용히 받아
   그림까지 받은 뒤 한 번에 바꾸고, 목록에서 빠진 그림 파일을 지운다. 실패하면 가진 사본을 쓴다.

## 기록이 데이터를 가리키는 방법

- 기록은 게임 데이터의 줄을 이름이 아니라 줄 id 로 가리킨다(`boss_difficulty_id` · `item_id` · `category_id` 등, [[ADR-099]] 결정
  39). 1.0.14 까지 key 를 적던 기록은 1.1.0 기기 변환이 한 번 줄 id 로 옮겼다([[ADR-286]]). 화면은 줄 id 로 지금 이름을 찾는다.
  강화 합계만 넥슨이 준 장비 이름을 그대로 든다([[ADR-099]] 결정 37).
- 넥슨 API 이름은 NFC 로 맞추고 공백을 모두 지운 뒤 완전히 같은 줄로 key 를 찾는다. 못 찾으면 key 는 `null` 이다.
- 그림을 가리키는 칸(`portraitAssetId` · `iconAssetId` · `emblemAssetId` · `backgroundMapAssetId` 등)은 그림 목록(`assets` 칸)의
  id 다. 앱은 이 id 로 기기의 파일을 찾고, 경로는 보지 않는다. 서버는 쓰기 때 그림 표에 없는 그림을 거절한다. 그래서 새 보스나
  새 아이템도 관리 화면에서 그림을 먼저 올리면 앱 빌드 없이 그림까지 나온다([[ADR-187]] 결정 4).
- 서버는 옛 글자 칸(`portraitSlug` · `iconFile` · `emblem` · `backgroundMap` 등)을 내지 않는다. 그 칸을 읽던 1.0.14 까지의 앱은
  1.1.0 전환부터 받지 않기 때문이다([[ADR-187]] 결정 4).
- 앱 코드가 그림을 이름으로 직접 찾지 않는다. 붙일 표가 없는 그림은 `appImages` 칸의 key 로 찾는다. key 는 앱 코드
  (`APP_IMAGE_KEYS`)가 정하고, 표에 없는 key 면 그림 없이 선다.

## 유효 기간

결정석 가격 · 드롭 표 · 심볼 비용 · 지출 항목 · 컨텐츠 · 보스 · 보스 난이도 · 사냥 전리품 줄에 `validFrom` · `validUntil` 칸이 있다
(서버 `valid_from` · `valid_until`). 값은 KST `YYYY-MM-DD` 또는 `YYYY-MM-DDTHH:mm` 이다. 조회 모듈은 이 둘을 `from` · `until` 로
들고 판정한다(`lib/boss/boss-profit-period.ts` 의 `EffectivePeriod`).

| 판정 | 쓰는 곳 |
|---|---|
| `isEffectiveIn(row, periodKey, now)`. 기간 첫날로 보고, 경계에 첫날 안의 시각이 있을 때만 시계를 본다 | 가격 고르기 · 드롭 후보와 고정 보상 표시 · 컨텐츠 목록 · 지출 타일 · 보스와 난이도 표시 |
| `isEffectiveAnytimeIn(row, periodKey)`. 그 기간 어느 때라도 유효했으면 참 | 얻을 수 없는 드롭 기록을 지우는 판정 |
| `huntLootOn(dateKey)`. 시트의 날짜가 `from` 이상이고 `until` 보다 앞이면 참. 사냥 전리품은 기간이 아니라 적는 날 하나로 가른다 | 사냥 전리품 판매 폼의 이벤트 아이템 |

값이 바뀌면 옛 줄을 지우지 않고 `valid_until` 로 닫고 새 줄을 연다. 관리 화면에서 새 가격을 열면 지금 줄이 닫힌다.

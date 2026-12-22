# 파티 스케줄

파티로 잡는 보스 일정을 주 단위로 적고, 시작 전에 로컬 알림을 받는 기능이다. 코드에서는 일정을 약속(`Appointment`)이라 부르고
화면에서는 `스케줄` 이라고 쓴다. 앱은 탭 화면과 시트(`## 앱`), 웹은 페이지와 720 창(`## 웹`)이다. 두 화면은 core 의 같은 계산과
저장을 쓰고, 알림은 앱만 울린다. 왜 이렇게 만들었는지는 [[ADR-051]] 에, 알림 예약의 공통 규칙은 [[ADR-056]] 에, 웹 화면은
[[ADR-459]] 결정 1 에 있다.

결정석을 나누는 파티 인원은 보스 스케줄러에서 설정하며, 이 기능과는 별개다.

## 관련 소스

core 소스(`packages/core/`)

| 파일 | 하는 일 |
|---|---|
| `types/party-appointment.ts` | 스케줄 · 보스 · 주별 예외 · 회차 |
| `storage/party-appointments.ts` | Preferences `partyAppointments` 읽기 · 쓰기. 서버 칸 이름 · 주차 값 · 난이도 줄 id 로 적고 아래 형식으로 읽는다. 깨진 항목만 버린다 |
| `storage/party-appointment-settings.ts` · `features/party-appointments/alarm-settings.ts` | `파티 스케줄 알림` 스위치 |
| `features/party-appointments/query.ts` | 약속 목록 쿼리 `partyAppointments()` 와 숨길 메이플 ID · 캐릭터 쿼리 `hiddenMapleIds()`. 화면은 `usePartyAppointments` 로 숨은 보스를 뺀 목록(`appointments`)과 저장된 그대로의 목록(`stored`)을 읽고, 알림으로 들어온 화면은 `loadPartyAppointments` 로 숨은 보스를 뺀 목록을 먼저 읽는다. 저장(`savePartyAppointments`)은 저장소에 먼저 쓰고 캐시를 덮은 뒤 알림 재조정을 부른다 |
| `features/party-appointments/hidden-bosses.ts` | 이 기기에 키가 없는 부계정 캐릭터의 보스 숨기기 · 고쳐 저장할 때 숨은 보스 되붙이기 |
| `features/party-appointments/occurrences.ts` | 한 주의 회차 펼치기 |
| `features/party-appointments/draft.ts` | 시트의 처음 값 · 시각 계산 · 저장 조건 · 스케줄로 바꾸기 |
| `features/party-appointments/edit.ts` | 수정 · 삭제 |
| `features/party-appointments/agenda.ts` | 요일별 묶기 · 종료 표기 · 남은 시간 표기 · 이번 주로 돌아가는 방향 |
| `features/party-appointments/boss-groups.ts` · `boss-picker.ts` | 캐릭터 묶음 · 보스 추가의 타일 묶음과 고르기 · `등록됨` 을 붙일 보스 |
| `features/party-appointments/picker-source.ts` | 보스 추가 단계의 캐릭터 목록 · 처음 고를 캐릭터 · 캐릭터마다의 타일 묶음(`useBossPickerSource`). 앱과 웹이 함께 쓴다 |
| `features/party-appointments/alarm-gate.ts` | 알림을 켤 때 · 저장할 때 권한과 스위치 확인 |
| `features/party-appointments/notification.ts` · `notification-text.ts` | 레지스트리의 `party-appointment` 계획 · 알림 문구 |
| `features/party-appointments/open-request.ts` | 알림이나 위젯에서 열 회차 · today 위젯이 고른 새 스케줄 종류 |
| `features/party-appointments/upcoming.ts` | 진행 중인 회차 · 다음 회차들 · today 위젯이 고를 회차 · 시간표가 칠할 회차 |
| `storage/party-schedule-view.ts` · `features/party-appointments/view-preference.ts` | 목록 · 보드 중 마지막으로 고른 보기 |
| `features/party-appointments/timeline.ts` | 한 주를 0 ~ 24시 줄 일곱 개로 나누기 · 칠할 회차 · 끝난 톤 · 지금 선 |
| `lib/time-wheel-values.ts` | 시각 휠의 시 · 분 값과 분을 칸에 맞추기. 앱 `TimeWheel` 과 웹 `TimePopover` 가 함께 쓴다 |

앱 소스(`apps/mobile/src/`)

| 파일 | 하는 일 |
|---|---|
| `app/party-appointments/AppointmentsScreen.tsx` | 세그먼트 · 주 이동 줄 · 보기 고르기 · 막대에서 카드로 스크롤 · ＋ |
| `app/party-appointments/ScheduleTimeline.tsx` · `AppointmentAgenda.tsx` | 목록 보기의 시간표 카드 · 요일별 목록 |
| `app/party-appointments/AppointmentBoard.tsx` · `board-metrics.ts` | 보드 보기의 요일 일곱 열 · 열 폭 |
| `app/party-appointments/OccurrenceCard.tsx` · `OccurrenceExtras.tsx` | 두 보기와 today 위젯이 함께 쓰는 회차 카드 · 시각 줄 · 알림 · 반복 · 메모 줄 |
| `app/party-appointments/OccurrenceCharacterCells.tsx` · `occurrence-characters.ts` · `character-cell-metrics.ts` · `name-lines.ts` · `name-widths.ts` | 캐릭터 칸(얼굴 · 월드 · 이름 머리와 보스 고리) · 한 줄에 둘 놓기 · 잰 폭으로 이름 나누기 |
| `components/organisms/BossRingPortrait/` | 보스 고리(난이도 고리 · 배지를 두른 초상). 통계 보스별 수입 타일도 쓴다 |
| `app/party-appointments/AppointmentMemoField.tsx` | 시트의 메모 칸(`components/molecules/MemoField/`, 누르면 여러 줄 입력 카드) · 상세의 메모 타일 |
| `app/party-appointments/AppointmentSheet.tsx` | 추가 · 상세 · 수정 시트와 보스 추가 단계 |
| `app/party-appointments/AppointmentTimeBand.tsx` · `AppointmentWeekdayTile.tsx` | 날짜 · 요일 · 시작 · 종료 타일 |
| `app/party-appointments/AppointmentBossList.tsx` · `AppointmentAlarmField.tsx` · `AppointmentSummaryTiles.tsx` | 보스 목록 · 알림 칸 · 상세의 알림 · 반복 타일 |
| `components/organisms/BossPicker/` | 보스 추가 단계의 본문 · 선택 줄 · 난이도 팝오버. 주간 보스 수입 계산기와 함께 쓴다 |
| `app/party-appointments/useBossPicker.ts` · `PickerCharacterSelect.tsx` | 보스 추가 단계의 상태 · 캐릭터 드롭다운. 캐릭터와 타일 묶음은 core `useBossPickerSource` 가 낸다 |
| `navigation/bar-groups.ts` · `navigation/LayerStack.tsx` | 스케줄러의 첫째 하위 탭 `Appointments` |

웹 소스(`apps/web/src/`)

| 파일 | 하는 일 |
|---|---|
| `app/appointments/page.tsx` · `appointments-host.tsx` | 페이지와 배선. 로그인을 마친 뒤에만 그린다. 앱 `AppointmentsScreen` 과 같은 쿼리 · 계산으로 본 주의 회차 · 시간표 · 목록을 만들고, today 위젯이 넣은 열기 요청을 읽어 창을 연다. 창이 쓰는 약속 목록 · 보스 고르기 원천을 읽어 창에 넘긴다 |
| `components/templates/PartyScheduleBody.tsx` | 제목 줄 · 주 이동 줄 · 두 보기. 시간표 막대에서 카드로 내려가 잠깐 강조한다 |
| `components/organisms/PageTitleRow.tsx` · `AddMenu.tsx` | 제목과 FAQ 물음표 · ＋ 와 그 아래 메뉴 |
| `components/organisms/ScheduleTimeline.tsx` | 목록 보기의 시간표 판 |
| `components/organisms/OccurrenceCard.tsx` | 목록 · 보드 회차 카드 |
| `components/organisms/AppointmentBoard.tsx` | 보드 보기의 요일 칸 · 하루 줄 · 여는 자리 |
| `components/molecules/SideScroller.tsx` | 보드를 가로로 넘기는 띠와 양옆 화살표. today 남은 스케줄 세로 열도 같은 부품이다 |
| `components/molecules/OccurrenceGroup.tsx` | 캐릭터 칸. today 위젯(열 227) · 목록 카드(열 286) · 보드 카드(반 폭 둘씩)가 함께 쓴다 |
| `components/molecules/EmptyState.tsx` | 빈 상태 |
| `components/organisms/AppointmentModal.tsx` | 상세 · 추가 · 수정 · 보스 추가 단계의 720 창과 저장 · 삭제. 약속 목록 · 보스 고르기 원천은 배선이 넘긴 것으로 그린다 |
| `components/organisms/AppointmentTimeBand.tsx` · `components/molecules/AppointmentTile.tsx` · `WeekdayTile.tsx` | 날짜 · 요일 · 시작 · 종료 타일과 그 팝오버 |
| `components/organisms/AppointmentBossList.tsx` · `AppointmentAlarmField.tsx` · `components/molecules/MemoInput.tsx` | 보스 목록 · 알림 칸 · 메모 칸 |
| `components/organisms/BossPicker.tsx` · `components/molecules/PickerCharacterSelect.tsx` · `BossDifficultyPopover.tsx` | 보스 추가 단계의 본문 · 선택 줄 · 캐릭터 드롭다운 · 난이도 캡슐 |
| `components/organisms/TimePopover.tsx` · `CalendarPopover.tsx` · `components/molecules/AnchoredPopover.tsx` | 시각 휠 · 달력 팝오버와 그 틀 |

## 스케줄의 형식

화면과 계산이 드는 형식이다. 저장은 서버 `party_appointments` 와 같은 칸 이름으로 한다(`time` · `alarmMinutesBefore` ·
`schedule.date` · `fromWeekCode` · `untilWeekCode`, 주는 주차 값, 보스 판은 `{ bossDifficultyId, ocid }`). 저장소가 그 사이를
바꾼다([[ADR-051]] 결정 12).

| 칸 | 뜻 |
|---|---|
| `bosses` | 보스 한 판마다 `bossKey` · `difficulty` · `ocid`. 하나 이상이고 캐릭터 묶음 순서로 펼친 줄 |
| `timeKst` | 시작 시각 `HH:mm`(KST) |
| `durationMinutes` | 시작부터 종료까지의 분. 1 이상 |
| `leadMinutes` | 몇 분 전에 알릴지. `null` 은 알림 없음, 0 은 정각 |
| `schedule` | `{ type: 'once', dateKey }` 또는 `{ type: 'weekly', weekday, fromWeek, untilWeek }`. `weekday` 는 0(일) ~ 6(토), 주는 리셋 주의 목요일이고 `untilWeek` 는 그 주를 포함하지 않는다 |
| `memo` | 메모. 없으면 칸째 없다. 반복 스케줄은 모든 주에 같은 메모를 보이고, 주별 예외에는 넣지 않는다 |
| `exceptions` | 반복 스케줄의 주별 예외. 키는 그 주의 목요일이고 값은 그 주 회차의 날짜 · 시각 · 길이 · 보스 · 알림 전체 |

## 앱

### 화면

| 부분 | 내용 | 누르면 |
|---|---|---|
| 제목 | `파티 스케줄` 과 FAQ 물음표([[ADR-150]]) | 물음표: FAQ 시트 |
| 세그먼트 | 헤더 오른쪽 `목록 \| 보드`. 마지막에 고른 보기로 연다 | 보기 바꾸기 |
| 주 이동 줄 | `←` · 주 이름과 날짜 범위 · `→`, 이번 주로 돌아가는 `≪` · `≫` | 주 이동 |
| ＋ | `매주 반복` · `한 번만` 두 항목 | 그 종류의 추가 시트 |

목요일 자정을 넘겨 이번 주가 바뀌면, 지난 이번 주를 보고 있었을 때만 새 이번 주로 옮긴다. 다른 주를 보고 있었으면
그대로 둔다. 지난 약속을 살피던 자리를 자정이 빼앗으면 안 되기 때문이다([[ADR-142]] 결정 8).

#### 목록 보기

| 부분 | 내용 | 누르면 |
|---|---|---|
| 시간표 카드 | 0 ~ 24시 시간축. 처음에는 오늘 한 줄(`오늘 시간표`), 펼치면 요일 일곱 줄(`주간 시간표`). 진행 중인 회차는 겹쳐도 모두 주황, 없으면 다음 회차 하나가 주황, 지금 선은 오늘 줄에만 | `주간 ⌄` · `오늘만 ⌃`: 펼치기 · 접기. 막대: 아래 목록의 그 회차 카드로 스크롤 |
| 요일별 목록 | 스케줄 있는 날만 요일 머리, 그 아래 회차 카드(시각과 알림 · 반복 한 줄 · 캐릭터 칸 · 메모 두 줄). 캐릭터 칸은 얼굴 · 월드 · 이름 머리와 보스 고리이고, 반 칸에 들어가면 둘씩 한 줄에 선다([[ADR-051]] 결정 16) | 카드: 상세 시트 |
| 빈 상태 | `{주 이름} 파티 스케줄이 없어요` | |

#### 보드 보기

요일 일곱 열(`목 → 수`)의 칸반이다. 폭 292 의 열(좁은 화면은 `화면 폭 − 36`)을 가로로 넘기고, 이번 주면 오늘 열부터 보인다.
열 안 카드는 좌우 안쪽 여백이 6 이고 작은 캐릭터 칸(보스 초상 32)을 쓴다. 보스 고리가 한 줄에 넷까지 들고, 보스가 하나인
캐릭터 둘이 이웃하면 한 줄에 선다([[ADR-051]] 결정 6 · 16).

| 부분 | 내용 | 누르면 |
|---|---|---|
| 열 머리 | 요일 · 날짜 · `오늘` 알약 · 회차 수, 그 아래 그 날의 0 ~ 24시 줄 | |
| 열 몸통 | 목록 보기와 같은 회차 카드의 작은 모양(좌우 안쪽 여백 6 · 작은 캐릭터 칸). 없으면 `스케줄 없음` | 카드: 상세 시트 |

### 시트

| 시트 | 제목 | 내용 |
|---|---|---|
| 추가(한 번만) | `스케줄 추가` | 날짜 · 시작 · 종료 타일, 보스 목록, 알림, 메모, `저장` |
| 추가(매주 반복) | `반복 스케줄 추가` | 날짜 대신 요일 세그먼트(목 → 수) |
| 상세 | `스케줄` | 읽기 모드. 알림 · 반복 타일, 메모(있을 때만), `수정` · `삭제`. 지난 주면 `지난 주 스케줄은 볼 수만 있어요` |
| 수정 | `스케줄 수정` | 추가와 같고, 반복이면 `이 주만 적용하기` 체크박스 |
| 보스 추가 | `보스 추가` | 캐릭터 드롭다운 · 그 아랫줄 `모든 보스` 토글 · `파티` · `스케줄러` · `모든 보스` 타일, `n개 선택됨` 줄 · `n개 추가` |

- 알림을 켤 때와 알림을 단 채 저장할 때 기기 권한과 `파티 스케줄 알림` 스위치를 확인한다.
- 입력 규칙은 아래 `## 입력 규칙` 이다.

## 웹

지금 그림은 화면 캔버스의 `Web/파티 스케줄` 이고, 무엇을 정했는지는 [[ADR-459]] 결정 1 에 있다. 흐름 · 단계 · 문구는 앱과 같고, 넓은 폭에
맞춰 배치만 다시 놓았다. 시안에 없는 것은 앱을 따랐다.

### 페이지

| 부분 | 내용 | 누르면 |
|---|---|---|
| 제목 줄 | `파티 스케줄`(굵은 24)과 FAQ 물음표, 오른쪽에 `목록 \| 보드` 세그먼트와 ＋ | 물음표: FAQ 창(480). ＋: 그 아래로 펴지는 메뉴(240) `매주 반복` · `한 번만` |
| 주 이동 줄 | 앱과 같다 | 주 이동 |

- ＋ 는 앱의 떠 있는 ＋ 자리다. 웹은 가계부의 `＋ 기록 추가` 와 같은 `AddMenu` 로 제목 줄 오른쪽 끝에 둔다.
- 마지막에 고른 보기와 약속 목록을 읽기 전에는 세그먼트와 보기 자리를 비운다. 읽기 전의 빈 목록을 빈 상태로 그리거나, 보드를 고른
  사람에게 목록이 한 번 스치지 않게 하려는 것이다.
- today 의 `다음 파티 스케줄` 위젯에서 회차나 등록 칸을 눌러 오면 앱과 같은 열기 요청(`open-request.ts`)을 읽어 그 회차가 든 주로
  가서 상세 창을 열거나, 그 종류의 추가 창을 연다. 목요일 자정을 넘겼을 때 보는 주를 옮기는 규칙도 앱과 같다.

### 목록 보기

| 부분 | 내용 | 누르면 |
|---|---|---|
| 시간표 판 | 앱 시간표 카드와 같은 줄 · 접힘 · 막대 색이다. 줄 머리는 요일과 날짜이고, 위에 0 · 6 · 12 · 18 · 24 눈금 글자, 줄 안에 6 · 12 · 18 세로 눈금이 있다. 오늘이 없는 다른 주는 접을 줄이 없어 펼친 채다 | 막대: 그 회차 카드로 내려가(카드 위 12 여백) 1.2초 동안 주황 바탕 |
| 요일별 목록 | 스케줄 있는 날만 요일(굵은 18)과 `11월 26일`, 그 아래 회차 카드. 카드는 `panel` 판이고 시각(굵은 18) · 오늘 시작 전이면 남은 시간 · 알림 · 반복 한 줄, 캐릭터 칸, 메모 한 줄이다. 캐릭터 칸은 카드 안 1162 를 네 열(286)로 나눠 보스 수만큼 열을 차지한다 | 카드: 상세 창 |
| 빈 상태 | 앱과 같은 `{주 이름} 파티 스케줄이 없어요` · `파티 보스 스케줄을 적어 두면 시작 전에 알려 드려요` | |

### 보드 보기

요일 칸(폭 304, 사이 8)을 가로로 놓아 넷 가까이 보인다. 판 양옆 바깥에 둥근 화살표(40, 반투명 글자색 바탕 · 흐린 꺾쇠)가 있어 한 번에 한 칸씩 넘기고, 트랙패드로
가로로 밀어도 넘어간다. 스크롤 막대는 숨긴다. 이번 주면 오늘 칸이 왼쪽 끝에서 열리고, 끝을 넘으면 끝에 멈춘다. 다른 주는 목요일부터다.

| 부분 | 내용 | 누르면 |
|---|---|---|
| 칸 머리 | 요일(굵은 16, 오늘은 주황 글자) · `11/26` · `오늘` 알약 · 회차 수, 그 아래 높이 8 의 0 ~ 24시 줄과 오늘의 지금 선. 머리 글자는 칸 끝에서 12 라 카드 안 글자와 같은 세로줄이고, 줄과 카드는 칸 끝에서 6 이다 | |
| 칸 몸통 | 회차 카드의 작은 모양(`bg` 바탕 · 모서리 16 · 시각 굵은 14). 줄이 넘치면 알림 · 반복이 다음 줄로 간다. 캐릭터 칸은 반 폭(137)에 들면 둘씩 한 줄이고, 메모는 두 줄까지다. 없으면 `스케줄 없음` | 카드: 상세 창 |
| 화살표 | 더 갈 수 없는 쪽은 흐리게 막힌다. 세로 자리는 판 중 화면에 보이는 부분의 가운데다. 판이 화면에 다 들면 판 가운데, 화면보다 길면 화면 가운데에 따라온다 | 한 칸 넘기기 |

그 주에 회차가 하나도 없으면 칸 대신 빈 상태다.

### 스케줄 창

앱 시트의 단계를 720 창 하나에 둔다. 창 높이는 화면의 82% 로 정해 두고 단계가 바뀌어도 크기와 자리가 그대로다([[ADR-335]] 결정 4).
오른쪽 위에 닫기 X, 둘째 단계부터 제목 바로 앞에 `‹`(`ModalBackButton`)가 있다([[ADR-335]] 결정 34).

| 단계 | 내용 |
|---|---|
| 상세 | 날짜 · 시작 · 종료 타일(지난 주면 흐림), 보스 목록(캐릭터마다 324 칸, 두 열), 알림 · 반복 타일, 메모(있을 때만). 아래 `수정` 과 빨간 `삭제`. 지난 주면 `지난 주 스케줄은 볼 수만 있어요` |
| 추가 · 수정 | 한 번만은 넓은 날짜 타일(`11/28 (토) ~ 11/29 (일)`)과 시작 · 종료 타일이 한 줄이다. 매주 반복은 요일 타일(일곱 칸, 다음 날로 넘어가면 두 칸을 잇는다) 옆에 시작 · 종료를 위아래로 둔다. 보스 목록은 줄 왼쪽 손잡이를 끌어 캐릭터 안에서 차례를 바꾸고 X 로 뺀다. 알림은 체크와 알약, 메모는 칸에서 바로 친다. 반복을 고칠 때 `이 주만 적용하기` 와 그 주 날짜. `저장` |
| 보스 추가 | 캐릭터 드롭다운(얼굴 · 월드 · 이름 · 레벨 · `보스 n`) · `모든 보스` 스위치 · 묶음마다 보스 타일(88, 고르면 체크 원, 이미 든 보스는 `등록됨`). 아래 선택 줄은 `n개 선택됨` · 캐릭터 묶음별 고리와 난이도 배지 · `n개 추가`. 고리를 누르면 난이도 캡슐(난이도 · `제거`) |

- 날짜는 달력 팝오버(248), 시작 · 종료는 시각 휠 팝오버다. 휠은 위아래 화살표 · 마우스 휠 · 이웃 칸 누르기로 돌리고 `확인` 으로
  정한다. 종료 휠은 앱처럼 시작 시부터 한 바퀴 서서 23 다음 00 으로 자정을 넘고, 시작과 같은 시에서는 시작과 같거나 이른 분을
  막는다. 알림 `직접` 은 `n시간 n분 전` 휠이다.
- 삭제 확인은 400 창이고 문구 · 단추는 앱과 같다.

### 웹에 없는 것

- 알림을 울리지 않는다(사용자 결정 2026-12-01). 그래서 알림을 켤 때 · 저장할 때 권한과 `파티 스케줄 알림` 스위치를 확인하지
  않는다. 알림 칸의 값은 스케줄에 그대로 저장한다.
- 보스 추가 단계에서 고른 초상이 선택 줄로 날아가는 움직임, 시간표 막대를 누를 때의 진동은 없다.

## 입력 규칙

앱 시트와 웹 창이 같은 core 함수(`draft.ts` · `edit.ts` · `boss-picker.ts`)로 따른다.

- 처음 시각은 다음 정각, 종료는 그 30분 뒤다. 시작을 바꾸면 종료가 다시 시작 + 30분이 된다.
- 종료가 시작보다 이르면 다음 날이다. 같은 시각은 저장할 수 없다.
- 날짜는 오늘부터 365일 뒤까지 고른다.
- 알림은 `정각 · 10분 전 · 30분 전 · 1시간 전 · 직접` 이고, 켜면 처음 값은 `10분 전` 이다.
- 메모는 길이 제한이 없다. 반복 스케줄을 `이 주만 적용하기` 로 고쳐도 메모는 스케줄 전체에 적용한다.
- 보스 추가 단계는 같은 캐릭터 · 같은 보스가 든 스케줄이 이미 있는 타일의 초상 윗변에 `등록됨` 알약을 붙인다. 기간은 시트의
  시작 날짜가 든 리셋 주이고, 월간 보스(검은 마법사)는 그 날짜가 든 달이다. 수정할 때는 고치는 스케줄 자신을 빼고 센다.
  중복 저장을 막지 않으므로 붙은 타일도 흐리지 않고 그대로 고를 수 있다([[ADR-051]] 결정 15).

## 숨기는 캐릭터

비활성화된 메이플 ID 의 캐릭터는 보스를 숨기고 알림을 울리지 않는다([[ADR-028]] 결정 12).

파티 스케줄은 기기 간 동기화로 같은 사람의 모든 기기에 들어온다. 이 기기에 그 부계정의 키가 없을 때도 그 캐릭터의 보스를 숨기고 알림을
울리지 않는다([[ADR-099]] 결정 69). 이 기기에서 부를 수 없는 캐릭터라, 그대로 두면 새 기기에서는 이름 없는 알림이 뜨기 때문이다.

- 숨기는 보스는 판의 `ocid` 가 비활성화된 메이플 ID 나 키가 있던 기기의 부계정 캐릭터(`loadHiddenMapleIds` 의 `ocids`)이거나 `#` 로 시작하는 것이다(`hiddenOcidOf`).
  `#` 는 이 기기가 그 캐릭터를 모른다는 표시다. 새 기기에 받은 부계정 캐릭터와 지운 캐릭터가 든다.
- 숨기는 단위는 보스 한 판이다. 반복 스케줄의 주별 예외도 그 주의 보스로 가른다. 한 회차의 보스가 모두 숨으면 그 회차가 서지 않고,
  남으면 남은 보스로 선다(`visibleAppointments` 와 `occurrencesInWeek` 의 빈 회차 빼기).
- 숨은 보스는 목록 · 보드 · 시간표, today 의 `다음 파티 스케줄`, 보스 추가 단계의 `등록됨`, 알림 어디에도 들지 않는다. 알림 문구도 남은
  보스로 짓는다. 알림이 가리킨 회차가 숨었으면 그 주만 연다.
- 기록은 지우지 않는다. 추적 목록이 바뀌거나, 키를 등록하거나 키가 무효가 되면(`auth_methods`) 숨길 캐릭터를 다시 읽고 알림을 다시 맞춘다.
- 이 기기에서 보스 일부가 숨은 스케줄을 고쳐 저장하면 숨은 보스를 남긴다(`withHiddenBosses`). 화면에 없는 보스를 빠뜨리면 서버와 키가
  멀쩡한 다른 기기에서까지 지워진다. 삭제는 스케줄 전체를 지운다.

## 알림

| 항목 | 값 |
|---|---|
| 종류 | `party-appointment` |
| 범위 | 지금부터 7일 안에 울릴 회차 |
| 울리는 시각 | 회차 시작 − `leadMinutes` |
| 채널 | 안드로이드 `party`(`파티 스케줄`, `HIGH`) |
| 문구 | `낟낟 파티 보스 스케줄이 곧 시작해요` / `21:00 낟낟 하드 림보 외 2마리 파티 10분 전이에요` |
| 누르면 | 파티 스케줄 탭에서 그 회차가 속한 주를 열고 상세를 연다. 회차가 없으면 그 주만 연다 |

알림은 앱만 울린다. 웹은 알림을 예약하지 않는다.

today 의 `다음 파티 스케줄` 위젯도 진행 중이거나 오늘 시작할 회차를 모두, 없으면 시작 전인 가장 가까운 회차를 보여 주고, 누른 회차의 상세를 같은 방법으로 연다. 회차가 없으면
위젯이 맨 아래 줄에서 `매주 반복` · `한 번만` 칸을 보여 주고, 누르면 이 탭에서 그 종류의 새 스케줄 시트가 열린다.

## 저장

| 키 | 값 | 데이터 삭제 |
|---|---|---|
| `partyAppointments` | 약속 배열(서버 칸 이름) | 남긴다 |
| `partyAlarmEnabled` | `on` · `off`(없으면 켜짐) | 남긴다 |
| `partyScheduleView` | `list` · `board`(없으면 목록) | 남긴다 |

웹은 같은 키를 이 브라우저의 저장소에 둔다([persistence](../persistence/README.md) 의 `## 웹`).

/**
 * 위젯 2. 캐릭터별 남은 스케줄을 일일·주간·월간 탭으로 그리는 `4×auto` 타일.
 *
 * 지키는 것 셋.
 *
 * ① 목록은 캐릭터 전부다. 접기도 상한도 없다. 타일이 `4×auto` 라 목록이 줄면 아래 위젯이 전부
 *    따라 움직인다.
 * ② 남은 수가 0 이면 `CLEAR` 다. 대상이 애초에 없던 캐릭터도 같은 배지라 뷰모델이 분모를 안 센다.
 * ③ 순서는 탭을 바꿀 때마다 core 의 `orderScheduleRows` 로 세운다. 동기화 실패가 맨 아래, 그다음 남은 개수 많은 순, 동수면
 *    캐릭터 관리 순서다. 뷰모델은 관리 순서까지만 준다. 웹 위젯도 같은 함수를 쓴다.
 *
 * 접힌 수와 펼친 본문(`ScheduleChecklist`)은 둘 다 캐릭터의 체크리스트를 탭으로 고른 것(`cycleChecklistOf`)이라 같은 수를 말한다.
 * 주간 보스만 남은 수를 주간 한도로 잘라, 펼친 본문의 이름이 그 수보다 많을 수 있다. 어느 보스를 거를지 앱은 모른다.
 *
 * 태블릿 가로는 캐릭터마다 펼친 채 서는 세로 열이다. 폭이 남아 누르지 않아도 다 보인다. 세로는 폰과 같은 줄이다.
 *
 * @see docs/features/today.md 위젯 정책
 */

import { useEffect, useState } from 'react'
import { Image, Pressable, ScrollView, View } from 'react-native'

import { Badge, ChevronDownIcon, ChevronUpIcon, Text } from '../../../components/atoms'
import { Segment } from '../../../components/molecules/Segment/Segment'
import { CharacterAvatar } from '../../../components/molecules/CharacterAvatar/CharacterAvatar'
import { UnknownCharacterFace } from '../../../components/molecules/CharacterAvatar/UnknownCharacterFace'
import { TABULAR_NUMS } from '../../../constants/style/text-styles'
import { naturalAspectStyle } from '../../../lib/image-aspect'
import { useScreenLayout } from '../../../lib/screen-layout'
import { CYCLE_LABEL } from '@maple-routine/core/features/schedule-alert/notification-text'
import { useScheduleAlertOpenStore } from '@maple-routine/core/features/schedule-alert/open-request'
import {
  cycleChecklistOf,
  orderScheduleRows,
  type CycleChecklist,
  type ScheduleCycle,
} from '@maple-routine/core/features/remaining-schedule/order'
import type { ScheduleRowView } from '@maple-routine/core/features/today/view-model'
import { worldEmblemUrl } from '@maple-routine/core/lib/assets/asset-lookup'
import { worldNameOf } from '@maple-routine/core/lib/world/worlds'
import {
  COLUMN_FACE_PX,
  COLUMN_GAP_PX,
  HEAD_ROOM_PX,
  WIDGET_PADDING_PX,
  columnWidthPx,
  scheduleShapeOf,
} from './schedule-columns'
import { ClearBadge, ScheduleChecklist } from './ScheduleChecklist'
import type { WidgetProps } from './types'

/** 행 초상화 지름. 목록 밀도(행 45px)에 맞춘 값이라 `FACE_AVATAR_SIZE`(36)보다 작다. */
const PORTRAIT_PX = 32

/** 월드 엠블럼 높이. 웹 위젯 머리와 같은 값이다. 폭은 그림의 비율을 따른다 */
const EMBLEM_HEIGHT_PX = 15

/**
 * 숫자 칸의 바닥(천장이 아니다).
 *
 * 14 는 한 자리 수치가 라벨에서 떨어져 보이지 않게 잡은 값이고, 두 자리가 오면 칸이 내용을
 * 따라 늘어난다. `width` 로 두면 안 된다. 고정 폭이면 두 자리 수치의 마지막 글자가 오른쪽에서
 * 잘린다.
 */
const VALUE_MIN_WIDTH_PX = 14

/** 세그먼트가 고르는 값. 라벨이 곧 값이다(`Segment` 가 `options` 를 그대로 그린다). */
const CYCLE_LABELS = ['일일', '주간', '월간'] as const
type Cycle = (typeof CYCLE_LABELS)[number]

/** 탭 글자에서 core 의 탭 값으로 */
const CYCLE_OF: Readonly<Record<Cycle, ScheduleCycle>> = { 일일: 'daily', 주간: 'weekly', 월간: 'monthly' }

/** 한 탭에 남은 퀘스트 수 · 보스 수. 펼친 본문의 `남은 수/전체` 와 같은 묶음에서 센다 */
interface CycleCounts {
  quests: number
  bosses: number
}

function countsOf(checklist: CycleChecklist): CycleCounts {
  return { quests: checklist.quests?.remainingCount ?? 0, bosses: checklist.bosses?.remainingCount ?? 0 }
}

const VALUE_CLASS = 'text-right text-xs font-bold leading-tight text-text'
const LABEL_CLASS = 'text-xs leading-tight text-text-muted'

/** 수치 한 덩이. 퀘스트 3개·보스 1개. */
function Amount(props: { label: string; count: number }): React.JSX.Element {
  return (
    <View className="flex-row items-center gap-0.5">
      <Text numberOfLines={1} className={LABEL_CLASS}>
        {props.label}
      </Text>
      <Text style={{ minWidth: VALUE_MIN_WIDTH_PX, ...TABULAR_NUMS }} className={VALUE_CLASS}>
        {String(props.count)}
      </Text>
      <Text className={LABEL_CLASS}>
        개
      </Text>
    </View>
  )
}

/**
 * 묶음 라벨은 어느 탭에서나 붙는다. 일일은 퀘스트 N개, 월간은 보스 N개.
 *
 * 탭 이름만으로 뜻이 닫히는 자리에도 라벨을 두는 대신 규칙이 하나로 준다. 값이 있는 묶음이
 * 자기 이름과 함께 선다. 그래서 탭마다 다른 모양을 만들 분기가 없다.
 */
function Amounts(props: { counts: CycleCounts }): React.JSX.Element {
  const { counts } = props

  return (
    <View testID="schedule-stats" className="shrink-0 flex-row items-center gap-2.5">
      {counts.quests > 0 && <Amount label="퀘스트" count={counts.quests} />}
      {counts.bosses > 0 && <Amount label="보스" count={counts.bosses} />}
    </View>
  )
}

/** 실패 배지. `CLEAR` 배지와 같은 크기 · 두께다. 같은 자리에 서는 배지는 같은 크기를 쓴다 */
function IssueBadge(props: { issue: 'unavailable' | 'failed' }): React.JSX.Element {
  // 문구가 처방을 가른다. 조회 불가는 영구라 캐릭터 관리에서 손봐야 하고, 동기화 실패는
  // 새로고침이면 풀린다. 한 말로 덮으면 사용자가 새로고침만 반복한다.
  return (
    <Badge variant="error" size="xs" weight="bold" testID="schedule-issue" className="shrink-0">
      {props.issue === 'unavailable' ? '조회 불가' : '동기화 실패'}
    </Badge>
  )
}

function Portrait(props: { row: ScheduleRowView; size: number }): React.JSX.Element {
  return (
    <CharacterAvatar
      overFrame
      imageTestID="schedule-face"
      mirrored
      imageUrl={props.row.imageUrl}
      name={props.row.characterName}
      size={props.size}
      unavailable={props.row.syncIssue === 'unavailable'}
      className="shrink-0"
      fallback={
        // `CharacterRow` 와 같은 폴백. 이름 첫 글자는 이 캐릭터의 얼굴처럼 보여 못 가져왔다는 것을
        // 말하지 못한다.
        <UnknownCharacterFace testID="schedule-face-fallback" size={props.size} mirrored />
      }
    />
  )
}

/** 이름 앞의 월드 엠블럼. 월드를 모르면 자리를 비우지 않고 이름이 당겨 선다 */
function WorldEmblem(props: { worldKey: string | null }): React.JSX.Element | null {
  const emblem = worldEmblemUrl(props.worldKey)
  if (emblem === null) return null

  return (
    <Image
      testID="schedule-emblem"
      accessibilityLabel={worldNameOf(props.worldKey, '')}
      source={emblem}
      style={naturalAspectStyle(emblem, { height: EMBLEM_HEIGHT_PX })}
      resizeMode="contain"
    />
  )
}

function ScheduleRow(props: {
  row: ScheduleRowView
  cycle: Cycle
  expanded: boolean
  onToggle: () => void
}): React.JSX.Element {
  const { row, cycle } = props
  const checklist = cycleChecklistOf(row.checklist, CYCLE_OF[cycle])
  const cleared = row.syncIssue === null && checklist.remainingCount === 0
  // 다 끝낸 행도 끝낸 것을 보려고 연다. 그 탭에 담긴 항목이 없는 행은 보여 줄 것이 없고, 실패는 **모른다**.
  const openable = row.syncIssue === null && (checklist.quests !== null || checklist.bosses !== null)

  const head = (
    <View testID="schedule-row" className="flex-row items-center gap-2 py-1.5">
      <Portrait row={row} size={PORTRAIT_PX} />
      <View className="min-w-0 flex-1 flex-row items-center gap-[3px]">
        <WorldEmblem worldKey={row.worldKey} />
        <Text testID="schedule-name" numberOfLines={1} className="min-w-0 shrink text-xs font-semibold text-text">
          {row.characterName}
        </Text>
      </View>
      {row.syncIssue !== null ? (
        <IssueBadge issue={row.syncIssue} />
      ) : cleared ? (
        <ClearBadge testID="schedule-clear" />
      ) : (
        <Amounts counts={countsOf(checklist)} />
      )}
      {openable && (
        // lucide 그림은 `testID` 를 넘기지 않아 감싼 상자가 받는다.
        <View testID="schedule-chevron" className="shrink-0">
          {props.expanded ? (
            <ChevronUpIcon className="h-3.5 w-3.5 text-text-muted" strokeWidth={2.5} aria-hidden />
          ) : (
            <ChevronDownIcon className="h-3.5 w-3.5 text-text-disabled" strokeWidth={2.5} aria-hidden />
          )}
        </View>
      )}
    </View>
  )

  return (
    // 행마다 칸 하나. 칸의 색이 행 사이 경계라 구분선을 긋지 않는다. 다 끝낸 행은 `CLEAR` 배지와 같은 색 계열의 옅은 바탕이다.
    <View testID="schedule-row-cell" className={`rounded-[10px] px-2.5 ${cleared ? 'bg-secondary-tint' : 'bg-card-inset'}`}>
      {openable ? (
        <Pressable testID="schedule-toggle" role="button" aria-expanded={props.expanded} onPress={props.onToggle}>
          {head}
        </Pressable>
      ) : (
        head
      )}
      {openable && props.expanded && <ScheduleChecklist checklist={checklist} />}
    </View>
  )
}

/** 태블릿 가로의 세로 열 하나. 머리 아래에 그 탭의 퀘스트와 보스를 펼친 채 둔다. 못 읽은 캐릭터는 남은 것을 몰라 머리만 선다 */
function ScheduleColumn(props: { row: ScheduleRowView; cycle: Cycle; widthPx: number }): React.JSX.Element {
  const { row } = props
  const checklist = cycleChecklistOf(row.checklist, CYCLE_OF[props.cycle])
  const cleared = row.syncIssue === null && checklist.remainingCount === 0

  return (
    <View
      testID="schedule-column"
      style={{ width: props.widthPx }}
      className={`shrink-0 rounded-[10px] px-2.5 pb-2.5 pt-2 ${cleared ? 'bg-secondary-tint' : 'bg-card-inset'}`}
    >
      <View className="flex-row items-center gap-1.5">
        <Portrait row={row} size={COLUMN_FACE_PX} />
        <View className="min-w-0 flex-1 flex-row items-center gap-[3px]">
          <WorldEmblem worldKey={row.worldKey} />
          <Text testID="schedule-name" numberOfLines={1} className="min-w-0 shrink text-xs font-semibold text-text">
            {row.characterName}
          </Text>
        </View>
        {row.syncIssue !== null ? <IssueBadge issue={row.syncIssue} /> : cleared && <ClearBadge testID="schedule-clear" />}
      </View>
      {row.syncIssue === null && <ScheduleChecklist checklist={checklist} flush />}
    </View>
  )
}

/** 태블릿 가로의 세로 열 전부. 여섯을 넘으면 열 폭을 줄이지 않고 옆으로 넘긴다 */
function ScheduleColumns(props: { rows: readonly ScheduleRowView[]; cycle: Cycle; scrolls: boolean }): React.JSX.Element {
  const widthPx = columnWidthPx(useScreenLayout().bodyWidthPx)
  const columns = props.rows.map((row) => <ScheduleColumn key={row.ocid} row={row} cycle={props.cycle} widthPx={widthPx} />)

  if (!props.scrolls) {
    return (
      <View className="flex-row" style={{ gap: COLUMN_GAP_PX }}>
        {columns}
      </View>
    )
  }
  return (
    <ScrollView
      testID="schedule-columns-scroll"
      // 탭을 바꾸면 열 차례를 다시 세워 처음 위치에서 연다. 넘긴 위치를 두면 다른 캐릭터가 그 위치에 선다.
      key={props.cycle}
      horizontal
      showsHorizontalScrollIndicator={false}
      // 카드 끝까지 넘어가고, 열 위로 나온 머리가 잘리지 않게 상자를 넓힌 뒤 같은 만큼 안을 비운다.
      style={{ marginHorizontal: -WIDGET_PADDING_PX, marginTop: -HEAD_ROOM_PX }}
      contentContainerStyle={{ paddingHorizontal: WIDGET_PADDING_PX, paddingTop: HEAD_ROOM_PX, gap: COLUMN_GAP_PX }}
    >
      {columns}
    </ScrollView>
  )
}

export function RemainingScheduleWidget({ data }: WidgetProps): React.JSX.Element {
  /**
   * 보고 있는 주기. 저장소에 안 쓴다. 앱을 다시 켜면 언제나 일일이고 요일에 따라 기본 탭을
   * 바꾸지 않는다. 첫 화면이 날마다 다른 얼굴로 열리면 어제와 같은 화면 이 깨진다.
   */
  const [cycle, setCycle] = useState<Cycle>(() => {
    // 미완료 스케줄 알림을 눌러 왔으면 그 주기로 연다. 요청은 아래 이펙트가 비운다.
    const requested = useScheduleAlertOpenStore.getState().cycle
    return requested === null ? '일일' : CYCLE_LABEL[requested]
  })

  /**
   * 펼친 행 하나. `null` 은 전부 접힘이다.
   *
   * 하나만 연다. 여섯 명이 다 열리면 이 타일이 1,000px 을 넘고, 타일 안 스크롤은 금지다.
   * 기억하지도 않는다.
   */
  const [expandedOcid, setExpandedOcid] = useState<string | null>(null)

  // 보고 있는 중에 알림을 누르면 그 주기로 옮긴다. 받은 요청은 비워 다음 마운트가 다시 쓰지 않게 한다.
  useEffect(() => {
    const store = useScheduleAlertOpenStore
    if (store.getState().cycle !== null) store.getState().clear()
    return store.subscribe((state) => {
      if (state.cycle === null) return
      setCycle(CYCLE_LABEL[state.cycle])
      setExpandedOcid(null)
      store.getState().clear()
    })
  }, [])

  const rows = orderScheduleRows(data.schedule, CYCLE_OF[cycle])
  const shape = useScreenLayout().kind === 'wide' ? scheduleShapeOf(rows.length) : 'rows'

  return (
    <View testID="widget-remaining-schedule" className={shape === 'rows' ? 'p-3' : 'gap-2.5 p-3.5'}>
      {/* 제목 줄이 곧 탭 줄이다. 합계 `N개` 가 있던 자리에 세그먼트가 선다. 옆으로 넘기는 열은 스크롤 상자가 이 줄에 겹쳐서,
          이 줄이 위에 있어야 세그먼트가 눌린다. */}
      <View className={shape === 'scroll' ? 'z-10 flex-row items-center' : 'flex-row items-center'}>
        <Text className="text-11 font-bold text-text-muted">남은 스케줄</Text>
        <View className="ml-auto">
          <Segment
            // 제목 줄에 앉는 세그먼트라 today 에서는 한 단계 작게 둔다(사용자 지정).
            size="sm"
            options={CYCLE_LABELS}
            selected={cycle}
            onSelect={(value) => {
              setCycle(value)
              // 접힘이 `이 주기에 N개`인데 펼침이 다른 주기의 이름을 들면 두 층이 어긋난다.
              setExpandedOcid(null)
            }}
          />
        </View>
      </View>

      {rows.length === 0 ? (
        <Text className="pt-2.5 text-11 text-text-muted">추적 중인 캐릭터가 없습니다</Text>
      ) : shape !== 'rows' ? (
        <ScheduleColumns rows={rows} cycle={cycle} scrolls={shape === 'scroll'} />
      ) : (
        <View className="gap-1.5 pt-2">
          {rows.map((row) => (
            <ScheduleRow
              key={row.ocid}
              row={row}
              cycle={cycle}
              expanded={expandedOcid === row.ocid}
              // 열린 행을 다시 누르면 닫는다. 닫는 방법이 셰브런뿐이면 어디를 눌러야 닫히나 를
              // 사용자가 배워야 한다.
              onToggle={() => setExpandedOcid((current) => (current === row.ocid ? null : row.ocid))}
            />
          ))}
        </View>
      )}
    </View>
  )
}

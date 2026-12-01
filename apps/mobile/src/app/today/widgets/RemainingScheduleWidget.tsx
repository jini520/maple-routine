/**
 * 위젯 2. 캐릭터별 남은 스케줄을 일일·주간·월간 탭으로 그리는 `4×auto` 타일.
 *
 * 지키는 것 셋.
 *
 * ① 목록은 캐릭터 전부다. 접기도 상한도 없다. 타일이 `4×auto` 라 목록이 줄면 아래 위젯이 전부
 *    따라 움직인다.
 * ② 남은 수가 0 이면 `CLEAR` 다. 대상이 애초에 없던 캐릭터도 같은 배지라 뷰모델이 분모를 안 센다.
 * ③ 순서를 여기서 한 번만 세운다. 동기화 실패가 맨 아래, 그다음 남은 개수 많은 순, 동수면 캐릭터
 *    관리 순서다. 뷰모델은 관리 순서까지만 준다.
 *
 * @see docs/features/today.md 위젯 정책
 */

import { useEffect, useState } from 'react'
import { Pressable, View } from 'react-native'

import { Badge, ChevronDownIcon, ChevronUpIcon, Text } from '../../../components/atoms'
import { Segment } from '../../../components/molecules/Segment/Segment'
import { CharacterAvatar } from '../../../components/molecules/CharacterAvatar/CharacterAvatar'
import { UnknownCharacterFace } from '../../../components/molecules/CharacterAvatar/UnknownCharacterFace'
import { DIFFICULTY_NAME } from '@maple-routine/core/constants/domain/boss-difficulty'
import { TABULAR_NUMS } from '../../../constants/style/text-styles'
import { CYCLE_LABEL } from '@maple-routine/core/features/schedule-alert/notification-text'
import { useScheduleAlertOpenStore } from '@maple-routine/core/features/schedule-alert/open-request'
import type { RemainingBossView, ScheduleRowView } from '@maple-routine/core/features/today/view-model'
import type { WidgetProps } from './types'

/** 행 초상화 지름. 목록 밀도(행 45px)에 맞춘 값이라 `FACE_AVATAR_SIZE`(36)보다 작다. */
const PORTRAIT_PX = 32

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

/**
 * 한 주기에 남은 것. 뷰모델의 배열을 고를 뿐 새 판정을 하지 않는다.
 *
 * 월간 보스가 하나뿐이라 월간 탭이 성립한다. 둘이 되면 그때 다시 정한다.
 */
interface CycleItems {
  quests: readonly string[]
  bosses: readonly RemainingBossView[]
}

function cycleItems(row: ScheduleRowView, cycle: Cycle): CycleItems {
  if (cycle === '일일') return { quests: row.dailyNames, bosses: [] }
  if (cycle === '주간') return { quests: row.weeklyNames, bosses: row.weeklyBosses }
  return { quests: [], bosses: row.monthlyBosses }
}

function itemCount(items: CycleItems): number {
  return items.quests.length + items.bosses.length
}

/**
 * 그 탭의 순서. 실패는 맨 아래 · 남은 개수 많은 순 · 동수면 관리 순서.
 *
 * 받은 배열이 이미 관리 순서라 그 인덱스가 곧 동수의 기준이다. 인덱스를 얹어 정렬하는 것은
 * 정렬의 안정성에 기대지 않기 위해서다.
 *
 * 실패한 캐릭터는 남은 개수를 모르는 것이라 개수 비교에 참여시키지 않는다. 위로 올리면 제일
 * 밀린 캐릭터 자리를 모르는 값이 거짓으로 차지한다.
 */
function orderForCycle(rows: readonly ScheduleRowView[], cycle: Cycle): ScheduleRowView[] {
  return rows
    .map((row, index) => ({ row, index }))
    .sort((a, b) => {
      const aIssue = a.row.syncIssue !== null
      const bIssue = b.row.syncIssue !== null
      if (aIssue !== bIssue) return aIssue ? 1 : -1

      const countA = itemCount(cycleItems(a.row, cycle))
      const countB = itemCount(cycleItems(b.row, cycle))
      if (countA !== countB) return countB - countA

      return a.index - b.index
    })
    .map((entry) => entry.row)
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
function Amounts(props: { items: CycleItems }): React.JSX.Element {
  const { items } = props

  return (
    <View testID="schedule-stats" className="shrink-0 flex-row items-center gap-2.5">
      {items.quests.length > 0 && <Amount label="퀘스트" count={items.quests.length} />}
      {items.bosses.length > 0 && <Amount label="보스" count={items.bosses.length} />}
    </View>
  )
}

/** 상태 배지. 톤 둘뿐이라 `Badge` atom(primary/third)이 아니라 여기서 인라인으로 둔다. */
function StatusBadge(props: { testID: string; tone: 'clear' | 'issue'; label: string }): React.JSX.Element {
  // 같은 줄에 서는 난이도 배지가 `mini` 라 이것도 `mini` 다. 같은 곳에 서는 배지는 같은 크기를 쓴다.
  return (
    <Badge
      variant={props.tone === 'clear' ? 'secondary' : 'error'}
      size="xs"
      weight="bold"
      testID={props.testID}
      className="shrink-0"
    >
      {props.label}
    </Badge>
  )
}

function Portrait(props: { row: ScheduleRowView }): React.JSX.Element {
  return (
    <CharacterAvatar
      overFrame
      imageTestID="schedule-face"
      mirrored
      imageUrl={props.row.imageUrl}
      name={props.row.characterName}
      size={PORTRAIT_PX}
      unavailable={props.row.syncIssue === 'unavailable'}
      className="shrink-0"
      fallback={
        // `CharacterRow` 와 같은 폴백. 이름 첫 글자는 이 캐릭터의 얼굴처럼 보여 못 가져왔다는 것을
        // 말하지 못한다.
        <UnknownCharacterFace testID="schedule-face-fallback" size={PORTRAIT_PX} />
      }
    />
  )
}

/** 본문의 항목 하나. 이름만 있는 알약. 보스는 아래 `BossChip` 이 난이도를 앞에 단다. */
function NameChip(props: { name: string }): React.JSX.Element {
  return (
    <Text
      testID="schedule-detail-chip"
      numberOfLines={1}
      className="rounded-md bg-surface px-1.5 py-0.5 text-11 leading-tight text-text"
    >
      {props.name}
    </Text>
  )
}

/**
 * 보스 한 줄. 난이도는 공용 `Badge` 가 그린다.
 *
 * 이 화면만의 표기를 새로 만들지 않는 것이 요점이다. 같은 난이도가 보스 스케줄러·수익 화면과
 * 다른 색으로 보이면 그것이 같은 값이라는 것을 사람이 알아볼 수 없다.
 */
function BossChip(props: { boss: RemainingBossView }): React.JSX.Element {
  return (
    <View testID="schedule-detail-boss" className="flex-row items-center gap-1">
      {/* 작은 크기. 20px 배지가 줄 높이를 혼자 정하고 있었다. */}
      <Badge variant={props.boss.difficulty} size="xs">
        {DIFFICULTY_NAME[props.boss.difficulty]}
      </Badge>
      <Text numberOfLines={1} className="text-11 leading-tight text-text">
        {props.boss.name}
      </Text>
    </View>
  )
}

/**
 * 이름표는 **묶음이 둘일 때만**(주간) 붙는다. 여기서 라벨이 하는 일은 퀘스트 칩과 보스 칩을
 * 가르는 것 이라, 그릴 묶음이 하나뿐이면 할 일이 없다(접힘은 묶음마다 수치가 붙어 사정이 다르다).
 */
function DetailGroup(props: { label: string | null; children: React.ReactNode }): React.JSX.Element {
  return (
    <View className="gap-1">
      {props.label !== null && (
        <Text className="text-11 font-bold tracking-[.02em] text-text-muted">
          {props.label}
        </Text>
      )}
      <View className="flex-row flex-wrap items-center gap-1">{props.children}</View>
    </View>
  )
}

/**
 * 펼친 본문. 그 탭의 항목을 이름으로 낱개로 센다.
 *
 * 자르지 않는다. 일퀘가 여덟이면 여덟을 다 적는다. 외 3개로 접으면 펼친 이유가 사라진다.
 * 늘어난 높이는 `resolveWidgetPositions` 가 아래 타일을 밀어 흡수한다.
 */
function ScheduleDetail(props: { items: CycleItems; cycle: Cycle }): React.JSX.Element {
  const { items, cycle } = props
  const labelled = cycle === '주간'

  return (
    <View testID="schedule-detail" className="gap-2 pb-2.5 pl-10 pt-0.5">
      {items.quests.length > 0 && (
        <DetailGroup label={labelled ? '퀘스트' : null}>
          {/* 키가 이름이면 안 된다. `[주간 퀘스트] 타락한 세계수 주간 임무` 와 `… 정화에 대한
              보답` 이 둘 다 `타락한 세계수` 로 접혀 같은 키가 둘이 된다. */}
          {items.quests.map((name, index) => (
            <NameChip key={`${name}-${String(index)}`} name={name} />
          ))}
        </DetailGroup>
      )}
      {items.bosses.length > 0 && (
        <DetailGroup label={labelled ? '보스' : null}>
          {items.bosses.map((boss) => (
            <BossChip key={`${boss.difficulty}-${boss.bossKey ?? boss.name}`} boss={boss} />
          ))}
        </DetailGroup>
      )}
    </View>
  )
}

function ScheduleRow(props: {
  row: ScheduleRowView
  cycle: Cycle
  expanded: boolean
  onToggle: () => void
}): React.JSX.Element {
  const { row, cycle } = props
  const items = cycleItems(row, cycle)
  // 펼칠 것이 없는 행은 누를 수도 없다. CLEAR 는 보여 줄 것이 없고, 실패는 **모른다**.
  const openable = row.syncIssue === null && itemCount(items) > 0

  const head = (
    <View testID="schedule-row" className="flex-row items-center gap-2 py-1.5">
      <Portrait row={row} />
      <Text
        testID="schedule-name"
        numberOfLines={1}
        className="min-w-0 flex-1 text-xs font-semibold text-text"
      >
        {row.characterName}
      </Text>
      {row.syncIssue !== null ? (
        // 문구가 처방을 가른다. 조회 불가는 영구라 캐릭터 관리에서 손봐야 하고, 동기화 실패는
        // 새로고침이면 풀린다. 한 말로 덮으면 사용자가 새로고침만 반복한다.
        <StatusBadge
          testID="schedule-issue"
          tone="issue"
          label={row.syncIssue === 'unavailable' ? '조회 불가' : '동기화 실패'}
        />
      ) : itemCount(items) === 0 ? (
        <StatusBadge testID="schedule-clear" tone="clear" label="CLEAR" />
      ) : (
        <Amounts items={items} />
      )}
      {openable &&
        (props.expanded ? (
          <ChevronUpIcon testID="schedule-chevron" className="h-3.5 w-3.5 shrink-0 text-text-muted" strokeWidth={2.5} aria-hidden />
        ) : (
          <ChevronDownIcon testID="schedule-chevron" className="h-3.5 w-3.5 shrink-0 text-text-disabled" strokeWidth={2.5} aria-hidden />
        ))}
    </View>
  )

  return (
    // 행마다 `card-inset` 칸 하나. 칸의 색이 행 사이 경계라 구분선을 긋지 않는다.
    <View testID="schedule-row-cell" className="rounded-[10px] bg-card-inset px-2.5">
      {openable ? (
        <Pressable testID="schedule-toggle" role="button" aria-expanded={props.expanded} onPress={props.onToggle}>
          {head}
        </Pressable>
      ) : (
        head
      )}
      {openable && props.expanded && <ScheduleDetail items={items} cycle={cycle} />}
    </View>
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

  return (
    <View testID="widget-remaining-schedule" className="p-3">
      {/* 제목 줄이 곧 탭 줄이다. 합계 `N개` 가 있던 자리에 세그먼트가 선다. */}
      <View className="flex-row items-center">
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

      {data.schedule.length === 0 ? (
        <Text className="pt-2.5 text-11 text-text-muted">추적 중인 캐릭터가 없습니다</Text>
      ) : (
        <View className="gap-1.5 pt-2">
          {orderForCycle(data.schedule, cycle).map((row) => (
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

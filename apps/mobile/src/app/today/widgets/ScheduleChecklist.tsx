/**
 * 남은 스케줄 행을 펼친 본문이자 태블릿 칸의 본문. 웹 today 위젯의 칸과 같은 모양이다.
 *
 * 묶음(퀘스트 · 보스)마다 이름과 `남은 수/전체`(다 끝냈으면 `CLEAR`)를 달고, 남은 퀘스트는 아이콘과 이름을 담은 이름표, 남은 보스는 난이도
 * 고리를 두른 초상이다. 끝낸 것은 이름 없이 어둡게 덮고 체크를 놓은 그림이다. 이름까지 적으면 끝낸 것이 남은 것만큼 자리를 차지해 할 일을
 * 찾는 눈이 거기에 걸린다. 그림이 없는 퀘스트와 지하 수로는 아이콘 대신 글자다. 고르는 것은 `questMarkOf` 다.
 *
 * @see docs/features/today.md 남은 스케줄과 공유 컨텐츠
 */

import { Image as CoverImage } from 'expo-image'
import { Image, View } from 'react-native'
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg'

import { Badge, CheckIcon, difficultyBadgeStyle, Text } from '../../../components/atoms'
import { BossPortrait } from '../../../components/molecules/BossPortrait/BossPortrait'
import { BossRingPortrait } from '../../../components/organisms/BossRingPortrait/BossRingPortrait'
import { DIFFICULTY_NAME } from '@maple-routine/core/constants/domain/boss-difficulty'
import { TABULAR_NUMS } from '../../../constants/style/text-styles'
import type { ChecklistSection, CycleChecklist } from '@maple-routine/core/features/remaining-schedule/order'
import { questMarkOf, type QuestMark } from '@maple-routine/core/features/remaining-schedule/quest-mark'
import type { ChecklistBoss, ChecklistQuest } from '@maple-routine/core/features/remaining-schedule/remaining-schedule'
import { bossPortraitAssetIdOf } from '@maple-routine/core/lib/boss/bosses'
import { questColorsOf } from '@maple-routine/tokens/quest-color'
import { imageNaturalSize } from '../../../lib/image-aspect'
import { imageCropStyle, resolveImageCropLayout } from '../../../lib/image-crop-layout'
import { useThemeMode } from '../../../theme/context'
import {
  CHIP_ICON_PX,
  DONE_BOSS_PORTRAIT_PX,
  DONE_BOSS_PX,
  DONE_BOSS_RING_PX,
  DONE_QUEST_PX,
  DONE_SHADE,
  LEFT_BOSS_BADGE_MAX_SCALE,
  LEFT_BOSS_PORTRAIT_PX,
} from './schedule-checklist-metrics'

type IconMark = Extract<QuestMark, { kind: 'icon' }>
type TextMark = Extract<QuestMark, { kind: 'text' }>

/** 끝낸 그림을 어둡게 덮고 가운데에 놓는 흰 체크 */
function DoneShade(props: { checkClassName: string }): React.JSX.Element {
  return (
    <View
      testID="schedule-done-check"
      style={{ backgroundColor: DONE_SHADE }}
      className="absolute inset-0 items-center justify-center"
    >
      <CheckIcon className={`${props.checkClassName} text-white`} strokeWidth={3.5} aria-hidden />
    </View>
  )
}

/** 지역 아이콘 그림. 크기 · 모서리 · 바탕은 감싸는 상자가 정한다 */
function QuestImage(props: { mark: IconMark }): React.JSX.Element {
  const { image, crop } = props.mark
  const layout = resolveImageCropLayout(crop, imageNaturalSize(image))

  return layout.kind === 'cover' ? (
    <CoverImage
      testID="schedule-quest-icon-image"
      source={image}
      contentFit="cover"
      contentPosition={layout.position}
      style={imageCropStyle(layout)}
    />
  ) : (
    <Image testID="schedule-quest-icon-image" source={image} resizeMode="stretch" style={imageCropStyle(layout)} />
  )
}

/** 남은 퀘스트의 이름표. 바탕과 글자는 아이콘의 색이고, 색을 모르면 테마의 색이다 */
function QuestChip(props: { quest: ChecklistQuest; mark: IconMark }): React.JSX.Element {
  const { quest, mark } = props
  const mode = useThemeMode()
  const color = questColorsOf(quest.contentKey)?.[mode] ?? null

  return (
    <View
      testID="schedule-detail-quest"
      style={color === null ? undefined : { backgroundColor: color.background }}
      className={`min-h-7 max-w-full flex-row items-center gap-[5px] rounded-[7px] pl-1 pr-2 ${color === null ? 'bg-surface-2' : ''}`}
    >
      <View
        testID="schedule-quest-icon"
        style={{ width: CHIP_ICON_PX, height: CHIP_ICON_PX }}
        // RN 의 `<Image>` 는 부모의 둥근 모서리에 저절로 잘리지 않아 상자가 자른다.
        className="shrink-0 overflow-hidden rounded-[5px]"
      >
        <QuestImage mark={mark} />
      </View>
      <Text
        numberOfLines={1}
        style={color === null ? undefined : { color: color.ink }}
        className={`shrink text-xs font-semibold ${color === null ? 'text-text' : ''}`}
      >
        {quest.name}
      </Text>
    </View>
  )
}

/** 그림이 없는 퀘스트와 지하 수로의 이름표. 끝냈으면 앞에 체크를 놓고 글자를 흐리게 한다 */
function QuestTextChip(props: { mark: TextMark; done: boolean }): React.JSX.Element {
  const { mark, done } = props

  return (
    <View
      testID={done ? 'schedule-done-text' : 'schedule-detail-quest'}
      accessible={done}
      accessibilityLabel={done ? `${mark.label}${mark.score === null ? '' : ` ${mark.score}`} 완료` : undefined}
      className="min-h-7 max-w-full flex-row items-center gap-1 rounded-[7px] bg-surface-2 px-2"
    >
      {done && (
        // lucide 그림은 `testID` 를 넘기지 않아 감싼 상자가 받는다.
        <View testID="schedule-done-check" className="shrink-0">
          <CheckIcon className="h-[13px] w-[13px] text-text-muted" strokeWidth={3.5} aria-hidden />
        </View>
      )}
      <Text numberOfLines={1} className={`shrink text-xs font-semibold ${done ? 'text-text-muted' : 'text-text'}`}>
        {mark.label}
      </Text>
      {mark.score !== null && (
        <Text style={TABULAR_NUMS} className="shrink-0 text-xs text-text-muted">
          {mark.score}
        </Text>
      )}
    </View>
  )
}

/** 끝낸 퀘스트의 아이콘. 이름 글자가 없는 곳이라 읽어 줄 이름을 단다 */
function DoneQuestIcon(props: { quest: ChecklistQuest; mark: IconMark }): React.JSX.Element {
  return (
    <View
      testID="schedule-done-icon"
      role="img"
      accessibilityLabel={`${props.quest.name} 완료`}
      style={{ width: DONE_QUEST_PX, height: DONE_QUEST_PX }}
      className="shrink-0 overflow-hidden rounded-[7px] bg-surface-2"
    >
      <QuestImage mark={props.mark} />
      <DoneShade checkClassName="h-[13px] w-[13px]" />
    </View>
  )
}

/** `CLEAR` 배지. 행 머리와 묶음 머리가 같은 모양을 쓴다. 같은 뜻을 두 모양으로 쓰지 않는다 */
export function ClearBadge(props: { testID: string }): React.JSX.Element {
  return (
    <Badge variant="secondary" size="xs" weight="bold" testID={props.testID} className="shrink-0">
      CLEAR
    </Badge>
  )
}

/** 묶음 머리. 이름과 `남은 수/전체`, 다 끝냈으면 `CLEAR` 다. 주간 보스의 남은 수는 주간 한도로 잘라 초상 수보다 작을 수 있다 */
function SectionLabel<T>(props: { label: string; section: ChecklistSection<T> }): React.JSX.Element {
  const { section } = props

  return (
    <View className="flex-row items-center gap-1.5">
      <Text className="text-xs font-bold text-text-muted">{props.label}</Text>
      {section.remainingCount === 0 ? (
        <ClearBadge testID="schedule-section-clear" />
      ) : (
        <Text testID="schedule-fraction" className="text-xs">
          <Text style={TABULAR_NUMS} className="text-xs font-bold text-text">
            {String(section.remainingCount)}
          </Text>
          <Text style={TABULAR_NUMS} className="text-xs text-text-muted">{`/${String(section.total)}`}</Text>
        </Text>
      )}
    </View>
  )
}

/** 표에 없는 컨텐츠는 key 가 없어 이름이 겹칠 수 있다. 차례를 붙여 키가 둘이 되지 않게 한다 */
function questKeyOf(quest: ChecklistQuest, index: number): string {
  return `${quest.contentKey ?? quest.name}-${String(index)}`
}

function QuestSection(props: { section: ChecklistSection<ChecklistQuest> }): React.JSX.Element {
  const { section } = props

  return (
    <View testID="schedule-section" className="gap-1.5">
      <SectionLabel label="퀘스트" section={section} />
      {section.remaining.length > 0 && (
        <View className="flex-row flex-wrap gap-1.5">
          {section.remaining.map((quest, index) => {
            const mark = questMarkOf(quest)
            return mark.kind === 'icon' ? (
              <QuestChip key={questKeyOf(quest, index)} quest={quest} mark={mark} />
            ) : (
              <QuestTextChip key={questKeyOf(quest, index)} mark={mark} done={false} />
            )
          })}
        </View>
      )}
      {section.done.length > 0 && (
        <View className={`flex-row flex-wrap gap-1 ${section.remaining.length > 0 ? 'mt-0.5' : ''}`}>
          {section.done.map((quest, index) => {
            const mark = questMarkOf(quest)
            return mark.kind === 'icon' ? (
              <DoneQuestIcon key={questKeyOf(quest, index)} quest={quest} mark={mark} />
            ) : (
              <QuestTextChip key={questKeyOf(quest, index)} mark={mark} done />
            )
          })}
        </View>
      )}
    </View>
  )
}

function bossKeyOf(boss: ChecklistBoss): string {
  return `${boss.bossKey ?? boss.name}:${boss.difficulty}`
}

/** 읽어 줄 이름. 난이도가 색으로만 보이는 곳이 있어 이름에 넣는다 */
function bossLabelOf(boss: ChecklistBoss): string {
  return `${DIFFICULTY_NAME[boss.difficulty]} ${boss.name}`
}

/** 끝낸 보스의 초상. 난이도 배지 없이 배지의 테두리색과 칠로 고리만 두른다. 고리의 난이도는 잡은 난이도다 */
function DoneBoss(props: { boss: ChecklistBoss }): React.JSX.Element {
  const { boss } = props
  const { gradient, border } = difficultyBadgeStyle(boss.difficulty)
  // 그라데이션 id 를 난이도로 짓는다. 같은 id 를 다른 고리와 나눠 써도 칠이 같아서 어긋날 일이 없다.
  const fillId = `done-fill-${boss.difficulty}`
  const center = DONE_BOSS_PX / 2
  const radius = center - DONE_BOSS_RING_PX / 2
  const inset = (DONE_BOSS_PX - DONE_BOSS_PORTRAIT_PX) / 2

  return (
    <View testID="schedule-done-icon" style={{ width: DONE_BOSS_PX, height: DONE_BOSS_PX }} className="shrink-0">
      <View style={{ left: inset, top: inset }} className="absolute overflow-hidden rounded-full">
        <BossPortrait
          portraitAssetId={bossPortraitAssetIdOf(boss.bossKey)}
          label={`${bossLabelOf(boss)} 완료`}
          size={DONE_BOSS_PORTRAIT_PX}
        />
        <DoneShade checkClassName="h-[17px] w-[17px]" />
      </View>
      <Svg width={DONE_BOSS_PX} height={DONE_BOSS_PX} style={{ position: 'absolute', left: 0, top: 0 }} pointerEvents="none">
        <Defs>
          <LinearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={gradient[0]} />
            <Stop offset="1" stopColor={gradient[1]} />
          </LinearGradient>
        </Defs>
        <Circle
          testID="schedule-done-ring"
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke={border.borderColor as string}
          strokeWidth={DONE_BOSS_RING_PX}
        />
        <Circle cx={center} cy={center} r={radius} fill="none" stroke={`url(#${fillId})`} strokeWidth={DONE_BOSS_RING_PX / 2} />
      </Svg>
    </View>
  )
}

/**
 * 보스 묶음. 난이도는 난이도 배지의 색으로 그린다.
 *
 * 이 화면만의 색을 새로 만들지 않는 것이 요점이다. 같은 난이도가 보스 스케줄러 · 수익 화면과 다른 색으로 보이면 그것이 같은 값이라는
 * 것을 사람이 알아볼 수 없다.
 */
function BossSection(props: { section: ChecklistSection<ChecklistBoss> }): React.JSX.Element {
  const { section } = props

  return (
    <View testID="schedule-section" className="gap-1.5">
      <SectionLabel label="보스" section={section} />
      {section.remaining.length > 0 && (
        // 고리 자리가 고리보다 넓어 왼쪽이 비므로 그만큼 당겨 묶음 이름과 왼쪽 끝을 맞춘다.
        <View className="-ml-0.5 flex-row flex-wrap gap-x-1.5 gap-y-1">
          {section.remaining.map((boss) => (
            <BossRingPortrait
              key={bossKeyOf(boss)}
              testID="schedule-detail-boss"
              portraitAssetId={bossPortraitAssetIdOf(boss.bossKey)}
              label={bossLabelOf(boss)}
              difficulty={boss.difficulty}
              portraitSize={LEFT_BOSS_PORTRAIT_PX}
              badgeMaxScale={LEFT_BOSS_BADGE_MAX_SCALE}
            />
          ))}
        </View>
      )}
      {section.done.length > 0 && (
        <View className="flex-row flex-wrap gap-1">
          {section.done.map((boss) => (
            <DoneBoss key={bossKeyOf(boss)} boss={boss} />
          ))}
        </View>
      )}
    </View>
  )
}

/**
 * 퀘스트 묶음과 보스 묶음. 놓인 폭을 다 쓰고, 위아래 여백은 부르는 쪽이 준다.
 *
 * 자르지 않는다. 일퀘가 여덟이면 여덟을 다 그린다. `외 3개` 로 접으면 펼친 이유가 사라진다. 늘어난 높이는 `resolveWidgetPositions` 가
 * 아래 타일을 밀어 흡수한다.
 *
 * @example <ScheduleChecklist checklist={cycleChecklistOf(row.checklist, 'daily')} className="pb-2.5 pt-0.5" />
 */
export function ScheduleChecklist(props: { checklist: CycleChecklist; className: string }): React.JSX.Element {
  const { checklist } = props

  return (
    <View testID="schedule-detail" className={`gap-2.5 ${props.className}`}>
      {checklist.quests !== null && <QuestSection section={checklist.quests} />}
      {checklist.bosses !== null && <BossSection section={checklist.bosses} />}
    </View>
  )
}

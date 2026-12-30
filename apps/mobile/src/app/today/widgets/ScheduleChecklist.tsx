/**
 * 남은 스케줄 행을 펼친 본문. 웹 today 위젯의 가로 줄을 폰 폭에 옮긴 것이다.
 *
 * 묶음(퀘스트 · 보스)마다 이름과 `남은 수/전체`(다 끝냈으면 `CLEAR`)를 달고, 남은 것은 아이콘과 이름, 끝낸 것은 이름 없이
 * `완료 n` 옆의 흐린 아이콘으로 모은다. 이름까지 적으면 끝낸 것이 남은 것만큼 자리를 차지해 할 일을 찾는 눈이 거기에 걸린다.
 * 그림이 없는 퀘스트와 지하 수로는 아이콘 대신 글자다. 고르는 것은 `questMarkOf` 다.
 *
 * @see docs/features/today.md 남은 스케줄과 공유 컨텐츠
 */

import { Image as CoverImage } from 'expo-image'
import { Image, View } from 'react-native'

import { Badge, Text } from '../../../components/atoms'
import { BossPortrait } from '../../../components/molecules/BossPortrait/BossPortrait'
import { DIFFICULTY_NAME } from '@maple-routine/core/constants/domain/boss-difficulty'
import { TABULAR_NUMS } from '../../../constants/style/text-styles'
import type { ChecklistSection, CycleChecklist } from '@maple-routine/core/features/remaining-schedule/order'
import { questMarkOf } from '@maple-routine/core/features/remaining-schedule/quest-mark'
import type { ChecklistBoss, ChecklistQuest } from '@maple-routine/core/features/remaining-schedule/remaining-schedule'
import { bossPortraitAssetIdOf } from '@maple-routine/core/lib/boss/bosses'
import type { ImageCrop } from '@maple-routine/core/lib/image-crop'
import type { ImageAssetRef } from '@maple-routine/core/types/image-asset'
import { imageNaturalSize } from '../../../lib/image-aspect'
import { imageCropStyle, resolveImageCropLayout } from '../../../lib/image-crop-layout'

/** 남은 퀘스트 · 끝낸 퀘스트의 지역 아이콘 한 변 */
const QUEST_ICON_PX = 20
/** 남은 보스 초상 한 변. 난이도 배지와 이름 두 줄 높이에 맞춘다 */
const BOSS_ICON_PX = 30
/** 끝낸 보스 초상 한 변. 퀘스트 아이콘보다 크게 두어야 초상의 얼굴이 알아볼 만하다 */
const DONE_BOSS_ICON_PX = 24
/** 끝낸 것의 불투명도. 웹 위젯과 같은 값이라 두 화면에서 끝낸 것이 같은 무게로 읽힌다 */
const DONE_OPACITY = 0.45

/** 퀘스트 줄 앞의 지역 아이콘 */
function QuestIcon(props: {
  image: ImageAssetRef
  crop: ImageCrop
  done: boolean
  /** 읽어 줄 이름. 옆에 이름 글자가 있으면 주지 않는다 */
  label?: string
}): React.JSX.Element {
  const layout = resolveImageCropLayout(props.crop, imageNaturalSize(props.image))

  return (
    <View
      testID={props.done ? 'schedule-done-icon' : 'schedule-quest-icon'}
      role={props.label === undefined ? undefined : 'img'}
      accessibilityLabel={props.label}
      style={{ width: QUEST_ICON_PX, height: QUEST_ICON_PX, opacity: props.done ? DONE_OPACITY : 1 }}
      // RN 의 `<Image>` 는 부모의 둥근 모서리에 저절로 잘리지 않아 상자가 자른다.
      className="shrink-0 overflow-hidden rounded-[4px] bg-surface-2"
    >
      {layout.kind === 'cover' ? (
        <CoverImage
          testID="schedule-quest-icon-image"
          source={props.image}
          contentFit="cover"
          contentPosition={layout.position}
          style={imageCropStyle(layout)}
        />
      ) : (
        <Image testID="schedule-quest-icon-image" source={props.image} resizeMode="stretch" style={imageCropStyle(layout)} />
      )}
    </View>
  )
}

/** 퀘스트 이름 글자와 지하 수로의 점수. 점수는 이름보다 흐리다 */
function QuestText(props: { label: string; score: string | null }): React.JSX.Element {
  return (
    <>
      <Text numberOfLines={1} className="shrink text-xs font-semibold text-text">
        {props.label}
      </Text>
      {props.score !== null && (
        <Text style={TABULAR_NUMS} className="shrink-0 text-xs text-text-muted">
          {props.score}
        </Text>
      )}
    </>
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

/** 묶음 머리. 이름과 `남은 수/전체`, 다 끝냈으면 `CLEAR` 다. 주간 보스의 남은 수는 주간 한도로 잘라 이름 수보다 작을 수 있다 */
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

/** 끝낸 것. `완료 n` 뒤에 흐린 아이콘을 늘어놓는다. 끝낸 것이 없으면 줄째 없다 */
function DoneStrip(props: { count: number; children: React.ReactNode }): React.JSX.Element | null {
  if (props.count === 0) return null

  return (
    <View className="flex-row items-center gap-2">
      <Text className="shrink-0 text-xs text-text-disabled">{`완료 ${String(props.count)}`}</Text>
      <View className="min-w-0 flex-1 flex-row flex-wrap gap-1">{props.children}</View>
    </View>
  )
}

/** 남은 것을 늘어놓는 자리. 폭이 모자라면 다음 줄로 넘긴다 */
function RemainingWrap(props: { children: React.ReactNode }): React.JSX.Element {
  return <View className="flex-row flex-wrap gap-x-3 gap-y-1.5">{props.children}</View>
}

function QuestSection(props: { section: ChecklistSection<ChecklistQuest> }): React.JSX.Element {
  const { section } = props

  return (
    <View testID="schedule-section" className="gap-1.5">
      <SectionLabel label="퀘스트" section={section} />
      {section.remaining.length > 0 && (
        <RemainingWrap>
          {/* 표에 없는 컨텐츠는 key 가 없어 이름이 겹칠 수 있다. 차례를 붙여 키가 둘이 되지 않게 한다. */}
          {section.remaining.map((quest, index) => {
            const mark = questMarkOf(quest)
            return (
              <View
                key={`${quest.contentKey ?? quest.name}-${String(index)}`}
                testID="schedule-detail-quest"
                className={`h-5 max-w-full flex-row items-center ${mark.kind === 'icon' ? 'gap-1.5' : 'gap-1'}`}
              >
                {mark.kind === 'icon' && <QuestIcon image={mark.image} crop={mark.crop} done={false} />}
                <QuestText label={mark.kind === 'icon' ? quest.name : mark.label} score={mark.kind === 'icon' ? null : mark.score} />
              </View>
            )
          })}
        </RemainingWrap>
      )}
      <DoneStrip count={section.done.length}>
        {section.done.map((quest, index) => {
          const key = `${quest.contentKey ?? quest.name}-${String(index)}`
          const mark = questMarkOf(quest)
          // 이름 글자가 없는 자리라 읽어 줄 이름을 단다. 그림만으로는 무엇을 끝냈는지 들리지 않는다.
          if (mark.kind === 'icon') return <QuestIcon key={key} image={mark.image} crop={mark.crop} done label={quest.name} />
          return (
            <View key={key} testID="schedule-done-text" style={{ opacity: DONE_OPACITY }} className="h-5 max-w-full flex-row items-center gap-1">
              <QuestText label={mark.label} score={mark.score} />
            </View>
          )
        })}
      </DoneStrip>
    </View>
  )
}

function bossKeyOf(boss: ChecklistBoss): string {
  return `${boss.bossKey ?? boss.name}:${boss.difficulty}`
}

/**
 * 보스 묶음. 난이도는 공용 `Badge` 가 그린다.
 *
 * 이 화면만의 표기를 새로 만들지 않는 것이 요점이다. 같은 난이도가 보스 스케줄러 · 수익 화면과 다른 색으로 보이면 그것이 같은 값이라는
 * 것을 사람이 알아볼 수 없다.
 */
function BossSection(props: { section: ChecklistSection<ChecklistBoss> }): React.JSX.Element {
  const { section } = props

  return (
    <View testID="schedule-section" className="gap-1.5">
      <SectionLabel label="보스" section={section} />
      {section.remaining.length > 0 && (
        <RemainingWrap>
          {section.remaining.map((boss) => (
            <View key={bossKeyOf(boss)} testID="schedule-detail-boss" className="max-w-full flex-row items-center gap-1.5">
              <BossPortrait portraitAssetId={bossPortraitAssetIdOf(boss.bossKey)} label={boss.name} size={BOSS_ICON_PX} shape="square" />
              <View className="shrink items-start gap-px">
                <Badge variant={boss.difficulty} size="xs">
                  {DIFFICULTY_NAME[boss.difficulty]}
                </Badge>
                <Text numberOfLines={1} className="text-xs font-semibold text-text">
                  {boss.name}
                </Text>
              </View>
            </View>
          ))}
        </RemainingWrap>
      )}
      <DoneStrip count={section.done.length}>
        {section.done.map((boss) => (
          <View key={bossKeyOf(boss)} testID="schedule-done-icon" style={{ opacity: DONE_OPACITY }}>
            <BossPortrait portraitAssetId={bossPortraitAssetIdOf(boss.bossKey)} label={boss.name} size={DONE_BOSS_ICON_PX} shape="square" />
          </View>
        ))}
      </DoneStrip>
    </View>
  )
}

/**
 * 펼친 본문. 얼굴 열(40)을 비우고 이름 아래에 선다. `flush` 면 왼쪽을 비우지 않는다. 태블릿 가로의 세로 열은 폭이 좁아 얼굴 열을
 * 비우면 이름이 잘린다.
 *
 * 자르지 않는다. 일퀘가 여덟이면 여덟을 다 그린다. `외 3개` 로 접으면 펼친 이유가 사라진다. 늘어난 높이는 `resolveWidgetPositions` 가
 * 아래 타일을 밀어 흡수한다.
 *
 * @example <ScheduleChecklist checklist={cycleChecklistOf(row.checklist, 'daily')} />
 */
export function ScheduleChecklist(props: { checklist: CycleChecklist; flush?: boolean }): React.JSX.Element {
  const { checklist } = props

  return (
    <View testID="schedule-detail" className={props.flush === true ? 'gap-2.5 pt-1' : 'gap-2.5 pb-2.5 pl-10 pt-0.5'}>
      {checklist.quests !== null && <QuestSection section={checklist.quests} />}
      {checklist.bosses !== null && <BossSection section={checklist.bosses} />}
    </View>
  )
}

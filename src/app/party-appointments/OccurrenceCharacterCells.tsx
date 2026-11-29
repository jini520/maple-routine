/**
 * 회차의 캐릭터 칸 묶음. 파티 스케줄의 회차 카드와 today 의 다음 파티 스케줄 위젯이 같이 쓴다.
 *
 * 칸 하나는 왼쪽 머리(얼굴 · 월드 엠블럼 · 이름)와 오른쪽 보스 고리 줄이다. 보스 이름은 적지 않는다. 보스는 초상으로,
 * 난이도는 고리 색과 배지로 읽는다. 고리가 한 줄에 안 들면 칸 안에서 다음 줄로 넘기고, 머리는 칸의 세로 가운데에 선다.
 * 좁은 보드 열은 고리 · 좌우 여백 · 머리 간격을 줄인 작은 칸(`compact`)을 쓴다.
 *
 * 이웃한 두 칸이 모두 반 칸에 들면 한 줄에 둘을 놓는다. 그 판단은 줄바꿈 상자가 한다. 칸 자리의 폭이 반 칸과 한 줄 사이로
 * 묶여 있어서, 반 칸보다 넓은 칸은 혼자 한 줄을 쓰고 같은 줄의 두 칸은 높이가 같다.
 *
 * 이름 칸 폭은 같은 글자 크기의 한글 네 글자 폭이고, 이름을 몇 줄로 나눌지는 기기에서 잰 폭으로 정한다(`name-lines.ts`).
 * 재는 글자는 화면 밖의 보이지 않는 상자에 그려 폭만 읽고, 잰 폭은 글자 크기마다 앱이 켜져 있는 동안 기억한다.
 */
import { useState } from 'react'
import { Image, View, type LayoutChangeEvent } from 'react-native'
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg'

import { Badge, difficultyBadgeStyle, Text } from '../../components/atoms'
import type { BadgeDifficulty } from '../../components/atoms/Badge/Badge'
import { BossPortrait } from '../../components/molecules/BossPortrait/BossPortrait'
import { CharacterAvatar } from '../../components/molecules/CharacterAvatar/CharacterAvatar'
import { DIFFICULTY_NAME } from '../../constants/domain/boss-difficulty'
import { worldEmblemUrl } from '../../lib/assets/asset-lookup'
import { bossPortraitAssetIdOf, bossShortNameOf } from '../../lib/boss/bosses'
import { worldNameOf } from '../../lib/world/worlds'
import { useTextScale } from '../../theme/text-scale'
import type { BossDifficulty } from '../../types'
import type { PartyAppointmentBoss } from '../../types/party-appointment'
import {
  BADGE_SPILL,
  CELL_PADDING_Y,
  CELL_SIZES,
  characterHeadWidth,
  characterSlotBasis,
  EMBLEM_GAP,
  EMBLEM_HEIGHT,
  EMBLEM_WIDTH,
  FACE_SIZE,
  PAIR_GAP,
  RING_GAP,
  type CellSize,
} from './character-cell-metrics'
import { CELL_REFERENCE_TEXT, nameLinesOf, nameMeasureTexts, type NameLines } from './name-lines'
import { measuredWidths, widthKeyOf } from './name-widths'
import type { OccurrenceCharacter } from './occurrence-characters'

const NAME_CLASS = 'text-10 font-semibold text-text'
/** 두 줄 이름의 줄 높이. 영문 아래 획과 다음 줄 위 획이 겹치지 않는 가장 작은 값이다 */
const TWO_LINE_HEIGHT = 11
/** 재는 상자의 폭. 가장 넓은 이름도 한 줄로 재도록 넉넉히 */
const PROBE_WIDTH = 1000

/** 초상을 고리 자리 안쪽에 두는 여백. 그 둘레에 테두리와 칠 두 겹을 두른다 */
const PORTRAIT_INSET = 6
/** 초상 가장자리에서 고리 중심선까지 */
const RING_OFFSET = 3.75
const RING_BORDER_WIDTH = 3.5
const RING_FILL_WIDTH = 2
/** 배지가 초상 아래쪽에 걸치는 높이 */
const BADGE_OVERLAP = 5

/**
 * 폭을 잴 글자들을 그리는 보이지 않는 상자. 크기가 0 인 상자가 잘라서 화면과 배치에 아무것도 남기지 않는다.
 *
 * 다 재면 `onDone` 을 부른다. 화면이 그때 다시 그려 이름을 나눈다.
 */
function WidthProbe(props: { texts: readonly string[]; scale: number; onDone: () => void }): React.JSX.Element {
  const onLayout = (text: string) => (event: LayoutChangeEvent) => {
    measuredWidths.set(widthKeyOf(props.scale, text), event.nativeEvent.layout.width)
    if (props.texts.every((one) => measuredWidths.has(widthKeyOf(props.scale, one)))) props.onDone()
  }
  return (
    <View
      pointerEvents="none"
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ position: 'absolute', left: 0, top: 0, width: 0, height: 0, overflow: 'hidden' }}
    >
      <View style={{ width: PROBE_WIDTH, alignItems: 'flex-start' }}>
        {props.texts.map((text) => (
          <Text key={text} testID="character-name-probe" numberOfLines={1} className={NAME_CLASS} onLayout={onLayout(text)}>
            {text}
          </Text>
        ))}
      </View>
    </View>
  )
}

/** 이름. 재기 전에는 자리만 두고 숨긴다. 한 번 보였다가 줄이 바뀌면 튀어 보인다 */
function CharacterName(props: { name: string; lines: NameLines | null; cellWidth: number }): React.JSX.Element {
  const { lines } = props
  if (lines === null || lines.lines.length === 1) {
    return (
      <Text testID="character-name" numberOfLines={1} className={NAME_CLASS} style={lines === null ? { opacity: 0 } : undefined}>
        {props.name}
      </Text>
    )
  }
  // 두 줄이면 글자 상자가 넓은 줄의 폭으로 줄고 두 줄이 가운데로 선다. 짧은 둘째 줄이 첫째 줄의 가운데 아래에 온다.
  // 잘리는 이름은 둘째 줄이 칸 끝에서 말줄임이 되도록 상자를 칸 폭으로 둔다.
  return (
    <Text
      testID="character-name"
      accessibilityLabel={props.name}
      numberOfLines={2}
      ellipsizeMode={lines.clipped ? 'tail' : undefined}
      className={NAME_CLASS}
      style={{ lineHeight: TWO_LINE_HEIGHT, textAlign: 'center', ...(lines.clipped ? { width: props.cellWidth } : {}) }}
    >
      {lines.lines.join('\n')}
    </Text>
  )
}

/** 머리. 얼굴 아래에 월드 엠블럼과 이름 칸을 한 줄로 둔다 */
function CharacterHead(props: {
  character: OccurrenceCharacter
  lines: NameLines | null
  cellWidth: number
}): React.JSX.Element {
  const { character } = props
  const emblem = worldEmblemUrl(character.worldKey)
  return (
    <View style={{ width: characterHeadWidth(props.cellWidth), gap: 2 }} className="items-center">
      <CharacterAvatar
        overFrame
        mirrored
        imageUrl={character.imageUrl}
        name={character.name}
        size={FACE_SIZE}
        className="bg-surface-2"
      />
      <View className="flex-row self-stretch" style={{ gap: EMBLEM_GAP }}>
        <View style={{ width: EMBLEM_WIDTH, height: EMBLEM_HEIGHT }}>
          {emblem !== null && (
            <Image
              accessibilityLabel={worldNameOf(character.worldKey, '')}
              source={emblem}
              style={{ width: EMBLEM_WIDTH, height: EMBLEM_HEIGHT }}
              resizeMode="contain"
            />
          )}
        </View>
        {/* 이름 칸은 두세 글자 이름도 같은 폭이고 이름은 왼쪽에서 시작한다. */}
        <View style={{ width: props.cellWidth }} className="items-start">
          <CharacterName name={character.name} lines={props.lines} cellWidth={props.cellWidth} />
        </View>
      </View>
    </View>
  )
}

/** 보스 고리. 초상에 난이도 배지의 테두리색 · 칠과 같은 고리를 두르고 아래쪽에 난이도 배지를 걸친다 */
function BossRing(props: { boss: PartyAppointmentBoss; size: CellSize }): React.JSX.Element {
  const { boss } = props
  const { ringWidth, ringHeight, portraitSize, badgeMaxScale } = CELL_SIZES[props.size]
  const center = ringWidth / 2
  const radius = portraitSize / 2 + RING_OFFSET
  const difficulty = boss.difficulty as BadgeDifficulty
  const { gradient, border } = difficultyBadgeStyle(difficulty)
  const name = bossShortNameOf(boss.bossKey, boss.bossKey)
  // 그라데이션 id 를 난이도로 짓는다. 같은 id 를 다른 고리와 나눠 써도 칠이 같아서 어긋날 일이 없다.
  const fillId = `ring-fill-${boss.difficulty}`
  return (
    <View testID="boss-ring" style={{ width: ringWidth, height: ringHeight }}>
      <View style={{ position: 'absolute', left: PORTRAIT_INSET, top: PORTRAIT_INSET }}>
        <BossPortrait portraitAssetId={bossPortraitAssetIdOf(boss.bossKey)} label={name} size={portraitSize} />
      </View>
      <Svg width={ringWidth} height={ringWidth} style={{ position: 'absolute', left: 0, top: 0 }} pointerEvents="none">
        <Defs>
          <LinearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={gradient[0]} />
            <Stop offset="1" stopColor={gradient[1]} />
          </LinearGradient>
        </Defs>
        <Circle cx={center} cy={center} r={radius} fill="none" stroke={border.borderColor as string} strokeWidth={RING_BORDER_WIDTH} />
        <Circle cx={center} cy={center} r={radius} fill="none" stroke={`url(#${fillId})`} strokeWidth={RING_FILL_WIDTH} />
      </Svg>
      <View
        testID="boss-ring-badge"
        style={{ position: 'absolute', left: -BADGE_SPILL, right: -BADGE_SPILL, top: PORTRAIT_INSET + portraitSize - BADGE_OVERLAP }}
        className="items-center"
      >
        <Badge variant={difficulty} size="xs" maxScale={badgeMaxScale}>
          {DIFFICULTY_NAME[boss.difficulty as BossDifficulty] ?? boss.difficulty}
        </Badge>
      </View>
    </View>
  )
}

function CharacterCell(props: {
  character: OccurrenceCharacter
  lines: NameLines | null
  cellWidth: number
  size: CellSize
}): React.JSX.Element {
  const { paddingX, headGap } = CELL_SIZES[props.size]
  return (
    <View
      testID="occurrence-character-cell"
      className="flex-1 flex-row items-center rounded-[10px] bg-card-inset"
      style={{ paddingHorizontal: paddingX, paddingVertical: CELL_PADDING_Y, gap: headGap }}
    >
      <CharacterHead character={props.character} lines={props.lines} cellWidth={props.cellWidth} />
      <View className="flex-1 flex-row flex-wrap" style={{ gap: RING_GAP }}>
        {props.character.bosses.map((boss) => (
          <BossRing key={`${boss.ocid}:${boss.bossKey}`} boss={boss} size={props.size} />
        ))}
      </View>
    </View>
  )
}

export function OccurrenceCharacterCells(props: {
  characters: readonly OccurrenceCharacter[]
  /** 고리와 좌우 여백을 줄인 작은 칸. 좁은 보드 열이 쓴다 */
  compact?: boolean
}): React.JSX.Element {
  const size: CellSize = props.compact === true ? 'compact' : 'regular'
  const scale = useTextScale()
  const [, setMeasuredCount] = useState(0)

  const texts = [...new Set([CELL_REFERENCE_TEXT, ...props.characters.flatMap((one) => nameMeasureTexts(one.name))])]
  const missing = texts.filter((text) => !measuredWidths.has(widthKeyOf(scale, text)))
  const cellWidth = measuredWidths.get(widthKeyOf(scale, CELL_REFERENCE_TEXT))
  const widthOf = (text: string): number => measuredWidths.get(widthKeyOf(scale, text)) ?? Infinity
  const linesOf = (name: string): NameLines | null =>
    cellWidth === undefined || nameMeasureTexts(name).some((text) => !measuredWidths.has(widthKeyOf(scale, text)))
      ? null
      : nameLinesOf(name, cellWidth, widthOf)

  return (
    <View
      className="flex-row flex-wrap"
      // 칸 자리가 좌우에 간격의 반씩 여백을 두므로 상자를 그만큼 넓힌다. 그래야 두 자리가 정확히 반씩 나눠 가진다.
      // 이름 칸 폭을 재기 전에는 짝짓기가 틀릴 수 있어 숨긴다. 글자 크기마다 한 번뿐이다.
      style={{ marginHorizontal: -PAIR_GAP / 2, rowGap: PAIR_GAP, ...(cellWidth === undefined ? { opacity: 0 } : {}) }}
    >
      {props.characters.map((character) => (
        <View
          key={character.ocid}
          testID="occurrence-character-slot"
          style={{
            flexBasis: characterSlotBasis(character.bosses.length, cellWidth ?? 0, size),
            flexGrow: 1,
            minWidth: '50%',
            maxWidth: '100%',
            paddingHorizontal: PAIR_GAP / 2,
          }}
        >
          <CharacterCell character={character} lines={linesOf(character.name)} cellWidth={cellWidth ?? 0} size={size} />
        </View>
      ))}
      {missing.length > 0 && (
        <WidthProbe texts={missing} scale={scale} onDone={() => setMeasuredCount((count) => count + 1)} />
      )}
    </View>
  )
}

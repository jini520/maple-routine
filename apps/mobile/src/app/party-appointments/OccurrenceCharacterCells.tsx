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
 * 태블릿은 칸을 열에 맞춘다. 고리가 한 열에 안 드는 칸은 두 열을 쓴다. 보드 열은 폭이 폰과 같아 `compact` 는 태블릿에서도 그대로다.
 *
 * 이름 칸 폭은 같은 글자 크기의 한글 네 글자 폭이고, 넘치는 이름은 `CharacterName` 이 두 줄로 나눈다.
 */
import { Image, View, type ViewStyle } from 'react-native'

import { BossRingPortrait } from '../../components/organisms/BossRingPortrait/BossRingPortrait'
import { CharacterAvatar } from '../../components/molecules/CharacterAvatar/CharacterAvatar'
import { CharacterName } from '../../components/molecules/CharacterName/CharacterName'
import type { NameLines } from '../../components/molecules/CharacterName/name-lines'
import { useNameLines } from '../../components/molecules/CharacterName/use-name-lines'
import { worldEmblemUrl } from '@maple-routine/core/lib/assets/asset-lookup'
import { bossPortraitAssetIdOf, bossShortNameOf } from '@maple-routine/core/lib/boss/bosses'
import { worldNameOf } from '@maple-routine/core/lib/world/worlds'
import { isTabletLayout, useScreenLayout } from '../../lib/screen-layout'
import type { BossDifficulty } from '@maple-routine/core/types'
import {
  CELL_PADDING_Y,
  CELL_SIZES,
  characterColumns,
  characterColumnWidth,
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
import type { OccurrenceCharacter } from './occurrence-characters'

const NAME_TEXT = { className: 'text-10 font-semibold text-text' }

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
          <CharacterName name={character.name} lines={props.lines} cellWidth={props.cellWidth} textStyle={NAME_TEXT} />
        </View>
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
  const { paddingX, headGap, portraitSize, badgeMaxScale } = CELL_SIZES[props.size]
  return (
    <View
      testID="occurrence-character-cell"
      className="flex-1 flex-row items-center rounded-[10px] bg-card-inset"
      style={{ paddingHorizontal: paddingX, paddingVertical: CELL_PADDING_Y, gap: headGap }}
    >
      <CharacterHead character={props.character} lines={props.lines} cellWidth={props.cellWidth} />
      <View className="flex-1 flex-row flex-wrap" style={{ gap: RING_GAP }}>
        {props.character.bosses.map((boss) => (
          <BossRingPortrait
            key={`${boss.ocid}:${boss.bossKey}`}
            portraitAssetId={bossPortraitAssetIdOf(boss.bossKey)}
            label={bossShortNameOf(boss.bossKey, boss.bossKey)}
            difficulty={boss.difficulty as BossDifficulty}
            portraitSize={portraitSize}
            badgeMaxScale={badgeMaxScale}
          />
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
  const { cellWidth, linesOf, probe } = useNameLines(
    props.characters.map((character) => character.name),
    NAME_TEXT,
  )

  const layout = useScreenLayout()
  const columns = size === 'regular' && isTabletLayout(layout) ? characterColumns(layout.bodyWidthPx) : null
  const slotStyle = (bossCount: number): ViewStyle =>
    columns === null
      ? {
          // flexBasis 로 주면 Yoga 가 처음 계산한 값을 기억해, 이름 칸을 재기 전의 짝이 남는다. width 는 배치마다 다시 계산한다.
          width: characterSlotBasis(bossCount, cellWidth ?? 0, size),
          flexGrow: 1,
          minWidth: '50%',
          maxWidth: '100%',
        }
      : { width: characterColumnWidth(bossCount, cellWidth ?? 0, columns) }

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
          style={{ ...slotStyle(character.bosses.length), paddingHorizontal: PAIR_GAP / 2 }}
        >
          <CharacterCell character={character} lines={linesOf(character.name)} cellWidth={cellWidth ?? 0} size={size} />
        </View>
      ))}
      {probe}
    </View>
  )
}

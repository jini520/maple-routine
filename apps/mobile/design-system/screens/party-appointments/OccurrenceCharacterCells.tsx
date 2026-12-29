/**
 * 회차의 캐릭터 칸 묶음의 브라우저 판. 파티 스케줄의 회차 카드와 today 의 다음 파티 스케줄 위젯이 같이 쓰는 부품.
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
 * 이름 칸 폭은 같은 글자 크기의 한글 네 글자 폭이고, 이름을 몇 줄로 나눌지는 브라우저에서 잰 폭으로 정한다(`name-lines.ts`).
 * 재는 글자는 보이지 않는 상자에 그려 두고, 글꼴이 늦게 실려 폭이 바뀌면 다시 잰다. 캔버스에는 기기 글자 크기 설정이 없어 배수는 1 이다
 */
import { useLayoutEffect, useRef, useState } from 'react'

import { worldEmblemUrl } from '@maple-routine/core/lib/assets/asset-lookup'
import { bossPortraitAssetIdOf, bossShortNameOf } from '@maple-routine/core/lib/boss/bosses'
import { worldNameOf } from '@maple-routine/core/lib/world/worlds'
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
} from '../../../src/app/party-appointments/character-cell-metrics'
import { CELL_REFERENCE_TEXT, nameLinesOf, nameMeasureTexts, type NameLines } from '../../../src/app/party-appointments/name-lines'
import type { OccurrenceCharacter } from '../../../src/app/party-appointments/occurrence-characters'
import { isTabletLayout } from '../../../src/lib/resolve-screen-layout'
import { useDesignLayout } from '../../device'
import { imageUri } from '../../image'
import { View } from '../../native'
import { Text } from '../../parts/atoms/Text'
import { CharacterAvatar } from '../../parts/molecules/CharacterAvatar'
import { BossRingPortrait } from '../../parts/organisms/BossRingPortrait'

const NAME_CLASS = 'text-10 font-semibold text-text'
/** 두 줄 이름의 줄 높이. 영문 아래 획과 다음 줄 위 획이 겹치지 않는 가장 작은 값이다 */
const TWO_LINE_HEIGHT = 11
/** 재는 상자의 폭. 가장 넓은 이름도 한 줄로 재도록 넉넉히 */
const PROBE_WIDTH = 1000

/** 글자 → 잰 폭 */
type Widths = ReadonlyMap<string, number>

/**
 * 폭을 잴 글자들을 그리는 보이지 않는 상자. 크기가 0 인 상자가 잘라서 화면과 배치에 아무것도 남기지 않는다.
 * 글자마다 `data-text` 를 단 상자가 그 글자 폭만큼 줄어든다. 상자의 ref 는 `ref` 가 아닌 `probeRef` 로 받는다. 캔버스가 그리는
 * React 18 은 함수 부품에 단 `ref` 를 props 로 넘기지 않는다
 */
function WidthProbe({ texts, probeRef }: { texts: readonly string[]; probeRef: React.Ref<HTMLDivElement> }): React.JSX.Element {
  return (
    <div
      ref={probeRef}
      aria-hidden
      style={{ position: 'absolute', left: 0, top: 0, width: 0, height: 0, overflow: 'hidden', pointerEvents: 'none' }}
    >
      <div style={{ width: PROBE_WIDTH, display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
        {texts.map((text) => (
          <div key={text} data-text={text}>
            <Text testID="character-name-probe" numberOfLines={1} className={NAME_CLASS}>
              {text}
            </Text>
          </div>
        ))}
      </div>
    </div>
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
      aria-label={props.name}
      numberOfLines={2}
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
            <img
              alt={worldNameOf(character.worldKey, '')}
              src={imageUri(emblem)}
              style={{ width: EMBLEM_WIDTH, height: EMBLEM_HEIGHT, objectFit: 'contain' }}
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
  const probe = useRef<HTMLDivElement>(null)
  const [widths, setWidths] = useState<Widths>(() => new Map())

  const texts = [...new Set([CELL_REFERENCE_TEXT, ...props.characters.flatMap((one) => nameMeasureTexts(one.name))])]
  const textsKey = texts.join('\n')
  // 글자가 바뀌면 다시 재고, 글꼴이 실려 재는 상자의 폭이 바뀌어도 다시 잰다.
  useLayoutEffect(() => {
    const node = probe.current
    if (node === null) return
    const items = [...node.querySelectorAll<HTMLElement>('[data-text]')]
    const observer = new ResizeObserver(() =>
      setWidths(new Map(items.map((item) => [item.dataset.text ?? '', item.getBoundingClientRect().width]))),
    )
    for (const item of items) observer.observe(item)
    return () => observer.disconnect()
  }, [textsKey])

  const cellWidth = widths.get(CELL_REFERENCE_TEXT)
  const widthOf = (text: string): number => widths.get(text) ?? Infinity
  const linesOf = (name: string): NameLines | null =>
    cellWidth === undefined || nameMeasureTexts(name).some((text) => !widths.has(text))
      ? null
      : nameLinesOf(name, cellWidth, widthOf)

  const layout = useDesignLayout()
  const columns = size === 'regular' && isTabletLayout(layout) ? characterColumns(layout.bodyWidthPx) : null

  return (
    <View
      className="flex-row flex-wrap"
      // 칸 자리가 좌우에 간격의 반씩 여백을 두므로 상자를 그만큼 넓힌다. 그래야 두 자리가 정확히 반씩 나눠 가진다.
      // 이름 칸 폭을 재기 전에는 짝짓기가 틀릴 수 있어 숨긴다.
      style={{ marginHorizontal: -PAIR_GAP / 2, rowGap: PAIR_GAP, ...(cellWidth === undefined ? { opacity: 0 } : {}) }}
    >
      {props.characters.map((character) => (
        <View
          key={character.ocid}
          testID="occurrence-character-slot"
          style={{
            ...(columns === null
              ? { flexBasis: characterSlotBasis(character.bosses.length, cellWidth ?? 0, size), flexGrow: 1, minWidth: '50%', maxWidth: '100%' }
              : { width: characterColumnWidth(character.bosses.length, cellWidth ?? 0, columns) }),
            paddingHorizontal: PAIR_GAP / 2,
          }}
        >
          <CharacterCell character={character} lines={linesOf(character.name)} cellWidth={cellWidth ?? 0} size={size} />
        </View>
      ))}
      <WidthProbe texts={texts} probeRef={probe} />
    </View>
  )
}

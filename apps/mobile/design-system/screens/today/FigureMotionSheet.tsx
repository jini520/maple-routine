/**
 * 대표 캐릭터 동작 시트의 브라우저 판. 행동과 표정은 시트 제목 아래의 세그먼트로 한쪽씩 보이고, 바닥 트레이에서 동작 시간 · 쉬는 시간을
 * 고르고 고른 조합을 위젯 크기로 미리 본다. 처음 보이는 쪽은 브라우저 판에만 있는 `initialTab` 으로 정한다
 *
 * 앱의 칸과 미리보기는 넥슨이 그 동작마다 그려 주는 그림을 받아 움직이지만, 캔버스는 밖의 그림 주소를 불러오지 않는다. 그래서 칸은
 * 데모 캐릭터면 그 동작의 데모 칸 그림(`demoLookTile`)을, 아니면 캐릭터 그림 한 장을 같은 기준점에 세우고, 미리보기는 기본 그림 한 장으로
 * 선다. `적용` 은 저장하지 않고 시트를 닫는다
 */
import { useLayoutEffect, useRef, useState } from 'react'

import {
  FIGURE_ACTION_GROUPS,
  FIGURE_DURATIONS_MS,
  FIGURE_NAMES,
  MAX_FIGURE_ACTIONS,
  MAX_FIGURE_EMOTIONS,
  PICKABLE_EMOTIONS,
  toggleFigureAction,
  toggleFigureEmotion,
} from '@maple-routine/core/features/figure-motion/config'
import { boxShadowOf, type ShadowLayer } from '@maple-routine/core/lib/shadow'
import type { FigureDurationMs, LookAction, LookEmotion } from '@maple-routine/core/types/figure-motion'

import type { FigureMotionSheetProps } from '../../../src/app/today/FigureMotionSheet'
import { demoLookTile } from '../../demo'
import { CheckBox } from '../../parts/atoms/CheckBox'
import { CheckIcon } from '../../parts/atoms/Icon'
import { Text } from '../../parts/atoms/Text'
import { Segment } from '../../parts/molecules/Segment'
import { BottomSheet } from '../../parts/organisms/BottomSheet'
import { Pressable, View } from '../../native'
import { useThemeAppearance } from '../../theme'
import { RepresentativeFigure } from './widgets/RepresentativeFigure'

/** 다 고른 뒤 고르지 않은 칸. 흐리지 않으면 누를 수 없는 칸이 멀쩡해 보인다 */
const LOCKED_OPACITY = 0.35
const CHECK_SIZE = 22
const CHECK_GAP = 3
/** 칸 상자 높이. 위젯 그림과 같은 높이다 */
const TILE_HEIGHT = 76
/** 행동 칸은 위젯 그림과 같은 배율로 전신을, 표정 칸은 얼굴을 키워 그린다 */
const ACTION_SCALE = 0.76
const FACE_SCALE = 1.7
/** 그림 안의 캐릭터 기준점(300×300 그림 px). 행동은 발이 칸 바닥에 오게, 표정은 얼굴이 칸 가운데 오게 */
const ACTION_ANCHOR = { x: 150, top: 114 }
const FACE_ANCHOR = { x: 146, y: 152 }
/** 칸 이름을 줄이는 하한. 앱의 `minimumFontScale` 과 같다 */
const MIN_NAME_SCALE = 0.6
/** 보스 선택 트레이와 같은 그림자. 구분선 대신 위로 드리워 본문과 가른다 */
const TRAY_SHADOW: ShadowLayer = { opacity: 0.23, radius: 12, y: -10 }

const TABS = ['action', 'emotion'] as const
type Tab = (typeof TABS)[number]
const DURATION_OPTIONS = FIGURE_DURATIONS_MS.map(String)

const noop = (): void => {}

/** 칸 그림. 데모 칸 그림은 칸 가운데에 그대로, 캐릭터 그림 한 장은 칸 가운데 기준점에 세우고 좌우를 뒤집어 그린다 */
function TileFigure(props: { imageUrl: string; code: LookAction | LookEmotion }): React.JSX.Element {
  const tile = demoLookTile(props.imageUrl, props.code)
  if (tile !== null) {
    // 칸 그림은 앱 화면의 칸(76×76)을 자른 것이라 이미 뒤집혀 있다
    return (
      <img
        data-testid={`figure-motion-layer-${props.code}`}
        src={tile}
        alt=""
        style={{ position: 'absolute', left: '50%', marginLeft: -TILE_HEIGHT / 2, top: 0, width: TILE_HEIGHT, height: TILE_HEIGHT, maxWidth: 'none' }}
      />
    )
  }
  const isFace = props.code.startsWith('E')
  const scale = isFace ? FACE_SCALE : ACTION_SCALE
  const size = 300 * scale
  const left = -(isFace ? FACE_ANCHOR.x : ACTION_ANCHOR.x) * scale
  const top = isFace ? TILE_HEIGHT / 2 - FACE_ANCHOR.y * scale : -ACTION_ANCHOR.top * scale

  return (
    // 칸 가운데를 축으로 뒤집는다. 그림은 칸 가운데에서 기준점만큼 비켜 놓아 칸 폭을 몰라도 캐릭터가 가운데 선다.
    <View style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, transform: [{ scaleX: -1 }] }}>
      <img
        data-testid={`figure-motion-layer-${props.code}`}
        src={props.imageUrl}
        alt=""
        style={{ position: 'absolute', left: '50%', marginLeft: left, top, width: size, height: size, maxWidth: 'none' }}
      />
    </View>
  )
}

/**
 * 칸 이름. 말줄임과 줄바꿈을 쓰지 않고, 칸보다 긴 이름은 넘지 않을 만큼 글자를 줄인다. 브라우저에는 앱의 `adjustsFontSizeToFit` 이 없어
 * 그린 뒤 폭을 재서 줄인다
 */
function TileName(props: { name: string; selected: boolean }): React.JSX.Element {
  const ref = useRef<HTMLSpanElement>(null)
  const [scale, setScale] = useState(1)
  useLayoutEffect(() => {
    const node = ref.current
    if (node === null || node.scrollWidth === 0) return
    setScale(Math.max(MIN_NAME_SCALE, Math.min(1, node.clientWidth / node.scrollWidth)))
  }, [props.name])

  return (
    <span
      ref={ref}
      className={`rn-text text-11 ${props.selected ? 'font-bold text-text' : 'text-text-muted'}`}
      style={{ alignSelf: 'stretch', overflow: 'hidden', whiteSpace: 'nowrap', textAlign: 'center', fontSize: scale === 1 ? undefined : `${11 * scale}px` }}
    >
      {props.name}
    </span>
  )
}

function Tile(props: {
  imageUrl: string
  code: LookAction | LookEmotion
  selected: boolean
  locked: boolean
  onPress: () => void
}): React.JSX.Element {
  const { definition } = useThemeAppearance()
  const name = FIGURE_NAMES[props.code]

  return (
    <Pressable
      testID={`figure-motion-tile-${props.code}`}
      role="button"
      aria-label={name}
      aria-selected={props.selected}
      disabled={props.locked}
      onPress={props.onPress}
      // `disabled` 는 모양을 바꾸지 않는다.
      style={props.locked ? { opacity: LOCKED_OPACITY } : undefined}
      className="w-1/4 items-center gap-1.5 px-1 pb-3"
    >
      <View className="self-stretch">
        <View className="self-stretch overflow-hidden rounded-[14px] bg-card-inset" style={{ height: TILE_HEIGHT }}>
          <TileFigure imageUrl={props.imageUrl} code={props.code} />
        </View>
        {props.selected && (
          <View
            testID={`figure-motion-check-${props.code}`}
            pointerEvents="none"
            className="absolute items-center justify-center rounded-full bg-primary"
            style={{
              right: -CHECK_GAP,
              bottom: -CHECK_GAP,
              width: CHECK_SIZE,
              height: CHECK_SIZE,
              boxShadow: `0 0 0 ${CHECK_GAP}px ${definition.surface}`,
            }}
          >
            <CheckIcon className="h-3 w-3 text-on-primary" strokeWidth={4} aria-hidden />
          </View>
        )}
      </View>
      <TileName name={name} selected={props.selected} />
    </Pressable>
  )
}

function TileCard(props: { label: string; children: React.ReactNode }): React.JSX.Element {
  return (
    <View className="rounded-[22px] bg-surface px-3 pb-1 pt-3.5">
      <Text className="px-1.5 pb-2.5 text-xs font-bold text-text">{props.label}</Text>
      <View className="flex-row flex-wrap">{props.children}</View>
    </View>
  )
}

export function FigureMotionSheet(
  props: FigureMotionSheetProps & {
    /** 처음 보이는 쪽. 없으면 앱처럼 행동이다 */
    readonly initialTab?: Tab
  },
): React.JSX.Element {
  const { definition } = useThemeAppearance()
  const [draft, setDraft] = useState(props.motion)
  const [tab, setTab] = useState<Tab>(props.initialTab ?? 'action')
  const complete = draft.actions.length > 0 && draft.emotions.length > 0
  const actionsFull = draft.actions.length >= MAX_FIGURE_ACTIONS
  const emotionsFull = draft.emotions.length >= MAX_FIGURE_EMOTIONS

  const actionTile = (action: LookAction): React.JSX.Element => {
    const selected = draft.actions.includes(action)
    return (
      <Tile
        key={action}
        imageUrl={props.imageUrl}
        code={action}
        selected={selected}
        locked={actionsFull && !selected}
        onPress={() => setDraft(toggleFigureAction(draft, action))}
      />
    )
  }

  const emotionTile = (emotion: LookEmotion): React.JSX.Element => {
    const selected = draft.emotions.includes(emotion)
    return (
      <Tile
        key={emotion}
        imageUrl={props.imageUrl}
        code={emotion}
        selected={selected}
        locked={emotionsFull && !selected}
        onPress={() => setDraft(toggleFigureEmotion(draft, emotion))}
      />
    )
  }

  return (
    <BottomSheet
      testId="figure-motion-sheet"
      label="대표 캐릭터 동작"
      onClose={props.onClose}
      resetScrollKey={tab}
      header={
        <View className="gap-3">
          <Text className="text-base font-bold text-text">대표 캐릭터 동작</Text>
          <Segment
            size="md"
            fill
            options={TABS}
            selected={tab}
            // 고른 수와 최대 수를 함께 적는다. 어느 쪽을 보고 있어도 두 쪽의 수가 다 보인다.
            labelOf={(value) =>
              value === 'action'
                ? `행동 ${draft.actions.length}/${MAX_FIGURE_ACTIONS}`
                : `표정 ${draft.emotions.length}/${MAX_FIGURE_EMOTIONS}`
            }
            onSelect={setTab}
          />
        </View>
      }
      footer={
        <View className="-mx-4 -mt-3 bg-bg pt-3" style={{ boxShadow: boxShadowOf(definition.shadowColor, TRAY_SHADOW) }}>
          <View className="flex-row items-center justify-between px-5">
            <Text className="text-xs font-bold text-text">동작 시간</Text>
            <Segment
              size="sm"
              options={DURATION_OPTIONS}
              selected={String(draft.durationMs)}
              labelOf={(value) => `${Number(value) / 1000}초`}
              onSelect={(value) => setDraft({ ...draft, durationMs: Number(value) as FigureDurationMs })}
            />
          </View>
          <Pressable
            testID="figure-motion-rest"
            role="checkbox"
            aria-checked={draft.rest}
            aria-label="쉬는 시간"
            onPress={() => setDraft({ ...draft, rest: !draft.rest })}
            className="flex-row items-center gap-2 self-start px-5 pt-2.5"
          >
            <CheckBox checked={draft.rest} />
            <Text className="text-xs font-bold text-text">쉬는 시간</Text>
          </Pressable>
          <View testID="figure-motion-preview-layer" pointerEvents="none" className="mx-4 mt-3 items-center rounded-[14px] bg-surface p-3">
            <RepresentativeFigure
              name={props.name}
              imageUrl={props.imageUrl}
              unavailable={false}
              motion={complete ? draft : props.motion}
              active={false}
              ready={false}
              testIdPrefix="figure-motion-preview"
            />
          </View>
          <View className="px-4 pt-3">
            <Pressable
              role="button"
              aria-label="적용"
              disabled={!complete}
              onPress={complete ? props.onClose : noop}
              className={`h-[52px] items-center justify-center rounded-full ${complete ? 'bg-primary' : 'bg-surface-2'}`}
            >
              <Text className={`text-base font-bold ${complete ? 'text-on-primary' : 'text-text-disabled'}`}>적용</Text>
            </Pressable>
          </View>
        </View>
      }
    >
      <View className="gap-3 px-4 pb-3">
        {tab === 'action' ? (
          FIGURE_ACTION_GROUPS.map((group) => (
            <TileCard key={group.label} label={group.label}>
              {group.actions.map(actionTile)}
            </TileCard>
          ))
        ) : (
          <TileCard label="표정">{PICKABLE_EMOTIONS.map(emotionTile)}</TileCard>
        )}
      </View>
    </BottomSheet>
  )
}

/**
 * 난이도 고르개 molecule 의 브라우저 판. 배지가 미끄러지는 움직임 없이 접힌 장면과 펼친 장면만 그린다. 고른 배지를 누르면 펼치고, 배지를 고르거나
 * 줄 밖을 누르면 접는다. 배지 칠과 글자는 앱의 `difficultyBadgeStyle` 을, 배지 치수는 앱의 값을 쓴다
 */
import { useState } from 'react'

import { DIFFICULTY_NAME } from '@maple-routine/core/constants/domain/boss-difficulty'
import type { BossDifficulty } from '@maple-routine/core/types'

import { difficultyBadgeStyle } from '../../../src/components/atoms/Badge/variants'
import type { DifficultyExpander as AppDifficultyExpander } from '../../../src/components/molecules/DifficultyExpander/DifficultyExpander'
import {
  CHEVRON_GAP,
  CHEVRON_SIZE,
  OFF_OPACITY,
  PILL_GAP,
  PILL_HEIGHT,
  PLATE_PAD,
} from '../../../src/components/molecules/DifficultyExpander/expander-metrics'
import { Pressable, View } from '../../native'
import { ChevronLeftIcon, ChevronRightIcon } from '../atoms/Icon'
import { Text } from '../atoms/Text'

/** 화살표가 서는 쪽. 펼쳐지는 쪽 */
type ChevronSide = 'left' | 'right'

/** 화살표 칸. 접힌 배지에서만 보이고, 펼친 줄의 배지에는 사이 2 만 남는다 */
function ChevronSlot(props: { color: string; shown: boolean; side: ChevronSide }): React.JSX.Element {
  const Icon = props.side === 'left' ? ChevronLeftIcon : ChevronRightIcon
  return (
    <View style={{ width: CHEVRON_GAP + (props.shown ? CHEVRON_SIZE : 0), opacity: props.shown ? 1 : 0, overflow: 'hidden' }}>
      <View
        testID={`difficulty-chevron-${props.side}`}
        style={props.side === 'left' ? { marginRight: CHEVRON_GAP, width: CHEVRON_SIZE } : { marginLeft: CHEVRON_GAP, width: CHEVRON_SIZE }}
      >
        <Icon className="h-[9px] w-[9px]" color={props.color} strokeWidth={3} aria-hidden />
      </View>
    </View>
  )
}

/** 난이도 배지. 위아래 그라디언트는 CSS 로 칠한다 */
function Pill(props: { difficulty: BossDifficulty; side: ChevronSide; chevron: boolean }): React.JSX.Element {
  const { gradient, border, textStyle } = difficultyBadgeStyle(props.difficulty)
  const left = props.side === 'left'
  const slot = <ChevronSlot color={textStyle.color as string} shown={props.chevron} side={props.side} />
  return (
    <View
      testID={`difficulty-pill-${props.difficulty}`}
      className="flex-row items-center rounded-full"
      style={{
        height: PILL_HEIGHT,
        paddingLeft: left ? 6 : 8,
        paddingRight: left ? 8 : 6,
        ...border,
        backgroundImage: `linear-gradient(to bottom, ${gradient[0]}, ${gradient[1]})`,
      }}
    >
      {left && slot}
      <Text className="text-chip-sm font-bold" style={textStyle}>
        {DIFFICULTY_NAME[props.difficulty]}
      </Text>
      {!left && slot}
    </View>
  )
}

/**
 * 앱의 props 에 처음 펼쳐 둘지를 더한 것. 카드가 펼친 장면을 그릴 때 쓴다
 */
type DifficultyExpanderProps = Parameters<typeof AppDifficultyExpander>[0] & { readonly initialOpen?: boolean }

export function DifficultyExpander(props: DifficultyExpanderProps): React.JSX.Element {
  const end = props.align === 'end'
  const side: ChevronSide = end ? 'left' : 'right'
  const [open, setOpen] = useState(props.initialOpen === true)
  const edge = end ? { right: 0 } : { left: 0 }

  function toggle(next: boolean): void {
    setOpen(next)
    props.onOpenChange?.(next)
  }

  return (
    <View testID="difficulty-expander" style={open ? { zIndex: 10 } : undefined}>
      <Pressable
        role="button"
        aria-label={`${props.label} 난이도 ${DIFFICULTY_NAME[props.value]}, 눌러서 바꾸기`}
        onPress={() => toggle(true)}
        style={open ? { opacity: 0 } : undefined}
        className={end ? 'self-end' : 'self-start'}
      >
        <Pill difficulty={props.value} side={side} chevron />
      </Pressable>

      {open && (
        <View
          testID="difficulty-expander-lane"
          role="radiogroup"
          aria-label={`${props.label} 난이도`}
          className="flex-row"
          style={{ position: 'absolute', ...edge, top: 0, width: 'max-content', height: PILL_HEIGHT, gap: PILL_GAP }}
        >
          <View style={{ position: 'absolute', left: -PLATE_PAD, top: -PLATE_PAD, bottom: -PLATE_PAD, right: -PLATE_PAD }}>
            <Pressable aria-label={`${props.label} 난이도 닫기`} onPress={() => toggle(false)} className="flex-1" />
          </View>
          {props.difficulties.map((difficulty) => {
            const on = difficulty === props.value
            return (
              <Pressable
                key={difficulty}
                role="radio"
                aria-checked={on}
                aria-label={`${props.label} ${DIFFICULTY_NAME[difficulty]}`}
                onPress={() => {
                  if (!on) props.onChange(difficulty)
                  toggle(false)
                }}
                style={on ? undefined : { opacity: OFF_OPACITY }}
              >
                <Pill difficulty={difficulty} side={side} chevron={false} />
              </Pressable>
            )
          })}
        </View>
      )}
    </View>
  )
}

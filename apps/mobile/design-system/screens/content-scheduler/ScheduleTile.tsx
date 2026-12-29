/**
 * 스케줄러 그림 타일의 브라우저 판. 값은 앱과 같은 `tile-style` 에서 읽고, 그림이 사라지는 바탕색과 오른쪽 위 그늘은 CSS 그라데이션으로 그린다
 */
import { withAlpha } from '@maple-routine/core/lib/color'
import type { CroppedArt } from '@maple-routine/core/lib/image-crop'
import {
  CLEAR_MARK_COLOR,
  CLEAR_MARK_HEIGHT,
  CLEAR_MARK_PATH,
  CLEAR_MARK_UNITS_PER_EM,
  CLEAR_MARK_WIDTH,
} from '@maple-routine/tokens/clear-mark'
import type { CSSProperties, ReactNode } from 'react'

import type { ScheduleTileProps } from '../../../src/app/content-scheduler/ScheduleTile'
import { CLEAR_MARK_FONT_SIZE, TILE_ART_OPACITY, TILE_FADE, TILE_SHADE, TILE_TEXT_OPACITY } from '../../../src/app/content-scheduler/tile-style'
import { ILLUSTRATION_TEXT_SHADOW_STYLE, TABULAR_NUMS } from '../../../src/constants/style/text-styles'
import { buildMediaScopeVariables } from '../../../src/theme/theme-vars'
import { CroppedImage } from '../../image'
import { View } from '../../native'
import { Text } from '../../parts/atoms/Text'
import { useThemeAppearance } from '../../theme'

const FILL: CSSProperties = { position: 'absolute', inset: 0, pointerEvents: 'none' }

function TileArt(props: { art: CroppedArt; complete: boolean }): React.JSX.Element | null {
  const { definition } = useThemeAppearance()
  const { image, crop } = props.art
  if (image === null) return null
  const fade = TILE_FADE.alphas.map((alpha, index) => `${withAlpha(definition.mediaSurface, alpha)} ${TILE_FADE.locations[index] * 100}%`)
  return (
    <>
      <div aria-hidden style={{ ...FILL, opacity: props.complete ? TILE_ART_OPACITY.complete : TILE_ART_OPACITY.normal }}>
        <CroppedImage source={image} crop={crop} testID="schedule-tile-image" />
      </div>
      <div aria-hidden style={{ ...FILL, backgroundImage: `linear-gradient(to bottom, ${fade.join(', ')})` }} />
      <div
        aria-hidden
        style={{
          ...FILL,
          backgroundImage: `radial-gradient(ellipse ${TILE_SHADE.widthPx}px ${TILE_SHADE.heightPx}px at 100% 0%, rgb(0 0 0 / ${TILE_SHADE.opacity}), rgb(0 0 0 / 0))`,
        }}
      />
    </>
  )
}

function ClearMark(): React.JSX.Element {
  const unitPx = CLEAR_MARK_FONT_SIZE / CLEAR_MARK_UNITS_PER_EM
  return (
    <View role="img" aria-label="완료" className="absolute left-[13px] top-2.5">
      <svg width={CLEAR_MARK_WIDTH * unitPx} height={CLEAR_MARK_HEIGHT * unitPx} viewBox={`0 0 ${CLEAR_MARK_WIDTH} ${CLEAR_MARK_HEIGHT}`}>
        <path d={CLEAR_MARK_PATH} fill={CLEAR_MARK_COLOR} />
      </svg>
    </View>
  )
}

/**
 * 높이 74 의 그림 타일. 폭은 놓는 쪽이 정한다
 * @example <ScheduleTile art={art} complete={false} meta={<TileNumber value="7" unit="/14" />}><TileNameLine>몬스터파크</TileNameLine></ScheduleTile>
 */
export function ScheduleTile({ art, complete, marked = true, meta, children }: ScheduleTileProps): React.JSX.Element {
  const { definition } = useThemeAppearance()
  return (
    <View testID="schedule-tile" className="h-[74px] overflow-hidden rounded-xl bg-surface" style={buildMediaScopeVariables(definition) as CSSProperties}>
      {art !== null && <TileArt art={art} complete={complete} />}
      <View
        className="h-full justify-between px-[7px] py-1.5"
        style={{ opacity: complete ? TILE_TEXT_OPACITY.complete : TILE_TEXT_OPACITY.normal }}
      >
        <View className="flex-row items-center justify-end gap-2">{meta}</View>
        <View>{children}</View>
      </View>
      {complete && marked && <ClearMark />}
    </View>
  )
}

/** 타일 오른쪽 위의 숫자와 흐린 단위 */
export function TileNumber(props: { value: string; unit: string }): React.JSX.Element {
  return (
    <View className="flex-row items-baseline gap-px">
      <Text className="text-base font-bold text-text" style={[ILLUSTRATION_TEXT_SHADOW_STYLE, TABULAR_NUMS]}>
        {props.value}
      </Text>
      <Text className="text-11 text-text-muted" style={[ILLUSTRATION_TEXT_SHADOW_STYLE, TABULAR_NUMS]}>
        {props.unit}
      </Text>
    </View>
  )
}

/** 타일 오른쪽 위의 흐린 글자. `진행 불가` · `마감` 이다 */
export function TileWord(props: { label: string }): React.JSX.Element {
  return (
    <Text className="shrink-0 text-11 font-bold text-text-muted" style={ILLUSTRATION_TEXT_SHADOW_STYLE}>
      {props.label}
    </Text>
  )
}

/** 타일 이름 한 줄. 넘치면 말줄임표다 */
export function TileNameLine(props: { lead?: ReactNode; muted?: boolean; children: string }): React.JSX.Element {
  return (
    <View className="flex-row items-center gap-1">
      {props.lead}
      <Text
        numberOfLines={1}
        className={`min-w-0 shrink break-all ${props.muted === true ? 'text-11 text-text-muted' : 'text-xs font-semibold text-text'}`}
        style={ILLUSTRATION_TEXT_SHADOW_STYLE}
      >
        {props.children}
      </Text>
    </View>
  )
}

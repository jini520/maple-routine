/**
 * 스케줄러의 그림 타일과 그 안의 글자. 오른쪽 위에 숫자 글자(`meta`), 왼쪽 아래에 이름(`children`)을 둔다. 컨텐츠 · 보스 스케줄러가 함께 쓴다.
 *
 * 색 기준은 일러스트 위 배색(`media-scope`)이라 안에서는 `text-text` · `bg-surface` 를 그대로 쓴다. 폭은 놓는 쪽이 정한다.
 *
 * @example <ScheduleTile art={art} complete={false} meta={<TileNumber value="7" unit="/14" />}><TileNameLine>몬스터파크</TileNameLine></ScheduleTile>
 */
import { Image as CoverImage } from 'expo-image'
import { vars } from 'nativewind'
import type { ReactNode } from 'react'
import { Image, View } from 'react-native'
import { Defs, Path, RadialGradient, Rect, Stop } from 'react-native-svg'

import { withAlpha } from '@maple-routine/core/lib/color'
import type { CroppedArt } from '@maple-routine/core/lib/image-crop'
import {
  CLEAR_MARK_COLOR,
  CLEAR_MARK_HEIGHT,
  CLEAR_MARK_PATH,
  CLEAR_MARK_UNITS_PER_EM,
  CLEAR_MARK_WIDTH,
} from '@maple-routine/tokens/clear-mark'

import { Text } from '../../components/atoms'
import { ILLUSTRATION_TEXT_SHADOW_STYLE, TABULAR_NUMS } from '../../constants/style/text-styles'
import { imageNaturalSize } from '../../lib/image-aspect'
import { imageCropStyle, resolveImageCropLayout } from '../../lib/image-crop-layout'
import { LinearGradient, Svg } from '../../lib/nativewind-interop'
import { useThemeAppearance } from '../../theme/context'
import { useTextScale } from '../../theme/text-scale'
import { buildMediaScopeVariables } from '../../theme/theme-vars'
import { TILE_TEXT_MAX_SCALE } from './scheduler-board-layout'
import { CLEAR_MARK_FONT_SIZE, TILE_ART_OPACITY, TILE_FADE, TILE_SHADE, TILE_TEXT_OPACITY } from './tile-style'

export interface ScheduleTileProps {
  /** 바탕 그림. 없으면 그림 없는 타일이다 */
  art: CroppedArt | null
  complete: boolean
  /** 끝난 타일에 `CLEAR` 를 다는가. 점수에 상한이 없는 지하 수로는 흐리기만 한다 */
  marked?: boolean
  meta?: ReactNode
  children: ReactNode
}

function TileImage(props: { source: NonNullable<CroppedArt['image']>; crop: CroppedArt['crop'] }): React.JSX.Element {
  const layout = resolveImageCropLayout(props.crop, imageNaturalSize(props.source))
  return layout.kind === 'cover' ? (
    <CoverImage testID="schedule-tile-image" source={props.source} contentFit="cover" contentPosition={layout.position} style={imageCropStyle(layout)} />
  ) : (
    <Image testID="schedule-tile-image" source={props.source} resizeMode="stretch" style={imageCropStyle(layout)} />
  )
}

/** 그림 · 아래로 사라지는 바탕색 · 오른쪽 위 글자 뒤의 그늘 */
function TileArt(props: { art: CroppedArt; complete: boolean }): React.JSX.Element | null {
  const { definition } = useThemeAppearance()
  const { image, crop } = props.art
  if (image === null) return null
  return (
    <>
      <View
        testID="schedule-tile-art"
        aria-hidden
        pointerEvents="none"
        className="absolute inset-0"
        style={{ opacity: props.complete ? TILE_ART_OPACITY.complete : TILE_ART_OPACITY.normal }}
      >
        <TileImage source={image} crop={crop} />
      </View>
      <LinearGradient
        aria-hidden
        pointerEvents="none"
        className="absolute inset-0"
        colors={[
          withAlpha(definition.mediaSurface, TILE_FADE.alphas[0]),
          withAlpha(definition.mediaSurface, TILE_FADE.alphas[1]),
          withAlpha(definition.mediaSurface, TILE_FADE.alphas[2]),
          withAlpha(definition.mediaSurface, TILE_FADE.alphas[3]),
        ]}
        locations={[...TILE_FADE.locations]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
      />
      <View aria-hidden pointerEvents="none" className="absolute right-0 top-0">
        <Svg width={TILE_SHADE.widthPx} height={TILE_SHADE.heightPx}>
          <Defs>
            <RadialGradient id="tile-shade" gradientUnits="userSpaceOnUse" cx={TILE_SHADE.widthPx} cy={0} rx={TILE_SHADE.widthPx} ry={TILE_SHADE.heightPx}>
              <Stop offset="0" stopColor="#000" stopOpacity={TILE_SHADE.opacity} />
              <Stop offset="1" stopColor="#000" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect width={TILE_SHADE.widthPx} height={TILE_SHADE.heightPx} fill="url(#tile-shade)" />
        </Svg>
      </View>
    </>
  )
}

/** 끝난 타일의 `CLEAR`. 글꼴 파일 없이 패스로 그린다 */
function ClearMark(): React.JSX.Element {
  const unitPx = (CLEAR_MARK_FONT_SIZE * useTextScale(TILE_TEXT_MAX_SCALE)) / CLEAR_MARK_UNITS_PER_EM
  return (
    <View accessible role="img" aria-label="완료" pointerEvents="none" className="absolute left-[13px] top-2.5">
      <Svg width={CLEAR_MARK_WIDTH * unitPx} height={CLEAR_MARK_HEIGHT * unitPx} viewBox={`0 0 ${CLEAR_MARK_WIDTH} ${CLEAR_MARK_HEIGHT}`}>
        <Path d={CLEAR_MARK_PATH} fill={CLEAR_MARK_COLOR} />
      </Svg>
    </View>
  )
}

export function ScheduleTile({ art, complete, marked = true, meta, children }: ScheduleTileProps): React.JSX.Element {
  const { definition } = useThemeAppearance()
  return (
    <View testID="schedule-tile" className="h-[74px] overflow-hidden rounded-xl bg-surface" style={vars(buildMediaScopeVariables(definition))}>
      {art !== null && <TileArt art={art} complete={complete} />}
      <View
        testID="schedule-tile-text"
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

/**
 * 타일 오른쪽 위의 숫자. 뒤의 단위(`/14` · `점` · `층` · `인`)는 작은 흐린 글자다.
 *
 * @example <TileNumber value="7" unit="/14" />
 */
export function TileNumber(props: { value: string; unit: string }): React.JSX.Element {
  return (
    <View className="flex-row items-baseline gap-px">
      <Text className="text-base font-bold text-text" style={[ILLUSTRATION_TEXT_SHADOW_STYLE, TABULAR_NUMS]} maxScale={TILE_TEXT_MAX_SCALE}>
        {props.value}
      </Text>
      <Text className="text-11 text-text-muted" style={[ILLUSTRATION_TEXT_SHADOW_STYLE, TABULAR_NUMS]} maxScale={TILE_TEXT_MAX_SCALE}>
        {props.unit}
      </Text>
    </View>
  )
}

/** 타일 오른쪽 위의 흐린 글자. `진행 불가` · `마감` 이다 */
export function TileWord(props: { label: string }): React.JSX.Element {
  return (
    <Text className="shrink-0 text-11 font-bold text-text-muted" style={ILLUSTRATION_TEXT_SHADOW_STYLE} maxScale={TILE_TEXT_MAX_SCALE}>
      {props.label}
    </Text>
  )
}

/**
 * 타일 이름 한 줄. 넘치면 말줄임표다.
 *
 * @param props.lead 이름 왼쪽의 지역 아이콘이나 난이도 배지
 * @param props.muted 이름 위의 지역 줄
 * @example <TileNameLine lead={<Badge variant="hard" size="xs">하드</Badge>}>스우</TileNameLine>
 */
export function TileNameLine(props: { lead?: ReactNode; muted?: boolean; children: string }): React.JSX.Element {
  return (
    <View className="flex-row items-center gap-1">
      {props.lead}
      <Text
        numberOfLines={1}
        className={`min-w-0 shrink ${props.muted === true ? 'text-11 text-text-muted' : 'text-xs font-semibold text-text'}`}
        style={ILLUSTRATION_TEXT_SHADOW_STYLE}
        maxScale={TILE_TEXT_MAX_SCALE}
      >
        {props.children}
      </Text>
    </View>
  )
}

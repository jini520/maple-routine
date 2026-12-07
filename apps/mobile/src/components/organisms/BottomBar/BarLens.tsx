/**
 * iOS 하단바를 누르고 끄는 동안 알약을 볼록 렌즈로 그리는 Skia 캔버스.
 *
 * 시스템 탭 바의 렌즈(`_UILiquidLensView`)는 비공개라 앱이 쓸 수 없어서 SkSL 셰이더(`lens-shader.ts`)로 같은 모양을 그린다.
 * 휘는 그림(`lens-images.tsx` 가 뜬다)은 넷이다. 항목 줄 비활성 색 · 선택 색 · 바 판, 그리고 렌즈 뒤 화면.
 * 알약 자리 · 크기 · 렌즈 세기는 Reanimated 공유값에서 셰이더 uniform 으로 바로 가므로 UI 스레드에서만 돈다.
 */
import { useMemo } from 'react'
import { Canvas, Fill, ImageShader, Shader, Skia } from '@shopify/react-native-skia'
import { useAnimatedReaction, useDerivedValue, useSharedValue, type SharedValue } from 'react-native-reanimated'

import type { LensRowImages, PageImages } from './lens-images'
import { LENS_SKSL, type LensLookUniforms } from './lens-shader'

let effect: ReturnType<typeof Skia.RuntimeEffect.Make> | undefined

/** 셰이더. 처음 그릴 때 한 번 컴파일한다. 모듈을 불러오는 것만으로 Skia 를 깨우지 않으려는 것이다. */
function lensEffect(): ReturnType<typeof Skia.RuntimeEffect.Make> {
  if (effect === undefined) effect = Skia.RuntimeEffect.Make(LENS_SKSL)
  return effect
}

/** 캔버스를 바 양 끝 밖으로 넓히는 폭. 들린 알약 반폭(약 49) − 칸 끝 여백 + 테 띠를 덮는다. */
const EXT_X = 40

export interface LensCanvasProps {
  images: LensRowImages
  /** 칸이 늘어선 방향의 길이(바 길이). */
  width: number
  /** 가로지르는 방향의 길이(캔버스 두께). */
  height: number
  /** 세로 막대(오른쪽 레일)인지. 그러면 width 가 세로, height 가 가로다. */
  vertical?: boolean
  /** 테마 바탕색(0~1 네 개). 렌즈 뒤 그림의 투명한 자리를 채운다. */
  pageBg: number[]
  pillX: SharedValue<number>
  pillW: number
  pillH: number
  /** 알약 크기 배율 값들. 바의 알약과 같은 식으로 크기를 낸다. */
  hold: SharedValue<number>
  wobW: SharedValue<number>
  wobH: SharedValue<number>
  tint: SharedValue<number>
  lensAmt: SharedValue<number>
  holdW: number
  holdH: number
  zoom: number
  /** 캔버스를 바 위로 올리는 양. */
  top: number
  page: PageImages | null
  /** 창 크기와 캔버스 왼쪽 위의 창 좌표. 렌즈 뒤 그림을 캔버스 좌표로 옮긴다. */
  windowW: number
  windowH: number
  originX: SharedValue<number>
  originY: number
  barW: SharedValue<number>
  barH: number
  /** 렌즈 안 바 판과 렌즈 테(`lensLookUniforms`). */
  look: LensLookUniforms
  /** 쉬는 알약 몸통 색(premultiplied rgba). */
  pillFill: number[]
  /** 쉬는 알약 몸통의 세기(0~1). */
  body: SharedValue<number>
  /** 행 전환 때 알약 등장(0 → 1)과 시작 크기 배율. */
  enter: SharedValue<number>
  enterFrom: number
  /** 이 캔버스가 그리는 행과 지금 보이는 행. 행이 바뀌면 빠지는 옛 행의 알약은 제자리에 멈춘 채 함께 사라진다. */
  rowKey: string
  currentRow: SharedValue<string>
}

export function LensCanvas(props: LensCanvasProps): React.JSX.Element | null {
  const { images, width, height, pillX, pillW, pillH, hold, wobW, wobH, tint, lensAmt, holdW, holdH, zoom, top } = props
  const vertical = props.vertical ?? false
  const pageBg = props.pageBg
  const { page, windowW, windowH, originX, originY, barW, barH, look, pillFill, body, enter, enterFrom } = props
  const hasPage = page === null ? 0 : 1
  const { rowKey, currentRow } = props
  const rowPillX = useSharedValue(pillX.value)
  useAnimatedReaction(
    () => (currentRow.value === rowKey ? pillX.value : null),
    (value) => {
      if (value !== null) rowPillX.value = value
    },
  )
  const uniforms = useDerivedValue(() => {
    const grow = enterFrom + (1 - enterFrom) * enter.value
    const w = pillW * (1 + holdW * hold.value + wobW.value) * grow
    const h = pillH * (1 + holdH * hold.value + wobH.value) * grow
    return {
      center: [rowPillX.value + EXT_X, height / 2],
      size: [w, h],
      lens: (1 - tint.value) * lensAmt.value,
      zoom,
      hasPage,
      barCenter: [barW.value / 2 + EXT_X, height / 2],
      barHalf: [barW.value / 2, barH / 2],
      pillFill,
      body: body.value,
      appear: enter.value,
      vertical: vertical ? 1 : 0,
      pageBg,
      ...look,
    }
  })
  // 캔버스를 바 양 끝 밖으로 EXT_X 씩 넓힌다. 양 끝 칸에서 들린 렌즈가 바 밖으로 나가도 그 자리를 그린다.
  // 세로 막대는 캔버스를 세로로 세운다(칸 방향 = 세로). 그림 · 화면 상자도 그 좌표로 둔다.
  const rect = useMemo(
    () => (vertical ? { x: 0, y: EXT_X, width: height, height: width } : { x: EXT_X, y: 0, width, height }),
    [width, height, vertical],
  )
  // 렌즈 뒤 그림은 창 좌표 strip 자리의 그림이다. 캔버스 좌표로 옮긴다.
  const strip = page?.strip ?? { x: 0, y: 0, width: windowW, height: windowH }
  const pageRect = useDerivedValue(() =>
    vertical
      ? { x: strip.x - originY, y: strip.y - originX.value + EXT_X, width: strip.width, height: strip.height }
      : { x: strip.x - originX.value + EXT_X, y: strip.y - originY, width: strip.width, height: strip.height },
  )
  const source = lensEffect()
  if (source === null) return null
  return (
    <Canvas
      style={
        vertical
          ? { position: 'absolute', top: -EXT_X, left: top, height: width + EXT_X * 2, width: height }
          : { position: 'absolute', left: -EXT_X, top, width: width + EXT_X * 2, height }
      }
      pointerEvents="none"
    >
      <Fill>
        <Shader source={source} uniforms={uniforms}>
          <ImageShader image={images.base} fit="fill" rect={rect} tx="decal" ty="decal" />
          <ImageShader image={images.accent} fit="fill" rect={rect} tx="decal" ty="decal" />
          <ImageShader image={images.edge} fit="fill" rect={rect} tx="decal" ty="decal" />
          <ImageShader image={page?.sharp ?? images.edge} fit="fill" rect={page ? pageRect : rect} />
          <ImageShader image={page?.blurred ?? images.edge} fit="fill" rect={page ? pageRect : rect} />
        </Shader>
      </Fill>
    </Canvas>
  )
}

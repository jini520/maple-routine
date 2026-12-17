// 렌즈 셰이더를 실제로 그려, 누르고 끄는 동안 렌즈 안에 비친 바 판이 시스템 탭 바처럼 또렷하게 갈리는지 본다.
//
// 앱의 Skia 는 jest 에서 목이라 셰이더가 돌지 않는다. 그래서 같은 SkSL 을 CanvasKit(`@shopify/react-native-skia` 가
// 웹에서 쓰는 Skia 의 wasm 판)으로 그리고 픽셀을 잰다. 바 크기 · 알약 들림 · 확대는 아이폰 17 의 하단바와 같고,
// 렌즈는 누른 채 다 들린 상태다. 첫 칸에서 재고, 판 밖 띠의 끝은 바 둥근 끝에서 먼 가운데 칸에서 잰다.
// 렌즈 뒤 그림은 앱처럼 테마 바탕색만 깐 빈 화면이다.
import path from 'node:path'
import { TextDecoder as NodeTextDecoder } from 'node:util'
import CanvasKitInit, { type CanvasKit, type Image as CkImage } from 'canvaskit-wasm'

import jobThemes from '../../../../data/job-themes.json'
import { hexToOklch, parseHex, toHex } from '@maple-routine/core/lib/color'
import { BAR_HEIGHT, BAR_PADDING, PILL_OVERHANG } from '../../../../lib/bottom-bar-metrics'
import type { ThemeDefinition } from '../../../../types/theme'
import { resolveBarColors } from '../bar-colors'
import { HOLD_GROW_H, HOLD_GROW_W } from '../bar-motion'
import { LENS_SKSL, colorToUniform, lensLookUniforms } from '../lens-shader'

const THEMES = Object.entries(jobThemes) as ReadonlyArray<[string, ThemeDefinition]>

/** 화면 배율. 실기기 사진과 같은 3 배로 그린다. */
const SCALE = 3
const BAR_W = 360
const GROUPS = 5
const EXT_X = 40
const EXT_Y = 12
const CANVAS_W = BAR_W + EXT_X * 2
const CANVAS_H = BAR_HEIGHT + EXT_Y * 2
const PILL_W = (BAR_W - BAR_PADDING * 2 - PILL_OVERHANG) / GROUPS + PILL_OVERHANG
const PILL_H = BAR_HEIGHT - BAR_PADDING * 2
const LENS_X = EXT_X + BAR_PADDING + PILL_W / 2
/** 가운데 칸의 렌즈 자리. 바 둥근 끝에서 멀어 판 밖 띠가 양쪽에서 끝난다. */
const MID_LENS_X = EXT_X + BAR_W / 2
const LENS_HALF_W = (PILL_W * (1 + HOLD_GROW_W)) / 2
const LENS_HALF_H = (PILL_H * (1 + HOLD_GROW_H)) / 2
/** 렌즈 가운데에서 렌즈 안 판 끝선까지. 판은 위아래를 3.5 줄여 비친다. */
const PLATE_HALF_H = BAR_HEIGHT / 2 - 3.5

let ck: CanvasKit

beforeAll(async () => {
  // CanvasKit 은 시작할 때 utf-16le TextDecoder 를 만든다. jest 의 expo 전역 TextDecoder 는 utf-8 만 받아 Node 의 것으로 잠깐 바꾼다.
  const expoDecoder = globalThis.TextDecoder
  globalThis.TextDecoder = NodeTextDecoder as typeof globalThis.TextDecoder
  try {
    ck = await CanvasKitInit({ locateFile: (file) => path.join(path.dirname(require.resolve('canvaskit-wasm')), file) })
  } finally {
    globalThis.TextDecoder = expoDecoder
  }
})

type Rgb = readonly [number, number, number]

/**
 * 첫 칸 렌즈의 세로줄 · 가로줄, 그리고 가운데 칸 렌즈의 가로줄 둘. `band` 는 판 밖 띠를 지나고(바 윗변에서 2 아래),
 * `overBar` 는 바 윗변 위 렌즈 안을 지난다(바 윗변에서 1 위). 두 줄은 띠 모양만 보려고 테 빛 · 끝선 · 판 끝선 · 띠 그늘을 끈다.
 */
type Line = 'column' | 'row' | 'band' | 'overBar'

const drawn = new Map<ThemeDefinition, Partial<Record<Line, (pt: number) => Rgb>>>()

/**
 * 한 테마의 렌즈를 그려, 렌즈 가운데를 지나는 줄의 색을 pt 자리로 읽는 함수를 돌려준다. 테마 · 줄마다 한 번만 그린다.
 *
 * @param line 세로줄(`column`, 렌즈 가운데 x) · 가로줄(`row`, 렌즈 가운데 y) · 띠 가로줄(`band`)
 */
function drawLens(theme: ThemeDefinition, line: Line = 'column'): (pt: number) => Rgb {
  const lines = drawn.get(theme) ?? {}
  const at = lines[line] ?? drawLine(theme, line)
  drawn.set(theme, { ...lines, [line]: at })
  return at
}

/** 렌즈를 지나는 한 줄만 그린다. 셰이더는 그린 픽셀에서만 돌아서, 캔버스 전체를 그리면 테마마다 몇 초가 걸린다. */
function drawLine(theme: ThemeDefinition, line: Line): (pt: number) => Rgb {
  const colors = resolveBarColors(theme)
  const solid = (color: string | null): CkImage => {
    const surface = ck.MakeSurface(CANVAS_W * SCALE, CANVAS_H * SCALE)
    if (surface === null) throw new Error('surface')
    surface.getCanvas().clear(color === null ? ck.TRANSPARENT : ck.parseColorString(color))
    return surface.makeImageSnapshot()
  }
  const effect = ck.RuntimeEffect.Make(LENS_SKSL)
  if (effect === null) throw new Error('SkSL')
  const look = lensLookUniforms(colors)
  const bandShape = line === 'band' || line === 'overBar'
  const lensX = bandShape ? MID_LENS_X : LENS_X
  const values: Record<string, number | number[]> = {
    center: [lensX, CANVAS_H / 2],
    size: [PILL_W * (1 + HOLD_GROW_W), PILL_H * (1 + HOLD_GROW_H)],
    lens: 1,
    zoom: 0.12,
    hasPage: 1,
    barCenter: [EXT_X + BAR_W / 2, CANVAS_H / 2],
    barHalf: [BAR_W / 2, BAR_HEIGHT / 2],
    pillFill: [0, 0, 0, 0],
    body: 0,
    appear: 1,
    vertical: 0,
    pageBg: colorToUniform(theme.bg),
    ...look,
    // 띠 모양을 보는 줄은 띠 끝 가까이에서 띠를 밝히거나 어둡게 하는 선 · 빛 · 그늘을 끈다.
    ...(bandShape ? { rimGlow: 0, rimLight: [0, 0, 0, 0], rimLine: [0, 0, 0, 0], plateLine: [0, 0, 0, 0], bandShade: 0 } : {}),
  }
  const uniforms: number[] = []
  for (let i = 0; i < effect.getUniformCount(); i++) {
    const value = values[effect.getUniformName(i)]
    if (value === undefined) throw new Error(`uniform ${effect.getUniformName(i)}`)
    uniforms.push(...(Array.isArray(value) ? value : [value]))
  }
  const toPt = ck.Matrix.scaled(1 / SCALE, 1 / SCALE)
  const shader = (image: CkImage) => image.makeShaderCubic(ck.TileMode.Decal, ck.TileMode.Decal, 1 / 3, 1 / 3, toPt)
  const empty = solid(null)
  const page = solid(theme.bg)
  const lens = effect.makeShaderWithChildren(uniforms, [shader(empty), shader(empty), shader(empty), shader(page), shader(page)])

  const surface = ck.MakeSurface(CANVAS_W * SCALE, CANVAS_H * SCALE)
  if (surface === null) throw new Error('surface')
  const canvas = surface.getCanvas()
  canvas.clear(ck.parseColorString(theme.bg))
  canvas.scale(SCALE, SCALE)
  const paint = new ck.Paint()
  paint.setShader(lens)
  const column = line === 'column'
  const rowY = line === 'band' ? EXT_Y + 2 : line === 'overBar' ? EXT_Y - 1 : CANVAS_H / 2
  const at = Math.round((column ? LENS_X : rowY) * SCALE)
  canvas.drawRect(column ? ck.XYWHRect(at / SCALE, 0, 1 / SCALE, CANVAS_H) : ck.XYWHRect(0, at / SCALE, CANVAS_W, 1 / SCALE), paint)
  const pixels = canvas.readPixels(column ? at : 0, column ? 0 : at, {
    width: column ? 1 : CANVAS_W * SCALE,
    height: column ? CANVAS_H * SCALE : 1,
    colorType: ck.ColorType.RGBA_8888,
    alphaType: ck.AlphaType.Unpremul,
    colorSpace: ck.ColorSpace.SRGB,
  })
  if (pixels === null) throw new Error('readPixels')
  return (pt) => {
    const i = Math.round(pt * SCALE) * 4
    return [pixels[i], pixels[i + 1], pixels[i + 2]]
  }
}

function lightness(rgb: Rgb): number {
  return hexToOklch(toHex({ r: rgb[0], g: rgb[1], b: rgb[2] })).l
}

/** 한 자리 둘레(끝선이 설 자리)에서 가장 어두운 밝기. */
function darkestAround(at: (pt: number) => Rgb, pt: number): number {
  let darkest = 1
  for (let y = pt - 1.2; y <= pt + 1.2; y += 1 / SCALE) darkest = Math.min(darkest, lightness(at(y)))
  return darkest
}

/** 두 자리 사이에서 가장 밝은 밝기. */
function brightestBetween(at: (pt: number) => Rgb, from: number, to: number): number {
  let brightest = 0
  for (let x = from; x <= to; x += 1 / SCALE) brightest = Math.max(brightest, lightness(at(x)))
  return brightest
}

const center = CANVAS_H / 2
const plateEdge = center - PLATE_HALF_H
const lensTop = center - LENS_HALF_H
const lensLeft = LENS_X - LENS_HALF_W
/** 렌즈 가운데에서 가로로, 렌즈 둥근 끝 테가 바 윗변에서 1 위 높이를 지나는 자리. */
const RIM_OVER_BAR = LENS_HALF_W - LENS_HALF_H + Math.sqrt(LENS_HALF_H ** 2 - (BAR_HEIGHT / 2 + 1) ** 2)

describe('렌즈 안에 비친 바 판', () => {
  // 시스템 라이트 탭 바는 렌즈 안 판이 렌즈 밖 유리 바와 같은 색이다. 페이지 바탕색이 섞이면 판이 밖보다 어두워져
  // 판 밖 띠(페이지 바탕색)와 갈리지 않는다.
  it.each(THEMES.filter(([, theme]) => theme.mode === 'light'))('%s: 라이트는 렌즈 밖 바와 같은 색이다', (_name, theme) => {
    const at = drawLens(theme)
    const bar = parseHex(resolveBarColors(theme).bar)

    const inside = at(center + 8)
    expect(Math.max(...inside.map((value, i) => Math.abs(value - [bar.r, bar.g, bar.b][i])))).toBeLessThanOrEqual(2)
  })

  // 다크는 렌즈 안 판이 밖보다 밝다(시스템 녹화). 흰빛을 얹어 그렇게 한다.
  it.each(THEMES.filter(([, theme]) => theme.mode === 'dark'))('%s: 다크는 렌즈 밖 바보다 밝다', (_name, theme) => {
    const at = drawLens(theme)

    expect(lightness(at(center + 8))).toBeGreaterThan(hexToOklch(resolveBarColors(theme).bar).l)
  })

  it.each(THEMES)('%s: 판 밖 띠와 또렷하게 갈린다', (_name, theme) => {
    const at = drawLens(theme)

    expect(Math.abs(lightness(at(center + 8)) - lightness(at(plateEdge - 1.5)))).toBeGreaterThan(0.04)
  })

  // 진짜 유리 바의 가는 끝선이 렌즈에 비친다. 라이트는 끝선이 판과 띠 어느 쪽보다도 어둡고, 다크는 판보다 밝다.
  it.each(THEMES.filter(([, theme]) => theme.mode === 'light'))('%s: 라이트는 판 끝선이 비친다', (_name, theme) => {
    const at = drawLens(theme)

    const line = darkestAround(at, plateEdge)
    expect(line).toBeLessThan(lightness(at(center + 8)) - 0.03)
    expect(line).toBeLessThan(lightness(at(plateEdge - 1.5)) - 0.01)
  })

  it.each(THEMES.filter(([, theme]) => theme.mode === 'dark'))('%s: 다크는 판 끝에 밝은 선이 비친다', (_name, theme) => {
    const at = drawLens(theme)

    expect(brightestBetween(at, plateEdge - 1.2, plateEdge + 1.2)).toBeGreaterThan(lightness(at(center + 8)) + 0.03)
  })

  // 시스템은 판 밖 띠가 테에 닿지 않고 알약 끝처럼 둥글게 끝난다. 띠가 테에 붙은 채 끝나면 테와 판 끝선 사이에 화면이
  // 바늘처럼 좁아지며 남아, 렌즈 테가 바를 지나는 자리에 뾰족한 끝이 보인다. 바 윗변 위 렌즈 안 줄에서 가운데는 띠이고
  // 테 바로 안쪽에는 판이 흐리게라도 비쳐야 한다.
  it.each(THEMES)('%s: 판 밖 띠는 테에 닿지 않고 끝난다', (_name, theme) => {
    const at = drawLens(theme, 'overBar')
    const band = lightness(drawLens(theme, 'band')(MID_LENS_X))
    const plate = lightness(drawLens(theme)(center + 8))
    const toward = (x: number) => (lightness(at(MID_LENS_X + x)) - band) / (plate - band)
    let nearRim = 0
    for (let x = RIM_OVER_BAR - 2.5; x <= RIM_OVER_BAR - 0.5; x += 1 / SCALE) nearRim = Math.max(nearRim, toward(x))

    expect(toward(0)).toBeLessThan(0.1)
    expect(nearRim).toBeGreaterThan(0.4)
  })

  // 시스템은 띠 끝 모서리를 흐리게 번지게 해 판과 자연스럽게 잇는다. 또렷하면 띠 끝이 뾰족한 모서리로 보인다.
  it.each(THEMES)('%s: 판 밖 띠 끝은 흐리게 번진다', (_name, theme) => {
    const at = drawLens(theme, 'band')
    const band = lightness(at(MID_LENS_X))
    const plate = lightness(drawLens(theme)(center + 8))
    const toward = (x: number) => (lightness(at(MID_LENS_X + x)) - band) / (plate - band)
    let quarter = 0
    while (quarter < LENS_HALF_W && toward(quarter) < 0.25) quarter += 1 / SCALE
    let threeQuarters = quarter
    while (threeQuarters < LENS_HALF_W && toward(threeQuarters) < 0.75) threeQuarters += 1 / SCALE

    expect(threeQuarters - quarter).toBeGreaterThan(1.5)
  })
})

describe('렌즈 테', () => {
  // 시스템 라이트 렌즈는 가장자리의 흰 반사광 바깥에 가는 회색 선이 있다. 선이 없으면 흰 반사광이 흰 바 · 페이지에 묻혀
  // 렌즈 안쪽만 렌즈로 읽히고 렌즈가 작아 보인다.
  it.each(THEMES.filter(([, theme]) => theme.mode === 'light'))('%s: 라이트는 바깥 끝에 가는 선이 있다', (_name, theme) => {
    const at = drawLens(theme)
    const line = darkestAround(at, lensTop + 0.4)

    expect(line).toBeLessThan(lightness(at(lensTop - 2)) - 0.03)
    expect(line).toBeLessThan(lightness(at(lensTop + 1.5)) - 0.03)
  })

  // 시스템 렌즈는 라이트 · 다크 모두 양 끝 둥근 테에 밝은 반사광이 없고 끝선만 있다. 흰빛이 양 끝까지 한 바퀴 돌면
  // 페이지보다 밝은 테가 렌즈를 둘러 렌즈 밖에 흰 띠를 두른 것처럼 보인다.
  it.each(THEMES)('%s: 양 끝 테가 페이지보다 밝지 않다', (_name, theme) => {
    const at = drawLens(theme, 'row')

    expect(brightestBetween(at, lensLeft + 0.6, lensLeft + 2.5)).toBeLessThanOrEqual(hexToOklch(theme.bg).l)
  })

  it.each(THEMES.filter(([, theme]) => theme.mode === 'light'))('%s: 라이트는 양 끝 끝선이 페이지보다 어둡다', (_name, theme) => {
    const at = drawLens(theme, 'row')

    expect(darkestAround(at, lensLeft + 0.45)).toBeLessThan(hexToOklch(theme.bg).l - 0.05)
  })

  // 시스템 다크 렌즈는 위아래 곧은 테 안쪽에 가는 밝은 선이 있다. 없으면 어두운 페이지 위에서 렌즈 위아래 끝이 보이지 않는다.
  it.each(THEMES.filter(([, theme]) => theme.mode === 'dark'))('%s: 다크는 위아래 테 안쪽에 밝은 선이 있다', (_name, theme) => {
    const at = drawLens(theme)

    expect(brightestBetween(at, lensTop + 0.6, lensTop + 1.8)).toBeGreaterThan(lightness(at(lensTop + 4)) + 0.1)
  })
})

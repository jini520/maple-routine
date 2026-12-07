// 빌드한 CSS 에서 커서를 본다. 커서가 나오는 곳은 모두 변수를 읽어야 한다. 기본 · 글자 칸 커서는 변수에 그림 파일이 들어 있고, 움직이는
// 커서(손가락 · 잡기)는 `AnimatedCursor` 가 `<html>` 에 속성을 걸면 변수가 `none` 이 되어 그 자리의 시스템 커서만 숨기 때문이다. 기본 · 글자
// 칸 변수도 화면 끝 띠에서는 같은 식으로 숨는다. 바로 적은 자리에서는 시스템 커서가 남는다.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'

import {
  ANIMATED_CURSOR_ATTRIBUTE,
  ANIMATED_CURSORS,
  type AnimatedCursorKind,
  CURSOR_EDGE_ATTRIBUTE,
} from '../../components/atoms/AnimatedCursor'

const WEB = path.join(__dirname, '../../..')
const GLOBALS = path.join(WEB, 'src/app/globals.css')

/** 움직이는 커서(손가락 · 잡기)의 종류마다 그 자리의 시스템 커서를 숨기는 변수 */
const ANIMATED_VARIABLES = { link: '--pointer-cursor', move: '--move-cursor' } as const

/** 한 장짜리 커서(기본 · 글자 칸)의 종류마다 평소에는 CSS 그림 커서이고 화면 끝 띠에서 숨는 변수 */
const EDGE_VARIABLES = { arrow: '--default-cursor', text: '--text-cursor' } as const

/** 종류마다 그 자리의 커서를 정하는 변수 */
const VARIABLE_OF = { ...ANIMATED_VARIABLES, ...EDGE_VARIABLES } as const satisfies Record<AnimatedCursorKind, string>

interface Declaration {
  /** 같은 규칙에 든 선언끼리 같은 번호 */
  readonly rule: number
  readonly layer: string | null
  readonly selector: string
  readonly prop: string
  readonly value: string
}

/**
 * 빌드한 CSS 에서 커서와 커서 변수를 정하는 선언. Tailwind 의 의존성이 ESM 이라 jest 의 모듈 로더로는 못 불러, 따로 띄운 node 에서 Next
 * 와 같은 PostCSS 플러그인으로 빌드한다. 웹 소스를 훑어 클래스로 쓴 유틸리티도 함께 나온다.
 */
function declarations(): Declaration[] {
  const build = `
    const postcss = require('postcss')
    const tailwind = require('@tailwindcss/postcss')
    const fs = require('node:fs')
    const from = process.argv[1]
    postcss([tailwind({ base: process.argv[2] })]).process(fs.readFileSync(from, 'utf8'), { from }).then((result) => {
      const rules = new Map()
      const found = []
      result.root.walkDecls(/^(cursor|--[a-z-]*cursor)$/, (decl) => {
        let layer = null
        for (let node = decl.parent; node; node = node.parent) {
          if (node.type === 'atrule' && node.name === 'layer') { layer = node.params; break }
        }
        if (!rules.has(decl.parent)) rules.set(decl.parent, rules.size)
        found.push({ rule: rules.get(decl.parent), layer, selector: decl.parent.selector, prop: decl.prop, value: decl.value })
      })
      process.stdout.write(JSON.stringify(found))
    })
  `
  const output = execFileSync(process.execPath, ['-e', build, GLOBALS, WEB], { cwd: WEB, encoding: 'utf8' })
  return JSON.parse(output) as Declaration[]
}

/** 8비트 RGBA(색 형식 6) · 비월 없는 PNG 의 픽셀마다 불투명도. 커서 그림은 이 형식으로만 내보낸다 */
function alphaOf(file: string): { readonly width: number; readonly height: number; readonly at: (x: number, y: number) => number } {
  const png = fs.readFileSync(file)
  const width = png.readUInt32BE(16)
  const height = png.readUInt32BE(20)
  expect({ bitDepth: png[24], colorType: png[25], interlace: png[28] }).toEqual({ bitDepth: 8, colorType: 6, interlace: 0 })
  const data: Buffer[] = []
  for (let offset = 8; offset < png.length; offset += 12 + png.readUInt32BE(offset)) {
    if (png.toString('latin1', offset + 4, offset + 8) === 'IDAT') data.push(png.subarray(offset + 8, offset + 8 + png.readUInt32BE(offset)))
  }
  const raw = zlib.inflateSync(Buffer.concat(data))
  const stride = width * 4
  const pixels = Buffer.alloc(stride * height)
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)]
    for (let x = 0; x < stride; x++) {
      const left = x >= 4 ? pixels[y * stride + x - 4] : 0
      const up = y > 0 ? pixels[(y - 1) * stride + x] : 0
      const upLeft = x >= 4 && y > 0 ? pixels[(y - 1) * stride + x - 4] : 0
      const guess = left + up - upLeft
      const paeth =
        Math.abs(guess - left) <= Math.abs(guess - up) && Math.abs(guess - left) <= Math.abs(guess - upLeft)
          ? left
          : Math.abs(guess - up) <= Math.abs(guess - upLeft)
            ? up
            : upLeft
      const predictor = [0, left, up, (left + up) >> 1, paeth][filter]
      pixels[y * stride + x] = (raw[y * (stride + 1) + 1 + x] + predictor) & 0xff
    }
  }
  return { width, height, at: (x, y) => pixels[y * stride + x * 4 + 3] }
}

function selectors(decl: Declaration): string[] {
  return decl.selector.split(',').map((part) => part.trim())
}

describe('커서', () => {
  const found = declarations()
  const cursors = found.filter((decl) => decl.prop === 'cursor')
  const rootValue = (prop: string) => found.find((decl) => decl.selector === ':root' && decl.prop === prop)?.value

  /** 한 장짜리 커서 변수가 가리키는 그림과 핫스팟 */
  const stillCursor = (prop: string) => {
    const match = /^url\(['"]?(\/[^'")]+\.png)['"]?\)\s+(\d+)\s+(\d+),\s*[a-z]+$/.exec(rootValue(prop) ?? '')
    expect(match).not.toBeNull()
    const [, src, x, y] = match as RegExpExecArray
    return { file: path.join(WEB, 'public', src), hotspot: { x: Number(x), y: Number(y) } }
  }

  it.each(Object.entries(EDGE_VARIABLES))('%s 판의 그림 · 핫스팟이 %s 의 CSS 커서와 같다', (kind, prop) => {
    // 같지 않으면 `AnimatedCursor` 가 Chrome 이 시스템 커서로 바꾸는 자리를 잘못 셈해 띠에서 커서가 둘이 되거나 시스템 커서가 보인다.
    const { file, hotspot } = stillCursor(prop)
    const sprite = ANIMATED_CURSORS[kind as keyof typeof EDGE_VARIABLES]
    expect({ file: path.join(WEB, 'public', sprite.src), hotspot: sprite.hotspot }).toEqual({ file, hotspot })
  })

  it.each(['--default-cursor', '--text-cursor'])('%s 는 public 의 PNG 를 가리키고 핫스팟이 그림 안이며, 그림을 못 받으면 시스템 커서로 돌아간다', (prop) => {
    const { file, hotspot } = stillCursor(prop)
    const { width, height } = alphaOf(file)
    expect(hotspot.x).toBeLessThan(width)
    expect(hotspot.y).toBeLessThan(height)
  })

  it.each(['--default-cursor', '--text-cursor'])('%s 그림은 핫스팟이 놓인 가장자리 말고는 네 가장자리마다 그린 픽셀이 닿는다', (prop) => {
    // Chrome 은 그림이 스크롤 막대를 뺀 화면 안에 다 들어오지 않는 커서를 시스템 커서로 바꾼다. 투명한 여백이 있으면 화면 끝에서 그만큼 일찍 바뀐다.
    const { file, hotspot } = stillCursor(prop)
    const { width, height, at } = alphaOf(file)
    const columns = Array.from({ length: width }, (_, x) => x)
    const rows = Array.from({ length: height }, (_, y) => y)
    const touches = {
      left: hotspot.x === 0 || rows.some((y) => at(0, y) > 0),
      top: hotspot.y === 0 || columns.some((x) => at(x, 0) > 0),
      right: rows.some((y) => at(width - 1, y) > 0),
      bottom: columns.some((x) => at(x, height - 1) > 0),
    }
    expect(touches).toEqual({ left: true, top: true, right: true, bottom: true })
  })

  it('기본 층이 문서에 기본 커서를 걸고, 브라우저 기본 스타일이 요소마다 거는 커서를 이어받기로 덮으며, 글자 칸에 글자 칸 커서를 건다', () => {
    const base = cursors.filter((decl) => decl.layer === 'base')
    const valueOf = (selector: string) => base.find((decl) => selectors(decl).includes(selector))?.value
    expect(valueOf(':root')).toBe('var(--default-cursor)')
    expect(valueOf('*')).toBe('inherit')
    expect(valueOf('input:not(:disabled)')).toBe('var(--text-cursor)')
    expect(valueOf('textarea:not(:disabled)')).toBe('var(--text-cursor)')
  })

  it('막히지 않은 단추와 링크는 기본 층에서 손가락 커서를 읽고, 막힌 단추에는 걸리지 않는다', () => {
    // 유틸리티(`cursor-*`)보다 낮은 기본 층이라야 끌기 손잡이 같은 단추가 클래스로 다른 커서를 쓸 수 있다.
    const base = cursors.filter((decl) => decl.layer === 'base' && decl.value === 'var(--pointer-cursor)')
    expect(base.flatMap(selectors)).toEqual(expect.arrayContaining(['button:not(:disabled)', 'a[href]']))
    const onDisabled = cursors.filter(
      (decl) => decl.value === 'var(--pointer-cursor)' && /:disabled/.test(decl.selector.replaceAll(':not(:disabled)', '')),
    )
    expect(onDisabled).toEqual([])
  })

  it('손가락 · 글자 칸 · 기본 커서를 변수 없이 바로 적은 규칙이 없다', () => {
    expect(cursors.filter((decl) => ['pointer', 'text', 'default', 'auto'].includes(decl.value))).toEqual([])
  })

  it('커서 변수를 읽는 규칙은 같은 규칙에 그 그림 종류를 적는다', () => {
    // 종류가 없으면 `AnimatedCursor` 가 어느 그림을 세울지 몰라 시스템 커서도 그림도 없는 자리가 된다. `cursor-` 뒤 괄호에 변수만 적는 Tailwind
    // 클래스는 종류를 적지 못해 여기서 걸린다.
    const kinds = Object.entries(VARIABLE_OF) as [AnimatedCursorKind, string][]
    const readers = cursors.flatMap((decl) => {
      const kind = kinds.find(([, variable]) => decl.value === `var(${variable})`)?.[0]
      return kind === undefined ? [] : [{ decl, kind }]
    })
    expect(new Set(readers.map(({ kind }) => kind))).toEqual(new Set(kinds.map(([kind]) => kind)))
    for (const { decl, kind } of readers) {
      const named = found.find((other) => other.rule === decl.rule && other.prop === '--animated-cursor')
      expect({ selector: decl.selector, kind: named?.value }).toEqual({ selector: decl.selector, kind })
    }
  })

  it.each(Object.keys(ANIMATED_VARIABLES) as (keyof typeof ANIMATED_VARIABLES)[])(
    '%s 커서의 변수는 평소 시스템 커서이고, AnimatedCursor 가 거는 속성이 그것을 숨긴다',
    (kind) => {
      const variable = ANIMATED_VARIABLES[kind]
      expect(rootValue(variable)).toMatch(/^[a-z-]+$/)
      expect(rootValue(variable)).not.toBe('none')
      const hidden = found.find((decl) => decl.selector === `:root[${ANIMATED_CURSOR_ATTRIBUTE}]` && decl.prop === variable)
      expect(hidden?.value).toBe('none')
    },
  )

  it.each(Object.values(EDGE_VARIABLES))('%s 는 평소 그림 커서이고, 화면 끝 띠에서 AnimatedCursor 가 거는 속성이 그것을 숨긴다', (variable) => {
    expect(rootValue(variable)).toMatch(/^url\(/)
    const hidden = found.find((decl) => decl.selector === `:root[${CURSOR_EDGE_ATTRIBUTE}]` && decl.prop === variable)
    expect(hidden?.value).toBe('none')
  })
})

// 빌드한 CSS 에서 커서를 본다. 커서가 나오는 곳은 모두 변수를 읽어야 한다. 기본 · 글자 칸 커서는 변수에 그림 파일이 들어 있고, 움직이는
// 커서(손가락 · 잡기)는 `AnimatedCursor` 가 `<html>` 에 속성을 걸면 변수가 `none` 이 되어 그 자리의 시스템 커서만 숨기 때문이다. 바로 적은
// 자리에서는 시스템 커서가 남는다.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

import { ANIMATED_CURSOR_ATTRIBUTE, ANIMATED_CURSORS, type AnimatedCursorKind } from '../../components/atoms/AnimatedCursor'

const WEB = path.join(__dirname, '../../..')
const GLOBALS = path.join(WEB, 'src/app/globals.css')

/** 움직이는 커서의 종류마다 그 자리의 시스템 커서를 숨기는 변수 */
const HIDDEN_BY = { link: '--pointer-cursor', move: '--move-cursor' } as const satisfies Record<AnimatedCursorKind, string>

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

function selectors(decl: Declaration): string[] {
  return decl.selector.split(',').map((part) => part.trim())
}

describe('커서', () => {
  const found = declarations()
  const cursors = found.filter((decl) => decl.prop === 'cursor')
  const rootValue = (prop: string) => found.find((decl) => decl.selector === ':root' && decl.prop === prop)?.value

  it.each(['--default-cursor', '--text-cursor'])('%s 는 public 의 PNG 를 가리키고 핫스팟이 그림 안이며, 그림을 못 받으면 시스템 커서로 돌아간다', (prop) => {
    const match = /^url\(['"]?(\/[^'")]+\.png)['"]?\)\s+(\d+)\s+(\d+),\s*[a-z]+$/.exec(rootValue(prop) ?? '')
    expect(match).not.toBeNull()
    const [, src, x, y] = match as RegExpExecArray
    const png = fs.readFileSync(path.join(WEB, 'public', src))
    // PNG 머리(IHDR)의 폭 · 높이.
    expect(Number(x)).toBeLessThan(png.readUInt32BE(16))
    expect(Number(y)).toBeLessThan(png.readUInt32BE(20))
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

  it('움직이는 커서 변수를 읽는 규칙은 같은 규칙에 그 그림 종류를 적는다', () => {
    // 종류가 없으면 `AnimatedCursor` 가 어느 그림을 세울지 몰라 시스템 커서도 그림도 없는 자리가 된다.
    const kinds = Object.entries(HIDDEN_BY) as [AnimatedCursorKind, string][]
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

  it.each(Object.keys(ANIMATED_CURSORS) as AnimatedCursorKind[])(
    '%s 커서의 변수는 평소 시스템 커서이고, AnimatedCursor 가 거는 속성이 그것을 숨긴다',
    (kind) => {
      const variable = HIDDEN_BY[kind]
      expect(rootValue(variable)).toMatch(/^[a-z-]+$/)
      expect(rootValue(variable)).not.toBe('none')
      const hidden = found.find((decl) => decl.selector === `:root[${ANIMATED_CURSOR_ATTRIBUTE}]` && decl.prop === variable)
      expect(hidden?.value).toBe('none')
    },
  )
})

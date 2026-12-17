// 웹 디자인 시스템 아티팩트의 토큰. 아티팩트가 받는 꼴로 웹 코드의 값을 빠짐없이 옮기는지 본다. 아티팩트는 손으로 고치지 않고
// 이 스크립트로 다시 만들어 올리므로, 여기서 빠지거나 바뀐 값은 아티팩트에서도 빠진다.
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'

import { FONT_FILES, USAGE, buildWebTokens, packageFile } from '../design-tokens.mjs'

const WEB_ROOT = path.join(__dirname, '..', '..')
const GLOBALS = readFileSync(path.join(WEB_ROOT, 'src', 'app', 'globals.css'), 'utf8')
const tokens = buildWebTokens({ webRoot: WEB_ROOT, synced: '2026-12-08' })
const require = createRequire(path.join(WEB_ROOT, 'package.json'))

/** 다크 값을 적은 `[data-theme='dark']` 블록의 `--color-*` */
function darkDeclarations() {
  const start = GLOBALS.indexOf(":root[data-theme='dark'] {")
  const block = GLOBALS.slice(start, GLOBALS.indexOf('}', start))
  return new Map([...block.matchAll(/--color-([a-z0-9-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]))
}

describe('색', () => {
  // 아티팩트의 미리보기 틀은 `<html data-theme="<테마 id>">` 를 건다. 웹 CSS 가 같은 속성 값으로 다크를 고르므로 id 가 같아야 부품이 다크로 그려진다
  it('테마는 라이트 · 다크 둘이고, 다크 id 가 웹 CSS 의 테마 속성 값과 같다', () => {
    expect(tokens.color.themes.map((theme) => theme.id)).toEqual(['light', 'dark'])
    expect(GLOBALS).toContain(`:root[data-theme='${tokens.color.themes[1].id}']`)
  })

  it('웹 CSS 에 적은 색을 하나도 빼지 않는다', () => {
    const declared = new Set([...GLOBALS.matchAll(/--color-([a-z0-9-]+):/g)].map((m) => `color-${m[1]}`))

    expect(new Set(tokens.color.tokens.map((token) => token.name))).toEqual(declared)
  })

  // CSS 는 다크 블록에 다시 적지 않은 색을 라이트 값 그대로 쓴다. 아티팩트도 같아야 다크 미리보기가 웹과 같다
  it('다크 블록에 적은 색은 그 값을, 적지 않은 색은 라이트 값을 다크로 쓴다', () => {
    const dark = darkDeclarations()

    for (const token of tokens.color.tokens) {
      const name = token.name.replace(/^color-/, '')
      expect([name, token.value.dark]).toEqual([name, dark.get(name)?.toLowerCase() ?? token.value.light])
    }
  })

  it('값은 아티팩트가 읽는 hex 다', () => {
    const hex = expect.stringMatching(/^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/)

    for (const token of tokens.color.tokens) {
      for (const value of Object.values(token.value)) expect([token.name, value]).toEqual([token.name, hex])
    }
  })

  it('모든 색에 쓰임이 있고, 쓰임 표에 없는 색의 이름이 남지 않는다', () => {
    const names = new Set(tokens.color.tokens.map((token) => token.name.replace(/^color-/, '')))

    for (const token of tokens.color.tokens) expect([token.name, token.usage]).toEqual([token.name, expect.stringMatching(/\S/)])
    expect(Object.keys(USAGE).filter((name) => !names.has(name))).toEqual([])
  })
})

describe('이름', () => {
  it('아티팩트가 받는 형식이고 간격 · 모서리와 겹치지 않는다', () => {
    const names = [...tokens.color.tokens, ...tokens.spacing.tokens, ...tokens.radius.tokens].map((token) => token.name)

    for (const name of names) expect(name).toMatch(/^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/)
    expect(new Set(names).size).toBe(names.length)
  })
})

describe('글자', () => {
  it('웹 Tailwind 설정의 크기마다 굵기 셋을 모두 Pretendard 로 둔다', () => {
    const { theme } = require('./tailwind.config.cjs')
    const styles = tokens.type.groups.filter((group) => group.family === 'sans').flatMap((group) => group.styles)

    expect(styles).toHaveLength(Object.keys(theme.fontSize).length * Object.keys(theme.fontWeight).length)
    for (const [size, [fontSize, { lineHeight }]] of Object.entries(theme.fontSize)) {
      for (const [weight, value] of Object.entries(theme.fontWeight)) {
        expect(styles).toContainEqual(expect.objectContaining({ name: `${size}-${weight}`, fontSize, lineHeight, fontWeight: Number(value) }))
      }
    }
  })

  // 웹은 본문의 Pretendard 가변 글꼴과 스케줄러 타일 `CLEAR` 의 Kalam 굵게를 쓴다. 굵기가 패키지 CSS 와 다르면 아티팩트가 그 굵기를
  // 다른 글꼴로 대신 그린다
  it('글꼴 파일이 있고 굵기가 웹이 가져오는 패키지 CSS 와 같다', () => {
    const sansCss = readFileSync(packageFile(WEB_ROOT, 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css'), 'utf8')
    const clearCss = readFileSync(packageFile(WEB_ROOT, '@fontsource/kalam/latin-700.css'), 'utf8')
    const [sans, clear] = tokens.type.fonts

    expect(tokens.type.fonts).toHaveLength(2)
    expect(sans.weight).toBe(/font-weight:\s*([\d ]+);/.exec(sansCss)[1])
    expect(clear.weight).toBe(/font-weight:\s*(\d+);/.exec(clearCss)[1])
    for (const font of tokens.type.fonts) expect([font.file, existsSync(packageFile(WEB_ROOT, FONT_FILES[font.file]))]).toEqual([font.file, true])
    expect(tokens.type.families.sans).toContain(`'${sans.family}'`)
    expect(tokens.type.families.clear).toContain(`'${clear.family}'`)
    expect(GLOBALS).toContain("@import '@fontsource/kalam/latin-700.css';")
  })

  it('`CLEAR` 글자 스타일은 Kalam 으로 위젯 큰 값과 같은 크기 · 굵기다', () => {
    const group = tokens.type.groups.find((candidate) => candidate.family === 'clear')

    expect(group?.styles.map((item) => [item.usage, item.fontSize, item.fontWeight])).toEqual([['`text-base font-bold font-clear`', '16px', 700]])
  })
})

describe('간격 · 모서리', () => {
  it('Tailwind 테마의 값을 px 로 옮긴다', () => {
    const theme = readFileSync(packageFile(WEB_ROOT, 'tailwindcss/theme.css'), 'utf8')
    const rem = (name) => Number.parseFloat(new RegExp(`^\\s*--${name}:\\s*([\\d.]+)rem;`, 'm').exec(theme)[1]) * 16

    for (const token of tokens.spacing.tokens) {
      expect(token.value).toBe(`${Number(token.name.replace('space-', '')) * rem('spacing')}px`)
    }
    expect(tokens.radius.tokens.length).toBeGreaterThan(0)
    for (const token of tokens.radius.tokens) expect(token.value).toBe(`${rem(token.name)}px`)
  })
})

// 앱 디자인 시스템 아티팩트의 tokens.json 은 코드에서 만든다. 손으로 옮기면 테마 값이 어긋나도 알 수 없어서, 만든 토큰이 테마 ·
// 파생 색 · 글자 계단 · 간격 · 모서리의 원본과 하나도 빠짐없이 같은지 여기서 본다.
import { existsSync } from 'node:fs'
import { join } from 'node:path'

import themes from '../../src/data/job-themes.json'
import { buildThemeVariables } from '../../src/theme/theme-vars'
import type { ThemeDefinition, ThemeName } from '../../src/types/theme'
import { THEME_IDS } from '../../design-system/theme-ids'
import { buildAppTokens } from '../app-tokens'

const { fontSize, fontWeight } = require('@maple-routine/tokens/typography.cjs') as {
  fontSize: Record<string, [string, { lineHeight: string }]>
  fontWeight: Record<string, string>
}
const axes = require('../../tailwind-v4-axes.cjs') as { SPACING_STEP: number; theme: { borderRadius: Record<string, string> } }

const APP_ROOT = join(__dirname, '..', '..')
const tokens = buildAppTokens({ appRoot: APP_ROOT, synced: '2026-12-08' })
const themeNames = Object.keys(themes) as ThemeName[]

describe('앱 디자인 시스템 토큰', () => {
  it('직업 테마마다 아티팩트 테마가 하나씩 있고, 첫 테마가 앱의 첫 테마다', () => {
    expect(tokens.color.themes.map((theme) => theme.name)).toEqual(themeNames)
    expect(tokens.color.themes.map((theme) => theme.id)).toEqual(themeNames.map((name) => THEME_IDS[name]))
  })

  it('테마 id 는 아티팩트가 받는 ASCII 이름이고 서로 겹치지 않는다', () => {
    const ids = tokens.color.themes.map((theme) => theme.id)
    for (const id of ids) expect(id).toMatch(/^[a-z0-9][a-z0-9_.-]{0,63}$/)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('색 토큰은 앱이 내는 CSS 변수와 이름 · 값이 테마마다 같다(hex 는 소문자로). 38토큰과 파생 색을 모두 담는다', () => {
    for (const name of themeNames) {
      const variables = buildThemeVariables((themes as Record<ThemeName, ThemeDefinition>)[name])
      const id = THEME_IDS[name]
      const fromTokens = Object.fromEntries(tokens.color.tokens.map((token) => [`--${token.name}`, token.value[id]]))
      const expected = Object.fromEntries(Object.entries(variables).map(([key, value]) => [key, value.toLowerCase()]))
      expect(fromTokens).toEqual(expected)
    }
  })

  it('색 값은 아티팩트가 읽는 꼴이다. hex 이거나 숫자만 든 rgba() 이고, var() 나 색 이름은 없다', () => {
    for (const token of tokens.color.tokens) {
      for (const value of Object.values(token.value)) {
        expect(value).toMatch(/^(#([0-9a-f]{6}|[0-9a-f]{8})|rgba?\(\s*[\d.]+(\s*,\s*[\d.]+){2,3}\s*\))$/)
      }
    }
  })

  it('모든 토큰에 쓰임 설명이 있다', () => {
    const all = [...tokens.color.tokens, ...tokens.spacing.tokens, ...tokens.radius.tokens]
    for (const token of all) expect(token.usage.trim()).not.toBe('')
    for (const style of tokens.type.groups.flatMap((group) => group.styles)) expect(style.usage.trim()).not.toBe('')
  })

  it('토큰 이름은 아티팩트가 받는 꼴이고, 색 · 간격 · 모서리를 통틀어 겹치지 않는다', () => {
    const names = [...tokens.color.tokens, ...tokens.spacing.tokens, ...tokens.radius.tokens].map((token) => token.name)
    for (const name of names) expect(name).toMatch(/^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/)
    expect(new Set(names).size).toBe(names.length)
  })

  it('글자 스타일은 글자 계단의 크기와 굵기를 모두 짝지은 것이고, 크기 · 줄 높이 · 굵기가 계단과 같다', () => {
    const styles = tokens.type.groups.flatMap((group) => group.styles)
    expect(styles).toHaveLength(Object.keys(fontSize).length * Object.keys(fontWeight).length)
    for (const [size, [px, { lineHeight }]] of Object.entries(fontSize)) {
      for (const [weight, value] of Object.entries(fontWeight)) {
        const style = styles.find((s) => s.name === `${size}-${weight}`)
        expect(style).toEqual(expect.objectContaining({ fontSize: px, lineHeight, fontWeight: Number(value) }))
      }
    }
  })

  it('글꼴은 앱이 심은 Pretendard 파일이고 계단의 굵기마다 하나다', () => {
    expect(tokens.type.fonts.map((font) => font.weight).sort()).toEqual(Object.values(fontWeight).sort())
    for (const font of tokens.type.fonts) {
      expect(font.family).toBe('Pretendard')
      expect(existsSync(join(APP_ROOT, 'assets', font.file))).toBe(true)
    }
  })

  it('간격은 v4 배수에서, 모서리는 v4 계단에서 값을 낸다', () => {
    const step = axes.SPACING_STEP * 16
    for (const token of tokens.spacing.tokens) {
      expect(token.value).toBe(`${Number(token.name.replace('space-', '')) * step}px`)
    }
    const radius = Object.fromEntries(tokens.radius.tokens.map((token) => [token.name.replace('radius-', ''), token.value]))
    expect(Object.keys(radius).sort()).toEqual(Object.keys(axes.theme.borderRadius).sort())
    for (const [key, value] of Object.entries(axes.theme.borderRadius)) {
      const px = value.endsWith('rem') ? `${Number.parseFloat(value) * 16}px` : value
      expect(radius[key]).toBe(px)
    }
  })
})

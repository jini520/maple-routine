/**
 * 앱 디자인 시스템 아티팩트의 `tokens.json` 을 코드에서 만드는 함수. 색은 테마마다 앱이 내는 CSS 변수(`theme-vars.ts`) 그대로,
 * 글자는 `packages/tokens/typography.cjs`, 간격 · 모서리는 `tailwind-v4-axes.cjs` 에서 낸다.
 *
 * 쓰는 법은 `design-tokens.mjs`(파일로 내는 CLI)와 `docs/foundation/design-system/figma.md` 의 `코드와 맞추기` 에 있다.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import typography from '@maple-routine/tokens/typography.cjs'

import axesModule from '../tailwind-v4-axes.cjs'
import themes from '../src/data/job-themes.json'
import { buildThemeVariables } from '../src/theme/theme-vars'
import type { ThemeDefinition, ThemeName } from '../src/types/theme'

// JS 파일이라 TS 가 `[크기, { lineHeight }]` 칸을 튜플로 읽지 못한다
const { fontSize, fontWeight } = typography as unknown as {
  fontSize: Record<string, [string, { lineHeight: string }]>
  fontWeight: Record<string, string>
}
const axes = axesModule as { SPACING_STEP: number; theme: { borderRadius: Record<string, string> } }

/** 아티팩트 테마 id. 아티팩트는 ASCII 이름만 받아 붙인 이름이다. 혼테일 · 검은마법사는 배경 그림 파일 이름을 따른다 */
export const THEME_IDS: Record<ThemeName, string> = {
  머쉬맘: 'mushmom',
  혼테일: 'hontail',
  레테: 'lete',
  렌: 'ren',
  엔젤릭버스터: 'angelicbuster',
  검은마법사: 'blackmage',
}

/** 앱이 심은 글꼴 파일. 앱 폴더의 `assets/` 기준이고 아티팩트에서도 같은 `fonts/` 경로에 둔다 */
const FONT_FILES: Record<string, string> = {
  '400': 'fonts/Pretendard-Regular.ttf',
  '600': 'fonts/Pretendard-SemiBold.ttf',
  '700': 'fonts/Pretendard-Bold.ttf',
}

/** 간격 토큰으로 보일 배수. Tailwind 는 아무 배수나 받아서, 앱 코드의 `p-*` · `gap-*` · `m-*` 에 나오는 단계만 골라 보인다 */
const SPACING_STEPS = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 5, 6, 7, 8, 10, 11, 16]

/** 38토큰 밖에서 `theme-vars.ts` 가 계산하는 색의 쓰임 */
const DERIVED_USAGE: Record<string, string> = {
  'card-body': '카드 안에 한 단 다르게 앉는 면. 시각 휠의 고른 줄 · 드롭다운 항목을 누르는 동안이 쓴다. 라이트는 페이지와 카드 사이의 옅은 파스텔, 다크는 배경보다 조금 밝은 톤온톤.',
  'stats-section': '통계 화면의 섹션 바탕. 테두리 없는 카드라 페이지보다 한 단 밝다.',
  'card-inset': '카드 안에 한 번 더 칠하는 칸(값 상자 · 칩 · 분배 칸). 반투명이라 시트처럼 카드 색이 달라지는 자리에서도 그대로 쓴다.',
  'control-track': '세그먼트 · 스테퍼의 트랙. 글자색 반투명이라 어느 바탕 위에서도 파여 보인다.',
  'control-thumb': '세그먼트 · 스테퍼의 고른 칸과 버튼.',
  'control-ink-off': '세그먼트의 고르지 않은 칸 글자.',
  'settlement-tint': '결산 안내 줄의 바탕. 테마를 따라가지 않고 라이트 · 다크 두 벌이다.',
  'settlement-ink': '결산 안내 줄의 글자.',
  'settlement-ink-muted': '결산 안내 줄의 보조 글자.',
  'settlement-mark': '결산 안내 줄의 아이콘.',
}

interface ColorToken {
  name: string
  value: Record<string, string>
  usage: string
}

interface LengthToken {
  name: string
  value: string
  usage: string
}

interface TypeStyle {
  name: string
  fontSize: string
  lineHeight: string
  fontWeight: number
  usage: string
}

export interface AppTokens {
  name: string
  version: number
  meta: { source: string; paths: Record<string, string[]>; synced: string }
  color: { themes: { id: string; name: string }[]; tokens: ColorToken[] }
  type: {
    fonts: { family: string; file: string; weight: string; style: string }[]
    families: Record<string, string>
    groups: { name: string; family: string; styles: TypeStyle[] }[]
  }
  spacing: { tokens: LengthToken[] }
  radius: { tokens: LengthToken[] }
}

/** `primaryInk` → `primary-ink`. 토큰 이름은 앱 CSS 변수(`--color-primary-ink`)에서 `--` 를 뗀 것이다 */
function kebab(token: string): string {
  return token.replace(/([a-z])([A-Z0-9])/g, '$1-$2').toLowerCase()
}

/**
 * `types/theme.ts` 의 `ThemeTokens` 에 한 줄 JSDoc 으로 적은 쓰임. 주석이 없는 토큰은 그 인터페이스 머리의 이름 규칙(`on-X` · `X-ink` ·
 * `X-tint`)으로 적는다.
 */
function tokenUsage(appRoot: string): (token: string) => string {
  const source = readFileSync(join(appRoot, 'src', 'types', 'theme.ts'), 'utf8')
  const body = source.slice(source.indexOf('export interface ThemeTokens'))
  const comments = new Map<string, string>()
  for (const match of body.matchAll(/\/\*\*\s*(.+?)\s*\*\/\s*\n\s*(\w+): string/g)) comments.set(match[2], match[1])
  return (token) => {
    const comment = comments.get(token)
    if (comment) return comment
    const on = /^on([A-Z]\w*)$/.exec(token)
    if (on) return `\`${kebab(on[1])}\` 채움 위의 글자 · 아이콘`
    const ink = /^(\w+)Ink$/.exec(token)
    if (ink) return `\`${kebab(ink[1])}\` 계열 글자 · 아이콘`
    const tint = /^(\w+)Tint$/.exec(token)
    if (tint) return `\`${kebab(tint[1])}\` 계열 옅은 배경`
    return `\`${kebab(token)}\` 계열 채움 배경`
  }
}

function px(value: string): string {
  return value.endsWith('rem') ? `${Number.parseFloat(value) * 16}px` : value
}

/**
 * 앱 디자인 시스템의 `tokens.json` 내용
 * @param appRoot 앱 폴더(`apps/mobile`). 토큰 쓰임 주석을 읽는다
 * @param synced 맞춘 날짜. 아티팩트가 출처 메모로 보인다
 */
export function buildAppTokens({ appRoot, synced }: { appRoot: string; synced: string }): AppTokens {
  const names = Object.keys(themes) as ThemeName[]
  const variables = Object.fromEntries(
    names.map((name) => [THEME_IDS[name], buildThemeVariables((themes as Record<ThemeName, ThemeDefinition>)[name])]),
  )
  const usage = tokenUsage(appRoot)
  const first = variables[THEME_IDS[names[0]]]
  const colorTokens = Object.keys(first).map((variable) => {
    const name = variable.slice(2)
    const token = name.replace(/^color-/, '')
    const value = Object.fromEntries(names.map((theme) => [THEME_IDS[theme], variables[THEME_IDS[theme]][variable].toLowerCase()]))
    const camel = token.replace(/-([a-z0-9])/g, (_, c: string) => c.toUpperCase())
    return { name, value, usage: DERIVED_USAGE[token] ?? usage(camel) }
  })

  const sizeKeys = Object.keys(fontSize)
  const style = (size: string, weight: string): TypeStyle => ({
    name: `${size}-${weight}`,
    fontSize: fontSize[size][0],
    lineHeight: fontSize[size][1].lineHeight,
    fontWeight: Number(fontWeight[weight]),
    usage: `\`text-${size} font-${weight}\``,
  })
  const groupOf = (filter: (size: string) => boolean) =>
    sizeKeys.filter(filter).flatMap((size) => Object.keys(fontWeight).map((weight) => style(size, weight)))

  return {
    name: '메이플 루틴 앱',
    version: 1,
    meta: {
      source: 'code',
      paths: {
        color: ['apps/mobile/src/data/job-themes.json', 'apps/mobile/src/theme/theme-vars.ts'],
        type: ['packages/tokens/typography.cjs', 'apps/mobile/assets/fonts'],
        spacing: ['apps/mobile/tailwind-v4-axes.cjs'],
      },
      synced,
    },
    color: { themes: names.map((name) => ({ id: THEME_IDS[name], name })), tokens: colorTokens },
    type: {
      fonts: Object.entries(FONT_FILES).map(([weight, file]) => ({ family: 'Pretendard', file, weight, style: 'normal' })),
      families: { sans: 'Pretendard, system-ui, sans-serif' },
      groups: [
        { name: '글자', family: 'sans', styles: groupOf((size) => !size.startsWith('chip')) },
        { name: '칩', family: 'sans', styles: groupOf((size) => size.startsWith('chip')) },
      ],
    },
    spacing: {
      tokens: SPACING_STEPS.map((step) => ({
        name: `space-${step}`,
        value: `${step * axes.SPACING_STEP * 16}px`,
        usage: `\`p-${step}\` · \`gap-${step}\` · \`m-${step}\``,
      })),
    },
    radius: {
      tokens: Object.entries(axes.theme.borderRadius).map(([key, value]) => ({
        name: `radius-${key}`,
        value: px(value),
        usage: `\`rounded-${key}\``,
      })),
    },
  }
}

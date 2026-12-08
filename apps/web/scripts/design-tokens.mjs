// 웹 디자인 시스템 아티팩트에 올릴 `project/tokens.json` 과 `project/fonts/` 를 만든다. 색은 `src/app/globals.css` 의 라이트 · 다크 값,
// 글자는 `tailwind.config.cjs`(앱과 같은 표에 `3xl` 을 더한 것), 간격 · 모서리는 Tailwind 테마의 값이다.
//
// 저장소 루트에서 돌린다. 만든 파일을 아티팩트에 올리는 법은 `docs/foundation/design-system/figma.md` 의 `코드와 맞추기` 에 있다.
//   node apps/web/scripts/design-tokens.mjs <내보낼 폴더>
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { basename, dirname, join, resolve } from 'node:path'

/** 간격 토큰으로 보일 배수. Tailwind 는 아무 배수나 받아서, 웹 코드의 `p-*` · `gap-*` · `m-*` 에 나오는 단계만 골라 보인다 */
const SPACING_STEPS = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 5, 6, 8, 10, 11, 12, 14, 16]

/** 웹 CSS 에 한 줄 주석이 없는 색의 쓰임. 주석이 있으면 주석을 쓴다 */
export const USAGE = {
  bg: '페이지 바탕.',
  panel: '카드 · 판의 바탕.',
  field: '입력 칸 · 판 안의 칸 · 조회 중 막대(`Skeleton`)의 바탕.',
  hover: '마우스를 올린 줄 · 단추의 바탕. 조각이 없는 도넛(`DonutRing`)의 링도 이 색이다.',
  line: '차트 기준선 · 타임라인을 잇는 선 · footer 의 가르는 줄 · 아직 채우지 않은 링 · 공지 줄의 조회 중 막대.',
  popover: '팝오버 판(`AnchoredPopover`)의 바탕.',
  scrim: '모달(`ModalFrame`) · 펼친 ＋(`SpeedDial`) 뒤를 덮는 막. `bg-scrim/50` 처럼 반투명으로 깐다.',
  text: '본문 글자.',
  'text-muted': '보조 글자.',
  'text-subtle': '가장 옅은 글자.',
  accent: '서비스 주색. 주 단추 · 고른 칸 · 채운 링의 칠.',
  'accent-soft': '주색 계열 옅은 바탕.',
  'accent-ink': '주색 계열 글자 · 아이콘.',
  rise: '수입 · 오름. 빨강이다.',
  'rise-soft': '수입 · 오름의 옅은 바탕.',
  fall: '지출 · 내림. 파랑이다.',
  'fall-soft': '지출 · 내림의 옅은 바탕.',
  success: '완료 글자 · 아이콘.',
  'success-soft': '완료의 옅은 바탕(완료 배지 · 알림).',
  'control-track': '세그먼트 · 스테퍼의 트랙과 링 그래프 · 스피너의 빈 몫. 글자색 반투명이다.',
  'control-thumb': '세그먼트 · 스테퍼의 고른 칸과 버튼.',
  'control-ink-off': '세그먼트의 고르지 않은 칸 글자.',
  'chart-2': '차트 색. 지금 웹 코드에서 쓰는 곳이 없다.',
  'chart-3': '차트 색. 지금 웹 코드에서 쓰는 곳이 없다.',
  'chart-4': '차트 색. 지금 웹 코드에서 쓰는 곳이 없다.',
  'on-secondary': '`secondary` 칠 위의 글자.',
  'media-surface': '보스 · 컨텐츠 그림 카드 안의 면.',
  'media-surface-2': '그림 카드 안의 한 단 밝은 면.',
  'media-ink': '그림 카드 위의 글자.',
  'media-ink-muted': '그림 카드 위의 보조 글자.',
  'media-done': '그림 카드 위 완료 표시의 바탕.',
  'media-done-ink': '그림 카드 위 완료 표시의 글자.',
  'third-tint': '`third` 계열 옅은 바탕. 컨텐츠 카드의 배지가 쓴다.',
  'third-ink': '`third` 계열 글자.',
}

/** 조각 차례로 이름을 이어 붙이는 색 묶음과 테마 창 미리보기 색의 쓰임 */
function familyUsage(name) {
  const slice = /^stats-slice-(rise|fall)-(\d|rest)$/.exec(name)
  if (slice) {
    const kind = slice[1] === 'rise' ? '수입' : '지출'
    const which = slice[2] === 'rest' ? '나머지 조각' : '조각. 큰 조각부터 0 · 1 · 2 차례로 칠한다'
    return `통계 도넛 · today 주간 수입의 ${kind} ${which}.`
  }
  if (/^donut-slice-\d$/.test(name)) return '유틸리티 합계 카드의 도넛 조각. 큰 조각부터 0 · 1 · 2 차례로 칠한다.'
  const preview = /^theme-preview-(light|dark)-(\w+)$/.exec(name)
  if (preview) {
    const mode = preview[1] === 'light' ? '라이트' : '다크'
    return `설정 테마 창의 ${mode} 칸이 그리는 작은 화면의 \`${preview[2]}\`. 지금 테마와 상관없이 ${mode}의 \`${preview[2]}\` 와 같다.`
  }
  return undefined
}

/** `[data-theme='dark']` 블록과 그 밖(라이트 `@theme` 블록들)으로 나눈 `--color-*` 값과, 바로 위 한 줄 주석 */
function readColors(css) {
  const start = css.indexOf(":root[data-theme='dark'] {")
  const end = css.indexOf('}', start)
  const declarations = (text) => new Map([...text.matchAll(/--color-([a-z0-9-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim().toLowerCase()]))
  const light = declarations(css.slice(0, start) + css.slice(end))
  const comments = new Map([...css.matchAll(/\/\*\s*([^*\n]+?)\s*\*\/\s*\n\s*--color-([a-z0-9-]+):/g)].map((m) => [m[2], m[1]]))
  return { light, dark: declarations(css.slice(start, end)), comments }
}

/**
 * 웹 폴더에서 찾은 패키지 안의 파일 경로. `.css` 를 바로 찾으면 jest 에서 Next 의 스타일 대체 파일이 잡혀 `package.json` 자리에서 잇는다
 * @param webRoot 웹 폴더(`apps/web`)
 * @param file `pretendard/dist/...` 처럼 패키지 이름으로 시작하는 경로
 */
export function packageFile(webRoot, file) {
  const [name, ...rest] = file.split('/')
  return join(dirname(createRequire(join(webRoot, 'package.json')).resolve(`${name}/package.json`)), ...rest)
}

/** `0.25rem` → 4 */
function remToPx(value) {
  return Number.parseFloat(value) * 16
}

/**
 * 웹 디자인 시스템의 `tokens.json` 내용
 * @param webRoot 웹 폴더(`apps/web`)
 * @param synced 맞춘 날짜. 아티팩트가 출처 메모로 보인다
 */
export function buildWebTokens({ webRoot, synced }) {
  const css = readFileSync(join(webRoot, 'src', 'app', 'globals.css'), 'utf8')
  const theme = readFileSync(packageFile(webRoot, 'tailwindcss/theme.css'), 'utf8')
  const fontCss = readFileSync(packageFile(webRoot, 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css'), 'utf8')
  const { fontSize, fontWeight } = createRequire(join(webRoot, 'package.json'))('./tailwind.config.cjs').theme

  const { light, dark, comments } = readColors(css)
  const colorTokens = [...light].map(([name, value]) => ({
    name: `color-${name}`,
    value: { light: value, dark: dark.get(name) ?? value },
    usage: comments.get(name) ?? USAGE[name] ?? familyUsage(name),
  }))

  const style = (size, weight) => ({
    name: `${size}-${weight}`,
    fontSize: fontSize[size][0],
    lineHeight: fontSize[size][1].lineHeight,
    fontWeight: Number(fontWeight[weight]),
    usage: `\`text-${size} font-${weight}\``,
  })
  const groupOf = (filter) =>
    Object.keys(fontSize)
      .filter(filter)
      .flatMap((size) => Object.keys(fontWeight).map((weight) => style(size, weight)))

  const spacing = remToPx(/^\s*--spacing:\s*([\d.]+rem);/m.exec(theme)[1])
  const radius = [...theme.matchAll(/^\s*--radius-([a-z0-9]+):\s*([\d.]+rem);/gm)]

  return {
    name: '메이플 루틴 웹',
    version: 1,
    meta: {
      source: 'code',
      paths: {
        color: ['apps/web/src/app/globals.css'],
        type: ['apps/web/tailwind.config.cjs', 'packages/tokens/typography.cjs', 'pretendard'],
        spacing: ['tailwindcss/theme.css'],
      },
      synced,
    },
    color: {
      themes: [
        { id: 'light', name: '라이트' },
        { id: 'dark', name: '다크' },
      ],
      tokens: colorTokens,
    },
    type: {
      fonts: [
        {
          family: 'Pretendard Variable',
          file: 'fonts/PretendardVariable.woff2',
          weight: /font-weight:\s*([\d ]+);/.exec(fontCss)[1],
          style: 'normal',
        },
      ],
      families: { sans: /--font-sans:\s*([^;]+);/.exec(css)[1].replace(/\s+/g, ' ').trim() },
      groups: [
        { name: '글자', family: 'sans', styles: groupOf((size) => !size.startsWith('chip')) },
        { name: '칩', family: 'sans', styles: groupOf((size) => size.startsWith('chip')) },
      ],
    },
    spacing: {
      tokens: SPACING_STEPS.map((step) => ({
        name: `space-${step}`,
        value: `${step * spacing}px`,
        usage: `\`p-${step}\` · \`gap-${step}\` · \`m-${step}\``,
      })),
    },
    radius: {
      tokens: radius.map(([, key, value]) => ({ name: `radius-${key}`, value: `${remToPx(value)}px`, usage: `\`rounded-${key}\`` })),
    },
  }
}

function main() {
  const out = process.argv[2]
  if (!out) {
    console.error('쓰는 법: node apps/web/scripts/design-tokens.mjs <내보낼 폴더>')
    process.exit(1)
  }
  const webRoot = join(import.meta.dirname, '..')
  const project = join(resolve(out), 'project')
  mkdirSync(join(project, 'fonts'), { recursive: true })

  const tokens = buildWebTokens({ webRoot, synced: new Date().toISOString().slice(0, 10) })
  writeFileSync(join(project, 'tokens.json'), `${JSON.stringify(tokens, null, 2)}\n`)
  for (const font of tokens.type.fonts) {
    copyFileSync(packageFile(webRoot, `pretendard/dist/web/variable/woff2/${basename(font.file)}`), join(project, font.file))
  }
  console.log(`${join(project, 'tokens.json')} · 색 ${tokens.color.tokens.length} · 글꼴 ${tokens.type.fonts.length}`)
}

if (basename(process.argv[1] ?? '') === 'design-tokens.mjs') main()

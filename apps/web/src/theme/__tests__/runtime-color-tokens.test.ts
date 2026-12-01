// 코드가 이름을 이어 붙여 부르는 색 변수(`var(--color-stats-slice-${…})`)가 빌드한 CSS 의 라이트 값에 남는지 본다. Tailwind 는 클래스로
// 쓰지 않은 `@theme` 변수를 지워서, 이어 붙인 이름만 쓰는 변수는 라이트에서 사라지고 그 칠은 검게 그려진다. 다크는 `[data-theme='dark']`
// 에 따로 적어 남으므로 라이트에서만 드러난다.
import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

const WEB = path.join(__dirname, '../../..')
const SOURCE = path.join(WEB, 'src')
const GLOBALS = path.join(SOURCE, 'app/globals.css')

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) return entry.name === '__tests__' ? [] : sourceFiles(full)
    return /\.tsx?$/.test(entry.name) ? [full] : []
  })
}

/** `var(--color-` 뒤에 이름 앞부분을 쓰고 `${` 로 잇는 자리의 앞부분 */
function runtimePrefixes(): string[] {
  const found = new Set<string>()
  for (const file of sourceFiles(SOURCE)) {
    for (const match of readFileSync(file, 'utf8').matchAll(/var\(--color-([a-z0-9-]+)\$\{/g)) found.add(match[1])
  }
  return [...found]
}

/**
 * 빌드한 CSS 의 `theme` 층 `:root` 에 적힌 변수 이름. Tailwind 의 의존성이 ESM 이라 jest 의 모듈 로더로는 못 불러, 따로 띄운 node 에서
 * Next 와 같은 PostCSS 플러그인으로 빌드한다.
 */
function lightRootNames(): Set<string> {
  const build = `
    const postcss = require('postcss')
    const tailwind = require('@tailwindcss/postcss')
    const fs = require('node:fs')
    const from = process.argv[1]
    postcss([tailwind({ base: process.argv[2] })]).process(fs.readFileSync(from, 'utf8'), { from }).then((result) => {
      const names = new Set()
      result.root.walkAtRules('layer', (layer) => {
        if (layer.params !== 'theme') return
        layer.walkRules((rule) => {
          if (rule.selector.includes(':root')) rule.walkDecls((decl) => { if (decl.prop.startsWith('--')) names.add(decl.prop) })
        })
      })
      process.stdout.write(JSON.stringify([...names]))
    })
  `
  const output = execFileSync(process.execPath, ['-e', build, GLOBALS, WEB], { cwd: WEB, encoding: 'utf8' })
  return new Set(JSON.parse(output) as string[])
}

describe('이어 붙인 이름으로 부르는 색 변수', () => {
  it('globals.css 에 적은 그 앞부분의 변수가 모두 빌드한 CSS 의 라이트 값에 남는다', () => {
    const prefixes = runtimePrefixes()
    expect(prefixes).toContain('stats-slice-')
    const declared = [...readFileSync(GLOBALS, 'utf8').matchAll(/^\s*(--color-[a-z0-9-]+):/gm)].map((match) => match[1])
    const wanted = [...new Set(declared.filter((name) => prefixes.some((prefix) => name.startsWith(`--color-${prefix}`))))]
    expect(wanted.length).toBeGreaterThan(0)
    const emitted = lightRootNames()
    expect(wanted.filter((name) => !emitted.has(name))).toEqual([])
  }, 30_000)
})

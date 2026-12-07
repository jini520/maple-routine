// 모달이 뒤 페이지의 스크롤을 잠가도 페이지가 옆으로 움직이지 않는지 본다. 잠그면 브라우저가 페이지 스크롤 막대를 지워 창이 막대 폭만큼
// 넓어지므로, 본문과 오른쪽 끝이나 가운데에 붙는 고정 판이 그만큼 오른쪽을 비워야 한다.
import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

import { MODAL_OPEN_ATTRIBUTE, SCROLLBAR_GAP_PROPERTY } from '../../components/organisms/ModalFrame'

const WEB = path.join(__dirname, '../../..')
const SOURCE = path.join(WEB, 'src')
const GLOBALS = path.join(SOURCE, 'app/globals.css')

/**
 * 빌드한 CSS 에서 고른 선택자에 거는 선언을 선택자마다 모은 것. Tailwind 의 의존성이 ESM 이라 jest 의 모듈 로더로는 못 불러, 따로 띄운
 * node 에서 Next 와 같은 PostCSS 플러그인으로 빌드한다.
 */
function declarationsOf(selectors: readonly string[]): Record<string, Record<string, string>> {
  const build = `
    const postcss = require('postcss')
    const tailwind = require('@tailwindcss/postcss')
    const fs = require('node:fs')
    const from = process.argv[1]
    const wanted = JSON.parse(process.argv[3])
    postcss([tailwind({ base: process.argv[2] })]).process(fs.readFileSync(from, 'utf8'), { from }).then((result) => {
      const found = Object.fromEntries(wanted.map((selector) => [selector, {}]))
      result.root.walkRules((rule) => {
        if (!wanted.includes(rule.selector)) return
        rule.walkDecls((decl) => { found[rule.selector][decl.prop] = decl.value })
      })
      process.stdout.write(JSON.stringify(found))
    })
  `
  const output = execFileSync(process.execPath, ['-e', build, GLOBALS, WEB, JSON.stringify(selectors)], { cwd: WEB, encoding: 'utf8' })
  return JSON.parse(output) as Record<string, Record<string, string>>
}

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) return entry.name === '__tests__' ? [] : sourceFiles(full)
    return /\.tsx$/.test(entry.name) ? [full] : []
  })
}

describe('모달이 연 동안의 뒤 페이지', () => {
  const locked = `:root[${MODAL_OPEN_ATTRIBUTE}]`
  const found = declarationsOf([':root', locked, `${locked} body`])

  it('창이 열린 동안 거는 속성이 문서의 스크롤을 잠그고, 본문이 사라진 막대 폭만큼 오른쪽을 비운다', () => {
    expect(found[locked].overflow).toBe('hidden')
    expect(found[`${locked} body`]['padding-right']).toBe(`var(${SCROLLBAR_GAP_PROPERTY})`)
  })

  it('잠그지 않은 동안 막대 폭은 0 이라 그 폭을 더하는 고정 판이 제자리에 선다', () => {
    expect(found[':root'][SCROLLBAR_GAP_PROPERTY]).toBe('0px')
  })

  it('화면에 고정되어 오른쪽 끝이나 가운데에 붙는 판은 사라진 막대 폭만큼 오른쪽을 더 띄운다', () => {
    // 고정 판은 본문이 아니라 창을 기준으로 서서 본문이 비운 폭을 받지 못한다. 왼쪽 · 위 좌표로 서는 판과 화면을 덮는 막은 움직여 보이지 않는다.
    const anchored = sourceFiles(SOURCE).flatMap((file) =>
      [...readFileSync(file, 'utf8').matchAll(/(["'`])([^"'`\n]*\bfixed\b[^"'`\n]*)\1/g)]
        .map((match) => match[2])
        .filter((classes) => /(^|\s)(right-|inset-x-|left-1\/2)/.test(classes))
        .map((classes) => ({ file: path.relative(SOURCE, file), classes })),
    )
    expect(anchored.map(({ file }) => file)).toEqual(
      expect.arrayContaining(['components/organisms/SpeedDial.tsx', 'components/organisms/ToastStack.tsx']),
    )
    expect(anchored.filter(({ classes }) => !classes.includes(`var(${SCROLLBAR_GAP_PROPERTY})`))).toEqual([])
  })
})

// 빌드한 CSS 에서 단추의 커서를 본다. Tailwind v4 의 기본 스타일은 단추 커서를 브라우저 기본(화살표)으로 두어, 전역 규칙이 없으면 모든 단추가
// 화살표로 보인다. 단추마다 `cursor-pointer` 를 달면 빠뜨린 단추가 생긴다.
import { execFileSync } from 'node:child_process'
import path from 'node:path'

const WEB = path.join(__dirname, '../../..')
const GLOBALS = path.join(WEB, 'src/app/globals.css')

interface CursorRule {
  readonly layer: string | null
  readonly selector: string
  readonly cursor: string
}

/**
 * 빌드한 CSS 에서 `cursor` 를 정하는 규칙. Tailwind 의 의존성이 ESM 이라 jest 의 모듈 로더로는 못 불러, 따로 띄운 node 에서 Next 와 같은
 * PostCSS 플러그인으로 빌드한다.
 */
function cursorRules(): CursorRule[] {
  const build = `
    const postcss = require('postcss')
    const tailwind = require('@tailwindcss/postcss')
    const fs = require('node:fs')
    const from = process.argv[1]
    postcss([tailwind({ base: process.argv[2] })]).process(fs.readFileSync(from, 'utf8'), { from }).then((result) => {
      const rules = []
      result.root.walkDecls('cursor', (decl) => {
        let layer = null
        for (let node = decl.parent; node; node = node.parent) {
          if (node.type === 'atrule' && node.name === 'layer') { layer = node.params; break }
        }
        rules.push({ layer, selector: decl.parent.selector, cursor: decl.value })
      })
      process.stdout.write(JSON.stringify(rules))
    })
  `
  const output = execFileSync(process.execPath, ['-e', build, GLOBALS, WEB], { cwd: WEB, encoding: 'utf8' })
  return JSON.parse(output) as CursorRule[]
}

describe('단추 커서', () => {
  it('막히지 않은 단추는 기본 층에서 손가락 커서이고, 막힌 단추를 손가락으로 두는 규칙은 없다', () => {
    const rules = cursorRules()
    // 유틸리티(`cursor-*`)보다 낮은 기본 층이라야 단추마다 다른 커서를 클래스로 덮을 수 있다.
    const pointer = rules.filter((rule) => rule.cursor === 'pointer' && rule.layer === 'base')
    expect(pointer.map((rule) => rule.selector)).toContain('button:not(:disabled)')
    expect(rules.filter((rule) => rule.cursor === 'pointer' && /:disabled/.test(rule.selector) && !/:not\(:disabled\)/.test(rule.selector))).toEqual([])
  })
})

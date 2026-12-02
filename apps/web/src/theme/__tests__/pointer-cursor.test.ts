// 빌드한 CSS 에서 손가락 커서를 본다. 손가락 커서가 나오는 곳은 모두 변수 `--pointer-cursor` 를 읽어야 한다. 움직이는 링크 커서를 켜면
// 그 변수가 `none` 이 되어 그 자리의 시스템 커서만 숨기 때문이다. 바로 적은 자리에서는 시스템 커서가 남아 링크 커서가 서지 않는다.
import { execFileSync } from 'node:child_process'
import path from 'node:path'

import { LINK_CURSOR_ATTRIBUTE } from '../../components/atoms/LinkCursor'

const WEB = path.join(__dirname, '../../..')
const GLOBALS = path.join(WEB, 'src/app/globals.css')

interface Declaration {
  readonly layer: string | null
  readonly selector: string
  readonly prop: string
  readonly value: string
}

/**
 * 빌드한 CSS 에서 커서와 손가락 커서 변수를 정하는 선언. Tailwind 의 의존성이 ESM 이라 jest 의 모듈 로더로는 못 불러, 따로 띄운 node 에서
 * Next 와 같은 PostCSS 플러그인으로 빌드한다. 웹 소스를 훑어 클래스로 쓴 유틸리티도 함께 나온다.
 */
function declarations(): Declaration[] {
  const build = `
    const postcss = require('postcss')
    const tailwind = require('@tailwindcss/postcss')
    const fs = require('node:fs')
    const from = process.argv[1]
    postcss([tailwind({ base: process.argv[2] })]).process(fs.readFileSync(from, 'utf8'), { from }).then((result) => {
      const found = []
      result.root.walkDecls(/^(cursor|--pointer-cursor)$/, (decl) => {
        let layer = null
        for (let node = decl.parent; node; node = node.parent) {
          if (node.type === 'atrule' && node.name === 'layer') { layer = node.params; break }
        }
        found.push({ layer, selector: decl.parent.selector, prop: decl.prop, value: decl.value })
      })
      process.stdout.write(JSON.stringify(found))
    })
  `
  const output = execFileSync(process.execPath, ['-e', build, GLOBALS, WEB], { cwd: WEB, encoding: 'utf8' })
  return JSON.parse(output) as Declaration[]
}

describe('손가락 커서', () => {
  const found = declarations()
  const cursors = found.filter((decl) => decl.prop === 'cursor')

  it('막히지 않은 단추와 링크는 기본 층에서 손가락 커서 변수를 읽고, 막힌 단추에는 걸리지 않는다', () => {
    // 유틸리티(`cursor-*`)보다 낮은 기본 층이라야 끌기 손잡이 같은 단추가 클래스로 다른 커서를 쓸 수 있다.
    const base = cursors.filter((decl) => decl.layer === 'base' && decl.value === 'var(--pointer-cursor)')
    const selectors = base.flatMap((decl) => decl.selector.split(',').map((part) => part.trim()))
    expect(selectors).toEqual(expect.arrayContaining(['button:not(:disabled)', 'a[href]']))
    const onDisabled = cursors.filter((decl) => decl.value === 'var(--pointer-cursor)' && /:disabled/.test(decl.selector.replaceAll(':not(:disabled)', '')))
    expect(onDisabled).toEqual([])
  })

  it('손가락 커서를 변수 없이 바로 적은 규칙이 없다', () => {
    expect(cursors.filter((decl) => decl.value === 'pointer')).toEqual([])
  })

  it('변수는 평소 손가락이고, 움직이는 링크 커서가 거는 속성이 시스템 커서를 숨긴다', () => {
    const variable = found.filter((decl) => decl.prop === '--pointer-cursor')
    expect(variable).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ selector: ':root', value: 'pointer' }),
        expect.objectContaining({ selector: `:root[${LINK_CURSOR_ATTRIBUTE}]`, value: 'none' }),
      ]),
    )
  })
})

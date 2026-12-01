// 내보낸 정적 파일(`out/`) 검사. `next build` 뒤에 `pnpm build` 가 이어서 돌리고, 어기는 것이 있으면 실패로 끝낸다.
//
// 둘을 본다.
//   1. 다른 출처의 스크립트 · 스타일시트 · CSS 의 url 이 없다. 로그인 정보가 브라우저 저장소에 있어 그 페이지에서 도는 스크립트는 모두
//      그것을 읽을 수 있고, 정적 파일만 내는 웹이 다른 서버에 기대지 않게 하려는 것이다
//   2. 테마를 거는 스크립트가 `<head>` 에 있다. 본문을 그리기 전에 돌아야 첫 화면이 다른 색으로 깜빡이지 않는다
import { readdirSync, readFileSync } from 'node:fs'
import { basename, join } from 'node:path'

/** 다른 출처를 가리키는 주소. `https://` · `http://` 와 출처를 생략한 `//` 다 */
const FOREIGN = /^(?:[a-z][a-z0-9+.-]*:)?\/\//i

/** 테마 스크립트임을 알아보는 글자. `src/theme/theme-boot.ts` 의 스크립트가 문서에 테마를 거는 자리다 */
const THEME_MARK = 'root.dataset.theme'

/** HTML 한 장의 어긋난 것 */
export function checkHtml(html) {
  const problems = []
  for (const [, src] of html.matchAll(/<script\b[^>]*\bsrc="([^"]*)"/gi)) {
    if (FOREIGN.test(src)) problems.push(`다른 출처의 스크립트: ${src}`)
  }
  for (const [tag] of html.matchAll(/<link\b[^>]*>/gi)) {
    const href = /\bhref="([^"]*)"/i.exec(tag)?.[1]
    if (href !== undefined && /\brel="stylesheet"/i.test(tag) && FOREIGN.test(href)) problems.push(`다른 출처의 스타일시트: ${href}`)
  }
  const head = /<head\b[^>]*>([\s\S]*?)<\/head>/i.exec(html)?.[1] ?? ''
  const inline = [...head.matchAll(/<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)].map((match) => match[1])
  if (!inline.some((script) => script.includes(THEME_MARK))) problems.push('head 에 테마를 거는 스크립트가 없다')
  return problems
}

/** CSS 한 장의 어긋난 것. 글꼴 · 그림 · `@import` 가 모두 `url()` 이다 */
export function checkCss(css) {
  const problems = []
  for (const [, double, single, bare] of css.matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)\s]*))\s*\)/gi)) {
    const url = double ?? single ?? bare ?? ''
    if (FOREIGN.test(url)) problems.push(`CSS 가 다른 출처를 부른다: ${url}`)
  }
  for (const [, url] of css.matchAll(/@import\s+["']([^"']+)["']/gi)) {
    if (FOREIGN.test(url)) problems.push(`CSS 가 다른 출처를 부른다: ${url}`)
  }
  return problems
}

function filesUnder(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? filesUnder(join(dir, entry.name)) : [join(dir, entry.name)],
  )
}

function main() {
  const out = join(import.meta.dirname, '..', 'out')
  const files = filesUnder(out)
  const problems = files.flatMap((file) => {
    const found = file.endsWith('.html')
      ? checkHtml(readFileSync(file, 'utf8'))
      : file.endsWith('.css')
        ? checkCss(readFileSync(file, 'utf8'))
        : []
    return found.map((problem) => `${file.slice(out.length + 1)}: ${problem}`)
  })
  if (problems.length > 0) {
    console.error(problems.join('\n'))
    process.exit(1)
  }
  console.log(`내보낸 파일 검사 통과: HTML ${files.filter((file) => file.endsWith('.html')).length} · CSS ${files.filter((file) => file.endsWith('.css')).length}`)
}

if (basename(process.argv[1] ?? '') === 'check-export.mjs') main()

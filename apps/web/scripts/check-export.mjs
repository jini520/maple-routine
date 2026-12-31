// 내보낸 정적 파일(`out/`) 검사. `next build` 뒤에 `pnpm build` 가 이어서 돌리고, 어기는 것이 있으면 실패로 끝낸다.
//
// 여섯을 본다.
//   1. 다른 출처의 스크립트 · 스타일시트 · CSS 의 url 이 없다. 로그인 정보가 브라우저 저장소에 있어 그 페이지에서 도는 스크립트는 모두
//      그것을 읽을 수 있고, 정적 파일만 내는 웹이 다른 서버에 기대지 않게 하려는 것이다. Google 광고 스크립트 하나만 허락하고, 광고를
//      띄우지 않는 페이지에는 그것도 없다
//   2. 테마를 거는 스크립트가 `<head>` 에 있다. 본문을 그리기 전에 돌아야 첫 화면이 다른 색으로 깜빡이지 않는다
//   3. 로그인한 채로 둔 브라우저의 `/` 를 today 로 보내는 스크립트가 `<head>` 에 있다. 본문을 그리기 전에 돌아야 비로그인 홈이 보였다가
//      넘어가지 않는다
//   4. 앱의 개발자 키 값이 어느 파일에도 없다. 웹 번들은 누구나 열어 볼 수 있어, 웹의 넥슨 로그인 사용자는 서버가 대신 부른다
//   5. 페이지마다 `<head>` 에 대표 주소나 `noindex` 가 있다. 대표 주소가 빠진 페이지는 여러 주소로 검색에 잡힌다
//   6. 없는 주소(`404.html`)에 Next 기본 404 가 서지 않는다. 그 화면은 문서 바탕을 흰색으로 덮어 다크에서도 흰 바탕이 된다
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { basename, join } from 'node:path'

/** 다른 출처를 가리키는 주소. `https://` · `http://` 와 출처를 생략한 `//` 다 */
const FOREIGN = /^(?:[a-z][a-z0-9+.-]*:)?\/\//i

/** 허락하는 다른 출처의 스크립트. Google 광고 스크립트다 */
const AD_SCRIPT = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?'

/**
 * 광고를 띄우는 페이지의 HTML 파일 이름(`.html` 뺌). `src/features/ads/ad-placement.ts` 의 `AD_PATHS` 와 같아야 한다. 다른 HTML(넥슨 로그인에서
 * 돌아오는 페이지 · 설정 · 보스 관리 · 404)에 광고 스크립트가 있으면 잡는다. 대괄호 칸(`[id]`)은 글마다의 HTML 이름 한 칸에 맞는다
 */
export const AD_PAGES = [
  'index',
  'today',
  'boss',
  'content',
  'appointments',
  'profit',
  'cashbook',
  'cashbook/trades',
  'stats',
  'inventory',
  'settings',
  'utility',
  'utility/boss-profit-calculator',
  'utility/item-split',
  'utility/maspi',
  'settings/notices',
  'settings/release-notes',
  'settings/faq',
  'settings/notices/[id]',
  'settings/release-notes/[version]',
  'settings/faq/[sheet]',
]

/** HTML 파일 이름이 `AD_PAGES` 의 이름 하나에 맞는지 */
function isAdPage(page) {
  const got = page.split('/')
  return AD_PAGES.some((name) => {
    const want = name.split('/')
    return want.length === got.length && want.every((part, index) => (part.startsWith('[') ? got[index] !== '' : part === got[index]))
  })
}

/** 테마 스크립트임을 알아보는 글자. `src/theme/theme-boot.ts` 의 스크립트가 문서에 테마를 거는 자리다 */
const THEME_MARK = 'root.dataset.theme'

/** 폭 구간 스크립트임을 알아보는 글자. `src/frame/frame-boot.ts` 의 스크립트가 문서에 구간을 거는 자리다 */
const FRAME_MARK = 'root.dataset.frame ='

/** 로그인 표시 스크립트임을 알아보는 글자. `src/storage/signed-in-mark.ts` 의 스크립트가 today 로 보내는 자리다 */
const SIGNED_IN_MARK = "location.replace('/today')"

/**
 * HTML 한 장의 어긋난 것.
 *
 * @param page `out/` 아래 HTML 파일 이름(`.html` 뺌)
 */
export function checkHtml(html, page) {
  const problems = []
  for (const [, src] of html.matchAll(/<script\b[^>]*\bsrc="([^"]*)"/gi)) {
    if (src.startsWith(AD_SCRIPT)) {
      if (!isAdPage(page)) problems.push('광고를 띄우지 않는 페이지에 광고 스크립트가 있다')
    } else if (FOREIGN.test(src)) problems.push(`다른 출처의 스크립트: ${src}`)
  }
  for (const [tag] of html.matchAll(/<link\b[^>]*>/gi)) {
    const href = /\bhref="([^"]*)"/i.exec(tag)?.[1]
    if (href !== undefined && /\brel="stylesheet"/i.test(tag) && FOREIGN.test(href)) problems.push(`다른 출처의 스타일시트: ${href}`)
  }
  const head = /<head\b[^>]*>([\s\S]*?)<\/head>/i.exec(html)?.[1] ?? ''
  const inline = [...head.matchAll(/<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)].map((match) => match[1])
  if (!inline.some((script) => script.includes(THEME_MARK))) problems.push('head 에 테마를 거는 스크립트가 없다')
  if (!inline.some((script) => script.includes(FRAME_MARK))) problems.push('head 에 폭 구간을 거는 스크립트가 없다')
  if (!inline.some((script) => script.includes(SIGNED_IN_MARK))) problems.push('head 에 로그인한 브라우저를 today 로 보내는 스크립트가 없다')
  return problems
}

/** HTML 한 장의 `<head>` 에 대표 주소나 `noindex` 가 있는지. 검색엔진은 본문의 대표 주소를 읽지 않는다 */
export function checkSearch(html) {
  const head = /<head\b[^>]*>([\s\S]*?)<\/head>/i.exec(html)?.[1] ?? ''
  const canonical = /<link\b[^>]*\brel="canonical"[^>]*>/i.test(head)
  const noindex = /<meta\b[^>]*\bname="robots"[^>]*\bcontent="[^"]*noindex/i.test(head)
  return canonical || noindex ? [] : ['head 에 대표 주소(canonical)도 noindex 도 없다']
}

/** 없는 주소의 HTML 에 Next 기본 404 가 섰는지. 사이트의 `not-found.tsx` 가 빠지면 Next 가 그 화면을 낸다 */
export function checkNotFound(html) {
  return html.includes('next-error-h1') ? ['없는 주소에 Next 기본 404 가 선다'] : []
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

/** 앱의 개발자 키 이름. core 의 `nexon/developer-keys.ts` 가 읽는 이름과 같다 */
const DEVELOPER_KEY_NAME = /^EXPO_PUBLIC_NEXON_API_KEY_\d+$/

/** 이 빌드에서 볼 수 있는 개발자 키 값. 셸 환경과 앱의 `.env` 에서 모은다. 빈 값은 키가 아니다 */
export function developerKeys(env, dotEnvText) {
  const fromFile = dotEnvText
    .split('\n')
    .map((line) => /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line))
    .filter((match) => match !== null && DEVELOPER_KEY_NAME.test(match[1]))
    .map((match) => match[2].replace(/^(['"])(.*)\1$/, '$2'))
  const fromEnv = Object.entries(env)
    .filter(([name]) => DEVELOPER_KEY_NAME.test(name))
    .map(([, value]) => value ?? '')
  return [...new Set([...fromFile, ...fromEnv])].filter((key) => key !== '')
}

/** 파일 한 장에 든 개발자 키. 값은 적지 않고 몇 번째 키인지만 적는다. 검사 기록에 키가 남으면 안 된다 */
export function checkSecrets(text, keys) {
  return keys.flatMap((key, index) => (text.includes(key) ? [`개발자 키 ${index + 1} 이 들어 있다`] : []))
}

function filesUnder(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? filesUnder(join(dir, entry.name)) : [join(dir, entry.name)],
  )
}

function main() {
  const out = join(import.meta.dirname, '..', 'out')
  const files = filesUnder(out)
  const dotEnv = join(import.meta.dirname, '..', '..', 'mobile', '.env')
  const keys = developerKeys(process.env, existsSync(dotEnv) ? readFileSync(dotEnv, 'utf8') : '')
  const problems = files.flatMap((file) => {
    const text = /\.(html|css|js|txt|json)$/.test(file) ? readFileSync(file, 'utf8') : ''
    const found = [
      ...(file.endsWith('.html') ? checkHtml(text, file.slice(out.length + 1, -'.html'.length)) : file.endsWith('.css') ? checkCss(text) : []),
      ...(file.endsWith('.html') ? checkSearch(text) : []),
      ...(file === join(out, '404.html') ? checkNotFound(text) : []),
      ...checkSecrets(text, keys),
    ]
    return found.map((problem) => `${file.slice(out.length + 1)}: ${problem}`)
  })
  if (problems.length > 0) {
    console.error(problems.join('\n'))
    process.exit(1)
  }
  console.log(
    `내보낸 파일 검사 통과: HTML ${files.filter((file) => file.endsWith('.html')).length} · CSS ${files.filter((file) => file.endsWith('.css')).length} · 찾아본 개발자 키 ${keys.length}`,
  )
}

if (basename(process.argv[1] ?? '') === 'check-export.mjs') main()

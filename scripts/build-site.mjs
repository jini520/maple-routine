// 안내 사이트(info.mapleroutine.store) 정적 빌드. 루트(mapleroutine.store)는 웹에 없는 주소를 같은 파일에서 낸다.
//
// 스토어가 요구하는 개인정보 처리방침·지원 URL을 서빙하는 것이 이 사이트의 존재 이유다.
// 앱(apps/mobile)과는 완전히 별개로 돌아가며 dist-site/ 로 나간다.
//
// **개인정보 처리방침은 저장소 루트의 PRIVACY.md 하나가 원본이다.** 웹용 사본을 따로 두면
// 법적 문서가 두 벌이 되어 서로 다른 내용을 말하게 되므로, 여기서 렌더링해서 쓴다.

import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { marked } from 'marked'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const SITE = join(ROOT, 'site')
const OUT = join(ROOT, 'dist-site')

const DOMAIN = 'info.mapleroutine.store'

/**
 * 출력 경로 → 마크다운 원본. `privacy` 만 저장소 루트를 가리킨다(단일 원본).
 * 첫 화면(`/`)은 없다. 앱 박스 nginx 가 info 의 `/` 를 웹 홈으로 301 한다.
 */
const PAGES = [
  { out: 'support/index.html', source: join(SITE, 'support.md') },
  { out: 'api-key/index.html', source: join(SITE, 'api-key.md') },
  { out: 'privacy/index.html', source: join(ROOT, 'PRIVACY.md') },
]

/**
 * 마크다운 상단의 HTML 주석에서 메타데이터를 읽는다.
 *
 * 프런트매터(`---`) 대신 주석을 쓰는 이유는 PRIVACY.md 때문이다. 그 파일은 GitHub에서도
 * 그대로 읽히는 문서라, 렌더링되지 않는 `---` 블록이 맨 위에 붙으면 안 된다. 주석은 양쪽에서
 * 조용하다.
 */
function extractMeta(markdown) {
  const match = markdown.match(/^<!--([\s\S]*?)-->/)
  if (match === null) {
    return { meta: {}, body: markdown }
  }

  const meta = {}
  for (const line of match[1].split('\n')) {
    const pair = line.match(/^\s*(title|description):\s*(.+?)\s*$/)
    if (pair !== null) {
      meta[pair[1]] = pair[2]
    }
  }
  return { meta, body: markdown.slice(match[0].length) }
}

/** 첫 `# 제목` 을 폴백 title 로 쓴다. PRIVACY.md 처럼 메타 주석이 없는 문서를 위해서다. */
function firstHeading(markdown) {
  return markdown.match(/^#\s+(.+)$/m)?.[1].trim() ?? '메이플 루틴'
}

/** 검색엔진에 알리는 대표 주소. nginx 가 `/privacy` 를 `/privacy/` 로 301 하므로 슬래시 붙은 쪽이다. */
function canonicalUrl(out) {
  return `https://${DOMAIN}/${out.replace(/index\.html$/, '')}`
}

function escapeHtml(text) {
  return text.replace(
    /[&<>"]/g,
    (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char],
  )
}

// 표는 좁은 화면에서 페이지 전체를 가로로 밀어버린다. 스스로 스크롤하는 상자로 감싼다.
function wrapTables(html) {
  return html.replace(/<table>[\s\S]*?<\/table>/g, (table) => `<div class="table-scroll">${table}</div>`)
}

async function build() {
  const template = await readFile(join(SITE, 'template.html'), 'utf8')

  await rm(OUT, { recursive: true, force: true })
  await mkdir(OUT, { recursive: true })

  for (const page of PAGES) {
    const raw = await readFile(page.source, 'utf8')
    const { meta, body } = extractMeta(raw)
    const title = meta.title ?? firstHeading(body)
    const description = meta.description ?? '메이플스토리 루틴 관리 앱, 메이플 루틴'

    const html = template
      .replaceAll('{{title}}', escapeHtml(title))
      .replaceAll('{{description}}', escapeHtml(description))
      .replaceAll('{{canonical}}', canonicalUrl(page.out))
      .replace('{{content}}', wrapTables(marked.parse(body)))

    const target = join(OUT, page.out)
    await mkdir(dirname(target), { recursive: true })
    await writeFile(target, html, 'utf8')
    console.log(`  ${page.out}  ←  ${page.source.replace(ROOT + '/', '')}`)
  }

  // 정적 자산 복사. 마크다운·템플릿은 소스라 내보내지 않는다.
  // 재귀 복사인 이유는 images/ 때문이다. readFile/writeFile 은 디렉터리에서 EISDIR 로 죽는다.
  for (const name of await readdir(SITE)) {
    if (name.endsWith('.md') || name === 'template.html') continue
    await cp(join(SITE, name), join(OUT, name), { recursive: true })
    console.log(`  ${name}`)
  }

  // CNAME 과 .nojekyll 은 **더 이상 안 만든다.** 둘 다 GitHub Pages 에게 하는 말이었고,
  // 이 사이트는 Oracle 의 nginx 가 서빙한다. nginx 는 도메인을 vhost 로 알고 Jekyll 을 안 돈다.
  // 남겨 두면 https://mapleroutine.store/CNAME 으로 열려서, 아무 뜻도 없는 파일이 공개된다.

  console.log(`\n사이트 빌드 완료 → dist-site/ (https://${DOMAIN})`)
}

await build()

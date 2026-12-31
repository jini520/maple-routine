// 내보낸 정적 파일 검사. 외부 스크립트가 없는지(브라우저 저장소의 로그인 정보를 다른 스크립트가 읽지 못하게), 테마 · 폭 구간 스크립트와
// 로그인 표시 스크립트가 본문보다 먼저 도는지, 앱의 개발자 키가 웹 번들에 들지 않았는지 본다.
import { AD_PATHS } from '../../src/features/ads/ad-placement'
import { AD_PAGES, checkCss, checkHtml, checkNotFound, checkSearch, checkSecrets, developerKeys } from '../check-export.mjs'

const SIGNED_IN = "<script>(function () { window.location.replace('/today'); })();</script>"
const FRAME = "<script>(function () { var root = document.documentElement; root.dataset.frame = 'wide'; })();</script>"
const THEME = `${SIGNED_IN}<script>(function () { var root = document.documentElement; root.dataset.theme = "dark"; })();</script>${FRAME}`
const page = (head, body = '<div>본문</div>') => `<!DOCTYPE html><html lang="ko"><head>${head}</head><body>${body}</body></html>`

describe('내보낸 HTML', () => {
  it('같은 출처의 파일만 부르고 테마 스크립트가 head 에 있으면 통과한다', () => {
    const html = page(
      `<link rel="stylesheet" href="/_next/static/chunks/a.css"/>${THEME}<script src="/_next/static/chunks/b.js" async=""></script>`,
    )
    expect(checkHtml(html)).toEqual([])
  })

  it('다른 출처의 스크립트 · 스타일시트를 잡는다', () => {
    const html = page(
      `${THEME}<script src="https://www.googletagmanager.com/gtag/js"></script><link rel="stylesheet" href="//cdn.example.com/a.css"/>`,
    )
    expect(checkHtml(html)).toEqual([
      '다른 출처의 스크립트: https://www.googletagmanager.com/gtag/js',
      '다른 출처의 스타일시트: //cdn.example.com/a.css',
    ])
  })

  it('본문 안에 둔 다른 출처의 스크립트도 잡는다', () => {
    const html = page(THEME, '<script src="https://ads.example.com/a.js"></script>')
    expect(checkHtml(html)).toEqual(['다른 출처의 스크립트: https://ads.example.com/a.js'])
  })

  it('테마 스크립트가 head 에 없으면 잡는다', () => {
    expect(checkHtml(page(`${SIGNED_IN}${FRAME}<script src="/_next/a.js"></script>`, THEME))).toEqual(['head 에 테마를 거는 스크립트가 없다'])
  })

  // 번들이 돈 뒤에 폭 구간을 걸면 첫 그림이 넓은 틀로 나왔다가 바뀐다
  it('폭 구간을 거는 스크립트가 head 에 없으면 잡는다', () => {
    const withoutFrame = THEME.slice(0, -FRAME.length)
    expect(checkHtml(page(withoutFrame, FRAME))).toEqual(['head 에 폭 구간을 거는 스크립트가 없다'])
  })

  it('로그인한 브라우저를 today 로 보내는 스크립트가 head 에 없으면 잡는다', () => {
    const themeOnly = THEME.slice(SIGNED_IN.length)
    expect(checkHtml(page(themeOnly, SIGNED_IN))).toEqual(['head 에 로그인한 브라우저를 today 로 보내는 스크립트가 없다'])
  })

  it('바깥으로 나가는 링크(a)는 부르는 파일이 아니라 통과한다', () => {
    expect(checkHtml(page(THEME, '<a href="https://github.com/jini520/maple-routine/issues">GitHub Issues</a>'))).toEqual([])
  })
})

describe('검색', () => {
  it('head 에 대표 주소가 있으면 통과한다', () => {
    expect(checkSearch(page('<link rel="canonical" href="https://mapleroutine.store/utility"/>'))).toEqual([])
  })

  it('검색에서 뺀 페이지는 대표 주소가 없어도 통과한다', () => {
    expect(checkSearch(page('<meta name="robots" content="noindex, nofollow"/>'))).toEqual([])
  })

  it('대표 주소도 noindex 도 없으면 잡는다', () => {
    expect(checkSearch(page(THEME))).toEqual(['head 에 대표 주소(canonical)도 noindex 도 없다'])
  })

  it('본문에 든 대표 주소는 검색엔진이 읽지 않아 잡는다', () => {
    expect(checkSearch(page(THEME, '<link rel="canonical" href="https://mapleroutine.store/"/>'))).toEqual([
      'head 에 대표 주소(canonical)도 noindex 도 없다',
    ])
  })
})

describe('없는 주소', () => {
  it('404 에 사이트의 없는 주소 페이지가 서면 통과한다', () => {
    expect(checkNotFound(page(THEME, '<main><div class="bg-panel"><p>페이지를 찾을 수 없습니다</p><a href="/">홈으로</a></div></main>'))).toEqual([])
  })

  it('Next 기본 404 가 서면 잡는다. 그 화면은 문서 바탕을 흰색으로 덮어 다크에서도 흰 바탕이 된다', () => {
    const fallback = '<style>body{color:#000;background:#fff;margin:0}</style><h1 class="next-error-h1">404</h1><h2>This page could not be found.</h2>'
    expect(checkNotFound(page(THEME, fallback))).toEqual(['없는 주소에 Next 기본 404 가 선다'])
  })
})

describe('광고 스크립트', () => {
  const AD_SCRIPT =
    '<script async="" src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-1234567890123456" crossorigin="anonymous"></script>'

  it('다른 출처 가운데 Google 광고 스크립트 하나는 허락한다', () => {
    expect(checkHtml(page(`${THEME}${AD_SCRIPT}`), 'today')).toEqual([])
  })

  it('광고 스크립트의 출처를 흉내 낸 다른 출처는 잡는다', () => {
    const html = page(`${THEME}<script src="https://pagead2.googlesyndication.com.example.com/pagead/js/adsbygoogle.js"></script>`)

    expect(checkHtml(html, 'today')).toEqual([
      '다른 출처의 스크립트: https://pagead2.googlesyndication.com.example.com/pagead/js/adsbygoogle.js',
    ])
  })

  // 넥슨 로그인에서 돌아오는 페이지는 주소에 로그인을 마무리하는 값이 실려 와, 광고 스크립트가 그 값을 읽을 수 있다. 404 는 오류 페이지라
  // AdSense 가 광고를 금지한다
  it('광고를 띄우는 페이지가 아닌 HTML 에 광고 스크립트가 있으면 잡는다', () => {
    expect(['auth/nexon', 'settings/app', '404', '_not-found'].map((name) => checkHtml(page(`${THEME}${AD_SCRIPT}`), name))).toEqual(
      Array(4).fill(['광고를 띄우지 않는 페이지에 광고 스크립트가 있다']),
    )
  })

  // 글 주소의 HTML 은 빌드할 때 받은 글마다 하나씩이다.
  it('공지 · 개발 노트 · FAQ 의 글 주소 HTML 은 광고를 띄우는 페이지다', () => {
    const names = ['settings/notices/notice-1', 'settings/release-notes/1.1.0', 'settings/faq/today', 'settings/notices/a/b']
    expect(names.map((name) => checkHtml(page(`${THEME}${AD_SCRIPT}`), name))).toEqual([[], [], [], ['광고를 띄우지 않는 페이지에 광고 스크립트가 있다']])
  })

  // 한쪽만 고치면 검사가 광고를 띄우는 페이지의 광고 스크립트를 잡거나, 띄우지 않는 페이지의 것을 놓친다
  it('광고를 띄우는 페이지가 웹의 광고 판정과 같다', () => {
    expect([...AD_PAGES].sort()).toEqual(AD_PATHS.map((path) => (path === '/' ? 'index' : path.slice(1))).sort())
  })
})

describe('내보낸 CSS', () => {
  it('글꼴과 그림을 같은 출처에서 부르면 통과한다', () => {
    expect(checkCss('@font-face{src:url(../media/a.woff2) format("woff2")}.x{background:url("/a.png")}')).toEqual([])
  })

  it('다른 출처의 글꼴 · 그림 · 가져오기를 잡는다', () => {
    expect(
      checkCss('@import url("https://fonts.googleapis.com/css2?family=Noto");@font-face{src:url(https://cdn.example.com/a.woff2)}'),
    ).toEqual([
      'CSS 가 다른 출처를 부른다: https://fonts.googleapis.com/css2?family=Noto',
      'CSS 가 다른 출처를 부른다: https://cdn.example.com/a.woff2',
    ])
  })
})

describe('개발자 키', () => {
  it('앱의 .env 와 셸 환경에서 개발자 키 이름의 값만 모으고, 빈 값과 겹친 값은 뺀다', () => {
    const dotEnv = ['EXPO_PUBLIC_NEXON_API_KEY_1="live_aaa"', 'EXPO_PUBLIC_NEXON_API_KEY_2=', 'EXPO_PUBLIC_ADMOB_ID=ca-app-pub'].join('\n')
    const env = { EXPO_PUBLIC_NEXON_API_KEY_1: 'live_aaa', EXPO_PUBLIC_NEXON_API_KEY_3: 'live_ccc', PATH: '/usr/bin' }

    expect(developerKeys(env, dotEnv)).toEqual(['live_aaa', 'live_ccc'])
  })

  it('번들에 든 키를 잡고, 검사 기록에는 키 값 대신 몇 번째 키인지만 적는다', () => {
    const bundle = 'var a="x";fetch(u,{headers:{"x-nxopen-api-key":"live_ccc"}})'

    const problems = checkSecrets(bundle, ['live_aaa', 'live_ccc'])

    expect(problems).toEqual(['개발자 키 2 이 들어 있다'])
    expect(problems.join('')).not.toContain('live_ccc')
  })
})

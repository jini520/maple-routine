// 내보낸 정적 파일 검사. 외부 스크립트가 없는지(브라우저 저장소의 로그인 정보를 다른 스크립트가 읽지 못하게), 테마 스크립트와
// 로그인 표시 스크립트가 본문보다 먼저 도는지, 앱의 개발자 키가 웹 번들에 들지 않았는지 본다.
import { checkCss, checkHtml, checkSecrets, developerKeys } from '../check-export.mjs'

const SIGNED_IN = "<script>(function () { window.location.replace('/today'); })();</script>"
const THEME = `${SIGNED_IN}<script>(function () { var root = document.documentElement; root.dataset.theme = "dark"; })();</script>`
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
    expect(checkHtml(page(`${SIGNED_IN}<script src="/_next/a.js"></script>`, THEME))).toEqual(['head 에 테마를 거는 스크립트가 없다'])
  })

  it('로그인한 브라우저를 today 로 보내는 스크립트가 head 에 없으면 잡는다', () => {
    const themeOnly = THEME.slice(SIGNED_IN.length)
    expect(checkHtml(page(themeOnly, SIGNED_IN))).toEqual(['head 에 로그인한 브라우저를 today 로 보내는 스크립트가 없다'])
  })

  it('바깥으로 나가는 링크(a)는 부르는 파일이 아니라 통과한다', () => {
    expect(checkHtml(page(THEME, '<a href="https://github.com/jini520/maple-routine/issues">GitHub Issues</a>'))).toEqual([])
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

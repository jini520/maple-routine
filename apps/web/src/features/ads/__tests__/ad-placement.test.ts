// 광고를 어느 페이지에 어떤 크기로 띄우는지. 로그인 마무리 값이 주소에 실리는 페이지 · 조작 화면 · 오류 페이지에는 광고를 띄우지 않고,
// 여백 광고는 창 폭에 들어가는 가장 큰 크기를 페이지를 열 때 한 번 고르는지 본다.
import { readdirSync } from 'node:fs'
import path from 'node:path'

import { AD_FREE_PATHS, AD_PATHS, adSizeAfter, endAdSlot, marginAdWidth, railWidthAfter, showsAds, showsMarginAds, topAdSlot } from '../ad-placement'

/** Windows 의 스크롤 막대 폭. 창 폭에서 이만큼 빠진 폭에 본문이 놓인다 */
const SCROLLBAR = 17

describe('광고를 띄우는 페이지', () => {
  it('넥슨 로그인에서 돌아오는 페이지와 설정에는 광고를 띄우지 않는다', () => {
    expect(showsAds('/auth/nexon')).toBe(false)
    expect(showsAds('/settings/app')).toBe(false)
  })

  it('그 밖의 페이지에는 띄운다. 더보기는 소식을 읽는 페이지라 띄운다', () => {
    expect(['/', '/today', '/boss', '/settings', '/utility/maspi', '/cashbook/trades'].filter((path) => !showsAds(path))).toEqual([])
  })

  // 글을 읽는 페이지라 더보기와 같다. 글 주소는 빌드할 때 받은 글마다 하나씩이라 주소의 모양으로 가린다.
  it('공지 · 개발 노트 · FAQ 의 목록 주소와 그 아래 글 주소에 띄운다', () => {
    const paths = ['/settings/notices', '/settings/notices/notice-1', '/settings/release-notes/1.1.0', '/settings/faq', '/settings/faq/today']
    expect(paths.filter((path) => !showsAds(path))).toEqual([])
    expect(['/settings/notices/notice-1/more', '/settings/faq/'].filter(showsAds)).toEqual([])
  })

  // 없는 주소는 같은 레이아웃의 404 페이지가 받는다. AdSense 는 오류 페이지의 광고를 금지한다
  it('적지 않은 주소에는 띄우지 않는다. 없는 주소의 404 페이지가 그렇다', () => {
    expect(['/_not-found', '/no-such-page', '/settings/apps', '/today/'].filter(showsAds)).toEqual([])
  })

  // 페이지를 새로 만들고 적지 않으면 그 페이지에 광고가 나오지 않는다
  it('웹의 페이지마다 광고를 띄우는 페이지와 띄우지 않는 페이지 가운데 한쪽에만 적혀 있다', () => {
    const app = path.join(__dirname, '..', '..', '..', 'app')
    const pages = readdirSync(app, { recursive: true, encoding: 'utf8' })
      .filter((file) => file === 'page.tsx' || file.endsWith(`${path.sep}page.tsx`))
      .map((file) => `/${path.dirname(file).split(path.sep).join('/')}`.replace(/\/\.$/, '/'))

    expect([...AD_PATHS, ...AD_FREE_PATHS].sort()).toEqual(pages.sort())
  })
})

describe('여백 광고', () => {
  it('파티 스케줄에는 띄우지 않는다. 보드의 넘기기 화살표가 본문 밖 16~56 에 서서 여백 광고와 겹친다', () => {
    expect(showsMarginAds('/appointments')).toBe(false)
    expect(showsMarginAds('/boss')).toBe(true)
  })

  it('본문 1200 과 양쪽의 24 · 광고 폭이 들어가는 가장 큰 크기를 고른다', () => {
    expect([1848, 1847, 1568, 1567, 1488, 1487].map(marginAdWidth)).toEqual([300, 160, 160, 120, 120, null])
  })

  it('1920 창은 300, 1600 · 1680 창은 160, 1536 창은 120 이고 1440 창에는 없다', () => {
    expect([1920, 1680, 1600, 1536, 1440].map((window) => marginAdWidth(window - SCROLLBAR))).toEqual([300, 160, 160, 120, null])
  })
})

describe('여백 광고 크기를 정하는 때', () => {
  it('창 폭을 아직 모르면 정하지 않는다', () => {
    expect(railWidthAfter(undefined, 0)).toBeUndefined()
  })

  it('창 폭을 처음 알면 그 폭에 들어가는 크기로 정한다', () => {
    expect(railWidthAfter(undefined, 1903)).toBe(300)
    expect(railWidthAfter(undefined, 1423)).toBeNull()
  })

  it('창을 줄여 들어가지 않게 되면 지우고, 작은 크기로 바꿔 새로 받지 않는다', () => {
    expect(railWidthAfter(300, 1663)).toBeNull()
  })

  // 창 크기를 바꿀 때마다 광고를 새로 받으면 사용자가 요청하지 않은 새로 고침이 된다
  it('창을 늘려도 크기를 키우거나 지운 광고를 다시 만들지 않는다', () => {
    expect(railWidthAfter(160, 1903)).toBe(160)
    expect(railWidthAfter(null, 1903)).toBeNull()
  })
})

describe('폭이 1024 보다 좁은 틀의 광고 자리', () => {
  it('좁음의 맨 위는 320×100, 본문 끝은 300×250 이다', () => {
    expect([topAdSlot('phone', 360), endAdSlot('phone', 599)]).toEqual([
      { width: 320, height: 100 },
      { width: 300, height: 250 },
    ])
  })

  // 본문 폭은 창 폭에서 양옆 24 를 뺀 폭이라 728 은 창 776 부터 들어간다
  it('중간은 728×90 이 본문 폭에 들어가면 그 크기, 아니면 468×60 이고 맨 위와 본문 끝이 같은 크기다', () => {
    const sizes = (width: number) => [topAdSlot('mid', width), endAdSlot('mid', width)].map((size) => size && `${size.width}×${size.height}`)

    expect([600, 775, 776, 1023].map(sizes)).toEqual([
      ['468×60', '468×60'],
      ['468×60', '468×60'],
      ['728×90', '728×90'],
      ['728×90', '728×90'],
    ])
  })

  it('넓음의 맨 위는 공지 줄 아래 970×90 이고 본문 끝 자리는 없다', () => {
    expect([topAdSlot('wide', 1024), endAdSlot('wide', 1024)]).toEqual([{ width: 970, height: 90 }, null])
  })
})

describe('맨 위 · 본문 끝 광고 크기를 정하는 때', () => {
  const LEADERBOARD = { width: 728, height: 90 }
  const BANNER = { width: 468, height: 60 }
  const PHONE = { width: 320, height: 100 }

  it('자리 크기를 모르면 정하지 않고, 처음 알면 그 자리 크기로 정한다', () => {
    expect(adSizeAfter(undefined, undefined)).toBeUndefined()
    expect(adSizeAfter(undefined, LEADERBOARD)).toEqual(LEADERBOARD)
    expect(adSizeAfter(undefined, null)).toBeNull()
  })

  it('창을 줄여 자리가 광고보다 작아지면 폭이든 높이든 지운다', () => {
    expect(adSizeAfter(LEADERBOARD, BANNER)).toBeNull()
    expect(adSizeAfter(PHONE, LEADERBOARD)).toBeNull()
    expect(adSizeAfter(BANNER, null)).toBeNull()
  })

  // 창 크기를 바꿀 때마다 광고를 새로 받으면 사용자가 요청하지 않은 새로 고침이 된다
  it('창을 늘려도 크기를 키우거나 지운 광고를 다시 만들지 않는다', () => {
    expect(adSizeAfter(BANNER, LEADERBOARD)).toEqual(BANNER)
    expect(adSizeAfter(null, LEADERBOARD)).toBeNull()
  })
})

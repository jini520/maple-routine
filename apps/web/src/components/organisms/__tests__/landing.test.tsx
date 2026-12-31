// 비로그인 홈의 머리와 소식 블록. 스토어 QR 이 가는 곳, 줄바꿈을 숨기는 폭에서 머리 설명의 낱말이 붙지 않는지, 칸마다 줄 수, 받는 중 · 빈 목록 ·
// 실패의 갈림, 페이지가 없는 공지를 누르면 어디로 가는지, 배너 넘기기를 막는 자리를 본다.
import { APP_STORE_QR_URL, APP_STORE_URL, PLAY_STORE_URL } from '@maple-routine/core/constants/links'
import type { Notice, NoticeKind } from '@maple-routine/core/types/notice'
import jsQR from 'jsqr'
import { renderToStaticMarkup } from 'react-dom/server'

import { LOADING_FEED, type KindFeed, type NoticeFeed } from '../../../features/notices/notice-feed'
import { BannerBlock } from '../LandingBanners'
import { LandingHero } from '../LandingHero'
import { LandingNotices } from '../LandingNotices'

const noop = () => {}

function notice(id: string, kind: NoticeKind, day: number, patch: Partial<Notice> = {}): Notice {
  return { id, kind, title: `제목 ${id}`, body: '', publishedAt: `2026-11-${String(day).padStart(2, '0')}T00:00:00.000Z`, ...patch }
}

function feedWith(patch: Partial<Record<NoticeKind, KindFeed>>): NoticeFeed {
  return { ...LOADING_FEED, ...patch }
}

/** 이름표가 `label` 인 칸 하나의 HTML */
function section(html: string, label: string): string {
  const start = html.indexOf(`<section aria-label="${label}"`)
  if (start < 0) throw new Error(`${label} 칸이 없다`)
  return html.slice(start, html.indexOf('</section>', start))
}

/** 이름표가 `label` 인 단추의 여는 태그 */
function buttonTag(html: string, label: string): string {
  const tag = new RegExp(`<button[^>]*aria-label="${label}"[^>]*>`).exec(html)?.[0]
  if (tag === undefined) throw new Error(`${label} 단추가 없다`)
  return tag
}

/**
 * 이름표가 `label` 인 QR 그림을 카메라처럼 읽은 글. 그림의 검은 칸(`M x y h w v1`)을 한 칸 4 픽셀로 칠하고 둘레에 흰 여백 네 칸을 둔다.
 * 여백이 없으면 QR 을 읽는 쪽이 칸 경계를 찾지 못한다.
 */
function scanQr(html: string, label: string): string | null {
  const svg = new RegExp(`<svg[^>]*aria-label="${label}"[^>]*>([^]*?)</svg>`).exec(html)
  if (svg === null) throw new Error(`${label} 그림이 없다`)
  const count = Number(/viewBox="0 0 (\d+) \d+"/.exec(svg[0])?.[1])
  const scale = 4
  const quiet = 4
  const side = (count + quiet * 2) * scale
  const pixels = new Uint8ClampedArray(side * side * 4).fill(255)
  for (const [, x, y, w] of svg[1].matchAll(/M(\d+)[ ,](\d+)\s*h(\d+)v1H\d+z/g)) {
    for (let cell = Number(x); cell < Number(x) + Number(w); cell += 1) {
      for (let dy = 0; dy < scale; dy += 1) {
        for (let dx = 0; dx < scale; dx += 1) {
          const at = (((Number(y) + quiet) * scale + dy) * side + (cell + quiet) * scale + dx) * 4
          pixels[at] = 0
          pixels[at + 1] = 0
          pixels[at + 2] = 0
        }
      }
    }
  }
  return jsQR(pixels, side, side)?.data ?? null
}

describe('LandingHero', () => {
  // PC 로 보는 사람은 휴대폰 카메라로 QR 을 찍어 앱을 받는다. 가운데 아이콘이 칸을 가려도 읽혀야 하고, 옆 배지와 같은 앱으로 가야 한다.
  it('스토어 QR 은 가운데 아이콘을 얹고도 그 스토어 주소로 읽힌다', () => {
    const html = renderToStaticMarkup(<LandingHero onSignInPress={noop} />)

    expect(html).toContain(`<a href="${APP_STORE_URL}" target="_blank" rel="noopener noreferrer" aria-label="App Store 에서 받기"`)
    expect(html).toContain(`<a href="${PLAY_STORE_URL}" target="_blank" rel="noopener noreferrer" aria-label="Google Play 에서 받기"`)
    expect(scanQr(html, 'App Store QR 코드')).toBe(APP_STORE_QR_URL)
    expect(scanQr(html, 'Google Play QR 코드')).toBe(PLAY_STORE_URL)
    expect(html.match(/<image[^>]*href="\/landing\/qr-app-icon\.webp"/g)).toHaveLength(2)
  })
  // 좁음 · 중간 폭은 설명의 줄바꿈을 숨기고 폭대로 흐르게 한다. 줄바꿈 자리에 띄어쓰기가 없으면 두 줄의 낱말이 붙는다.
  it('머리 설명의 줄바꿈을 숨겨도 두 줄의 낱말이 붙지 않는다', () => {
    const html = renderToStaticMarkup(<LandingHero onSignInPress={noop} />)
    const description = /<p class="mt-4[^"]*">(.*?)<\/p>/.exec(html)?.[1] ?? ''
    const [first, second] = description.split(/<br[^>]*>/)

    expect(second).toBeDefined()
    expect(description.replace(/<br[^>]*>/g, '')).toBe(`${first.trimEnd()} ${second.trimStart()}`)
  })
})

describe('LandingNotices', () => {
  // 홈은 소개 페이지라 소식이 늘어도 블록 높이가 같아야 한다. 나머지는 `전체` 의 목록 창이 보인다.
  it('칸마다 최근 글 세 줄까지만 그린다', () => {
    const app = [1, 2, 3, 4, 5].map((day) => notice(`a${day}`, 'app', day))
    const html = renderToStaticMarkup(<LandingNotices feed={feedWith({ app: { status: 'ready', notices: app } })} onOpenDetail={noop} onOpenList={noop} />)
    const column = section(html, 'NOTICE')

    expect(['a5', 'a4', 'a3'].every((id) => column.includes(`제목 ${id}`))).toBe(true)
    expect(column).not.toContain('제목 a2')
  })

  // 실패를 빈 목록으로 그리면 서버가 죽은 날 `아직 받은 … 없습니다` 가 선다.
  it('받는 중 · 빈 목록 · 실패의 글을 가른다', () => {
    const html = renderToStaticMarkup(
      <LandingNotices
        feed={feedWith({ app: { status: 'loading' }, game: { status: 'ready', notices: [] }, update: { status: 'failed' } })}
        onOpenDetail={noop}
        onOpenList={noop}
      />,
    )
    const loading = section(html, 'NOTICE')
    const empty = section(html, '공지 사항')
    const failed = section(html, '업데이트')

    expect(loading).toContain('aria-busy="true"')
    expect(loading).not.toContain('<p')
    expect(empty).toContain('아직 받은')
    expect(empty).not.toContain('불러오지 못했습니다')
    expect(failed).toContain('불러오지 못했습니다')
  })

  // 서버는 썬데이 밖의 넥슨 본문을 받지 않아 웹에 넥슨 상세가 없다. 구운 앱 공지가 글 주소로 가는 것은 `notice-links.test.tsx` 가 본다.
  it('페이지가 없는 앱 공지는 상세 창을 여는 단추, 넥슨 공지는 넥슨 페이지를 새 탭으로 여는 링크다', () => {
    const link = 'https://maplestory.nexon.com/News/Notice/1'
    const html = renderToStaticMarkup(
      <LandingNotices
        feed={feedWith({
          app: { status: 'ready', notices: [notice('app-1', 'app', 1)] },
          game: { status: 'ready', notices: [notice('game-1', 'game', 1, { link })] },
        })}
        onOpenDetail={noop}
        onOpenList={noop}
      />,
    )

    expect(section(html, 'NOTICE')).toMatch(/<button[^>]*>[^]*제목 app-1/)
    expect(section(html, '공지 사항')).toMatch(new RegExp(`<a href="${link}" target="_blank" rel="noopener noreferrer"`))
  })
})

describe('BannerBlock', () => {
  function render(notices: readonly Notice[]): string {
    return renderToStaticMarkup(
      <BannerBlock kind="event" widthClass="w-[482px]" feed={{ status: 'ready', notices }} onOpenDetail={noop} onOpenList={noop} />,
    )
  }

  it('첫 장에서는 이전을 막고, 다음 장이 있으면 다음을 연다', () => {
    const html = render([notice('event-1', 'event', 2), notice('event-2', 'event', 1)])

    expect(buttonTag(html, '이전 배너')).toContain('disabled')
    expect(buttonTag(html, '다음 배너')).not.toContain('disabled')
  })

  it('한 장뿐이면 첫 장이 끝 장이라 둘 다 막는다', () => {
    const html = render([notice('event-1', 'event', 1)])

    expect(buttonTag(html, '이전 배너')).toContain('disabled')
    expect(buttonTag(html, '다음 배너')).toContain('disabled')
  })
})

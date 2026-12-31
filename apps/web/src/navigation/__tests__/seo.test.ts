import { RELEASE_NOTES } from '@maple-routine/core/constants/release-notes'

import sitemap from '../../app/sitemap'
import { INDEXED_PATHS, SITE_ORIGIN, homeMetadata, pageMetadata } from '../seo'

jest.mock('../../features/posts/post-sources', () => ({
  noticePosts: async () => [{ id: 'notice-1', kind: 'app', title: '공지', body: '', publishedAt: '2026-12-26T00:00:00.000Z' }],
  faqPosts: async () => [{ key: 'today', title: 'today', items: [] }],
}))

describe('페이지 정보', () => {
  it('로그인해야 쓰는 페이지와 넥슨 로그인에서 돌아오는 주소만 검색에서 뺀다', () => {
    for (const path of ['/today', '/settings/app', '/cashbook/trades', '/boss/manage', '/auth/nexon']) {
      expect(pageMetadata(path, '제목').robots).toEqual({ index: false, follow: false })
    }
    for (const path of ['/utility', '/utility/maspi', '/settings']) {
      expect(pageMetadata(path, '제목').robots).toBeUndefined()
    }
  })

  it('모든 페이지에 대표 주소와 공유 미리보기 그림이 있다', () => {
    for (const path of ['/today', '/utility/item-split']) {
      const metadata = pageMetadata(path, '제목')
      expect(metadata.alternates?.canonical).toBe(path)
      expect(metadata.openGraph?.url).toBe(path)
      expect(metadata.openGraph?.images).toEqual([expect.objectContaining({ url: '/og.png', width: 1200, height: 630 })])
    }
  })

  it('설명은 검색 결과와 공유 미리보기에 함께 실리고, 공유 미리보기 제목에는 사이트 이름이 붙는다', () => {
    const metadata = pageMetadata('/utility/maspi', 'MASPI', '드롭 아이템 시세와 MASPI 지수를 매일 확인해요')
    expect(metadata.title).toBe('MASPI')
    expect(metadata.description).toBe('드롭 아이템 시세와 MASPI 지수를 매일 확인해요')
    expect(metadata.openGraph).toEqual(
      expect.objectContaining({ title: 'MASPI · 메이플 루틴', description: '드롭 아이템 시세와 MASPI 지수를 매일 확인해요' }),
    )
  })

  it('홈은 사이트 이름을 붙이지 않은 제목과 스토어 배너, 대표 주소 / 를 갖는다', () => {
    const metadata = homeMetadata()
    expect(metadata.title).toEqual({ absolute: expect.stringContaining('메이플루틴') })
    expect(metadata.itunes).toEqual({ appId: '6797579391' })
    expect(metadata.alternates?.canonical).toBe('/')
    expect(metadata.robots).toBeUndefined()
  })
})

describe('사이트맵', () => {
  it('검색에 내보내는 주소를 대표 주소로 적는다', async () => {
    const urls = (await sitemap()).map((entry) => entry.url)
    expect(urls.filter((url) => INDEXED_PATHS.some((path) => url === `${SITE_ORIGIN}${path}`))).toHaveLength(INDEXED_PATHS.length)
    expect(urls).toContain(`${SITE_ORIGIN}/`)
    expect(urls).toContain(`${SITE_ORIGIN}/utility/maspi`)
    expect(urls.every((url) => url.startsWith('https://mapleroutine.store/'))).toBe(true)
  })

  // 목록 주소는 넓은 폭에서 가장 최근 글을 펴서 대표 주소가 그 글이다. 사이트맵에 적으면 대표 주소가 다른 주소를 알리게 된다.
  it('공지 · 개발 노트 · FAQ 는 글 주소를 모두 적고 목록 주소는 적지 않는다', async () => {
    const urls = (await sitemap()).map((entry) => entry.url)
    expect(urls).toEqual(
      expect.arrayContaining([
        `${SITE_ORIGIN}/settings/notices/notice-1`,
        ...RELEASE_NOTES.map(({ version }) => `${SITE_ORIGIN}/settings/release-notes/${version}`),
        `${SITE_ORIGIN}/settings/faq/today`,
      ]),
    )
    expect(urls.filter((url) => ['/settings/notices', '/settings/release-notes', '/settings/faq'].some((path) => url === `${SITE_ORIGIN}${path}`))).toEqual([])
  })
})

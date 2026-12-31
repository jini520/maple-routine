// 웹의 공지 고르기. 빈 목록과 실패를 가르는 것, 넥슨 공지를 넥슨 페이지로 보내는 것, 끝난 이벤트를 빼는 것을 본다.
import type { Notice, NoticeLookup } from '@maple-routine/core/types/notice'

import { detailBody, groupNoticeBlocks } from '../notice-detail'
import { kindFeedOf, latestNotices, ongoingBanners } from '../notice-feed'
import { CLOSED_NOTICE_MODAL, openedDetail, withDetailLookup } from '../notice-modal'
import { noticeOpenTarget } from '../notice-open'

function notice(patch: Partial<Notice> & Pick<Notice, 'id'>): Notice {
  return { kind: 'app', title: '제목', body: '', publishedAt: '2026-11-20T00:00:00.000Z', ...patch }
}

describe('kindFeedOf', () => {
  // 실패를 빈 목록으로 읽으면 서버가 죽은 날 `아직 받은 공지가 없습니다` 가 선다.
  it('실패와 빈 목록을 가른다', () => {
    expect(kindFeedOf(null)).toEqual({ status: 'failed' })
    expect(kindFeedOf([])).toEqual({ status: 'ready', notices: [] })
  })
})

describe('latestNotices', () => {
  it('서버가 준 차례에 기대지 않고 최근 발행순으로 앞의 몇 개만 낸다', () => {
    const notices = [
      notice({ id: 'old', publishedAt: '2026-11-01T00:00:00.000Z' }),
      notice({ id: 'broken', publishedAt: '날짜 아님' }),
      notice({ id: 'new', publishedAt: '2026-11-30T00:00:00.000Z' }),
      notice({ id: 'mid', publishedAt: '2026-11-15T00:00:00.000Z' }),
    ]

    expect(latestNotices(notices, 3).map((n) => n.id)).toEqual(['new', 'mid', 'old'])
  })
})

describe('ongoingBanners', () => {
  const now = new Date('2026-12-01T04:00:00.000Z').getTime()

  // 서버에 남은 옛 이벤트가 `진행 중인 이벤트` 칸에 서지 않아야 한다.
  it('끝난 이벤트를 빼고, 기간이 없는 캐시샵 상시 판매는 남긴다', () => {
    const notices = [
      notice({ id: 'ended', kind: 'event', endsAt: '2026-11-22T14:59:00.000Z' }),
      notice({ id: 'running', kind: 'event', endsAt: '2026-12-16T14:59:00.000Z' }),
      notice({ id: 'always', kind: 'cashshop' }),
    ]

    expect(ongoingBanners(notices, now).map((n) => n.id)).toEqual(['running', 'always'])
  })
})

describe('noticeOpenTarget', () => {
  // 빌드할 때 구운 공지만 페이지가 있다. 마지막 배포 뒤에 올라온 공지는 창으로 본다.
  it('앱 공지는 링크가 있어도 구운 공지면 그 페이지로, 아니면 상세 창을 연다', () => {
    const app = notice({ id: 'a', link: 'https://x.test' })

    expect(noticeOpenTarget(app, new Set(['a']))).toEqual({ kind: 'page', href: '/settings/notices/a' })
    expect(noticeOpenTarget(app, new Set())).toEqual({ kind: 'detail' })
  })

  // 서버는 썬데이 밖의 넥슨 본문을 받지 않아 웹에 넥슨 상세가 없다.
  it('넥슨 공지는 넥슨 페이지를 연다', () => {
    const game = notice({ id: 'g', kind: 'game', link: 'https://maplestory.nexon.com/News/Notice/1' })

    expect(noticeOpenTarget(game, new Set(['g']))).toEqual({ kind: 'external', href: 'https://maplestory.nexon.com/News/Notice/1' })
  })

  // 서버가 준 주소를 링크에 그대로 넣으므로 스크립트 주소는 누를 수 없어야 한다.
  it('웹 주소가 아니거나 주소가 없는 넥슨 공지는 열 곳이 없다', () => {
    expect(noticeOpenTarget(notice({ id: 'g', kind: 'game', link: 'javascript:alert(1)' }), new Set())).toEqual({ kind: 'none' })
    expect(noticeOpenTarget(notice({ id: 'u', kind: 'update' }), new Set())).toEqual({ kind: 'none' })
  })
})

describe('detailBody', () => {
  it('받은 본문 블록을 그린다', () => {
    const found = notice({ id: 'a', blocks: [{ type: 'text', text: '본문' }] })

    expect(detailBody('', { status: 'found', notice: found })).toEqual({ kind: 'blocks', blocks: found.blocks })
  })

  // 받는 동안과 받지 못했을 때 빈 창 대신 목록의 평문을 그린다.
  it('받는 중이거나 실패했으면 목록의 평문을, 그것도 없으면 안내를 그린다', () => {
    expect(detailBody('미리보기', { status: 'loading' })).toEqual({ kind: 'text', text: '미리보기' })
    expect(detailBody('미리보기', { status: 'failed' })).toEqual({ kind: 'text', text: '미리보기' })
    expect(detailBody('', { status: 'loading' })).toEqual({ kind: 'message', text: '본문을 받는 중이에요' })
    expect(detailBody('', { status: 'failed' })).toEqual({ kind: 'message', text: '본문을 받지 못했습니다' })
  })

  // 지운 공지의 평문을 그리면 없는 공지가 있는 것처럼 보인다.
  it('서버가 없다고 하면 평문이 있어도 없다고 적는다', () => {
    expect(detailBody('미리보기', { status: 'missing' })).toEqual({ kind: 'message', text: '공지를 찾을 수 없습니다' })
  })
})

describe('groupNoticeBlocks', () => {
  it('이어진 그림을 두 장씩 한 줄로 묶고, 글이 끼면 거기서 끊는다', () => {
    const rows = groupNoticeBlocks([
      { type: 'image', src: 'a' },
      { type: 'image', src: 'b' },
      { type: 'image', src: 'c' },
      { type: 'text', text: '글' },
      { type: 'image', src: 'd' },
    ])

    expect(rows).toEqual([
      { kind: 'images', srcs: ['a', 'b'] },
      { kind: 'images', srcs: ['c'] },
      { kind: 'block', block: { type: 'text', text: '글' } },
      { kind: 'images', srcs: ['d'] },
    ])
  })
})

describe('withDetailLookup', () => {
  const first = notice({ id: 'first', body: '목록의 평문' })
  const found: NoticeLookup = { status: 'found', notice: { ...first, blocks: [{ type: 'text', text: '본문' }] } }

  it('그 공지의 상세 창이 열려 있으면 받은 본문을 넣는다', () => {
    expect(withDetailLookup(openedDetail(first), 'first', found)).toEqual({ kind: 'detail', notice: first, lookup: found })
  })

  // 본문을 받는 사이에 다른 공지를 열었는데 늦게 온 본문이 그 창을 덮으면 제목과 본문이 다른 공지가 된다.
  it('다른 공지를 열었거나 창을 닫았으면 늦게 온 본문을 버린다', () => {
    const second = openedDetail(notice({ id: 'second' }))

    expect(withDetailLookup(second, 'first', found)).toBe(second)
    expect(withDetailLookup(CLOSED_NOTICE_MODAL, 'first', found)).toBe(CLOSED_NOTICE_MODAL)
  })
})

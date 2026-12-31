// 공지 · 자주 묻는 질문 페이지에 굽는 글을 받아 둔 파일에서 읽는 일. 계약을 어긴 값이 있으면 빈 목록이 아니라 오류로 빌드를 멈추는지 본다.
// 배포가 `--delete` 로 올려서, 글 없이 구운 웹을 올리면 운영의 글 페이지가 지워지기 때문이다. 서버에서 받는 일은 `fetch-posts.test.mjs` 가 본다.
import { postsOf } from '../post-sources'

const FAQS = {
  updatedAt: '2026-12-26T00:00:00.000Z',
  faqSheets: [
    { id: 's1', key: 'today', title: 'today' },
    { id: 's2', key: 'settings-notices', title: '비어 있는 묶음' },
    { id: 's3', key: 'boss', title: '보스 스케줄러' },
    { id: 's4', key: 'server-only', title: '앱에 없는 묶음' },
  ],
  faqItems: [
    { sheetId: 's4', question: '앱에 없는 질문', answer: '앱에 없는 답' },
    { sheetId: 's3', question: '보스 질문', answer: '보스 답' },
    { sheetId: 's1', question: 'today 질문', answer: 'today 답\n\n둘째 문단' },
  ],
}

function notice(id: string, patch: Record<string, unknown> = {}) {
  return { id, kind: 'app', title: `${id} 제목`, body: `${id} 본문`, publishedAt: '2026-12-26T00:00:00.000Z', ...patch }
}

describe('공지', () => {
  it('받아 둔 차례(최근순) 그대로 본문 블록까지 읽는다', () => {
    const posts = postsOf({ notices: [notice('b', { blocks: [{ type: 'text', text: 'b 블록' }] }), notice('a')], faqs: FAQS })

    expect(posts.notices.map((post) => [post.id, post.blocks])).toEqual([
      ['b', [{ type: 'text', text: 'b 블록' }]],
      ['a', undefined],
    ])
  })

  it('계약을 어긴 공지가 하나라도 있거나 공지가 없으면 빌드를 멈춘다', () => {
    expect(() => postsOf({ notices: [notice('a'), { id: 'b' }], faqs: FAQS })).toThrow()
    expect(() => postsOf({ faqs: FAQS })).toThrow()
  })
})

describe('자주 묻는 질문', () => {
  // 앱의 key 목록에 없는 묶음은 앱이 쓰지 않는 묶음이다. 웹 페이지에도 두지 않는다.
  it('앱이 쓰는 묶음 가운데 문항이 있는 것만 서버 표의 차례로 두고, 답은 문단으로 나눈다', () => {
    expect(postsOf({ notices: [], faqs: FAQS }).faqs).toEqual([
      {
        key: 'today',
        title: 'today',
        items: [{ question: 'today 질문', answer: [{ kind: 'paragraph', text: 'today 답' }, { kind: 'paragraph', text: '둘째 문단' }] }],
      },
      { key: 'boss', title: '보스 스케줄러', items: [{ question: '보스 질문', answer: [{ kind: 'paragraph', text: '보스 답' }] }] },
    ])
  })

  it('FAQ 표가 없거나 계약을 어기면 빌드를 멈춘다', () => {
    expect(() => postsOf({ notices: [] })).toThrow()
    expect(() => postsOf({ notices: [], faqs: { ...FAQS, faqItems: [{ sheetId: 'none', question: '질문', answer: '답' }] } })).toThrow()
  })
})

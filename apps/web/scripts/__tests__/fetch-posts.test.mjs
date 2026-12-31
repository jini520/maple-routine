// 빌드 앞에서 공지 · 자주 묻는 질문을 서버에서 한 번 받는 일. 받는 주소와 차례, 받지 못하면 실패로 빌드를 멈추는지 본다.
import { API_BASE_URL as CORE_API_BASE_URL } from '../../../../packages/core/server/base-url'
import { API_BASE_URL, fetchPosts } from '../fetch-posts.mjs'

/** 주소마다 정한 답을 주는 서버. 받은 주소를 차례로 남긴다 */
function server(routes) {
  const asked = []
  const fetchImpl = async (url) => {
    const path = url.slice(API_BASE_URL.length)
    asked.push(path)
    const [status, body] = routes[path] ?? [404, null]
    return { status, json: async () => body }
  }
  return { asked, fetchImpl }
}

const LIST = '/notices?limit=100&kind=app'
const FAQS = { updatedAt: '2026-12-26T00:00:00.000Z', faqSheets: [], faqItems: [] }

it('서버 주소가 core 와 같다', () => {
  expect(API_BASE_URL).toBe(CORE_API_BASE_URL)
})

it('최근 앱 공지 100건의 목록을 받고, 글마다 본문을 차례로 받은 뒤 게임 데이터의 FAQ 표를 받는다', async () => {
  const { asked, fetchImpl } = server({
    [LIST]: [200, { items: [{ id: 'b' }, { id: 'a' }] }],
    '/notices/b': [200, { id: 'b', body: 'b 본문' }],
    '/notices/a': [200, { id: 'a', body: 'a 본문' }],
    '/game-data': [200, { faqs: FAQS, bosses: {} }],
  })

  expect(await fetchPosts(fetchImpl)).toEqual({ notices: [{ id: 'b', body: 'b 본문' }, { id: 'a', body: 'a 본문' }], faqs: FAQS })
  expect(asked).toEqual([LIST, '/notices/b', '/notices/a', '/game-data'])
})

// 목록을 받은 뒤 운영자가 지운 공지다. 그 글은 구울 것이 없다.
it('본문이 없다는(404) 공지는 뺀다', async () => {
  const { fetchImpl } = server({
    [LIST]: [200, { items: [{ id: 'b' }, { id: 'a' }] }],
    '/notices/b': [200, { id: 'b' }],
    '/game-data': [200, { faqs: FAQS }],
  })

  expect((await fetchPosts(fetchImpl)).notices).toEqual([{ id: 'b' }])
})

it('목록 · 본문 · 게임 데이터 가운데 하나라도 받지 못하면 빌드를 멈춘다', async () => {
  const ok = { [LIST]: [200, { items: [{ id: 'a' }] }], '/notices/a': [200, { id: 'a' }], '/game-data': [200, { faqs: FAQS }] }

  await expect(fetchPosts(server({ ...ok, [LIST]: [503, null] }).fetchImpl)).rejects.toThrow('앱 공지 목록')
  await expect(fetchPosts(server({ ...ok, '/notices/a': [503, null] }).fetchImpl)).rejects.toThrow('공지 a')
  await expect(fetchPosts(server({ ...ok, '/game-data': [200, { bosses: {} }] }).fetchImpl)).rejects.toThrow('자주 묻는 질문')
})

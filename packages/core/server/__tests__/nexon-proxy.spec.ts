// 웹의 로그인 사용자는 서버가 서버의 키로 넥슨을 대신 부른다. 주소는 nginx 접근 기록에 남으므로 ocid 는 몸체에만 싣는다.
import { requestNexonViaServer } from '../nexon-proxy'

beforeEach(() => {
  jest.restoreAllMocks()
})

it('세션을 Bearer 로, 부를 경로를 몸체로 보내고 ocid 를 주소에 싣지 않는다', async () => {
  const answer = { ok: true, status: 200 } as Response
  const fetcher = jest.spyOn(global, 'fetch').mockResolvedValue(answer)
  const path = '/maplestory/v1/character/basic?ocid=a1b2c3d4&date=2026-11-30'
  const signal = new AbortController().signal

  await expect(requestNexonViaServer('세션', path, signal)).resolves.toBe(answer)

  const [url, init] = fetcher.mock.calls[0] as [string, RequestInit]
  expect(url).toBe('https://api.mapleroutine.store/v1/nexon/request')
  expect(url).not.toContain('a1b2c3d4')
  expect(init).toMatchObject({ method: 'POST', signal })
  expect((init.headers as Record<string, string>).Authorization).toBe('Bearer 세션')
  expect(JSON.parse(init.body as string)).toEqual({ path })
})

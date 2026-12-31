// 공지 · 자주 묻는 질문 페이지에 굽는 글을 서버에서 한 번 받아 `.posts/posts.json` 에 적는다. `pnpm build` 와 `pnpm dev` 가 Next 보다 먼저
// 돌리고, 페이지 · 레이아웃 · 사이트맵은 `src/features/posts/post-sources.ts` 로 이 파일을 읽는다.
//
// 페이지마다 서버를 부르지 않는 이유: Next 는 페이지를 작업 프로세스 여럿으로 나눠 구워서, 프로세스마다 같은 글을 따로 받는다. 그러면
// 운영 nginx 의 공지 API 제한(IP 마다 초당 10, 몰림 20)을 넘어 503 을 받는다.
//
// 받지 못하면 실패로 끝내 빌드를 멈춘다. `pnpm deploy:web` 은 `--delete` 로 올려서, 글 없이 구운 웹을 올리면 운영의 글 페이지가 지워진다.
// 받은 값의 계약은 읽는 쪽이 core 의 검사로 본다.
import { mkdirSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'

/** 서버 API 주소. core `server/base-url.ts` 의 `API_BASE_URL` 과 같아야 한다 */
export const API_BASE_URL = 'https://api.mapleroutine.store/v1'

/** 굽는 앱 공지 수. 서버가 한 번에 주는 가장 많은 수이고, 목록에는 다음 쪽이 없다 */
const NOTICE_LIMIT = 100

/** 요청 하나를 기다리는 시간 */
const TIMEOUT_MS = 15_000

/** 주소 하나의 상태 코드와 JSON 몸 */
async function getJson(fetchImpl, path) {
  const response = await fetchImpl(`${API_BASE_URL}${path}`, { signal: AbortSignal.timeout(TIMEOUT_MS) })
  return { status: response.status, body: response.status === 200 ? await response.json() : null }
}

/**
 * 최근 앱 공지 100건의 본문과 게임 데이터의 `faqs` 표. 공지는 목록의 차례(최근순)이고, 목록을 받은 뒤 지운 공지(404)는 뺀다. 본문은 하나씩
 * 차례로 받는다. 한 번에 몰아 부르면 그 제한에 걸린다.
 *
 * @param fetchImpl 시험이 서버 대신 넣는 `fetch`
 */
export async function fetchPosts(fetchImpl = fetch) {
  const list = await getJson(fetchImpl, `/notices?limit=${NOTICE_LIMIT}&kind=app`)
  if (list.status !== 200 || !Array.isArray(list.body?.items)) throw new Error(`앱 공지 목록을 받지 못했습니다(${list.status})`)
  const notices = []
  for (const item of list.body.items) {
    const detail = await getJson(fetchImpl, `/notices/${encodeURIComponent(String(item?.id))}`)
    if (detail.status === 404) continue
    if (detail.status !== 200) throw new Error(`공지 ${item?.id} 의 본문을 받지 못했습니다(${detail.status})`)
    notices.push(detail.body)
  }
  const gameData = await getJson(fetchImpl, '/game-data')
  if (gameData.status !== 200 || gameData.body?.faqs === undefined) throw new Error(`자주 묻는 질문 표를 받지 못했습니다(${gameData.status})`)
  return { notices, faqs: gameData.body.faqs }
}

async function main() {
  const posts = await fetchPosts()
  const dir = join(import.meta.dirname, '..', '.posts')
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'posts.json'), JSON.stringify(posts))
  console.log(`공지 · 자주 묻는 질문 받음: 공지 ${posts.notices.length}`)
}

if (basename(process.argv[1] ?? '') === 'fetch-posts.mjs') {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error)
    process.exit(1)
  })
}

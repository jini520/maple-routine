/**
 * 앱을 켠 공지 알림. OS 의 API 는 켤 때의 알림을 한 번만 답하므로 진입점과 `useNoticeDelivery` 가 모두 여기를 거친다.
 */
import { getInitialPushNotification } from '../../native/push'
import { parseNotice } from './receive'

/** 읽는 중이거나 아직 꺼내지 않은 공지. 빈 답은 들고 있지 않는다. 안드로이드는 화면이 붙기 전에 물으면 비어 있다고 답한다 */
let opening: Promise<string | null> | null = null

async function ask(): Promise<string | null> {
  const data = await getInitialPushNotification().catch(() => null)
  const id = data === null ? null : (parseNotice(data)?.id ?? null)
  if (id === null) opening = null
  return id
}

/**
 * 앱을 켠 공지의 id. 꺼내지 않고 보기만 한다. 공지 알림으로 켜지 않았으면 `null`.
 *
 * @example const openedByNotice = (await readOpeningNotice()) !== null
 */
export function readOpeningNotice(): Promise<string | null> {
  opening ??= ask()
  return opening
}

/**
 * 앱을 켠 공지의 id 를 꺼낸다. 화면이 다시 서도 같은 공지를 또 열지 않게 한 번만 준다.
 *
 * @example void takeOpeningNotice().then((id) => id !== null && openDetail(id))
 */
export async function takeOpeningNotice(): Promise<string | null> {
  const id = await readOpeningNotice()
  opening = null
  return id
}

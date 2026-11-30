/** 옛 설치본이 남긴 today 공유 컨텐츠 위젯의 메이플 ID. 고른 메이플 ID 는 메모리에만 두므로 지우기만 한다. */
import { preferences } from './ports'
import { STORAGE_KEYS } from './keys'

export async function removeTodaySharedMapleId(): Promise<void> {
  await preferences.remove(STORAGE_KEYS.todaySharedMapleId)
}

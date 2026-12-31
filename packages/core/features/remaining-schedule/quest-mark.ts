/**
 * 남은 스케줄 퀘스트 한 줄을 아이콘으로 그릴지 글자로 그릴지. 앱과 웹의 남은 스케줄이 같은 분기를 부른다.
 *
 * 그림이 없는 퀘스트를 빈 상자로 그리면 무엇을 끝냈는지 알 수 없어 이름 글자로 그린다. 지하 수로는 점수에 상한이 없어
 * 끝냈는지보다 몇 점인지가 볼 값이라 그림이 있어도 글자와 점수다.
 */
import type { ImageCrop } from '../../lib/image-crop'
import { GUILD_UNDERGROUND_WATERWAY_KEY } from '../../lib/scheduler/content-kinds'
import type { ImageAssetRef } from '../../types/image-asset'
import { contentIconOf } from '../content-scheduler/content-art'
import { scoreLabelOf } from '../content-scheduler/content-status'
import type { ChecklistQuest } from './remaining-schedule'

export type QuestMark =
  | { readonly kind: 'icon'; readonly image: ImageAssetRef; readonly crop: ImageCrop }
  | {
      readonly kind: 'text'
      /** `[길드]` 를 뗀 이름 */
      readonly label: string
      /** `52480점` 꼴. 지하 수로가 아니면 `null` */
      readonly score: string | null
    }

/** 사용자가 부르는 이름. 표 이름 `[길드] 지하 수로` 는 좁은 줄에 길다 */
const WATERWAY_LABEL = '지하수로'
/** 길드 컨텐츠의 표 이름 앞에 붙은 말. 이름표가 좁아 뗀다 */
const GUILD_PREFIX = /^\[길드\]\s*/

/**
 * 퀘스트 한 줄의 표시. 지하 수로 · 그림 없는 퀘스트는 글자, 그 밖은 지역 아이콘.
 *
 * @example const mark = questMarkOf(quest) // mark.kind === 'text' 이면 아이콘 상자 없이 글자
 */
export function questMarkOf(quest: ChecklistQuest): QuestMark {
  if (quest.contentKey === GUILD_UNDERGROUND_WATERWAY_KEY) {
    return { kind: 'text', label: WATERWAY_LABEL, score: scoreLabelOf(quest.score ?? 0) }
  }
  const icon = contentIconOf(quest.contentKey)
  if (icon.image === null) return { kind: 'text', label: quest.name.replace(GUILD_PREFIX, ''), score: null }
  return { kind: 'icon', image: icon.image, crop: icon.crop }
}

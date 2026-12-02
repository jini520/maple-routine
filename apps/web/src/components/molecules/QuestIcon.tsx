import { contentIconOf } from '@maple-routine/core/features/content-scheduler/content-art'
import { CropImage } from '../atoms/CropImage'

/**
 * 퀘스트 줄 앞의 지역 아이콘. 모서리 4 이고 끝낸 퀘스트는 흐리게 둔다.
 *
 * @example <QuestIcon contentKey={quest.contentKey} size={20} faded={quest.done} />
 */
export function QuestIcon({
  contentKey,
  size,
  label,
  faded = false,
}: {
  readonly contentKey: string | null
  readonly size: number
  /** 읽어 줄 이름. 옆에 이름 글자가 있으면 주지 않는다 */
  readonly label?: string
  readonly faded?: boolean
}) {
  const icon = contentIconOf(contentKey)
  return <CropImage image={icon.image} crop={icon.crop} size={size} label={label} className={`rounded-[4px] bg-panel ${faded ? 'opacity-45' : ''}`} />
}

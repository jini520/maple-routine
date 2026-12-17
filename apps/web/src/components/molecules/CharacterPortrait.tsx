import { SegmentedRing } from '../atoms/SegmentedRing'
import { CharacterFace } from './CharacterFace'

/** 링 안쪽 원의 여백. 링 두께와 칸 사이를 띄운 자리다. 앱 `PORTRAIT_COMPACT` 를 44 상자에 맞춘 값이다 */
const FACE_INSET = 3.38
const BOX = 44

/**
 * 보스 수입 캐릭터 초상. 처치 한도만큼 쪼갠 링 안의 원에 얼굴이 들어간다. 앱의 `CharacterPortrait`(compact)와 같다. 얼굴은 오른쪽을 본다.
 *
 * @example <CharacterPortrait imageUrl={group.imageUrl} name="아델" unavailable={false} clears={facts.clears} />
 */
export function CharacterPortrait({
  imageUrl,
  name,
  unavailable,
  clears,
}: {
  readonly imageUrl: string | null
  readonly name: string
  readonly unavailable: boolean
  readonly clears: { readonly cleared: number; readonly total: number; readonly label: string }
}) {
  return (
    <span className="relative block shrink-0" style={{ width: BOX, height: BOX }}>
      <SegmentedRing cleared={clears.cleared} total={clears.total} label={clears.label} />
      <span className="absolute" style={{ left: FACE_INSET, top: FACE_INSET }}>
        <CharacterFace imageUrl={imageUrl} name={name} size={BOX - FACE_INSET * 2} mirrored unavailable={unavailable} />
      </span>
    </span>
  )
}

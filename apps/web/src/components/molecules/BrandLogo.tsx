import { MapleLeaf } from '../atoms/icons'
import { Wordmark } from '../atoms/Wordmark'

/**
 * 단풍잎과 `메이플 루틴` 글자를 나란히 둔 로고. 상단 바 왼쪽과 footer 가 같은 모양을 쓴다. 글자는 앱 스플래시와 같은 서체를 그린 그림이라
 * 로고 전체를 `메이플 루틴` 으로 읽어 준다. 상단 바는 1차 메뉴 칸 옆에서 작아 보이지 않게 한 단계 크게(`large`) 쓴다. 좁은 폭의 머리는
 * 캡슐이 없어 footer 와 같은 크기다.
 *
 * @example
 * <BrandLogo large />
 */
export function BrandLogo({ large = false }: { readonly large?: boolean }) {
  return (
    <span role="img" aria-label="메이플 루틴" className="flex items-center gap-1.5">
      <MapleLeaf size={large ? 28 : 24} className={`shrink-0 text-accent ${large ? 'phone:h-auto phone:w-6' : ''}`} />
      <Wordmark height={large ? 18 : 16} className={`text-text ${large ? 'phone:h-4 phone:w-auto' : ''}`} />
    </span>
  )
}

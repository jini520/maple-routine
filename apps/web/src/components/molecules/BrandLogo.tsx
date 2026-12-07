import { MapleLeaf } from '../atoms/icons'

/**
 * 단풍잎과 `메이플 루틴` 글자를 나란히 둔 로고. 상단 바 왼쪽과 footer 가 같은 모양을 쓴다. 상단 바는 1차 메뉴 칸 옆에서 작아 보이지
 * 않게 한 단계 크게(`large`) 쓴다.
 *
 * @example
 * <BrandLogo large />
 */
export function BrandLogo({ large = false }: { readonly large?: boolean }) {
  return (
    <span className="flex items-center gap-1.5">
      <MapleLeaf size={large ? 28 : 24} className="shrink-0 text-accent" />
      <span className={`${large ? 'text-lg' : 'text-base'} font-bold whitespace-nowrap text-text`}>메이플 루틴</span>
    </span>
  )
}

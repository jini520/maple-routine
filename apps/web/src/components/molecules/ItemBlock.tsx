import type { ImageAssetRef } from '@maple-routine/core/types/image-asset'
import type { ReactNode } from 'react'

import { imageSrc } from '../../lib/image-ref'

/**
 * 아이템 블록. 바꿀 수 없는 아이템과 주인을 한 덩어리로 모은다. 머리 줄은 그림 · 이름 · 오른쪽 글자(개수)이고, 그 아래 주인 줄이다. 앱의
 * `ItemBlock` 과 같은 모양이다. 거래 내역 상세 창과 인벤토리의 판매 · 수정 · 삭제 창이 같이 쓴다.
 *
 * 블록 안에 치는 줄(`children`)을 두면 초점을 든 동안 블록이 `accent` 그림자를 진다. 줄 하나가 아니라 블록이 한 덩어리로 보여서다.
 *
 * @example <ItemBlock icon={row.icon} name={row.name} right={row.quantity ?? undefined} ownerLabel="캐릭터" owner={row.ownerName} />
 */
export function ItemBlock({
  icon,
  name,
  right,
  ownerLabel,
  owner,
  children,
}: {
  readonly icon: ImageAssetRef | null
  readonly name: string
  /** 이름 오른쪽 끝의 글자. 개수다 */
  readonly right?: string
  /** 주인 줄의 이름(`캐릭터` · `메이플 ID · 월드`) */
  readonly ownerLabel: string
  readonly owner: string
  readonly children?: ReactNode
}) {
  return (
    <div className="flex flex-col gap-0.5 rounded-[10px] bg-field px-3 py-2 focus-within:shadow-[0_0_0_2px_var(--color-accent)]">
      <div className="flex min-h-[30px] items-center gap-2.5">
        {icon === null ? <span className="size-[26px] shrink-0" /> : <img src={imageSrc(icon)} alt="" className="size-[26px] shrink-0 object-contain" />}
        <span className="min-w-0 truncate text-sm font-bold text-text">{name}</span>
        {right === undefined ? null : <span className="ml-auto shrink-0 text-xs text-text-muted tabular-nums">{right}</span>}
      </div>
      <div className="flex min-h-7 items-center gap-3">
        <span className="shrink-0 text-xs whitespace-nowrap text-text-muted">{ownerLabel}</span>
        <span className="ml-auto min-w-0 truncate text-right text-sm text-text-muted">{owner}</span>
      </div>
      {children}
    </div>
  )
}

import type { ReactNode } from 'react'

/**
 * 공유 컨텐츠에서 메이플 ID 하나의 묶음. 위에 메이플 ID 이름, 아래에 칸이다. `name` 이 `null` 이면 이름 줄이 없다.
 *
 * @example <MapleIdBlock name="주계정">…</MapleIdBlock>
 */
export function MapleIdBlock({ name, children }: { readonly name: string | null; readonly children: ReactNode }) {
  return (
    <div className="flex flex-col gap-[5px]">
      {name === null ? null : <p className="h-[18px] w-60 truncate text-xs font-bold text-text-muted">{name}</p>}
      <div className="flex gap-1.5">{children}</div>
    </div>
  )
}

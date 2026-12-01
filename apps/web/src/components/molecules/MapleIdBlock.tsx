import type { ReactNode } from 'react'

/**
 * 메이플 ID 하나의 묶음. 위에 메이플 ID 이름, 아래에 칸이다. 공유 컨텐츠와 결정석 판매가 같은 묶음을 써서 같은 줄에 같은 높이로 선다.
 * 이름을 모르는 묶음(소속을 아직 못 읽었을 때)도 이름 줄의 높이를 비워 둔다.
 *
 * @example <MapleIdBlock name="주계정">…</MapleIdBlock>
 */
export function MapleIdBlock({ name, children }: { readonly name: string; readonly children: ReactNode }) {
  return (
    <div className="flex flex-col gap-[5px]">
      <p className="h-[18px] w-60 truncate text-xs font-bold text-text-muted">{name}</p>
      <div className="flex gap-1.5">{children}</div>
    </div>
  )
}

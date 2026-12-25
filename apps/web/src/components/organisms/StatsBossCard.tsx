'use client'

import { bossTotalsBetween, type DaysByDate, type StatsRange } from '@maple-routine/core/features/stats/aggregate'
import { bossPortraitAssetIdOf } from '@maple-routine/core/lib/boss/bosses'
import { formatMesoCompact } from '@maple-routine/core/lib/cashbook/meso-compact'
import { useState } from 'react'

import { useFrame } from '../../frame/use-frame'
import { BossRingPortrait } from '../molecules/BossRingPortrait'
import { Segment } from '../molecules/Segment'
import { StatsSection } from '../molecules/StatsSection'

const MODES = ['난이도별', '보스별'] as const
type Mode = (typeof MODES)[number]

/** 앱 보스별 수입 타일과 같은 초상 크기 */
const PORTRAIT_SIZE = 48

/**
 * 통계의 보스별 수입 카드. 앱 카드와 같은 내 몫 결정석 타일을 가로로 놓는다. 합계와 처치 횟수는 제목 줄 오른쪽, 보기 앞에 선다. 좁은 폭은
 * 그 줄에 들지 않아 앱처럼 제목 아래 줄에 둔다. 타일이 카드 폭을 넘으면 가로로 굴리고 얇은 스크롤 막대가 선다. 마우스는 가로로 굴릴 다른
 * 방법이 없어 막대가 있어야 넘친 타일이 있는 줄 안다.
 *
 * 난이도별은 초상에 난이도 고리를 두르고 배지를 걸친다. 보스별은 난이도를 합쳐 고리와 배지가 없지만 같은 크기의 자리를 둔다. 자리를
 * 줄이면 두 보기를 오갈 때마다 카드 높이가 바뀐다.
 *
 * @example <StatsBossCard days={days} range={ranges.current} />
 */
export function StatsBossCard({ days, range }: { readonly days: DaysByDate; readonly range: StatsRange }) {
  const phone = useFrame() === 'phone'
  const [mode, setMode] = useState<Mode>('난이도별')
  const rows = bossTotalsBetween(days, range, mode === '보스별' ? 'boss' : 'difficulty')
  const total = rows.reduce((sum, row) => sum + row.meso, 0)
  const count = rows.reduce((sum, row) => sum + row.count, 0)

  return (
    <StatsSection
      title="보스별 수입"
      trailing={
        <div className="flex shrink-0 items-center gap-4">
          {phone || rows.length === 0 ? null : (
            <p className="flex items-baseline gap-1.5">
              <span className="text-11 text-text-muted">{`처치 ${count}회`}</span>
              <span className="text-lg font-bold text-rise tabular-nums">{formatMesoCompact(total)}</span>
            </p>
          )}
          <Segment label="보스별 수입 보기" size="xs" options={MODES} selected={mode} onSelect={setMode} />
        </div>
      }
    >
      {rows.length === 0 ? (
        <p className="py-6 text-center text-xs text-text-muted">이 기간에 결정석을 판 보스가 없어요</p>
      ) : (
        <>
          {phone ? (
            <p className="flex items-baseline gap-1.5">
              <span className="text-lg font-bold text-rise tabular-nums">{formatMesoCompact(total)}</span>
              <span className="text-11 text-text-muted">{`처치 ${count}회`}</span>
            </p>
          ) : null}
          <ul className="flex gap-2 overflow-x-auto [scrollbar-width:thin]">
            {rows.map((row) => (
              <li key={row.key} data-boss-tile={row.key} className="flex h-[142px] w-[88px] shrink-0 flex-col items-center gap-1.5 rounded-[12px] bg-field p-2">
                <BossRingPortrait portraitAssetId={bossPortraitAssetIdOf(row.bossKey)} label={row.name} difficulty={row.difficulty} portraitSize={PORTRAIT_SIZE} />
                <p className="flex w-full flex-col items-center">
                  <span className="line-clamp-2 text-center text-11 text-text">{row.name}</span>
                  <span className="text-10 text-text-muted tabular-nums">{`${row.count}회 처치`}</span>
                </p>
                <span className="mt-auto text-xs font-bold text-rise tabular-nums">{formatMesoCompact(row.meso)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </StatsSection>
  )
}

import { bossNameOf, supportedDifficultiesOf } from '@maple-routine/core/lib/boss/bosses'
import type { BossDifficulty } from '@maple-routine/core/types'

import type { Cards } from '../../card'
import { DifficultyExpander } from '../../parts/molecules/DifficultyExpander'

/** 보기 보스. 왼쪽에 붙은 줄은 카링, 오른쪽 끝에 붙은 줄은 감시자 칼로스다. 둘을 합하면 난이도 다섯 색이 다 나온다 */
const ROWS: readonly { boss: string; value: BossDifficulty; align: 'start' | 'end' }[] = [
  { boss: 'kaling', value: 'hard', align: 'start' },
  { boss: 'guardian_kalos', value: 'chaos', align: 'end' },
]

export const cards: Cards = {
  DifficultyExpander: {
    height: 180,
    render: () => (
      <div className="flex flex-col gap-5">
        {ROWS.flatMap((row) =>
          [false, true].map((open) => (
            <div key={`${row.boss}${open}`} className="flex flex-row items-center gap-4">
              <span className="w-28 text-xs text-text-muted">{`${row.align} · ${open ? '펼침' : '접힘'}`}</span>
              <div className={`flex w-64 flex-row ${row.align === 'end' ? 'justify-end' : 'justify-start'}`}>
                <DifficultyExpander
                  label={bossNameOf(row.boss, row.boss)}
                  difficulties={supportedDifficultiesOf(row.boss)}
                  value={row.value}
                  align={row.align}
                  onChange={() => undefined}
                  initialOpen={open}
                />
              </div>
            </div>
          )),
        )}
      </div>
    ),
  },
}

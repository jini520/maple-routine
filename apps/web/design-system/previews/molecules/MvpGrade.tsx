import { mvpGrades } from '@maple-routine/core/lib/mvp/grades'

import { MvpGradeGrid, MvpPlate } from '../../../src/components/molecules/MvpGrade'
import type { Cards } from '../../card'
import { DEMO_MVP_GRADE } from '../../demo'

const noop = () => undefined

export const cards = {
  MvpGradeGrid: {
    height: 175,
    render: () => (
      <div className="flex w-[436px] flex-col gap-4">
        <MvpGradeGrid selected={DEMO_MVP_GRADE} onSelect={noop} />
        <MvpGradeGrid selected={null} onSelect={noop} />
      </div>
    ),
  },
  MvpPlate: {
    height: 90,
    render: () => (
      <div className="flex flex-col gap-3">
        {[20, 18].map((height) => (
          <div key={height} className="flex items-center gap-2">
            {mvpGrades().map((grade) => (
              <MvpPlate key={grade.key} grade={grade.key} height={height} />
            ))}
          </div>
        ))}
      </div>
    ),
  },
} satisfies Cards

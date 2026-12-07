'use client'

import { mvpPlateAsset } from '@maple-routine/core/lib/assets/asset-lookup'
import { findMvpGrade, mvpGrades, type MvpGradeKey } from '@maple-routine/core/lib/mvp/grades'

import { imageSrc, widthAtHeight } from '../../lib/image-ref'

/** 격자 칸의 문양 한 변. 명패 높이를 이 수로 맞추고 왼쪽에 붙이면 왼쪽 정사각이 문양이다 */
const TILE = 30

/**
 * MVP 등급 일곱을 한 줄에서 고르는 격자. 앱의 `MvpGradeGrid` 와 같다. 고른 칸은 `accent-soft` 바탕과 굵은 이름이고, 고르지 않은 칸은
 * 놓인 자리와 상관없이 보이는 반투명 트랙 바탕이다.
 *
 * @example <MvpGradeGrid selected={grade} onSelect={setGrade} />
 */
export function MvpGradeGrid({ selected, onSelect }: { readonly selected: MvpGradeKey | null; readonly onSelect: (grade: MvpGradeKey) => void }) {
  return (
    <div role="radiogroup" aria-label="MVP 등급" className="flex gap-1">
      {mvpGrades().map((grade) => {
        const on = grade.key === selected
        const plate = mvpPlateAsset(grade.key)
        return (
          <button
            key={grade.key}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={grade.name}
            onClick={() => onSelect(grade.key)}
            className={`flex flex-1 flex-col items-center gap-[5px] rounded-[10px] pt-[7px] pb-1.5 ${on ? 'bg-accent-soft' : 'bg-control-track hover:bg-hover'}`}
          >
            <span className="relative flex size-[30px] items-center justify-center overflow-hidden rounded-[7px]">
              {plate === null ? (
                <span className="text-10 text-text-muted">일반</span>
              ) : (
                <img
                  src={imageSrc(plate)}
                  alt=""
                  className="absolute top-0 left-0 max-w-none"
                  style={{ height: TILE, width: widthAtHeight(plate, TILE) }}
                />
              )}
            </span>
            <span className={`text-11 ${on ? 'font-bold text-accent-ink' : 'text-text-muted'}`}>{grade.name}</span>
          </button>
        )
      })}
    </div>
  )
}

/**
 * MVP 등급 명패. 폭은 그림이 정한다. 그림이 없는 일반은 같은 높이 · 모서리의 `일반` 글자 판이다.
 *
 * @example <MvpPlate grade="diamond" height={20} />
 */
export function MvpPlate({ grade, height }: { readonly grade: MvpGradeKey; readonly height: number }) {
  const name = findMvpGrade(grade)?.name ?? ''
  const plate = mvpPlateAsset(grade)
  if (plate === null) {
    return (
      <span
        aria-label={`MVP ${name}`}
        className={`inline-flex items-center justify-center rounded-[4px] bg-field px-1.5 text-text-muted ${height >= 16 ? 'text-11' : 'text-10'}`}
        style={{ height }}
      >
        {name}
      </span>
    )
  }
  return (
    <img
      src={imageSrc(plate)}
      alt={`MVP ${name}`}
      className="rounded-[4px] object-contain"
      style={{ height, width: widthAtHeight(plate, height) }}
    />
  )
}

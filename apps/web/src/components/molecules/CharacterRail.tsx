import { CharacterFace } from './CharacterFace'

/** 앱 레일 칸과 같은 치수. 얼굴 · 링 · 곡선 글자가 서로를 붙잡고 있어 하나만 옮기면 겹친다 */
const RAIL = {
  slotW: 68,
  slotH: 70,
  centerX: 34,
  /** 글자가 아래에만 서서 원이 상자 가운데(35)보다 위에 붙는다 */
  centerY: 32,
  faceSize: 40,
  ringR: 26,
  /** 링을 그리지 않는 화면의 빈 링. 진행 링(3)보다 한 단 얇아야 안 찬 트랙으로 읽히지 않는다 */
  ringStroke: 2,
  textR: 35,
  /** 레벨과 이름 사이를 벌리는 몫. 6시를 기준으로 좌우 절반씩 나눠 쓴다 */
  textGap: 3,
} as const

/** 얼굴 아래를 왼쪽에서 오른쪽으로 도는 호 */
const CAPTION_ARC = `M ${RAIL.centerX - RAIL.textR} ${RAIL.centerY} A ${RAIL.textR} ${RAIL.textR} 0 0 0 ${RAIL.centerX + RAIL.textR} ${RAIL.centerY}`
const CAPTION_DELTA = (RAIL.textGap / 2 / (Math.PI * RAIL.textR)) * 100

export interface CharacterRailEntry {
  readonly ocid: string
  readonly characterName: string
  readonly level: number | null
  readonly imageUrl: string | null
}

/** 레일 칸 하나. 고르지 않은 칸은 30% 로 흐리고, 고른 칸만 빈 링이 주색이다 */
function RailSlot({ entry, selected, onSelect }: { readonly entry: CharacterRailEntry; readonly selected: boolean; readonly onSelect: () => void }) {
  const pathId = `rail-caption-${entry.ocid}`
  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-label={`${entry.level === null ? '' : `Lv.${entry.level} `}${entry.characterName}`}
      onClick={onSelect}
      className={`relative shrink-0 transition-opacity ${selected ? '' : 'opacity-30 hover:opacity-60'}`}
      style={{ width: RAIL.slotW, height: RAIL.slotH }}
    >
      <span className="absolute" style={{ top: RAIL.centerY - RAIL.faceSize / 2, left: (RAIL.slotW - RAIL.faceSize) / 2 }}>
        <CharacterFace imageUrl={entry.imageUrl} name={entry.characterName} size={RAIL.faceSize} />
      </span>
      <svg aria-hidden="true" width={RAIL.slotW} height={RAIL.slotH} viewBox={`0 0 ${RAIL.slotW} ${RAIL.slotH}`} className="pointer-events-none absolute inset-0">
        <circle
          cx={RAIL.centerX}
          cy={RAIL.centerY}
          r={RAIL.ringR}
          fill="none"
          strokeWidth={RAIL.ringStroke}
          className={selected ? 'stroke-accent' : 'stroke-line'}
        />
        <defs>
          <path id={pathId} d={CAPTION_ARC} />
        </defs>
        {/* 레벨을 모르면 이름 혼자라 치우칠 상대가 없어 가운데에 앉힌다 */}
        {entry.level === null ? null : (
          <text textAnchor="end" className="fill-text text-9 font-semibold">
            <textPath href={`#${pathId}`} startOffset={`${(50 - CAPTION_DELTA).toFixed(2)}%`}>{`Lv.${entry.level}`}</textPath>
          </text>
        )}
        <text textAnchor={entry.level === null ? 'middle' : 'start'} className="fill-text text-9 font-semibold">
          <textPath href={`#${pathId}`} startOffset={entry.level === null ? '50%' : `${(50 + CAPTION_DELTA).toFixed(2)}%`}>
            {entry.characterName}
          </textPath>
        </text>
      </svg>
    </button>
  )
}

/**
 * 추적 캐릭터의 초상 레일. 앱의 `CharacterRail` 과 같은 칸(얼굴 40 · 빈 링 · 얼굴 아래를 도는 레벨과 이름)이다. 앱은 한 줄로 가로 스크롤하지만
 * 웹은 열 폭 안에서 줄을 바꿔 쌓아 모든 캐릭터가 한눈에 보인다.
 *
 * @example <CharacterRail entries={entries} selectedOcid={selected.ocid} onSelect={select} />
 */
export function CharacterRail({
  entries,
  selectedOcid,
  onSelect,
}: {
  readonly entries: readonly CharacterRailEntry[]
  readonly selectedOcid: string
  readonly onSelect: (ocid: string) => void
}) {
  return (
    <div role="group" aria-label="캐릭터" className="flex flex-wrap gap-x-1 gap-y-2">
      {entries.map((entry) => (
        <RailSlot key={entry.ocid} entry={entry} selected={entry.ocid === selectedOcid} onSelect={() => onSelect(entry.ocid)} />
      ))}
    </div>
  )
}

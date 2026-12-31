/**
 * 계산기 보스 선택 시트의 브라우저 판. 파티 스케줄과 같은 보스 선택 몸통을 계산기용 묶음(시즌 보스 · 스케줄러 · 모든 보스)으로 연다.
 *
 * 시트 안에서 캐릭터를 바꾸지 못해 캐릭터 자리는 고른 캐릭터의 알약이다. 고른 보스는 선택 줄에 담기고, 그 머리의 수는 시즌 보스를 뺀 주간
 * 보스 수다. 묶음의 보스는 앱처럼 장면의 시각으로 고른다
 */
import { calculatorPickerSections, isPickLocked } from '@maple-routine/core/features/boss-profit-calculator/picker'
import { isSeasonBoss, WEEKLY_BOSS_CLEAR_LIMIT } from '@maple-routine/core/lib/boss/bosses'
import type { PartyAppointmentBoss } from '@maple-routine/core/types/party-appointment'

import type {
  CalculatorBossPickerSheet as AppCalculatorBossPickerSheet,
  PickerCharacterInfo as AppPickerCharacterInfo,
} from '../../../../src/app/utility/boss-profit-calculator/CalculatorBossPickerSheet'
import { useSceneNow } from '../../../clock'
import { View } from '../../../native'
import { Text } from '../../../parts/atoms/Text'
import { CharacterAvatar } from '../../../parts/molecules/CharacterAvatar'
import { BossPickerBody, BossPickerTray } from '../../../parts/organisms/BossPicker'
import { BottomSheet } from '../../../parts/organisms/BottomSheet'

export type PickerCharacterInfo = AppPickerCharacterInfo

/** 시트 높이 하한. 파티 스케줄의 보스 추가 단계와 같다 */
const MIN_HEIGHT_RATIO = 0.65

function noop(): void {}

/**
 * 계산기의 보스 선택 시트
 * @example <CalculatorBossPickerSheet character={character} registered={registered} initial={bosses} onApply={noop} onClose={noop} />
 */
export function CalculatorBossPickerSheet(props: Parameters<typeof AppCalculatorBossPickerSheet>[0]): React.JSX.Element {
  const { ocid } = props.character
  const picked = props.initial
  const sections = calculatorPickerSections({ worldKey: props.character.worldKey, registered: props.registered, now: new Date(useSceneNow()) })
  // 선택 줄은 캐릭터 하나의 보스만 든다. 줄 부품이 캐릭터를 함께 받는 모양이라 여기서 붙인다
  const trayPicked: PartyAppointmentBoss[] = picked.map((boss) => ({ bossKey: boss.bossKey, difficulty: boss.difficulty, ocid }))
  const counted = picked.filter((boss) => !isSeasonBoss(boss.bossKey)).length

  return (
    <BottomSheet
      testId="calculator-boss-picker"
      label="보스 선택"
      minHeightRatio={MIN_HEIGHT_RATIO}
      onClose={props.onClose}
      header={<Text className="text-base font-bold text-text">보스 선택</Text>}
      footer={
        <BossPickerTray
          picked={trayPicked}
          grouped={false}
          countLabel={`${counted} / ${WEEKLY_BOSS_CLEAR_LIMIT}`}
          confirmLabel="적용"
          emptyLabel="보스를 선택해주세요"
          flight={null}
          onFlightDone={noop}
          onPressItem={noop}
          onConfirm={() => props.onApply([...picked])}
        />
      }
    >
      <BossPickerBody
        character={
          <View className="h-10 flex-row items-center gap-2 self-start rounded-full bg-surface pl-1.5 pr-4">
            <CharacterAvatar overFrame imageUrl={props.character.imageUrl} name={props.character.name} size={28} className="bg-surface-2" mirrored />
            <Text className="text-sm font-semibold text-text">{props.character.name}</Text>
          </View>
        }
        groups={[
          { key: 'season', label: '시즌 보스', tiles: sections.season },
          { key: 'scheduler', label: '스케줄러', tiles: sections.scheduler },
          { key: 'all', label: '모든 보스', tiles: sections.all, onlyWithAll: true },
        ]}
        selectedDifficulty={(tile) => picked.find((boss) => boss.bossKey === tile.bossKey)?.difficulty ?? null}
        isLocked={(tile) => isPickLocked(picked, tile)}
        onPressTile={noop}
      />
    </BottomSheet>
  )
}

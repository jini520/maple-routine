'use client'

import { recordCharactersLabel, recordTitle, recordTotalMeso } from '@maple-routine/core/features/boss-profit-calculator/records-view'
import { calculatorPickerSections } from '@maple-routine/core/features/boss-profit-calculator/picker'
import { removeCalculatorRecord, saveCalculatorResult } from '@maple-routine/core/features/boss-profit-calculator/save'
import { bossWithPartySetting, useBossProfitCalculatorStore, type CalculatorSaveMode } from '@maple-routine/core/features/boss-profit-calculator/store'
import { useCalculatorBoard, type CalculatorBoard } from '@maple-routine/core/features/boss-profit-calculator/use-calculator-board'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { currentCrystalPriceMeso } from '@maple-routine/core/lib/boss/boss-crystal-prices'
import { bossPayoutMeso } from '@maple-routine/core/lib/boss/boss-profit-calculator'
import { activeDifficultiesNow, bossNameOf, bossShortNameOf, getMaxPartySize } from '@maple-routine/core/lib/boss/bosses'
import type { BossDifficulty } from '@maple-routine/core/types'
import { FileText } from 'lucide-react'
import { useState } from 'react'

import { CalculatorBossCard, CalculatorCharacterCard, CalculatorSaveBar, CalculatorTotalCard } from '../../../components/organisms/CalculatorCards'
import { CalculatorBossPickerModal, CalculatorRecordsModal } from '../../../components/organisms/CalculatorModals'
import { NoticeModal } from '../../../components/organisms/NoticeModal'
import { PartySizeModal } from '../../../components/organisms/PartySizeModal'
import { BossProfitCalculatorBody } from '../../../components/templates/BossProfitCalculatorBody'
import { useWebSession } from '../../web-shell'

type OpenWindow = { readonly kind: 'picker' } | { readonly kind: 'records' } | { readonly kind: 'party'; readonly bossKey: string } | { readonly kind: 'save' }

/** 계산 기록 창. 기록 줄의 글자와 합계는 앱 계산 기록 화면과 같은 core `records-view` 가 센다 */
function RecordsWindow({ board, onClose }: { readonly board: CalculatorBoard; readonly onClose: () => void }) {
  const { loaded, records, openedId, openRecord } = useBossProfitCalculatorStore()
  const [removingId, setRemovingId] = useState<string | null>(null)
  const views = records.map((record) => ({
    id: record.id,
    ...recordTitle(record.savedAt),
    characters: recordCharactersLabel(record, board.characters),
    totalMeso: recordTotalMeso(record, board.now, board.autoFeePercentOf),
  }))
  return (
    <CalculatorRecordsModal
      records={views}
      loaded={loaded}
      openedId={openedId}
      removingId={removingId}
      onOpen={(id) => {
        openRecord(id)
        onClose()
      }}
      onDelete={(id) => {
        setRemovingId(id)
        void removeCalculatorRecord(id).then(() => setRemovingId(null))
      }}
      // 삭제가 서버 답을 기다리는 동안에는 닫지 않는다. 닫고 다시 열면 지우는 중인 줄의 휴지통이 다시 눌린다.
      onClose={() => {
        if (removingId === null) onClose()
      }}
    />
  )
}

/**
 * 로그인한 사람의 계산기. 앱의 `BossProfitCalculatorScreen` 과 같은 core `useCalculatorBoard` 가 값을 내고, 고친 값과 기록은
 * `useBossProfitCalculatorStore` 가 든다. 여기서 고친 값은 보스 관리에 쓰지 않는다.
 */
function CalculatorContent({ faq }: { readonly faq: ReturnType<typeof useFaqSheet> }) {
  const board = useCalculatorBoard()
  const calculator = useBossProfitCalculatorStore()
  const [open, setOpen] = useState<OpenWindow | null>(null)
  const close = () => setOpen(null)
  const { selected } = board
  /** 서버 답을 기다리는 저장을 누른 버튼. `direct` 는 묻지 않고 바로 남기는 `결과 저장` */
  const [saving, setSaving] = useState<CalculatorSaveMode | 'direct' | null>(null)

  async function save(how: CalculatorSaveMode, pressed: CalculatorSaveMode | 'direct' = how): Promise<void> {
    setSaving(pressed)
    const outcome = await saveCalculatorResult(how, new Date())
    setSaving(null)
    // 서버가 받지 않았으면 묻는 창을 연 채로 둔다. 다른 기기 때문에 거절된 저장은 다시 눌러도 같은 답이라 닫는다.
    if (outcome !== 'failed') setOpen((current) => (current?.kind === 'save' ? null : current))
  }

  const records = open?.kind === 'records' ? <RecordsWindow board={board} onClose={close} /> : null
  if (!board.loaded || selected === null) {
    return (
      <>
        <BossProfitCalculatorBody
          faq={faq}
          state={board.loaded ? 'noCharacter' : 'loading'}
          onOpenRecords={() => setOpen({ kind: 'records' })}
          onSave={() => undefined}
        />
        {records}
      </>
    )
  }

  const autoFeePercent = board.autoFeePercentOf(selected.ocid)
  const partyBoss = open?.kind === 'party' ? (board.selectedBosses.find((boss) => boss.bossKey === open.bossKey) ?? null) : null
  const updateDifficulty = (bossKey: string, difficulty: BossDifficulty) => {
    const boss = board.selectedBosses.find((one) => one.bossKey === bossKey)
    calculator.updateBoss(selected.ocid, bossKey, {
      difficulty,
      // 난이도마다 최대 인원이 다르다. 넘는 인원은 그 난이도의 최대로 내린다.
      partySize: Math.min(boss?.partySize ?? 1, getMaxPartySize(bossKey, difficulty)),
    })
  }

  // 연 기록이 없으면 묻지 않는다. 덮을 것이 없다.
  const startSave = () => (calculator.openedId === null ? void save('new', 'direct') : setOpen({ kind: 'save' }))

  return (
    <>
      <BossProfitCalculatorBody
        faq={faq}
        state="ready"
        onOpenRecords={() => setOpen({ kind: 'records' })}
        onSave={startSave}
        saving={saving === 'direct'}
        saveBar={
          <CalculatorSaveBar
            character={{ name: selected.characterName, imageUrl: selected.imageUrl ?? null }}
            total={board.selectedTotal}
            saving={saving === 'direct'}
            onSave={startSave}
          />
        }
        totalCard={<CalculatorTotalCard characters={board.characterTotals} bossCount={board.bossCount} selectedOcid={selected.ocid} />}
        characterCards={board.characters.map((character) => (
          <CalculatorCharacterCard
            key={character.ocid}
            character={{ name: character.characterName, level: character.level ?? null, imageUrl: character.imageUrl ?? null }}
            meso={board.characterTotals.find((total) => total.ocid === character.ocid)?.meso ?? 0}
            chosenBosses={board.countedBossesOf(character.ocid)}
            selected={character.ocid === selected.ocid}
            onSelect={() => void board.select(character.ocid)}
          />
        ))}
        bossCard={
          <CalculatorBossCard
            character={{ name: selected.characterName, imageUrl: selected.imageUrl ?? null }}
            total={board.selectedTotal}
            bosses={board.selectedBosses}
            countedBosses={board.countedBosses}
            payoutOf={(boss) => bossPayoutMeso(boss, board.now, autoFeePercent)}
            onOpenPicker={() => setOpen({ kind: 'picker' })}
            onImport={() => calculator.importFromBossManage(selected.ocid, new Date(), autoFeePercent)}
            onReset={() => calculator.clearCharacter(selected.ocid)}
            onChangeDifficulty={updateDifficulty}
            onChangePartySize={(bossKey, partySize) => calculator.updateBoss(selected.ocid, bossKey, { partySize })}
            onOpenParty={(bossKey) => setOpen({ kind: 'party', bossKey })}
          />
        }
      />

      {open?.kind === 'picker' ? (
        <CalculatorBossPickerModal
          character={{ ocid: selected.ocid, name: selected.characterName, imageUrl: selected.imageUrl ?? null }}
          sections={calculatorPickerSections({ worldKey: selected.worldKey, registered: board.registered, now: board.now })}
          initial={board.selectedBosses}
          makeBoss={(tile) => bossWithPartySetting(selected.ocid, tile.bossKey, tile.difficulty as BossDifficulty)}
          onApply={(bosses) => {
            calculator.setBosses(selected.ocid, bosses)
            close()
          }}
          onClose={close}
        />
      ) : null}

      {records}

      {partyBoss === null ? null : (
        <PartySizeModal
          bossKey={partyBoss.bossKey}
          bossName={bossShortNameOf(partyBoss.bossKey, bossNameOf(partyBoss.bossKey, partyBoss.bossKey))}
          difficulties={activeDifficultiesNow(partyBoss.bossKey)}
          difficulty={partyBoss.difficulty}
          partySize={partyBoss.partySize}
          maxPartySize={getMaxPartySize(partyBoss.bossKey, partyBoss.difficulty)}
          shares={{
            crystalMyShare: partyBoss.shares.myShare,
            crystalSharesTotal: partyBoss.shares.sharesTotal,
            splitFeePercent: partyBoss.shares.splitFeePercent,
            // 계산기는 수수료 자동을 따로 두지 않고 요율이 빈 것으로 적는다.
            splitFeeAuto: partyBoss.shares.splitFeePercent === null,
          }}
          // 계산기 줄과 같은 가격(이번 주)과 같은 요율(그 캐릭터의 오늘 등급)이다. 줄의 금액과 창의 받는 금액이 같아야 한다.
          crystalPriceMeso={currentCrystalPriceMeso(partyBoss.bossKey, partyBoss.difficulty, 'weekly', board.now)}
          autoFee={board.autoFeeOf(selected.ocid)}
          // 값만 받아 계산기에 넣는다. 보스 관리의 파티 설정에는 쓰지 않는다. 난이도는 보스 줄의 고르개가 정해 창은 배지로만 보인다.
          onApply={(next) => {
            calculator.updateBoss(selected.ocid, partyBoss.bossKey, {
              partySize: next.partySize,
              shares: {
                myShare: next.shares.crystalMyShare,
                sharesTotal: next.shares.crystalSharesTotal,
                // 창은 자동이면 등급 요율을 담아 내보낸다. 그 값을 담으면 손으로 고른 요율이 되므로 비운다.
                splitFeePercent: next.shares.splitFeeAuto === true ? null : next.shares.splitFeePercent,
              },
            })
            close()
          }}
          onClose={close}
        />
      )}

      {open?.kind === 'save' ? (
        <NoticeModal
          icon={FileText}
          tone="accent"
          title="기존 저장된 기록에 덮어쓸까요?"
          description="새 기록으로 따로 남길 수도 있어요."
          action={{ label: '덮기', onClick: () => void save('overwrite'), busy: saving === 'overwrite', disabled: saving !== null }}
          secondary={{ label: '새 기록으로', onClick: () => void save('new'), busy: saving === 'new', disabled: saving !== null }}
          // 답을 기다리는 동안은 닫지 않는다. 닫으면 실패 문구가 무엇에 대한 것인지 알 수 없다.
          onClose={() => {
            if (saving === null) close()
          }}
        />
      ) : null}
    </>
  )
}

/**
 * 주간 보스 수입 계산기의 배선. 유틸리티라 로그인 없이 열지만, 추적하는 캐릭터의 보스로 세서 본문은 로그인한 뒤에 선다.
 */
export function BossProfitCalculatorHost() {
  const faq = useFaqSheet('utility-boss-profit-calculator')
  const { access } = useWebSession()
  if (access === 'ready') return <CalculatorContent faq={faq} />
  return (
    <BossProfitCalculatorBody
      faq={faq}
      // 온보딩 중인 사람은 곧 `ready` 가 된다. 로그인 전 안내를 띄웠다 지우면 번쩍여서 읽는 중으로 둔다.
      state={access === 'signedOut' ? 'signedOut' : 'loading'}
      onOpenRecords={() => undefined}
      onSave={() => undefined}
    />
  )
}

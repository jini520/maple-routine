/**
 * 보스 고르기의 본문 · 바닥 · 난이도 캡슐 organism 의 브라우저 판. 타일의 퍼지는 고리 · 날아가는 초상 · 칸이 튀는 움직임과 선택 줄 끌기는
 * 없고, 날아갈 보스를 받으면 곧바로 내려앉은 것으로 그린다. 난이도 캡슐은 앱의 투명 `Modal` 자리에 브라우저 판 `PopoverLayer` 를 깔고, 앵커는
 * 그 층 기준 좌표다. 치수는 앱의 `picker-metrics` 를 읽는다
 */
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'

import { DIFFICULTY_NAME } from '@maple-routine/core/constants/domain/boss-difficulty'
import { groupBossesByCharacter } from '@maple-routine/core/features/party-appointments/boss-groups'
import type { PickerTile } from '@maple-routine/core/features/party-appointments/boss-picker'
import { activeDifficultiesNow, bossPortraitAssetIdOf, bossShortNameOf } from '@maple-routine/core/lib/boss/bosses'
import { WINDOW_EDGE_GAP_PX, placePopover } from '@maple-routine/core/lib/place-dropdown'
import { CARET_WIDTH, centerBubble } from '@maple-routine/core/lib/popover-anchor'
import { boxShadowOf } from '@maple-routine/core/lib/shadow'
import type { BossDifficulty } from '@maple-routine/core/types'
import type { PartyAppointmentBoss } from '@maple-routine/core/types/party-appointment'

import type { BossDifficultyPopoverProps } from '../../../src/components/organisms/BossPicker/BossDifficultyPopover'
import type { BossPickerBodyProps, BossPickerTileGroup } from '../../../src/components/organisms/BossPicker/BossPickerBody'
import type { BossPickerTrayProps, Flight } from '../../../src/components/organisms/BossPicker/BossPickerTray'
import {
  CAPSULE_EDGE_GAP,
  CAPSULE_GAP,
  CARD_GAP,
  CARD_PADDING,
  ITEM_PORTRAIT,
  ITEM_WIDTH,
  LABEL_GAP,
  LOCKED_OPACITY,
  pickedTileScale,
  REGISTERED_RING,
  REGISTERED_RISE,
  ROW_BOTTOM,
  ROW_PAD,
  ROW_TOP,
  SLOT_GAP,
  TILE_PORTRAIT,
  TRAY_SHADOW,
} from '../../../src/components/organisms/BossPicker/picker-metrics'
import { PORTRAIT_INSET } from '../../../src/components/organisms/BossRingPortrait/boss-ring-box'
import { TABULAR_NUMS } from '../../../src/constants/style/text-styles'
import type { PopoverAnchorRect } from '../../../src/hooks/useAnchoredPopover'
import { buildPopoverScopeVariables } from '../../../src/theme/theme-vars'
import { Pressable, View } from '../../native'
import { useThemeAppearance } from '../../theme'
import { Badge } from '../atoms/Badge'
import { DoneShade } from '../atoms/DoneShade'
import { Switch } from '../atoms/Switch'
import { Text } from '../atoms/Text'
import { BossPortrait } from '../molecules/BossPortrait'
import { PopoverCaret, PopoverLayer } from '../molecules/Popover'
import { BossRing, BossRingPortrait } from './BossRingPortrait'
import { CharacterGroupLabel } from './CharacterGroupLabel'

/** 노드의 창 기준 자리. 앱의 `measureInWindow` 자리다 */
function rectOf(node: HTMLElement | null): PopoverAnchorRect {
  const box = node?.getBoundingClientRect()
  return box === undefined ? { left: 0, top: 0, width: 0, height: 0 } : { left: box.left, top: box.top, width: box.width, height: box.height }
}

function keyOf(boss: PartyAppointmentBoss): string {
  return `${boss.ocid}:${boss.bossKey}`
}

function Tile(props: {
  tile: PickerTile
  selectedDifficulty: BossDifficulty | null
  pickedScale: number
  locked: boolean
  registered: boolean
  onPress: (from: PopoverAnchorRect, measureFrom: Flight['measureFrom']) => void
}): React.JSX.Element {
  const { tile, selectedDifficulty, pickedScale, locked, registered } = props
  const selected = selectedDifficulty !== null
  const name = bossShortNameOf(tile.bossKey, tile.bossKey)
  const { definition } = useThemeAppearance()
  const portrait = useRef<HTMLDivElement>(null)

  return (
    <Pressable
      role="button"
      aria-label={selected ? `${name} 빼기` : `${name} 고르기`}
      disabled={locked}
      onPress={() => {
        const measureFrom: Flight['measureFrom'] = (done) => done(rectOf(portrait.current))
        measureFrom((rect) => props.onPress(rect, measureFrom))
      }}
      style={locked ? { opacity: LOCKED_OPACITY } : undefined}
      className="w-1/5 items-center gap-1.5 pb-3"
    >
      <div ref={portrait} className="rn-view">
        <View style={selected && pickedScale < 1 ? { transform: `scale(${pickedScale})` } : undefined}>
          <BossPortrait portraitAssetId={bossPortraitAssetIdOf(tile.bossKey)} label={name} size={TILE_PORTRAIT} />
          {selected && (
            <>
              <View className="absolute inset-0 overflow-hidden rounded-full">
                <DoneShade testID={`boss-picker-check-${tile.bossKey}`} checkClassName="h-[22px] w-[22px]" />
              </View>
              <View className="absolute" style={{ left: -PORTRAIT_INSET, top: -PORTRAIT_INSET }}>
                <BossRing difficulty={selectedDifficulty} portraitSize={TILE_PORTRAIT} />
              </View>
            </>
          )}
        </View>
        {registered && (
          <View pointerEvents="none" className="absolute left-0 right-0 items-center" style={{ top: -REGISTERED_RISE }}>
            <View className="rounded-full" style={{ boxShadow: `0 0 0 ${REGISTERED_RING}px ${definition.surface}` }}>
              <Badge variant="secondarySolid" size="xs">
                등록됨
              </Badge>
            </View>
          </View>
        )}
      </div>
      <Text className={`text-11 ${selected ? 'font-bold text-text' : 'text-text-muted'}`}>{name}</Text>
    </Pressable>
  )
}

function TileGroup(props: {
  group: BossPickerTileGroup
  selectedDifficulty: BossPickerBodyProps['selectedDifficulty']
  isLocked: BossPickerBodyProps['isLocked']
  isRegistered: BossPickerBodyProps['isRegistered']
  onPressTile: BossPickerBodyProps['onPressTile']
}): React.JSX.Element | null {
  const row = useRef<HTMLDivElement>(null)
  const [rowWidth, setRowWidth] = useState<number | null>(null)
  useLayoutEffect(() => {
    if (row.current !== null) setRowWidth(row.current.clientWidth)
  }, [])
  if (props.group.tiles.length === 0) return null
  return (
    <View className="rounded-[22px] bg-surface px-3 pb-1 pt-3.5">
      <Text className="px-1.5 pb-2.5 text-xs font-bold text-text">{props.group.label}</Text>
      <div ref={row} className="rn-view flex-row flex-wrap">
        {props.group.tiles.map((tile) => (
          <Tile
            key={tile.bossKey}
            tile={tile}
            selectedDifficulty={props.selectedDifficulty(tile)}
            pickedScale={pickedTileScale(rowWidth)}
            locked={props.isLocked?.(tile) === true}
            registered={props.isRegistered?.(tile) === true}
            onPress={(from, measureFrom) => props.onPressTile(tile, from, measureFrom)}
          />
        ))}
      </div>
    </View>
  )
}

/** 보스 고르기의 본문. 캐릭터 자리 · `모든 보스` 토글 · 보스 타일 묶음 */
export function BossPickerBody(props: BossPickerBodyProps): React.JSX.Element {
  const [showAll, setShowAll] = useState(false)
  const toggle = (
    <Switch size="sm" on={showAll} label="모든 보스" onToggle={() => setShowAll(!showAll)} className="gap-2">
      <Text className="text-xs text-text-muted">모든 보스</Text>
    </Switch>
  )

  return (
    <View className="gap-3 px-4 pb-3">
      {props.toggleBelow === true ? (
        <>
          <View testID="boss-picker-character-row">{props.character}</View>
          <View className="items-end">{toggle}</View>
        </>
      ) : (
        <View testID="boss-picker-character-row" className="flex-row items-center justify-between gap-3">
          <View className="min-w-0 flex-1">{props.character}</View>
          {toggle}
        </View>
      )}
      {props.groups
        .filter((group) => group.onlyWithAll !== true || showAll)
        .map((group) => (
          <TileGroup
            key={group.key}
            group={group}
            selectedDifficulty={props.selectedDifficulty}
            isLocked={props.isLocked}
            isRegistered={props.isRegistered}
            onPressTile={props.onPressTile}
          />
        ))}
    </View>
  )
}

/** 선택 줄의 칸 하나. 난이도 고리와 배지를 단 초상 */
function TrayItem(props: { boss: PartyAppointmentBoss; index: number; onPress: BossPickerTrayProps['onPressItem'] }): React.JSX.Element {
  const { boss, index } = props
  const name = bossShortNameOf(boss.bossKey, boss.bossKey)
  const item = useRef<HTMLDivElement>(null)
  return (
    <Pressable role="button" aria-label={`${name}, 난이도 바꾸기 또는 제거`} onPress={() => props.onPress(index, rectOf(item.current))} style={{ width: ITEM_WIDTH }}>
      <div ref={item} data-testid={`tray-item-${keyOf(boss)}`} className="rn-view">
        <BossRingPortrait
          portraitAssetId={bossPortraitAssetIdOf(boss.bossKey)}
          label={name}
          difficulty={boss.difficulty as BossDifficulty}
          portraitSize={ITEM_PORTRAIT}
        />
      </div>
    </Pressable>
  )
}

/** 보스 고르기의 바닥. 개수 배지가 있는 선택 줄과 확정 버튼 */
export function BossPickerTray(props: BossPickerTrayProps): React.JSX.Element {
  const { definition } = useThemeAppearance()
  const { flight, picked, onFlightDone } = props
  useEffect(() => {
    if (flight !== null) onFlightDone()
  }, [flight, onFlightDone])

  const groups = props.grouped ? groupBossesByCharacter(picked) : [{ ocid: 'all', bosses: picked }]
  const count = picked.length

  return (
    <View testID="tray-surface" className="-mx-4 -mt-3 bg-bg pt-3" style={{ boxShadow: boxShadowOf(definition.shadowColor, TRAY_SHADOW) }}>
      {count > 0 && (
        <View testID="tray-row">
          <View className="flex-row items-center justify-between px-5">
            <Badge variant="primary" style={TABULAR_NUMS}>
              {props.countLabel}
            </Badge>
            <Text className="text-11 text-text-muted">초상화를 눌러 난이도 변경 · 제거</Text>
          </View>
          <div data-testid="tray-scroll" className="rn-view" style={{ overflowX: 'auto' }}>
            <View className="flex-row self-start" style={{ gap: CARD_GAP, paddingHorizontal: ROW_PAD, paddingTop: ROW_TOP, paddingBottom: ROW_BOTTOM }}>
              {groups.map((group) => (
                <View
                  key={group.ocid}
                  testID={`tray-card-${group.ocid}`}
                  className={`flex-row items-center ${props.grouped ? 'rounded-[16px] bg-surface' : ''}`}
                  style={props.grouped ? { gap: LABEL_GAP, ...CARD_PADDING } : undefined}
                >
                  {props.grouped && <CharacterGroupLabel name={props.names?.get(group.ocid) ?? ''} imageUrl={props.faces?.get(group.ocid) ?? null} />}
                  <View
                    testID={`tray-group-${group.ocid}`}
                    className="flex-row"
                    style={{ width: group.bosses.length * ITEM_WIDTH + (group.bosses.length - 1) * SLOT_GAP, gap: SLOT_GAP }}
                  >
                    {group.bosses.map((boss) => (
                      <TrayItem
                        key={keyOf(boss)}
                        boss={boss}
                        index={picked.findIndex((one) => keyOf(one) === keyOf(boss))}
                        onPress={props.onPressItem}
                      />
                    ))}
                  </View>
                </View>
              ))}
            </View>
          </div>
        </View>
      )}
      <View className="px-4">
        <Pressable
          role="button"
          aria-label={count === 0 ? props.emptyLabel : props.confirmLabel}
          disabled={count === 0}
          onPress={props.onConfirm}
          className={`h-[52px] items-center justify-center rounded-full ${count === 0 ? 'bg-surface-2' : 'bg-primary'}`}
        >
          <Text className={`text-base font-bold ${count === 0 ? 'text-text-disabled' : 'text-on-primary'}`}>
            {count === 0 ? props.emptyLabel : props.confirmLabel}
          </Text>
        </Pressable>
      </View>
    </View>
  )
}

interface Size {
  readonly width: number
  readonly height: number
}

/**
 * 선택 줄의 초상을 누르면 뜨는 난이도 캡슐. 층과 캡슐을 재서 앵커 위아래 중 넓은 쪽에 세우고, 재기 전에는 보이지 않게 그린다
 * @example <BossDifficultyPopover bossKey="lotus" difficulty="hard" anchor={anchor} onSelect={select} onRemove={remove} onClose={close} />
 */
export function BossDifficultyPopover(props: BossDifficultyPopoverProps): React.JSX.Element {
  const box = useRef<HTMLDivElement>(null)
  // 층(장면 상자)과 캡슐의 크기. 앱의 화면 폭 · 높이와 `onLayout` 자리다
  const [layer, setLayer] = useState<Size | null>(null)
  const [size, setSize] = useState<Size | null>(null)
  useEffect(() => {
    const node = box.current
    const parent = node?.parentElement
    if (node === null || node === undefined || parent === null || parent === undefined) return
    const observer = new ResizeObserver(() => {
      setLayer({ width: parent.clientWidth, height: parent.clientHeight })
      setSize({ width: node.offsetWidth, height: node.offsetHeight })
    })
    observer.observe(parent)
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  const { anchor } = props
  const geometry = centerBubble({
    containerWidth: layer?.width ?? 0,
    anchorCenterX: anchor.left + anchor.width / 2,
    bubbleWidth: size?.width ?? 0,
    caretSize: CARET_WIDTH,
    edgeGap: CAPSULE_EDGE_GAP,
    caretInset: (size?.height ?? 0) / 2,
  })
  const measured = layer !== null && size !== null
  const placement = measured
    ? placePopover({
        anchorTop: anchor.top,
        anchorHeight: anchor.height,
        contentHeight: size.height,
        windowHeight: layer.height,
        safeTop: 0,
        safeBottom: 0,
        edgeGap: WINDOW_EDGE_GAP_PX,
        gap: CAPSULE_GAP,
      })
    : null

  return (
    <PopoverLayer closeLabel="난이도 고르기 닫기" onClose={props.onClose}>
      <div
        ref={box}
        data-testid="boss-difficulty-popover"
        className="rn-view"
        style={{ position: 'absolute', left: measured ? geometry.left : 0, top: placement?.top ?? 0, opacity: measured ? undefined : 0 }}
      >
        <Capsule
          {...props}
          caret={
            placement === null || placement.side === 'center'
              ? undefined
              : { edge: placement.side === 'above' ? 'bottom' : 'top', left: geometry.caretLeft }
          }
        />
      </div>
    </PopoverLayer>
  )
}

function Capsule(props: BossDifficultyPopoverProps & { caret?: { edge: 'top' | 'bottom'; left: number } }): React.JSX.Element {
  const { definition } = useThemeAppearance()
  return (
    <View
      role="dialog"
      aria-label="난이도 고르기"
      style={buildPopoverScopeVariables(definition) as CSSProperties}
      className="flex-row items-center gap-1 rounded-full bg-surface p-1 shadow-lg"
    >
      {props.caret !== undefined && <PopoverCaret testID="boss-difficulty-popover-caret" edge={props.caret.edge} left={props.caret.left} />}
      {activeDifficultiesNow(props.bossKey).map((difficulty) => (
        <Pressable
          key={difficulty}
          role="button"
          aria-label={DIFFICULTY_NAME[difficulty]}
          onPress={() => props.onSelect(difficulty)}
          style={{ opacity: difficulty === props.difficulty ? 1 : 0.35 }}
        >
          <Badge variant={difficulty}>{DIFFICULTY_NAME[difficulty]}</Badge>
        </Pressable>
      ))}
      <Pressable role="button" aria-label="제거" onPress={props.onRemove} className="px-1.5">
        <Text className="text-11 font-semibold text-error-ink">제거</Text>
      </Pressable>
    </View>
  )
}

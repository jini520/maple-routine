'use client'

import { dropEffectFrames, screenEffectScale } from '@maple-routine/core/features/drop-effect/drop-effect-layout'
import {
  advanceDropEffect,
  createDropEffectState,
  rendersDifferently,
  requestDropEffectClose,
  type DropEffectFrameCounts,
} from '@maple-routine/core/features/drop-effect/drop-effect-player'
import { buildPillarFrames, buildScreenFrames, type FrameBitmapSize, type SpriteFrame } from '@maple-routine/core/features/drop-effect/frame-layout'
import { dropItemIconOf } from '@maple-routine/core/lib/assets/asset-lookup'
import { dropItemNameOf } from '@maple-routine/core/lib/drop/drop-items'
import type { ImageAssetRef } from '@maple-routine/core/types/image-asset'
import { DROP_EFFECT_BACKDROP, DROP_EFFECT_ITEM } from '@maple-routine/tokens/drop-effect'
import { memo, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent } from 'react'

import { imageSrc } from '../../lib/image-ref'

/** 배경. CSS 는 앞에 적은 겹이 위라서, 앱 SVG 가 그리는 차례(아래 청록 → 위 보라)를 뒤집어 적고 바탕색을 맨 뒤에 깐다 */
const BACKDROP = [
  ...[...DROP_EFFECT_BACKDROP.glows]
    .reverse()
    .map(
      (glow) =>
        `radial-gradient(${DROP_EFFECT_BACKDROP.rx} ${DROP_EFFECT_BACKDROP.ry} at 50% ${glow.cy}, ${glow.color} 0%, ${glow.color}00 ${DROP_EFFECT_BACKDROP.fade})`,
    ),
  DROP_EFFECT_BACKDROP.base,
].join(', ')

/** 그림 표의 크기. 모르면 그 장을 깔지 않는다. 크기 없이 놓으면 장마다 기둥이 최대 26px 튄다 */
function bitmapSizeOf(ref: ImageAssetRef): FrameBitmapSize | null {
  if (typeof ref === 'string' || ref.width <= 0 || ref.height <= 0) return null
  return { width: ref.width, height: ref.height }
}

function subscribeResize(onChange: () => void): () => void {
  window.addEventListener('resize', onChange)
  return () => window.removeEventListener('resize', onChange)
}
const viewportWidth = () => window.innerWidth
const viewportHeight = () => window.innerHeight
const noViewport = () => 0

let preloaded = false

/**
 * 연출 그림을 미리 받아 두는 일. 웹은 그림을 서버 주소로 그려 처음에는 받는 시간이 들고, 그동안 연출은 배경만 서 있다. 페이지에서 한 번만
 * 받는다. 파일 이름이 내용 해시라 브라우저가 다시 받지 않는다. 게임 데이터를 아직 못 읽어 그림 목록이 비면 다음 부름에서 받는다.
 *
 * @example useEffect(() => { if (mayShowEffect) preloadDropEffectFrames() }, [mayShowEffect])
 */
export function preloadDropEffectFrames(): void {
  if (preloaded) return
  const frames = dropEffectFrames()
  const all = [...frames.screen, ...frames.pre, ...frames.loop, ...frames.end]
  if (all.length === 0) return
  preloaded = true
  for (const frame of all) {
    const image = new Image()
    image.src = frame.uri
  }
}

/** 연출 프레임 한 장. 켜는 것만 바뀌어 `memo` 다. 틱마다 55장을 다시 맞추지 않는다 */
const SpriteFrameImage = memo(function SpriteFrameImage({
  frame,
  active,
  onSettle,
}: {
  readonly frame: SpriteFrame
  readonly active: boolean
  readonly onSettle?: () => void
}) {
  return (
    <img
      src={imageSrc(frame.source)}
      alt=""
      draggable={false}
      data-drop-frame={frame.key}
      onLoad={onSettle}
      onError={onSettle}
      className="absolute max-w-none select-none"
      style={{ ...frame.placement, opacity: active ? 1 : 0 }}
    />
  )
})

/**
 * 고가 드롭 연출. 앱의 `DropEffectOverlay` 와 같은 재생 상태 · 장 위치(core `features/drop-effect/`)와 배경색 · 아이템 자리
 * (`packages/tokens/drop-effect.ts`)로 브라우저 창 전체를 덮는다. 누르면 `end` 를 재생하고 닫히고, Esc 는 바로 닫는다.
 *
 * 프레임은 모두 깔아 두고 한 장만 켠다. 그림을 갈아 끼우면 아직 받지 않은 장에서 그 한 장이 통째로 빈다. 재생은 버스트 그림을 다 받은
 * 뒤에 시작하고, 그 전에는 배경만 선다.
 *
 * @example {effect !== null ? <DropEffectOverlay itemKey={effect} onClose={() => setEffect(null)} /> : null}
 */
export function DropEffectOverlay({ itemKey, onClose }: { readonly itemKey: string; readonly onClose: () => void }) {
  const item = dropItemIconOf(itemKey)
  const itemName = dropItemNameOf(itemKey, itemKey)
  const width = useSyncExternalStore(subscribeResize, viewportWidth, noViewport)
  const height = useSyncExternalStore(subscribeResize, viewportHeight, noViewport)
  const root = useRef<HTMLDivElement>(null)

  const counts: DropEffectFrameCounts = useMemo(() => {
    const frames = dropEffectFrames()
    return { screen: frames.screen.length, pre: frames.pre.length, loop: frames.loop.length, end: frames.end.length }
  }, [])
  const pillarFrames = useMemo(() => buildPillarFrames(bitmapSizeOf), [])
  const screenFrames = useMemo(() => buildScreenFrames(screenEffectScale(width, height), bitmapSizeOf), [width, height])

  // 기다리는 것은 버스트뿐이다. 기둥은 8번째 장에나 나오고 그 사이에 받는다. 버스트 장이 없으면 기다릴 것이 없어 바로 돈다.
  const [warm, setWarm] = useState(screenFrames.length === 0)
  const pending = useRef(screenFrames.length)
  const settleOne = useCallback(() => {
    pending.current -= 1
    if (pending.current <= 0) setWarm(true)
  }, [])

  const [state, setState] = useState(createDropEffectState)
  // 틱이 `requestAnimationFrame` 콜백이라 자기 클로저의 옛 상태를 본다. ref 가 원본이고 state 는 그리기용 그림자다.
  const stateRef = useRef(state)
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    if (!warm) return undefined
    let raf = 0
    let last = 0
    const tick = (now: number) => {
      if (last === 0) last = now
      const dt = now - last
      last = now
      const prev = stateRef.current
      const next = advanceDropEffect(prev, dt, counts)
      stateRef.current = next
      // 그리는 장이 그대로면 다시 그리지 않는다. 120Hz 화면에서 초당 120번 맞추면서 그림은 22번만 바뀐다.
      if (rendersDifferently(prev, next)) setState(next)
      if (next.finished) {
        onCloseRef.current()
        return
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [counts, warm])

  // 그림을 받기 전에는 재생이 돌지 않아 `end` 가 끝나지 않는다. 기다리게 하지 않고 바로 닫는다.
  const press = useCallback(() => {
    if (!warm) {
      onCloseRef.current()
      return
    }
    const next = requestDropEffectClose(stateRef.current, counts)
    stateRef.current = next
    setState(next)
    if (next.finished) onCloseRef.current()
  }, [counts, warm])

  // Esc 는 앱의 안드로이드 뒤로가기처럼 바로 닫는다. 뒤의 드롭 기록 창도 Esc 로 닫히므로, 먼저 받아 그 창까지 가지 않게 한다.
  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.stopImmediatePropagation()
      onCloseRef.current()
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [])

  // 연 자리(누른 타일)에 남은 초점으로 Enter 가 뒤의 타일을 다시 누르지 않게 연출로 옮기고, 닫으면 돌려준다.
  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    root.current?.focus()
    return () => opener?.focus()
  }, [])

  const activeScreen = !warm || state.screenDone ? null : `screen-${state.screenIndex}`
  const activePillar = !warm || state.pillarPhase === null ? null : `${state.pillarPhase}-${state.pillarIndex}`

  return (
    <div
      ref={root}
      role="dialog"
      aria-modal="true"
      aria-label={itemName}
      tabIndex={-1}
      onClick={press}
      onKeyDown={(event: KeyboardEvent) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          press()
        }
      }}
      className="fixed inset-0 z-[60] cursor-(--pointer-cursor) overflow-hidden outline-none select-none"
      style={{ background: BACKDROP }}
    >
      {/* 빛기둥. 이 층의 왼쪽 위가 기둥의 바닥 기준점이고, 장은 자기 기준점이 그 점에 오게 음수 자리에 놓인다. 검은 바탕 위의 빛이라
          screen 으로 섞는다. 쌓임 자리(z-index)를 가진 이 층에 건다. 안쪽 장에 걸면 이 층 안에서만 섞여 검은 사각형이 보인다 */}
      <div
        data-drop-layer="pillar"
        className="pointer-events-none absolute left-1/2"
        style={{
          top: DROP_EFFECT_ITEM.centerTop,
          marginTop: DROP_EFFECT_ITEM.size / 2 + DROP_EFFECT_ITEM.pillarOffsetY,
          zIndex: 2,
          mixBlendMode: 'screen',
        }}
      >
        {pillarFrames.map((frame) => (
          <SpriteFrameImage key={frame.key} frame={frame} active={frame.key === activePillar} />
        ))}
      </div>

      {/* 가운데 아이템. 가운데 맞춤 · 떠 있기 · 튀어나오기를 세 겹으로 나눈다. 한 요소에 겹치면 서로의 transform 을 덮는다 */}
      {item !== null && state.itemVisible ? (
        <div
          data-drop-item
          className="pointer-events-none absolute left-1/2"
          style={{
            top: DROP_EFFECT_ITEM.centerTop,
            zIndex: 3,
            marginLeft: -DROP_EFFECT_ITEM.size / 2,
            marginTop: -DROP_EFFECT_ITEM.size / 2,
          }}
        >
          <div className="motion-safe:animate-drop-float">
            <div className="motion-safe:animate-drop-pop">
              <img
                src={imageSrc(item)}
                alt=""
                draggable={false}
                className="max-w-none object-contain"
                style={{ width: DROP_EFFECT_ITEM.size, height: DROP_EFFECT_ITEM.size }}
              />
            </div>
          </div>
        </div>
      ) : null}

      {/* 버스트. 모든 장이 같은 배율로 창 가운데에 선다. 기둥과 같은 까닭으로 이 층에 screen 을 건다 */}
      <div data-drop-layer="screen" className="pointer-events-none absolute top-1/2 left-1/2" style={{ zIndex: 4, mixBlendMode: 'screen' }}>
        {screenFrames.map((frame) => (
          <SpriteFrameImage key={frame.key} frame={frame} active={frame.key === activeScreen} onSettle={settleOne} />
        ))}
      </div>

      {/* 배경이 테마와 상관없이 어두워 글자도 고정색이다. 앱과 같은 흰색 80% 에 그림자 */}
      <p
        className="pointer-events-none absolute inset-x-0 bottom-6 text-center text-xs"
        style={{ zIndex: 5, color: 'rgba(255,255,255,0.8)', textShadow: '0 1px 4px rgba(0,0,0,0.7)' }}
      >
        화면을 터치하면 닫힙니다
      </p>
    </div>
  )
}

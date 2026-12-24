import { useState, useLayoutEffect, useRef, type ReactNode, type MouseEvent } from 'react'
import { createPortal } from 'react-dom'
import { PanelLeft, PanelRight, X } from 'lucide-react'
import { Btn } from './parts'
import { clamp } from '../data/model'

export type Item = { label: string; run: () => unknown; key?: string; disabled?: boolean }
type Spot = { x: number; y: number; origin: HTMLElement; items: Item[] }
export function useMenu() {
  const [spot, open] = useState<Spot>()
  function show(e: MouseEvent, items: Item[]) {
    e.preventDefault()
    e.stopPropagation()
    const origin = e.currentTarget as HTMLElement
    const rect = origin.getBoundingClientRect()
    const pointer = e.type === 'contextmenu' && (e.clientX || e.clientY)
    open({ origin, items, x: pointer ? e.clientX : rect.left, y: pointer ? e.clientY : rect.bottom })
  }
  return { show, menu: spot ? <Menu spot={spot} close={() => open(undefined)} /> : null }
}
function Menu({ spot, close }: { spot: Spot; close: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = ref.current!
    const rect = el.getBoundingClientRect()
    el.style.left = Math.max(4, Math.min(spot.x, innerWidth - rect.width - 6)) + 'px'
    el.style.top = Math.max(4, Math.min(spot.y, innerHeight - rect.height - 6)) + 'px'
    el.querySelector<HTMLElement>('button:enabled')?.focus()
    const outside = (e: Event) => {
      if (!el.contains(e.target as Node)) close()
    }
    document.addEventListener('pointerdown', outside, true)
    document.addEventListener('focusin', outside, true)
    return () => {
      document.removeEventListener('pointerdown', outside, true)
      document.removeEventListener('focusin', outside, true)
    }
  }, [spot])
  return createPortal(
    <div
      className="quickMenu"
      ref={ref}
      role="menu"
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        e.stopPropagation()
        if (e.key === 'Escape') {
          e.preventDefault()
          close()
          spot.origin.focus({ preventScroll: true })
          return
        }
        const all = Array.from(ref.current!.querySelectorAll<HTMLButtonElement>('button:enabled'))
        const i = all.indexOf(document.activeElement as HTMLButtonElement)
        const to = (
          { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: all.length - 1 } as Record<string, number>
        )[e.key]
        if (to !== undefined) {
          e.preventDefault()
          all[(to + all.length) % all.length]?.focus()
        }
      }}
    >
      {spot.items.map(({ label, run, key, disabled }) => (
        <button
          key={label}
          role="menuitem"
          disabled={disabled}
          onClick={() => {
            close()
            spot.origin.focus({ preventScroll: true })
            run()
          }}
        >
          {label}
          {key && <kbd>{key}</kbd>}
        </button>
      ))}
    </div>,
    document.body,
  )
}
type Panels = { right: boolean; left: boolean; width: number; tab: string }
export function usePanels(project: string, tabs: string[]) {
  const root = useRef<HTMLDivElement>(null)
  const [header, target] = useState<HTMLElement | null>(null)
  const [state, set] = useState<Panels>({ right: false, left: true, width: 300, tab: tabs[0] })
  const key = useRef('')
  const opened = useRef(false)
  useLayoutEffect(() => {
    const pane = root.current?.closest<HTMLElement>('.pane')
    if (!pane || root.current?.closest('dialog')) return
    target(pane.querySelector<HTMLElement>('.editorHeader'))
    key.current = ['studio.panels', project, pane.dataset.id, pane.dataset.area].join('/')
    let stored: Partial<Panels> = {}
    try {
      stored = JSON.parse(localStorage.getItem(key.current) || '{}') || {}
    } catch {}
    set({
      right: stored.right ?? (pane.dataset.area === 'map' && pane.clientWidth >= 800),
      left: stored.left ?? true,
      width: clamp(Number(stored.width) || 300, 220, 560),
      tab: tabs.find((t) => t === stored.tab) ?? tabs[0],
    })
  }, [project])
  function patch(values: Partial<Panels>) {
    const next = { ...state, ...values }
    set(next)
    if (key.current)
      try {
        localStorage.setItem(key.current, JSON.stringify(next))
      } catch {}
  }
  const toggle = () => {
    if (state.right)
      root.current
        ?.querySelectorAll('aside.editorSide video')
        .forEach((el) => (el as HTMLVideoElement).pause())
    patch({ right: !state.right })
  }
  const tools = () => patch({ left: !state.left })
  const show = (tab: string) => patch({ tab, right: true })
  function title(children: ReactNode, left = false) {
    return (
      header &&
      createPortal(
        <>
          {left && (
            <Btn title="Инструменты · T" aria-pressed={state.left} icon={PanelLeft} onClick={tools} />
          )}
          {children}
          <Btn
            icon={PanelRight}
            title="Боковая панель · N"
            aria-pressed={state.right}
            onClick={toggle}
          />
        </>,
        header,
      )
    )
  }
  function sidebar(children: ReactNode) {
    // Keep search, scroll, and drafts when N hides the entire container.
    if (state.right) opened.current = true
    return (
      <aside className="editorSide" hidden={!state.right} style={{ width: state.width }}>
        <div
          className="sideGrip"
          role="separator"
          aria-label="Ширина панели"
          onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
          onPointerMove={(e) => {
            if (e.currentTarget.hasPointerCapture(e.pointerId))
              patch({ width: clamp(root.current!.getBoundingClientRect().right - e.clientX, 220, 560) })
          }}
        />
        <div className="sideTabs">
          {tabs.map((t) => (
            <Btn key={t} aria-pressed={state.tab === t} onClick={() => show(t)}>
              {t}
            </Btn>
          ))}
          <Btn title="Скрыть · N" icon={X} onClick={toggle} />
        </div>
        <div className="sideBody" key={state.tab}>
          {opened.current && children}
        </div>
      </aside>
    )
  }
  return { ...state, root, toggle, tools, show, title, sidebar }
}

import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { X, type LucideIcon, Eye, EyeOff, Trash2 } from 'lucide-react'
import { asset, type Actor } from '../data/model'
import { open, useDesk } from '../engine/session'
export function Btn({
  icon: Icon,
  children,
  title,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { icon?: LucideIcon }) {
  return (
    <button type="button" title={title} aria-label={title && !children ? title : undefined} {...props}>
      {Icon && <Icon size={17} strokeWidth={1.8} />} {children}
    </button>
  )
}
export function EyeBtn({ on, click }: { on: boolean; click: () => void }) {
  return (
    <Btn
      title={on ? 'Скрыть у игроков' : 'Показать игрокам'}
      icon={on ? Eye : EyeOff}
      aria-pressed={on}
      onClick={click}
    />
  )
}
export function Modal({
  title,
  children,
  wide = false,
}: {
  title: string
  children: ReactNode
  wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null),
    { toast } = useDesk()
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      ref={ref}
      onCancel={() => open()}
      onClick={(e) => {
        if (e.target === ref.current) open()
      }}
      className={wide ? 'wide' : ''}
    >
      <section>
        <header>
          <h2>{title}</h2>
          <Btn icon={X} title="Закрыть" onClick={() => open()} />
        </header>
        <div className="form stack">{children}</div>
        {toast && (
          <div role="status" className="modalToast">
            {toast}
          </div>
        )}
      </section>
    </dialog>
  )
}
export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="stack field">
      {label}
      {children}
    </label>
  )
}
export function Avatar({ a }: { a: Actor }) {
  const { world } = useDesk(),
    src = asset(world, a.photo)?.src
  return src ? <img className="avatar" src={src} alt="" /> : <b className="avatar">{a.name[0]}</b>
}
export function PicSelect({ value, set }: { value: string; set: (v: string) => void }) {
  const { world } = useDesk()
  return (
    <select value={value} onChange={(e) => set(e.target.value)}>
      <option value="">Без изображения</option>
      {world.assets
        .filter((a) => a.kind === 'image' && !a.private)
        .map((a) => (
          <option key={a.id} value={a.id}>
            {a.name}
          </option>
        ))}
    </select>
  )
}
export function Delete({ run }: { run: () => void }) {
  const [armed, set] = useState(false)
  return (
    <Btn className="danger" icon={Trash2} onClick={() => (armed ? run() : set(true))}>
      {armed ? 'Точно удалить?' : 'Удалить'}
    </Btn>
  )
}
export function useSize() {
  const ref = useRef<HTMLDivElement>(null),
    [size, set] = useState({ w: 1, h: 1 })
  useEffect(() => {
    const ob = new ResizeObserver(([e]) => set({ w: e.contentRect.width, h: e.contentRect.height }))
    ob.observe(ref.current!)
    return () => ob.disconnect()
  }, [])
  return { ref, ...size }
}
export function Num({
  value,
  set,
  min = -100,
  max = 9999,
}: {
  value: number
  set: (n: number) => void
  min?: number
  max?: number
}) {
  const [draft, write] = useState(String(value))
  useEffect(() => write(String(value)), [value])
  return (
    <input
      type="number"
      min={min}
      max={max}
      value={draft}
      onChange={(e) => {
        let t = e.target.value
        write(t)
        if (t !== '' && +t >= min && +t <= max) set(+t)
      }}
      onBlur={() => write(String(value))}
    />
  )
}

// Continuous edits in a single focused field form one step, including paste.
const fields = new WeakMap<HTMLElement, symbol>()
export function fieldGesture(input: HTMLElement) {
  const existing = fields.get(input)
  if (existing) return existing
  const gesture = Symbol()
  fields.set(input, gesture)
  input.addEventListener('blur', () => fields.delete(input), { once: true })
  return gesture
}

declare module '*.webp' {
  const url: string
  export default url
}
declare module '*.ogg' {
  const url: string
  export default url
}
declare const __ZIP_WORKER__: string
declare const __EXPERIMENT__: string
declare const __VERSION__: string
interface Window {
  gmsHost?: {
    onClose: (fn: () => Promise<boolean>) => void
    monitors: (fn: () => void) => () => void
    list: () => Promise<{ displays: { id: number; name: string }[]; current: number }>
    move: (id: number) => Promise<boolean>
    full: () => Promise<void>
  }
}

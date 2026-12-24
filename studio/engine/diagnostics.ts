type System = 'command' | 'storage' | 'import' | 'media' | 'screen' | 'runtime' | 'integrity'
type Result = 'ok' | 'error' | 'unavailable' | 'warning' | 'recovered' | 'pending'
  | 'applied' | 'protected' | 'hidden' | 'offline' | 'confirmed'
type Entry = {
  time: string
  level: 'info' | 'warning' | 'error'
  system: System
  operation: string
  result: Result
  revision?: number
  code?: string
}
const entries: Entry[] = []
const known = new Set([
  'QuotaExceededError',
  'AbortError',
  'InvalidStateError',
  'SecurityError',
  'DataCloneError',
  'TypeError',
  'SyntaxError',
  'ZodError',
  'RangeError',
  'NotFoundError',
])

// Callers supply only static operation IDs. Never serialize arguments, messages,
// exception objects, filenames, URLs, stacks, project IDs or session state.
export function log(system: System, operation: string, result: Result, error?: unknown, revision?: number) {
  const level =
    result === 'error' ? 'error' : ['unavailable', 'warning'].includes(result) ? 'warning' : 'info'
  const code = error instanceof Error && known.has(error.name) ? error.name : undefined
  entries.push({ time: new Date().toISOString(), level, system, operation, result, code, revision })
  if (entries.length > 200) entries.shift()
}

export function report() {
  return JSON.stringify({ version: __VERSION__, entries }, null, 2)
}
export function downloadReport() {
  const url = URL.createObjectURL(new Blob([report()], { type: 'application/json' }))
  const link = document.createElement('a')
  link.download = 'GMS-diagnostics.json'
  link.href = url
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 60000)
}

import { readBatch, revoke, ImportError, type InputFile } from '../data/importMedia'
import { uid, type Asset, type Book } from '../data/model'
import { fold, pathOf } from '../data/catalog'
import { organize } from './commands'
import { usage } from './resources'
import { busy, flush, get, say } from './session'

type Decision = 'skip' | 'both' | 'reuse' | 'replace' | 'cancel'
type Resolve = (
  path: string,
  canUse: boolean,
  reason: string,
) => Promise<{ choice: Decision; all: boolean }>
function conflict(path: string, canUse: boolean, reason: string): ReturnType<Resolve> {
  return new Promise((resolve) => {
    const d = document.createElement('dialog')
    d.className = 'amSheet'
    const body = document.createElement('section')
    body.className = 'form stack'
    const h = document.createElement('h2')
    h.textContent = 'Файл уже существует'
    const text = document.createElement('p')
    text.textContent = path
    const info = document.createElement('small')
    info.textContent = reason
      ? 'Замена недоступна · ' + reason
      : 'При замене сохранятся ID, теги и доступ.'
    const all = document.createElement('input')
    all.type = 'checkbox'
    const label = document.createElement('label')
    label.append(all, ' Для всех таких конфликтов')
    body.append(h, text, info, label)
    function done(choice: Decision) {
      d.close()
      d.remove()
      resolve({ choice, all: all.checked })
    }
    for (const [value, name] of Object.entries({
      skip: 'Пропустить',
      both: 'Сохранить оба',
      reuse: 'Использовать существующий',
      replace: 'Заменить содержимое',
      cancel: 'Отменить импорт',
    })) {
      const button = document.createElement('button')
      button.textContent = name
      button.disabled = (value === 'replace' && !!reason) || (value === 'reuse' && !canUse)
      button.onclick = () => done(value as Decision)
      body.append(button)
    }
    d.oncancel = (e) => {
      e.preventDefault()
      done('cancel')
    }
    d.append(body)
    document.body.append(d)
    d.showModal()
  })
}
export async function planImport(
  b: Book,
  input: Asset[],
  parent: string,
  ask: Resolve,
  replace?: Asset,
) {
  const root = pathOf(b.world.catalog, parent)
  const join = (...parts: string[]) => parts.filter(Boolean).join(' / ')
  const paths = new Map(b.world.assets.map((a) => [fold(join(a.folder, a.name)), a]))
  const files: Asset[] = [],
    replacements: Asset[] = [],
    reuse: string[] = [],
    selection: string[] = []
  const policy = new Map<string, Decision>()
  for (const a of input) {
    const folder = join(root, a.folder)
    const path = join(folder, a.name)
    const old = replace ?? paths.get(fold(path))
    if (old) {
      const canUse = old.kind === a.kind && !!old.src && !old.private
      const reason = old.private
        ? 'личный ресурс'
        : !canUse
          ? 'разный тип или встроенный эффект'
          : !b.world.assets.includes(old) || replacements.some((x) => x.id === old.id)
            ? 'повтор в текущем пакете'
            : usage(get(), old)[0] || ''
      const key = String(canUse) + '/' + !!reason
      let choice = replace ? 'replace' : policy.get(key)
      if (!choice) {
        const result = await ask(path, canUse, reason)
        choice = result.choice
        if (result.all) policy.set(key, choice)
      }
      if (choice === 'cancel') throw new ImportError('Импорт отменён')
      if (choice === 'skip') continue
      if (choice === 'reuse') {
        if (!canUse) throw new ImportError('Типы файлов не совпадают')
        if (b.world.assets.includes(old)) reuse.push(old.id)
        selection.push(old.id)
        continue
      }
      if (choice === 'replace') {
        if (reason) throw new ImportError('Замена недоступна · ' + reason)
        replacements.push({ ...a, id: old.id, revision: uid() })
        selection.push(old.id)
        continue
      }
      const original = a.name
      let i = 1
      do a.name = original.replace(/(\.[^.]+)?$/, ' (' + ++i + ')$1')
      while (paths.has(fold(join(folder, a.name))))
    }
    files.push(a)
    paths.set(fold(join(folder, a.name)), a)
    selection.push(a.id)
  }
  return { files, replacements, reuse, selection: [...new Set(selection)] }
}

export async function importFiles(
  b: Book,
  input: InputFile[],
  accept: Asset['kind'][],
  parent = '',
  music?: string,
  replace?: Asset,
) {
  let cleanup: Asset[] = []
  try {
    const stale = () =>
      busy() ||
      get().b.world.assets !== b.world.assets ||
      b.current !== get().b.current ||
      b.world.id !== get().b.world.id
    if (stale()) return
    const batch = await readBatch(input, accept, music !== undefined ? 'Музыка' : '')
    cleanup = batch.files
    if (stale()) return
    if (replace && cleanup.length !== 1) throw new ImportError('Для замены выберите один файл')
    const { files, replacements, reuse, selection } = await planImport(
      b,
      batch.files,
      parent,
      conflict,
      replace,
    )
    if (stale()) return
    const result = await organize(b, {
      id: 'asset.import',
      files,
      paths: batch.paths,
      parent,
      music,
      replacements,
      reuse,
      expected: b.world.assets,
    })
    if (result.status !== 'ok') return
    const used = new Set([...files, ...replacements].map((a) => a.src))
    cleanup = cleanup.filter((a) => !used.has(a.src))
    const saved = await flush()
    if (saved.status !== 'ok' || get().b.world.id !== b.world.id) return
    const skipped =
      batch.skipped + batch.files.length - files.length - replacements.length - reuse.length
    say(
      'Добавлено файлов · ' +
        files.length +
        ' · заменено ' +
        replacements.length +
        ' · использовано ' +
        reuse.length +
        ' · пропущено ' +
        skipped,
    )
    const byId = new Map(get().b.world.assets.map((a) => [a.id, a]))
    return selection.flatMap((id) => byId.get(id) ?? [])
  } catch (e) {
    say(
      e instanceof ImportError
        ? e.message
        : 'Ошибка чтения файла или ZIP. Проверьте формат и свободную память',
    )
  } finally {
    revoke(cleanup)
  }
}

export async function downloadFile(value: string, signal: AbortSignal) {
  const url = new URL(value)
  if (url.protocol !== 'https:' || url.username || url.password)
    throw new ImportError('Нужна прямая ссылка HTTPS без пароля')
  const response = await fetch(url, {
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    signal,
    redirect: 'error',
  })
  if (!response.ok || !response.body) throw new ImportError('Ошибка HTTP ' + response.status)
  const type = response.headers.get('content-type')?.split(';')[0] ?? ''
  if (
    !/^(image\/(png|jpeg|gif|webp)|audio\/[\w.+-]+|video\/[\w.+-]+|application\/octet-stream)$/i.test(
      type,
    )
  )
    throw new ImportError('Ссылка не ведёт на поддерживаемый файл')
  const name = decodeURIComponent(url.pathname.split('/').pop() || 'download')
  if (/[\\/]/.test(name) || /\.(zip|gmsdesk)$/i.test(name))
    throw new ImportError('Укажите прямую ссылку на медиафайл')
  const stream = response.body.getReader(),
    chunks: Blob[] = []
  let size = 0
  for (;;) {
    const { done, value } = await stream.read()
    if (done) break
    if ((size += value.byteLength) > 760 * 1024 ** 2) {
      await stream.cancel()
      throw new ImportError('Файл превышает объём медиа проекта')
    }
    chunks.push(new Blob([value]))
  }
  return new File(chunks, name, { type })
}

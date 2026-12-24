import { readBatch, revoke, ImportError, type InputFile } from '../data/importMedia'
import type { Asset, Book } from '../data/model'
import { organize } from './commands'
import { flush, get, say } from './session'

export async function importFiles(
  b: Book,
  input: InputFile[],
  accept: Asset['kind'][],
  parent = '',
  music?: string,
) {
  try {
    const { files, paths, skipped } = await readBatch(input, accept, music !== undefined ? 'Музыка' : '')
    const result = await organize(b, { id: 'asset.import', files, paths, parent, music })
    if (result.status !== 'ok') {
      revoke(files)
      return
    }
    const saved = await flush()
    if (saved.status !== 'ok' || get().b.world.id !== b.world.id) return
    say(
      'Добавлено файлов · ' +
        files.length +
        (skipped ? ' · Пропущено неподдерживаемых или пустых · ' + skipped : ''),
    )
    return files
  } catch (e) {
    say(e instanceof ImportError ? e.message : 'Ошибка чтения файла или ZIP. Изменения не применены')
  }
}

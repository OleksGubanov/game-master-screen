import { DatabaseSync } from 'node:sqlite'
import { randomUUID } from 'node:crypto'
import { closeSync, copyFileSync, existsSync, fstatSync, fsyncSync, mkdirSync, openSync, readSync, readdirSync, renameSync, statSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { z } from 'zod'
import type { Loaded, ProjectInfo, FileInfo } from '../src/host'
import { filesOf, validateProject } from '../src/domain/project'
import { archiveLimit, checkBudget, pack, projectName, unpack } from './archive'
import { digest, fileSchema, inspectFile, keySchema, type DecodeMedia } from './media'

export const projectId = z.uuid()
const revision = z.int().nonnegative()

/** Place the temporary file on the destination volume so replacement is atomic. */
export function atomicWrite(path: string, bytes: Uint8Array) {
  const folder = dirname(path), tmp = join(folder, '.gms-' + randomUUID() + '.tmp')
  try {
    writeFileSync(tmp, bytes, {flag:'wx', mode:0o600, flush:true})
    renameSync(tmp, path)
    if (process.platform !== 'win32') {
      const fd = openSync(folder, 'r')
      try { fsyncSync(fd) } finally { closeSync(fd) }
    }
  } finally { rmSync(tmp, {force:true}) }
}

function limitedRead(path: string, limit: number) {
  const fd = openSync(path, 'r')
  try {
    const st = fstatSync(fd)
    if (!st.isFile() || st.size < 1 || st.size > limit) throw new Error('Файл пуст или слишком велик')
    const bytes = Buffer.allocUnsafe(st.size)
    for (let offset = 0; offset < st.size;) {
      const n = readSync(fd,bytes,offset,st.size-offset,null)
      if (!n) throw new Error('Файл изменён при чтении')
      offset += n
    }
    if (fstatSync(fd).size !== st.size) throw new Error('Файл изменён при чтении')
    return bytes
  } finally { closeSync(fd) }
}

function validate(data: unknown) {
  const project = validateProject(data), files = new Map<string, FileInfo>()
  for (const entry of filesOf(project)) {
    const file = fileSchema.parse(entry)
    const previous = files.get(file.key)
    if (previous && (previous.size !== file.size || previous.mime !== file.mime))
      throw new Error('Несогласованные версии ресурса')
    files.set(file.key, file)
  }
  const json = JSON.stringify(project)
  checkBudget(Buffer.byteLength(json), files.size, [...files.values()].reduce((total, f) => total + f.size, 0))
  return { project, json, files }
}

export class Storage {
  private readonly db: DatabaseSync
  private readonly mediaDir: string
  private readonly backupDir: string

  constructor(folder: string, private readonly decode: DecodeMedia) {
    this.mediaDir = join(folder, 'media')
    this.backupDir = join(folder, 'backups')
    for (const dir of [this.mediaDir, this.backupDir]) mkdirSync(dir, {recursive:true, mode:0o700})
    this.db = new DatabaseSync(join(folder, 'studio.sqlite'), {timeout:5000, defensive:true})
    this.db.exec('PRAGMA trusted_schema=OFF; PRAGMA foreign_keys=ON;')
    const version = this.db.prepare('PRAGMA user_version').get()?.user_version
    if (version !== 0 && version !== 1) throw new Error('Хранилище создано в другой версии GMS')
    this.db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;')
    if (version === 0) this.transaction(() => this.db.exec(`
      CREATE TABLE project (
        id TEXT PRIMARY KEY, name TEXT NOT NULL, modified INTEGER NOT NULL,
        revision INTEGER NOT NULL CHECK(revision >= 0), payload TEXT NOT NULL, hash TEXT NOT NULL
      ) STRICT;
      CREATE TABLE resource (
        project TEXT REFERENCES project(id) ON DELETE RESTRICT, key TEXT NOT NULL,
        mime TEXT NOT NULL, size INTEGER NOT NULL CHECK(size > 0),
        PRIMARY KEY(project, key)
      ) STRICT;
      PRAGMA user_version=1;
    `))
    if (this.db.prepare('PRAGMA quick_check').get()?.quick_check !== 'ok')
      throw new Error('Нарушена целостность базы. Сохраните профиль и импортируйте копию в новый профиль')
  }

  private transaction<T>(body: () => T) {
    this.db.exec('BEGIN IMMEDIATE')
    try {
      const result = body()
      this.db.exec('COMMIT')
      return result
    } catch (err) {
      if (this.db.isTransaction) this.db.exec('ROLLBACK')
      throw err
    }
  }

  close() { this.db.close() }
  list() {
    return this.db.prepare('SELECT id,name,modified,revision FROM project ORDER BY modified DESC,rowid DESC').all() as ProjectInfo[]
  }

  private record(id: string) {
    const row = this.db.prepare('SELECT * FROM project WHERE id=?').get(projectId.parse(id))
    if (!row) throw new Error('Мир не найден')
    const { payload, hash, ...info } = row
    if (typeof payload !== 'string' || digest(payload) !== hash) throw new Error('Контрольная сумма мира не совпадает')
    return { info:info as ProjectInfo, ...validate(JSON.parse(payload)) }
  }

  load(id: string): Loaded {
    const record = this.record(id)
    this.checkFiles(id, record.files, true)
    return {info:record.info, data:record.project}
  }

  create(name: string, data: unknown): Loaded {
    return this.insert(projectName.parse(name), validate(data), new Map())
  }

  private insert(name: string, record: ReturnType<typeof validate>, blobs: Map<string, Buffer>) {
    const id = randomUUID()
    // Immutable files are made durable before a committed row can refer to them.
    for (const [key, bytes] of blobs) this.storeBytes(key, bytes)
    return this.transaction(() => {
      this.db.prepare('INSERT INTO project VALUES(?,?,?,0,?,?)').run(id, name, Date.now(), record.json, digest(record.json))
      for (const f of record.files.values()) {
        if (!blobs.has(f.key)) throw new Error('Отсутствует ресурс нового мира')
        this.register(id, f)
      }
      return this.load(id)
    })
  }

  save(id: string, expected: number, data: unknown) {
    projectId.parse(id)
    revision.parse(expected)
    const record = validate(data)
    return this.transaction(() => {
      this.checkFiles(id, record.files, false)
      const result = this.db.prepare(`
        UPDATE project SET payload=?,hash=?,modified=?,revision=revision+1 WHERE id=? AND revision=?
      `).run(record.json, digest(record.json), Date.now(), id, expected)
      if (result.changes !== 1) throw new Error('Конфликт ревизий. Сохранённая версия мира изменилась')
      return expected + 1
    })
  }

  private register(id: string, f: FileInfo) {
    this.db.prepare('INSERT OR IGNORE INTO resource VALUES(?,?,?,?)').run(id, f.key, f.mime, f.size)
    this.checkFiles(id, new Map([[f.key,f]]), false)
  }

  private storeBytes(key: string, bytes: Buffer) {
    const path = join(this.mediaDir, keySchema.parse(key))
    if (digest(bytes) !== key) throw new Error('Получен неверный ресурс')
    if (existsSync(path)) {
      if (statSync(path).size === bytes.length && digest(limitedRead(path,bytes.length)) === key) return
      // Keep the damaged object for diagnosis. Import of a verified backup can
      // repair the content-addressed copy shared by earlier projects.
      const damaged = join(this.mediaDir, 'damaged-' + randomUUID())
      copyFileSync(path, damaged)
    }
    atomicWrite(path,bytes)
    if (digest(limitedRead(path,bytes.length)) !== key) throw new Error('Ошибка записи ресурса')
  }

  async put(id: string, name: string, bytes: Uint8Array) {
    if (!this.db.prepare('SELECT 1 FROM project WHERE id=?').get(projectId.parse(id))) throw new Error('Мир не найден')
    const data = Buffer.from(bytes)
    const file = await inspectFile(name, data, this.decode)
    this.storeBytes(file.key, data)
    this.transaction(() => this.register(id, file))
    return file
  }

  private checkFiles(id: string, files: Map<string, FileInfo>, full: boolean) {
    const statement = this.db.prepare('SELECT mime,size FROM resource WHERE project=? AND key=?')
    for (const f of files.values()) {
      const row = statement.get(id, f.key)
      if (!row || f.size !== row.size || f.mime !== row.mime) throw new Error('Отсутствует или изменена версия ресурса')
      if (full) this.readFile(id, f.key)
      else if (statSync(join(this.mediaDir,f.key)).size !== f.size) throw new Error('Файл ресурса изменён')
    }
  }

  readFile(id: string, key: string) {
    const row = this.db.prepare('SELECT mime,size FROM resource WHERE project=? AND key=?').get(projectId.parse(id), keySchema.parse(key))
    if (!row) throw new Error('Ресурс не найден')
    const bytes = limitedRead(join(this.mediaDir, key), Number(row.size))
    if (bytes.length !== row.size || digest(bytes) !== key) throw new Error('Контрольная сумма ресурса не совпадает')
    return {mime:String(row.mime), bytes}
  }

  archive(id: string) {
    const record = this.record(id), blobs = new Map<string, Buffer>()
    this.checkFiles(id, record.files, false)
    for (const key of record.files.keys()) blobs.set(key, this.readFile(id, key).bytes)
    return pack(record.info.name, record.info.revision, record.json, blobs)
  }

  exportProject(id: string, path: string) { atomicWrite(path, this.archive(id)) }
  exportFile(id: string, key: string, path: string) { atomicWrite(path, this.readFile(id, key).bytes) }

  async importArchive(bytes: Buffer, restoring = false) {
    const { name, data, files } = unpack(bytes)
    const record = validate(data)
    if (files.size !== record.files.size) throw new Error('Состав архива не совпадает с проектом')
    for (const file of record.files.values()) {
      const source = files.get(file.key)
      if (!source || source.length !== file.size || (await inspectFile(file.name, source, this.decode)).mime !== file.mime)
        throw new Error('Архив содержит неверный ресурс')
    }
    return this.insert(restoring ? name.slice(0, 160) + ' (восстановлен)' : name, record, files)
  }

  importProject(path: string) { return this.importArchive(limitedRead(path, archiveLimit)) }

  backup(id: string) {
    const path = join(this.backupDir, projectId.parse(id) + '-' + Date.now() + '-' + randomUUID() + '.gms.zip')
    this.exportProject(id, path)
    return path
  }

  restore(id: string) {
    projectId.parse(id)
    const latest = readdirSync(this.backupDir).filter(n => n.startsWith(id + '-') && n.endsWith('.gms.zip')).sort().at(-1)
    if (!latest) throw new Error('Для этого мира нет резервных копий')
    return this.importArchive(limitedRead(join(this.backupDir, latest), archiveLimit), true)
  }
}

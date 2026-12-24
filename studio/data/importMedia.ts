import {readZip,ImportError,fail,parts} from './archive'
export {ImportError,readZip} from './archive'
export async function extract(file:File,budget:number){
 if(typeof Worker==='undefined')return readZip(new Uint8Array(await file.arrayBuffer()),budget)
 const url=URL.createObjectURL(new Blob([__ZIP_WORKER__],{type:'text/javascript'}))
 const worker=new Worker(url)
 try{
  return await new Promise<ReturnType<typeof readZip>>((resolve,reject)=>{
   worker.onmessage=({data})=>data.error?reject(new ImportError(data.error)):resolve(data)
   worker.onerror=()=>reject(new ImportError('Не удалось распаковать ZIP'))
   worker.postMessage({file,budget})
  })
 }finally{worker.terminate();URL.revokeObjectURL(url)}
}
import { media } from './io'
import type { Asset } from './model'

const MB = 1024 ** 2
const types: Record<string, string> = {
  png: 'image/png',
  jpeg: 'image/jpeg',
  jpg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  mp3: 'audio/mpeg',
  ogg: 'audio/ogg',
  wav: 'audio/wav',
  flac: 'audio/flac',
  m4a: 'audio/mp4',
  aac: 'audio/aac',
  opus: 'audio/ogg',
  webm: 'video/webm',
  mp4: 'video/mp4',
  ogv: 'video/ogg',
  mov: 'video/quicktime',
  m4v: 'video/mp4',
}
export type InputFile = { file: File; path?: string }
export async function fromDrop(dt: DataTransfer) {
  const found: InputFile[] = []
  const roots = Array.from(dt.items)
    .map((x) => x.webkitGetAsEntry())
    .filter((x) => !!x)
  if (!roots.length) return Array.from(dt.files, (file) => ({ file }))
  async function visit(entry: FileSystemEntry) {
    if (found.length >= 2500) fail('Не более 2500 файлов')
    if (entry.isFile) {
      const file = await new Promise<File>((ok, no) => (entry as FileSystemFileEntry).file(ok, no))
      found.push({ file, path: entry.fullPath.slice(1) })
    } else {
      const reader = (entry as FileSystemDirectoryEntry).createReader()
      for (;;) {
        const batch = await new Promise<FileSystemEntry[]>((ok, no) => reader.readEntries(ok, no))
        if (!batch.length) break
        for (const child of batch) await visit(child)
      }
    }
  }
  for (const root of roots) await visit(root)
  return found
}
export async function readBatch(input: InputFile[], accept: Asset['kind'][], fallback = '') {
  const files: Asset[] = [],
    paths: string[] = [],
    pending: { file: File; folder: string }[] = []
  let skipped = 0,
    total = 0,
    count = 0
  function add(f: File, path: string) {
    if (++count > 2500) fail('Не более 2500 записей')
    const route = parts(path)
    if (path.endsWith('/')) {
      paths.push(route.join(' / '))
      return
    }
    const name = route.pop()!
    const type =
      types[name.split('.').at(-1)!.toLowerCase()] ||
      (/^(audio|video)\/[a-z0-9.+-]+$/i.test(f.type) || /^image\/(gif|jpeg|webp|png)$/i.test(f.type)
        ? f.type
        : '')
    if (typeof type !== 'string' || !accept.includes(type.split('/')[0] as Asset['kind']) || !f.size) {
      skipped++
      return
    }
    if(f.size>760*MB)fail('Файл не поместится в архив проекта · до 760 МиБ медиа')
    if(type.startsWith('image/')&&f.size>382*MB)fail('Изображение превышает размер строки JSON Chromium после кодирования')
    pending.push({ file: new File([f], name, { type }), folder: route.join(' / ') || fallback })
  }
  if (input.length > 2500) fail('Не более 2500 файлов')
  for (const { file, path } of input) {
    const relative = path || file.webkitRelativePath || file.name
    if (/\.gmsdesk$/i.test(file.name)) fail('Откройте проект через «Проекты → Открыть копию»')

    if (/\.zip$/i.test(file.name)) {
      if(file.size>768*MB)fail('ZIP превышает предел архива проекта · 768 МиБ')
      const {result,size}=await extract(file,760*MB-total)
      total += size
      const prefix = relative.slice(0, relative.lastIndexOf('/') + 1)
      for (const [name, bytes] of Object.entries(result))
        add(new File([new Uint8Array(bytes)], name), prefix + name)
    } else {
      add(file, relative)
    }
  }
  if (!pending.length && !paths.length) fail('Нет подходящих файлов')
  try {
    for (const { file, folder } of pending) files.push(await media(file, folder))
    return { files, paths, skipped }
  } catch (e) {
    revoke(files)
    throw e
  }
}
export function revoke(files: Asset[]) {
  for (const a of files) if (a.binary) URL.revokeObjectURL(a.src)
}

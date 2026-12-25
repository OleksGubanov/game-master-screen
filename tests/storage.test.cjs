const {test} = require('node:test')
const assert = require('node:assert/strict')
const {mkdtempSync, rmSync, writeFileSync, readFileSync, readdirSync} = require('node:fs')
const {tmpdir} = require('node:os')
const {join} = require('node:path')
const {spawnSync} = require('node:child_process')
const {DatabaseSync} = require('node:sqlite')
const {zipSync} = require('fflate')
const {Storage} = require('../dist/app/storage.cjs')
const {pack, unpack} = require('../dist/app/archive.cjs')
const {inspectFile} = require('../dist/app/media.cjs')
const {entity, commit, newProject, undo} = require('../dist/test/domain.cjs')

function fixture(t) {
  const path = mkdtempSync(join(tmpdir(),'gms-test-'))
  // Image decoding is exercised separately in Chromium. No fake decoder accepts
  // an image in this fixture.
  const store = new Storage(path, async () => false)
  t.after(() => { store.close(); rmSync(path,{recursive:true,force:true}) })
  return {store,path}
}

test('SQLite • ошибочная транзакция, повтор записи и защита от устаревшей ревизии',t => {
  const {store,path} = fixture(t)
  const {info:{id},data} = store.create('Мир',newProject())
  const db = new DatabaseSync(join(path,'studio.sqlite'))
  db.exec(`CREATE TRIGGER fail AFTER UPDATE ON project BEGIN SELECT RAISE(ABORT,'write failure'); END;`)
  data.drafts.title = 'ввод без Enter'
  assert.throws(() => store.save(id,0,data),/write failure/)
  assert.equal(store.load(id).info.revision,0)
  assert.deepEqual(store.load(id).data.drafts,{})
  db.exec('DROP TRIGGER fail')
  db.close()
  assert.equal(store.save(id,0,data),1)
  assert.throws(() => store.save(id,0,newProject()),/ревизий/)
  assert.equal(store.load(id).data.drafts.title,data.drafts.title)
})

test('SQLite • запуск после прерывания процесса в незакрытой транзакции',t => {
  const path = mkdtempSync(join(tmpdir(),'gms-crash-'))
  t.after(() => rmSync(path,{recursive:true,force:true}))
  const code = `
    const {Storage} = require(process.argv[1])
    const {newProject} = require(process.argv[2])
    const db = new Storage(process.argv[3],async () => false)
    const {info:{id},data} = db.create('До сбоя',newProject())
    data.drafts.field = "восстановить"
    db.save(id,0,data)
    const raw = new (require('node:sqlite').DatabaseSync)(require('node:path').join(process.argv[3],'studio.sqlite'))
    raw.exec("BEGIN IMMEDIATE; UPDATE project SET payload='bad',revision=2")
    process.exit(13)
  `
  const result = spawnSync(process.execPath,['-e',code,require.resolve('../dist/app/storage.cjs'),
    require.resolve('../dist/test/domain.cjs'),path],{encoding:'utf8'})
  assert.equal(result.status,13,result.stderr)
  const store = new Storage(path,async () => false)
  try {
    const [saved] = store.list()
    assert.equal(saved.revision,1)
    assert.equal(store.load(saved.id).data.drafts.field,'восстановить')
  } finally { store.close() }
})

test('AC-01 • архив, история файлов, независимая копия и восстановление в пустом профиле',async t => {
  const {store,path} = fixture(t)
  const {store:target} = fixture(t)
  const {info:{id},data} = store.create('Перенос',newProject())
  const old = await store.put(id,'Лист.txt',Buffer.from('старая версия'))
  const file = await store.put(id,'Лист.txt',Buffer.from('новая версия'))
  const resource = entity('asset','Лист',{file:old})
  let p = commit(data,{type:'create',node:resource})
  const replaced = commit(p,{type:'patch',id:resource.id,patch:{file}})
  p = commit(undo(replaced),{type:'patch',id:resource.id,patch:{name:'Ветка 2'}})
  p.drafts.note = 'ещё не закончено'
  store.save(id,0,p)
  const backup = store.backup(id)
  const restored = await store.restore(id)
  assert.notEqual(restored.info.id,id)
  assert.equal(restored.info.revision,0)
  assert.equal(restored.data.branches.length,2)
  const copy = await target.importProject(backup)
  assert.equal(copy.data.drafts.note,p.drafts.note)
  assert.equal(copy.data.head,p.head)
  assert.notEqual(copy.info.id,id)
  assert.equal(target.readFile(copy.info.id,old.key).bytes.toString(),'старая версия')
  assert.equal(target.readFile(copy.info.id,file.key).bytes.toString(),'новая версия')
  assert.equal(readdirSync(join(path,'media')).length,2)
  assert.throws(() => target.readFile(id,file.key))
  assert.throws(() => store.readFile(id,'../../secret'))
  assert.throws(() => store.readFile(restored.info.id,'0'.repeat(64)))
  assert.equal(store.load(id).info.revision,1)
})

test('A-09 • ZIP с некорректной историей и корректными SHA и CRC не заменяет оригинал',async t => {
  const {store} = fixture(t)
  const hero = entity('person','Участник')
  const p = commit(commit(newProject(),{type:'create',node:hero}),{type:'hp',id:hero.id,delta:-4})
  const {info:{id}} = store.create('Исходный',p)
  for (const corrupt of [
    p => {p.ops[1].id = p.ops[0].id},
    p => {p.ops[0].command.path = ['workspace','selected']},
    p => {p.world.nodes[hero.id].hp += 2},
    p => {p.ops[1].prev = p.ops[1].id},
    p => {p.branches[0].tip = 'unknown'},
    p => {p.format = 99},
  ]) {
    const damaged = structuredClone(p)
    corrupt(damaged)
    const bytes = pack('Мир',1,JSON.stringify(damaged),new Map())
    await assert.rejects(store.importArchive(bytes))
    assert.equal(store.list().length,1)
    assert.equal(store.load(id).data.world.nodes[hero.id].hp,6)
  }
})

test('ZIP • недопустимые имена, дубликаты, рассогласование каталогов, CRC и предел распаковки',t => {
  const {store} = fixture(t)
  const {info:{id}} = store.create('Мир',newProject())
  const valid = store.archive(id)
  assert.equal(unpack(valid).name,'Мир')
  const zip = entries => Buffer.from(zipSync(entries,{level:0}))
  const byte = Uint8Array.of(1)
  for (const name of ['../project.json','/project.json','media/../file','C:/a','MANIFEST.JSON','media\\data']) {
    const bad = zip({'manifest.json':byte,'project.json':byte,[name]:byte})
    assert.throws(() => unpack(bad),/формат/)
  }
  const duplicate = zip({'manifest.json':byte,'project.json':byte,'projecX.json':byte})
  for (let i = duplicate.indexOf('projecX.json'); i >= 0; i = duplicate.indexOf('projecX.json'))
    duplicate.write('project.json',i)
  assert.throws(() => unpack(duplicate),/формат/)
  const mismatch = Buffer.from(valid)
  mismatch[30] ^= 1
  assert.throws(() => unpack(mismatch),/формат/)
  const wrongCRC = Buffer.from(valid)
  const start = wrongCRC.readUInt32LE(wrongCRC.length-6)
  wrongCRC[14] ^= 1
  wrongCRC[start+16] ^= 1
  assert.throws(() => unpack(wrongCRC),/формат/)
  const tiny = Buffer.from(valid)
  tiny.writeUInt32LE(1,22)
  tiny.writeUInt32LE(1,start+24)
  assert.throws(() => unpack(tiny))
  assert.throws(() => unpack(valid.subarray(0,-3)))
})

test('Ресурсы • отсутствующий, подменённый или повреждённый файл',async t => {
  const {store,path} = fixture(t)
  const {info:{id},data} = store.create('Мир',newProject())
  const file = await store.put(id,'Текст.txt',Buffer.from('данные'))
  const p = commit(data,{type:'create',node:entity('asset','Текст',{file})})
  store.save(id,0,p)
  const bytes = store.archive(id)
  assert.equal(unpack(bytes).files.size,1)
  await assert.rejects(store.importArchive(pack('X',0,JSON.stringify(p),new Map())))
  await assert.rejects(store.importArchive(pack('X',0,JSON.stringify(p),new Map([[file.key,Buffer.from('подлог')]]))))
  const original = readFileSync(join(path,'media',file.key))
  const broken = Buffer.from(original)
  broken[0] ^= 1
  writeFileSync(join(path,'media',file.key),broken)
  assert.throws(() => store.load(id),/сумма/)
  assert.throws(() => store.archive(id),/сумма/)
  assert.equal(store.list().length,1)
  const repaired = await store.importArchive(bytes)
  assert.notEqual(repaired.info.id,id)
  assert.deepEqual(store.readFile(id,file.key).bytes,original)
  assert.ok(readdirSync(join(path,'media')).some(n => n.startsWith('damaged-')))
})

test('Ресурсы • заголовки изображения и отказ декодера не дают записать пустышку',async t => {
  const {store,path} = fixture(t)
  const {info:{id}} = store.create('Мир',newProject())
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64')
  let calls = 0
  await assert.rejects(inspectFile('a.png',png,async () => {calls++; return false}))
  assert.equal(calls,1)
  await assert.rejects(store.put(id,'a.png',png))
  await assert.rejects(store.put(id,'b.png',png.subarray(0,20)))
  await assert.rejects(store.put(id,'c.png',Buffer.from('<svg/>')))
  await assert.rejects(store.put(id,'../../f.txt',Buffer.from('x')))
  assert.deepEqual(readdirSync(join(path,'media')),[])
})

test('ZIP • одинаковая дата в обоих заголовках при долгой упаковке',t => {
  let time = Date.now()
  t.mock.method(Date,'now',() => time += 4000)
  const data = newProject()
  const bytes = pack('Мир',0,JSON.stringify(data),new Map())
  assert.deepEqual(unpack(bytes).data,data)
})

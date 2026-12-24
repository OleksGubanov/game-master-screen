"""Offline library, UI / IndexedDB / migrations. Optional old archives and stress fixture."""
import os
import json
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile, ZIP_DEFLATED
from time import perf_counter
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[1]
app = root / 'dist/studio/index.html'
assets = root / 'studio/assets'
with sync_playwright() as pw, TemporaryDirectory() as tmp:
    tmp = Path(tmp)
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH', '/usr/bin/chromium'))
    p = browser.new_page(viewport=dict(width=1440, height=900))
    p.set_default_timeout(10000)
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.route('http://localhost/**', lambda r: r.fulfill(path=app, content_type='text/html'))
    p.goto('http://localhost/')
    title = lambda t: p.get_by_title(t, exact=True).first
    click = lambda t: p.get_by_text(t, exact=True).first.click()
    tiles = p.locator('.amTile')
    dialog = p.locator('dialog.amSheet')
    status = title('Сохранить на устройстве')

    def library():
        p.locator('.appbar nav').get_by_text('Материалы').click()
        p.locator('.amTabs').wait_for()

    def shot(name):
        if dest := os.getenv('STUDIO_SHOTS'):
            p.wait_for_timeout(650)
            p.screenshot(path=Path(dest) / ('assets-' + name + '.jpg'), quality=88)

    def close():
        p.keyboard.press('Escape')
        dialog.wait_for(state='detached')

    def load(file):
        p.locator('.project').click()
        p.locator('dialog input[type=file]').set_input_files(file)
        p.locator('dialog').wait_for(state='detached')
        expect(status).to_have_text('Сохранено')

    def export(name):
        p.locator('.project').click()
        with p.expect_download() as d:
            click('Скачать проект')
        dest = tmp / (name + '.gmsdesk')
        d.value.save_as(dest)
        p.keyboard.press('Escape')
        p.locator('dialog').wait_for(state='detached')
        return dest

    def upload(path):
        p.locator('.am input[type=file]').set_input_files(path)
        expect(p.locator('.amTools .accent')).to_have_text('Импорт', timeout=60000)
        expect(status).to_have_text('Сохранено')

    for old in sys.argv[1:]:
        load(old)
        new = export('migrated')
        with ZipFile(old) as a, ZipFile(new) as z:
            before = json.loads(a.read('world.json'))
            after = json.loads(z.read('world.json'))
            assert before['id'] != after['id']
            for k in ['actors', 'scenes', 'tags']:
                assert before[k] == after[k]
            for x, y in zip(before['assets'], after['assets'], strict=True):
                assert all(y[k] == v for k, v in x.items())
            assert after['catalog']['folders']
            music = next(f['id'] for f in after['catalog']['folders'] if f['name']=='Музыка')
            assert json.loads(z.read('mix.json'))['folders'][music] == 'music'
        load(new)
        p.reload()
        library()
        expect(tiles).to_have_count(len(before['assets']))
        print('OK migrate, export, new copy, restart', old)
    p.locator('.project').click()
    p.get_by_placeholder('Название нового проекта').fill('Путь к маяку')
    p.locator('dialog').get_by_text('Создать', exact=True).click()
    library()
    expect(tiles).to_have_count(0)
    title('По папкам').click()
    for folder in ['Глава 1','Гавань']:
        title('Новая папка').click()
        p.get_by_placeholder('Имя папки').fill(folder)
        dialog.get_by_text('Сохранить', exact=True).click()
        p.locator('.amFolder').get_by_text(folder).click()
    bundle = tmp/'art.zip'
    with ZipFile(bundle,'w',ZIP_DEFLATED) as z:
        z.writestr('Эскизы/',b'')
        for i in range(24):
            z.write(assets / ('hero%d.webp' % (i%8)), ('Герои' if i%2 else 'Горожане')+'/Лицо %02d.webp'%i)
        for i in range(3):
            z.write(assets / ('music%d.ogg'%i),'Музыка/Тема %d.ogg'%i)
        z.write(assets/'hall.webp','Карты/Таверна.webp')
        z.write(assets/'inn.webp','Карты/Фасад.webp')
        z.writestr('test.txt','skip')
        if video := os.getenv('STUDIO_VIDEO'):
            for i in range(2):
                z.write(video,'Видео/Туман %d.webm'%i)
    upload(bundle)
    n=31 if video else 29
    expect(tiles).to_have_count(n)
    p.locator('.amTile img').first.wait_for()
    p.locator('.am').focus()
    p.evaluate("""async () => {
      const canvas=document.createElement('canvas')
      const img=document.querySelector('.amTile img')
      if(img){canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;canvas.getContext('2d').drawImage(img,0,0)}
      const blob=await new Promise(resolve=>canvas.toBlob(resolve))
      const dt=new DataTransfer()
      dt.items.add(new File([blob],'Вставка.png',{type:'image/png'}))
      document.querySelector('.am').dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,bubbles:true}))
    }""")
    n+=1
    expect(tiles).to_have_count(n)
    title('По папкам').click()
    expect(p.locator('.amFolder').filter(has_text='Эскизы')).to_have_count(1)
    title('Все ресурсы').click()
    tiles.filter(has_text='Лицо 00').click()
    tiles.filter(has_text='Лицо 01').click(modifiers=['Control'])
    side=p.locator('.editorSide')
    title('Назначить теги').click()
    expect(dialog).to_have_count(0)
    p.get_by_placeholder('Найти или создать тег').fill('Принц')
    p.get_by_label('Категория нового тега').select_option('')
    p.get_by_placeholder('Имя новой категории').fill('Двор')
    click('Создать и назначить «Принц»')
    expect(side.locator('.sideBody button[aria-pressed=true]')).to_have_count(1)
    title('Скрыть · N').click()
    p.keyboard.press('Control+z')
    expect(p.locator('.amChips')).to_have_count(0)
    p.keyboard.press('Control+y')
    expect(p.locator('.amChips')).to_have_count(2)
    title('По тегам').click()
    p.locator('.amAlbum').filter(has_text='Принц').click()
    expect(tiles).to_have_count(2)
    title('Новая вкладка').click()
    p.get_by_placeholder('Название вкладки').fill('Двор принца')
    click('Добавить условие')
    dialog.get_by_label('Условие',exact=True).first.select_option('tag')
    click('И')
    dialog.get_by_label('Условие',exact=True).nth(1).select_option('kind')
    click('ИЛИ')
    p.get_by_placeholder('Часть имени').fill('Тема')
    if os.getenv('STUDIO_SHOTS'):
        p.locator('.amSheet .modalToast').wait_for(state='hidden')
    shot('rules')
    click('Применить')
    expect(tiles).to_have_count(5)
    title('Список').click()
    title('Горизонтальные ряды').click()
    title('Сетка').click()
    title('Двор принца').click(button='right')
    click('Настроить')
    p.get_by_label('Группировка').select_option('types')
    click('Применить')
    expect(p.locator('.amAlbum')).to_have_count(2)
    title('Закрыть · Двор принца').click()
    title('Вернуть вкладку').click()
    dialog.get_by_text('Двор принца',exact=True).click()
    expect(p.locator('.amAlbum')).to_have_count(2)
    title('По типам файлов').click()
    shot('types')
    title('Все ресурсы').click()
    shot('grid')
    for name,selector in [('Лицо 00','img'),('Тема 0','audio')]+([('Туман 0','video')] if video else []):
        tiles.filter(has_text=name).click()
        title('Предпросмотр · Пробел').click()
        preview=p.locator('.audition') if selector=='audio' else side
        preview.locator(selector).wait_for(state='attached')
        if selector!='img':
            preview.locator(selector).evaluate('''el=>new Promise((resolve,reject)=>{
                if(el.readyState>=2)return resolve()
                el.onloadeddata=resolve
                el.onerror=()=>reject(Error('decode'))
                setTimeout(()=>reject(Error('preview timeout')),5000)
            })''')
        if selector=='audio': title('Остановить пробу').click()
        else: title('Скрыть · N').click()
    title('Переместить').click()
    p.get_by_label('Папка назначения').select_option(label='Глава 1')
    side.get_by_text('Переместить',exact=True).click()
    expect(status).to_have_text('Сохранено')
    p.reload()
    library()
    expect(tiles).to_have_count(n)
    title('Двор принца').click()
    expect(p.locator('.amAlbum')).to_have_count(2)
    copy = export('roundtrip')
    if video:
        with ZipFile(copy) as z:
            videos=[a for a in json.loads(z.read('world.json'))['assets'] if a['kind']=='video']
            assert len(videos)==2 and all(z.read('audio/'+a['id'])==Path(video).read_bytes() for a in videos)
    load(copy)
    library()
    expect(tiles).to_have_count(n)
    title('По тегам').click()
    p.locator('.amAlbum').filter(has_text='Принц').click()
    expect(tiles).to_have_count(2)
    print('OK ZIP, nested folders, paste, tags, history, rules, views, previews, restart, copy',n)
    title('Все ресурсы').click()
    p.keyboard.press('F2')
    side=p.locator('.editorSide')
    tiles.filter(has_text='Таверна').dblclick()
    if not side.get_by_text('Новый вид сцены',exact=True).count():
        p.keyboard.press('F2')
    side.get_by_text('Обложка сцены').click()
    side.get_by_text('Новый вид сцены').click()
    tiles.filter(has_text='Таверна').click(button='right')
    click('Переименовать')
    side.get_by_label('Название',exact=True).fill('Гостиница')
    title('Скрыть · N').click()
    title('Переместить').click()
    p.get_by_label('Папка назначения').select_option(label='Корень проекта')
    side.get_by_text('Переместить',exact=True).click()
    title('Удалить выделенные · Del').click()
    expect(dialog).to_contain_text('Карта ·')
    expect(dialog).to_contain_text('Обложка ·')
    expect(dialog.get_by_text('Удалить из проекта')).to_have_count(0)
    close()
    title('Снять выделение · Esc').click()
    title('Категории и теги').click()
    side.get_by_text('Принц',exact=True).click()
    side.get_by_text('Удалить',exact=True).click()
    expect(side).to_contain_text('Двор принца')
    click('Подтвердить удаление')
    title('Скрыть · N').click()
    expect(tiles).to_have_count(n)
    expect(p.locator('.amChips')).to_have_count(0)
    p.keyboard.press('Control+z')
    expect(p.locator('.amChips')).to_have_count(2)
    print('OK one file for map and cover, rename, move, blocked delete, tag consequences and undo')
    if os.getenv('STUDIO_STRESS'):
        with ZipFile(bundle,'w') as z:
            for i in range(400):
                z.write(assets / ('hero%d.webp'%(i%8)),'Группа %d/Страж %03d.webp'%(i%20,i))
        t=perf_counter()
        upload(bundle)
        expect(tiles).to_have_count(n+400)
        print('400 files import + save + DOM, ms',round(1000*(perf_counter()-t)))
        samples=[]
        for _ in range(7):
            samples.append(p.evaluate("""async ()=> {
              const input=document.querySelector('.amSearch input')
              const start=performance.now()
              const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set
              set.call(input,input.value?'':'Страж 03')
              input.dispatchEvent(new Event('input',{bubbles:true}))
              await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)))
              return [Math.round(performance.now()-start),document.querySelectorAll('.amTile').length]
            }"""))
        print('Search and reset to two RAF, ms / cards',samples,'mounted players',p.locator('.am video,.am audio').count())
        assert samples[0][1]==10
    assert not errors,errors

"""Exercise real UI, offline URL copies, duplicate paths, cancellation and IndexedDB."""
from pathlib import Path
import os, tempfile, time
from zipfile import ZipFile
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[1]
with sync_playwright() as pw, tempfile.TemporaryDirectory() as tmp:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'))
    p = browser.new_page()
    p.set_default_timeout(10000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.route('http://localhost/**',lambda r:r.fulfill(path=root/'dist/studio/index.html',content_type='text/html'))
    p.goto('http://localhost/')
    def library():
        p.locator('.appbar nav').get_by_text('Материалы').click()
    library()
    picker=p.locator('.am input[type=file]')
    tiles=p.locator('.amTile')
    dialog=p.locator('dialog')
    title=lambda s:p.get_by_title(s,exact=True).first
    zipfile=Path(tmp)/'in.zip'
    with ZipFile(zipfile,'w') as z:
        for directory in ('A','B/C'):
            z.write(root/'studio/assets/hero1.webp',directory+'/same.webp')
    picker.set_input_files(zipfile)
    expect(tiles.filter(has_text='same.webp')).to_have_count(2)
    for choice in ('Отменить импорт','Пропустить','Использовать существующий','Заменить содержимое','Сохранить оба'):
        picker.set_input_files(zipfile)
        expect(dialog).to_contain_text('A / same.webp')
        dialog.locator('input[type=checkbox]').check()
        dialog.get_by_text(choice,exact=True).click()
        expect(dialog).to_have_count(0)
        expect(p.locator('.amTools .accent')).to_have_text('Импорт')
        expect(tiles.filter(has_text='same (2).webp')).to_have_count(2 if choice=='Сохранить оба' else 0)
    p.keyboard.press('Control+z')
    expect(tiles.filter(has_text='same (2).webp')).to_have_count(0)
    # Cancel a pending URL request and verify that a late response has no effect.
    pending=[]
    p.route('https://example.org/late.webp',lambda route:pending.append(route))
    title('Импорт по ссылке').click()
    dialog.locator('input[type=url]').fill('https://example.org/late.webp')
    with p.expect_request('https://example.org/late.webp'):
        dialog.get_by_text('Загрузить',exact=True).click()
    p.keyboard.press('Escape')
    expect(dialog).to_have_count(0)
    assert pending
    pending[0].fulfill(path=root/'studio/assets/hero2.webp',content_type='image/webp',
        headers={'Access-Control-Allow-Origin':'*'})
    expect(tiles.filter(has_text='late.webp')).to_have_count(0)
    # Only the remote HTTP response is simulated.
    p.route('https://example.org/**',lambda route:route.fulfill(path=root/'studio/assets/hero2.webp',
        content_type='image/webp',headers={'Access-Control-Allow-Origin':'*'}))
    title('Импорт по ссылке').click()
    dialog.locator('input[type=url]').fill('https://example.org/offline.webp')
    dialog.get_by_text('Загрузить',exact=True).click()
    expect(tiles.filter(has_text='offline.webp')).to_have_count(1)
    expect(tiles.filter(has_text='late.webp')).to_have_count(0)
    expect(title('Сохранить на устройстве')).to_have_text('Сохранено')
    p.unroute('https://example.org/**')
    p.reload()
    library()
    tiles.filter(has_text='offline.webp').dblclick()
    expect(p.locator('.editorSide img.art')).to_have_attribute('src',__import__('re').compile('^data:image/webp'))
    if os.getenv('STUDIO_LARGE'):
        # Synthetic payload measures storage only, no decoder or sound required.
        start=time.perf_counter()
        p.evaluate("""()=>{const dt=new DataTransfer(),blank=new Uint8Array(129*1024*1024);
          for(const name of ['one','two'])dt.items.add(new File([blank],name+'.webm',{type:'video/webm'}));
          const input=document.querySelector('.am input[type=file]');input.files=dt.files;
          input.dispatchEvent(new Event('change',{bubbles:true}))}""")
        expect(tiles.filter(has_text='.webm')).to_have_count(2,timeout=90000)
        expect(title('Сохранить на устройстве')).to_have_text('Сохранено',timeout=90000)
        print('258 MiB import and save, seconds',round(time.perf_counter()-start,2))
        p.reload()
        library()
        expect(tiles.filter(has_text='.webm')).to_have_count(2)
    # Switch to a new, empty project while a real resource ZIP is still in flight.
    p.evaluate("""()=>{
        const post=Worker.prototype.postMessage
        Worker.prototype.postMessage=function(msg,...rest){
          if(msg.project)return post.call(this,msg,...rest)
          this.addEventListener('message',()=>window.readComplete=true)
          window.releaseArchive=()=>post.call(this,msg,...rest)
        }
    }""")
    picker.set_input_files(zipfile)
    p.wait_for_function('()=>!!window.releaseArchive')
    p.locator('.project').click()
    p.get_by_placeholder('Название нового проекта').fill('Без ресурсов')
    dialog.get_by_text('Создать',exact=True).click()
    expect(dialog).to_have_count(0)
    library()
    p.evaluate('()=>window.releaseArchive()')
    p.wait_for_function('()=>window.readComplete')
    expect(tiles).to_have_count(0)
    expect(dialog).to_have_count(0)
    p.reload()
    library()
    expect(tiles).to_have_count(0)
    print('OK late import after project change')
    assert not errors, errors
    browser.close()
    print('OK paths, apply all, cancellation, undo, local URL copy and reload')

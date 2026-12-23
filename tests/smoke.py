"""Exercise the offline app in isolated Chromium profiles. No adventure files needed."""
import os
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright

APP = (Path(__file__).resolve().parents[1] / "index.html").as_uri()


def roll_from_panel(page, die):
    direct = page.locator('#roll15').get_by_text(die, exact=True)
    if direct.is_visible():
        direct.click()
    else:
        page.locator('#roll15 .more17').click()
        page.locator('#pop7').get_by_text('Бросить '+die, exact=True).click()


def check_adaptive(page):
    page.get_by_text("Сыграть · Таверна", exact=True).click()
    page.wait_for_function("mixer?.ready && areaOf('map')!==undefined")
    page.locator('#spaceBar').get_by_text("Бой", exact=True).click()
    count = page.get_by_label('Количество на пульте')
    count.fill('4')
    for w, height in [(861,106), (1173,128), (1579,207), (906,134)]:
        page.set_viewport_size(dict(width=w, height=752))
        page.evaluate("size=>consoleHeight(size)",height)
        page.evaluate("()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))")
        assert count.input_value()=='4' and count.evaluate('el=>el===document.activeElement')
        assert page.evaluate("""()=>{
          const box=e=>e.getBoundingClientRect()
          const roll=box(document.querySelector('[data-module=roll]'))
          return [...$('roll15').querySelectorAll('select,input,button')].filter(b=>b.offsetWidth).every(b=>{
            const r=box(b)
            return r.width>10&&r.left>=roll.left-1&&r.right<=roll.right+1&&r.top>=roll.top-1&&r.bottom<=roll.bottom+1
          })&&[...document.querySelectorAll('#pad12 .padList,#soundPads .padList,.mapActions,#roll15 .rollBar15')].every(
            row=>row.scrollWidth<=row.clientWidth+1&&row.scrollHeight<=row.clientHeight+1)
        }"""),(w,height)
    # A custom split must retain a usable mode selector and the same roll parameters.
    page.locator('[data-module=roll]').evaluate("e=>e.style.flex='0 0 5.5rem'")
    page.wait_for_selector('#roll15 .more17')
    assert page.get_by_label('Режим на пульте').evaluate(
        "e=>e.clientWidth>=e.closest('.unit16').clientWidth*.9")
    assert not page.locator('#roll15').get_by_text('d100', exact=True).is_visible()
    page.locator('#roll15 .more17').click()
    page.locator('[data-module=roll]').dispatch_event('scroll')
    page.locator('#pop7').get_by_text('Бросить d100', exact=True).click()
    assert page.evaluate("lastDice.args[0]===100 && lastDice.args[1]===4")
    page.keyboard.press('Escape')
    page.locator('#spaceBar').get_by_text("За столом",exact=True).click()
    page.evaluate("""()=>{
      const pads=sceneInfo().pads
      pads.push(...Array.from({length:12},(_,i)=>({...pads[1],title:'Сцена '+i})))
      drawPads()
    }""")
    page.locator('#pad12 .more17').click()
    page.locator('#pop7').get_by_text('Сцена 11',exact=True).click()
    assert page.locator('#pop7').is_hidden()
    # The narrow map uses the same command via overflow without losing context.
    page.locator(".mapActions").evaluate("el=>el.style.maxWidth='20em'")
    page.locator('.mapActions .more17').click()
    page.locator('#pop7').get_by_text('Список карт с поиском').click()
    page.locator('#give input').fill('этаж')
    assert page.locator('#give .mapItem:visible').count()==1
    page.keyboard.press('Escape')
    page.evaluate("toggleEdit();smallEdit('pin',s.map,1)")
    title=page.locator('#minor input[type=text]').first
    title.fill('Путь в погреб')
    page.locator('#minor').evaluate("el=>el.style.width='22rem'")
    assert title.evaluate("el=>el===document.activeElement && el.value==='Путь в погреб'")
    assert page.locator('#minor').evaluate("el=>el.scrollWidth<=el.clientWidth+1")
    title.fill('   ')
    title.press('Enter')
    assert title.get_attribute('aria-invalid')=='true'
    title.fill('Лестница')
    page.locator('#pointTarget').select_option('')
    assert not page.locator('#pointExit14').is_visible()
    page.locator('#minor .point14 input').first.fill('124')
    page.locator('#save7').click()
    assert page.locator('#minor .point14 input').first.evaluate("el=>el===document.activeElement")
    page.evaluate("editHere('maps')")
    marker=page.locator('#studio .edmap button').first
    marker.click()
    assert page.locator('#pin0 input').first.evaluate('el=>el===document.activeElement')
    x=page.locator('#pin0 input[type=number]').first
    x.fill('45.2')
    assert marker.evaluate("el=>el.style.left==='45.2%'")
    marker.scroll_into_view_if_needed()
    r=marker.bounding_box()
    page.mouse.move(r['x']+10,r['y']+10)
    page.mouse.down()
    page.mouse.move(r['x']+41,r['y']+10,steps=5)
    page.mouse.up()
    assert float(x.input_value())>45.2
    assert page.evaluate("ed.maps[ix].points[0].x===parseFloat(document.querySelector('.edmap button').style.left)")
    page.evaluate("""()=>{
      endEditor()
      const tab=addWorkspace(newSpace('map'))
      switchSpace(tab);switchSpace(0)
      if(!s.workspaceTabs.includes(spaceKey(spaces.items[tab])))throw Error('tab disappeared')
    }""")
    page.close()
    print("OK  Adaptive battle controls, overflow, draft focus, pin coordinates and pinned tabs")



def check_workspace(page):
    def workspace(name):
        page.locator("#spaceBar").get_by_text(name, exact=True).click()

    def views():
        return page.locator(".area").evaluate_all("list=>list.map(el=>el.dataset.view)")

    def pick(path, name):
        page.locator(f'.area[data-path="{path}"] .pickType').click()
        page.locator("#pop7").get_by_text(name, exact=True).click()

    def drag(selector, dx, dy):
        box = page.locator(selector).bounding_box()
        x, y = box["x"] + box["width"]/2, box["y"] + box["height"]/2
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x + dx, y + dy, steps=6)
        page.mouse.up()

    def again():
        page.reload()
        page.locator("#projects").get_by_text("Играть", exact=True).click()
        page.wait_for_selector("#main .area")

    page.get_by_text("Из шаблона", exact=True).click()
    page.get_by_text("Сохранить", exact=True).click()
    page.wait_for_selector("#board")
    assert page.locator("#brand").inner_text() == page.evaluate("d.a.title")
    page.locator("#projectMenu").click()
    assert page.locator("#loader").is_visible()
    page.locator("#loader [aria-current=true]").click()
    assert not page.locator("#loader").is_visible()
    page.locator("#projectMenu").click()
    page.locator("#loader").get_by_text("Управление проектами", exact=True).click()
    page.locator("#loader .project").get_by_text("Играть", exact=True).click()
    assert not page.locator("#loader").is_visible()
    page.locator("#appPrefs").click()
    assert page.locator("#prefs").is_visible()
    page.locator("#prefs aside").get_by_text("Окна", exact=True).click()
    page.get_by_label("Открытие · Лист героя",exact=True).select_option("ask")
    page.get_by_label("Открытие · Сценарий",exact=True).select_option("ask")
    page.keyboard.press("Escape")
    assert page.evaluate("""() => {
      const clock=$('localClock')
      const original=window.Date
      try {
        window.Date=class extends original {constructor(){super(2026,0,1,0,7)}}
        liveCheck()
        return clock.innerText==='00:07' && clock.dateTime==='00:07'
      } finally { window.Date=original; updateClock() }
    }""")
    page.locator("#mainMenu").click()
    page.locator("#pop7").get_by_text("Партия", exact=True).click()
    page.locator("#drawer").get_by_text("Добавить", exact=True).first.click()
    page.locator("#drawer [aria-label=Закрыть]").click()
    page.get_by_text("Весь отряд", exact=True).click()
    assert page.evaluate("board().tokens.length===1")
    for width, height in ((1366, 768), (1093, 614)):
        page.set_viewport_size({"width": width, "height": height})
        for name in ("Чтение", "Показ", "Карта", "Ширма"):
            workspace(name)
            page.wait_for_function("""()=>document.querySelector('#main').getBoundingClientRect().bottom<=innerHeight+1""")
            assert page.evaluate("""() => {
              const rect = id => document.getElementById(id).getBoundingClientRect()
              const area = document.querySelector('[data-view=map] .areaBody').getBoundingClientRect()
              return !scrollY && rect('board').height>50 && rect('viewport').bottom<=area.bottom+1 &&
                rect('board').width>=rect('viewport').width-1 && rect('board').height>=rect('viewport').height-1 &&
                [...document.querySelectorAll('#bar, .areaHead, .areaBody')].every(el=>el.scrollWidth<=el.clientWidth+1)
            }"""), (width, name)
    for width in (860, 1001, 1093, 1280, 1321, 1366):
        page.set_viewport_size({"width": width, "height": 614})
        assert page.locator("#spaceBar").evaluate("el=>el.scrollWidth<=el.clientWidth+1"), width
        assert page.evaluate("""() => {
          const r=id=>$(id).getBoundingClientRect()
          return r('appPrefs').right<=r('mainMenu').left && r('projectMenu').right<=r('spaceBar').left &&
            r('spaceManage').right<=r('localClock').left && r('localClock').right<=r('watch14').left && r('watch14').right>innerWidth-24 &&
            r('bar').height>0 && r('bar').bottom===r('main').top && r('main').bottom===r('playBar').top &&
            r('playBar').height===dock.footer && Math.abs(r('playBar').bottom-innerHeight)<1
        }"""), width
    page.set_viewport_size({"width": 1093, "height": 614})
    assert views() == ["book", "map", "people"]
    drag("[data-path=ba] .bl", 8, -245)
    assert views() == ["book", "map", "map", "people"]
    assert page.locator(".tableShelf,.body7,[data-notes]").count() == 0
    page.locator('[data-path=bab] [aria-label="Рука"]').click()
    assert page.locator('[data-path=baa] [aria-label="Жетоны и выбор"].picked').count() == 1
    page.locator('[data-path=bab] [aria-label="Настройки карты"]').click()
    page.locator('#prefs [aria-label="Край панели этого окна"]').select_option("right")
    page.locator("#prefs [aria-label='Закрыть']").click()
    assert page.locator(".mapZone").evaluate_all("els=>els.map(el=>el.dataset.edge)") == ["left", "right"]
    # Change the lower copy to a different editor, then the map itself.
    pick("bab", "Заметки")
    notes = page.locator(".areaBody [data-notes]")
    notes.fill("Мастер · мост закрыт")
    pick("baa", "Журнал")
    assert views() == ["book", "log", "notes", "people"]
    assert notes.input_value() == "Мастер · мост закрыт"
    page.locator('[data-path=baa] [aria-label="Меню области"]').click()
    page.locator("#pop7").get_by_text("Закрыть область").click()
    assert views() == ["book", "notes", "people"]
    notes.fill("Мастер · мост закрыт до утра")
    page.locator('[data-path=ba] [aria-label="Меню области"]').click()
    page.locator("#pop7").get_by_text("Отменить изменение областей").click()
    assert views() == ["book", "log", "notes", "people"]
    assert notes.input_value() == "Мастер · мост закрыт до утра"
    pick("baa", "Карта")
    page.evaluate("window.stable=[$('board'),document.querySelector('.story7'),document.querySelector('[data-notes]')]")
    page.locator(".actor .pick").first.click()
    assert page.evaluate("stable.every(el=>el.isConnected)")
    page.locator(".actor .pick").first.click()
    drag("[data-path=baa] .br", -8, 45)
    assert views() == ["book", "map", "people"]
    page.locator('[aria-label="Открыть лист героя"]').first.click()
    page.locator("#spacesDialog").get_by_text("Чтение", exact=True).click()
    assert views() == ["map", "book", "sheet"]
    assert page.locator('[aria-label="Персонаж"]').input_value() == page.evaluate("s.current")
    workspace("Карта")
    assert views() == ["map"]
    assert page.locator(".areaBody").evaluate("el=>el.clientHeight>document.getElementById('main').clientHeight*.84")
    # Cancel a link, then explicitly choose a new neighbor. No implicit replacements.
    page.locator('[aria-label="К сценарию карты"]').click()
    page.locator('#spacesDialog [aria-label="Закрыть"]').click()
    assert views() == ["map"]
    page.locator('[aria-label="К сценарию карты"]').click()
    page.locator("#spacesDialog").get_by_text("Справа", exact=True).click()
    assert views() == ["map", "book"]
    page.locator('[data-path=b] [aria-label="Меню области"]').click()
    page.locator("#pop7").get_by_text("Закрыть область").click()
    assert views() == ["map"]
    # A normal click selects a point. A double click uses the configured destination.
    page.locator("#mainMenu").click()
    page.locator("#pop7").get_by_text("Настройки приложения").click()
    page.locator("#prefs aside").get_by_text("Окна", exact=True).click()
    page.locator("#prefs [aria-label='Карточки точки']").select_option("area")
    page.locator("#prefs [aria-label='Закрыть']").click()
    page.locator('#frame [data-pin="0"]').dblclick()
    page.wait_for_selector('#drawer .card')
    assert page.evaluate("pinIndex===0 && !win")
    page.locator('#drawer [aria-label="Закрыть"]').click()
    assert views() == ["map"]
    workspace("Показ")
    page.locator('#frame [data-pin="0"]').dblclick()
    page.wait_for_selector('[data-view=cards] .card')
    assert page.evaluate("!$('drawer').open && !win && $('cardPanel').dataset.group===d.m[s.map].points[0].open")
    workspace("Ширма")
    page.locator(".zoomVal").click()
    page.locator('[aria-label="Приблизить карту"]').click()
    page.locator('[aria-label="Рука"]').click()
    page.locator("#viewport").evaluate("el=>el.scrollLeft=0")
    drag("#viewport", -42, 0)
    assert page.locator("#viewport").evaluate("el=>el.scrollLeft>0")
    page.locator('[aria-label="Жетоны и выбор"]').click()
    page.locator('[aria-label="По центру · заполнить область"]').click()
    assert page.locator(".zoomVal").inner_text() == "Авто"
    page.locator('[aria-label="Список карт с поиском"]').click()
    page.locator('.atlas input').fill("Сцена 2")
    assert page.locator(".atlas .mapItem:visible").count() == 1
    page.locator(".atlas .mapItem:visible").click()
    assert page.evaluate("s.map===d.maps[1].id && !win")
    # The same list remains available for the return trip.
    page.locator('.atlas input').fill("")
    page.locator('.atlas .mapItem').first.click()
    page.locator('[aria-label="Список карт с поиском"]').click()
    assert page.evaluate("s.map===d.maps[0].id && !win")
    page.keyboard.press("F1")
    assert page.locator("#helpPane").is_visible()
    page.locator("#helpPane [aria-label='Закрыть руководство']").click()
    workspace("Записи")
    assert views() == ["book", "notes", "log"]
    assert notes.input_value() == "Мастер · мост закрыт до утра"
    assert not page.locator(".story7 textarea,.mapZone").count()
    page.locator('[aria-label="Действия сцены"]').click()
    page.locator("#pop7").get_by_text("Заметки к сцене").click()
    assert page.locator("[data-path=ba] select").input_value() == page.evaluate("s.page")
    page.locator('[aria-label="Следовать за сценой"]').click()
    pick("bb", "Заметки")
    notes.last.fill("Мастер · два свидетеля")
    assert notes.first.input_value() == notes.last.input_value()
    page.locator("[data-path=bb] select").select_option(index=2)
    notes.last.fill("Другая сцена")
    assert notes.first.input_value() == "Мастер · два свидетеля"
    assert page.evaluate("s.page===d.pages[0].id")
    page.locator("[data-view=book] .primary").last.click()
    assert notes.first.input_value() == "Мастер · два свидетеля"
    page.locator("#workScene").click()
    page.locator("#pop7 button").nth(1).click()
    assert notes.first.input_value() == "Другая сцена"
    page.locator("#workScene").click()
    page.locator("#pop7 button").first.click()
    page.locator('[aria-label="Глава сценария"]').select_option(index=0)
    again()
    assert views() == ["book", "notes", "notes"]
    assert notes.first.input_value() == "Мастер · два свидетеля"
    assert notes.last.input_value() == "Другая сцена"
    page.locator('[data-path=bb] [aria-label="Следовать за сценой"]').click()
    assert notes.last.input_value() == notes.first.input_value()
    pick("bb", "Журнал")
    page.locator('[aria-label="Действия сцены"]').click()
    page.locator("#pop7").get_by_text("На карту", exact=True).click()
    assert not page.locator("#spacesDialog").is_visible()
    assert views() == ["book", "map", "people"]
    page.locator('[aria-label="Весь сценарий"]').click()
    assert page.locator(".story7").count() == 2
    page.locator('[aria-label="По главам"]').click()
    page.locator('[data-path=a] .areaBody').evaluate("el=>el.scrollTop=50")
    page.wait_for_function("document.querySelector('[data-path=a] .areaBody').scrollTop>0")
    previous_scroll = page.locator('[data-path=a] .areaBody').evaluate("el=>el.scrollTop")
    page.keyboard.press("Alt+BracketRight")
    assert views() == ["map", "book", "sheet"]
    page.keyboard.press("Alt+BracketLeft")
    assert views() == ["book", "map", "people"]
    assert page.locator('[data-path=a] .areaBody').evaluate("el=>el.scrollTop") == previous_scroll
    page.locator("#mainMenu").click()
    page.locator("#pop7").get_by_text("Правка", exact=True).click()
    page.locator(".paragraph .pencil").first.click()
    page.locator("#minor textarea").first.fill("У моста виден свет.")
    page.keyboard.press("Escape")
    page.locator(".confirmLocal .primary").click()
    page.wait_for_function("!saving7 && !$('minor').open")
    assert "У моста виден свет." in page.locator(".story7").inner_text()
    page.locator("#editBtn").click()
    page.locator("#mainMenu").click()
    page.locator("#pop7").get_by_text("Записать событие", exact=True).click()
    page.fill("#eventText", "Черновик")
    page.locator("#invite").focus()
    page.keyboard.press("Alt+q")
    assert page.locator("#quick").is_visible()
    page.keyboard.press("Escape")
    assert page.locator("#eventText").input_value() == "Черновик"
    page.mouse.click(3, 3)
    page.get_by_text("Продолжить правку", exact=True).click()
    assert page.locator("#eventText").input_value() == "Черновик"
    page.locator("#noteBox [aria-label=Закрыть]").click()
    page.get_by_text("Не сохранять", exact=True).click()
    assert not page.locator("#noteBox").is_visible()
    page.locator("#spaceManage").click()
    page.fill("#spaceName", "Моя игра")
    page.get_by_text("Создать копию", exact=True).click()
    assert page.locator("#spaceBar [aria-pressed=true]").inner_text() == "Моя игра"
    drag("[data-path=a] .paneTitle", 360, 0)
    assert views() == ["map", "book", "people"]
    assert not notes.count()
    page.locator("[data-path=a] [aria-label='Меню области']").click()
    page.locator("#pop7").get_by_text("Отменить изменение областей").click()
    drag("[data-path=a] .tr", 60, 10)
    assert views() == ["book", "people"]
    page.locator("[data-path=a] [aria-label='Меню области']").click()
    page.locator("#pop7").get_by_text("Отменить изменение областей").click()
    assert views() == ["book", "map", "people"]
    drag("#main > .branch > .gutter", 35, 0)
    assert page.evaluate("layout.ratio>.25")
    page.locator("[data-path=ba] .pickType").click()
    page.locator("#pop7").get_by_text("Карточки", exact=True).click()
    page.locator("[data-path=bb] .pickType").click()
    page.locator("#pop7").get_by_text("Карточки", exact=True).click()
    page.locator("[data-path=ba] nav").first.get_by_text("Бросок", exact=True).click()
    page.locator("[data-path=ba] input[data-group]").fill("4")
    assert page.locator("[data-path=bb] input[data-group]").count() == 0
    page.evaluate("paint()")
    assert page.locator("[data-path=ba] input[data-group]").input_value() == "4"
    workspace("Ширма")
    assert views() == ["book", "map", "people"]
    again()
    assert views() == ["book", "map", "people"]
    assert "У моста виден свет." in page.locator(".story7").inner_text()
    workspace("Записи")
    assert notes.input_value() == "Мастер · два свидетеля"
    workspace("Моя игра")
    assert views() == ["book", "cards", "cards"]
    assert page.evaluate("layout.ratio>.25")
    page.locator("#spaceManage").click()
    page.get_by_label("Удалить раскладку", exact=True).click()
    page.locator(".confirmLocal .primary").click()
    assert page.locator("#spaceBar button").count() == 5
    page.locator("#spaceManage").click()
    page.select_option("#spacePreset", "notes")
    page.locator("#spacesDialog").get_by_text("Создать пространство").click()
    assert views() == ["notes"]
    assert notes.input_value() == "Мастер · два свидетеля"
    page.locator("#spaceManage").click()
    page.locator("#moveLeft").click()
    page.fill("#spaceName", "Мои заметки у старой переправы")
    page.get_by_text("Переименовать", exact=True).click()
    again()
    assert page.locator("#spaceBar button").nth(4).get_attribute("aria-pressed") == "true"
    assert page.locator("#spaceBar button").nth(4).inner_text() == "Мои заметки у старой переправы"
    assert notes.input_value() == "Мастер · два свидетеля"
    page.set_viewport_size({"width": 860, "height": 540})
    for i in range(5):
        page.locator("#spaceManage").click()
        page.fill("#spaceName", f"Отдельная сцена с заметками {i}")
        page.get_by_text("Создать копию", exact=True).click()
    page.wait_for_selector("#spaceLeft")
    assert page.evaluate("""() => {
      const row=$('spaceBar').getBoundingClientRect()
      const box=$('spaceBar').lastElementChild.getBoundingClientRect()
      return box.left>=row.left-1 && box.right<=row.right+1 &&
        $('bar').scrollWidth<=innerWidth && $('spaceManage').getBoundingClientRect().right<innerWidth
    }""")
    page.locator("#spaceLeft").click()
    page.wait_for_selector("#spaceRight:enabled", timeout=1500)
    page.locator("#spaceRight").click()
    assert page.locator("#spaceBar [aria-pressed=true]").inner_text().endswith("4")
    print("OK  Project, settings, local clock, panel geometry, layout ordering and overflow")
    page.evaluate("""()=>{
      localStorage.setItem('мастер.пространства.9',JSON.stringify({active:0,items:[
        {name:'Карта',tree:{id:'old',type:'people'}},
        {name:'Моя ширма',tree:{axis:'y',ratio:.6,a:{type:'map',id:'keep',pins:['log'],lower:'log',folded:false,depth:.35},
          b:{type:'book',id:'book',whole:true}}}]}))
      localStorage.setItem('мастер.вид.6',JSON.stringify({points:'table'}))
    }""")
    again()
    assert views() == ["people"]
    assert page.evaluate("dock.points==='area' && spaces.items.length===4 && spaces.items[0].name==='Карта'")
    workspace("Моя ширма")
    assert views() == ["map", "book"]
    assert page.evaluate("layout.a.id==='keep' && layout.a.pins[0]==='log' && !('lower' in layout.a) && layout.ratio===.6 && layout.b.whole")
    workspace("Карта · 2")
    assert views() == ["map"]
    page.locator("#spaceManage").click()
    page.get_by_label("Удалить раскладку", exact=True).click()
    page.locator(".confirmLocal .primary").click()
    again()
    assert page.locator("#spaceBar button").count() == 3
    page.evaluate("""()=>{
      localStorage.removeItem('мастер.пространства.9')
      localStorage.setItem('мастер.стол.8', JSON.stringify({type:'map',id:'oldPane',pins:['book']}))
    }""")
    again()
    assert page.locator("#spaceBar [aria-pressed=true]").inner_text() == "Моя раскладка"
    assert page.locator('[data-uid=oldPane] .pinRow button').count() == 1
    pick("", "Заметки")
    assert notes.input_value() == "Мастер · два свидетеля"
    # A pane must fit horizontally in any position, including the smallest
    # supported window. Vertical scrolling belongs to the pane, never the page.
    workspace("Ширма")
    expected = "layers composer library dice map scene book toc notes people creatures sheet pins cards log show properties outline media mini music".split()
    assert set(expected) == set(page.evaluate("views.map(([kind]) => kind)"))
    for width, height in ((1366, 768), (1093, 614), (860, 540)):
        page.set_viewport_size({"width": width, "height": height})
        overflows = page.evaluate("""() => {
          const failures = []
          for (const edit of [false,true]) {
            editing=edit
            for (const path of ['a','ba','bb']) {
              const original=nodeAt(path).type
              for (const [kind] of views) {
                setView(path,kind)
                const area=document.querySelector('[data-path='+path+']')
                for (const el of area.querySelectorAll('.areaHead,.areaBody')) {
                  if (el.scrollWidth > el.clientWidth+1)
                    failures.push([edit,path,kind,el.className,el.scrollWidth-el.clientWidth])
                }
              }
              setView(path,original)
            }
          }
          editing=false
          paint()
          return failures
        }""")
        assert not overflows, (width, overflows)
    for path, label in (("a", "Журнал"), ("bb", "Лист героя")):
        page.locator(f"[data-path={path}] .pickType").click()
        page.locator("#pop7").get_by_text(label, exact=True).click(button="right")
        page.locator("#pop7").get_by_text("Закрепить в этом окне").click()
    page.locator("[data-path=a] .pinRow button").click(button="right")
    page.locator("#pop7").get_by_text("Открепить от окна").click()
    assert page.locator(".pinRow button").count() == 1
    assert page.locator("[data-path=bb] .pinRow button").get_attribute("aria-label") == "Лист героя"
    reading = page.locator("[data-path=a] .areaBody")
    reading.evaluate("el=>el.scrollTop=el.scrollHeight")
    reading.hover()
    positions = "[...document.querySelectorAll('[data-scroll]')].map(el=>el.scrollTop)"
    previous = page.evaluate(positions)
    assert previous[0] > 0
    page.mouse.wheel(0, 800)
    page.evaluate("new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true))))")
    assert page.evaluate(positions) == previous
    assert page.evaluate("scrollY") == 0
    print("OK  378 pane combinations, independent pins and scroll containment")
    page.context.close()
    print("OK  Independent editors, navigation, note sync, workspace presets, join, undo and migration")


def check_project_switch(page):
    page.set_viewport_size({"width": 1093, "height": 614})
    page.get_by_text("Из шаблона", exact=True).click()
    page.locator("#studio").get_by_text("Сохранить", exact=True).click()
    page.wait_for_selector("#board")
    local_id = page.evaluate("d.a.id")
    page.locator("#spaceBar").get_by_text("Записи", exact=True).click()
    notes = page.locator("[data-notes]")
    notes.fill("Первая партия")
    with page.expect_popup() as popup:
        page.locator("#sendMap").click()
    player = popup.value
    page.wait_for_function("stage.live?.kind==='map'&&!stage.busy")
    page.locator("#pauseFrame").click()
    before = page.evaluate("[d.a.id,stage.seq,stage.live.id,stage.paused]")
    assert before[3]
    # Electron supplies two equally named files. Only one is available.
    disk_id = page.evaluate("""async () => {
      const other=sample(true)
      const bytes=new Uint8Array(await (await makeZip(await compile(other))).arrayBuffer())
      const name=d.a.title+'.gmadv'
      const recent=['A','B'].map(id=>({id,name,file:id+':/Игры/'+name}))
      window.desktop={
        read:async ({recent})=>{
          if(recent==='B')throw Error('Файл недоступен')
          return {key:'document1',name,bytes}
        },
        storage:async ()=>({recent,backups:[]}),
        remember:async ()=>'A'
      }
      await refreshDisk()
      return other.a.id
    }""")
    assert disk_id != local_id
    menu = page.locator("#loader")
    open_menu = page.locator("#projectMenu")
    choices = menu.locator(".choices button")
    target = choices.filter(has_text="A:/Игры/")
    page.evaluate("eventBox()")
    page.fill("#eventText", "Событие в работе")
    page.evaluate("openDocument({recent:'A'})")
    assert page.locator("#eventText").input_value() == "Событие в работе"
    page.keyboard.press("Escape")
    page.locator("#noteBox .confirmLocal .danger").click()
    open_menu.click()
    assert "Черновик" in choices.first.inner_text()
    assert choices.count() == 3
    page.evaluate("""() => {
      const read = desktop.read
      desktop.read=key=>new Promise(resolve=>{
        window.finishRead=()=>{desktop.read=read; resolve(read(key))}
      })
    }""")
    target.click()
    page.keyboard.press("Escape")
    assert not menu.is_visible()
    page.evaluate("finishRead()")
    open_menu.click()
    choices.filter(has_text="B:/Игры/").click()
    menu.get_by_text("Файл недоступен", exact=True).wait_for()
    target.click()
    menu.locator(".confirmLocal").get_by_text("Нет", exact=True).click()
    page.wait_for_function("!loading")
    page.evaluate("() => { window.originalWrite=Storage.prototype.setItem; Storage.prototype.setItem=()=>{throw Error('quota')} }")
    target.click()
    menu.locator(".confirmLocal .primary").click()
    menu.get_by_text("Не удалось сохранить партию", exact=False).wait_for()
    page.evaluate("() => { Storage.prototype.setItem=window.originalWrite }")
    assert page.evaluate("[d.a.id,stage.seq,stage.live.id,stage.paused]") == before
    assert player.locator("#slot").is_visible() and notes.input_value() == "Первая партия"
    target.click()
    menu.locator(".confirmLocal .primary").click()
    page.wait_for_function("id=>!loading&&d.a.id===id", arg=disk_id)
    assert not player.locator("#slot").is_visible()
    assert page.evaluate("!stage.live&&!stage.busy&&!stage.paused&&!stage.history.length")
    assert notes.input_value() == ""
    notes.fill("Вторая партия")
    open_menu.click()
    assert target.count() == 1 and target.get_attribute("aria-current") == "true"
    choices.filter(has_text="Черновик").click()
    page.wait_for_function("id=>!loading&&d.a.id===id", arg=local_id)
    assert notes.input_value() == "Первая партия"
    assert not player.locator("#slot").is_visible()
    open_menu.click()
    target.click()
    page.wait_for_function("id=>!loading&&d.a.id===id", arg=disk_id)
    assert notes.input_value() == "Вторая партия"
    page.context.close()
    print("OK  Project switch, matching titles, cancellation, read and save failures, paused player")


def check_linked(page):
    page.set_viewport_size({"width": 1093, "height": 614})
    page.get_by_text("Из шаблона", exact=True).click()
    page.get_by_text("Сохранить", exact=True).click()
    page.wait_for_selector("#board")
    page.wait_for_function("mixer.ready")
    page.evaluate("d.pcs.forEach(p=>active(p.id));addParty();bookmark()")
    original = page.evaluate("JSON.stringify(layout)")
    page.locator('[aria-label="Открыть лист героя"]').last.click()
    quick = page.locator('.area[data-path=p]')
    assert quick.get_attribute("data-view") == "sheet"
    assert page.evaluate("s.current===d.pcs[1].id && s.target===d.pcs[0].id && !$('spacesDialog').open")
    assert quick.bounding_box()["y"] + quick.bounding_box()["height"] <= page.locator("#playBar").bounding_box()["y"]
    page.keyboard.press("Escape")
    assert page.evaluate("JSON.stringify(layout)") == original
    page.locator(".paragraph").first.click(button="right")
    page.locator("#pop7").get_by_text("Свойства абзаца").click()
    assert page.evaluate("s.active.kind==='block'")
    assert quick.get_attribute("data-view") == "properties"
    page.keyboard.press("Escape")
    page.locator(".paragraph button", has_text="Карточки сцены").click()
    assert quick.get_attribute("data-view") == "cards"
    page.keyboard.press("Escape")
    page.locator("#addSpace").click()
    page.locator("#pop7 input").fill("Свойства")
    page.keyboard.press("Enter")
    assert page.evaluate("layout.type==='properties'")
    page.locator("#spaceBar button").last.click(button="right")
    page.locator("#pop7").get_by_text("Переместить влево").click()
    assert page.evaluate("spaces.active===4")
    page.evaluate("splitArea('','x',.33);splitArea('b','x',.5,false,'creatures')")
    props = page.locator('[data-view=properties]')
    people = page.locator(".actor .pick")
    people.first.click()
    props.first.locator(".objectLock").click()
    props.last.get_by_label("Состояние").fill("Усталость")
    assert props.first.get_by_label("Состояние").input_value() == "Усталость"
    people.nth(1).click()
    assert props.first.get_by_label("Состояние").input_value() == "Усталость"
    assert props.last.get_by_label("Состояние").input_value() == ""
    assert page.evaluate("s.current===d.pcs[1].id && s.target===d.pcs[0].id && !win")
    page.reload()
    page.locator("#projects").get_by_text("Играть", exact=True).click()
    props.first.locator(".objectLock").wait_for()
    assert props.first.locator(".objectLock").get_attribute("aria-pressed") == "true"
    assert props.first.get_by_label("Состояние").input_value() == "Усталость"
    props.first.locator(".objectLock").click()
    assert props.first.get_by_label("Состояние").input_value() == ""
    page.evaluate("setView('a','sheet');setView('ba','sheet')")
    sheets = page.locator('[data-view=sheet]')
    sheets.first.locator(".objectLock").click()
    people.first.click()
    assert sheets.first.locator("select").first.input_value() != sheets.last.locator("select").first.input_value()
    sheets.first.get_by_text("−1 хит").click()
    assert page.evaluate("s.roles[d.pcs[1].id].hp===9 && s.roles[d.pcs[0].id].hp===10")
    page.evaluate("setView('a','cards');setView('ba','cards')")
    targets = page.get_by_label("Получатель", exact=True)
    targets.first.select_option(index=1)
    people.first.click()
    assert targets.first.input_value() != targets.last.input_value()
    assert page.evaluate("s.current===d.pcs[0].id")
    page.evaluate("setView('a','map');setView('ba','map');setView('bb','properties')")
    maps = page.locator('[data-view=map]')
    maps.first.locator(".objectLock").click()
    page.locator("#workScene").click()
    page.keyboard.press("ArrowDown")
    page.keyboard.press("Enter")
    assert page.evaluate("""() => {
      const ids=[...document.querySelectorAll('[data-view=map]')].map(area=>mapId(area))
      return ids[0]===d.maps[0].id&&ids[1]===d.maps[1].id&&s.bookmark.page===d.pages[0].id&&!win
    }""")
    token = maps.first.locator("canvas")
    token.click(position=token.evaluate("""el=>{
      const z=s.boards[d.maps[0].id].tokens[0]
      return {x:el.clientWidth*z.x,y:el.clientHeight*z.y}
    }"""))
    assert page.evaluate("s.active.kind==='token'&&s.active.source===d.maps[0].id&&s.map===d.maps[1].id")
    props.get_by_label("Виден игрокам").uncheck()
    assert page.evaluate("s.boards[d.maps[0].id].tokens[0].hidden")
    props.locator(".objectLock").click()
    page.evaluate("s.boards[d.maps[0].id].tokens.shift();paint()")
    props.get_by_text("Снять закрепление", exact=True).click()
    maps.first.locator('[data-pin="0"]').click()
    assert page.evaluate("s.active.kind==='pin'&&s.active.source===d.maps[0].id")
    page.locator("#workScene").click()
    page.locator("#pop7 button").first.click()
    assert page.evaluate("s.map===d.maps[0].id")
    page.locator("#addSpace").click()
    page.get_by_role("button", name="Медиа", exact=True).filter(visible=True).last.click()
    page.wait_for_selector('[data-view=media]')
    check_media(page)
    page.context.close()
    print("OK  Linked editors, object locks, draft isolation, receivers, pinned map, scene and popup routing")


def check_media(page):
    import io
    import wave
    # Real local WAV playback and a short, self-contained WebM from Chromium.
    raw = io.BytesIO()
    with wave.open(raw, "wb") as wav:
        wav.setparams((1, 2, 8000, 0, "NONE", ""))
        wav.writeframes(b"\x10\x00\xf0\xff" * 80000)
    def audio(name):
        return {"name": name+".wav", "mimeType": "audio/wav", "buffer": raw.getvalue()}
    panel = page.locator('[data-view=media]')
    files = panel.locator("input[type=file]")
    files.set_input_files([audio("Мост"), audio("Лес")])
    panel.locator("[data-cue]").first.click()
    page.wait_for_function("mixer.track?.currentTime>0")
    page.locator('#soundControls [aria-label="Следующая композиция"]').click()
    page.wait_for_function("mediaEntry(mixer.track?.mediaId)?.name==='Лес.wav'&&mixer.track.currentTime>0")
    assert page.evaluate("""async ()=>{
        const track=mixer.track,original=s.page,queue=track.scene,other=d.pages.find(p=>p.id!==original)
        focusScene(other.id)
        nextTrack()
        const paused=track===mixer.track&&track.paused&&track.scene===queue
        nextTrack()
        focusScene(original)
        return paused&&track===mixer.track&&!track.paused
    }""")
    panel.get_by_text("Эффекты", exact=True).click()
    files.set_input_files([audio("Гром"), audio("Дождь")])
    page.locator('#editBtn').click()
    panel.locator('[data-cue]').first.drag_to(page.locator('#soundPads'))
    assert page.evaluate("sceneInfo().sounds.length===1 && mediaEntry(sceneInfo().sounds[0].target).name==='Гром.wav'")
    page.locator('#editBtn').click()
    panel.locator("[data-loop]").first.click()
    panel.locator("[data-cue]").first.click()
    page.locator('#soundControls [aria-label="Звуковые эффекты"]').click()
    page.locator("#pop7").get_by_text("Дождь.wav").click()
    assert page.evaluate("!win&&mixer.effects.size===2&&[...mixer.effects.values()][0].loop")
    page.get_by_label("Выключить весь звук").click()
    assert page.evaluate("mixer.track.muted&&[...mixer.effects.values()].every(v=>v.muted)")
    page.get_by_label("Вернуть звук").click()
    page.evaluate("window.track=mixer.track;switchSpace(0);switchSpace(spaces.items.length-1)")
    assert page.evaluate("mixer.track===window.track&&!mixer.track.paused")
    panel.get_by_text("Видео", exact=True).click()
    page.evaluate("""async ()=>{
      const cv=document.createElement('canvas')
      cv.width=96;cv.height=64
      const ctx=cv.getContext('2d'),stream=cv.captureStream(12)
      const rec=new MediaRecorder(stream,{mimeType:'video/webm'}),chunks=[]
      rec.ondataavailable=e=>chunks.push(e.data)
      const done=new Promise(ok=>rec.onstop=ok)
      rec.start()
      for(let i=0;i<10;i++){
        ctx.fillStyle=i%2?'#666':'#aaa';ctx.fillRect(0,0,96,64)
        await new Promise(ok=>setTimeout(ok,80))
      }
      rec.stop();await done;stream.getTracks().forEach(t=>t.stop())
      const file=new File(chunks,'Ролик.webm',{type:'video/webm'})
      importMedia({files:[file]},'video','')
      await mediaWrites
    }""")
    panel.locator("[data-loop]").first.click()
    panel.locator("[data-cue]").first.click()
    panel.get_by_text("Просмотр", exact=True).click()
    page.wait_for_function("document.querySelector('.previewFilm').currentTime>0")
    assert page.evaluate("!win&&document.querySelector('.previewFilm').muted")
    with page.expect_popup() as popup:
        page.locator("#sendMap").click()
    player = popup.value
    page.wait_for_function("stage.live?.kind==='map'")
    panel.get_by_text("Показать всем").click()
    page.wait_for_function("mixer.film&&!mixer.film.paused")
    assert player.locator("canvas#slot").count() == 1 and page.evaluate("!mixer.track.paused&&!mixer.film.muted")
    page.get_by_label("Канал · Видео",exact=True).click()
    assert page.evaluate("mixer.film.muted&&!mixer.film.paused&&!mixer.track.muted&&!mixer.track.paused")
    page.get_by_label("Канал · Видео",exact=True).click()
    assert page.evaluate("!mixer.film.muted&&!mixer.track.paused")
    panel.get_by_label("Звук ролика").select_option("track")
    assert page.evaluate("mixer.track.paused&&!mixer.film.muted")
    page.wait_for_function("stage.doc.querySelector('canvas#slot').getContext('2d').getImageData(10,10,1,1).data[0]>0")
    page.locator("#pauseFrame").click()
    page.wait_for_function("stage.paused&&mixer.film.paused")
    panel.get_by_label("Звук ролика").select_option("music")
    assert page.evaluate("mixer.film.muted&&mixer.track.paused")
    panel.get_by_label("Продолжить музыку").click()
    page.wait_for_function("!mixer.track.paused&&stage.paused")
    panel.get_by_label("Звук ролика").select_option("silent")
    assert page.evaluate("mixer.track.paused&&mixer.film.muted")
    panel.get_by_label("Завершить ролик").click()
    assert page.evaluate("stage.live.kind==='map'&&stage.paused&&!mixer.film")
    assert page.evaluate("""async ()=>{
        const loading=broadcastFilm(mixer.items.find(v=>v.kind==='video').id)
        const started=stage.busy
        stopMedia()
        await loading
        return started&&!stage.busy&&!mixer.film&&!audioActive()&&stage.live.kind==='map'
    }""")
    panel.get_by_text("Показать всем").click()
    page.wait_for_function("mixer.film&&!mixer.film.paused")
    page.evaluate("hidePlayer()")
    assert not page.evaluate("mixer.film||stage.live")
    panel.get_by_text("Показать всем").click()
    page.wait_for_function("mixer.film&&!mixer.film.paused")
    player.close()
    page.wait_for_function("!mixer.film&&!win")
    panel.get_by_text("Остановить всё").click()
    assert page.evaluate("!mixer.track&&!mixer.effects.size")
    page.evaluate("mediaWrites")
    page.reload()
    page.locator("#projects").get_by_text("Играть", exact=True).click()
    page.wait_for_function("mixer?.ready && mixer.items.length===5")
    assert page.evaluate("!win&&!audioActive()")
    print("OK  Offline music, simultaneous effects, mute, video preview, player output, audio modes, silent restart")



def check_tavern(page):
    # Play through an interruption, a perception check and a split party.
    page.get_by_text('Сыграть · Таверна', exact=True).click()
    page.wait_for_selector('.outline12')
    page.wait_for_function("mixer?.ready")
    assert page.evaluate("sceneMaps(s.page).length===2&&s.boards[s.map].tokens.length===2")
    assert page.locator('#spaceBar button:visible').all_inner_texts() == ['За столом', 'Бой']
    original = page.evaluate('spaces.active')
    page.locator('#spaceManage').click()
    page.locator('.spaceList').get_by_text('Карта', exact=True).click()
    assert page.evaluate('spaces.active') == original
    page.locator('#spacesDialog .planLeaf').click()
    page.locator('#pop7').get_by_text('Разделить справа').click()
    assert page.locator('#spacesDialog .planLeaf').count() == 2 and page.evaluate('spaces.active') == original
    page.keyboard.press('Escape')
    assert page.locator('#setup12').is_hidden()
    page.locator('#editBtn').click()
    page.locator('#setup12').click()
    page.locator('[name=style]').select_option('Этаж')
    page.locator('#arrange button[type=submit]').click()
    assert page.evaluate("mapInfo().style==='Этаж'")
    page.locator('.paragraph').nth(4).locator('button').first.click()
    assert page.evaluate("s.bookmark.id===d.pages[0].blocks[4].id")
    page.evaluate("story(d.pages[1].id)")
    page.keyboard.press("Alt+j")
    page.wait_for_selector(".currentBlock")
    assert "глухой удар" in page.locator(".currentBlock").inner_text()
    assert page.locator(".currentBlock").evaluate("""el=>{
     const a=el.getBoundingClientRect(),b=el.closest('.areaBody').getBoundingClientRect()
     return a.bottom>b.top&&a.top<b.bottom
    }""")
    with page.expect_popup() as popup:
        page.locator('#sendMap').click()
    player=popup.value
    page.wait_for_function("stage.live?.kind==='map'&&!stage.busy")
    page.locator('[data-pad="0"]').click()
    assert player.locator('.pulse12 i').count() == 1
    assert not page.evaluate("s.boards[s.map].shown.length")
    page.locator('[data-pin="0"]').click(button='right')
    page.locator('#pop7').get_by_text('Передать · Ива',exact=True).click()
    assert page.evaluate("s.cargo['сцена1/ключ']===d.pcs[0].id")
    assert not page.locator('[data-pin="0"]').is_visible()
    page.wait_for_function('!stage.busy')
    page.locator('#cam12').click()
    page.wait_for_function('stage.live?.camera?.uid&&!stage.busy')
    page.locator('.mapActions [aria-label="Приблизить карту"]').click()
    page.wait_for_function('stage.live?.camera?.rect.w<.97&&!stage.busy')
    page.locator('#pauseFrame').click()
    previous=page.evaluate('[stage.seq,stage.live.src.length]')
    page.locator('.mapActions [aria-label="Приблизить карту"]').click()
    assert page.evaluate('[stage.seq,stage.live.src.length]')==previous
    page.locator('#pauseFrame').click()
    page.wait_for_function('!stage.busy&&!stage.paused')
    page.locator('.mapActions [aria-label="По центру · заполнить область"]').click()
    page.wait_for_function("stage.live?.camera?.rect && Math.abs(stage.live.camera.rect.w-cameraRect(areaOf('map')).w)<.005&&!stage.busy")
    page.get_by_label('Отметить · Ива',exact=True).check()
    page.locator('[data-pin="1"]').click()
    page.wait_for_function("s.map==='этаж'&&!stage.busy")
    assert page.evaluate("""s.boards.сцена1.tokens.length===1&&s.boards.этаж.tokens.length===3&&
       s.boards.этаж.tokens.at(-1).id===d.pcs[0].id&&stage.live.id==='сцена1'""")
    page.locator('#swap12').click()
    page.wait_for_function("stage.live.id==='этаж'&&s.slotB.id==='сцена1'&&!stage.busy")
    page.locator('[data-pad="1"]').click()
    page.wait_for_function('!stage.busy')
    assert page.evaluate("s.boards.этаж.tokens.every(t=>!t.hidden)")
    page.locator('[data-pad="2"]').click()
    assert page.evaluate("s.boards.этаж.tokens.filter(t=>t.hidden).length===2")
    page.locator('#pad12 [aria-label="Отменить видимость"]').click()
    assert page.evaluate("s.boards.этаж.tokens.every(t=>!t.hidden)")
    page.wait_for_function('!stage.busy')
    page.locator('#swap12').click()
    page.wait_for_function("stage.live.id==='сцена1'&&!stage.busy")
    assert page.evaluate("!!stage.live.camera&&!stage.live.camera.uid")
    page.locator('#swap12').click()
    page.wait_for_function("stage.live.id==='этаж'&&!stage.busy")
    # Exclude a private token even when it matches a public tag.
    page.locator('.treeToken').filter(has_text='Стрелок').click(button='right')
    page.locator('#pop7').get_by_text('Теги и свойства токена',exact=True).click()
    page.locator('#arrange input[name=private]').check()
    page.locator('#arrange button[type=submit]').click()
    page.locator('[data-pad="1"]').click()
    page.wait_for_function('!stage.busy')
    assert page.evaluate("""hitSet(s.map,{filter:'Разбойник'}).length===1&&
        secret(s.map,'a_'+d.people[2].id)""")
    page.locator('.treeToken').filter(has_text='Главарь').locator('button').first.click()
    old=page.evaluate("JSON.stringify(resolveObject(s.active))")
    page.keyboard.press('g')
    page.mouse.move(550,300)
    page.keyboard.press('Escape')
    assert page.evaluate("JSON.stringify(resolveObject(s.active))")==old
    page.keyboard.press('r')
    page.mouse.move(650,330)
    page.keyboard.press('Enter')
    assert page.evaluate('resolveObject(s.active).angle!==0')
    page.evaluate("mapPreferences()")
    for shape in ("iso","hex"):
        page.get_by_label('Форма сетки').select_option(shape)
        page.evaluate("board().visible=true;paint()")
        assert page.evaluate('board().shape')==shape
    page.keyboard.press('Escape')
    page.locator('#spaceBar').get_by_text('Бой',exact=True).click()
    assert page.evaluate("s.page==='лист1'&&s.map==='этаж'")
    page.locator('#spaceBar').get_by_text('За столом',exact=True).click()
    page.locator('[aria-label="Настроить быструю кнопку"]').click()
    page.locator('#arrange input[name=title]').fill('Отступление')
    page.locator('#arrange input[name=panel]').fill('Сражение')
    page.get_by_label('Действие',exact=True).select_option('hide')
    page.get_by_label('Группа или теги',exact=True).click()
    page.locator('#tags15 .catalog15 [aria-pressed=true]').evaluate_all("rows=>rows.forEach(b=>b.click())")
    page.locator('#tags15 .catalog15').get_by_text('Враг',exact=True).first.click()
    page.locator('#tags15 .apply15').click()
    page.locator('#arrange button[type=submit]').click()
    page.locator('#pad12').get_by_text('Отступление',exact=True).click()
    assert page.evaluate("s.boards.этаж.tokens.filter(t=>t.hidden||secret(s.map,'a_'+t.id)).length===2")
    page.locator('#standby12').click()
    page.locator('#history12').get_by_text('Выбрать в запас').click()
    page.locator('#quick .pool13').get_by_text('Ива',exact=True).click()
    assert page.evaluate("stage.live.id==='этаж'&&s.slotB.kind==='face'")
    page.wait_for_function('!stage.busy')
    page.keyboard.press('Alt+x')
    page.wait_for_function("stage.live.kind==='face'&&s.slotB.id==='этаж'")
    page.locator('#swap12').click()
    page.wait_for_function("stage.live.id==='этаж'")
    import base64
    page.locator('#standby12').click()
    page.locator('#history12').get_by_text('Выбрать в запас').click()
    page.locator('#quick input[type=file]').set_input_files({
        'name':'Искра.gif','mimeType':'image/gif',
        'buffer':base64.b64decode('R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==')})
    assert page.evaluate("stage.live.id==='этаж'&&s.slotB.kind==='image'")
    page.locator('#swap12').click()
    page.wait_for_function("stage.live.kind==='image'&&!stage.busy")
    assert player.locator('#slot').evaluate('el=>el.naturalWidth===1')
    page.locator('#swap12').click()
    page.wait_for_function("stage.live.id==='этаж'&&!stage.busy")
    assert page.evaluate("""async ()=>{
        const roundtrip=await parsePack(await compile(draft(d)))
        prepareObjects(roundtrip)
        const fresh=normalize(roundtrip,null)
        const ok=fresh.director.pages.лист1.pads.at(-1).title==='Отступление'&&
             fresh.boards.сцена1.tokens.length===2&&fresh.boards.этаж.tokens.length===2&&
             Object.keys(fresh.cargo).length===0
        dispose(roundtrip)
        return ok
    }""")
    page.evaluate("openView('sheet')")
    page.locator('[aria-label="Встроить окно"]').click()
    page.locator('#pop7 button').nth(1).click()
    assert page.locator('[data-path=p]').count()==0
    assert page.locator('[data-view=sheet]').count()==1
    player.close()
    page.wait_for_function('!win')
    page.reload()
    page.locator("#projects").get_by_text("Играть",exact=True).click()
    page.wait_for_selector('.outline12')
    page.wait_for_function("mixer?.ready&&describeSlot(s.slotB)?.name==='Искра.gif'")
    assert page.evaluate("""s.map==='этаж'&&s.cargo['сцена1/ключ']===d.pcs[0].id&&s.bookmark.id&&
       sceneInfo().pads.at(-1).title==='Отступление'&&!win&&!audioActive()""")
    page.context.close()
    print("OK  Tavern, spatial links, inventory, pause, camera crop, two slots, pulses, action panels, bookmark, tabs and docking")



def check_zones(page):
    page.get_by_text("Сыграть · Таверна", exact=True).click()
    page.wait_for_function("mixer?.ready && areaOf('map')")
    page.keyboard.press("F2")
    assert page.evaluate("""()=>{
      const old={tree:leaf('map'),floating:[],order:['clocks','q0','picture','roll'],panels:[leaf('notes')]}
      migrateDesk(old)
      const types=deckNodes(old.deck16).map(n=>n.type)
      const bad={deck16:{tree:{type:'notes'},floats:[]},floating:[]}
      migrateDesk(bad)
      return types.join(',')==='picture,roll' && old.floating[0].type==='notes' &&
        !bad.deck16 && readScreen({type:'notes'}).type==='blank'
    }""")
    def drag(path):
        page.mouse.move(*path[0])
        page.mouse.down()
        for pos in path[1:]:
            page.mouse.move(*pos, steps=5)
        page.mouse.up()

    def mark(key, path, mod=None):
        canvas = page.locator("#board")
        r = canvas.bounding_box()
        coords = [(r["x"]+r["width"]*x, r["y"]+r["height"]*y) for x,y in path]
        canvas.hover()
        page.keyboard.press(key)
        if mod:
            page.keyboard.down(mod)
        drag(coords)
        if mod:
            page.keyboard.up(mod)
        return page.evaluate("selectedRows(s.map).map(r=>r.name)")
    assert mark("b", [(.3,.67),(.58,.87)]) == ["Ива","Лев"]
    assert mark("l", [(.24,.16),(.38,.16),(.38,.28),(.24,.28)],"Shift") == ["Ива","Лев","Ключ"]
    assert mark("c", [(.47,.81),(.61,.81)],"Control") == ["Ива","Ключ"]
    page.get_by_label("Теги выделения").click()
    page.locator("#bulk16 .field15 button").click()
    tags = page.locator("#tags15")
    for tag in ["Лестница","Внимательность"]:
        tags.get_by_text(tag,exact=True).click()
    tags.locator(".tagSets16 button").last.click()
    page.get_by_label("Название набора").fill("Детали")
    page.locator("#choice16 .primary").click()
    tags.get_by_text("Лестница",exact=True).click()
    tags.get_by_text("Детали",exact=True).click()
    tags.get_by_text("Применить", exact=True).click()
    page.locator("#bulk16 .primary").click()
    assert page.evaluate("selectedRows(s.map).every(r=>r.tags.includes('Лестница')&&r.tags.includes('Внимательность'))")
    page.locator("#board").hover()
    page.keyboard.press("a")
    assert page.evaluate("!markedTokens.size")
    page.keyboard.press("w")
    page.keyboard.press("F2")
    cap = page.locator('[data-module=levels] .cap16 span')
    r = cap.bounding_box()
    drag([(r['x']+10,r['y']+6),(660,270)])
    page.wait_for_selector(".lift16 #levels12")
    r = cap.bounding_box()
    dest = page.locator('[data-module=picture]').bounding_box()
    drag([(r['x']+10,r['y']+6),(dest['x']+8,dest['y']+dest['height']/2)])
    assert page.locator("#shelf16 #levels12").is_visible()
    page.locator('[data-module=levels] .cap16>button').click()
    page.get_by_text("Разделить по ширине",exact=True).click()
    page.locator("#pop7").get_by_text("Бросок",exact=True).click()
    page.get_by_label("Количество на пульте").fill("3")
    page.get_by_label("Режим на пульте").select_option("high")
    roll_from_panel(page, 'd6')
    assert page.evaluate("lastDice.dice.length===6 && lastDice.total===Math.max(...lastDice.results.map(r=>r.total))")
    page.keyboard.press("Escape")
    with page.expect_popup() as output:
        page.locator("#sendMap").click()
    page.wait_for_function("stage.live?.kind==='map'")
    second=output.value
    page.evaluate("setView(areaOf('map').dataset.path,'show')")
    page.wait_for_selector('.liveSide .mapMonitor')
    assert page.locator('.mapMonitor').evaluate('canvas=>canvas.toDataURL()===stage.live.preview.toDataURL()')
    page.evaluate("setView(areaOf('show').dataset.path,'composer')")
    page.get_by_label("Макет игроков").select_option("story")
    page.locator("[data-player=blank] button").first.click()
    page.locator("#pop7").get_by_text("Портрет",exact=True).click()
    search=page.get_by_label("Поиск по проекту",exact=True)
    search.fill('Нет такого портрета')
    assert page.locator('#choice16 .sourceList17 [role=status]').is_visible()
    search.fill('Ива')
    assert page.locator('#choice16 [data-id]:visible').count()==1
    page.locator("#choice16 [data-id]:visible").click()
    page.locator('[data-player=blank] [aria-label="Разделить или закрыть"]').last.click()
    page.locator("#pop7").get_by_text("Разделить по высоте",exact=True).click()
    title=page.locator("[data-player=portrait] span").bounding_box()
    drag([(title["x"]+4,title["y"]+6),(60,240)])
    assert page.locator(".stash16 span").is_visible()
    title=page.locator(".stash16 span").bounding_box()
    dest=page.locator("[data-player=blank]").first.bounding_box()
    drag([(title["x"]+4,title["y"]+6),(dest["x"]+9,dest["y"]+50)])
    assert page.locator("[data-player=portrait]").is_visible()
    assert not page.locator(".stash16 span").count()
    assert page.evaluate("!stage.layout16")
    page.locator(".compose16 .primary").click()
    second.wait_for_selector("#wall16 img")
    assert second.evaluate("""()=>{
      const r=sel=>document.querySelector(sel).getBoundingClientRect()
      return r('#plane15').right===r('#wall16 div').left && r('#wall16 div').right===innerWidth &&
          !document.querySelector('button,.split16,.areaHead') && r('#wall16 div').bottom===r('#wall16 div:last-child').top
    }""")
    page.get_by_label("Макет игроков").select_option("one")
    assert second.locator("#wall16 img").is_visible()
    page.evaluate("setView(areaOf('composer').dataset.path,'dice')")
    page.get_by_label("Режим броска").select_option("low")
    page.get_by_label("Формула").fill("2d6 + d4 - 1")
    page.get_by_label("Формула").press("Enter")
    assert page.evaluate("lastDice.dice.length===6 && lastDice.total===Math.min(...lastDice.results.map(r=>r.total))")
    page.get_by_label("Показать результат игрокам").click()
    assert second.locator("#result16").inner_text().startswith("2d6 + 1d4")
    page.evaluate("hidePlayer()")
    assert not second.locator("#wall16,#result16").count()
    page.evaluate("""()=>{
      sceneInfo().screen16={type:'portrait',asset:d.people[0].id}
      applyScreen16()
    }""")
    second.wait_for_selector("#wall16 img")
    assert not second.locator('#plane15').is_visible()
    assert page.evaluate("noAir16() && $('liveThumb').contains(stage.preview16)")
    page.evaluate("stopScreen16();saveScreen16({type:'air'})")
    second.close()
    page.evaluate("setView(areaOf('dice').dataset.path,'library')")
    files=page.locator(".files16")
    for name in ["Лес","Гроза"]:
        files.locator(".mk16").click()
        page.get_by_label("Имя папки").fill(name)
        page.locator("#asset16 .primary").click()
    files.locator("nav button").first.click()
    files.get_by_label("Категория файлов").select_option("effect")
    def assign(bus):
        files.get_by_label("Назначить канал",exact=True).select_option(bus)
        files.get_by_text("Назначить канал",exact=True).click()
    assign("music")
    files.get_by_label("Выделить все найденные").check()
    files.get_by_label("Папка назначения").select_option("Лес/Гроза")
    files.get_by_text("Переместить",exact=True).click()
    files.locator("nav").get_by_text("Лес", exact=True).click()
    assign("video")
    assert page.evaluate("mixer.items.filter(v=>v.kind==='effect').every(v=>fileBus(v)==='video')")
    files.locator("nav").get_by_text("Гроза", exact=True).click()
    files.get_by_label("Выбрать · Гром").check()
    assign("effect")
    assert page.evaluate("fileBus(mediaEntry('гром'))==='effect' && fileBus(mediaEntry('стук'))==='video'")
    files.get_by_text("Слушать папку").click()
    page.wait_for_function("[...mixer.layers.values()].some(a=>a.currentTime>0)")
    files.get_by_text("Запомнить для сцены").click()
    files.get_by_text("Остановить папки").click()
    page.evaluate("mediaWrites")
    page.reload()
    page.locator("#projects").get_by_text("Играть",exact=True).first.click()
    page.wait_for_function("mixer?.ready")
    assert page.evaluate("""fileBus(mediaEntry('стук'))==='video' && fileBus(mediaEntry('гром'))==='effect'
       && !mixer.layers.size && mixer.library.sets[s.page][0]==='Лес/Гроза'
       && screenDraft().type==='air' && tagSets()[0].name==='Детали'""")
    page.context.close()
    print("OK  Map selection, batch tags, panel docking, dice, public composition and inherited audio")




def check_table(page):
    page.get_by_text('Сыграть · Таверна', exact=True).click()
    page.wait_for_selector('.outline12')
    page.wait_for_function('mixer?.ready')
    page.keyboard.press('F2')
    page.locator('.treeBar14 [aria-label="База тегов"]').click()
    tags = page.locator('#tags15')
    tags.locator('.add15').click()
    tags.locator('.addCategory16').click()
    page.locator('#choice16 [name=title16]').fill('Находки')
    page.locator('#choice16 .primary').click()
    assert tags.locator('select[name=group]').input_value()=='Находки'
    tags.locator('.addCategory16').click()
    page.locator('#choice16 select').select_option('Находки')
    page.locator('#choice16 [name=title16]').fill('Улики')
    page.locator('#choice16 .primary').click()
    assert tags.locator('select[name=group]').input_value()=='Находки / Улики'
    tags.locator('[name=tag]').fill('Улика')
    tags.locator('.primary').click()
    tags.get_by_text('Запомнить в профиле').click()
    page.keyboard.press('Escape')
    page.evaluate("smallEdit('pin',s.map,0)")
    page.locator('#minor .field15 button').click()
    tags.locator('[type=search]').fill('наход')
    tags.get_by_text('Улика', exact=True).click()
    tags.get_by_text('Применить').click()
    page.locator('#save7').click()
    page.wait_for_function("tokenRows(s.map).find(r=>r.index===0).tags.includes('Улика')&&!saving7")
    page.locator('.treeBar14 [aria-label="База тегов"]').click()
    tags.get_by_text('Улика', exact=True).click()
    tags.locator('[name=tag]').fill('След')
    tags.locator('.primary').click()
    page.keyboard.press('Escape')
    assert page.evaluate("hitSet(s.map,{filter:'След'}).length===1&&dock.tags.some(t=>t.name==='Улика')")
    page.keyboard.press('F2')
    page.evaluate("setView(areaOf('outline').dataset.path,'pins')")
    eye = page.locator('[data-view=pins] .eye15').first
    before = eye.get_attribute('aria-pressed')
    eye.click()
    assert eye.get_attribute('aria-pressed') != before
    eye.click()
    assert eye.get_attribute('aria-pressed') == before
    page.evaluate("setView(areaOf('pins').dataset.path,'notes')")
    note = page.locator('[data-notes]').first
    note.fill('Тайник за стойкой')
    note.evaluate('el=>el.setSelectionRange(0,6)')
    page.locator('.noteBar15 button').click()
    assert page.evaluate("s.events.at(-1).text==='Тайник'")
    assert note.input_value() == 'Тайник за стойкой'
    page.locator('[data-module=levels] [aria-label="Каналы микшера"]').click()
    buses = page.locator('#buses15')
    buses.locator('[name=name15]').fill('Дождь')
    buses.get_by_text('Добавить канал').click()
    name = buses.locator('.line15 input:not([type=range])').last
    name.fill('Погода')
    name.press('Tab')
    route = buses.locator('.file16').filter(has_text='Гром').first
    file = route.get_attribute('data-file').split('/',1)[1]
    route.locator('input').check()
    channel = buses.get_by_label('Назначить канал',exact=True).select_option(label='Погода')[0]
    buses.get_by_text('Назначить канал',exact=True).click()
    page.keyboard.press('Escape')
    page.evaluate("id=>playAudio(id)", file)
    page.wait_for_function("k=>[...mixer.effects.values()].some(v=>v.channel===k)", arg=channel)
    assert page.locator('#levels12 .channel12').count() == 4
    page.evaluate("rollDice(20)")
    assert page.locator('#dice15 .result15').is_visible()
    page.keyboard.press('Escape')
    page.locator('#addSpace').click()
    page.locator('#pop7').get_by_text('Броски', exact=True).click()
    page.locator('.attack15 input').fill('7')
    page.locator('.attack15 button').click()
    assert page.evaluate("lastDice.args[2]===7&&lastDice.args[4]==='Атака'&&!$('dice15').open")
    for sides in [4,6,8,10,12,20,100]:
        page.locator('.diceBox15 .rollBar15').get_by_text('d'+str(sides), exact=True).click()
        assert page.evaluate('''n=>lastDice.total>=1&&lastDice.total<=n&&lastDice.dice.length===(n===100?2:1)
            &&lastDice.dice.every(d=>dice15.solid(d.n).length===d.n)''',sides)
    page.wait_for_timeout(1700)
    assert page.locator('.diceBox15 canvas').evaluate('''el=>el.width>150&&el.getContext("2d")
        .getImageData(0,0,el.width,el.height).data.some(v=>v>180)''')
    page.locator('#grip14_1').click(button='right')
    modules = page.locator('#modules15')
    modules.get_by_text('Для боя').click()
    page.keyboard.press('Escape')
    assert page.locator('#roll15').is_visible() and not page.locator('#playBar .area').count()
    page.locator('[data-module=roll] .cap16 button').click()
    assert not page.locator('#pop7').get_by_text('Заметки').count()
    page.keyboard.press('Escape')
    page.evaluate("switchSpace(0)")
    assert page.locator('.ribbon12').is_visible() and not page.locator('#roll15').is_visible()
    page.evaluate("switchSpace(spaces.items.length-1)")
    page.evaluate("mediaWrites")
    page.reload()
    page.locator("#projects").get_by_text("Играть", exact=True).first.click()
    page.wait_for_selector('#playBar #roll15')
    page.wait_for_function('mixer?.ready')
    assert page.evaluate("id=>mixer.buses[fileBus(mediaEntry(id))]==='Погода'", file)
    assert page.evaluate("tagCatalog().some(t=>t.group==='Находки / Улики'&&t.name==='След')")
    assert page.locator('.attack15 input').input_value() == '7'
    page.evaluate("setView(areaOf('dice').dataset.path,'book')")
    page.locator('.attributes button').first.click()
    assert page.locator('#dice15 .result15').is_visible()
    page.keyboard.press('Escape')
    page.evaluate('''()=>{
      const nav=document.getElementById('sceneTabs')
      for(let i=0;i<30;i++)nav.append(nav.firstElementChild.cloneNode(true))
    }''')
    assert page.evaluate('''()=>{
      const bar=document.getElementById('bar').getBoundingClientRect()
      return [...document.querySelectorAll('#sceneTabs button')].every(b=>b.getBoundingClientRect().bottom<=bar.bottom)
    }''')
    page.close()
    print('OK  Tag library, point eye, note to journal, audio routing, 3D dice, custom console and restart')



def check_studio(page):
    page.get_by_text('Сыграть · Таверна',exact=True).click()
    page.wait_for_selector('.outline12')
    page.wait_for_function("mixer?.ready")

    def drag(selector,dx,dy,shift=False):
        r=page.locator(selector).bounding_box()
        x,y=r['x']+r['width']/2,r['y']+r['height']/2
        if shift:
            page.keyboard.down('Shift')
        page.mouse.move(x,y)
        page.mouse.down()
        page.mouse.move(x+dx,y+dy,steps=5)
        page.mouse.up()
        if shift:
            page.keyboard.up('Shift')

    page.locator('#watch14').click()
    page.wait_for_function('s.watch?.start && Date.now()-s.watch.start>1050')
    page.locator('#watch14').click()
    assert page.evaluate('s.watch.elapsed>=1000&&!s.watch.start')
    page.locator('#timer14').click()
    assert not page.locator('#alarmTitle').count()
    page.locator('#timer13').get_by_text('30 с',exact=True).click()
    assert page.evaluate("s.alarm&&!s.alarm.done&&s.watch.elapsed>=1000")
    before=page.locator('.imageControls').bounding_box()['width']
    drag('#grip14_1',-55,0)
    assert page.locator('.imageControls').bounding_box()['width']<before-48
    page.get_by_label('Настройки пульта',exact=True).click()
    page.get_by_label('Подписи кнопок').select_option('icons')
    page.get_by_label('Действия сеткой',exact=False).check()
    page.locator('#prefs').get_by_label('Вертикальный микшер',exact=True).check()
    page.keyboard.press('Escape')
    assert page.locator('#playBar.tiles14 .pad12 span:visible').count()==0
    assert page.locator('#bar .time15 time').count()==1 and not page.locator('#bottomTime14').count()
    page.locator('#appPrefs').click()
    page.locator('#prefs aside').get_by_text('Пульт').click()
    assert page.get_by_label('Подписи кнопок').input_value()=='icons'
    page.get_by_label('Подписи кнопок').select_option('both')
    page.keyboard.press('Escape')
    for width in (860,950,1366):
        page.set_viewport_size({'width':width,'height':768})
        page.wait_for_function("w=>document.querySelector('#playBar').classList.contains('tiles14')===(w>=950)",arg=width)
        page.wait_for_function('''() => {
          const r=sel=>document.querySelector(sel).getBoundingClientRect()
          const v=r('#viewport'),b=r('#board'),pads=r('.ribbon12'),levels=r('#levels12')
          return pads.right<=levels.left+1 && (innerWidth>=950||pads.bottom<=r('.imageControls').top+1) &&
             Math.abs(v.x+v.width/2-b.x-b.width/2)<2 && Math.abs(v.y+v.height/2-b.y-b.height/2)<2
        }''')
    page.evaluate('consoleHeight(180)')
    page.locator('#library14').click()
    page.wait_for_selector('.resource14')
    assert page.evaluate("document.querySelectorAll('.resource14').length===d.maps.length+d.pages.length+d.people.length+Object.keys(d.C).length+mixer.items.length")
    page.get_by_label('Ресурсы',exact=True).select_option('media')
    page.get_by_label('Сортировка ресурсов').select_option('name')
    assert page.locator('.resource14').count()==4
    page.get_by_label('Искать в проекте').fill('гром')
    assert page.locator('.resource14:visible').count()==1
    page.get_by_label('Искать в проекте').fill('')
    page.locator('.treeBar14').get_by_text('Вид',exact=True).click()
    assert page.locator('.outline12 .viewLink').count()==1
    page.locator('.treeBar14').get_by_text('Сцена',exact=True).click()
    assert page.locator('.outline12 .viewLink').count()==2
    page.keyboard.press('F2')
    page.locator('.treeBar14').get_by_text('Добавить').click()
    page.locator('#pop7').get_by_text('Переход',exact=True).click()
    assert page.locator('#minor optgroup').count()==2
    assert page.get_by_label('При открытии',exact=True).input_value().startswith('m')
    page.locator('#minor input').first.fill('Лестница 2')
    page.locator('#minor input[type=number]').first.fill('36')
    page.get_by_label('Действие перехода',exact=True).select_option('party')
    page.locator('#save7').click()
    page.wait_for_function("d.m[s.map].points.at(-1).title==='Лестница 2'")
    i=page.evaluate("d.m[s.map].points.length-1")
    drag(f'[data-pin="{i}"]',48,29)
    page.wait_for_function("d.m[s.map].points.at(-1).x>36 && !$('minor').open && !saving7")
    page.keyboard.press('F2')
    assert page.evaluate("tokenRows(s.map).at(-1).data.action==='party'")
    page.locator('[aria-label^="Линия · Shift"]').click()
    drag('#viewport',80,18,True)
    assert page.evaluate("strokes.at(-1).points[0][1]===strokes.at(-1).points[1][1]")
    for label,tool in [('Прямоугольник','box14'),('Эллипс','oval14')]:
        page.locator(f'[aria-label^="{label} · Shift"]').click()
        drag('#viewport',65,45)
        assert page.evaluate("strokes.at(-1).tool")==tool
    page.locator('[aria-label="Жетоны и выбор"]').click()
    page.locator('[data-view=map] .pickType').click()
    assert page.locator('.tools14 section').count()==4
    page.locator('.tools14').get_by_text('Заметки',exact=True).click(button='right')
    page.locator('#pop7').get_by_text('Закрепить в этом окне',exact=True).click()
    assert page.locator('.tools14').is_visible()
    assert page.locator('[data-view=map] .pinRow [aria-label="Заметки"]').count()==1
    page.keyboard.press('Escape')
    page.locator('#spaceManage').click()
    page.locator('.patterns14 button').last.click()
    assert page.locator('.diagram .planLeaf').count()==4
    assert page.evaluate("inspected!==spaces.active")
    page.keyboard.press('Escape')
    page.evaluate("s.resume={page:s.page,id:d.book[s.page].blocks[0].id}")
    page.locator('#resume12').click()
    first=page.locator('.readText14').inner_text()
    page.get_by_label('Следующий абзац').click()
    assert page.locator('.readText14').inner_text()!=first
    page.keyboard.press('Escape')
    page.locator('[aria-label^="К карте сцены"]').first.click()
    with page.expect_popup() as popup:
        page.locator('.camera13').click()
    page.wait_for_function('stage.live?.camera?.uid&&!stage.busy')
    assert page.locator('.camera13.picked').count()==1
    history=page.evaluate('s.airHistory.length')
    for width,height in [(1190,510),(670,820)]:
        popup.value.set_viewport_size({'width':width,'height':height})
        popup.value.wait_for_function('''() => {
            const box=id=>document.getElementById(id).getBoundingClientRect()
            const frame=box('plane15'),pic=box('slot'),cast=box('rail15')
            return cast.width>80 && Math.abs(frame.right-cast.left)<1 && Math.abs(cast.right-innerWidth)<1 &&
              pic.left<=.1 && pic.top<=.1 && pic.right+.1>=frame.right && pic.bottom+.1>=innerHeight
        }''')
    page.locator('#monitor').click()
    assert page.locator('#screenBox .live15 canvas').is_visible()
    old=popup.value.locator('#rail15').bounding_box()['width']
    page.locator('#screenBox input[type=range]').press('End')
    assert popup.value.locator('#rail15').bounding_box()['width']>old
    page.keyboard.press('Escape')
    page.locator('[aria-label="Приблизить карту"]').click()
    page.wait_for_function("stage.live.camera.rect.w<.99 && !stage.busy")
    assert page.evaluate('s.airHistory.length')==history
    page.locator('.outline12 .viewLink').last.click()
    assert not page.locator('.camera13.picked,#cam12.picked').count()
    assert 'Кадр' in page.locator('#slotTitle12').inner_text()
    page.locator('.camera13').click()
    page.wait_for_function('stage.live.id===s.map&&!stage.busy')
    page.locator('.camera13').click()
    page.wait_for_function('!stage.live.camera&&!stage.busy')
    page.locator('#liveThumb').click()
    assert page.locator('#history12 .timeline14 button').count()>=3
    assert page.locator('#history12').bounding_box()['y']<page.locator('#playBar').bounding_box()['y']
    assert not page.locator('#history12 .pool13').count()
    page.keyboard.press('Escape')
    page.evaluate('''()=>{for(let i=0;i<40;i++)slotSet('b',{id:s.map,kind:'map'})}''')
    page.locator('#standby12').click()
    row=page.locator('#history12 .timeline14')
    row.evaluate('el=>el.scrollLeft=el.scrollWidth')
    page.wait_for_function("document.querySelectorAll('.timeline14 button').length===s.reserve.length")
    page.keyboard.press('Escape')
    popup.value.close()
    page.reload()
    page.locator('#projects').get_by_text('Играть',exact=True).click()
    page.wait_for_selector('#board')
    assert page.evaluate("s.watch.elapsed>=1000 && s.reserve.length>=40 && dock.padGrid && spaces.items.some(space=>space.deck16?.tree?.axis)")
    page.context.close()
    print("OK  Project library, points, shapes, slot timeline, live camera, console, watch, reading and layouts")



def check_session_controls(page):
    page.get_by_text("Сыграть · Таверна", exact=True).click()
    page.wait_for_selector('.outline12')
    page.wait_for_function("mixer?.ready")
    assert page.evaluate("!editing && mixer.items.length===4")
    page.locator('.paragraph').first.click(button="right")
    assert not page.locator('#pop7').get_by_text('Править абзац').count()
    page.keyboard.press('Escape')
    assert page.evaluate("""() => {
      smallEdit('block',s.page,0); sceneSetup(); editPad()
      return !$('minor').open&&!$('arrange').open
    }""")
    page.locator('#spaceBar').get_by_text('Бой',exact=True).click()
    previous=page.evaluate("spaces.active")
    page.locator('#sceneTabs button').first.click()
    assert page.evaluate('spaces.active')==previous
    assert page.locator('[data-sound]').count()==0
    page.locator('#sceneTabs button').first.click()
    page.locator('#spaceBar').get_by_text('За столом',exact=True).click()
    assert page.locator('[data-sound]').count()==3
    page.locator('#timer14').click()
    page.locator('#timer13 [name=minutes]').fill('0')
    page.locator('#timer13 [name=seconds]').fill('1')
    page.locator('#timer13 .primary').click()
    page.wait_for_function("s.alarm?.done && $('count13').textContent==='Время!'")
    page.locator('#timer14').click()
    page.get_by_text('Снять',exact=True).click()
    page.locator('#timer14').click()
    page.locator('#timer13 [type=time]').fill('09:45')
    page.get_by_text('Завести будильник').click()
    assert page.evaluate('s.alarm.until>Date.now()&&new Date(s.alarm.until).getMinutes()===45')
    page.locator('#timer14').click()
    page.get_by_text('Снять',exact=True).click()

    page.keyboard.press('Alt+Shift+3')
    page.wait_for_function("mixer.effects.has('гром')&&Number($('meter_effect').dataset.db)>-57")
    page.locator('#soundControls [aria-label^="Играть"]').click()
    page.wait_for_function("mixer.track?.currentTime>0&&Number($('meter_music').dataset.db)>-57")
    page.locator('[data-bus=music] button').click()
    page.wait_for_function("Number($('meter_music').dataset.db)===-60")
    page.locator('[data-bus=music] button').click()
    page.wait_for_function("Number($('meter_music').dataset.db)>-57")
    page.get_by_label('Вертикальный микшер',exact=True).click()
    for width,height in [(860,540),(1093,614),(1366,768)]:
        page.set_viewport_size({'width':width,'height':height})
        for size in (106,220):
            assert page.evaluate("""size=>{
              consoleHeight(size)
              const r=$('playBar').getBoundingClientRect()
              return [...document.querySelectorAll('.frame12,#levels12 input,.meter13,.channel12 output,#liveThumb,#standby12')].every(el=>{
                const b=el.getBoundingClientRect()
                return b.top>=r.top+33 && b.bottom<=innerHeight+1 && b.height>3 && b.right<=innerWidth+1
              })
            }""",size),(width,size)
    page.evaluate("consoleHeight(128);stopSounds()")
    page.keyboard.press('F2')
    page.wait_for_selector('#setup12')
    page.locator('[data-sound="0"]').click(button="right")
    page.locator('#arrange [name=key]').select_option('8')
    page.locator('#arrange [name=title]').fill('Дверь')
    page.locator('#arrange .primary').click()
    page.keyboard.press('Alt+Shift+8')
    page.wait_for_function("mixer.effects.has('стук')")
    page.locator('[data-pad="0"]').drag_to(page.locator('[data-pad="1"]'))
    assert page.evaluate("sceneInfo().pads[1].title==='Ценности'")
    page.locator('[data-pad="1"]').click(button='right')
    page.locator('#arrange [name=key]').select_option('7')
    page.locator('.swatch13 label').nth(5).click()
    page.locator('.icons13 label').nth(2).click()
    page.get_by_label('Длительность подсветки').select_option('hold')
    page.locator('#arrange .primary').click()
    assert page.evaluate("sceneInfo().pads[1].tone==='amber'&&sceneInfo().pads[1].symbol==='bolt'")
    page.keyboard.press("F2")
    with page.expect_popup() as popup:
        page.locator('.send13').click()
    player=popup.value
    page.wait_for_function("stage.live?.kind==='map'&&!stage.busy")
    # The native bridge receives both accelerators and the ruler button.
    page.evaluate("window.calls=0;window.desktop={playerFull:async()=>++window.calls}")
    page.keyboard.press("F11")
    page.keyboard.press("Alt+Enter")
    page.locator('#expand13').click()
    player.keyboard.press('F11')
    page.wait_for_function("window.calls===4")
    page.evaluate("delete window.desktop")
    page.keyboard.press('Alt+7')
    player.wait_for_selector('.pulse12 i')
    assert page.evaluate("activePulse && !activePulse.timer")
    def centered():
        return page.evaluate("""()=>{
           const r=stage.doc.querySelector('.pulse12 i').getBoundingClientRect()
           const map=stage.doc.getElementById('slot').getBoundingClientRect()
           return Math.abs(r.left+r.width/2-(map.left+.32*map.width))<1 &&
             Math.abs(r.top+r.height/2-(map.top+.22*map.height))<1
        }""")
    assert centered()
    player.set_viewport_size({"width": 1010,"height":530})
    page.wait_for_timeout(210)
    assert centered()
    page.locator('#pad12 [aria-label="Снять подсветку"]').click()
    assert player.locator('.pulse12').count()==0
    page.locator('.mapActions [aria-label="Подсветка и видимость"]').click()
    page.locator('#groups13 input').fill('ценность')
    page.locator('#groups13 select').select_option('brief')
    page.locator('#groups13 section:visible [data-op=pulse]').click()
    player.wait_for_selector('.pulse12 i')
    player.wait_for_selector('.pulse12',state='detached',timeout=2500)
    page.keyboard.press('Alt+q')
    page.locator('#quick [data-type=map]').click()
    page.locator('#quick input[type=search]').fill('этаж')
    assert page.locator('#quick .pool13 button:visible').count()==1
    page.keyboard.press('Escape')
    assert page.evaluate("stage.live.id===s.map")
    rect=page.locator('#board').bounding_box()
    def point(x,y):
        return rect['x']+x*rect['width'],rect['y']+y*rect['height']
    page.keyboard.down('Shift')
    page.mouse.move(*point(.32,.65))
    page.mouse.down()
    page.mouse.move(*point(.59,.91),steps=7)
    page.mouse.up()
    page.keyboard.up('Shift')
    assert page.evaluate("markedTokens.size===2")
    page.locator('.selected13 [aria-label="Скрыть"]').click()
    assert page.evaluate('board().tokens.every(t=>t.hidden)')
    page.locator('#pad12 [aria-label="Отменить видимость"]').click()
    page.locator('.selected13 [aria-label="Снять выделение"]').click()
    page.wait_for_function('!stage.busy')
    player.close()

    title=page.locator('[data-view=book] .paneTitle').bounding_box()
    page.mouse.move(title['x']+20,title['y']+8)
    page.mouse.down()
    page.mouse.move(title['x']+38,title['y']+99,steps=8)
    page.mouse.up()
    page.wait_for_selector('.float13')
    assert page.evaluate("floating().length===1 && leaves(layout).length===2")
    page.locator('#spaceBar').get_by_text('Бой',exact=True).click()
    page.locator('#spaceBar').get_by_text('За столом',exact=True).click()
    page.wait_for_selector('.float13')
    pos=page.locator('.float13 .areaHead b').bounding_box()
    dest=page.locator('[data-view=map]').bounding_box()
    page.mouse.move(pos['x']+5,pos['y']+6)
    page.mouse.down()
    page.mouse.move(dest['x']+12,dest['y']+dest['height']/2,steps=10)
    page.wait_for_selector('.dockHint13:visible')
    page.mouse.up()
    assert page.evaluate("floating().length===0 && leaves(layout).length===3")
    page.reload()
    page.locator("#projects").get_by_text("Играть",exact=True).click()
    page.wait_for_function("mixer?.ready && sceneInfo().sounds[0].key==='8'")
    assert page.evaluate("""!editing && dock.vertical && !audioActive() &&
         sceneInfo().pads[1].steps[0].duration==='hold' && !win""")
    page.context.close()
    print("OK  Session protection, scene switch, timer, real meters, pads, display keys, pulse geometry, group drag and docking")



def check(browser, tmp):
    errors = []
    network = []

    def open_app():
        page = browser.new_page(viewport={"width": 1366, "height": 768})
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        page.on("request", lambda req: network.append(req.url)
                if req.url.startswith(("http:", "https:")) else None)
        page.set_default_timeout(12000)
        page.goto(APP)
        page.wait_for_selector("#projects h3")
        return page

    check_adaptive(open_app())
    check_zones(open_app())
    check_table(open_app())
    check_studio(open_app())
    check_session_controls(open_app())
    check_tavern(open_app())
    check_linked(open_app())
    check_workspace(open_app())
    check_project_switch(open_app())
    page = open_app()
    page.get_by_text("Из шаблона", exact=True).click()
    assert page.locator("#studio").get_by_text("Сохранить как…", exact=True).count() == 0
    page.get_by_text("Сохранить", exact=True).click()
    page.wait_for_selector("#board")
    counts = "[d.maps.length,d.people.length,d.pages.length,Object.keys(d.C).length]"
    assert page.evaluate(counts) == [2, 3, 2, 14]
    assert sorted(page.evaluate("d.sections.map(g=>g.rule.type)")) == [
        "assign", "list", "personal", "roll", "score"]
    page.evaluate("d.pcs.forEach(p=>active(p.id)); addParty(); hp(s.target,-2)")
    assert page.evaluate("board().tokens.length") == 2
    assert page.evaluate("s.roles[d.pcs[0].id].hp") == 8
    print("OK  Template, five card mechanics, tokens and HP")

    # Keep the pending token placement and reading position across a real menu reload.
    page.evaluate("choose(d.pcs[0].id)")
    style = page.add_style_tag(content=".areaBody {max-height: 65px !important; overflow:auto !important}")
    scroll_key = page.evaluate("""() => {
        const el = [...document.querySelectorAll('.areaBody')].find(a => a.scrollHeight > a.clientHeight + 30)
        el.scrollTop = 30
        return el.dataset.scroll
    }""")
    page.evaluate("window.previousProject=d")
    page.locator("#mainMenu").click()
    page.locator("#pop7").get_by_text("Обновить данные", exact=True).click()
    page.wait_for_function("d!==previousProject && !loading")
    assert page.evaluate("selected===d.pcs[0].id && s.roles[selected].hp===8 && board().tokens.length===2")
    assert page.locator(f'[data-scroll="{scroll_key}"]').evaluate("el=>el.scrollTop") == 30
    style.evaluate("el=>el.remove()")
    page.evaluate("choose(selected); delete window.previousProject")
    print("OK  Menu reload retains selection, party and pane scroll")

    # Default panels also need stable IDs before the first layout change.
    assert page.locator(".zoomVal").inner_text() == "Авто"
    page.locator(".zoomVal").click()
    page.evaluate("magnify(1)")
    page.reload()
    page.locator("#projects").get_by_text("Играть", exact=True).click()
    page.wait_for_selector("#board")
    assert page.locator(".zoomVal").inner_text() == "125%"
    page.evaluate("magnify(0)")
    print("OK  Default layout restores map zoom after restart")

    # Each editor keeps its own shortcuts and viewport, even with duplicate types.
    left = page.locator('[data-path="a"]')
    left.locator(".pickType").click()
    page.locator("#pop7").get_by_text("Карта", exact=True).click(button="right")
    page.locator("#pop7").get_by_text("Закрепить в этом окне").click()
    assert page.locator(".pinRow").count() == 1
    left.locator(".pinRow button").click()
    left.locator(".zoomVal").click()
    assert page.locator('[data-view="map"]').count() == 2
    page.locator('[data-path="ba"] [aria-label="Приблизить карту"]').click()
    assert page.locator(".zoomVal").all_text_contents() == ["100%", "125%"]
    page.evaluate("paint()")
    assert page.locator(".zoomVal").all_text_contents() == ["100%", "125%"]
    left.locator(".paneTitle").hover()
    page.keyboard.press("Control+Space")
    assert page.locator(".area").count() == 1
    page.keyboard.press("Control+Space")
    assert page.locator(".area").count() == 3
    left.locator(".pickType").click()
    page.locator("#pop7").get_by_text("Существа", exact=True).click()
    assert left.locator(".actor").count() == 3
    page.evaluate("mapTo(d.maps[1].id)")
    party = page.locator('[data-view="people"]')
    assert party.locator(".actor").count() == 0
    party.get_by_text("Добавить из проекта", exact=True).click()
    page.locator("#give .tile").last.click()
    assert party.locator(".actor").count() == 1
    page.evaluate("mapTo(d.maps[0].id)")
    assert party.locator(".actor").count() == 2
    party.get_by_text("Снять все фигурки").click()
    page.get_by_role("alertdialog").get_by_text("Нет").click()
    assert page.evaluate("board().tokens.length") == 2
    party.get_by_text("Снять все фигурки").click()
    page.get_by_role("alertdialog").get_by_text("Да").click()
    assert page.evaluate("!board().tokens.length && board().roster.length===2")
    page.evaluate("addParty(); setView('a','show')")
    print("OK  Duplicate editors, local pins, viewport, maximize, rosters and prompts")
    page.evaluate("setView('a','log');setView('bb','log')")
    left.get_by_placeholder("Поиск по записям").fill("Private filter")
    page.evaluate("paint()")
    assert left.get_by_placeholder("Поиск по записям").input_value() == "Private filter"
    assert page.locator('[data-path=bb] input[type=search]').input_value() == ""
    page.evaluate("setView('a','show');setView('bb','people')")

    def drag_corner(selector, dx, dy, cancel=False):
        box = page.locator(selector).bounding_box()
        x, y = box["x"] + 5, box["y"] + 5
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x + dx, y + dy, steps=5)
        assert page.locator(".splitPreview").is_visible()
        if cancel:
            page.keyboard.press("Escape")
        page.mouse.up()

    drag_corner("[data-path=ba] .tl", 180, 15, cancel=True)
    assert page.locator(".area").count() == 3
    drag_corner("[data-path=ba] .tr", -200, 20)
    assert page.locator(".area").count() == 4
    drag_corner("[data-path=bab] .bl", -100, -15)
    assert page.locator(".area").count() == 3
    print("OK  Per-pane journal filters, split, cancel and rejoin")

    # Test both ends of the map viewport. Regular wheel drives the pane.
    if page.evaluate("typeof splitArea === 'function'"):
        page.evaluate("pinCurrent(); splitArea('a','y'); closeArea('ab')")
        assert page.locator(".area").count() == 3
        # Exercise scroll propagation in a very short pane. At normal heights
        # the viewport now fills the remaining space without any outer scroll.
        tight = page.add_style_tag(content='.area[data-view=map] .mapShell.autoMap{min-height:190px}')
        page.evaluate("splitArea('ba','y',.32,false,'notes')")
        for zoom in (1, 1.25):
            page.evaluate("z=>{magnify(0,null,z);$('viewport').scrollTop=9999}", zoom)
            pane = page.locator('[data-view="map"] .areaBody')
            assert pane.evaluate("el=>el.scrollHeight>el.clientHeight")
            assert page.locator("#viewport").evaluate("el=>el.scrollHeight>el.clientHeight")
            pane.evaluate("el=>el.scrollTop=0")
            page.locator("#viewport").hover()
            page.mouse.wheel(0, 320)
            page.wait_for_function("areaOf('map').querySelector('.areaBody').scrollTop>0")
            assert page.evaluate("window.scrollY === 0")
            page.mouse.wheel(0, -750)
            page.wait_for_function("areaOf('map').querySelector('.areaBody').scrollTop===0")
        tight.evaluate("el=>el.remove()")
        page.evaluate("closeArea('bab');magnify(0);bookmark(d.pages[0].id,0)")
        page.locator("#mainMenu").click()
        event = page.locator("#pop7").get_by_text("Записать событие", exact=True)
        assert event.evaluate("el=>tipData(el)[2]") == "Alt + E"
        page.keyboard.press("Escape")
        page.locator("#mainMenu").focus()
        page.keyboard.press("Control+Alt+e")
        assert not page.locator("#noteBox").is_visible()
        page.keyboard.press("Alt+e")
        note = page.locator("#eventText")
        note.fill("shared note")
        page.keyboard.press("Alt+e")
        assert note.input_value() == "shared note", "Alt+E erased the pending event"
        page.locator("#invite").focus()
        page.keyboard.press("Alt+e")
        assert note.input_value() == "shared note"
        note.focus()
        page.keyboard.press("Control+Alt+e")
        page.keyboard.press("Control+Space")
        assert page.evaluate("maximized===null && document.activeElement===$('eventText')")
        assert note.input_value() == "shared note"
        for _ in range(2):
            page.locator("#invite").click()
            page.locator("#pop7 button").first.click()
        page.locator('#noteBox').get_by_text("В журнал", exact=True).click()
        assert page.evaluate("s.events.length===1 && d.pcs.every(p=>journal(p.id).includes('shared note'))")
        print("OK  Layout, wheel at 100% and 125%, one shared event")

    with page.expect_popup() as popup:
        page.locator("#sendMap").click()
    player = popup.value
    page.wait_for_function("stage.live?.kind === 'map'")
    assert player.locator("#slot").is_visible()
    assert page.locator("#broadcast").inner_text() == "В эфире"
    page.locator("#pauseFrame").click()
    assert page.locator("#broadcast").inner_text() == "На паузе"
    held = page.evaluate("stage.seq")
    frame_width = player.locator("#plane15").evaluate("el=>el.clientWidth")
    page.evaluate("commit();refreshInk();playerLayer('rail',!board().rail)")
    assert page.evaluate("stage.seq") == held
    assert player.locator("#plane15").evaluate("el=>el.clientWidth") == frame_width
    page.locator("#pauseFrame").click()
    page.wait_for_function("!stage.paused && !stage.busy")
    assert page.evaluate("stage.seq") > held
    assert player.locator("#plane15").evaluate("el=>el.clientWidth") != frame_width
    before = page.evaluate("stage.live.id")
    page.evaluate("mapTo(d.maps[1].id)")
    assert page.evaluate("s.map !== stage.live.id && stage.live.id") == before
    assert not page.locator("#broadcast").is_visible()
    if page.evaluate("typeof pinCurrent === 'function'"):
        page.evaluate("showPlayer()")
        page.wait_for_function("stage.live.id===s.map && !stage.busy")
        page.locator("#previousFrame").click()
        page.wait_for_function("stage.live.id===s.pinned && !stage.busy")
        page.locator("#nextFrame").click()
        page.wait_for_function("stage.live.id===s.map && !stage.busy")
        page.locator("#pinSlot").click()
        page.wait_for_function("stage.live.id===s.pinned && !stage.busy")
        assert page.evaluate("stage.live.id") == before
        page.evaluate("floatCards('личное')")
        page.locator("#drawer .card img").first.click()
        assert page.evaluate("stage.live.id") == before
        page.locator("#detail").get_by_text("На экран", exact=True).click()
        assert page.evaluate("stage.live.id") == before
        page.locator('.confirmLocal .primary').click()
        page.wait_for_function("stage.live.kind==='note' && !stage.busy")
        assert page.evaluate("!s.airHistory.some(x=>x.id===stage.live.id)")
        page.evaluate("$('detail').close()")
        page.locator("#drawer .card").first.click(button="right")
        page.locator("#pop7").get_by_text("Выдать…", exact=True).click()
        page.locator("#give .tile").nth(1).click()
        page.locator("#detail").get_by_text("Выдать…", exact=True).click()
        page.locator("#give .tile").first.click()
        assert page.evaluate("s.events.at(-1).who===d.pcs[1].id && d.C[s.events.at(-1).card].for===d.pcs[1].id")
        page.evaluate("$('drawer').close()")
        live = page.evaluate("[stage.seq,stage.live.id]")
        for name in ("Чтение", "Показ", "Карта", "Ширма"):
            page.locator("#spaceBar").get_by_text(name, exact=True).click()
            assert page.evaluate("[stage.seq,stage.live.id]") == live
        page.evaluate("reloadPack()")
        page.wait_for_function("!loading && !stage.busy && stage.live?.kind!=='note'")
        assert page.evaluate("!stage.live || stage.live.id!==d.groups['личное'].cards[0].id")
        print("OK  Pinned map, explicit private display, correct recipient, reload")
    else:
        assert page.evaluate("showNote(d.groups['личное'].cards[0].id)") is False
    page.evaluate("showNote(d.groups['улика'].cards[0].id)")
    page.wait_for_function("stage.live?.kind === 'note'")
    page.evaluate("hidePlayer()")
    assert not player.locator("#slot").is_visible()
    page.evaluate("closeScreen()")
    print("OK  Separate player window, public card shown, blackout")

    def export(script, dest):
        with page.expect_download() as download:
            page.evaluate(script)
        download.value.save_as(tmp / dest)

    export("exportPackage(false)", "example.zip")
    export("download()", "session.json")
    page.reload()
    page.locator("#projects").get_by_text("Играть", exact=True).click()
    page.wait_for_selector("#board")
    assert page.evaluate("s.roles[d.pcs[0].id].hp") == 8
    assert page.locator('[data-path=a] .pinRow button').count() == 1
    page.evaluate("switchSpace(4); selectNote(d.pages[1].id,layout.b.a.id)")
    page.locator("[data-notes]").fill("Заметка в профиле")
    page.evaluate("switchSpace(1);setView('bb','toc');switchSpace(0)")
    page.evaluate("""async ()=>{
      const f=new File(['test'],'Дождь.ogg',{type:'audio/ogg'})
      importMedia({files:[f]},'effect',s.page)
      await mediaWrites
      const archive=await unzip(await packProfile(false),true)
      if(Array.from(archive.keys()).some(k=>k.startsWith('Медиа/')))throw Error('Медиа без согласия')
    }""")
    export("packProfile(true).then(b => saveFile(b,'profile.zip'))", "profile.zip")
    page.context.close()

    transfer = open_app()
    transfer.evaluate("""() => {
      const input = document.createElement('input')
      input.type='file'
      input.id='testProfile'
      input.onchange=()=>unpackProfile(input.files[0]).then(value=>window.result=value)
      document.body.append(input)
      const opt = document.createElement('input')
      opt.id='profileLayout'
      opt.type='checkbox'
      opt.checked=true
      document.body.append(opt)
    }""")
    transfer.set_input_files("#testProfile", tmp / "profile.zip")
    transfer.locator(".confirmLocal .primary").click()
    transfer.wait_for_function("window.result?.includes('Добавлено')")
    assert transfer.evaluate("library.length") == 1
    transfer.locator("#projects").get_by_text("Играть", exact=True).click()
    transfer.wait_for_selector("#board")
    assert transfer.evaluate("s.roles[d.pcs[0].id].hp") == 8
    assert transfer.evaluate("spaces.items[1].tree.b.b.type==='toc' && spaces.active===0")
    transfer.evaluate("switchSpace(4)")
    assert transfer.locator("[data-notes]").input_value() == "Заметка в профиле"
    assert transfer.locator("[data-view=notes] select").input_value() == transfer.evaluate("d.pages[1].id")
    transfer.evaluate("switchSpace(0)")
    assert transfer.evaluate("s.events.length") == 2
    transfer.wait_for_function("mixer.ready")
    assert transfer.evaluate("mixer.items.length===1&&mixer.items[0].name==='Дождь.ogg'&&mixer.items[0].scene===s.page&&!audioActive()")
    assert transfer.evaluate("mixer.items[0].file.text()") == "test"
    assert transfer.locator('[data-path=a] .pinRow button').count() == 1
    transfer.evaluate("hp(s.target,-1); $('testProfile').value=''; $('profileLayout').checked=false; result=''")
    transfer.set_input_files("#testProfile", tmp / "profile.zip")
    transfer.wait_for_function("window.result?.includes('Новых данных нет')")
    assert transfer.evaluate("library.length") == 1
    transfer.context.close()
    print("OK  Transfer drafts, sessions and workspace without replacing existing progress")

    fresh = open_app()
    fresh.set_input_files("#archive", tmp / "example.zip")
    fresh.wait_for_selector("#board")
    assert fresh.evaluate(counts) == [2, 3, 2, 14]
    assert fresh.evaluate("s.roles[d.pcs[0].id].hp") == 10
    fresh.set_input_files("#restore", tmp / "session.json")
    fresh.locator(".confirmLocal .primary").click()
    fresh.wait_for_function("s.roles[d.pcs[0].id].hp === 8")
    assert fresh.evaluate("s.boards[d.maps[0].id].tokens.length") == 2
    assert fresh.evaluate("board().roster.length === 1")
    assert fresh.evaluate("s.map === d.maps[1].id")
    if fresh.evaluate("typeof pinCurrent === 'function'"):
        assert fresh.evaluate("s.bookmark.block===0 && s.pinned===d.maps[0].id")
        assert fresh.evaluate("s.events.length===2 && s.recent.some(q=>q.kind==='note')")
    print("OK  Browser persistence, ZIP and save round trip")

    # Stand in for Electron's file picker. Reopen the actual bytes produced by each editor.
    fresh.evaluate("""async () => {
      const original = new Uint8Array(await (await makeZip(currentFiles)).arrayBuffer())
      const files = new Map([['original', original]])
      window.destination = null
      window.desktop = {
        storage: async () => ({recent: [], backups: []}),
        remember: async () => {},
        read: async key => ({key, name: key+'.gmadv', bytes: files.get(key)}),
        write: async (key, bytes) => {
          if (key === 'original') throw Error('Файл изменён на диске')
          if (key === null) key = window.destination
          if (!key) return null
          files.set(key, bytes)
          return {key, name: key+'.gmadv'}
        }
      }
      await openDocument('original')
      editHere()
    }""")
    title = fresh.get_by_label("Название приключения")
    title.fill("Новая версия")
    fresh.keyboard.press("Control+s")
    fresh.wait_for_function("$('ederr').textContent.includes('изменён')")
    fresh.locator("#studio").get_by_text("Сохранить как…", exact=True).click()
    fresh.wait_for_function("!busyEdit")
    assert title.input_value() == "Новая версия"
    assert fresh.evaluate("srcHandle.key === 'original' && d.a.title !== ed.a.title")
    fresh.evaluate("window.destination = 'copy'")
    fresh.keyboard.press("Control+Shift+s")
    fresh.wait_for_function("!ed && srcHandle.key === 'copy'")
    assert fresh.evaluate("reloadPack()")
    assert fresh.evaluate("d.a.title") == "Новая версия"

    fresh.evaluate("smallEdit('map', s.map); window.destination = null")
    name = fresh.locator("#minor").get_by_label("Название", exact=True)
    name.fill("Переправа")
    fresh.keyboard.press("Control+Shift+s")
    fresh.wait_for_function("!saving7")
    assert name.input_value() == "Переправа"
    assert fresh.evaluate("srcHandle.key === 'copy' && d.m[s.map].name !== 'Переправа'")
    fresh.evaluate("window.destination = 'map-copy'")
    fresh.locator("#minor").get_by_text("Сохранить как…", exact=True).click()
    fresh.wait_for_function("!$('minor').open && srcHandle.key === 'map-copy'")
    assert fresh.evaluate("reloadPack()")
    assert fresh.evaluate("d.m[s.map].name") == "Переправа"
    assert fresh.evaluate("openDocument('copy')")
    assert fresh.evaluate("d.m[s.map].name") != "Переправа"
    assert not errors, errors
    assert not network, network
    fresh.context.close()
    print("OK  Save As and cancel in both document editors, no HTTP requests")


if __name__ == "__main__":
    with sync_playwright() as pw, TemporaryDirectory() as temp:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
        try:
            check(browser, Path(temp))
        finally:
            browser.close()

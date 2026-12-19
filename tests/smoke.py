"""Exercise the offline app in isolated Chromium profiles. No adventure files needed."""
import os
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright

APP = (Path(__file__).resolve().parents[1] / "index.html").as_uri()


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
        for zoom in (1, 1.25):
            page.evaluate("z=>{magnify(0,null,z);$('viewport').scrollTop=9999}", zoom)
            pane = page.locator('[data-view="map"] .areaBody')
            pane.evaluate("el=>el.scrollTop=0")
            page.locator("#viewport").hover()
            page.mouse.wheel(0, 320)
            page.wait_for_function("areaOf('map').querySelector('.areaBody').scrollTop>0")
            assert page.evaluate("window.scrollY === 0")
            page.mouse.wheel(0, -750)
            page.wait_for_function("areaOf('map').querySelector('.areaBody').scrollTop===0")
        page.evaluate("magnify(0);bookmark(d.pages[0].id,0)")
        assert page.evaluate("tipData($('eventBtn'))[2]") == "Alt + E"
        page.locator("#eventBtn").focus()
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
        page.get_by_text("В журнал", exact=True).click()
        assert page.evaluate("s.events.length===1 && d.pcs.every(p=>journal(p.id).includes('shared note'))")
        print("OK  Layout, wheel at 100% and 125%, one shared event")

    with page.expect_popup() as popup:
        page.evaluate("showPlayer()")
    player = popup.value
    page.wait_for_function("stage.live?.kind === 'map'")
    assert player.locator("#slot").is_visible()
    before = page.evaluate("stage.live.id")
    page.evaluate("mapTo(d.maps[1].id)")
    assert page.evaluate("s.map !== stage.live.id && stage.live.id") == before
    if page.evaluate("typeof pinCurrent === 'function'"):
        page.evaluate("showPlayer()")
        page.wait_for_function("stage.live.id===s.map && !stage.busy")
        page.evaluate("restoreMap()")
        page.wait_for_function("stage.live.id===s.pinned && !stage.busy")
        assert page.evaluate("stage.live.id") == before
        page.evaluate("floatCards('личное')")
        page.locator("#drawer .card img").first.click()
        assert page.evaluate("stage.live.id") == before
        page.locator("#detail").get_by_text("На экран", exact=True).click()
        page.wait_for_function("stage.live.kind==='note' && !stage.busy")
        page.evaluate("$('detail').close()")
        page.locator("#drawer .card").first.click(button="right")
        page.locator("#pop7").get_by_text("Выдать…", exact=True).click()
        page.locator("#give .tile").nth(1).click()
        page.locator("#detail").get_by_text("Выдать…", exact=True).click()
        page.locator("#give .tile").first.click()
        assert page.evaluate("s.events.at(-1).who===d.pcs[1].id && d.C[s.events.at(-1).card].for===d.pcs[1].id")
        page.evaluate("$('drawer').close()")
        page.evaluate("reloadPack()")
        page.wait_for_function("!loading && !stage.busy && stage.live?.kind==='note'")
        assert page.evaluate("stage.live.id===d.groups['личное'].cards[0].id")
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
    export("packProfile().then(b => saveFile(b,'profile.zip'))", "profile.zip")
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
    assert transfer.evaluate("s.events.length") == 2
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

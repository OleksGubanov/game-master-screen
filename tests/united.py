"""26.18 · Обе стороны стола в чистом профиле, без сети и путей к играм мастера."""

import os
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


def check(p):
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.set_default_timeout(8000)
    p.route(
        "http://localhost/**",
        lambda req: req.fulfill(path=ROOT / req.request.url.split("localhost/")[1]),
    )
    p.goto("http://localhost/index.html")
    p.get_by_text("Сыграть · Последний фонарь", exact=True).click()
    wait = p.wait_for_function
    j = p.evaluate
    wait("mixer?.ready && !!areaOf('map')")

    def tab(name):
        p.locator("#spaceBar").get_by_text(name, exact=True).click()

    assert j('playlist().length===3 && !audioActive() && document.body.classList.contains("night18")')
    tab("Карта и объекты")
    with p.expect_popup() as player:
        j("showPlayer()")
    child = player.value
    child.on("pageerror", lambda e: errors.append(str(e)))
    wait("stage.live?.cast?.length===2 && !stage.busy")
    p.locator("#board").hover()
    for mode in ["box16", "lasso16", "brush16", "cursor"]:
        p.keyboard.press("w")
        assert j("mapTools[areaOf('map').dataset.uid]") == mode
    p.get_by_label("Туман войны · создать зону").click()
    p.locator("#pop7").get_by_text("Многоугольник", exact=True).click()
    r = p.locator("#board").bounding_box()

    def pt(x, y):
        return r["x"] + r["width"] * x, r["y"] + r["height"] * y

    for x, y in [(0.33, 0.65), (0.45, 0.64), (0.44, 0.8), (0.33, 0.84)]:
        p.mouse.click(*pt(x, y))
    assert j("layerDraft?.points.length===4 && stage.live.cast.length===2")
    p.keyboard.press("Enter")
    wait("!stage.busy && stage.live.cast.length===1")
    assert j("covered(s.map,.4,.75)&&!covered(s.map,.49,.81)")
    assert j("!sceneBlueprint().maps[s.map].art18.some(l=>l.name==='Зона 1')")
    p.locator(".objectTree18").get_by_label("Свойства · Зона 1").click()
    p.locator(".layerForm18 [name=label18]").fill("За колонной")
    p.locator(".layerForm18 [name=hot]").select_option("4")
    p.locator(".layerForm18 .primary").click()
    wait("!stage.busy")
    p.keyboard.press("Shift+4")
    wait("stage.live.cast.length===2 && !stage.busy")
    eye = p.locator(".objectTree18").get_by_label("Закрыть туманом · За колонной")
    eye.click()
    wait("stage.live.cast.length===1 && !stage.busy")
    node = p.locator('[data-vertex="1"]')
    node.hover()
    p.mouse.down()
    p.mouse.move(*pt(0.46, 0.61), steps=6)
    p.mouse.up()
    assert j("Math.abs(focusLayer(s.map).points[1][1]-.61)<.005")
    p.locator(".plus18").first.click()
    assert j("focusLayer(s.map).points.length===5")
    p.locator('[data-vertex="1"]').click(button="right")
    assert j("focusLayer(s.map).points.length===4")
    p.locator(".objectTree18 input").focus()
    p.keyboard.press("Shift+4")
    assert j("covered(s.map,.4,.75)")
    p.keyboard.press("Alt+h")
    child.keyboard.press("Alt+h")
    assert child.evaluate("getComputedStyle(document.body).opacity") == "0"
    assert j("curtained18() && s.slotB && stage.live")
    p.locator("#curtain18").click()
    assert child.evaluate("getComputedStyle(document.body).opacity") == "1"
    print("OK  Polygon, vertices, public cast, tree, hotkeys, emergency screen")
    tab("Режиссёрская")
    wait("!stage.busy")
    p.locator("[data-player=air]").hover()
    p.locator("[data-player=air]").get_by_label("Разделить снизу", exact=True).click()
    assert j("!stage.layout16 && zoneLeaves(screenDraft()).length===3")
    p.get_by_text("Показать макет игрокам", exact=True).click()
    wait("stage.layout16 && stage.preview16")
    assert j("zoneLeaves(stage.layout16).length===3")
    p.get_by_text("Вернуть обычный показ", exact=True).click()
    assert j("!stage.layout16")
    assert j("document.querySelector('.reserveMap18').width===480")
    old = j("stage.live.id")
    p.locator(".standby18").get_by_text("Обменять").click()
    wait("!stage.busy")
    assert j("[s.slotB.id,stage.live.id!==s.slotB.id]") == [old, True]
    print("OK  Draft, live output, standby swap")
    tab("Фонотека")
    p.keyboard.press("F2")
    wait("editing")
    # Real audio elements, with enough distinct ids to span more than one page.
    j("""() => {
     const m=mixer, item=m.items.find(i=>i.id==='lantern0')
     for(let i=0;i<86;i++)m.items.push({...item,id:'wav'+i,name:'Фрагмент '+i})
     drawMedia()
    }""")
    root = p.locator(".tunes18")
    root.get_by_label("Поиск в файлах").fill("фрагмент")
    assert root.locator(".file16").count() == 60
    root.get_by_label("Выделить все найденные").check()
    root.get_by_label("Назначить канал").select_option("effect")
    root.get_by_role("button", name="Назначить канал").click()
    assert j("fileBus(mediaEntry('wav85'))==='effect'")
    root.get_by_text("＋ Плейлист из выбранных").click()
    p.locator("#edit18 input").fill("Вечер у реки")
    p.locator("#edit18 .primary").click()
    assert j("mixer.library.lists.at(-1).tracks.length") == 86
    root.locator(".playlist18").get_by_text("☆", exact=False).click()
    root.locator(".file16").first.get_by_text("↓", exact=True).click()
    assert j("sceneList18().tracks.slice(0,2)") == ["wav1", "wav0"]
    p.locator(".play18 button").click()
    wait("mixer.track?.mediaId==='wav1' && !mixer.track.paused")
    p.locator(".transport18").get_by_label("Следующая композиция").click()
    wait("mixer.track?.mediaId==='wav0' && !mixer.track.paused")
    root.locator(".hit18").first.click()
    wait("mixer.effects.has('wav1') && !mixer.track.paused")
    j("stopSounds();save();saveMedia()")
    j("()=>mediaWrites")
    child.close()
    wait("!win")
    p.reload()
    p.locator("#projects").get_by_text("Играть", exact=True).first.click()
    wait("mixer?.ready && !!d")
    assert j("sceneList18().tracks.length===86 && !audioActive()")
    assert j("mapLayers(s.map).some(l=>l.name==='За колонной' && l.key==='4' && l.points.length===4)")
    assert j("covered(s.map,.4,.75)")
    assert not errors, errors
    print("OK  86 tracks, bulk routing, order, playlist, effect over background, silent restart")


if __name__ == "__main__":
    with sync_playwright() as pw:
        b = pw.chromium.launch(
            executable_path=os.getenv("CHROMIUM_PATH"),
            args=["--no-sandbox", "--autoplay-policy=no-user-gesture-required"],
        )
        try:
            check(b.new_page(viewport=dict(width=1230, height=1040)))
        finally:
            b.close()

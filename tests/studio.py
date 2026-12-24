"""Exercise the independent offline build with a GM and an audience window."""

import json
import os
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile
from playwright.sync_api import sync_playwright, expect

app = Path(__file__).resolve().parents[1] / "dist/studio/index.html"

with sync_playwright() as pw, TemporaryDirectory() as tmp:
    browser = pw.chromium.launch(
        executable_path=os.getenv("CHROMIUM_PATH", "/usr/bin/chromium"), args=["--no-sandbox"]
    )
    p = browser.new_page(viewport=dict(width=1440, height=900))
    p.set_default_timeout(3900)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.route("http://localhost/**", lambda r: r.fulfill(path=app, content_type="text/html"))
    p.goto("http://localhost/")

    def click(text, scope=p):
        scope.get_by_text(text, exact=True).first.click()

    def button(name):
        p.get_by_title(name, exact=True).first.click()

    def tab(name):
        click(name, p.locator(".appbar nav"))

    def close():
        p.keyboard.press("Escape")
        p.locator("dialog").wait_for(state="detached")

    def shot(name):
        if path := os.getenv("STUDIO_SHOTS"):
            p.wait_for_timeout(300)
            p.screenshot(path=Path(path) / (name + ".jpg"), quality=90)

    p.locator(".story").wait_for()
    shot("studio")
    with p.expect_popup() as popup:
        click("Открыть экран")
    public = popup.value
    public.on("pageerror", lambda e: errors.append(str(e)))
    public.set_viewport_size(dict(width=1280, height=720))
    assert not public.locator("button, textarea, .token").count()
    button("Показать этот вид на экране игроков")
    public.wait_for_selector(".publicToken")
    assert public.locator(".publicToken").count() == 4
    assert not public.locator("body").inner_text().strip()
    # Every hide entry must preserve the same frame for explicit return.
    for hide in (
        lambda: p.locator(".liveSwitch").click(),
        lambda: button("Скрыть карту у игроков"),
        lambda: p.keyboard.press("Alt+h"),
        lambda: public.keyboard.press("Alt+h"),
    ):
        hide()
        expect(public.locator(".surface")).to_have_count(0)
        public.keyboard.press("Alt+h")
        expect(public.locator(".surface")).to_have_count(0)
        p.locator(".liveSwitch").click()
        expect(public.locator(".publicToken")).to_have_count(4)

    # Count actual write transactions, including failure and recovery.
    save_status = p.get_by_title("Сохранить на устройстве", exact=True)
    expect(save_status).to_have_text("Сохранено")
    p.evaluate("""() => {
        const transaction = IDBDatabase.prototype.transaction
        window.writes = 0
        IDBDatabase.prototype.transaction = function(...args) {
            if (args[1] === "readwrite") {
                window.writes++
                if (window.failWrite) throw new DOMException("test", "QuotaExceededError")
            }
            return transaction.apply(this, args)
        }
    }""")
    for save in (save_status.click, lambda: p.keyboard.press("Control+s")):
        p.evaluate("window.failWrite = true")
        before = p.evaluate("window.writes")
        save()
        expect(save_status).to_have_text("Ошибка записи")
        expect(p.locator(".toast")).to_contain_text("Скачайте копию")
        p.evaluate("window.failWrite = false")
        save()
        expect(save_status).to_have_text("Сохранено")
        assert p.evaluate("window.writes") == before + 2
    hero = p.locator(".personRow").filter(has_text="Эйра")
    for undo in (lambda: button("Отменить · Ctrl+Z"), lambda: p.keyboard.press("Control+z")):
        button("−1 хит · Эйра")
        expect(hero).to_contain_text("23")
        undo()
        expect(hero).to_contain_text("24")
        expect(save_status).to_have_text("Сохранено")
        expect(public.locator(".publicToken")).to_have_count(4)
    print("OK hide and return, manual write failure and retry, undo from button and keyboard")
    p.locator("[data-area=party] header button").first.click()
    click("Карта", p.locator("dialog"))
    maps = p.locator('[data-area="map"]')
    expect(maps).to_have_count(2)
    maps.first.get_by_title("Перемещать карту", exact=True).focus()
    maps.last.locator(".canvas").hover()
    p.keyboard.press("w")
    expect(maps.first.get_by_title("Выделение · W")).to_have_attribute("aria-pressed", "true")
    expect(maps.last.get_by_title("Выделение · W")).to_have_attribute("aria-pressed", "false")
    p.keyboard.press("Escape")
    p.keyboard.press("Control+z")
    expect(maps).to_have_count(1)
    click("К улике")
    click("Мигнуть игрокам")
    public.wait_for_selector(".flash")
    assert "ключ" not in public.content().lower().split("<body")[-1]
    button("Показать игрокам")
    assert public.locator(".publicToken").count() == 5
    expect(p.locator("dialog")).to_have_count(0)
    p.locator(".editorSide select").first.select_option(index=1)
    button("Скрыть · N")
    button("Эфир, запас и история")
    p.keyboard.press("Control+z")
    p.keyboard.press("Alt+h")
    expect(public.locator(".surface")).to_have_count(0)
    expect(p.locator("dialog")).to_be_visible()
    p.locator("dialog").get_by_title("Вернуть кадр", exact=True).click()
    expect(public.locator(".publicToken")).to_have_count(5)
    click("Участники", p.locator("dialog"))
    click("Заполнить", p.locator("dialog"))
    assert "Эйра" in public.locator("body").inner_text()
    assert "Мира" not in public.locator("body").inner_text()
    assert public.locator(".surface").bounding_box()["height"] >= 720
    shot("stage")
    close()
    click("Мой вид")
    button("Приблизить")
    assert public.locator(".surface").bounding_box()["height"] > 900
    shot("camera")
    button("Следующая сцена")
    assert "Эйра" in public.locator("body").inner_text()
    button("Предыдущая сцена")
    field = p.locator(".composer textarea")
    field.fill("Обещание королеве")
    field.press("End")
    field.press("x")
    field.press("Control+z")
    expect(field).to_have_value("Обещание королеве")
    field.evaluate("e => e.setSelectionRange(1, 5)")
    p.keyboard.press("Control+s")
    expect(save_status).to_have_text("Сохранено")
    p.keyboard.press("F2")
    expect(p.locator(".appbar .mode")).to_have_text("Игра")
    field.evaluate("""e => e.dispatchEvent(new KeyboardEvent('keydown', {
        code: 'KeyH', key: 'р', bubbles: true, altKey: true, isComposing: true
    }))""")
    expect(public.locator(".surface")).to_have_count(0)
    expect(field).to_be_focused()
    assert field.evaluate("e => [e.selectionStart, e.selectionEnd]") == [1, 5]
    p.locator(".liveSwitch").click()
    expect(public.locator(".surface")).to_have_count(1)
    field.focus()
    p.keyboard.press("Alt+h")
    assert not public.locator(".surface").count()
    field.press("Enter")
    assert "Обещание" in p.locator(".note").first.inner_text()
    print("OK projection, secrecy, flash, item, fill, camera, scene independence, hide, notes")
    button("−1 хит · Эйра")
    assert "23" in p.locator(".personRow").filter(has_text="Эйра").inner_text()
    p.keyboard.press("F2")
    point = p.locator(".token").first
    box = point.bounding_box()
    p.mouse.move(box["x"] + 12, box["y"] + 12)
    p.mouse.down()
    p.mouse.move(box["x"] + 80, box["y"] + 42, steps=4)
    p.mouse.up()
    assert not p.locator("dialog").count()
    assert point.bounding_box()["x"] > box["x"] + 30
    click("Туман")
    p.locator(".canvas").focus()
    p.keyboard.press("Home")
    rect = p.locator(".canvas .surface").bounding_box()
    p.mouse.move(rect["x"] + rect["width"] * .2, rect["y"] + rect["height"] * .2)
    p.mouse.down()
    p.mouse.move(rect["x"] + rect["width"] * .45, rect["y"] + rect["height"] * .55, steps=5)
    p.mouse.up()
    assert p.locator(".canvas .veil").count() == 1
    p.keyboard.press("F2")
    button("Бросить d12")
    assert int(p.locator(".lastResult").inner_text()) <= 12
    tab("Бой")
    click("Начать бой")
    click("Следующий ход")
    shot("fight")
    click("Игрокам")
    assert "d12" in public.locator("body").inner_text()
    public.keyboard.press("Alt+h")
    assert "d12" not in public.locator("body").inner_text()
    click("Дождь")
    assert p.locator(".soundPad [aria-pressed=true]").count() == 1
    p.keyboard.press("Alt+m")
    assert not p.locator(".soundPad [aria-pressed=true]").count()
    print("OK movement, fog, dice, combat, audio")
    tab("Материалы")
    p.locator(".amTile").first.click()
    shot("library")
    tab("Показ")
    shot("output")
    tab("Ведение")
    p.locator("[data-area=journal] header button").first.click()
    click("Справа")
    click("Броски", p.locator("dialog"))
    assert p.locator("[data-area=dice]").count() == 1
    button("Проекты, партии и экспорт")
    with p.expect_download() as download:
        click("Скачать проект")
    saved = Path(tmp) / "session.gmsdesk"
    download.value.save_as(saved)
    with ZipFile(saved) as z:
        assert "air" not in z.namelist()
        assert json.loads(z.read("runs.json"))[0]["notes"][0]["text"] == "Обещание королеве"
    click("Новая партия")
    assert "24" in p.locator(".personRow").filter(has_text="Эйра").inner_text()
    assert not p.locator(".note").count()
    button("Проекты, партии и экспорт")
    p.locator("dialog input[type=file]").set_input_files(saved)
    p.locator("dialog").wait_for(state="detached")
    assert "23" in p.locator(".personRow").filter(has_text="Эйра").inner_text()
    p.wait_for_timeout(500)
    p.reload()
    p.locator(".note").first.wait_for()
    assert p.locator("[data-area=dice]").count() == 1
    assert not p.locator(".preview .surface").count()
    print("OK split area, new party, archive round trip and restart")
    p.set_viewport_size(dict(width=390, height=844))
    click("Карта", p.locator("main nav"))
    assert p.locator(".canvas").is_visible()
    shot("compact")
    assert not errors, errors
    p.set_viewport_size(dict(width=1440, height=900))
    button("Проекты, партии и экспорт")
    picker = p.locator("dialog input[type=file]")
    assert picker.get_attribute("accept") == ".gmsdesk"
    invalid = Path(tmp) / "invalid.gmsdesk"
    with ZipFile(invalid, "w") as z:
        z.writestr("format", "unknown/1")
    picker.set_input_files(invalid)
    p.locator("dialog .danger").wait_for()
    assert "Последний фонарь" in p.locator(".project").inner_text()
    private = Path(tmp) / "private.gmsdesk"
    with ZipFile(saved) as z, ZipFile(private, "w") as out:
        world = json.loads(z.read("world.json"))
        world["assets"].append(dict(id="secret", kind="image", private=True,
            name="Тайна", folder="Следы", src=next(a["src"] for a in world["assets"] if a["id"] == "hall")))
        world["scenes"][0]["blocks"][0]["collection"] = "Следы"
        for key in z.namelist():
            out.writestr(key, json.dumps(world) if key == "world.json" else z.read(key))
    picker.set_input_files(private)
    p.locator("dialog").wait_for(state="detached")
    click("Карточки · Следы")
    p.locator("dialog .cards button").click()
    expect(p.locator("dialog")).to_have_count(0)
    assert "вывод заблокирован" in p.locator(".pointFallback").inner_text()
    assert "В эфир" not in p.locator(".pointFallback").inner_text()
    close()
    print("OK invalid format rejected and private project material protected")
    assert not errors, errors
    p.set_viewport_size(dict(width=1440, height=900))
    p.wait_for_selector(".canvas")
    p.locator(".project").click()
    click("Новая копия демосцены")
    p.locator(".token").first.wait_for()

    def layout():
        return p.locator(".pane").evaluate_all("els=>els.map(x=>x.dataset.area)")

    def press(s):
        p.get_by_text(s, exact=True).first.click()

    def rez(el, dx, dy):
        box = el.bounding_box()
        x = box["x"] + box["width"] * 0.5
        y = box["y"] + box["height"] * 0.5
        p.mouse.move(x, y)
        p.mouse.down()
        p.mouse.move(x + dx, y + dy, steps=5)
        p.mouse.up()

    for el in [".cell", ".pane"]:
        before_width = p.locator(el).first.bounding_box()["width"]
        rez(p.locator(".sash" if el == ".cell" else ".divider").first, 74, 0)
        assert p.locator(el).first.bounding_box()["width"] > before_width + 60
    p.locator("[data-area=journal] header").drag_to(p.locator(".divider").first)
    print("dragging journal to boundary", layout())
    assert layout()[1] == "journal"
    p.locator("[data-area=party] header").drag_to(p.locator("[data-area=story] header"))
    print("exchange", layout())
    assert layout()[0] == "party"
    p.keyboard.press("Alt+j")
    p.keyboard.type("test")
    press("Материалы")
    p.locator(".appbar nav").get_by_text("Ведение").click()
    assert p.locator("textarea").first.input_value() == "test"
    p.locator(".project").click()
    p.locator("dialog input[placeholder^=Название]").fill("Чужой лес")
    press("Создать")
    p.wait_for_selector(".emptyMap")
    press("Написать начало сцены")
    p.locator("textarea[placeholder=Текст]").fill("Туман на деревьях")
    p.locator("dialog").get_by_text("Сохранить", exact=True).click()
    p.locator(".story").get_by_text("Туман на деревьях").wait_for()
    p.locator(".appbar nav").get_by_text("Материалы").click()
    p.locator("input[type=file]").set_input_files("studio/assets/hall.webp")
    p.get_by_title("Свойства ресурса").click()
    press("Новый вид сцены")
    p.locator(".appbar nav").get_by_text("Ведение").click()
    p.locator(".canvas .surface>img").wait_for()
    press("Точка")
    p.locator(".canvas").click()
    p.locator("input[placeholder=Название]").fill("Огонёк")
    p.locator(".editorSide").get_by_text("Сохранить", exact=True).click()
    p.locator(".token").wait_for()
    p.wait_for_timeout(500)
    p.reload()
    p.locator(".token").wait_for()
    print("OK New project / import image / create point / reload")
    assert not errors, errors
    browser.close()

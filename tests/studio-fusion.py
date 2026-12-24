"""Exercise editing, public masks and music in a real pair of browser windows."""

import json
import os
import wave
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
    p.set_default_timeout(4000)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.route("http://localhost/**", lambda r: r.fulfill(path=app, content_type="text/html"))
    p.goto("http://localhost/")

    def click(name, root=p):
        root.get_by_text(name, exact=True).first.click()

    def button(name, root=p):
        root.get_by_title(name, exact=True).first.click()

    def tab(name):
        click(name, p.locator(".appbar nav"))

    def shot(name, page=p):
        if path := os.getenv("STUDIO_SHOTS"):
            p.wait_for_timeout(200)
            page.screenshot(path=Path(path) / (name + ".jpg"), quality=90)

    def drag(el, dx, dy):
        rect = el.bounding_box()
        x, y = rect["x"] + rect["width"] / 2, rect["y"] + rect["height"] / 2
        p.mouse.move(x, y)
        p.mouse.down()
        p.mouse.move(x + dx, y + dy, steps=6)
        p.mouse.up()

    with p.expect_popup() as popup:
        click("Открыть экран")
    public = popup.value
    public.set_viewport_size(dict(width=1280, height=720))
    public.on("pageerror", lambda e: errors.append(str(e)))
    tab("Карта")
    button("Показать этот вид на экране игроков")
    tokens = public.locator(".publicToken")
    expect(tokens).to_have_count(4)
    expect(p.locator(".appbar .mode")).to_have_text("Игра")
    click("Туман")
    p.get_by_label("Форма", exact=True).select_option("polygon")

    def pos(x, y):
        box = p.locator(".canvas .surface").bounding_box()
        return box["x"] + box["width"] * x, box["y"] + box["height"] * y

    for x, y in [(0.26, 0.48), (0.42, 0.46), (0.44, 0.62), (0.34, 0.67), (0.26, 0.61)]:
        p.mouse.click(*pos(x, y))
    click("Замкнуть")
    expect(tokens).to_have_count(3)
    tree = p.locator(".outliner")
    tree.get_by_label("Имя объекта").fill("Секретная арка")
    handle = p.locator(".nodeHandle").first
    left = handle.bounding_box()["x"]
    drag(handle, 36, -20)
    assert handle.bounding_box()["x"] > left + 25
    button("Добавить вершину")
    expect(p.locator(".nodeHandle")).to_have_count(6)
    p.locator(".nodeHandle").nth(1).click(button="right")
    expect(p.locator(".nodeHandle")).to_have_count(5)
    p.get_by_label("Клавиша зоны").select_option("4")
    name_field = tree.get_by_label("Имя объекта")
    name_field.focus()
    p.keyboard.press("Alt+4")
    expect(tokens).to_have_count(3)
    name_field.evaluate("el => el.blur()")
    for flags in ({"repeat": True}, {"isComposing": True}, {"shiftKey": True}, {"ctrlKey": True}):
        p.evaluate("""flags => window.dispatchEvent(new KeyboardEvent('keydown', {
            code: 'Digit4', altKey: true, ...flags
        }))""", flags)
        expect(tokens).to_have_count(3)
    p.keyboard.press("F1")
    p.keyboard.press("Alt+4")
    expect(tokens).to_have_count(3)
    p.keyboard.press("Escape")
    p.locator("dialog").wait_for(state="detached")
    public.keyboard.press("Alt+4")
    expect(tokens).to_have_count(3)
    p.keyboard.press("Alt+4")
    expect(tokens).to_have_count(4)
    p.keyboard.press("Alt+4")
    expect(tokens).to_have_count(3)
    p.locator(".toast").first.wait_for(state="hidden", timeout=5000)
    shot("map")
    assert "Секретная арка" not in public.locator("body").inner_text()
    button("Открыть участок · Секретная арка", tree)
    expect(tokens).to_have_count(4)
    button("Закрыть туманом · Секретная арка", tree)
    expect(tokens).to_have_count(3)
    # Either source makes one persistent, undoable change to the same mask.
    for show, undo in (
        (lambda: p.keyboard.press("Alt+4"), lambda: button("Отменить · Ctrl+Z")),
        (lambda: button("Открыть участок · Секретная арка", tree), lambda: p.keyboard.press("Control+z")),
    ):
        show()
        expect(tokens).to_have_count(4)
        expect(p.get_by_title("Сохранить на устройстве", exact=True)).to_have_text("Сохранено")
        undo()
        expect(tokens).to_have_count(3)
        expect(tree.get_by_title("Открыть участок · Секретная арка")).to_have_count(1)
    # Local native undo and the global button have different owners.
    button("Открыть участок · Секретная арка", tree)
    expect(tokens).to_have_count(4)
    tree.get_by_text("Секретная арка", exact=True).first.click()
    name_field.click()
    name_field.press("End")
    name_field.press_sequentially("X")
    name_field.press("Control+z")
    expect(name_field).to_have_value("Секретная арка")
    expect(tokens).to_have_count(4)
    name_field.press_sequentially("Y")
    button("Отменить · Ctrl+Z")
    expect(tokens).to_have_count(3)
    expect(tree.get_by_title("Открыть участок · Секретная аркаY")).to_have_count(1)
    tree.get_by_text("Секретная аркаY", exact=True).click()
    name_field.fill("Секретная арка")
    name_field.blur()
    print("OK 04.1 native text undo and global gameplay undo")
    click("Рисовать")
    p.get_by_label("Форма", exact=True).select_option("arrow")
    p.mouse.move(*pos(0.45, 0.31))
    p.mouse.down()
    p.keyboard.press("Alt+4")
    expect(tokens).to_have_count(3)
    p.mouse.move(*pos(0.69, 0.26), steps=6)
    p.mouse.up()
    lines = public.locator(".traces").first.locator("path")
    expect(lines).to_have_count(1)
    tree.get_by_title("Скрыть рисунок", exact=False).first.click()
    expect(lines).to_have_count(0)
    print("OK editable polygon fog, token filtering, handle drag, eye toggles and arrow")
    tab("Показ")
    click("Компоновщик")
    click("С отрядом")
    button("Разделить снизу")
    p.get_by_label("Источник зоны").select_option("asset")
    click("Выбрать файл зоны")
    p.locator("dialog.amSheet input[type=search]").fill("Места")
    p.locator("dialog.amSheet .amTile").filter(has_text="Под дождём").dblclick()
    divider = p.locator(".mosaic [role=separator]").last
    x = divider.bounding_box()["x"]
    drag(divider, -58, 0)
    assert divider.bounding_box()["x"] < x - 38
    p.set_viewport_size(dict(width=1280, height=720))
    expect(p.get_by_text("Показать макет", exact=True)).to_be_in_viewport(ratio=1)
    shot("laptop")
    p.set_viewport_size(dict(width=1440, height=900))
    shot("composer")
    assert not public.locator(".castZone").count()
    click("Показать макет")
    expect(public.locator(".castZone strong")).to_have_count(3)
    assert "Эйра" not in public.locator("body").inner_text()
    assert not public.locator("button, [role=separator], .nodeHandle").count()
    shot("public", public)
    p.keyboard.press("Alt+h")
    expect(public.locator(".surface")).to_have_count(0)
    p.locator(".liveSwitch").click()
    expect(public.locator(".castZone strong")).to_have_count(3)
    click("Эфир и запас")
    p.get_by_title("Поменять с запасом").first.click()
    expect(public.locator(".castZone")).to_have_count(0)
    expect(tokens).to_have_count(3)
    click("Подготовить запас")
    click("Выбрать файл в запас")
    p.locator("dialog.amSheet input[type=search]").fill("Эйра")
    p.locator("dialog.amSheet .amTile").dblclick()
    expect(tokens).to_have_count(3)
    print("OK three regions, image, drag separator, explicit publish, blackout, restore, swap")
    tab("Музыка")
    lib = p.locator(".musicArea")
    button("Играть · За дубовым столом", lib)
    expect(lib.locator(".track.now")).to_contain_text("За дубовым столом")
    button("Следующий трек", lib)
    expect(lib.locator(".track.now")).to_contain_text("Туман над рекой")
    expect(lib.get_by_label("Позиция трека")).not_to_have_value("0")
    lib.locator(".track.now").drag_to(p.locator(".soundPad"))
    expect(p.locator(".soundPad")).to_contain_text("Туман над рекой")
    shot("music")
    button("Пауза музыки", lib)
    group = Path(tmp) / "Forest" / "Rain"
    group.mkdir(parents=True)
    for i in range(88):
        with wave.open(str(group / f"Oak {i:02d}.wav"), "wb") as audio:
            audio.setparams((1, 1, 8000, 8000, "NONE", ""))
            audio.writeframes(bytes([128]) * 8000)
    lib.locator("input[webkitdirectory]").set_input_files(group.parent)
    click("Forest", lib)
    expect(lib.locator(".track")).to_have_count(80)
    lib.get_by_label("Канал папки").select_option("weather")
    lib.get_by_placeholder("Трек или папка").fill("oak 8")
    expect(lib.locator(".track")).to_have_count(8)
    click("Выбрать все", lib)
    lib.get_by_label("Назначить канал выбранным").select_option("music")
    lib.get_by_placeholder("Новый плейлист").fill("Дождь")
    click("Из выборки", lib)
    expect(lib.locator(".track")).to_have_count(8)
    click("Для сцены", lib)
    button("На пульт · Oak 80.wav", lib)
    button("Остановить музыку", lib)
    print("OK music playback, queue, 88 files, inherited channel, batch routing and playlist")
    p.locator(".project").click()
    with p.expect_download() as download:
        click("Скачать проект")
    saved = Path(tmp) / "roundtrip.gmsdesk"
    download.value.save_as(saved)
    with ZipFile(saved) as z:
        assert z.testzip() is None and z.read("format") == b"shirma-studio/2"
        mix = json.loads(z.read("mix.json"))
        ids = mix["lists"][-1]["tracks"]
        assert len(ids) == 8 and all(mix["routing"][i] == "music" for i in ids)
        assert z.read("audio/" + ids[0])[:4] == b"RIFF"

    def load(path):
        p.locator("dialog input[type=file]").set_input_files(path)
        p.locator("dialog").wait_for(state="detached")

    load(saved)
    p.wait_for_timeout(520)
    p.reload()
    tab("Музыка")
    lib.get_by_placeholder("Трек или папка").fill("Oak 80")
    button("Играть · Oak 80.wav", lib)
    expect(lib.get_by_label("Позиция трека")).not_to_have_value("0")
    tab("Карта")
    expect(tree.get_by_text("Секретная арка", exact=True)).to_be_visible()
    old = Path(tmp) / "legacy.gmsdesk"
    with ZipFile(saved) as z, ZipFile(old, "w") as legacy:
        legacy.writestr("format", "shirma-studio/1")
        world = json.loads(z.read("world.json"))
        world["assets"] = [
            a
            for a in world["assets"]
            if a["id"] not in ids and not a["folder"].startswith("Forest")
        ]
        for sc in world["scenes"]:
            sc.pop("stage", None)
            for v in sc["views"]:
                v.pop("layers", None)
        legacy.writestr("world.json", json.dumps(world))
        runs = json.loads(z.read("runs.json"))
        runs[0].pop("layers", None)
        runs[0]["fog"] = {
            world["scenes"][0]["views"][0]["id"]: [dict(x=0.1, y=0.1, w=0.15, h=0.15)]
        }
        legacy.writestr("runs.json", json.dumps(runs))
        mix.pop("lists", None)
        legacy.writestr("mix.json", json.dumps(mix))
        for n in ["desk.json", "current.json", "output.json"]:
            legacy.writestr(n, z.read(n))
    p.locator(".project").click()
    load(old)
    tab("Карта")
    expect(tree.get_by_title("Открыть участок · Зона 1")).to_be_visible()
    print("OK restored audio, layers and old fog migration")
    assert not errors, errors
    p.set_viewport_size(dict(width=390, height=844))
    tab("Карта")
    assert p.locator(".appbar nav button").evaluate_all(
        "items=>items.every(b=>b.scrollWidth <= b.clientWidth+1)"
    )
    shot("narrow")
    browser.close()

"""Real IndexedDB, controlled failures, independent private and public pages."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

app = Path(__file__).resolve().parents[1] / "dist/studio/index.html"
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH", "/usr/bin/chromium"))
    p = browser.new_page(viewport=dict(width=1440, height=900))
    p.set_default_timeout(7000)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.route("http://localhost/**", lambda r: r.fulfill(path=app, content_type="text/html"))
    p.goto("http://localhost/")
    status = p.get_by_title("Сохранить на устройстве", exact=True)
    field = p.locator(".composer textarea")
    hero = p.locator(".personRow").filter(has_text="Эйра")
    expect(status).to_have_text("Сохранено")
    original = p.evaluate("localStorage['studio-id']")
    p.get_by_title("−1 хит · Эйра").click()
    field.fill("не отправлять")
    p.keyboard.press("Control+s")
    expect(status).to_have_text("Сохранено")
    p.get_by_title("Отменить · Ctrl+Z").click()
    expect(hero).to_contain_text("24")
    p.keyboard.press("Control+Shift+z")
    expect(hero).to_contain_text("23")
    p.keyboard.press("Control+z")
    expect(status).to_have_text("Сохранено")
    p.evaluate("localStorage.clear()")
    p.reload()
    expect(field).to_have_value("не отправлять")
    expect(hero).to_contain_text("24")
    print("OK A, redo, lost localStorage catalog and restart")

    p.locator(".project").click()
    with p.expect_download() as download:
        p.get_by_text("Скачать проект").click()
    archive = download.value.path()
    picker = p.locator("dialog input[type=file]")
    status.evaluate("el => el.click()")
    p.wait_for_function("id => localStorage['studio-id'] === id", arg=original)
    p.evaluate("""() => {
        const transaction = IDBDatabase.prototype.transaction
        IDBDatabase.prototype.transaction = function(...args) {
            const tx = transaction.apply(this,args)
            if (args[1] === 'readwrite' && --window.untilAbort === 0)
                queueMicrotask(() => tx.abort())
            return tx
        }
    }""")
    for n, message in [(1, "Ошибка записи"), (2, "Новый проект не записан")]:
        p.evaluate("n => window.untilAbort = n", n)
        picker.set_input_files(archive)
        expect(p.locator("dialog .danger")).to_contain_text(message)
        expect(p.locator(".toast")).not_to_contain_text("Импортирована")
        assert p.evaluate("localStorage['studio-id']") == original
    picker.set_input_files(archive)
    p.locator("dialog").wait_for(state="detached")
    assert original != p.evaluate("localStorage['studio-id']")
    assert p.evaluate("Object.keys(localStorage).filter(k => k.startsWith('studio-book:')).length") == 2
    p.locator(".project").click()
    p.locator("dialog input").first.fill("копия проекта")
    p.keyboard.press("Control+s")
    expect(status).to_have_text("Сохранено")
    p.reload()
    expect(p.locator(".project")).to_contain_text("копия проекта")
    p.locator(".project").click()
    p.locator("dialog button").filter(has_text="Последний фонарь").click()
    expect(p.locator(".project")).to_contain_text("Последний фонарь")
    expect(field).to_have_value("не отправлять")
    print("OK B, rollback of either transaction, retry, isolated projects and restart")
    show = p.get_by_title("Показать этот вид на экране игроков")
    live = p.locator(".liveSwitch")
    show.click()
    expect(live).to_have_text("Кадр")

    def connect():
        with p.expect_popup() as window:
            p.get_by_text("Открыть экран", exact=True).click()
        q = window.value
        q.on("pageerror", lambda e: errors.append(str(e)))
        expect(live).to_have_text("Скрыт")
        expect(q.locator(".surface")).to_have_count(0)
        return q

    q = connect()
    # The portal shares the renderer. Hold image decoding beyond the ack deadline.
    q.evaluate("""() => {
        const original = HTMLImageElement.prototype.decode
        let resume
        const pending = new Promise(ok => resume = ok)
        HTMLImageElement.prototype.decode = function() { return pending.then(() => original.call(this)) }
        window.resume = () => { HTMLImageElement.prototype.decode = original; resume() }
    }""")
    live.click()
    expect(live).to_have_text("Отправлен")
    expect(live).to_have_text("Нет ответа")
    expect(q.locator(".picture")).to_be_hidden()
    p.keyboard.press("Alt+h")
    q.evaluate("resume()")
    p.wait_for_timeout(250)
    expect(q.locator(".surface")).to_have_count(0)
    live.click()
    expect(live).to_have_text("Эфир")
    expect(q.locator(".publicToken")).to_have_count(4)
    p.get_by_title("Эфир, запас и история").click()
    p.locator("dialog").get_by_text("Участники", exact=True).click()
    p.keyboard.press("Escape")
    expect(q.locator("body")).to_contain_text("Эйра")

    def toggle():
        p.get_by_text("Состав", exact=True).first.click()
        p.locator("dialog button").filter(has_text="Эйра").click()
        p.keyboard.press("Escape")

    toggle()
    expect(q.locator(".publicToken")).to_have_count(3)
    expect(q.locator("body")).not_to_contain_text("Эйра")
    expect(live).to_have_text("Эфир")
    expect(p.locator(".broadcast .publicToken").first).to_be_visible()
    p.keyboard.press("Control+z")
    expect(q.locator(".surface")).to_have_count(0)
    live.click()
    expect(q.locator(".publicToken")).to_have_count(4)
    p.get_by_title("Пауза", exact=True).first.click()
    toggle()
    expect(q.locator(".surface")).to_have_count(0)
    live.click()
    expect(q.locator(".publicToken")).to_have_count(3)
    q.close()
    expect(p.get_by_text("Без второго экрана", exact=True)).to_be_visible()
    q = connect()
    live.click()
    expect(q.locator(".publicToken")).to_have_count(3)
    expect(q.locator("body")).not_to_contain_text("Эйра")
    q.keyboard.press("Alt+h")
    q.keyboard.press("Alt+h")
    expect(q.locator(".surface")).to_have_count(0)
    print("OK C, delayed decode, timeout, revocation during pause, undo, black reconnect")
    # Keep an independent draft while operating on the live composition.
    toggle()
    def tab(name):
        p.locator(".appbar nav").get_by_text(name, exact=True).click()

    def compose():
        tab("Показ")
        p.get_by_text("Компоновщик", exact=True).first.click()

    compose()
    p.get_by_text("С отрядом", exact=True).click()
    p.get_by_text("Показать макет", exact=True).click()
    cast = q.locator(".castZone strong")
    expect(cast).to_have_count(4)
    expect(live).to_have_text("Эфир")
    p.locator(".project").click()
    p.locator("dialog button[aria-pressed=true]").filter(has_text="Партия 1").click()
    p.locator("dialog").wait_for(state="detached")
    expect(live).to_have_text("Эфир")
    expect(cast).to_have_count(4)
    tab("Ведение")
    toggle()
    expect(cast).to_have_count(3)
    compose()
    p.get_by_text("Три зоны", exact=True).click()
    expect(cast).to_have_count(3)
    p.get_by_title("Отменить · Ctrl+Z").click()
    expect(live).to_have_text("Скрыт")
    expect(q.locator(".mosaic")).to_have_count(0)
    expect(p.locator(".stagePaper .selectZone")).to_have_count(3)
    p.get_by_title("Повторить · Ctrl+Shift+Z").click()
    expect(live).to_have_text("Скрыт")
    expect(p.locator(".stagePaper .selectZone")).to_have_count(3)
    live.click()
    expect(live).to_have_text("Эфир")
    expect(cast).to_have_count(3)
    expect(q.locator(".mosaic.leaf")).to_have_count(2)
    expect(q.locator("body")).not_to_contain_text("Эйра")
    tab("Материалы")
    p.keyboard.press("F2")
    p.locator('[data-area="files"] input[type=file]').set_input_files(
        app.parents[2] / "studio/assets/inn.webp")
    p.get_by_title("Свойства ресурса").click()
    p.get_by_text("Доступно для показа", exact=True).click()
    expect(p.locator('dialog.amSheet')).to_contain_text("Только мастеру")
    p.keyboard.press('Escape')
    expect(live).to_have_text("Эфир")
    expect(cast).to_have_count(3)
    p.keyboard.press("F2")
    tab("Ведение")
    print("OK 04.1 same party, separate draft, undo/redo, explicit return of intact composition")
    q.close()
    # The journal is process-local. Exercise a bad import in this renderer too.
    p.locator(".project").click()
    picker.set_input_files(dict(name="bad.gmsdesk", mimeType="application/zip", buffer=b"bad"))
    expect(p.locator("dialog .danger")).to_contain_text("повреждён")
    p.keyboard.press("Escape")
    p.locator("dialog").wait_for(state="detached")
    p.keyboard.press("F1")
    with p.expect_download() as report:
        p.get_by_text("Скачать диагностику", exact=True).click()
    raw = report.value.path().read_text()
    log = json.loads(raw)["entries"]
    assert any(e["operation"] == "project.import" and e["result"] == "error" for e in log)
    assert any(e["operation"] == "confirmation" and e["result"] == "warning" for e in log)
    for result in ("confirmed", "protected", "pending"):
        assert any(e["system"] == "screen" and e["result"] == result and e["revision"] > 0 for e in log)
    assert any(e["operation"] == "history.undo" and e["result"] == "applied" and
               any(x.get("revision") == e.get("revision") and x["result"] == "protected" for x in log)
               for e in log)
    assert all(private not in raw for private in ["Эйра", "не отправлять", original, "копия проекта"])
    p.keyboard.press("Escape")
    p.locator("dialog").wait_for(state="detached")

    # A failed legacy mirror cannot undo an IndexedDB commit.
    p.evaluate("""() => {Storage.prototype.setItem = () => { throw new DOMException('quota','QuotaExceededError') }}""")
    field.fill("самое новое")
    expect(status).to_have_text("Сохранено")
    p.reload()
    expect(field).to_have_value("самое новое")
    # Corrupt one required section, then open a known-good copy without overwriting it.
    p.evaluate("""id => new Promise((resolve, reject) => {
        const req = indexedDB.open('shirma-studio-1')
        req.onsuccess = () => {
            const tx = req.result.transaction('projects', 'readwrite')
            tx.objectStore('projects').put('missing', [id, 'current'])
            tx.onabort = reject
            tx.oncomplete = () => resolve()
        }
    })""", original)
    p.reload()
    expect(status).to_have_text("Ошибка загрузки")
    p.locator(".project").click()
    p.locator("dialog button").filter(has_text="копия проекта").click()
    expect(p.locator(".project")).to_contain_text("копия проекта")
    expect(field).to_have_value("не отправлять")
    print("OK diagnostic download, mirror failure, corrupt active project and recovery")
    assert not errors, errors
    browser.close()

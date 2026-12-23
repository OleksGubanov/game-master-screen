"""Real IndexedDB, controlled failures, independent private and public pages."""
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
    assert not errors, errors
    browser.close()

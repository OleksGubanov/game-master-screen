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
        page.goto(APP)
        page.wait_for_selector("#projects h3")
        return page

    page = open_app()
    page.get_by_text("Из шаблона", exact=True).click()
    page.get_by_text("Сохранить и играть", exact=True).click()
    page.wait_for_selector("#board")
    counts = "[d.maps.length,d.people.length,d.pages.length,Object.keys(d.C).length]"
    assert page.evaluate(counts) == [2, 3, 2, 14]
    assert sorted(page.evaluate("d.sections.map(g=>g.rule.type)")) == [
        "assign", "list", "personal", "roll", "score"]
    page.evaluate("d.pcs.forEach(p=>active(p.id)); addParty(); hp(s.target,-2)")
    assert page.evaluate("board().tokens.length") == 2
    assert page.evaluate("s.roles[s.target].hp") == 8
    print("OK  Template, five card mechanics, tokens and HP")

    with page.expect_popup() as popup:
        page.evaluate("showPlayer()")
    player = popup.value
    page.wait_for_function("stage.live?.kind === 'map'")
    assert player.locator("#slot").is_visible()
    before = page.evaluate("stage.live.id")
    page.evaluate("mapTo(d.maps[1].id)")
    assert page.evaluate("s.map !== stage.live.id && stage.live.id") == before
    assert page.evaluate("showNote(d.groups['личное'].cards[0].id)") is False
    assert page.evaluate("stage.live.id") == before
    page.evaluate("showNote(d.groups['улика'].cards[0].id)")
    page.wait_for_function("stage.live?.kind === 'note'")
    page.evaluate("hidePlayer()")
    assert not player.locator("#slot").is_visible()
    page.evaluate("closeScreen()")
    print("OK  Separate player window, private card blocked, public card shown, blackout")

    def export(script, dest):
        with page.expect_download() as download:
            page.evaluate(script)
        download.value.save_as(tmp / dest)

    export("exportPackage(false)", "example.zip")
    export("download()", "session.json")
    page.reload()
    page.locator("#projects").get_by_text("Играть", exact=True).click()
    page.wait_for_selector("#board")
    assert page.evaluate("s.roles[s.target].hp") == 8
    page.context.close()

    fresh = open_app()
    fresh.set_input_files("#archive", tmp / "example.zip")
    fresh.wait_for_selector("#board")
    assert fresh.evaluate(counts) == [2, 3, 2, 14]
    assert fresh.evaluate("s.roles[s.target].hp") == 10
    fresh.once("dialog", lambda dialog: dialog.accept())
    fresh.set_input_files("#restore", tmp / "session.json")
    fresh.wait_for_function("s.roles[s.target].hp === 8")
    assert fresh.evaluate("s.boards[d.maps[0].id].tokens.length") == 2
    assert fresh.evaluate("s.map === d.maps[1].id")
    assert not errors, errors
    assert not network, network
    fresh.context.close()
    print("OK  Browser persistence, ZIP and save round trip, no HTTP requests")


if __name__ == "__main__":
    with sync_playwright() as pw, TemporaryDirectory() as temp:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
        try:
            check(browser, Path(temp))
        finally:
            browser.close()

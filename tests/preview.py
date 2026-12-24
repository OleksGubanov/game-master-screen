from playwright.sync_api import sync_playwright,expect
from pathlib import Path
import os
# Simulate the device list and routing API only. No physical isolation is asserted.
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'))
 p=b.new_page(viewport={'width':1366,'height':768})
 p.set_default_timeout(7500)
 p.route('http://localhost/**',lambda route:route.fulfill(path=Path(__file__).resolve().parents[1]/'dist/studio/index.html',content_type='text/html'))
 p.add_init_script("""(()=>{
 const d={kind:'audiooutput',deviceId:'mock',label:'Test'}
 window.devices=[d]
 navigator.mediaDevices.enumerateDevices=async()=>window.devices
 HTMLMediaElement.prototype.setSinkId=async function(id){window.calls=(window.calls||[]).concat(id)}
 })()""")
 p.goto('http://localhost/')
 p.locator('.appbar nav').get_by_text('Материалы').click()
 p.locator('.amSearch input').fill('Туман над рекой')
 tile=p.locator('.amTile').first
 tile.locator('.listen').click()
 probe=p.locator('.audition audio')
 expect(probe).to_have_js_property('paused',False)
 sink=p.get_by_label('Выход пробы',exact=True)
 sink.select_option('mock')
 expect(sink).to_have_value('mock')
 assert probe.evaluate('el=>el.paused')
 p.get_by_title('Продолжить пробу',exact=True).click()
 expect(probe).to_have_js_property('paused',False)
 p.evaluate("()=>{window.devices=[];navigator.mediaDevices.dispatchEvent(new Event('devicechange'))}")
 expect(probe).to_have_js_property('src','')
 tile.locator('.listen').click()
 assert probe.evaluate('el=>el.paused')
 sink.select_option('')
 expect(sink).to_have_value('')
 assert p.evaluate("window.calls")==['mock','']
 tile.locator('.listen').click()
 expect(probe).to_have_js_property('paused',False)
 p.keyboard.press("Alt+m")
 expect(p.locator('.audition')).to_be_hidden()
 print("OK simulated device change, stop, block fallback, explicit return, mute")
 p.locator('.amSearch input').fill('')
 p.locator('.amTile').first.click()
 p.locator('.amTile').nth(1).click(modifiers=['Control'])
 p.locator('.amTile').first.click(button='right')
 menu=p.get_by_role("menu")
 expect(menu.get_by_role("menuitem")).to_have_count(3)
 p.mouse.click(4,4)
 expect(menu).to_have_count(0)
 print("OK multi-select menu, outside click")
 b.close()

from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as api:
 browser=api.chromium.connect_over_cdp('http://127.0.0.1:9229')
 p=browser.contexts[0].pages[0];p.set_viewport_size({'width':1100,'height':680})
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.set_default_timeout(6000)
 p.reload()
 def click(s): p.get_by_text(s,exact=True).first.click()
 def key(s): p.keyboard.press(s)
 def drag(a,b):
  p.mouse.move(*a);p.mouse.down();p.mouse.move(*b,steps=12);p.mouse.up()
 def count(n): assert p.locator('section').count()==n
 click('С чистого листа');click('Справа');count(2)
 key('F2');key('ArrowDown');key('Escape')
 drag((550,250),(420,250))
 p.wait_for_timeout(150)
 assert abs(p.locator('section').first.bounding_box()['width']-417)<6
 click('Снизу');count(3)
 p.get_by_title('Свернуть',exact=True).first.click()
 p.get_by_title('Раскрыть',exact=True).first.click()
 key('Control+Space');count(1);key('Escape');count(3)
 p.reload();p.wait_for_timeout(200);count(3)
 assert not errors,errors
 print('shell ok')
 click('Пример')
 def shot(name):
  p.wait_for_timeout(500)
  p.screenshot(path='/tmp/'+name+'.jpg',quality=88,timeout=12000)
 shot('first')
 key('F2');shot('palette')
 key('Escape')
 click('Лечение +1')
 assert 'Здоровье · 19' in p.locator('.card').inner_text()
 click('Изменить')
 click('Добавить');click('Группа')
 handles=p.locator('.grab')
 handles.first.scroll_into_view_if_needed()
 source=handles.first.bounding_box()
 dest=p.get_by_text('Внутрь',exact=True).last.bounding_box()
 drag((source['x']+12,source['y']+12),(dest['x']+24,dest['y']+12))
 assert p.locator('.node:not(.top) .node .card').count()==1
 shot('edit')
 click('Готово')
 click('С чистого листа')
 def choose(name):
  key('F2');p.get_by_placeholder('Найти редактор').fill(name);key('Enter');p.wait_for_timeout(120)
 choose('Таймер')
 click('1 м')
 p.get_by_title('Меню области').click();click('Разделить справа')
 choose('Таймер')
 assert p.locator('time').all_inner_texts()==['01:00','05:00']
 drag((550,240),(178,240))
 p.get_by_title('Меню области').last.click();click('Разделить снизу')
 choose('Таймер')
 drag((640,347),(640,551))
 shot('timers')
 print(p.locator('.watch').evaluate_all('els=>els.map(e=>[e.className,e.clientWidth,e.clientHeight,e.scrollWidth,e.scrollHeight])'))
 drag((85,55),(606,225))
 assert p.locator('time').all_inner_texts()[1]=='01:00'
 p.get_by_title('Меню области').last.click();click('Объединить во вкладки');count(2)
 key('Control+z');count(3)
 click('С чистого листа')
 choose('Галерея');shot('gallery')
 click('С чистого листа');choose('Композиция')
 click('Добавить');click('Две панели')
 click('Внутрь');p.locator('.popup').get_by_text('Таймер',exact=True).click()
 p.get_by_text('Внутрь',exact=True).last.click();click('Здоровье')
 click('Готово')
 drag((550,190),(320,190))
 assert p.locator('.inner').first.bounding_box()['width']<350
 p.reload();p.wait_for_timeout(320)
 assert p.locator('.watch').count()==1 and p.locator('.health').count()==1
 with browser.contexts[0].expect_page() as public:
  click('Игроки')
 out=public.value;out.wait_for_load_state()
 assert out.url.endswith('player.html') and out.evaluate('!window.lab && !localStorage.lab')
 out.close()
 assert not errors,errors
 print('components + public ok')
 import os
 if os.getenv('LAB_PROBE'):
  choose('Проба')
  assert p.get_by_text('Подключено').count()==1
  print('registry ok')
 click('Пример')
 p.get_by_title('Свернуть',exact=True).first.click()
 shot('fold')
 p.get_by_title('Раскрыть',exact=True).first.click()
 assert not errors,errors
 p.wait_for_timeout(400)
 p.evaluate("setTimeout(()=>window.close(),100)")

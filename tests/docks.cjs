// Drive the public controls, including the overflow palette on narrow screens.
const area=editor=>editor.locator('xpath=ancestor::*[contains(concat(" ",normalize-space(@class)," ")," sd-area ")][1]')
const controls=editor=>area(editor).locator(':scope > .sd-frame > .sd-notch .sd-controls')
const panel=(page,key)=>page.locator('[data-editor="'+key+'"]:visible').first()
async function choose(page,editor,key){
 await controls(editor).locator('[data-action=selector]').click()
 await page.locator('.sd-popup [data-content="'+key+'"]').click()
}
async function pin(page,key){
 const button=page.locator('.sd-controls [data-action=select][data-content="'+key+'"]:visible').first()
 if(await button.count())return button.click()
 const more=page.locator('.sd-controls [data-action=pins]:visible')
 for(const b of await more.all()){
  await b.click()
  const item=page.locator('.sd-popup [data-content="'+key+'"]')
  if(await item.count())return item.click()
  await page.keyboard.press('Escape')
 }
 throw Error('Нет закрепления '+key)
}
async function menu(page,editor,name){
 await controls(editor).locator('[data-action=menu]').click()
 await page.getByRole('menuitem',{name,exact:true}).click()
}
module.exports={area,controls,panel,choose,pin,menu}

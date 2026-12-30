const {test,expect}=require('@playwright/test');
async function cubic(page){
 await page.goto('/preview/');await expect(page.locator('#sidebar-nav')).toBeAttached();
 await page.getByRole('button',{name:'Примеры обращений'}).click();await page.waitForFunction(()=>window.navigateTo);
 await page.evaluate(async()=>{(await import('/preview/js/core/design.js')).applyDesign('cubic');await navigateTo('dashboard');});
}
test('the window of a quick action appears after its click scene, not under it',async({page})=>{
 await cubic(page);
 for(const name of ['Выдать бан','Кик игрока','Слово в фильтр','Досье игрока']){
  await page.locator('.quick-action-btn',{hasText:name}).click();
  const overlay=page.locator('#modal-overlay');
  expect(await overlay.evaluate(e=>getComputedStyle(e).opacity)).toBe('0');
  await expect(page.locator('.mc-fx')).toHaveCount(0);
  await expect(overlay).toHaveCSS('opacity','1');
  await expect.poll(()=>overlay.evaluate(e=>e.contains(document.activeElement))).toBe(true);
  await page.keyboard.press('Escape');await expect(overlay).toHaveCount(0);
 }
});
test('ban and dossier buttons of a flag are the same size',async({page})=>{
 await page.setViewportSize({width:390,height:844});await cubic(page);
 const buttons=page.locator('#tile-vesuvio_flags .violation-card').first().locator('button');
 await expect(buttons).toHaveText(['Бан','Досье']);
 const [ban,dossier]=await buttons.evaluateAll(all=>all.map(b=>[b.offsetWidth,b.offsetHeight]));
 expect(ban).toEqual(dossier);
});
test('the click scene covers exactly the pressed button and moves it',async({page})=>{
 await cubic(page);
 const button=page.locator('.quick-action-btn',{hasText:'Выдать бан'});
 await button.scrollIntoViewIfNeeded();await page.waitForTimeout(400);const before=await button.boundingBox();await button.click();
 const scene=await page.locator('.mc-fx').boundingBox();
 for(const side of ['x','y','width','height'])expect(Math.abs(scene[side]-before[side])).toBeLessThan(2);
 await expect(button).toHaveClass(/mc-acting/);
 await expect(page.locator('.mc-acting')).toHaveCount(0);
});
test('quick actions: the hammer hits the anvil icon and no drawing lies on a label',async({page})=>{
 await cubic(page);
 const word=page.locator('.quick-action-btn',{hasText:'Слово в фильтр'});
 expect(await word.evaluate(e=>getComputedStyle(e,'::before').display)).toBe('none');
 const ban=page.locator('.quick-action-btn',{hasText:'Выдать бан'});await ban.hover();
 expect(await ban.evaluate(e=>getComputedStyle(e,'::after').display)).toBe('none');
 expect(await ban.locator('.qa-icon').evaluate(e=>getComputedStyle(e,'::after').animationName)).toBe('mc-hammer');
});

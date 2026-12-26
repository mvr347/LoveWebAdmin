const {test,expect}=require('@playwright/test');
const openGroup=page=>page.locator('[data-sidebar-view="subpanel"] .kumo-collapsible[data-open="true"] > [data-kumo-accordion]');
const go=(page,id)=>page.evaluate(i=>window.navigateTo(i),id);

test('sidebar opens the group of the current page and keeps the category',async({page})=>{
 await page.goto('/preview/');
 await expect(page.locator('#sidebar-nav')).toBeAttached();
 // The second visit goes through "recent sections", which hold the same button outside any group.
 for(const id of ['reports','restrictions','reports']){
  await go(page,id);
  await expect(openGroup(page)).toHaveCount(1);
  await expect(openGroup(page)).toHaveAttribute('data-kumo-accordion',id==='reports'?'srv-sup':'srv-mod');
 }
 await go(page,'restrictions');
 await page.locator('[data-sidebar-view="subpanel"] [data-nav="penalty-history"]').click();
 await expect(page.locator('#breadcrumb-category')).toHaveText('Сервер');
 await expect(openGroup(page)).toHaveAttribute('data-kumo-accordion','srv-mod');
});

test('phone section strip scrolls to the selected section',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.goto('/preview/');
 await expect(page.locator('.compact-section-nav')).toBeVisible();
 await go(page,'content');
 await expect(page.locator('.compact-section-link.active')).toBeInViewport({ratio:1});
});

test('subsections open under their section with an arrow and work as ordinary pages',async({page})=>{
 await page.goto('/preview/');await go(page,'anticheat');
 const branch=page.locator('#sidebar-nav [data-nav-branch=anticheat]'),trigger=branch.locator('.nav-branch-trigger'),wave=branch.locator('[data-nav="anticheat:wave"]');
 await expect(branch).toHaveAttribute('data-open','true');
 await expect(branch.locator('[aria-current=page]')).toHaveText('Поток нарушений');
 await wave.click();
 await expect(page.locator('#content-area h2')).toHaveText('Волна наказаний');
 expect(new URL(page.url()).hash).toBe('#section=anticheat&tab=wave');
 // Стрелка сворачивает список, но страницу не меняет; скрытые пункты недоступны с клавиатуры.
 await branch.locator('[data-branch-arrow]').click();
 await expect(trigger).toHaveAttribute('aria-expanded','false');await expect(wave).toBeHidden();
 await expect(page.locator('#content-area h2')).toHaveText('Волна наказаний');
 // Стрелка чужого раздела раскрывает его, не открывая.
 const filter=page.locator('#sidebar-nav [data-nav-branch="chat-filter"]');
 await filter.locator('[data-branch-arrow]').click();
 await expect(filter.locator('[data-nav="chat-filter:check"]')).toBeVisible();
 await expect(page.locator('#content-area h2')).toHaveText('Волна наказаний');
 await filter.locator('[data-nav="chat-filter:check"]').click();
 await expect(page.locator('#content-area h2')).toHaveText('Проверка текста');
 await page.goBack();
 await expect(page.locator('#content-area h2')).toHaveText('Волна наказаний');
 await page.reload();
 await expect(page.locator('#content-area h2')).toHaveText('Волна наказаний');
});

test('phone shows subsections as a dropdown that closes after a choice',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.goto('/preview/');await go(page,'server');
 const box=page.locator('#subsection-switch'),trigger=box.locator('.subsection-switch-trigger');
 await expect(trigger).toHaveText('Список игроков');
 await trigger.click();await expect(trigger).toHaveAttribute('aria-expanded','true');
 await page.keyboard.press('Escape');await expect(trigger).toHaveAttribute('aria-expanded','false');
 await trigger.click();await box.locator('[data-switch-to="server:console"]').click();
 await expect(trigger).toHaveText('Консоль сервера');await expect(trigger).toHaveAttribute('aria-expanded','false');
 await expect(page.locator('#content-area h2')).toHaveText('Консоль сервера');
 await go(page,'reports');await expect(box).toBeHidden();
});

test('subsections without permission are neither listed nor opened',async({page})=>{
 await page.goto('/preview/');
 const seen=await page.evaluate(async()=>{
  const {state}=await import('/preview/js/state.js'),{subsectionsOf,rememberSubsection,currentSubsection}=await import('/preview/js/features/subsections.js');
  state.me={...state.me,isOwner:false,permissions:['VIEW_VESUVIO']};
  rememberSubsection('anticheat','stream');
  return {ids:subsectionsOf('anticheat').map(i=>i.id),open:currentSubsection('anticheat').id};
 });
 expect(seen.ids).not.toContain('stream');expect(seen.open).toBe('wave');
});

for(const theme of ['dark','light'])test('every search field has a magnifier: '+theme,async({page})=>{
 await page.emulateMedia({colorScheme:theme});await page.goto('/preview/');
 let checked=0;
 for(const route of ['reports','appeals','support','journal','restrictions','penalty-history','anticheat:stream','anticheat:wave','anticheat:suspects','anticheat:punishments','chat-filter:words','server:players','staff:personnel','content','loveauth']){
  await go(page,route);await page.waitForTimeout(150);
  const missing=await page.locator('#content-area input[type=search]').evaluateAll(items=>{window.searchCount=items.length;return items.filter(e=>!getComputedStyle(e).backgroundImage.includes('svg')&&!e.parentElement.querySelector('.ui-filterbar-icon svg')).map(e=>e.outerHTML);});
  expect(missing,route).toEqual([]);checked+=await page.evaluate(()=>window.searchCount);
 }
 expect(checked).toBeGreaterThan(9);
});

const {test,expect}=require('@playwright/test');
// The choice is stored by the preview server: a reload before it lands brings the old design back.
const stored=(page,id)=>expect.poll(()=>page.evaluate(d=>[...Object.values(sessionStorage),...Object.values(localStorage)].some(v=>v.includes('"design":"'+d+'"')),id)).toBe(true);
const design=(page)=>page.evaluate(()=>document.documentElement.dataset.design||'base');
async function openChoice(page){await page.locator('#topbar-settings-btn').click();if(await page.locator('.subsection-switch-trigger').isVisible())await expect(page.locator('.subsection-switch-trigger')).toHaveText('Оформление');return page.getByRole('group',{name:'Дизайн панели'});}
test('design switch offers two looks, applies at once and survives reload',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/preview/');await expect(page.locator('#sidebar-nav')).toBeAttached();
 expect(await design(page)).toBe('base');
 await expect(page.locator('[data-block]')).toHaveCount(0);
 const group=await openChoice(page);await expect(group.getByRole('button')).toHaveText(['Базовый','Кубический']);
 await group.getByRole('button',{name:'Кубический'}).click();expect(await design(page)).toBe('cubic');await stored(page,'cubic');
 await expect(group.getByRole('button',{name:'Кубический'})).toHaveAttribute('aria-pressed','true');
 await page.reload();await expect(page.locator('#sidebar-nav')).toBeAttached();expect(await design(page)).toBe('cubic');
 await page.evaluate(()=>navigateTo('dashboard'));await expect(page.locator('#content-area [data-block]').first()).toBeAttached();
 const again=await openChoice(page);
 await again.getByRole('button',{name:'Базовый'}).click();expect(await design(page)).toBe('base');await stored(page,'base');
 await page.reload();await expect(page.locator('#sidebar-nav')).toBeAttached();expect(await design(page)).toBe('base');
 expect(errors).toEqual([]);
});
test('minecraft designs draw search as a spyglass, basic keeps the magnifier',async({page})=>{
 await page.goto('/preview/');const icon=page.locator('svg[data-icon=search]').first();await expect(icon).toBeAttached();
 const image=()=>icon.evaluate(e=>getComputedStyle(e).backgroundImage);
 expect(await image()).toBe('none');
 for(const id of ['cubic','hotbar']){await page.evaluate(async d=>(await import('/preview/js/core/design.js')).applyDesign(d),id);expect(await image()).toContain('data:image/png');}
});
test('design choice fits a phone',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.goto('/preview/');const group=await openChoice(page);await expect(group).toBeVisible();
 const box=await group.boundingBox();expect(box.x).toBeGreaterThanOrEqual(0);expect(box.x+box.width).toBeLessThanOrEqual(390);
});
test('cubic design shows labelled buttons without an icon and keeps the quick action art',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.goto('/preview/');await expect(page.locator('#dash-customize-btn')).toBeVisible();
 const icon=page.locator('#dash-customize-btn svg');await expect(icon).toBeVisible();
 await page.evaluate(async()=>(await import('/preview/js/core/design.js')).applyDesign('cubic'));
 await expect(icon).toBeHidden();await expect(page.locator('#dash-customize-btn')).toHaveText('Настройка плиток');
 await expect(page.locator('.quick-action-btn svg').first()).toBeVisible();
 const cut=await page.locator('[data-block]').evaluateAll(all=>all.filter(b=>b.offsetParent&&b.scrollWidth>b.clientWidth).map(b=>b.textContent.trim()));expect(cut).toEqual([]);
});
test('cubic design turns list row actions into named blocks and uses the game font',async({page})=>{
 await page.goto('/preview/');await expect(page.locator('#sidebar-nav')).toBeAttached();
 await page.evaluate(async()=>{(await import('/preview/js/core/design.js')).applyDesign('cubic');await navigateTo('server')});
 const dossier=page.locator('#content-area .row-actions button').first();await expect(dossier).toHaveAttribute('data-tooltip','Досье');
 await expect(dossier).toHaveAttribute('aria-label','Досье');
 const box=await dossier.boundingBox();expect(box.width).toBeLessThanOrEqual(42);
 expect(await dossier.evaluate(e=>getComputedStyle(e).fontFamily)).toContain('Monocraft');
 expect(await page.evaluate(async()=>(await document.fonts.load('400 14px Monocraft','Досье')).length)).toBeGreaterThan(0);
});

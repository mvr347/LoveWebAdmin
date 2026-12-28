const {test,expect}=require('@playwright/test');
const open=async(page,route)=>{await page.goto('/preview/');await page.evaluate(route=>window.navigateTo(route),route);};
test('core page shows the server and filters the config',async({page})=>{
 await open(page,'server:core');
 await expect(page.locator('#content-area h2')).toHaveText('Ядро сервера');
 await expect(page.locator('.core-facts')).toContainText('Soulshale (Rust)');
 await page.locator('[data-core-search]').fill('secret');
 await expect(page.locator('.core-config')).toContainText('[velocity]');
 await expect(page.locator('.core-config')).not.toContainText('view-distance');
 await page.setViewportSize({width:390,height:900});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
test('an archived report leaves the list, returns from the archive filter and can be deleted',async({page})=>{
 await page.goto('/preview/?test=cases');await page.evaluate(()=>window.navigateTo('reports'));
 const first=page.locator('button[data-case-id]').first();await expect(first).toBeVisible();
 const id=await first.getAttribute('data-case-id'),row=page.locator(`button[data-case-id="${id}"]`);
 const pickArchive=async value=>{await page.locator('#content-area .ui-filter-trigger').first().click();await page.locator(`[data-case-filter=${value}]`).click();};
 await first.click();await page.getByRole('button',{name:'В архив',exact:true}).click();
 await expect(row).toHaveCount(0);
 await pickArchive('archive');await expect(row).toHaveCount(1);
 await row.click();await page.getByRole('button',{name:'Вернуть из архива'}).click();
 await expect(row).toHaveCount(0);
 await pickArchive('all');await expect(row).toHaveCount(1);
 await row.click();await page.locator('.reference-preview-actions').getByRole('button',{name:'Удалить'}).click();
 await page.locator('dialog[open], .modal').last().getByRole('button',{name:'Удалить'}).click();
 await expect(row).toHaveCount(0);
});

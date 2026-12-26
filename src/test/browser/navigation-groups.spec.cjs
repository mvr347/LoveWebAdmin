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

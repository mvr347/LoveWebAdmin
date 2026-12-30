const {test,expect}=require('@playwright/test');

test('preview card writes to the person who filed a report',async({page})=>{
 await page.goto('/preview/');
 await page.evaluate(()=>{LovePreview.model.scenario('report');return window.navigateTo('reports')});
 const talk=page.locator('.case-talk');
 await talk.locator('textarea').fill('Пришлите, пожалуйста, время нарушения');
 await talk.getByRole('button',{name:'Отправить'}).click();
 await expect(talk.locator('.case-talk-log')).toContainText('Пришлите, пожалуйста, время нарушения');
 await expect(talk.locator('textarea')).toHaveValue('');
});

test('site journal opens the case archive and filters it',async({page})=>{
 const errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/preview/');
 await page.evaluate(async()=>{
  LovePreview.model.scenario('report');
  await window.navigateTo('reports');
 });
 await page.locator('.reference-preview-actions').getByRole('button',{name:'В архив'}).click();
 await page.evaluate(()=>window.navigateTo('case-archive'));
 await expect(page.locator('.case-archive-row').first()).toContainText('Убрано в архив');
 await page.locator('[data-archive-search]').fill('NoSuchPlayer999');
 await expect(page.locator('.case-archive-row')).toHaveCount(0);
 expect(errors).toEqual([]);
});

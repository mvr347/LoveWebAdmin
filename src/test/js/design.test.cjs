const {test,before}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const web=path.join(__dirname,'../../main/resources/web');let design;
before(async()=>{global.document={documentElement:{dataset:{}},addEventListener(){}};design=await import('data:text/javascript,'+encodeURIComponent(fs.readFileSync(path.join(web,'js/core/design.js'),'utf8')));});
test('each action gets its own block and similar words do not mix',()=>{
 for(const [text,block] of [['Выдать бан','anvil'],['Забанить','anvil'],['Замутить','sculk'],['Размутить','emerald'],['Кик','piston'],['Слово в фильтр','lectern'],['История банов','lectern'],['Банк','stone'],['Разбанить','emerald'],['Выдать права доступа','stone'],['Снять доступ','tnt'],['Сохранить','emerald'],['Завершить другие сессии','tnt'],['Завершить','emerald'],['Отмена','stone'],['Открыть досье','chest'],['Инфо','sign'],['Подробнее','sign'],['Настроить','craft'],['История','lectern'],['Открыть дело','planks']])assert.equal(design.blockFor(text),block,text);
 assert.equal(design.blockFor('Ок',{primary:true}),'redstone');assert.equal(design.blockFor('Ок',{danger:true}),'tnt');
});
test('unknown design falls back to the basic one',()=>{for(const v of [null,undefined,'','minecraft'])assert.equal(design.normalizeDesign(v),'base');assert.equal(design.normalizeDesign('cubic'),'cubic');for(const old of ['hotbar','blocks'])assert.equal(design.normalizeDesign(old),'cubic');});
test('every icon of the panel has a minecraft picture',()=>{
 const css=fs.readFileSync(path.join(web,'minecraft-art.css'),'utf8');const ui=fs.readFileSync(path.join(web,'js/features/ui.js'),'utf8');
 const body=ui.slice(ui.indexOf('iconPaths = {'),ui.indexOf('return `<svg data-icon'));
 const names=[...body.matchAll(/^\s+"?([\w-]+)"?:\s*['"`]?/gm)].map(m=>m[1]);assert.ok(names.length>20);
 for(const file of fs.readdirSync(web,{recursive:true}))if(/\.js$/.test(file))for(const m of fs.readFileSync(path.join(web,file),'utf8').matchAll(/data-icon="([\w-]+)"/g))names.push(m[1]);
 for(const name of names)if(name!=='dot')assert.ok(css.includes(`[data-icon=${name}]`),name);
 for(const m of css.matchAll(/var\((--it-[\w-]+)\)/g))assert.ok(css.includes(m[1]+':'),m[1]);
});

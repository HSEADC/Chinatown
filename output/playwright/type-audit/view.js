async page=>{
 await page.goto('http://127.0.0.1:4367/compare.html');
 const results=[];
 for(const [w,h] of [[1280,920],[390,844]]){
   await page.setViewportSize({width:w,height:h});
   for(const [toggleW,toggle] of [['desktop','applied'],['mobile','proposed']]){
     await page.locator('#'+toggleW+' + span').click();
     await page.locator('#'+toggle+' + span').click();
     await page.evaluate(()=>window.scrollTo(0,0));
     results.push(await page.evaluate(()=>[innerWidth,document.documentElement.scrollWidth,[...document.querySelectorAll('article')].filter(el=>el.clientHeight).length,[...document.images].filter(el=>!el.naturalWidth).length]));
     await page.screenshot({path:'output/playwright/type-audit/compare-'+w+'-'+toggle+'.png'});
   }
 }
 return results;
}

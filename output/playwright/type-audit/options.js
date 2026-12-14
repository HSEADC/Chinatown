async page=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.addInitScript(()=>{sessionStorage.removeItem('vlipli-home-edition');history.replaceState(null,'');Math.random=()=>.37});
 const stats=[];
 for(const width of [1440,390]){
  await page.setViewportSize({width,height:width===1440?960:844});
  await page.mouse.move(1,1);
  for(const [path,name,selector] of [['','wide','.S_HomeEvening .O_MaterialCard__link'],['articles.html','double','.O_MaterialCard--catalog-wide'],['friends.html','friend','main .O_MaterialCard'],['search.html','mixed','main .O_MaterialCard[data-kind="collection"]']]){
   if(name==='double'&&width===390)continue;
   await page.goto('http://127.0.0.1:4364/'+path);
   const item=page.locator(selector).first();
   await item.evaluate(async el=>{el.scrollIntoView({block:'center',behavior:'instant'});await Promise.all([...el.querySelectorAll('img')].map(img=>img.decode()));await document.fonts.ready});
   const measure=()=>item.evaluate(el=>[el.offsetHeight,el.querySelector('.M_CardText__summary').offsetHeight,el.querySelector('.M_CardText__summary').innerText.slice(0,40)]);
   const before=await measure();
   if(name==='mixed')await item.screenshot({path:'output/playwright/type-audit/'+name+'-'+width+'-after.png'});
   await item.locator('.M_CardText__summary').evaluate((p,name)=>{
     if(name==='friend' || name==='mixed')p.textContent='Как Лёша-камень, носок и ракушка стали чьими-то друзьями. Три выдуманные истории.';
     else p.style.font='var(--type-summary)';
   },name);
   await item.screenshot({path:'output/playwright/type-audit/'+name+'-'+width+'-idea.png'});
   stats.push([width,name,before,await measure()]);
  }
 }
 return stats;
}

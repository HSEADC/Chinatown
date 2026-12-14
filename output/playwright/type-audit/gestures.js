async page=>{
 const engine=await page.evaluate(()=>navigator.userAgent.includes("Chrome")?"chromium":"webkit");
 const base='http://127.0.0.1:4364/';
 const log=[engine];
 const check=(result,message)=>{ if(!result)throw new Error(message+' after '+JSON.stringify(log)); };
 page.setDefaultTimeout(4000);
 await page.setViewportSize({width:1440,height:940});
 const pos=async()=>await page.locator('#feature-track').evaluate(el=>Number(el.style.getPropertyValue('--feature-slide-position')));
 for (const reduce of [false,true]) {
   await page.emulateMedia({reducedMotion:reduce?'reduce':'no-preference'});
   await page.goto(base);
   await page.mouse.move(655,265);
   await page.mouse.wheel(980,2);
   await page.waitForFunction(()=>+document.getElementById('feature-track').style.getPropertyValue('--feature-slide-position')===1);
   for(const dx of [555,200,12,10,26,2,47,80,-80,250,6,2,1,-1,-64])await page.mouse.wheel(dx,0);
   await page.waitForTimeout(330);
   check((await pos())===1,'too many steps '+await pos());
   await page.mouse.wheel(-123,0);
   await page.waitForFunction(()=>+document.getElementById('feature-track').style.getPropertyValue('--feature-slide-position')===0);
   await page.waitForTimeout(250);
   const bypass=await page.locator('.S_Featured').evaluate(el=>{
     const accepted=[];
     for(const e of [{deltaX:3,deltaY:90},{deltaX:900,ctrlKey:true},{deltaX:900,metaKey:true},{deltaX:30},{deltaX:24},{deltaX:-200}]){
       accepted.push(el.dispatchEvent(new WheelEvent('wheel',{...e,cancelable:true,bubbles:true})));
     }
     return accepted;
   });
   check(bypass.join()==='true,true,true,false,false,false' && await pos()===1,'native scroll and zoom '+bypass);
   await page.locator('[data-position="current"] a').focus();
   await page.keyboard.press('ArrowRight');
   check((await pos())===2 && await page.locator('[data-position="current"] a').evaluate(el=>el===document.activeElement && getComputedStyle(el).outlineStyle!=='none'),'keyboard focus');
   await page.keyboard.press('ArrowLeft');
   check((await pos())===1,'keyboard return');
   await page.locator('.C_FeatureControls [data-step="-1"]').click();
   check((await pos())===0,'click');
   await page.locator('.A_SearchLink').click();
   await page.locator('.W_HeaderSearchCards ul').waitFor();
   await page.locator('#header-search [value="all"]').focus();
   for(const [key,n] of [['ArrowRight',16],['ArrowRight',9],['ArrowLeft',16],['ArrowLeft',25]]){
     await page.keyboard.press(key);
     check(await page.locator('#header-search [data-material]:not([hidden])').count()===n,'keyboard choice '+n);
   }
   await page.keyboard.press('Escape');
   log.push({reduce,swipe:1,reverse:0,keyboard:true,zoom:true,radio:true});
 }
 await page.goto(base+'friends.html');
 await page.setViewportSize({width:320,height:520});
 await page.locator('.A_SearchLink').click();
 await page.locator('#header-search [data-material]').first().waitFor();
 await page.screenshot({path:'output/playwright/type-audit/'+engine+'-short-fixed.png'});
 return log;
}

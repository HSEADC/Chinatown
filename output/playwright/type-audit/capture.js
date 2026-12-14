async page => {
 const state = "before";
 const base="http://127.0.0.1:4396/";
 const data={};
 const examples = {
   '': {banner:'.O_FeatureBanner[data-position="current"]',button:'.O_FeatureBanner[data-position="current"] .text-button',quick:'.S_HomeQuick .O_MaterialCard__link',wide:'.S_HomeEvening .O_MaterialCard__link',rail:'.O_MaterialRailCard',signup:'.S_HomeSignup'},
   'articles.html':{catalog:'.C_MaterialCards .O_MaterialCard',double:'.O_MaterialCard--catalog-wide'},
   'friends.html':{friend:'.C_MaterialCards .O_MaterialCard'},
   'search.html':{search:'.C_MaterialCards .O_MaterialCard'},
   'pick.html':{pick:'.C_MaterialCards .O_MaterialCard'},
   'oxalis.html':{mini:'.friend-card'},
   'stories/weekend.html':{}, 'stories/stone.html':{},'object-friend.html':{},'about.html':{},'styleguide.html':{},'motion.html':{}
 };
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.addInitScript(()=>{sessionStorage.removeItem('vlipli-home-edition'); history.replaceState(null,''); Math.random=()=>.37});
 for(const width of [1440,390]) {
   await page.setViewportSize({width,height:width===1440?960:844});
   await page.mouse.move(1,1);
   const typography={},examplesData={};
   for (const [path,items] of Object.entries(examples)) {
     await page.goto(base+path,{waitUntil:'load'});
     await page.evaluate(()=>document.fonts.ready);
     const styles= await page.evaluate(()=>{
       const collected={};
       for(const el of document.body.querySelectorAll('*')) {
         if (!el.checkVisibility() || el.offsetWidth<=1 || el.closest('svg,script,style,[hidden]'))continue;
         if (!Array.from(el.childNodes).some(n=>n.nodeType===3 && n.nodeValue.trim()) && !el.matches('input:not([type=hidden])'))continue;
         const s=getComputedStyle(el);
         const key=[s.fontFamily.split(',')[0].replaceAll('"',''),s.fontSize,s.lineHeight,s.letterSpacing,s.fontWeight,s.fontStyle,s.textTransform].join(' ');
         let id=(el.className || (el.parentElement.className||el.parentElement.tagName)+' '+el.localName).replace(/ [a-z]+-marker.*/,'');
         if(el.closest('.O_MaterialCard--wide'))id='wide '+id;
         if(el.closest('.O_MaterialCard--catalog-wide'))id='double '+id;
         if(el.closest('.O_MaterialRailCard'))id='rail '+id;
         (collected[key]??=[]).push(id);
       }
       return collected;
     });
     for(const [k,v] of Object.entries(styles)) typography[k]=[...new Set([...(typography[k]??[]),...v])];
     for(const [name,selector] of Object.entries(items)) {
       if (name==='double' && width===390)continue;
       const item=page.locator(selector).first();
       await item.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
       await item.evaluate(async el=>{await Promise.all([...el.querySelectorAll("img")].map(img=>img.decode().catch(()=>{})));await document.fonts.ready});
       await item.screenshot({path:'output/playwright/type-audit/'+name+'-'+width+'-'+state+'.png',timeout:3500});
       examplesData[name]=await item.evaluate(el=>[el.innerText.slice(0,32), Math.round(el.getBoundingClientRect().width),Math.round(el.getBoundingClientRect().height),...Array.from(el.querySelectorAll('h2,h3,h4,.M_CardText__summary,.O_MaterialCard__tags')).map(t=>[t.className,getComputedStyle(t).fontSize,getComputedStyle(t).lineHeight,Math.round(t.clientHeight/parseFloat(getComputedStyle(t).lineHeight))])]);
     }
   }
   data[width]={typography,examplesData};
 }
 return data;
}

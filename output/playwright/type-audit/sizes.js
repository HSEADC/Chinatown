async page=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 const bad=[];
 for(const path of ['','friends.html','articles.html','search.html','pick.html','styleguide.html','stories/weekend.html','stories/stone.html','oxalis.html','motion.html','about.html']){
   await page.goto('http://127.0.0.1:4364/'+path);
   for(const width of [320,360,390,624,736,768,960,1024,1280,1440,1920]){
     await page.setViewportSize({width,height:width<600?800:920});
     await page.evaluate(()=>document.fonts.ready);
     const warnings=await page.evaluate(()=>{
       const warn=[];
       if(document.documentElement.scrollWidth>innerWidth)warn.push(['page',document.documentElement.scrollWidth-innerWidth]);
       for(const el of document.querySelectorAll('.text-button,.M_CardText__title,.M_CardText__summary,.display-title,.O_MaterialCard__tags,.review-section-title,.body-large,.friend-card span')){
         if(!el.checkVisibility() || el.clientWidth<5)continue;
         if(el.scrollWidth>el.clientWidth+1)warn.push(['overflow',el.className,el.textContent.slice(0,20),el.scrollWidth-el.clientWidth]);
         if(el.matches('.M_CardText__title,.M_CardText__summary,.display-title,.text-button,.O_MaterialCard__tags,.friend-card span')){
            const range=new Range();
            for(const node of el.childNodes){
             if(node.nodeType!==3)continue;
             for(const match of node.data.matchAll(/[а-яёa-z]{6,}/giu)){
               range.setStart(node,match.index); range.setEnd(node,match.index+match[0].length);
               if(range.getClientRects().length>1)warn.push(['word',el.className,match[0]]);
             }
            }
         }
       }
       return warn;
     });
     if(warnings.length)bad.push([path,width,warnings.slice(0,7)]);
     if((path==='friends.html' && width===320) || (path==='styleguide.html' && width===1440))await page.screenshot({path:'output/playwright/type-audit/'+path.split('.')[0]+'-test.png'});
   }
 }
 return bad;
}

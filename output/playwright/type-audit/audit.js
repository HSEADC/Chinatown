async page=>{ const pages=["index.html","about.html","articles.html","friends.html","search.html","pick.html","motion.html","oxalis.html","styleguide.html","object-friend.html","stories/letter.html","stories/apartment.html","stories/brick.html","stories/teddy.html","stories/sponge.html","stories/sculpture.html","stories/stone.html","stories/shadow.html","stories/weekend.html","stories/coat-pockets.html","stories/photo-album.html","stories/frog.html","stories/frog-question.html","stories/invisible-tea.html","stories/alarm-clock.html","stories/seashell.html","stories/matchbox.html","stories/pocket-cloud.html","stories/sock.html","stories/first-words.html","stories/new-company.html","stories/invite-someone.html","stories/keep-in-touch.html"];
 const errors=[],testSizes=[390,1440];
 const engine=await page.evaluate(()=>navigator.userAgent.includes("Chrome")?"chromium":"webkit");
 page.on('pageerror',err=>errors.push(String(err)));
 await page.emulateMedia({reducedMotion:'reduce'});
 for(const path of pages){
   await page.goto('http://127.0.0.1:4364/'+path);
   for(const width of testSizes){
    await page.setViewportSize({width,height:width===1440?960:844});
    const result=await page.evaluate(async()=>{
      await document.fonts.ready;
      const issues=[];
      if(document.documentElement.scrollWidth>innerWidth)issues.push('horizontal overflow');
      const all=s=>[...document.querySelectorAll(s)].filter(el=>el.clientWidth>1);
      const check=(el,k,v)=>{const a=getComputedStyle(el)[k];if(a!==v)issues.push([el.className,k,v,a]);};
      for(const el of all('.text-button')){
        check(el,'fontSize','16px');check(el,'lineHeight','24px');check(el,'letterSpacing','0.4px');
      }
      for(const el of all('.M_CardText__title,.M_CardText__summary')){
         const large=!!el.closest('.O_MaterialCard--wide,.O_MaterialCard--catalog-wide,.O_MaterialRailCard');
         if(el.matches('.M_CardText__title'))check(el,'fontSize',innerWidth===390 ? large?'24px':'20px':large?'36px':'28px');
         else check(el,'fontSize',large?'18px':'16px');
      }
      for(const el of all('.O_MaterialCard__link, .M_CardText__title, .M_CardText__summary,.display-title,.text-button,.review-care__body,.body-large,.review-annotated,.review-section-title,.review-lead')){
       if(el.scrollWidth>el.clientWidth+1)issues.push(['clip',el.className,el.scrollWidth-el.clientWidth]);
      }
      return issues;
    });
    if(result.length)errors.push([width,path,result]);
   }
 }
 return [engine,pages.length,testSizes,errors];
}

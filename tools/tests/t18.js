require('./h.js')(async h=>{await h.play();await h.run(.5);const ev=(f,a)=>h.p.evaluate(f,a);
 const vis=()=>ev(()=>{const e=document.querySelector('#wstate');return getComputedStyle(e).display+' '+e.textContent;});
 console.log('avant',await vis());await ev(()=>{G.game.tp(700,540);G.game.crime(10,'Test',false);for(let i=0;i<30;i++)G.debug.step(1/30);});console.log('recherché',await vis());
 await ev(()=>{G.game.setWanted(0);for(let i=0;i<30;i++)G.debug.step(1/30);});console.log('après',await vis());
});

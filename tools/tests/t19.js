require('./h.js')(async h=>{await h.play();await h.run(.3);const p=h.p,ev=(f,a)=>p.evaluate(f,a);
 await ev(()=>{const R=G.debug.renderer;R.setPixelRatio(2);R.setSize(844,390,false);});
 const shot=async(name,back)=>{const url=await ev(back=>{const g=G.game;g.state.paused=true;g.tp(700,540);for(const n of[...g.peds])g.removePed(n);for(const c of[...g.cars])g.removeCar(c);g.me.group.visible=false;document.querySelector('#hud').style.display='none';
   const ids=['puce','cargo','ampere','bison','fauve','raijin'],W=600,H=330,big=document.createElement('canvas');big.width=W*2;big.height=H*3;const x=big.getContext('2d');const R=G.debug.renderer,cam=g.camera;
   ids.forEach((id,i)=>{const d=G.veh(id),c=g.addCar(id,700,540,back?2.5:.75,{kind:'parked'});cam.fov=30;cam.updateProjectionMatrix();cam.position.set(700,2.9,551);cam.lookAt(700,.75,540);G.debug.render();const s=R.domElement;const sw=s.width*.62,sh=sw*H/W;x.drawImage(s,(s.width-sw)/2,(s.height-sh)/2,sw,sh,(i%2)*W,Math.floor(i/2)*H,W,H);x.fillStyle='#fff';x.font='bold 22px sans-serif';x.fillText(d.brand+' '+d.name,(i%2)*W+14,Math.floor(i/2)*H+28);g.removeCar(c);});
   return big.toDataURL('image/png');},back);require('fs').writeFileSync(name,Buffer.from(url.split(',')[1],'base64'));};
 await shot('x_autos.png',false);await shot('x_autos_ar.png',true);
});

const {JSDOM}=require('jsdom');const fs=require('fs');const esbuild=require('esbuild');
const ROOT=require('path').resolve(__dirname,'../../public')+'/';
const bundle=esbuild.buildSync({entryPoints:[ROOT+'js/main.js'],bundle:true,format:'iife',write:false}).outputFiles[0].text;
let html=fs.readFileSync(ROOT+'index.html','utf8').replace(/<link[^>]*>/g,'').replace(/<script src[^>]*><\/script>/g,'').replace(/<script type="module"[^>]*><\/script>/,'');
html=html.replace('</body>','<script>'+bundle.replace(/<\/script>/g,'<\\/script>')+'</script></body>');
const errs=[];let CW=390,CH=360;
const dom=new JSDOM(html,{runScripts:'dangerously',url:'http://localhost/',pretendToBeVisual:true,beforeParse(w){
  w.WebSocket=class{constructor(){w.__ws=this;this.readyState=1;setTimeout(()=>this.onopen&&this.onopen(),0)}send(m){(w.__sent=w.__sent||[]).push(JSON.parse(m))}close(){}};
  w.Element.prototype.animate=function(){return{finished:Promise.resolve(),onfinish:null}};w.scrollTo=()=>{};w.confirm=()=>w.__confirm!==false;
  w.__tracks=[];w.navigator.mediaDevices={getUserMedia:async()=>{const t={enabled:true,stop(){this.stopped=1}};w.__tracks.push(t);return{getTracks:()=>[t],getAudioTracks:()=>[t]}}};
  w.RTCPeerConnection=class{constructor(){(w.__pcs=w.__pcs||[]).push(this);this.connectionState='new'}addTrack(){}async createOffer(){return{type:'offer',sdp:'o'}}async createAnswer(){return{type:'answer',sdp:'a'}}async setLocalDescription(d){this.localDescription=d}async setRemoteDescription(d){this.remote=d}async addIceCandidate(){}close(){this.connectionState='closed'}};
  w.AudioContext=class{createAnalyser(){return{fftSize:0,getByteTimeDomainData(b){b.fill(128)}}}createMediaStreamSource(){return{connect(){}}}resume(){}};w.Audio=class{play(){return Promise.resolve()}};
  Object.defineProperty(w.HTMLElement.prototype,'clientWidth',{get(){return CW}});Object.defineProperty(w.HTMLElement.prototype,'clientHeight',{get(){return CH}});
  w.addEventListener('error',e=>errs.push(e.message));}});
const w=dom.window,d=w.document,$=i=>d.getElementById(i),click=e=>e.dispatchEvent(new w.MouseEvent('click',{bubbles:true}));
const push=s=>w.__ws.onmessage({data:JSON.stringify({s})}),msg=o=>w.__ws.onmessage({data:JSON.stringify(o)}),sleep=ms=>new Promise(r=>setTimeout(r,ms));
const base={code:'ABCD',me:0,host:true,round:1,cards:3,trump:0,dealer:0,turn:1,trick:[],trickNo:0,winner:-1,dealId:0,msg:'',hand:[5,18,40],legal:[5,18,40],start:1,max:7,history:[],early:false,decks:2,lastTrick:null,forbid:-1,phase:'playing'};
const P=i=>({name:'Player'+i,av:i%20,bot:i>0,bid:1,won:0,n:3,on:true,ready:true,total:null});
const sizeOf=n=>n>=15?{w:52,h:64}:n>=11?{w:58,h:72}:n>=9?{w:66,h:82}:n>=7?{w:80,h:92}:{w:104,h:104};
(async()=>{await sleep(30);const out=[];let tn=100,badAll=0;
 for(const [W,VH] of [[360,640],[390,800],[980,900]]){CW=W;
  for(let n=3;n<=20;n++){
   CH=Math.round(Math.min(720,Math.max(300,.36*VH+n*20)));const H=CH;
   const pl=Array.from({length:n},(_,i)=>P(i)),trick=Array.from({length:n},(_,i)=>({p:i,c:i*2+1}));
   push({...base,players:pl,trick,turn:-1,phase:'trickEnd',winner:0,trickNo:++tn});await sleep(3);
   const sz0=sizeOf(n),k=H<380?.9:1,hh=sz0.h*k,sw=sz0.w*k;
   const seats=[...d.querySelectorAll('.seat')].map(e=>({x:parseFloat(e.style.left),y:parseFloat(e.style.top)}));
   const cards=[...d.querySelectorAll('#center .tc')].map(e=>({x:parseFloat(e.style.left),y:parseFloat(e.style.top),w:parseFloat(e.style.getPropertyValue('--cw'))}));
   const bad=[];
   if(seats.length!==n)bad.push('seat count '+seats.length);if(cards.length!==n)bad.push('card count '+cards.length);
   seats.forEach((s,i)=>{if(s.x-sw/2<-1||s.x+sw/2>W+1||s.y-hh/2<-1||s.y+hh/2>H+1)bad.push('seat'+i+' out');
     seats.forEach((t,j)=>{if(j>i&&Math.abs(s.x-t.x)<sw*.97&&Math.abs(s.y-t.y)<hh*.97)bad.push(`overlap ${i}-${j}`)})});
   cards.forEach((c,i)=>{if(c.x-c.w/2<0||c.x+c.w/2>W||c.y<0||c.y>H)bad.push('card'+i+' out');
     cards.forEach((o,j)=>{if(j>i&&Math.abs(c.x-o.x)<c.w*.9&&Math.abs(c.y-o.y)<c.w*1.3)bad.push(`cardoverlap ${i}-${j}`)})});
   if(bad.length){badAll++;out.push(`${W}x${H} n=${n}: ${bad.slice(0,3).join('; ')}`)}
  }}
 out.push(`layout: ${badAll===0?'ALL OK (n=3..20 x 3 widths)':badAll+' configs with problems'}`);
 // lobby with 20
 CW=390;CH=560;push({...base,phase:'lobby',round:0,players:Array.from({length:20},(_,i)=>P(i))});await sleep(5);
 const ls=[...d.querySelectorAll('.ls')].map(e=>({x:parseFloat(e.style.left),y:parseFloat(e.style.top)}));
 out.push('lobby 20: seats='+ls.length+' inside='+ls.every(s=>s.x>20&&s.x<370&&s.y>20&&s.y<540)+' | '+$('deckinfo').textContent);
 // theme popover, tray, themes
 const pl=Array.from({length:8},(_,i)=>P(i));push({...base,players:pl,turn:0});await sleep(30);
 click(d.querySelector('[data-x=pal]'));const keys=[...$('thm').querySelectorAll('.sw[data-x=tb]')].map(b=>b.dataset.k);
 keys.forEach(k=>{click($('thm').querySelector(`.sw[data-k=${k}]`));if(d.body.dataset.tb!==k)out.push('THEME FAIL '+k)});
 click($('thm').querySelector('.sw.ui[data-k=dark]'));out.push('themes='+keys.length+' ui='+d.documentElement.dataset.th);
 click(d.querySelector('[data-x=react]'));click($('tray').querySelector('[data-k=gu]'));click($('tray').querySelector('.rx'));
 out.push('chat sent='+JSON.stringify(w.__sent.at(-1)));msg({react:{from:3,e:'જોરદાર! 🔥'}});out.push('bubble='+d.querySelectorAll('#table .bub').length);
 // tap-to-play
 click($('hand').children[1]);out.push('raised='+$('hand').children[1].classList.contains('sel'));click($('pb'));out.push('play sent='+JSON.stringify(w.__sent.at(-1)));
 // deal animation 20 players
 CW=390;CH=620;const p20=Array.from({length:20},(_,i)=>({...P(i),bid:null,n:0}));
 push({...base,phase:'bidding',dealId:0,players:p20,turn:1});await sleep(5);
 push({...base,phase:'bidding',dealId:1,round:2,players:p20,turn:1});await sleep(3500);
 out.push('deal(20 players): hand='+$('hand').children.length+' faceUp='+[...$('hand').children].filter(e=>e.classList.contains('up')).length+' seats='+d.querySelectorAll('.seat').length);
 // finished overlay with 20 players
 const fin=Array.from({length:20},(_,i)=>({...P(i),total:i*3-5,ready:i%2===0}));
 push({...base,phase:'finished',players:fin,history:[Array.from({length:20},(_,i)=>i%2?13:-3),Array.from({length:20},(_,i)=>i%3?-1:11)],turn:-1});await sleep(5);
 out.push('finished overlay: rows='+$('ovb').querySelectorAll('.res').length+' table cols='+$('ovb').querySelectorAll('thead th').length+' winner='+$('ovb').querySelector('h1').textContent+' ready btn='+!!$('rdy').querySelector('button'));
 
 // ---- reconnect banner, rejoin, trick display timing, chat phrases, home ----
 const chk=(name,cond)=>out.push((cond?'ok   ':'FAIL ')+name);
 CW=390;CH=420;const pl4=Array.from({length:4},(_,i)=>P(i)),tr=[{p:0,c:5},{p:1,c:18},{p:2,c:30},{p:3,c:44}];
 const T0={...base,phase:'trickEnd',players:pl4,trick:tr,winner:1,turn:-1,trickNo:70,round:9,cards:3};
 w.__ws.onclose();chk('banner shows when the socket closes',!$('conn').hidden);
 await sleep(900);chk('banner hides + rejoin is sent after reconnecting',$('conn').hidden&&w.__sent.filter(m=>m.t==='join').length>0);
 push({...T0,seq:900});await sleep(300);chk('all 4 cards visible at 0.3s',d.querySelectorAll('#center .tc').length===4);
 push({...T0,seq:901,msg:'x'});await sleep(100);chk('another state push does NOT make the cards vanish',d.querySelectorAll('#center .tc').length===4);
 push({...T0,seq:901,trick:[]});chk('same-version state is ignored (periodic re-sync)',d.querySelectorAll('#center .tc').length===4);
 await sleep(1500);push({...T0,seq:902});chk('after the sweep a re-render keeps the trick collected',d.querySelectorAll('#center .tc').length===0);
 const joins=()=>w.__sent.filter(m=>m.t==='join').length,j0=joins();msg({err:'Room not found',drop:true});await sleep(2700);
 chk('"room not found" on rejoin is retried (not dropped at once)',joins()>j0&&!!w.localStorage.kroom);
 for(let i=0;i<6;i++)msg({err:'Room not found',drop:true});
 chk('gives up only after repeated failures → home, saved room cleared',!$('home').hidden&&!w.localStorage.kroom);
 click(d.querySelector('[data-x=react]'));
 for(const [k,needle] of [['gu','ચકલો કદી બાજ ના બને'],['hi','पनवेल'],['hing','Panvel']]){click($('tray').querySelector('[data-k='+k+']'));const t=[...$('tray').querySelectorAll('.rgrid .rx')].map(x=>x.textContent);chk('chat tab '+k+' has '+t.length+' phrases incl. "'+needle+'"',t.length>=25&&t.some(x=>x.includes(needle)))}
 chk('classic card removed from the home page',!d.querySelector('#home a[href="/classic/"]'));
 
 // ---- push-to-talk voice ----
 CW=390;CH=420;push({...base,players:Array.from({length:4},(_,i)=>P(i)),turn:0,seq:2000,phase:'playing'});await sleep(10);
 chk('talk button hidden until voice is joined',$('ptt').hidden);
 w.__confirm=false;click($('vb'));await sleep(20);chk('declining the permission question never touches the microphone',w.__tracks.length===0&&!w.__sent.some(m=>m.t==='vjoin'));w.__confirm=true;
 push({...base,phase:'lobby',round:0,players:Array.from({length:4},(_,i)=>P(i)),seq:1999});await sleep(5);click($('vb'));await sleep(10);chk('voice cannot start outside a running game',w.__tracks.length===0);
 push({...base,players:Array.from({length:4},(_,i)=>P(i)),turn:0,seq:2000,phase:'playing'});await sleep(10);
 click($('vb'));await sleep(20);chk('joining voice asks the server (vjoin)',w.__sent.some(m=>m.t==='vjoin'));
 msg({ice:[{urls:'stun:x'}]});msg({voice:{id:1,peers:[7]}});await sleep(30);
 chk('talk button appears and an offer is sent to the existing peer',!$('ptt').hidden&&w.__sent.some(m=>m.t==='rtc'&&m.to===7&&m.d.sdp.type==='offer'));
 chk('mic is OFF until the button is held',w.__tracks[0].enabled===false);
 $('ptt').dispatchEvent(new w.Event('pointerdown',{bubbles:true}));chk('holding the button turns the mic on',w.__tracks[0].enabled===true&&$('ptt').classList.contains('on'));
 $('ptt').dispatchEvent(new w.Event('pointerup',{bubbles:true}));chk('releasing turns the mic off again',w.__tracks[0].enabled===false);
 click($('vmode'));chk('open-mic mode: mic is live without holding',w.__tracks[0].enabled===true&&/Open mic/.test($('vmode').textContent)&&w.localStorage.kmic==='open');
 click($('ptt'));chk('open-mic mode: tapping the button mutes me',w.__tracks[0].enabled===false&&/Muted/.test($('ptt').textContent));
 click($('ptt'));chk('open-mic mode: tapping again unmutes',w.__tracks[0].enabled===true);
 click($('vmode'));chk('back to push-to-talk: mic off again',w.__tracks[0].enabled===false&&/Hold/.test($('ptt').textContent));
 msg({rtc:{from:9,d:{sdp:{type:'offer',sdp:'x'}}}});await sleep(20);chk('incoming offer is answered',w.__sent.some(m=>m.t==='rtc'&&m.to===9&&m.d.sdp.type==='answer'));
 push({...base,players:Array.from({length:4},(_,i)=>({...P(i),vid:i===0?1:i===1?7:0})),turn:0,seq:2001,phase:'playing'});await sleep(10);
 chk('seats of people in voice show a mic badge',d.querySelectorAll('.seat .mic').length===2);
 msg({vleft:7});await sleep(5);chk('a peer that leaves is closed',w.__pcs[0].connectionState==='closed');
 push({...base,players:Array.from({length:4},(_,i)=>({...P(i),vid:i===0?1:0})),turn:-1,seq:2002,phase:'finished',history:[[1,2,3,4]]});await sleep(5);chk('mic is released the moment the game finishes',$('ptt').hidden&&w.__tracks[0].stopped===1);
 w.__tracks.length=0;push({...base,players:Array.from({length:4},(_,i)=>P(i)),turn:0,seq:2003,phase:'playing'});await sleep(5);click($('vb'));await sleep(20);msg({ice:[]});msg({voice:{id:2,peers:[]}});await sleep(10);chk('asked again on the next game (new mic stream)',w.__tracks.length===1&&!$('ptt').hidden);
 msg({vend:true});await sleep(5);chk('server vend switches the mic off',$('ptt').hidden&&w.__tracks[0].stopped===1);
 click($('vb'));await sleep(20);msg({ice:[]});msg({voice:{id:3,peers:[]}});await sleep(10);click(d.querySelector('[data-x=leave]'));await sleep(5);chk('leaving the table releases the mic',$('ptt').hidden&&w.__tracks.at(-1).stopped===1);
 push({...base,players:Array.from({length:4},(_,i)=>P(i)),turn:0,seq:2010,phase:'playing'});await sleep(5);click($('vb'));await sleep(20);msg({ice:[]});msg({voice:{id:4,peers:[]}});await sleep(10);
 w.__ws.onclose();await sleep(5);chk('losing the connection resets voice',$('ptt').hidden&&w.__tracks[0].stopped===1);
 out.push('errors='+JSON.stringify(errs));console.log(out.join('\n'));process.exit(errs.length||/FAIL|with problems|NO DRUM|PROBLEMS/.test(out.join('\n'))?1:0)})();

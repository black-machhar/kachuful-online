const {JSDOM}=require('jsdom');const fs=require('fs');
const ROOT=require('path').resolve(__dirname,'../../public/classic')+'/';
let html=fs.readFileSync(ROOT+'index.html','utf8').replace(/<link[^>]*>/g,'').replace(/<script src="https[^>]*><\/script>/g,'').replace(/<script src="game.js"><\/script>/,'');
html=html.replace('</body>','<script>'+fs.readFileSync(ROOT+'game.js','utf8')+'</script></body>');
const errs=[];const confirms=[];
const chain=()=>new Proxy(function(){},{get:(t,k)=>k==='then'?undefined:chain(),apply:()=>chain()});
const dom=new JSDOM(html,{runScripts:'dangerously',url:'http://localhost/classic/',pretendToBeVisual:true,beforeParse(w){
  w.gsap=chain();w.confetti=()=>{};w.alert=m=>errs.push('ALERT '+m);w.confirm=m=>{confirms.push(m.split('\n')[0]);return true};
  w.addEventListener('error',e=>errs.push(e.message));}});
const w=dom.window,d=w.document,$=i=>d.getElementById(i),click=e=>e.dispatchEvent(new w.MouseEvent('click',{bubbles:true})),sleep=ms=>new Promise(r=>setTimeout(r,ms));
const ch=(root,k)=>root.querySelectorAll('.player-line')[k].querySelectorAll('.chip');
const G=()=>JSON.parse(w.localStorage.getItem('kachuful_v2_save'));
(async()=>{const log=[];await sleep(30);
 $('numPlayers').value=20;$('numPlayers').dispatchEvent(new w.Event('input'));
 log.push('names='+d.querySelectorAll('.player-name-input').length+' | '+$('deckInfo').textContent);
 $('startCards').value=1;$('maxCards').value=2;$('maxCards').dispatchEvent(new w.Event('input'));log.push('after max=2: '+$('deckInfo').textContent);
 $('numPlayers').value=3;$('numPlayers').dispatchEvent(new w.Event('input'));
 d.querySelectorAll('.player-name-input')[0].value='Asha';d.querySelectorAll('.player-name-input')[1].value='Bhavin';
 $('numPlayers').value=3;click($('btnStart'));
 log.push('game screen='+($('gameScreen').style.display)+' | '+$('cardsInfo').innerText);
 const bl=$('orderList');
 // round 1 (1 card): order after dealer(2) => 0,1,2
 click(ch(bl,0)[0]);click(ch(bl,1)[0]);
 const f=bl.querySelectorAll('.player-line')[2].querySelectorAll('.chip');log.push('dealer chips: '+[...f].map(b=>b.disabled?'x':'o').join('')+' | '+bl.querySelectorAll('.restrict')[0].textContent);
 click(ch($('orderList'),2)[0]);click($('btnConfirmBids'));
 const rl=$('resultsList');click(ch(rl,1)[1]);log.push('save btn: '+$('btnSaveResults').innerText);click($('btnSaveResults'));
 log.push('saved rounds='+G().rounds.length+' history='+JSON.stringify(G().history)+' now '+$('cardsInfo').innerText);
 // edit last round via button
 click($('btnEditLast'));log.push('edit overlay='+$('editOverlay').style.display+' rows='+$('editRows').querySelectorAll('.player-line').length);
 const rows=()=>$('editRows').querySelectorAll('.player-line');
 click(rows()[0].querySelectorAll('.chips')[1].children[1]);click(rows()[1].querySelectorAll('.chips')[1].children[0]);click($('editSave'));
 log.push('after edit history='+JSON.stringify(G().history)+' totals='+G().players.map(p=>p.total).join(','));
 // click a row in table to edit
 click($('scoreTable').querySelector('tr.clickable'));log.push('table row opens edit='+($('editOverlay').style.display==='flex'));click($('editCancel'));
 // redo last round
 click($('btnEditLast'));click($('editRedo'));log.push('redo -> history='+G().history.length+' locked='+G().bidsLocked+' resultsPanel='+$('resultsPanel').style.display);
 click($('btnSaveResults'));
 // round 2 (2 cards), round 3 (1 card, last)
 const play=(bidIdx)=>{const b=$('orderList');for(let k=0;k<2;k++)click(ch(b,k)[0]);const lastChips=ch($('orderList'),2);click([...lastChips].find(x=>!x.disabled));click($('btnConfirmBids'));};
 play();const r=$('resultsList');click(ch(r,0)[2]);click(ch($('resultsList'),1)[0]);click(ch($('resultsList'),2)[0]);
 log.push('r2 save: '+$('btnSaveResults').innerText);click($('btnSaveResults'));
 log.push('round 3: '+$('cardsInfo').innerText+' isLast='+G().isLast);
 play();click(ch($('resultsList'),0)[1]);click(ch($('resultsList'),1)[0]);click(ch($('resultsList'),2)[0]);click($('btnSaveResults'));
 log.push('confirms: '+JSON.stringify(confirms));
 log.push('finished='+G().isFinished+' winner shown='+$('celebrationScreen').style.display+' winner='+$('winnerName').innerText);
 log.push('errors='+JSON.stringify(errs));console.log(log.join('\n'));process.exit(errs.length||/FAIL|with problems|NO DRUM|PROBLEMS/.test(log.join('\n'))?1:0)})();

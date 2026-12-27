const {JSDOM}=require('jsdom');const fs=require('fs');const esbuild=require('esbuild');
const ROOT=require('path').resolve(__dirname,'../../public/score')+'/';
const bundle=esbuild.buildSync({entryPoints:[ROOT+'js/main.js'],bundle:true,format:'iife',write:false}).outputFiles[0].text;
let html=fs.readFileSync(ROOT+'index.html','utf8').replace(/<link[^>]*>/g,'').replace(/<script type="module"[^>]*><\/script>/,'');
html=html.replace('</body>','<script>'+bundle.replace(/<\/script>/g,'<\\/script>')+'</script></body>');
const errs=[];
const dom=new JSDOM(html,{runScripts:'dangerously',url:'http://localhost/score/',pretendToBeVisual:true,beforeParse(w){w.confirm=()=>true;w.scrollTo=()=>{};w.Element.prototype.animate=()=>({onfinish:null});w.addEventListener('error',e=>errs.push(e.message))}});
const w=dom.window,d=w.document,$=i=>d.getElementById(i),click=e=>e.dispatchEvent(new w.MouseEvent('click',{bubbles:true})),sleep=ms=>new Promise(r=>setTimeout(r,ms));
const rows=(k,root=$('cur'))=>root.querySelectorAll('.pr')[k].querySelectorAll('.chip');
(async()=>{const log=[];await sleep(20);
 log.push('theme default='+d.documentElement.dataset.sk+' floating suits='+d.querySelectorAll('.fs').length);
 // 20 players
 for(let i=0;i<30;i++)click($('pp'));log.push('players capped at '+$('pn').textContent+' name inputs='+$('names').children.length);
 log.push('setup info: '+$('deckinfo').textContent+' | '+$('cycleinfo').textContent);
 $('mc').value=13;$('mc').dispatchEvent(new w.Event('input'));log.push('max 13: '+$('deckinfo').textContent+' | '+$('cycleinfo').textContent);
 $('mc').value=20;$('mc').dispatchEvent(new w.Event('input'));
 $('mc').value=7;$('mc').dispatchEvent(new w.Event('input'));$('sc').value=1;
 click($('go'));log.push('game shown='+!$('game').hidden+' rows='+$('cur').querySelectorAll('.pr').length+' hero='+$('rb').textContent.replace(/\s+/g,' ')+' decks='+$('dk').textContent+' ring='+$('ring').textContent.replace(/\s+/g,''));
 log.push((d.querySelector('.layout').classList.contains('many')&&$('cur').children[1]?'ok   ':'FAIL ')+'20 players: two-column bid grid + scorecard below (layout.many)');for(let k=0;k<19;k++)click(rows(k)[0]);
 log.push('dealer forbids 1 -> chip1 disabled='+rows(19)[1].disabled);click(rows(19)[0]);click($('lk'));
 click(rows(7,$('cur'))[1]);log.push('tricks '+$('sum').textContent);click($('sv'));
 log.push('saved: rounds='+$('tb').querySelectorAll('tr.e').length+' leaderboard='+$('rkh').textContent+' totals row='+$('tb').querySelector('tfoot td:nth-child(2)').textContent+' round pts visible='+/[+-]\d/.test($('tb').querySelector('tbody').textContent));
 log.push('next round hero='+$('rb').textContent.replace(/\s+/g,' '));
 // edit round 1
 click($('el'));log.push('edit rows='+$('ovb').querySelectorAll('.pr').length);
 const pr=()=>$('ovb').querySelectorAll('.pr');click(pr()[3].querySelectorAll('.chips')[1].children[1]);click(pr()[7].querySelectorAll('.chips')[1].children[0]);click($('es'));
 log.push('edit saved');
 click($('el'));click($('re'));log.push('redo -> rounds='+$('tb').querySelectorAll('tr.e').length+' stage tricks='+$('cur').textContent.includes('Tricks won'));
 click($('sv'));
 // themes
 click(d.querySelector('[data-x=pal]'));const ks=[...$('thm').querySelectorAll('.sw')].map(b=>b.dataset.k);ks.forEach(k=>{click($('thm').querySelector(`.sw[data-k=${k}]`));if(d.documentElement.dataset.sk!==k)log.push('THEME FAIL '+k)});
 log.push('themes='+ks.length+' last='+d.documentElement.dataset.sk+' saved='+w.localStorage.kscore_sk);click(d.body);log.push('popover closed='+$('thm').hidden);
 // suspense toggle + finish + reveal
 click($('mn'));click([...$('ovb').querySelectorAll('button')].find(b=>/Show totals/.test(b.textContent)));log.push('suspense off -> rank rows='+$('rk').querySelectorAll('.rank').length);
 click($('mn'));click([...$('ovb').querySelectorAll('button')].find(b=>/Hide totals/.test(b.textContent)));
 click($('fin'));click($('ovb').querySelectorAll('button')[0]);log.push('before reveal: '+($('rv')?'drumroll button':'NO DRUM')+' winner shown='+!!$('ovb').querySelector('h1'));
 click($('rv'));await sleep(2700);log.push('after reveal: rank rows='+$('ovb').querySelectorAll('.rank').length+' table cols='+$('ovb').querySelectorAll('thead th').length);
 click($('nw'));log.push('new game same players: round='+$('rb').textContent.replace(/\s+/g,' ')+' rows='+$('cur').querySelectorAll('.pr').length);
 log.push('errors='+JSON.stringify(errs));console.log(log.join('\n'));process.exit(errs.length||/FAIL|with problems|NO DRUM|PROBLEMS/.test(log.join('\n'))?1:0)})();

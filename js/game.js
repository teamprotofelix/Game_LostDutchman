/* Goldfield 1896 · HD Edition 2.0 — independent game inspired by the historic DOS adventure.
   Standalone Canvas 2D + JavaScript, no frameworks, no CDN, no network. */
(()=>{'use strict';
const W=1280,H=720,WORLD_W=2840,WORLD_H=1930,EL=id=>document.getElementById(id),canvas=EL('game'),ctx=canvas.getContext('2d'),mini=EL('minimap'),mc=mini.getContext('2d');
const imgs={};
for(const name of ['goldfield','title','overhead','landmarks','butte','trail-walk','parchment','prospector-sprites','npc-sprites','actors'])preload(name);
const TOWN={x:380,y:1440};
const SHOP=[['ration','🥩','말린 육포','$7 · 허기 29 회복',7,1],['canteen','🧴','가죽 수통','$14 · 강에서 다시 채움',14,2],['pan','🥘','사금 채취 접시','강에서 사금 채취',28,2],['pick','⛏','곡괭이','광석 채굴 필수',70,3],['shovel','🪏','삽','채굴 수확량 보너스',32,2],['lantern','🏮','랜턴','지하 광산 탐험',48,2],['matches','🧨','성냥 한 묶음','랜턴 점화',5,1],['rope','🪢','밧줄','깊은 수직 갱도 필수',28,2],['fishing','🎣','낚싯바늘과 낚싯줄','강에서 식량 확보',30,1],['revolver','🔫','6연발 권총','무법자에게 대응',95,3],['ammo','🎯','탄약 6발','총탄 6발 보충',16,1],['antivenom','🧪','해독제','독사에게 물렸을 때',42,1],['coat','🧥','두꺼운 외투','추위에 체력 보호',30,2]];
const ICON_KEYS=['ration','canteen','pan','pick','shovel','lantern','matches','rope','fishing','revolver','ammo','antivenom','coat'];
const iconHTML=key=>{const n=ICON_KEYS.indexOf(key);return n<0?'◇':`<span class="atlas-icon" style="background-position:${-(n%4)*45}px ${-Math.floor(n/4)*45}px"></span>`};
const ITEM=Object.fromEntries(SHOP.map(x=>[x[0],{icon:x[1],name:x[2],desc:x[3],price:x[4],weight:x[5]}]));
const FACS=[{id:'saloon',label:'살롱',x:144,y:211},{id:'store',label:'잡화점',x:354,y:287},{id:'stable',label:'마구간',x:551,y:299},{id:'bank',label:'은행',x:805,y:232},{id:'assay',label:'금 감정소',x:986,y:290},{id:'jail',label:'보안관',x:1091,y:310},{id:'doctor',label:'의사',x:1207,y:288},{id:'newspaper',label:'신문사',x:665,y:298}];
const CLUES=['대퍼 댄의 낡은 지도 조각','옛 갱도에서 발견한 광부의 쪽지','신문 기록 속 위버스 니들 단서','수배범이 흘린 황야의 비밀','올드 네드의 채광기록 일부','숨겨진 갱도에서 발견한 마지막 증거'];
let S=null,scene='title',t=0,keys=new Set(),target=null,miniGame=null,modalAction=null,particles=[],audioCtx=null,soundOn=false,frameN=0;
const nf=n=>Math.round(n).toLocaleString('en-US'),cap=(x,lo,hi)=>Math.max(lo,Math.min(hi,x)),rnd=(a,b)=>a+Math.random()*(b-a),d2=(x,y,a,b)=>Math.hypot(x-a,y-b),hash=(x,y,seed=0)=>{let n=Math.imul(x*374761393^y*668265263^(seed|0),1274126177);n=n^(n>>>13);return ((n>>>0)%10000)/10000;},own=k=>(S&&((S.inv[k]||0)>0)),hasClue=i=>(S&&S.clues.includes(i));
const img=(key,x,y,w,h,alpha=1)=>{let im=imgs[key];if(im?.complete&&im.naturalWidth){ctx.globalAlpha=alpha;ctx.drawImage(im,x,y,w,h);ctx.globalAlpha=1;}};
function tone(freq=440,dur=.1,type='sine',volume=.04){if(!soundOn)return;try{audioCtx=audioCtx||new(window.AudioContext||window.webkitAudioContext)();if(audioCtx.state==='suspended')audioCtx.resume();let o=audioCtx.createOscillator(),v=audioCtx.createGain();o.type=type;o.frequency.setValueAtTime(freq,audioCtx.currentTime);o.frequency.exponentialRampToValueAtTime(Math.max(70,freq*.6),audioCtx.currentTime+dur);v.gain.setValueAtTime(volume,audioCtx.currentTime);v.gain.exponentialRampToValueAtTime(.001,audioCtx.currentTime+dur);o.connect(v);v.connect(audioCtx.destination);o.start();o.stop(audioCtx.currentTime+dur);}catch(e){}}
const timer=GoldfieldSimulation.timer();
const random=()=>GoldfieldSimulation.random(S);
const saves=GoldfieldStorage.create(()=>localStorage,ITEM);
function newGame(){
lifting=0;
resetInput();particles=[];pokerHand=null;closeModal();S=GoldfieldSimulation.create(Date.now()%9999999,TOWN,riverY);
scene='town';S.scene=scene;Cargo.migrate(S,ITEM);EL('titleOverlay').hidden=true;EL('continueBtn').hidden=false;log('1896년 4월. 역마차가 당신을 애리조나 골드필드로 데려왔다.');log('소문에 따르면 전설의 네덜란드인 금광은 슈퍼스티션 산맥 어딘가에 있다.');notice('어서 오십시오, 골드필드에!');refreshScene();updateHUD();save();}
const ledger=EL('ledger'),status=EL('saveStatus');
function warnSave(){
  EL('saveWarning').hidden=false;
  status.textContent='자동 저장 중지 · 저장 공간과 기록을 확인하세요.';
}
function save(recover=false){
  if(!S)return false;
  S.scene=scene;
  if(!saves.write(S,recover===true)){warnSave();return false;}
  EL('saveWarning').hidden=true;
  EL('continueBtn').hidden=false;
  return true;
}
function resume(data){
lifting=0;
  closeModal();
  S=data;
  const overflow=Cargo.migrate(S,ITEM);
  if(S.victory)S.flags.claimed=true;
  scene=S.victory||S.gameOver?'ending':S.scene==='interior'?'town':S.scene;
  if(scene!=='combat')S.combat=null;
  S.miniGoal=null;
  pokerHand=null;
  particles=[];
  resetInput();
  EL('titleOverlay').hidden=true;
  log('저장된 여행을 다시 시작했습니다.');
  refreshScene();
  updateHUD();
  if(overflow.length){
    const rows=overflow.map(i=>'<div>'+safe(i.kind==='ore'?i.grade+' $'+i.value:i.kind==='ammo'?'총알':ITEM[i.kind].name+(i.kind==='canteen'?(i.full?' (가득)':' (빈 수통)'):''))+' × '+i.qty+'</div>');
    openModal('<h2>마을에 맡긴 짐</h2><p>휴대 한도를 넘은 물품은 마을 보관함에 보관했습니다.</p><div class="clue-list">'+rows.join('')+'</div>');
  }
}
function load(){
  try{
    const {state,migrate}=saves.load();
    if(!state)return false;
    const old=!state.cargo;resume(state);
    if(migrate||old)save();
    return true;
  }catch{warnSave();openLedger();return false;}
}
const summary=s=>s.day+'일차 · 현금 $'+nf(s.cash)+' · 예금 $'+nf(s.bank);
function openLedger(){
  resetInput();
  EL('saveNow').disabled=EL('exportSave').disabled=!S;
  EL('saveNow').textContent=saves.blocked()?'저장 재시도':'지금 저장';
  EL('balance').textContent=S?summary(S):'모험을 시작하거나 기록을 복원하세요.';
  status.textContent=saves.blocked()?'자동 저장 중지 · 기록과 저장 공간을 확인하세요.':'복원 전에 날짜와 금액을 확인할 수 있습니다.';
  ledger.showModal();
}
ledger.onclose=resetInput;
EL('saveWarning').onclick=openLedger;
EL('saveNow').onclick=()=>{
  if(saves.blocked()&&!confirm('현재 모험으로 기본 기록을 덮어쓰고 자동 저장을 재개할까요?'))return;
  if(save(true)){
    status.textContent='현재 모험을 저장했습니다.';
    EL('saveNow').textContent='지금 저장';
  }
};
EL('exportSave').onclick=()=>{
  try{
    const a=document.createElement('a');
    a.download='goldfield-day-'+S.day+'.json';
    a.href=URL.createObjectURL(new Blob([saves.encode({...S,scene})],{type:'application/json'}));
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  }catch{status.textContent='기록을 내보낼 수 없습니다.';}
};
function restore(state){
  if(!state){status.textContent='해당 기록이 없습니다.';return;}
  if(!confirm(summary(state)+'\n현재 진행 상황을 이 기록으로 교체할까요?'))return;
  if(!saves.write(state,true)){warnSave();return;}
  resume(state);
  EL('saveWarning').hidden=true;
  ledger.close();
  notice('모험 기록을 복원했습니다.');
}
for(const key of ['backup','legacy']){
  EL(key).onclick=()=>{
    try{restore(saves.read(GoldfieldStorage[key]));}
    catch{status.textContent='기록을 읽을 수 없습니다. 다른 기록을 선택하세요.';}
  };
}
EL('importSave').onclick=()=>EL('saveFile').click();
EL('saveFile').onchange=async e=>{
  const file=e.target.files[0];
  e.target.value='';
  if(!file)return;
  try{
    const data=saves.decode(await file.text(),true);
    if(ledger.open)restore(data);
  }catch{status.textContent='잘못된 파일입니다. 현재 기록을 유지합니다.';}
};

function log(s){if(!S)return;S.logs.unshift({txt:s,day:S.day,time:fmtTime()});S.logs=S.logs.slice(0,55);let el=EL('log');el.innerHTML=S.logs.slice(0,1).map(x=>`<div class="logline">${safe(x.txt)}<small>${x.day}일차 · ${x.time}</small></div>`).join('');}
function notice(s){if(!EL('modal').hidden){
    const feedback=EL('feedback');
    feedback.textContent=s;feedback.hidden=false;
    clearTimeout(notice.message);
    notice.message=setTimeout(()=>feedback.hidden=true,2200);
    return;
  }
  let el=EL('toast');el.textContent=s;el.classList.add('show');clearTimeout(notice._h);notice._h=setTimeout(()=>el.classList.remove('show'),2500);}
function safe(s){return String(s).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));}
function fmtTime(){let hr=Math.floor(S.minute/60)%24,m=Math.floor(S.minute%60);return `${String(hr).padStart(2,'0')}:${String(m).padStart(2,'0')}`;}
const temp=()=>GoldfieldSimulation.temperature(S);
function advance(minutes){
  if(!S||S.gameOver||S.victory)return false;
  if(!GoldfieldSimulation.advance(S,minutes)){
    endGame(false,'황야에서 더 버틸 힘이 없습니다.');
    return false;
  }
  if(S.health<23 && (S.hunger<13||S.water<13))notice('생존 경고! 물과 식량이 필요합니다.');
  updateHUD();
  return true;
}
function updateHUD(){if(!S)return;EL('temp').textContent=`${temp()}°F`;EL('dateText').textContent=S.day+'일 · '+fmtTime();EL('cashText').textContent=`$${nf(S.cash)}`;for(let [id,v] of [['hp',S.health],['food',S.hunger],['water',S.water]]){EL(id+'Bar').style.width=`${cap(v,0,100)}%`;EL(id+'Text').textContent=Math.round(v);EL(id+'Bar').style.background=v<22?'#e35a45':v<48?'#d6a44a':'linear-gradient(90deg,#508a5c,#90c68a)';}EL('clueText').textContent=`${S.clues.length} / 6`;EL('dayCount').textContent=`${S.day}일차`;EL('cluePieces').querySelectorAll('i').forEach((e,i)=>e.classList.toggle('got',hasClue(i)));let q=(S.victory||S.flags.claimed)?'황금의 주인이 되었습니다!':S.found?'금을 감정소에 신고해 소유권을 등록하세요.':S.clues.length>=4?'지도에 희미하게 표시된 ★ 부근의 광산을 수색하세요.':`전설의 금광에 관한 단서 ${S.clues.length}/6개. 살롱, 신문사, 동굴, 시금소에서 조사하세요.`;if(scene==='world')EL('actionDesc').textContent=assignment();EL('questText').textContent=S.post&&(!S.post.paid||S.post.relay&&!S.post.relay.paid)&&!S.victory?assignment():q;}
function addClue(i,why){if(hasClue(i))return;S.clues.push(i);S.clues.sort();log(`단서 획득: ${CLUES[i]}. ${why||''}`);notice(`지도 조각을 찾았습니다! (${S.clues.length}/6)`);tone(760,.18,'triangle');setTimeout(()=>tone(980,.22,'triangle'),160);updateHUD();save();}




function setActions(title,desc,buttons=[]){EL('actionTitle').textContent=title;EL('actionDesc').textContent=desc;let el=EL('actionBtns');el.innerHTML='';buttons.forEach((b,i)=>{let bt=document.createElement('button');bt.className='btn '+(b.primary?'btn-gold':'')+' btn-small';bt.textContent=b.label;bt.disabled=!!b.disabled;bt.onclick=()=>{if(!paused()&&bt.isConnected){cancelWalk();b.run()}};el.appendChild(bt)});}
function zone(name,hint){EL('zoneLabel').textContent=name;EL('stageHint').textContent=hint;}
function refreshScene(){if(!S)return;document.body.classList.remove('intro');
S.scene=scene;
markLife();
if(scene==='world'){preload('willow');preload('wildlife-sprites');preload('desert')}
if(scene==='interior')preload(S.facility==='saloon'?'saloon-painting':'rooms');
if(scene==='combat'||scene==='cave')preload('wildlife-sprites');
if(scene==='world'&&!Willow.weight(S.x,S.y,S.day))Object.assign(S,Willow.nearest(S.x,S.y,S.day));
trail=[];Cargo.sync(S);miniGame=null;cancelWalk();cancelPress();
EL('touchAction').disabled=!['town','world','cave','river','treasure','combat'].includes(scene);
EL('touchAction').textContent=scene==='combat'?'사격':'행동';
const bg={river:'willow',cave:'mine-painting',combat:'desert',ending:S.victory?'treasure-painting':'desert',treasure:'treasure-painting',camp:'camp-painting'}[scene];
EL('stage').style.setProperty('--backdrop',bg?'url("'+preload(bg).src+'")':'none');

if(scene==='town'){zone('GOLDFIELD · 골드필드 마을','간판을 누르면 걸어서 방문합니다');setActions('골드필드의 중심가','상점에서 장비를 준비하고 현상수배 포스터와 술집 소문을 확인하세요.',[{label:'황야로',primary:true,run:()=>goWorld()},{label:'잡화점',run:()=>visit('store')},{label:'살롱',run:()=>visit('saloon')},{label:'감정소',run:()=>visit('assay')}]);}
if(scene==='outpost')siteActions();
if(scene==='world'){regionLabel();setActions(EL('actionTitle').textContent,assignment(),[{label:'조사',primary:true,run:interact},{label:'야영',run:camp},{label:'귀환',run:returnTown},{label:'지도',run:showMap}]);}
if(scene==='river'){zone('WILLOW RIVER · 버드나무 강','흐르는 물에서 생존 자원을 확보하세요.');setActions('흐르는 물','접시와 낚싯줄을 활용하면 물과 식량, 자금을 구할 수 있습니다.',[{label:'사금',primary:true,run:()=>startMini('pan')},{label:'낚시',run:()=>startMini('fish')},{label:'급수',run:refill},{label:'황야',run:goWorld}]);}
if(scene==='cave')caveActions();
if(scene==='interior'){zone('GOLDFIELD · '+(FACS.find(x=>x.id===S.facility)?.label||'실내'),'건물 안 · ESC로 나가기');setActions('마을 시설 이용 중','필요한 장비, 현상금, 소문과 광석을 확인하세요.',[{label:'◎ 서비스 메뉴',primary:true,run:()=>showFacility(S.facility)},{label:'↶ 거리로 나오기',run:exitFacility}]);}
if(scene==='combat'){zone('⚠ 황야의 위험','빠른 대응 · SPACE 조준 사격');setActions('위험한 조우',S.combat?.kind==='snake'?'독사에게 물리지 않도록 조심하세요.':'무법자와 총격전입니다. 명중 타이밍을 노리세요.',[{label:'사격',primary:true,run:shoot},{label:'도주',run:runAway}]);}
if(scene==='treasure'){zone('THE MOTHERLODE · 전설의 광산','황금빛 비밀의 방');setActions('잊힌 금광의 심장','엄청난 금맥이 벽 전체를 뒤덮고 있습니다.',[{label:S.found?'발견한 금맥 확인':'✦ 금광 발견!',primary:true,run:discoverMotherlode},{label:'↶ 돌아가기',run:()=>{scene='cave';refreshScene()}}]);}
if(scene==='camp'){zone('황야의 밤 · 야영지','휴식으로 기력을 회복하세요.');setActions('모닥불 옆의 밤','짐을 정리하고 잠시 쉬었다 갈 수 있습니다.',[{label:'8시간 수면',primary:true,run:sleepCamp},{label:'식사',run:()=>useItem('ration')},{label:'계속',run:goWorld},{label:'구조',run:requestRescue}]);}
if(scene==='ending'){zone(S.victory?'발견의 영광':'모험 종료','새로운 여행은 언제든 시작할 수 있습니다.');setActions('당신의 여정',S.victory?'전설 속 미스터리는 끝났지만 황야에는 아직 모험이 남아 있습니다.':'다음 모험에서는 더 신중히 보급품을 관리하세요.',[{label:'새 모험 시작',primary:true,run:newGame},...(S.victory?[{label:'이어 탐험하기',run:continueAdventure}]:[])]);}}
function goWorld(){if(!S)return;scene='world';S.facility=null;closeModal();refreshScene();save();}
function enterTown(){scene='town';S.x=TOWN.x;S.y=TOWN.y;refreshScene();log('골드필드로 돌아왔습니다.');save();}
function visit(id){approach(FACS.find(f=>f.id===id))}
function openFacility(id){if(scene==='combat')return;S.facility=id;scene='interior';refreshScene();showFacility(id);}
function exitFacility(){closeModal();scene='town';refreshScene();save();}
function blockBackground(block){
  document.querySelectorAll('#app > :not(#modal)').forEach(el=>el.inert=block);
  EL('saveWarning').inert=block;
}
// Only informational views participate in history. A purchase or poker hand
// must never be replayed by going back.
let historyFrames=[];
function browse(open){
  const restore=panels.snapshot(),action=modalAction;
  if(historyFrames.length>=8)historyFrames.shift();
  historyFrames.push(()=>{modalAction=action;restore()});
  open();
}
EL('back').onclick=()=>{
  if(luggage){closeBags();showFacility(S.facility);return;}
  historyFrames.pop()?.();
  EL('back').hidden=!historyFrames.length;
  EL('modalClose').focus({preventScroll:true});
};
function openModal(html,action){closeBags();EL('back').hidden=!historyFrames.length;resetInput();EL('toast').classList.remove('show');blockBackground(true);modalAction=action||null;panels.open(html);EL('modalClose').focus({preventScroll:true});}
function closeModal(){closeBags();historyFrames=[];EL('back').hidden=true;EL('feedback').hidden=true;timer.reset();blockBackground(false);EL('modal').hidden=true;modalAction=null;canvas.focus({preventScroll:true});}
EL('modalClose').onclick=()=>{closeModal();if(scene==='interior')exitFacility();};EL('modal').addEventListener('click',e=>{if(e.target===EL('modal')){closeModal();if(scene==='interior')exitFacility();}});
let lastOrder=null;
EL('modalContent').addEventListener('click',e=>{
  const el=e.target.closest('[data-act]');
  if(!el||!modalAction||luggage)return;
  const {act,arg=''}=el.dataset;
  if(act==='buy'||act==='buyBurro'){
    const key=act+arg;
    if(lastOrder?.key===key&&e.timeStamp-lastOrder.time<320)return;
    lastOrder={key,time:e.timeStamp};
  }
  modalAction(act,arg,el);
});
function showFacility(id){if(!S)return;
const closed=Life.hours(S,id);
if(closed)return afterHours(id,closed);
let body='',fn=()=>{};
if(id==='store'){const market=Willow.market(S);body=`<h2>🛒 골드필드 잡화점</h2><p class="lead">${market.headline} · 육포 ${market.remaining}개 남음</p><div class="note">현금 $${nf(S.cash)} · 적재 무게 ${weight()}/${Cargo.format(Cargo.nearby(S).reduce((n,b)=>n+b.limit,0))} · 나귀 ${S.burros}마리</div><div class="dialog-grid"><div class="shop-row"><b>내 짐</b><button data-act="trade">판매 · 되사기</button></div>${SHOP.map(([k,ico,name,desc,price])=>`<div class="shop-row"><span class="item-icon">${iconHTML(k)}</span><span class="desc"><b>${name}</b><small>${k==='ration'?'허기 34 회복 · 재고 '+market.remaining:['matches','canteen'].includes(k)?'재고 '+Willow.quote(S,k,price).remaining:desc}</small></span><button class="btn btn-small" data-act="buy" data-arg="${k}">$${Willow.quote(S,k,price).price} 구매</button></div>`).join('')}</div>`;fn=(a,b)=>a==='trade'?showInventory():a==='buy'&&buy(b);}
else if(id==='saloon'){body=`<h2>🍺 더스트 트레일 살롱</h2><p class="lead">피아노 선율과 유리잔 소리. 구석에는 냉소적인 미소의 도박사 대퍼 댄이 앉아 있습니다.</p><div class="note">대퍼 댄의 주머니: $${nf(S.poker.danCash)} · 당신의 승리: ${S.poker.wins}회 · 포커는 5장 드로 포커 방식입니다.</div><div class="choices"><button class="btn btn-gold" data-act="poker">♠ 대퍼 댄과 포커 ($10)</button><button class="btn" data-act="drink">🥃 위스키 한 잔 ($1)</button><button class="btn" data-act="sleep">☾ 아침 9시까지 숙박 ($5)</button><button class="btn" data-act="story">☏ 바텐더의 소문</button></div>`;fn=(a)=>{if(a==='poker')startPoker();if(a==='drink'){if(S.cash>=1){S.cash--;S.water=cap(S.water+12,0,100);if(!advance(15))return;notice('서늘한 음료로 갈증을 달랬습니다.');showFacility(id)}}if(a==='sleep')sleepSaloon();if(a==='story')story('바텐더','올드 네드가 광산에 대해 가장 잘 알지. 대퍼 댄이 오래된 지도 한 장을 포커판에 걸었다는 소문도 있어.',()=>showFacility('saloon'));};}
else if(id==='assay'){let value=S.ore.reduce((a,b)=>a+b.value,0);body=`<h2>⚖ 올드 네드의 금 감정소</h2><p class="lead">“채광은 운이지만, 살아 돌아오는 건 준비의 문제라네.”</p><div class="note">광석 자루: ${S.ore.length}개 · 예상 감정가: $${nf(value)} · 총 감정 횟수: ${S.flags.assays||0}</div><div class="choices"><button class="btn btn-gold" data-act="assay">광석별 판매 · 되사기</button><button class="btn" data-act="advice">✦ 올드 네드와 이야기</button>${S.found&&!S.flags.claimed?'<button class="btn btn-gold" data-act="claim">★ 전설의 금광 소유권 등록!</button>':''}</div>`;fn=a=>{if(a==='assay')assay();if(a==='advice')story('올드 네드','라이트닝 바위의 그림자가 사라지는 황혼을 보았나? 위버스 니들 근처 갱도를 찾아보게. 랜턴과 밧줄은 반드시 챙기고.','assay');if(a==='claim')endGame(true);};}
else if(id==='bank'){body=`<h2>🏛 골드필드 은행</h2><p class="lead">황야의 강도로부터 지폐를 지키려면 금고에 예치해 두십시오.</p><div class="note">현금: $${nf(S.cash)} · 예금: $${nf(S.bank)} · 진료 외상: $${nf(S.debt)}</div><div class="choices"><button class="btn" data-act="deposit">↗ $50 입금</button><button class="btn" data-act="withdraw">↙ $50 출금</button><button class="btn" data-act="alldeposit">↗ 전액 입금</button><button class="btn" data-act="allwithdraw">↙ 전액 출금</button></div>`;fn=a=>{let v=a==='deposit'?50:a==='withdraw'?50:a==='alldeposit'?S.cash:S.bank;if(a==='deposit'||a==='alldeposit'){v=Math.min(v,S.cash);S.cash-=v;S.bank+=v;}else{v=Math.min(v,S.bank);S.bank-=v;S.cash+=v;}if(!advance(2))return;showFacility('bank');};}
else if(id==='doctor'){body=`<h2>⚕ 닥터 맥그로의 진료소</h2><p class="lead">탄환과 독사, 탈수로 지친 몸도 서부의 명의에게 맡기면 안심입니다.</p><div class="note">체력 ${Math.round(S.health)}/100 · ${S.flags.poison?'⚠ 독에 중독됨':'중독 상태 없음'} · 미지급 진료비 $${S.debt}</div><div class="choices"><button class="btn btn-gold" data-act="heal">♥ 치료받기 ($30)</button><button class="btn" data-act="med">🧪 해독제 치료 ($22)</button></div>`;fn=a=>{let price=a==='heal'?30:22;let money=Math.min(S.cash,price);S.cash-=money;S.debt+=price-money;if(a==='heal'){S.health=100;S.flags.poison=false;}else{S.flags.poison=false;S.health=cap(S.health+20,0,100);}if(!advance(50))return;notice('의사의 치료로 고통이 가셨습니다.');showFacility('doctor');};}
else if(id==='jail'){body=`<h2>★ 골드필드 보안관 사무실</h2><p class="lead">WANTED · 황야에서 민가를 습격하는 무법자에게 현상금이 붙었습니다.</p><div class="note">사로잡은 무법자: ${S.bounty}명 · 현상금: $${nf(S.bounty*55)}</div><div class="choices"><button class="btn btn-gold" data-act="bounty">★ 현상금 수령</button><button class="btn" data-act="wanted">▤ 수배 포스터 보기</button></div>`;fn=a=>{if(a==='bounty'){if(S.bounty<1)return notice('아직 수배범을 잡지 않았습니다.');let n=S.bounty;S.cash+=n*55;S.bounty=0;if(n>=2)addClue(3,'잡힌 무법자들의 증언이 단서를 가리킵니다.');log(`현상금 $${n*55} 수령.`);showFacility('jail');}else story('보안관','붉은 두건의 갱단이 산길을 지나며 오래된 채굴 지도를 주웠다더군. 경계하게.','jail');};}
else if(id==='stable'){
  body='<h2>골드필드 마구간</h2><p>나귀 한 마리마다 18까지 싣습니다. 갱도에서는 입구에서 기다립니다.</p><div class="note">보유 '+S.burros+' / 3마리 · 현금 $'+nf(S.cash)+'</div><div class="choices"><button class="btn-gold" data-act="buyBurro">나귀 구입 · $150</button><button data-act="bags">짐 관리 · 나귀 매각</button></div>';
  fn=a=>{if(a==='bags')return showInventory();const result=transact({op:'hire',total:150});if(result){showFacility('stable');notice(result)}};
}
else if(id==='newspaper'){body=`<h2>📰 골드필드 헤럴드 · 1896</h2><p class="lead">${Willow.market(S).headline} · 육포 $${Willow.market(S).price}</p>${S.post?'<p>'+assignment()+'</p>':'<button class="btn-gold" data-act="post">방앗간 우편 배달 · 95분 내 $35, 지각 $10</button>'}${Willow.windowFor(S)?'<button class="btn-gold" data-act="relay">방앗간 속달 · '+Willow.windowFor(S)+'분 내 $35, 지각 $10</button>':''}<div class="note">기상예보: ${S.flags.heatWave?'폭염 주의 · 수통을 충분히 챙길 것':'맑음, 때때로 모래 바람'} · 사막의 강도 증가 · 오래된 채굴권 서류 공개</div><div class="choices"><button class="btn btn-gold" data-act="archive">▤ 광산 기록 사본 구입 ($18)</button><button class="btn" data-act="news">☏ 소문 듣기</button></div>`;fn=a=>{if(a==='relay'&&Willow.relay(S)){exitFacility();return preview(stops[4])}if(a==='post'&&Willow.accept(S)){log('바퀴골을 거쳐 방앗간으로 배달합니다.');exitFacility();return preview(stops[1])}if(a==='archive'){if(S.cash<18)return notice('돈이 부족합니다.');if(!hasClue(2)){S.cash-=18;addClue(2,'신문 보관함에서 낡은 구역별 광업 기록을 발견했습니다.');}else notice('이미 기록을 확보했습니다.');showFacility('newspaper');}else story('편집장','산꼭대기의 바늘 같은 뾰족한 봉우리가 관건이래. 하지만 전설의 주인은 사람들이 뻔히 지나치는 곳을 찾아보라고 했다네.','newspaper');};}
if(rooms.includes(id)||id==='saloon'){
 const view='<button data-act="look">실내 둘러보기</button>';
 body=body.includes('class="dialog-grid"')?body.replace('<div class="dialog-grid">','<div class="dialog-grid">'+view):body+view;
}
openModal(body,(a,b)=>a==='look'?closeModal():fn(a,b));updateHUD();}
function story(who,txt,back='saloon'){openModal(`<h2>☏ ${safe(who)}</h2><p class="lead">“${safe(txt)}”</p><div class="choices"><button class="btn btn-gold" data-act="ok">이야기를 마친다</button></div>`,()=>{if(typeof back==='function')back();else showFacility(back);});}

function sleepSaloon(){if(S.cash<5)return notice('숙박비 $5가 부족합니다.');S.cash-=5;GoldfieldSimulation.dawn(S);S.minute=9*60;S.energy=100;S.health=cap(S.health+25,0,100);S.hunger=cap(S.hunger-16,0,100);S.water=cap(S.water-11,0,100);log('살롱에서 하룻밤을 보내고 개운하게 눈을 떴습니다.');exitFacility();notice('아침 9시. 새로운 하루입니다.');save();}

const Cargo = GoldfieldCargo;
let luggage = null;
function closeBags() {
  if (!luggage) return;
  luggage.destroy();
  luggage = null;
  EL('modal').classList.remove('packing');
}
function transact(command, effect) {
  try {
    const result = Cargo.execute(
      S,
      ITEM,
      { id: S.cargo.revision + 1, ...command },
      (s) => saves.write(s),
      (s, result) => {
        effect?.(s, result);
        if (result.minutes && !GoldfieldSimulation.advance(s, result.minutes)) {
          s.gameOver = true;
          s.scene = 'ending';
        }
      },
    );
    if (S.gameOver) {
      scene = 'ending';
      closeModal();
      refreshScene();
      notice('황야에서 더 버틸 힘이 없습니다.');
      return false;
    }
    if (['buy','sell','redeem'].includes(command.op)) tone(1570, .14,'sine',.026);
    if (['move','load','buy'].includes(command.op) && Cargo.find(S,command.to)?.type==='mule'){
      lifting=1.6;
      liftBag=command.to;
    }
    if (command.op === 'sell' && S.flags.assays >= 6 && !hasClue(4))
      addClue(4, '네드가 시금소 장부에서 낡은 위치 기록을 찾아줍니다.');
    updateHUD();
    if (!['fire', 'lock', 'star'].includes(command.op)) log(result.message);
    return result.message;
  } catch (error) {
    if (saves.blocked()) warnSave();
    if (luggage) luggage.feedback(error.message);
    else notice(error.message);
    return false;
  }
}
function spend(kind, op) {
  for (const b of Cargo.nearby(S)) {
    const i = b.items.find((i) => i.kind === kind && !i.locked);
    if (i) return transact({ op, from: b.id, item: i.id, qty: 1 });
  }
  notice('잠기지 않은 물품이 필요합니다.');
  return false;
}
function buy(kind) {
  const to = Cargo.nearby(S).find((b) => Cargo.weight(b) + ITEM[kind].weight * 6 <= b.limit);
  if (!to) return notice('배낭이나 안장가방에 공간이 부족합니다.');
  const result = transact({ op: 'buy', kind, to: to.id, qty: 1, total: Willow.quote(S,kind,ITEM[kind].price).price });
  if (result) {
    tone(680, 0.12);
    if(scene==='interior')showFacility('store');else lifeMenu();
    notice(result + ' · ' + to.name);
  }
}
function useItem(kind) {
  if (spend(kind, 'use')) notice('물품을 사용했습니다.');
}
function weight() {
  return Cargo.format(Cargo.nearby(S).reduce((n, b) => n + Cargo.weight(b), 0));
}
function showInventory() {
  if (!S) return;
  resetInput();
  blockBackground(true);
  cancelWalk();
  const shop =
    scene === 'interior' && ['stable', 'store', 'assay'].includes(S.facility) ? S.facility : null;
  EL('panelTitle').textContent = shop
    ? { stable: '마구간', store: '잡화점', assay: '감정소' }[shop] + ' · 짐 관리'
    : '탐광인의 짐';
  EL('modal').classList.add('packing');
  EL('modal').hidden = false;
  EL('back').hidden = !shop;
  luggage = GoldfieldBags(EL('cargo'), S, ITEM, shop, iconHTML, safe, transact);
  EL('modalClose').focus({ preventScroll: true });
}
function assay() {
  if (scene === 'interior' && S.facility === 'assay') showInventory();
}
let direction = 0,
  stride = 0,
  trail = [];
function preload(name) {
  if (!imgs[name]) {
    const image = new Image();
    image.src = 'assets/' + name + '.webp';
    imgs[name] = image;
  }
  return imgs[name];
}
const trailSites = Willow.places.concat(Frontier.sites);
const stops = trailSites.concat(Frontier.town);
const sceneSite = () => Frontier.sites.find((p) => p.id === S.site);
function regionLabel() {
  const n = Frontier.region(S.x, S.y, riverY(S.x));
  EL('actionTitle').textContent =
    Frontier.regions[n] + ' · ' + (Willow.high(S.day) ? '여울 폐쇄' : '여울 통행 가능');
  zone(Frontier.regions[n], n >= 2 ? '표지판 · 무료 급수와 귀환로' : 'WASD 이동 · E 주변 관찰 · M 지도');
}
function visitSite(p) {
  scene = 'outpost';
  S.site = p.id;
  S.landmarks ??= [];
  if (!S.landmarks.includes(p.id)) {
    S.landmarks.push(p.id);
    log('새 장소 발견 · ' + Frontier.regions[p.region] + ' / ' + p.name);
  }
  refreshScene();
  save();
}
function closestMine(unvisited = false) {
  const d = (c) => d2(S.x, S.y, c.x, c.y);
  const list = S.caves.filter(c => !unvisited || !c.visited);
  if (!list.length) return notice('모든 입구를 방문했습니다.');
  const c = list.reduce((a, b) => (d(a) < d(b) ? a : b));
  preview({ x: c.x, y: c.y, name: '갱도 #' + (c.id + 1), mine: c.id });
}
function siteActions() {
  const p = sceneSite();
  preload('frontier');
  zone(Frontier.regions[p.region] + ' · ' + p.name, '발견한 장소 ' + S.landmarks.length + ' / 12');
  setActions(p.name, p.story, [
    { label: '급수', primary: true, run: refill },
    { label: '광산 길', run: () => closestMine() },
    { label: '귀환', run: returnTown },
    { label: '황야', run: goWorld },
  ]);
}
function drawSite() {
  const p = sceneSite(),
    image = imgs.frontier;
  ctx.fillStyle = '#35221d';
  ctx.fillRect(0, 0, W, H);
  if (image?.naturalWidth) {
    const index = (p.id - 6) % 4;
    const width = [894, 784, 822, 748][index],
      height = (width * 9) / 16;
    ctx.drawImage(
      image,
      [65, 210, 28, 142][index],
      512 * (p.region - 2) + 505 - height,
      width,
      height,
      0,
      0,
      W,
      H,
    );
  }
  const x = [0, 0, 466, 372, 494][p.region];
  ctx.fillStyle = '#281c266b';
  ctx.beginPath();
  ctx.ellipse(x + 32, 621, 116, 15, -0.09, 0, 7);
  ctx.fill();
  if(!porter(x,615,240)){
    const bag=Cargo.nearby(S).find(b=>b.type==='mule');
    if(bag)mule(bag,x-190,618,240,false);
    sprite('prospector-sprites',1,t*1.6,x,622,162,202);
  }
  if (p.region === 3)
    for (let i = 0; i < 42; i++) {
      ctx.fillStyle = 'rgba(255,255,245,' + (0.5 + 0.45 * Math.sin(t * 2 + i)) + ')';
      ctx.fillRect(hash(i, 12) * W, 420 + hash(i, 29) * 280, 6, 2);
    }
  nightFilter();
}

function assignment() {
  const p = S.post;
  if (!p) return '신문사에서 방앗간 우편 배달을 맡으세요.';
  if (p.relay?.paid) return '속달 완료 · $' + p.relay.paid;
  if (p.paid && !p.relay) return (p.paid === 35 ? '정시' : '지각') + ' 배달 완료 · $' + p.paid;
  const minutes = (p.relay?.due ?? p.due) - Willow.now(S);
  return (
    (p.choiceDay ? '방앗간에 배달' : '바퀴골 수레 확인') +
    ' · ' +
    (minutes < 0 ? Math.ceil(-minutes) + '분 지각' : Math.ceil(minutes) + '분 남음')
  );
}
function cart() {
  cancelWalk();
  if (!S.post || S.post.choiceDay) return notice(assignment());
  openModal(
    '<h2>바퀴골 · 부러진 차축</h2><div class="wagon-story"><span aria-hidden="true"></span>“식량을 골드필드로 가져가는 길인데 차축이 부러졌소.”</div><p>' +
      assignment() +
      ' · 방앗간까지 약 ' +
      Willow.plan(S, stops[4]).minutes +
      '분</p><button data-act="repair">수리 돕기 · 65분, 내일 입고</button><button data-act="pass">우편 먼저 · 입고 하루 지연</button>',
    (a) => {
      if (!Willow.decide(S, a === 'repair')) return;
      Life.remember(S,1,a==='repair'?2:1,a==='repair'?55:56);
      closeModal();
      if (a === 'repair' && !advance(65)) return;
      updateHUD();
      log(
        a === 'repair' ? '수레를 고쳐 식량이 내일 도착합니다.' : '수레를 지나쳐 입고가 하루 늦어집니다.',
      );
      save();
      preview(stops[4]);
    },
  );
}
function arrive(p) {
  if (p.mine !== undefined) return enterCave(p.mine);
  if (p.facility) {
    enterTown();
    return visit(p.facility);
  }
  if (p.region >= 2) return visitSite(p);
  if (p.id === 0) return enterTown();
  if (p.id === 1) return cart();
  if (p.id === 4) {
    const paid = Willow.deliver(S);
    if (paid) {
      log('방앗간 우편 배달 · $' + paid);
      save();
      updateHUD();
    }
    return openModal(
      '<h2>버드나무 방앗간</h2><p>' +
        assignment() +
        '</p><button data-act="water">물레방아 아래 강가로</button><button data-act="back">귀환 경로 보기</button>',
      (a) => {
        closeModal();
        if (a === 'back') returnTown();
        else travel(stops[5]);
      },
    );
  }
  if ([2, 3, 5].includes(p.id)) {
    scene = 'river';
    refreshScene();
    save();
  }
}
function travel(p) {
  closeModal();
  if (scene === 'town' || scene === 'camp' || scene === 'river' || scene === 'outpost') goWorld();
  if (scene !== 'world') return;
  walk(p.x, p.y, () => arrive(p));
  if (target) target.safe = p.id === 0 || !!p.facility;
}
function preview(p) {
  if (!['town', 'world', 'camp', 'river', 'outpost'].includes(scene) || S.gameOver || S.victory) return;
  const route = Willow.plan(S, p);
  if (!route) return notice('길이 막혔습니다.');
  cancelWalk();
  const warn = route.wet
    ? '여울 · 수위 상승 주의'
    : Willow.high(S.day)
      ? '증수 · 여울 폐쇄'
      : '일반 통행';
  openModal(
    '<h2>' +
      p.name +
      ' · 도보 경로</h2><div class="note">약 ' +
      route.minutes +
      '분 · 물 최대 ' +
      route.water +
      ' · 무료 · ' +
      (p.id === 0 || p.facility ? '안전 귀환로' : warn) +
      '</div><div class="choices"><button class="btn-gold" data-act="depart">출발</button><button data-act="map">다른 길</button><button data-act="cancel">취소</button></div><div id="routeChart"></div><p>' +
      assignment() +
      (p.id === 0 || p.facility
        ? ' · 표식을 따라가면 매복을 피할 수 있습니다.</p>'
        : ' · 황야에서는 야생 동물과 강도를 주의하세요.</p>'),
    (a) => {
      if (a === 'map') return showMap();
      if (a === 'depart') return travel(p);
      closeModal();
    },
  );
  const chart = mapCanvas(route.path);
  chart.style.maxHeight = 'max(96px, calc(var(--map-height) - 185px))';
  EL('routeChart').append(chart);
  panels.paginate();
}
function returnTown() {
  preview(stops[0]);
}
function requestRescue() {
  openModal(
    '<h2>역마차 구조 요청</h2><p>골드필드까지 3시간 · $25. 현금이 모자라면 외상으로 남습니다. 식수와 응급 처치를 받습니다.</p><button data-act="rescue">구조 요청</button><button data-act="cancel">취소</button>',
    (a) => {
      closeModal();
      if (a !== 'rescue' || ['combat','ending'].includes(scene)) return;
      S.crosscut = false;
      S.caveLevel = 0;
      const fee = Math.min(25, S.cash);
      S.cash -= fee;
      S.debt += 25 - fee;
      S.health = Math.max(S.health, 50);
      S.water = 100;
      S.hunger = Math.max(S.hunger, 50);
      S.flags.poison = false;
      if (advance(180)) enterTown();
    },
  );
}
function mapCanvas(path) {
  const out = document.createElement('canvas');
  out.width = 1050;
  out.height = 680;
  const g = out.getContext('2d');
  paintMap(g, 1050, 680, true);
  out.className = 'big-map';
  out.setAttribute('aria-label', '탐험 지도');
  const x = (p) => (p.x / WORLD_W) * 1050,
    y = (p) => (p.y / WORLD_H) * 680;
  g.strokeStyle = '#835b36';
  g.lineWidth = 5;
  for (const i of [2, 3]) {
    const a = x(stops[i]),
      b = (Willow.river(stops[i].x) / WORLD_H) * 680;
    g.setLineDash(i === 2 ? [3, 5] : []);
    g.beginPath();
    g.moveTo(a, b - 15);
    g.lineTo(a, b + 15);
    g.stroke();
  }
  g.setLineDash([]);
  if (path) {
    g.lineWidth = 7;
    g.strokeStyle = '#913322';
    g.beginPath();
    g.moveTo(x(S), y(S));
    for (const p of path) g.lineTo(x(p), y(p));
    g.stroke();
  }
  for (const p of trailSites) {
    const a = x(p),
      b = y(p);
    g.fillStyle = S.landmarks?.includes(p.id) ? '#086858' : '#392219';
    g.beginPath();
    g.arc(a, b, 12, 0, 7);
    g.fill();
    g.font = 'bold 18px sans-serif';
    g.textAlign = 'center';
    g.fillStyle = '#ffda85';
    g.fillText(p.id + 1, a, b + 6);
    g.textAlign = p.id === 3 || p.id === 4 || p.id === 6 || p.id === 8 || p.id === 14 ? 'left' : 'right';
    const tx = a + (g.textAlign === 'left' ? 18 : -18);
    g.strokeStyle = '#ffebbc';
    g.lineWidth = 5;
    const label = p.id === 2 && Willow.high(S.day) ? '여울 폐쇄' : p.name;
    g.strokeText(label, tx, b + 6);
    g.fillStyle = '#482719';
    g.fillText(label, tx, b + 6);
  }
  if (path && [S, ...path].every((p) => p.x < 1020 && p.y > 280 && p.y < 1610)) {
    const inset = document.createElement('canvas');
    inset.width = 480;
    inset.height = 501;
    inset.getContext('2d').drawImage(out, 0, 85, 480, 501, 0, 0, 480, 501);
    inset.className = 'big-map';
    inset.setAttribute('aria-label', '버드나무 강 경로');
    return inset;
  }
  if (!path)
    out.onclick = (e) => {
      const r = out.getBoundingClientRect(),
        scale = Math.min(r.width / 1050, r.height / 680);
      const a = (e.clientX - r.left - r.width / 2) / scale + 525,
        b = (e.clientY - r.top - r.height / 2) / scale + 340;
      if (a < 0 || a > 1050 || b < 0 || b > 680) return;
      const hit = trailSites.find((p) => Math.hypot(a - x(p), b - y(p)) < 28);
      preview(hit || { x: (a / 1050) * WORLD_W, y: (b / 680) * WORLD_H, name: '선택 지점' });
    };
  return out;
}
function showMap() {
  if (!S) return;
  const can = ['town', 'world', 'camp', 'river', 'outpost'].includes(scene) && !S.victory && !S.gameOver;
  const list = can
    ? '<div id="destinations"><p>' +
      assignment() +
      '</p>' +
      (scene === 'town' ? '<button data-act="well">마을 우물 · 무료 급수</button>' : '') +
      (S.clues.length >= 4 ? '<button class="btn-gold" data-act="star">★ 단서가 가리키는 갱도</button>' : '') +
      (S.caves.some(c=>!c.visited) ? '<button data-act="survey">가까운 미탐사 갱도</button>' : '') +
      stops
        .map(
          (p) =>
            '<button data-act="route" data-arg="' +
            p.id +
            '">' +
            (p.id + 1) +
            ' · ' +
            (p.region >= 2 ? Frontier.regions[p.region] + ' · ' : '') +
            p.name +
            (S.landmarks?.includes(p.id) ? ' ✓' : '') +
            '</button>',
        )
        .join('') +
      '</div>'
    : '';
  openModal(
    '<h2>황야의 탐험 지도</h2><p>▲ 현재 위치 · 갈색 점은 갱도, 청록 깃발은 회수함, 남색 깃발은 대기 나귀입니다. 단서 4개부터 금광 주변이 표시됩니다.</p><div id="mapSlot"></div>' +
      list +
      '<div class="choices"><button data-act="clues">수집 단서</button><button data-act="return">닫기</button></div>',
    (a, b) => {
      if (a === 'well') {
        closeModal();
        return refill();
      }
      if (a === 'survey') return closestMine(true);
      if (a === 'star' && S.clues.length >= 4) {
        const c = S.caves[S.special];
        return preview({ x:c.x, y:c.y, name:'★ 유망 갱도 #' + (c.id+1), mine:c.id });
      }
      if (a === 'route') return preview(stops[b]);
      if (a === 'clues') browse(showClues);
      else closeModal();
    },
  );
  EL('mapSlot').append(mapCanvas());
  panels.paginate();
}
function showClues(){if(!S)return;openModal(`<h2>◈ 전설의 금광 · 지도 조각</h2><p>하나하나 모은 단서들이 저 뾰족한 봉우리의 비밀을 밝히고 있습니다. 전설의 광산을 찾아 황금을 등록하세요.</p><div class="clue-list">${CLUES.map((c,i)=>`<div class="${hasClue(i)?'':'unknown'}">${hasClue(i)?'✦':'◇'} ${hasClue(i)?safe(c):'아직 찾지 못한 낡은 지도 조각'}</div>`).join('')}</div><div class="note">산기슭의 열린 갱도를 깊이 탐험하세요. 광산에서 곡괭이를 휘두르며 지도 조각도 찾을 수 있습니다.</div><div class="choices"><button class="btn btn-gold" data-act="map">지도 확인</button></div>`,a=>a==='map'&&browse(showMap));}
function journal(){openModal(`<h2>▤ 모험 수첩</h2><p>1896년 골드필드에서 시작한 전설의 황금 찾기. 발견한 광산 ${S.caves.filter(c=>c.visited).length}/${S.caves.length}개 · 모은 단서 ${S.clues.length}/6</p><div class="clue-list">${S.logs.map(x=>`<div><small>${x.day}일차 · ${x.time}</small><div>${safe(x.txt)}</div></div>`).join('')}</div><div class="choices"><button class="btn" data-act="clues">지도 단서</button></div>`,a=>a==='clues'&&browse(showClues));}
function help(){openModal(`<h2>⊕ 플레이 방법 · 탐험 안내서</h2><p class="lead">이 게임은 1989년 Magnetic Images의 고전 <i>Lost Dutchman Mine</i>에서 영향을 받아 새로 제작한 비공식 팬 리메이크입니다. 원작 파일은 포함하지 않습니다.</p><h3>조작법</h3><p>땅을 누르면 걷고, 간판·광맥·사다리·강을 누르면 도착 후 행동합니다. 목적지를 다시 누르거나 취소할 수 있습니다.</p><p><b>← → ↑ ↓ / WASD</b> : 이동 · <b>E 또는 스페이스</b> : 조사/상호작용 · <b>1~4</b> : 행동 버튼 · <b>M</b> : 지도 · <b>I</b> : 가방 · <b>J</b> : 수첩 · <b>F6</b> : 저장 · <b>ESC</b> : 메뉴 닫기.</p><h3>모험의 순서</h3><p>① 상점에서 곡괭이, 랜턴, 밧줄, 식량을 구입하세요. ② 황야의 강에서는 수통을 채우고 사금을 채취할 수 있습니다. ③ 산기슭 동굴에서 광석과 지도를 찾고 금 감정소에서 광석을 팔아 자금을 확보하세요. ④ 살롱 포커, 신문사, 수배범, 올드 네드에게서 지도를 모으세요. ⑤ 전설의 갱도 심층에서 황금을 찾고 감정소로 돌아와 소유권을 등록하세요.</p><h3>생존과 채굴 미니게임</h3><p>사금 채취·낚시·곡괭이질 시 움직이는 지침이 <b>황금색 목표 구간</b>에 올 때 <b>스페이스</b>나 타이밍 버튼을 누르면 성공입니다. 살롱에서 자고 아침을 맞으세요. 생존 능력치가 낮으면 가방에서 육포와 수통을 사용하세요.</p><p>가방에서 출발과 목적지를 고르고 수량을 정한 뒤 이동하세요. ⇄는 방향을 바꿉니다. 광석은 감정소, 일반 물품은 잡화점에서 판매합니다.</p><p>지도에서 길 찾기를 선택해 권역을 방문하고 무료로 급수하세요. 새 갱도에서는 장비로 통로를 보강하거나 기력을 써서 한 번 통과합니다. 3층에 내려가려면 배낭에 밧줄을 챙기세요.</p><p>나귀는 마구간에서 $150에 구입합니다. 갱도에서는 배낭만 사용할 수 있습니다. 넘친 짐은 같은 층이나 강가의 현장 회수함에서 찾으세요.</p><div class="note">오프라인 실행: 압축을 풀고 index.html을 Chrome에서 여세요. 자동 저장은 브라우저 localStorage에 이루어집니다. 원작을 현대적으로 재해석한 게임이므로 일부 세부 규칙과 지형은 새롭게 구성했습니다.</div>`,()=>{});}
function riverY(x){return Willow.river(x)}
function onRiver(x,y){return Math.abs(y-riverY(x))<96;}
function nearCave(){if(!S)return -1;let idx=S.caves.findIndex(c=>d2(S.x,S.y,c.x,c.y)<78);return idx;}
function nearTown(){return d2(S.x,S.y,TOWN.x,TOWN.y)<98;}
function interact(){if(!S||S.gameOver||S.victory||miniGame)return;if(scene==='town'){let f=FACS.reduce((best,f)=>Math.abs(S.townX-f.x)<Math.abs(S.townX-best.x)?f:best,FACS[0]);if(Math.abs(S.townX-f.x)<133)openFacility(f.id);else notice('표지판 근처로 걸어가세요.');}
else if(scene==='world'){const stop=trailSites.find(p=>d2(S.x,S.y,p.x,p.y)<62);
if(stop)return arrive(stop);if(nearTown()){enterTown();return;}let cave=nearCave();if(cave>=0){enterCave(cave);return;}if(onRiver(S.x,S.y)){scene='river';refreshScene();return;}notice('사막에 모래 바람만 일고 있습니다. 강이나 산기슭을 살펴보세요.');if(!advance(3))return;}
else if(scene==='cave')inspectMine();
else if(scene==='river'){startMini('pan');}else if(scene==='combat')shoot();else if(scene==='treasure')discoverMotherlode();}
const minePlan = () => Frontier.layout(S);
function caveActions() {
  const g = minePlan();
  preload('mine-parts');
  preload('fixtures');
  if (S.frontier) preload('shafts');
  const reinforced = Frontier.braced(S);
  const label = g.side ? '안쪽 갱도' : g.name + '형';
  const hint = g.gate
    ? reinforced
      ? '보강 완료'
      : g.hazard + ' · ' + ITEM[g.tool].name + ' 보강 가능'
    : '광맥을 눌러 채굴하세요.';
  zone('#' + (S.curCave + 1) + ' · ' + label + ' ' + (S.caveLevel + 1) + '층', hint);
  setActions(label + ' · 지하 ' + (S.caveLevel + 1) + '층', hint, [
    { label: '채굴', primary: true, run: approachOre },
    { label: g.id === 1 && !g.side ? '갈림길' : S.caveLevel === 2 ? '끝 조사' : '사다리', run: descend },
    { label: '나가기', run: leaveCave },
    {
      label: g.side ? '본선' : g.gate && !reinforced ? '보강' : '가방',
      run: g.side ? returnBranch : g.gate && !reinforced ? approachGate : showInventory,
    },
  ]);
}
function enterCave(i) {
  if (!own('lantern') || !own('matches')) notice('랜턴과 성냥이 없으면 동굴이 너무 어둡습니다.');
  const c = S.caves[i];
  S.curCave = i;
  S.caveLevel = 0;
  S.crosscut = false;
  S.caveX = minePlan().start;
  if (!c.visited) {
    c.visited = true;
    log(i + 1 + '번 ' + minePlan().name + '형 갱도 입구를 발견했습니다.');
    if (!advance(15)) return;
  }
  scene = 'cave';
  refreshScene();
  save();
}
function leaveCave() {
  scene = 'world';
  S.caveLevel = 0;
  S.crosscut = false;
  if (!advance(8)) return;
  refreshScene();
  save();
}
function returnBranch() {
  S.crosscut = false;
  S.caveX = minePlan().gate;
  refreshScene();
  save();
}
function approachGate() {
  const g = minePlan();
  const side = Math.sign(S.caveX - g.gate) || -1;
  walk(g.gate + side * 28, 0, () => obstacle());
}
function obstacle(resume) {
  cancelWalk();
  keys.clear();
  const g = minePlan();
  if (g.id === 1 && Frontier.braced(S)) {
    S.crosscut = true;
    S.caveX = 150;
    refreshScene();
    save();
    return;
  }
  const name = ITEM[g.tool].name;
  openModal(
    '<h2>' +
      g.name +
      '형 · ' +
      g.hazard +
      '</h2><div class="shaft-art shaft-' +
      g.id +
      '"></div><p>보강하면 다시 올 때도 안전합니다. ' +
      name +
      (own(g.tool) ? ' 보유' : ' 필요') +
      '</p><button data-act="brace" ' +
      (own(g.tool) ? '' : 'disabled') +
      '>' +
      g.work +
      ' · ' +
      (g.minutes + 12) +
      '분</button><button data-act="bypass" ' +
      (S.energy < g.fatigue ? 'disabled' : '') +
      '>' +
      g.bypass +
      ' · ' +
      g.minutes +
      '분, 기력 −' +
      g.fatigue +
      '</button><button data-act="stop">돌아가기</button>',
    (a) => {
      closeModal();
      if (a === 'stop') return;
      const minutes = Frontier.resolve(S, a === 'brace');
      if (!minutes || !advance(minutes)) return;
      log(g.hazard + ' · ' + (a === 'brace' ? g.work : g.bypass));
      refreshScene();
      save();
      if (resume && g.id !== 1 && Math.sign(resume.x - g.gate) === Math.sign(S.caveX - g.gate))
        walk(resume.x, 0, resume.run);
    },
  );
}
function descend() {
  if (scene !== 'cave') return;
  const g = minePlan();
  if (Math.abs(S.caveX - g.exit) > 45) return walk(g.exit, 0, descend);
  if (g.id === 1 && !g.side) return obstacle();
  if (S.caveLevel === 2) {
    if (S.curCave === S.special) {
      scene = 'treasure';
      refreshScene();
      log('균열 너머로 황금빛이 새어 나옵니다.');
      tone(990, 0.35);
      save();
    } else leaveCave();
    return;
  }
  if (S.caveLevel >= 1 && !own('rope')) return notice('아래층으로 가려면 배낭에 밧줄이 필요합니다.');
  const secure = Frontier.braced(S) || Life.shared(S) || !!S.life?.guard;
  if (S.life?.guard) S.life.guard = 0;
  S.caveLevel++;
  S.crosscut = false;
  S.caveX = S.frontier ? minePlan().start : 990;
  if (!secure && S.curCave === S.special && S.caveLevel === 2 && !S.flags.rockfall) {
    S.flags.rockfall = true;
    S.health = cap(S.health - 12, 0, 100);
    log('전설의 갱도에서 낙석이 쏟아집니다! 생명력 -12.');
    notice('낙석! 재빨리 몸을 피했습니다.');
  } else if (!secure && random() < 0.075) {
    S.health = cap(S.health - 5, 0, 100);
    log('불안정한 바위가 떨어졌습니다. 생명력 -5.');
  }
  if (!advance(28)) return;
  S.energy = cap(S.energy - 5, 0, 100);
  tone(260, 0.15, 'square');
  refreshScene();
  save();
}
function oreNodes(c, level) {
  return minePlan()
    .nodes.filter((x) => !c.broken[level + '-' + x])
    .map((x) => ({ x }));
}
function mineAt(node) {
  if (
    S.caves[S.curCave].broken[S.caveLevel + '-' + node] ||
    Math.abs(S.caveX - node) > 95 ||
    Frontier.crossing(S, node)
  )
    return notice('광맥에 더 가까이 다가가세요.');
  S.miniGoal = { node };
  startMini('mine');
}
function approachOre() {
  const nodes = oreNodes(S.caves[S.curCave], S.caveLevel);
  const dist = n => Math.abs(n.x - S.caveX);
  const near = nodes.sort((a, b) => dist(a) - dist(b))[0];
  if (!near) return notice('이 구간의 광맥을 모두 캤습니다.');
  if (dist(near) < 95 && !Frontier.crossing(S, near.x)) return mineAt(near.x);
  const side = S.caveX <= near.x ? -1 : 1;
  const stop = near.x + side * 40;
  walk(stop, 0, () => {
    S.walkFacing = -side;
    mineAt(near.x);
  });
}
function inspectMine() {
  const g = minePlan(),
    d = (x) => Math.abs(S.caveX - x);
  if (d(g.exit) < 50) return descend();
  const near = oreNodes(S.caves[S.curCave], S.caveLevel).sort((a, b) => d(a.x) - d(b.x))[0];
  if (near && d(near.x) < 95) return mineAt(near.x);
  if (g.gate && !Frontier.braced(S) && d(g.gate) < 55) return approachGate();
  notice('근처의 광맥을 눌러 채굴하세요.');
}
function discoverMotherlode(){if(S.found){scene='cave';refreshScene();notice('이미 조사한 금맥입니다.');return;}let v=410+Math.round(random()*220);const result=transact({op:'gather',kind:'ore',value:v,grade:'전설의 황금'},s=>{s.found=true});if(!result)return;if(!hasClue(5))addClue(5,'마지막 갱도 벽에 새겨진 야코프 발츠의 표식을 발견했습니다.');log(`전설의 금광에서 $${v} 상당의 순금을 채취했습니다!`);scene='cave';S.caveLevel=2;notice(result+' 감정소에서 등록하세요.');refreshScene();save();}
function refill(){const result=transact({op:'fill'});if(result){notice(result);tone(680,.15)}}
function camp(){if(scene!=='world')return;scene='camp';refreshScene();save();}
function sleepCamp(){if(!own('ration')){notice('먹을 것이 없어 장시간 야영할 수 없습니다.');return;}if(!spend('ration','sleep'))return;S.energy=100;S.health=cap(S.health+16,0,100);if(S.water>20)S.water-=7;S.hunger=cap(S.hunger+17,0,100);log('작은 불을 피우고 밤을 보냈습니다.');goWorld();save();}
function startMini(kind){if(!S||miniGame)return;cancelWalk();if(kind==='pan'&&!own('pan'))return notice('잡화점에서 사금 접시를 구입해야 합니다.');if(kind==='fish'&&!own('fishing'))return notice('잡화점에서 낚싯줄을 구입해야 합니다.');if(kind==='mine'&&!own('pick'))return notice('곡괭이가 없습니다.');miniGame={kind,count:0,wins:0,phase:0,speed:kind==='fish'?1.9:2.45,goal:.5+random()*.2-.1};setActions(kind==='pan'?'🥘 사금 채취':kind==='mine'?'⛏ 채굴':'🎣 낚시',kind==='mine'?'곡괭이를 내려칠 정확한 타이밍을 맞추세요.':'지침이 금색 구간에 도달할 때 타이밍 버튼을 누르세요.',[{label:'지금!',primary:true,run:strike},{label:'중지',run:()=>{miniGame=null;refreshScene()}}]);zone(kind==='pan'?'강가 · 사금 접시':kind==='fish'?'강가 · 낚시':`깊은 갱도 · 채굴`,'황금색 목표 구간에서 스페이스');}
function strike(){if(!miniGame)return;let m=miniGame,meter=(Math.sin(m.phase)+1)/2,good=Math.abs(meter-m.goal)<.12;m.count++;if(good){m.wins++;tone(590+m.wins*85,.1,'triangle');burst(780,400,10,'#f8d075');}else tone(220,.11,'sawtooth');
if(m.count<5){if(!good)notice('조금 늦었습니다. 다시 맞춰 보세요.');return;}
const {wins:score,kind}=m;
miniGame=null;
const node=S.miniGoal?.node||325;
S.miniGoal=null;
refreshScene();
if(kind==='fish'){
  const k=Math.floor(S.x/260),stock=S.fishStock[k]??5;
  if(score>=2&&stock>0){
    const result=transact({op:'gather',kind:'ration'},(s)=>{s.fishStock[k]=stock-1});
    if(!result)return;
    notice('물고기 획득! '+result);
  }else{
    notice(stock<=0?'이 구역은 물고기가 거의 없습니다.':'물고기가 낚싯줄을 빠져나갔습니다.');
    if(!advance(42))return;
  }
}else if(kind==='pan'){
  const richest=.42+((Math.sin(S.x*.011)+1)/2)*.87;
  const value=Math.round((score*7+random()*8)*richest);
  if(value){
    const result=transact({op:'gather',kind:'ore',grade:'사금',value});
    if(!result)return;
    notice('사금 $'+value+' · '+result);
  }else{
    notice('사금 접시에 모래만 남았습니다.');
    if(!advance(45))return;
  }
}else{
  const c=S.caves[S.curCave],key=S.caveLevel+'-'+node;
  if(c.broken[key])return notice('이미 채굴한 광맥입니다.');
  const gross=Math.round((score*10+3+random()*18)*c.rich*(own('shovel')?1.2:1));
  const value=Life.shared(S)?Math.max(1,Math.floor(gross*0.75)):gross;
  const result=transact({op:'gather',kind:'ore',grade:'광석',value},s=>{
    const mine=s.caves[s.curCave];mine.broken[key]=true;mine.ore++;
    s.energy=cap(s.energy-9,0,100);
  });
  if(!result)return;
  if(!hasClue(1)&&S.caves.filter(v=>v.ore>=1).length>=2)addClue(1,'낡은 갱도에서 광부의 기록을 찾아냈습니다.');
  if(S.curCave===S.special&&S.caveLevel===2&&score>=2&&!S.frontier){scene='treasure';refreshScene();log('땅속 깊이 전설의 황금빛 균열이 드러났습니다.');}
  tone(1280,.19,'triangle',.065);
  notice('광석 $'+value+(Life.shared(S)?' · 동료 몫 $'+(gross-value):'')+' · '+result);
}
updateHUD();save();
}
function spawnDanger(){if(scene!=='world'||S.gameOver||S.victory)return;let roll=random(),kind=roll<.40?'snake':roll<.81?'bandit':'scorpion';S.combat={kind,hp:kind==='bandit'?3:2,shots:0,clock:0,foeX:850};scene='combat';log(kind==='snake'?'독사와 마주쳤습니다!':kind==='bandit'?'황야의 무법자가 길을 막았습니다!':'돌 틈 사이에서 전갈이 튀어나왔습니다!');refreshScene();tone(160,.3,'sawtooth');}
function shoot(){if(scene!=='combat'||!S.combat)return;if(!own('revolver')||S.ammo<=0){notice('권총 또는 탄약이 없습니다! 도망치거나 짐을 지키세요.');return;}if(!spend('ammo','fire'))return;let c=S.combat;let hit=Math.abs(c.foeX-835)<130||random()<.32;burst(470,390,10,'#ffe4a2');tone(160,.16,'sawtooth');if(hit){c.hp--;log('총탄이 적중했습니다.');if(c.hp<=0){if(c.kind==='bandit'){S.bounty++;S.cash+=10;log('무법자를 제압했습니다. 보안관에게서 현상금을 받을 수 있습니다.');if(S.bounty>=2)addClue(3,'수배범 주머니에서 금광 관련 쪽지를 발견했습니다.');}else log('위험한 생물을 물리쳤습니다.');S.combat=null;scene='world';refreshScene();notice('위협에서 벗어났습니다.');save();return;}}else notice('총알이 빗나갔습니다!');if(!advance(5))return;}
function runAway(){if(scene!=='combat')return;let k=S.combat.kind;if(k==='bandit'){let loss=Math.ceil(S.cash*.23);S.cash-=loss;log(`도주에 성공했지만 무법자에게 $${loss}를 빼앗겼습니다.`);notice(`도주 완료 · 현금 -$${loss}`);}else if(k==='scorpion'){S.health=cap(S.health-5,0,100);notice('전갈에게서 급히 멀어졌습니다.');}else notice('독사를 피해 달아났습니다.');S.combat=null;scene='world';if(!advance(20))return;refreshScene();save();}
function combatTick(dt){if(!S?.combat)return;let c=S.combat;c.clock+=dt;c.foeX=835+Math.sin(c.clock*2.2)*280;if(c.clock>3.6){c.clock=0;let harm=c.kind==='bandit'?15:8;S.health=cap(S.health-harm,0,100);if(c.kind==='snake'&&random()<.55)S.flags.poison=true;log(c.kind==='bandit'?'무법자의 공격을 받았습니다.':'독이 든 공격을 간신히 피했습니다.');tone(90,.23,'square');notice(`공격 피해 -${harm} HP`);if(S.health<=0)endGame(false,'황야의 위협을 이겨내지 못했습니다.');}}
function endGame(win,reason){if(S.gameOver||S.victory||(win&&(!S.found||S.flags.claimed)))return;S.gameOver=!win;S.victory=!!win;scene='ending';closeModal();if(win){S.flags.claimed=true;S.cash+=1500;log('전설의 금광 소유권이 골드필드의 장부에 공식 등록되었습니다!');tone(970,.6,'triangle');}else log('모험 종료: '+reason);refreshScene();save();openModal(win?`<h2 class="win-title">✦ THE LOST DUTCHMAN MINE ✦</h2><p class="lead">축하합니다! 잃힌 네덜란드인의 금광을 찾아 금광 채광권을 등록했습니다.</p><p>대담한 모험가의 이름은 골드필드에 오래도록 전해질 것입니다. 발견한 갱도 ${S.caves.filter(c=>c.visited).length}개 · 채굴한 금 가치 $${nf(S.cash)} · ${S.day}일 동안 이어진 탐험</p><div class="choices"><button class="btn btn-gold" data-act="continue">황야로 돌아가기</button><button class="btn" data-act="new">새 게임</button></div>`:`<h2>🌒 서부의 황야</h2><p class="lead">${safe(reason)}</p><p>다음 모험에서는 물과 식량, 성냥과 장비를 충분히 챙기세요.</p><div class="choices"><button class="btn btn-gold" data-act="new">다시 시작하기</button></div>`,a=>{if(a==='new')newGame();if(a==='continue')continueAdventure();});}
function continueAdventure(){if(!S.victory)return;closeModal();S.victory=false;enterTown();}
// Classic five-card draw poker — actual 52-card deck, one draw, hand ranks and betting.
const SUIT=['♠','♥','♦','♣'],RANK=['2','3','4','5','6','7','8','9','10','J','Q','K','A'];
function pokerRank(cards){let values=cards.map(c=>c.v).sort((a,b)=>b-a),counts={};values.forEach(v=>counts[v]=(counts[v]||0)+1);let pairs=Object.keys(counts).map(Number).sort((a,b)=>(counts[b]-counts[a])||(b-a));let flush=cards.every(c=>c.s===cards[0].s),uni=[...new Set(values)].sort((a,b)=>b-a),straight=uni.length===5&&(uni[0]-uni[4]===4||uni.join(',')==='14,5,4,3,2');let straightHigh=uni.join(',')==='14,5,4,3,2'?5:uni[0],k=0;
if(straight&&flush)k=8;else if(counts[pairs[0]]===4)k=7;else if(counts[pairs[0]]===3&&counts[pairs[1]]===2)k=6;else if(flush)k=5;else if(straight)k=4;else if(counts[pairs[0]]===3)k=3;else if(counts[pairs[0]]===2&&counts[pairs[1]]===2)k=2;else if(counts[pairs[0]]===2)k=1;
let kicker=(k===4||k===8)?[straightHigh]:pairs.flatMap(v=>Array(counts[v]).fill(v));return {level:k,kicker,name:['하이 카드','원 페어','투 페어','트리플','스트레이트','플러시','풀하우스','포카드','스트레이트 플러시'][k]};}
function pokerCompare(a,b){let ra=pokerRank(a),rb=pokerRank(b);if(ra.level!==rb.level)return Math.sign(ra.level-rb.level);for(let i=0;i<Math.max(ra.kicker.length,rb.kicker.length);i++)if((ra.kicker[i]||0)!==(rb.kicker[i]||0))return Math.sign((ra.kicker[i]||0)-(rb.kicker[i]||0));return 0;}
let pokerHand=null;
function startPoker(){if(Life.hours(S,'saloon'))return showFacility('saloon');if(S.cash<10)return notice('참가비 $10이 부족합니다.');if(S.poker.danCash<=0&&!hasClue(0)){addClue(0,'대퍼 댄이 잃은 돈 대신 낡은 지도 조각을 내놓았습니다.');S.poker.danCash=80;}S.cash-=10;S.poker.danCash=Math.max(0,S.poker.danCash-10);let deck=[];for(let s=0;s<4;s++)for(let v=2;v<=14;v++)deck.push({s,v});for(let i=deck.length-1;i>0;i--){let j=Math.floor(random()*(i+1));[deck[i],deck[j]]=[deck[j],deck[i]];}pokerHand={deck,me:deck.splice(0,5),dan:deck.splice(0,5),discard:new Set(),pot:20,stage:'draw',roundBet:0};if(!advance(18))return;renderPoker();}
function cardsHtml(cards,selectable=false){return `<div class="card-hand">${cards.map((c,i)=>`<button class="poker-card ${c.s===1||c.s===2?'red':''} ${selectable&&pokerHand.discard.has(i)?'selected':''}" ${selectable?`data-act="toggle" data-arg="${i}"`:'disabled'}><b>${RANK[c.v-2]}</b><span>${SUIT[c.s]}</span><small>${RANK[c.v-2]}</small></button>`).join('')}</div>`;}
function renderPoker(){let p=pokerHand;if(!p)return;let actions=p.stage==='draw'?`<p>교환할 카드 최대 4장을 선택하세요. 선택된 카드는 위로 들립니다.</p><div class="choices"><button class="btn btn-gold" data-act="draw">카드 교환 (${p.discard.size}장)</button><button class="btn" data-act="fold">포기</button></div>`:`<p>현재 패: <b>${pokerRank(p.me).name}</b> · 추가 베팅으로 승부를 걸거나 바로 패를 공개하세요.</p><div class="choices"><button class="btn btn-gold" data-act="bet">$10 베팅 후 승부</button><button class="btn" data-act="check">체크 · 바로 공개</button><button class="btn" data-act="fold">폴드</button></div>`;
openModal(`<h2>♠ 대퍼 댄과의 드로 포커</h2><p class="lead">“자네, 금광을 찾으려면 운이 필요할 걸세.”</p><div class="note">팟 $${p.pot} · 당신의 현금 $${S.cash} · 대퍼 댄의 남은 칩 $${S.poker.danCash}</div><h3>나의 카드 ${p.stage==='draw'?'· 교환할 카드를 클릭':''}</h3>${cardsHtml(p.me,p.stage==='draw')}${actions}`,
(a,b)=>{if(a==='toggle'){let i=Number(b);if(p.discard.has(i))p.discard.delete(i);else if(p.discard.size<4)p.discard.add(i);else notice('최대 4장만 교환할 수 있습니다.');renderPoker();}if(a==='draw'){p.discard.forEach(i=>{p.me[i]=p.deck.pop();});p.discard.clear();let dc=pokerRank(p.dan);let swap=dc.level<2?3:dc.level===2?1:0;for(let i=0;i<swap;i++)p.dan[i]=p.deck.pop();p.stage='bet';renderPoker();}if(a==='check'||a==='bet'){if(a==='bet'){if(S.cash<10)return notice('추가 베팅할 돈이 없습니다.');S.cash-=10;p.pot+=10;p.roundBet=10;S.poker.danCash=Math.max(0,S.poker.danCash-10);p.pot+=10;}finishPoker();}if(a==='fold'){S.poker.losses++;log('대퍼 댄에게 판돈 $10을 잃고 포커를 접었습니다.');pokerHand=null;showFacility('saloon');}});}
function finishPoker(){let p=pokerHand;let cmp=pokerCompare(p.me,p.dan),won=cmp>0;if(won){S.cash+=p.pot;S.poker.wins++;log(`드로 포커 승리! ${pokerRank(p.me).name} · $${p.pot} 획득.`);tone(850,.24,'triangle');}else if(cmp===0){S.cash+=Math.floor(p.pot/2);S.poker.danCash+=Math.ceil(p.pot/2);log('포커 무승부.');}else{S.poker.danCash+=p.pot;S.poker.losses++;log(`드로 포커 패배. 댄의 ${pokerRank(p.dan).name}이 이겼습니다.`);tone(240,.15);}
if(!hasClue(0)&&(S.poker.wins>=2||S.poker.danCash<10))addClue(0,'대퍼 댄이 빚을 대신해 전설의 지도 조각을 꺼냈습니다.');let html=`<h2>${won?'✦ 포커 승리!':cmp===0?'♧ 무승부':'♠ 이번 승부는 패배'}</h2><p>나의 패: <b>${pokerRank(p.me).name}</b></p>${cardsHtml(p.me)}<p>대퍼 댄의 패: <b>${pokerRank(p.dan).name}</b></p>${cardsHtml(p.dan)}<div class="note">현재 현금 $${nf(S.cash)} · 대퍼 댄의 잔액 $${nf(S.poker.danCash)}</div><div class="choices"><button class="btn btn-gold" data-act="again">다시 한 판</button><button class="btn" data-act="quit">살롱으로 돌아가기</button></div>`;pokerHand=null;openModal(html,a=>{if(a==='again')startPoker();if(a==='quit')showFacility('saloon');});save();}
// Drawing helpers and procedural environment graphics.
function rr(x,y,w,h,r=8){ctx.beginPath();ctx.roundRect(x,y,w,h,r);}
function pill(x, y, text, active = false) {
  ctx.save();
  ctx.font = 'bold 16px Malgun Gothic, sans-serif';
  let w = ctx.measureText(text).width + 30;
  if (
    (scene === 'cave' && !camera.fits(x, w)) ||
    (scene === 'world' && !camera.fits(W / 2 + (x - S.x) * zoom, w * zoom))
  ) {
    ctx.restore();
    return;
  }
  ctx.fillStyle = active ? '#e9bf73ed' : '#161008de';
  ctx.strokeStyle = active ? '#fff2b7' : '#ba9047b0';
  ctx.lineWidth = 2;
  rr(x - w / 2, y - 20, w, 31, 7);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = active ? '#38200c' : '#ffe3aa';
  ctx.textAlign = 'center';
  ctx.fillText(text, x, y + 1);
  ctx.restore();
}
function text(x, y, string, size = 17, color = '#ffe2a0', align = 'center', font = 'bold') {
  ctx.save();
  ctx.font = `${font} ${size}px Malgun Gothic,system-ui,sans-serif`;
  ctx.textAlign = align;
  ctx.shadowColor = '#000b';
  ctx.shadowBlur = 7;
  ctx.fillStyle = color;
  ctx.fillText(String(string), x, y);
  ctx.restore();
}
function sprite(sheet, row, phase, x, y, w = 110, h = 139, flip = false) {
  let im = imgs[sheet];
  if (!im?.complete || !im.naturalWidth) {
    ctx.fillStyle = '#dca861';
    ctx.fillRect(x - 20, y - 80, 40, 80);
    return;
  }
  let f = ((Math.floor(phase) % 8) + 8) % 8;
  ctx.save();
  if (flip) {
    ctx.translate(x, 0);
    ctx.scale(-1, 1);
    x = 0;
  }
  ctx.drawImage(im, 256 * f, 320 * row, 256, 320, x - w / 2, y - h, w, h);
  ctx.restore();
}
function starfield(amt = 80) {
  for (let i = 0; i < amt; i++) {
    let x = hash(i, 17, S?.seed || 12) * 1280,
      y = hash(i, 88, S?.seed || 12) * 510;
    ctx.fillStyle = `rgba(255,235,193,${0.25 + hash(i, 91) * 0.7})`;
    ctx.fillRect(x, y, 1 + hash(i, 42) * 2, 1 + hash(i, 29));
  }
}
function dust(dt) {
  if (!S) return;
  if (Math.random() < dt * 19) {
    particles.push({
      x: rnd(0, W),
      y: rnd(260, H),
      vx: rnd(-32, -9),
      vy: rnd(-10, 1),
      life: rnd(1.8, 4),
      max: 4,
      color: '#f4d08c',
      size: rnd(0.8, 3),
    });
  }
}
function burst(x, y, n, col) {
  for (let i = 0; i < n; i++)
    particles.push({
      x,
      y,
      vx: rnd(-160, 160),
      vy: rnd(-180, -28),
      life: rnd(0.4, 1.25),
      max: 1.3,
      color: col,
      size: rnd(2, 6),
    });
}
function drawParticles(dt) {
  particles = particles.filter((a) => a.life > 0);
  for (const p of particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += dt * 28;
    ctx.globalAlpha = cap(p.life / p.max, 0, 1) * 0.7;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}
function drawDesertPlant(x, y, scale, seed) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  let c = seed > 0.55 ? '#42664a' : '#516344';
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#1d382e';
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.moveTo(0, 2);
  ctx.lineTo(0, -60);
  ctx.stroke();
  ctx.strokeStyle = c;
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -65);
  ctx.stroke();
  ctx.strokeStyle = '#324d32';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(0, -25);
  ctx.quadraticCurveTo(-25, -10, -25, -46);
  ctx.moveTo(0, -32);
  ctx.quadraticCurveTo(23, -15, 23, -53);
  ctx.stroke();
  ctx.strokeStyle = '#639068';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-2, 0);
  ctx.lineTo(-2, -60);
  ctx.stroke();
  ctx.restore();
}
function drawRock(x,y,scale,alpha=1){ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);ctx.globalAlpha=alpha;ctx.fillStyle='#35221855';ctx.beginPath();ctx.ellipse(0,3,30,12,0,0,7);ctx.fill();let gr=ctx.createLinearGradient(-22,-36,24,8);gr.addColorStop(0,'#e6a16a');gr.addColorStop(.5,'#a66a48');gr.addColorStop(1,'#663f32');ctx.fillStyle=gr;ctx.strokeStyle='#6b4536';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-28,0);ctx.lineTo(-19,-27);ctx.lineTo(-3,-35);ctx.lineTo(19,-20);ctx.lineTo(29,-1);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();}
function drawRiverWaves(ybase=585){let tt=t*.8;for(let i=0;i<58;i++){let x=hash(i,6)*W,y=ybase+hash(i,7)*170;ctx.strokeStyle=`rgba(196,236,237,${.2+.2*Math.sin(tt+i)})`;ctx.lineWidth=2+hash(i,12)*3;ctx.beginPath();ctx.moveTo(x+(tt*22+i*3)%26,y);ctx.quadraticCurveTo(x+14,y-4,x+37,y);ctx.stroke();}}
function nightFilter(){if(!S||scene==='ending')return;let hour=S.minute/60,shade=hour>=20||hour<5?.65:hour>=18?cap((hour-18)/2*.65,0,.65):hour<7?cap((7-hour)/2*.55,0,.55):0;if(shade>0&&shade<.65){ctx.fillStyle='rgba(247,106,21,'+(Math.sin(shade/.65*Math.PI)*.26)+')';ctx.fillRect(0,0,W,H)}if(shade){ctx.fillStyle=`rgba(8,17,39,${shade})`;ctx.fillRect(0,0,W,H);if(shade>.42){ctx.globalAlpha=(shade-.36)*2;starfield(82);ctx.globalAlpha=1;}}}
// Art is anchored to feet. Pack overlays follow the same bounce as the shoulder blades.
let reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  lifting = 0,
  liftBag = null,
  lastWind = -10;
const rooms = ['store', 'bank', 'assay', 'doctor'];
function actor(row, frame, x, y, w, flip = false) {
  const a = imgs.actors;
  if (!a?.naturalWidth) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(((flip ? -1 : 1) * w) / 256, w / 256);
  ctx.drawImage(a, 256 * (Math.floor(frame) % 8), 200 * row, 256, 200, -128, -190, 256, 200);
  ctx.restore();
}
function cast(x, y, w) {
  const angle = (S.minute - 720) / 720;
  ctx.save();
  ctx.fillStyle = '#32191a50';
  ctx.beginPath();
  ctx.ellipse(
    x - angle * w * 0.55,
    y,
    w * (0.4 + Math.abs(angle) * 0.65),
    w * 0.1,
    angle * 0.19,
    0,
    7,
  );
  ctx.fill();
  ctx.restore();
}
function mule(b, x, y, w, moving, flip = false) {
  const graze = !moving && !reduced && t % 8 > 5;
  const frame = moving ? Math.floor(stride) % 8 : graze ? (((t % 8) - 5) * 8) / 3 : t * 2;
  const load = Cargo.weight(b);
  cast(x, y, w * 0.75);
  actor(moving ? 0 : graze ? 2 : 1, frame, x, y, w, flip);
  const bob = moving ? (3 * Math.sin((frame * Math.PI) / 4) ** 2 * w) / 256 : 0;
  actor(3, load === 0 ? 0 : load <= b.limit / 2 ? 1 : 2, x, y - bob, w, flip);
}
function porter(x, y, w) {
  const bag = S.cargo.bags.find((b) => b.id === liftBag);
  if (lifting <= 0 || !bag) return false;
  const flip = x > W - 220;
  mule(bag, x + (flip ? -1 : 1) * w * 0.49, y - 8, w * 1.15, false, flip);
  actor(5, (1.6 - lifting) * 5, x, y, w, flip);
  return true;
}
function drawTown() {
  img('goldfield', 0, 0, W, H);
  const night = S.minute > 1080 || S.minute < 360;
  if (!night)
    for (let i = 0; i < 4; i++) {
      const x = 220 + i * 274 + Math.sin(t * 0.37 + i) * 60;
      cast(x, 499, 60);
      sprite('npc-sprites', i, t * 2.3 + i, x, 503, 74, 93, Math.cos(t * 0.37 + i) < 0);
    }
  const moving = ['arrowleft', 'arrowright', 'a', 'd'].some((k) => keys.has(k)) || !!target;
  cast(S.townX, 618, 135);
  if (!porter(S.townX, 618, 236))
    sprite(
      'prospector-sprites',
      moving ? 0 : 1,
      moving ? t * 9 : t * 1.8,
      S.townX,
      628,
      143,
      181,
      S.walkFacing === -1,
    );
  nightFilter();
  for (const f of FACS) {
    const near = Math.abs(S.townX - f.x) < 73;
    if (night) {
      const light = ctx.createRadialGradient(f.x, 377, 2, f.x, 377, 62);
      light.addColorStop(0, '#ffe189ac');
      light.addColorStop(1, '#ffab4300');
      ctx.fillStyle = light;
      ctx.fillRect(f.x - 62, 315, 124, 124);
    }
    if (camera.fits(f.x, 95)) pill(f.x, f.y, f.label, near);
  }
}
function drawInterior() {
  const n = rooms.indexOf(S.facility),
    a = imgs.rooms;
  if (n >= 0 && a?.naturalWidth) {
    ctx.drawImage(a, (n % 2) * 832 + 5, Math.floor(n / 2) * 468 + 5, 822, 458, 0, 0, W, H);
  } else img(S.facility === 'saloon' ? 'saloon-painting' : 'goldfield', 0, 0, W, H);
  const x = n === 2 ? 824 : 390;
  cast(x, 650, 165);
  if (!porter(x, 650, 275)) sprite('prospector-sprites', 1, t * 1.5, x, 662, 184, 230);
  const dusk = S.minute < 360 || S.minute > 1140;
  if (dusk) {
    ctx.fillStyle = '#38150733';
    ctx.fillRect(0, 0, W, H);
  }
}
function atmosphere() {
  if (reduced || !S) return;
  if (!['town', 'world', 'outpost', 'river'].includes(scene)) return;
  if (S.flags.heatWave) {
    ctx.fillStyle = '#efa35524';
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.strokeStyle = '#ffdf9f52';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 38; i++) {
      const x = ((hash(i, 1) * 1600 + t * (155 + hash(i, 2) * 100)) % 1600) - 200;
      const y = 234 + hash(i, 3) * 480 + Math.sin(i + t) * 9;
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 45, y - 7, x + 86, y - 9);
    }
    ctx.stroke();
    ctx.restore();
  }
}
function wind() {
  if (!soundOn || !audioCtx || t - lastWind < 5) return;
  lastWind = t;
  const a = audioCtx,
    d = a.createBuffer(1, a.sampleRate * 2, a.sampleRate),
    v = d.getChannelData(0);
  let z = 0;
  for (let i = 0; i < v.length; i++) {
    z = z * 0.965 + (Math.random() - 0.5) * 0.035;
    v[i] = z * Math.sin((i * Math.PI) / v.length) ** 2 * 0.5;
  }
  const source = a.createBufferSource();
  source.buffer = d;
  source.connect(a.destination);
  source.start();
}
// Cache visible 480 m ground chunks and a one-chunk margin. Static paint
// extends past the camera so edges don't cut trees and rocks during travel.
let groundKey = '',
  ground;
// Paint in world coordinates so entering a neighbouring chunk preserves texture alignment.
function regionGround(g, x0, y0, width, height) {
  if (x0 + width < 920) return;
  g.save();
  const tone = g.createLinearGradient(890, 0, 1990, 0);
  tone.addColorStop(0, '#d6532400');
  tone.addColorStop(0.14, '#cc482569');
  tone.addColorStop(0.76, '#b03f2477');
  tone.addColorStop(1, '#fff7e6da');
  g.fillStyle = tone;
  g.fillRect(890, y0, Math.max(0, x0 + width - 890), height);
  g.beginPath();
  g.moveTo(960, y0);
  for (let x = 960; x <= x0 + width + 90; x += 50) g.lineTo(x, riverY(x));
  g.lineTo(x0 + width + 90, y0);
  g.closePath();
  g.fillStyle = '#5d5366ab';
  g.fill();
  g.lineWidth = 2;
  g.strokeStyle = '#bc917484';
  for (let j = Math.floor(y0 / 44); j <= (y0 + height) / 44 + 1; j++) {
    for (let i = Math.max(26, Math.floor(x0 / 73)); i < (x0 + width) / 73 + 1; i++) {
      const x = 73 * i + (j % 2) * 36,
        y = 44 * j;
      if (y < riverY(x) + 61) continue;
      g.beginPath();
      for (let a = 0; a < 6; a++) {
        const angle = (Math.PI * (a + 0.5)) / 3;
        g.lineTo(
          x + Math.cos(angle) * (40 + hash(i + a, j) * 5),
          y + Math.sin(angle) * (28 + hash(j, a) * 4),
        );
      }
      g.closePath();
      g.fillStyle = 'rgba(255,255,252,' + hash(i, j) * 0.36 + ')';
      g.fill();
      g.stroke();
    }
  }
  g.restore();
}
function groundLayer(left, top) {
  const size = 480,
    cx = Math.floor(left / size),
    cy = Math.floor(top / size);
  const x0 = cx * size - 140,
    y0 = cy * size - 140;
  const key = [
    S.seed,
    cx,
    cy,
    Willow.high(S.day),
    imgs.butte.naturalWidth,
    imgs.landmarks.naturalWidth,
    imgs.overhead.naturalWidth,
  ].join('/');
  if (groundKey !== key) {
    groundKey = key;
    ground = document.createElement('canvas');
    ground.width = 4 * size + 32;
    ground.height = 3 * size + 32;
    const g = ground.getContext('2d');
    g.translate(-x0, -y0);
    g.fillStyle = '#d0985d';
    g.fillRect(x0, y0, ground.width, ground.height);
    if (imgs.overhead.naturalWidth) g.drawImage(imgs.overhead, 0, 0);
    regionGround(g,x0,y0,ground.width,ground.height);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    const stroke = (v, w, pts) => {
      g.lineWidth = w;
      g.strokeStyle = v;
      g.beginPath();
      for (const [x, y] of pts) g.lineTo(x, y);
      g.stroke();
    };
    const roads = [
      [
        [380, 1540],
        [380, 650],
      ],
      [
        [380, 1080],
        [740, 1080],
        [740, 440],
      ],
    ];
    for (const pts of roads) {
      stroke('#9a572b55', 53, pts);
      stroke('#f4ca8d', 45, pts);
      stroke('#e9ad70', 30, pts);
      stroke('#f1c084', 23, pts);
    }
    for (const [x, y, w, h] of Willow.cliffs) {
      g.fillStyle = '#6c32144d';
      g.beginPath();
      g.ellipse(x + 10, y + 16, w, h * 0.94, 0, 0, 7);
      g.fill();
      if (imgs.butte.naturalWidth)
        g.drawImage(imgs.butte, x - w * 1.26, y - h * 1.26, w * 2.52, h * 2.46);
    }
    const pts = [];
    for (let x = x0 - 150; x < x0 + ground.width + 160; x += 8) pts.push([x, riverY(x)]);
    for (const [col, w] of [
      ['#76824c', 166],
      ['#bec075', 153],
      ['#ffe0a0', 138],
      ['#49968a', 118],
      ['#84cfb4', 103],
      ['#238f91', 90],
      ['#177b84', 55],
    ])
      stroke(col, w, pts);
    if (!Willow.high(S.day)) {
      stroke('#bfcd9866', 60, [
        [380, 702],
        [380, 838],
      ]);
      for (let j = 0; j < 12; j++) {
        const x = 362 + hash(j, 43) * 36,
          y = 713 + j * 11;
        stroke('#486451', 8, [
          [x, y],
          [x + 9, y],
        ]);
        stroke('#dfc68d', 5, [
          [x, y - 3],
          [x + 8, y - 3],
        ]);
      }
    }
    for (let j = 0; j < 17; j++) {
      const y = 603 + j * 10;
      stroke('#543023', 12, [
        [712, y],
        [768, y],
      ]);
      stroke(j % 3 ? '#c18448' : '#d79d54', 8, [
        [712, y - 2],
        [768, y - 2],
      ]);
    }
    for (const x of [712, 768]) {
      stroke('#572c18', 6, [
        [x, 593],
        [x, 762],
      ]);
      for (let j = 0; j < 5; j++)
        stroke('#f8d38a', 7, [
          [x, 593 + j * 42],
          [x, 596 + j * 42],
        ]);
    }
    const atlas = imgs.landmarks;
    if (atlas.naturalWidth) {
      function stamp(i, x, y, w, h) {
        if (x < x0 - w || x > x0 + ground.width + w || y < y0 || y > y0 + ground.height + h) return;
        g.drawImage(
          atlas,
          (i % 2) * 627,
          i > 1 ? 617 : 0,
          624,
          i > 1 ? 631 : 606,
          x - w / 2,
          y - h,
          w,
          h,
        );
      }
      for (let i = 0; i < 32; i++) {
        const x = 65 + i * 89;
        if (Math.abs(x - 380) < 90 || Math.abs(x - 740) < 90 || Math.abs(x - 540) < 56) continue;
        const y = riverY(x) + (i % 3 ? -92 : 113);
        stamp(3, x, y, 94, 105);
      }
      stamp(0, 380, 1460, 298, 205);
      stamp(1, 740, 457, 193, 174);
      stamp(2, 446, 1082, 118, 98);
    }
  }
  ctx.drawImage(ground, x0, y0);
}
function drawParty() {
  const moving = keys.size || target;
  let index = 0;
  for (const b of S.cargo.bags) {
    if (b.type !== 'mule' || (b.place && b.place.area !== 'world')) continue;
    if (!b.place) index++;
    const p = b.place ||
      trail[Math.min(index * 10, trail.length - 1)] || { x: S.x - 55 * index, y: S.y + 24 };
    const x = p.x,
      y = p.y;
    if (!b.place && Math.hypot(x-S.x,y-S.y)<34) continue;
    if (lifting>0 && liftBag===b.id)continue;
    mule(b,x,y,116,!b.place&&moving,x>S.x);
    pill(x, y + 22, b.name + ' · ' + Cargo.format(Cargo.weight(b)) + '/18');
  }
  ctx.save();
  ctx.fillStyle = '#41221a65';
  ctx.beginPath();
  ctx.ellipse(S.x + 13, S.y, 36, 10, -0.12, 0, 7);
  ctx.fill();
  if (!porter(S.x,S.y,116) && imgs['trail-walk'].naturalWidth)
    ctx.drawImage(
      imgs['trail-walk'],
      (moving ? Math.floor(stride) % 8 : 0) * 128,
      direction * 160,
      128,
      160,
      S.x - 35,
      S.y - 82,
      70,
      88,
    );
  ctx.restore();
}
function drawWorld() {
  ctx.fillStyle = '#c99459';
  ctx.fillRect(0, 0, W, H);
  let offX = S.x - W / (2 * zoom),
    offY = S.y - H / (2 * zoom);
  ctx.save();
  ctx.scale(zoom, zoom);
  ctx.translate(-offX, -offY);
  groundLayer(offX, offY);
  const x0 = Math.floor((offX - 100) / 92),
    x1 = Math.ceil((offX + W / zoom + 100) / 92),
    y0 = Math.floor((offY - 100) / 88),
    y1 = Math.ceil((offY + H / zoom + 100) / 88);
  for (let gx = x0 - 1; gx <= x1 + 1; gx++) {
    for (let u = 0; u < (reduced?0:6); u++) {
      let x = gx * 100 + u * 17 + Math.sin(t * 0.9 + gx + u) * 5,
        y = riverY(x) + ((u % 3) - 1) * 24;
      ctx.strokeStyle = 'rgba(180,232,219,.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 14, y + 1);
      ctx.stroke();
    }
  }
  for (let gx = x0; gx <= x1; gx++)
    for (let gy = y0; gy <= y1; gy++) {
      let x = gx * 92 + hash(gx + 3, gy, S.seed) * 60,
        y = gy * 88 + hash(gx, gy + 5, S.seed) * 45;
      let rrn = hash(gx, gy, S.seed);
      if (!onRiver(x, y) && Willow.terrain(x, y, S.day) === 'sand' && x < 1830) {
        if (rrn > 0.82 && x > 1100) drawRock(x, y, 0.62 + rrn * 0.8, 0.95);
        else if (rrn < 0.16) drawDesertPlant(x, y, 0.34 + rrn * 3, rrn);
        else if (rrn > 0.65) {
          ctx.fillStyle = '#344c35ba';
          ctx.beginPath();
          ctx.ellipse(x, y, 7, 4, rrn * 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  // mountain mesas cluster in eastern part
  for (let i = 0; i < 85; i++) {
    let x = 1320 + hash(i, 18, S.seed) * 1480,
      y = 50 + hash(i, 38, S.seed) * 1830;
    if (x < offX - 80 || x > offX + W / zoom + 80 || y < offY - 100 || y > offY + H / zoom + 80)
      continue;
    if (x < 1830 || y < riverY(x)) drawRock(x, y, 1.35 + hash(i, 23, S.seed) * 1.9, 0.6);
  }
  // Cave entrances and world-space location markers
  for (let cave of S.caves) {
    let dx = cave.x,
      dy = cave.y;
    if (dx < offX - 95 || dx > offX + W / zoom + 95 || dy < offY - 95 || dy > offY + H / zoom + 95)
      continue;
    drawRock(dx, dy, 1.46);
    ctx.fillStyle = '#20160f';
    ctx.beginPath();
    ctx.ellipse(dx, dy - 7, 20, 17, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#cda169';
    ctx.strokeStyle = '#e8be7b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(dx + 36, dy - 38, 8, 0, Math.PI * 2);
    ctx.stroke();
    if (cave.visited || d2(S.x, S.y, dx, dy) < 220) {
      pill(
        dx,
        dy - 56,
        cave.visited
          ? `#${cave.id + 1} · ${Frontier.layout(S, cave.id, 0, false).name}형`
          : '어두운 동굴',
        d2(S.x, S.y, dx, dy) < 90,
      );
    }
  }
  for (const p of trailSites) {
    if (p.region >= 2) {
      if (Math.abs(p.x - S.x) > 690 || Math.abs(p.y - S.y) > 470) continue;
      ctx.fillStyle = '#50291a';
      ctx.fillRect(p.x - 4, p.y - 58, 8, 60);
      ctx.fillStyle = ['#b54328', '#277171', '#343a62'][p.region - 2];
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 56);
      ctx.lineTo(p.x + 41, p.y - 43);
      ctx.lineTo(p.x, p.y - 28);
      ctx.fill();
    }
    const label = p.id === 2 && Willow.high(S.day) ? '버들 여울 · 폐쇄' : p.name;
    pill(
      p.x + (p.id === 1 ? 58 : 0),
      p.y - ([206, 109, 3, 178, 177, 23][p.id] ?? 72),
      label,
      d2(S.x, S.y, p.x, p.y) < 70,
    );
  }
  if(!reduced){
    ctx.save();
    for(let i=3;i<trail.length;i+=4){
      const p=trail[i];
      if(t-p.time>5||onRiver(p.x,p.y))continue;
      ctx.fillStyle='rgba(87,50,26,'+(.26*(1-(t-p.time)/5))+')';
      ctx.beginPath();ctx.ellipse(p.x+(i%8===3?4:-4),p.y,3,6,p.angle,0,7);ctx.fill()
    }
    ctx.restore()
  }
  drawParty();
  ctx.restore();
  ctx.fillStyle = '#29170b40';
  ctx.fillRect(0, H - 68, W, 68);
  if (nearTown()) text(640, 686, 'E · 골드필드로 들어가기', 17);
  else if (onRiver(S.x, S.y)) text(640, 686, 'E · 강가에서 사금 채취 / 낚시', 17);
  else if (nearCave() >= 0) text(640, 686, 'E · 오래된 광산 조사', 17);
  nightFilter();
}
function drawRiver() {
  img('willow', 0, 0, W, H, 0.96);
  // Translucent, flowing bank water is rendered over the actual painting, not an opaque canvas block.
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(318, 364);
  ctx.lineTo(1280, 364);
  ctx.lineTo(1280, 670);
  ctx.lineTo(915, 670);
  ctx.lineTo(540, 478);
  ctx.closePath();
  ctx.clip();
  for (let i = 0; i < (reduced?0:62); i++) {
    const x = 300 + ((hash(i, 21) * W + t * (16 + hash(i, 1) * 18)) % 980),
      y = 368 + hash(i, 29) * 288;
    ctx.globalAlpha = 0.2 + 0.3 * Math.abs(Math.sin(t * 1.4 + i));
    ctx.strokeStyle = '#fff6c1';
    ctx.lineWidth = 1 + hash(i, 8) * 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 14, y - 3, x + 29, y + 1);
    ctx.stroke();
  }
  ctx.restore();
  ctx.save();
  let act = miniGame?.kind === 'pan' ? 3 : miniGame?.kind === 'fish' ? 4 : 1;
  ctx.save();
  ctx.fillStyle = '#070d164f';
  ctx.beginPath();
  ctx.ellipse(334, 592, 84, 16, 0, 0, 7);
  ctx.fill();
  ctx.restore();
  sprite('prospector-sprites', act, miniGame ? t * 10 : t * 2, 336, 604, 208, 260);
  ctx.restore();
  nightFilter();
  if (!reduced && (S.minute >= 1080 || S.minute < 360)) {
    for (let i = 0; i < 22; i++) {
      const x = hash(i, 30) * W + 12 * Math.sin(t + i),
        y = 360 + hash(i, 32) * 275 + 10 * Math.cos(t * 0.8 + i);
      ctx.fillStyle = 'rgba(255,230,120,' + (0.45 + 0.4 * Math.sin(t * 2 + i)) + ')';
      ctx.beginPath();
      ctx.arc(x, y, 2, 0, 7);
      ctx.fill();
    }
  }
}
function caveProps(g, c) {
  const parts = imgs['mine-parts'];
  function piece(id, x, y, w, h) {
    ctx.save();
    ctx.fillStyle = '#160d0a88';
    ctx.beginPath();
    ctx.ellipse(x, y - 2, w * 0.54, 10, 0, 0, 7);
    ctx.fill();
    if (parts?.naturalWidth)
      ctx.drawImage(parts, (id % 2) * 627, id > 1 ? 627 : 0, 627, 627, x - w / 2, y - h, w, h);
    else drawRock(x, y, 1.3);
    ctx.restore();
  }
  const fork = g.id === 1 && !g.side,
    deep = S.caveLevel === 2;
  const title = fork
    ? '안쪽 갈림길'
    : deep
      ? S.curCave === S.special
        ? '최심부 균열'
        : '지상 출구'
      : '아래층 사다리';
  if (fork || deep) {
    ctx.fillStyle = '#0b090bd6';
    ctx.fillRect(g.exit - 72, 411, 144, 156);
    piece(3, g.exit, 580, 202, 212);
    pill(g.exit, 342, title, Math.abs(S.caveX - g.exit) < 100);
  } else {
    piece(1, g.exit, 582, 327, 373);
    pill(g.exit, 194, title, Math.abs(S.caveX - g.exit) < 100);
  }
  const fixture=imgs.fixtures;
  if (fixture?.naturalWidth && (!g.gate || !Frontier.braced(S)) && !g.side) {
    const x=g.gate||((g.start+g.exit)/2+105*Math.sign(g.exit-g.start));
    const w=[90,120,155,134,168,178][g.id];
    ctx.drawImage(fixture,320*(g.id%3)+3,320*Math.floor(g.id/3)+3,314,314,x-w/2,580-w,w,w);
  }
  if (g.gate && !fork) {
    const safe = Frontier.braced(S);
    if (safe) piece(3, g.gate, 586, 182, 216);
    else if (g.id === 2) {
      ctx.fillStyle = '#114958bf';
      ctx.beginPath();
      ctx.ellipse(g.gate, 565, 97, 27, 0, 0, 7);
      ctx.fill();
      ctx.strokeStyle = '#76d5d7';
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.ellipse(g.gate, 565, 15 + ((i * 20 + t * 13) % 78), 4 + i * 4, 0, 0, Math.PI);
        ctx.stroke();
      }
    } else if (g.id === 3) {
      ctx.fillStyle = '#160f15';
      ctx.beginPath();
      ctx.ellipse(g.gate, 567, 76, 24, 0, 0, 7);
      ctx.fill();
      ctx.strokeStyle = '#be8647';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(g.gate, 0);
      ctx.lineTo(g.gate + Math.sin(t) * 9, 470);
      ctx.stroke();
    } else if(!fixture?.naturalWidth) piece(2,g.gate,606,134,170);
    pill(g.gate, 319, safe ? '✓ 보강됨' : g.hazard, Math.abs(S.caveX - g.gate) < 95);
  }
  for (const node of g.nodes) {
    const mined = c.broken[S.caveLevel + '-' + node];
    piece(mined ? 2 : 0, node, 576, 116, mined ? 72 : 116);
    if (!mined) {
      const glint = 1.8 + Math.sin(t * 2.6 + node) * 1.4;
      ctx.fillStyle = '#fffac7';
      ctx.beginPath();
      ctx.arc(node - 12, 515, glint, 0, 7);
      ctx.fill();
      pill(node, 440, '✦ 광맥', Math.abs(S.caveX - node) < 95);
    }
  }
}
function drawCave() {
  let c = S.caves[S.curCave];
  const g = minePlan(),
    atlas = imgs.shafts;
  if (S.frontier && atlas?.naturalWidth) {
    ctx.drawImage(atlas, (g.id % 2) * 627 + 4, Math.floor(g.id / 2) * 418 + 5, 619, 406, 0, 0, W, H);
  } else img('mine-painting', 0, 0, W, H, 0.97);
  let gr = ctx.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, '#100e1673');
  gr.addColorStop(0.7, '#261c1d7a');
  gr.addColorStop(1, '#302015b2');
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, W, H);
  // Side-scrolling cave rock silhouettes with etched stalactites.
  if (!S.frontier)
    for (let i = 0; i < 44; i++) {
      let x = i * 39,
        top = 35 + hash(i, 14, S.seed) * 62;
      ctx.fillStyle = '#46342d';
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 26, 0);
      ctx.lineTo(x + 18, top);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#6e4c37aa';
      ctx.fillRect(x, top * 0.6, 4, top * 0.32);
    }
  if (S.frontier && g.id === 2) {
    ctx.fillStyle = '#503525';
    ctx.fillRect(0, 541, W, 69);
    for (let i = 0; i < 43; i++) {
      ctx.fillStyle = ['#835635', '#65402b', '#915d37'][i % 3];
      ctx.fillRect(i * 31, 541, 29, 61);
      ctx.fillStyle = '#b47c4c';
      ctx.fillRect(i * 31, 541, 29, 4);
    }
  }
  if (S.frontier) {
    const floor = ctx.createLinearGradient(0, 522, 0, 720);
    floor.addColorStop(0, '#27181500');
    floor.addColorStop(1, '#190f0de0');
    ctx.fillStyle = floor;
    ctx.fillRect(0, 522, W, 198);
  } else {
    let caveG = ctx.createLinearGradient(0, 510, 0, 720);
    caveG.addColorStop(0, '#6d4c38');
    caveG.addColorStop(1, '#261b1a');
    ctx.fillStyle = caveG;
    ctx.beginPath();
    ctx.moveTo(0, 566);
    for (let i = 0; i < 26; i++) ctx.lineTo(i * 55, 561 + hash(i, 3, S.seed) * 45);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.fill();
  }
  // Lamp dynamic pool of light
  let lampX = S.caveX,
    lampY = 463,
    gl = ctx.createRadialGradient(lampX, lampY, 4, lampX, lampY, 310 + Math.sin(t * 4) * 14);
  gl.addColorStop(0, '#ffd77b83');
  gl.addColorStop(0.35, '#c4843688');
  gl.addColorStop(1, '#00000000');
  ctx.fillStyle = gl;
  ctx.fillRect(lampX - 340, 120, 690, 690);
  caveProps(g, c);
  if (S.caveLevel > 0) {
    for (let j = 0; j < 4; j++)
      sprite(
        'wildlife-sprites',
        2,
        t * 11 + j,
        180 + j * 276 + Math.sin(t + j) * 50,
        200 + Math.cos(t * 1.7 + j) * 45,
        84,
        105,
      );
  }
  let mode = miniGame?.kind === 'mine' ? 2 : keys.size || target ? 0 : 1;
  sprite(
    'prospector-sprites',
    mode,
    mode === 2 ? t * 11 : keys.size || target ? t * 8 : t * 2,
    S.caveX,
    590,
    165,
    206,
    S.walkFacing === -1,
  );
  text(65, 55, `지하 ${S.caveLevel + 1}층`, 19, '#ffdfa2', 'left');
  if (!own('lantern') || !own('matches')) {
    ctx.fillStyle = 'rgba(0,0,0,.48)';
    ctx.fillRect(0, 0, W, H);
    text(640, 300, '랜턴과 성냥이 없어 사방이 어둡습니다.', 20, '#fff1ba');
  }
}
function drawCombat(){img('desert',0,0,W,H);ctx.fillStyle='#270c0c55';ctx.fillRect(0,0,W,H);ctx.fillStyle='#21140999';ctx.fillRect(0,518,W,202);let c=S.combat;if(!c)return;sprite('prospector-sprites',5,t*10,285,619,235,293);if(c.kind==='bandit')sprite('npc-sprites',0,t*8,c.foeX,610,235,292,true);else if(c.kind==='snake')sprite('wildlife-sprites',1,t*10,c.foeX,610,230,288);else{cast(c.foeX,525,225);actor(4,t*9,c.foeX,534,288)}
text(640,113,c.kind==='bandit'?'무법자 습격!':c.kind==='snake'?'독사 주의!':'전갈 습격!',34,'#ffe6a7');text(640,153,`상대 체력 ${'◆'.repeat(c.hp)} · 탄약 ${S.ammo}발`,18);ctx.save();ctx.strokeStyle='#ffe3a9';ctx.lineWidth=3;ctx.beginPath();ctx.arc(835,360,37,0,2*Math.PI);ctx.moveTo(835,302);ctx.lineTo(835,335);ctx.moveTo(835,385);ctx.lineTo(835,421);ctx.moveTo(777,360);ctx.lineTo(811,360);ctx.moveTo(861,360);ctx.lineTo(895,360);ctx.stroke();ctx.restore();text(640,685,'움직이는 적이 조준선 가운데 오면 SPACE / 사격 버튼',16);}
function drawCamp(){img('camp-painting',0,0,W,H,.98);ctx.fillStyle='#0b0f2144';ctx.fillRect(0,0,W,H);starfield(99);drawRock(180,585,3.8);for(let i=0;i<12;i++){let x=700+Math.sin(t*2.7+i)*29,y=580-Math.abs(Math.sin(t*4+i*3))*120-10;ctx.fillStyle=i%2?'#ffdb63':'#eb7c32';ctx.beginPath();ctx.moveTo(x,y-30);ctx.lineTo(x-13,y+23);ctx.lineTo(x+12,y+23);ctx.fill();}ctx.fillStyle='#ffb44a55';ctx.beginPath();ctx.ellipse(700,605,190,65,0,0,7);ctx.fill();sprite('prospector-sprites',1,t*1.8,466,583,236,295);const bag=Cargo.nearby(S).find(b=>b.type==='mule');if(bag)mule(bag,996,612,298,false,true);text(640,125,'☾ 황야의 깊은 밤',36);}
function drawTreasure(){img('treasure-painting',0,0,W,H,.96);let gl=ctx.createRadialGradient(800,400,10,800,400,600);gl.addColorStop(0,'#ffda537b');gl.addColorStop(1,'#06020490');ctx.fillStyle=gl;ctx.fillRect(0,0,W,H);for(let i=0;i<110;i++){let x=30+hash(i,4)*1220,y=170+hash(i,5)*520;ctx.fillStyle=`rgba(255,210,81,${.2+.7*Math.abs(Math.sin(t*2+i))})`;ctx.beginPath();ctx.arc(x,y,1+hash(i,6)*5,0,7);ctx.fill();}sprite('prospector-sprites',1,t*2,370,610,260,315);text(640,115,'THE MOTHERLODE',43,'#ffe18b');text(640,160,'전설 속 네덜란드인의 황금 광산',26,'#fff1c0');}
function drawMinigame(){
  if(EL('timing').hidden===!!miniGame)EL('timing').hidden=!miniGame;
  if(!miniGame)return;
  const {phase,goal,wins,count}=miniGame;
  EL('needle').style.left=(Math.sin(phase)+1)*50+'%';
  EL('goal').style.left=(goal-.12)*100+'%';
  const score='명중 '+wins+'회 · 시도 '+count+' / 5';
  if(EL('score').textContent!==score)EL('score').textContent=score;
}
function drawEnding(){img(S.victory?'treasure-painting':'desert',0,0,W,H);ctx.fillStyle='#0d0806a9';ctx.fillRect(0,0,W,H);text(640,268,S.victory?'✦ LEGENDARY GOLD DISCOVERED ✦':'THE END',46,'#fbd582');text(640,328,S.victory?'전설의 금광을 찾아냈습니다!':'황야에서 쓰러졌습니다.',32,'#ffe8bf');}
function drawTitle(){ctx.save();const z=1.02+Math.sin(t*.08)*.014;ctx.translate(W/2,H/2);ctx.scale(z,z);ctx.translate(-W/2,-H/2);img('title',0,0,W,H);ctx.restore();let g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,'#2c1b1270');g.addColorStop(.5,'#170f0b22');g.addColorStop(1,'#150b09bd');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);}
function paintMap(gc,w,h,large){let base=imgs.parchment;if(base.complete&&base.naturalWidth)gc.drawImage(base,0,0,w,h);else{gc.fillStyle='#dec496';gc.fillRect(0,0,w,h);}const px=x=>x/WORLD_W*w,py=y=>y/WORLD_H*h;gc.save();gc.lineCap='round';gc.strokeStyle='#7b9c99';gc.lineWidth=large?20:7;gc.beginPath();for(let i=0;i<=WORLD_W;i+=15){let x=px(i),y=py(riverY(i));i===0?gc.moveTo(x,y):gc.lineTo(x,y);}gc.stroke();gc.strokeStyle='#e5cf98';gc.lineWidth=large?8:3;gc.beginPath();gc.moveTo(px(380),py(1440));gc.lineTo(px(380),py(1080));gc.lineTo(px(740),py(1080));gc.lineTo(px(740),py(440));gc.moveTo(px(380),py(1080));gc.lineTo(px(380),py(670));gc.stroke();
// Mountains sketched as triangular ink contours
for(let i=0;i<125;i++){let xx=1300+hash(i,18,S?.seed||0)*1500,yy=hash(i,14,S?.seed||0)*1930,x=px(xx),y=py(yy),ss=large?9:3.1;gc.strokeStyle='#806844b8';gc.lineWidth=large?1.4:.6;gc.beginPath();gc.moveTo(x-ss,y+ss*.65);gc.lineTo(x,y-ss);gc.lineTo(x+ss,y+ss*.65);gc.stroke();}
if(S){gc.fillStyle='#684b32';for(let c of S.caves){if(!c.visited)continue;let x=px(c.x),y=py(c.y);gc.beginPath();gc.arc(x,y,large?7:2.6,0,7);gc.fill();}if(S.clues.length>=4){let c=S.caves[S.special],x=px(c.x),y=py(c.y);gc.strokeStyle='#b23a22';gc.lineWidth=large?4:2;gc.beginPath();gc.arc(x,y,large?35:10,0,7);gc.stroke();gc.fillStyle='#bd4c27';gc.font=`bold ${large?27:9}px serif`;gc.fillText('★',x-10,y-10);}
gc.fillStyle='#6f4429';gc.beginPath();gc.arc(px(TOWN.x),py(TOWN.y),large?13:5,0,7);gc.fill();gc.fillStyle='#e9d69d';gc.fillRect(px(TOWN.x)-(large?6:2),py(TOWN.y)-(large?6:2),large?12:4,large?12:4);gc.fillStyle='#bd302b';gc.beginPath();gc.moveTo(px(S.x),py(S.y)-(large?13:6));gc.lineTo(px(S.x)-(large?8:4),py(S.y)+(large?7:4));gc.lineTo(px(S.x)+(large?8:4),py(S.y)+(large?7:4));gc.closePath();gc.fill();if(large){gc.fillStyle='#77522c';gc.font='bold 24px serif';gc.fillText('GOLDFIELD',px(TOWN.x)-30,py(TOWN.y)+40);}}
// Pin underground caches to their entrance. The bag selector shows the floor.
for (const bag of S?.cargo?.bags || []) {
  const place = bag.place;
  if (!place) continue;
  const point = place.area === 'town' ? TOWN :
    place.area.startsWith('mine:') ? S.caves[place.area.split(':')[1]] : place;
  if (!point) continue;
  const x = px(point.x), y = py(point.y);
  gc.save();
  gc.translate(x,y);
  const size = large ? 1 : 0.4;
  gc.scale((x > w-30 ? -1 : 1) * size, (y < 36 ? -1 : 1) * size);
  gc.beginPath();
  gc.moveTo(0,0); gc.lineTo(0,-33); gc.lineTo(25,-26);
  gc.lineTo(0,-16); gc.lineTo(0,0);
  gc.strokeStyle = '#fff2c6'; gc.lineWidth = 5; gc.stroke();
  gc.fillStyle = gc.strokeStyle = bag.type === 'field' ? '#00665b' : '#313567';
  gc.fill(); gc.lineWidth = 2; gc.stroke();
  gc.restore();
}
gc.restore();}
function renderMap(){if(!mini.getClientRects().length)return;mc.clearRect(0,0,mini.width,mini.height);paintMap(mc,mini.width,mini.height,false);}
function draw() {
  camera.frame(
    scene,
    scene === 'town' ? S.townX : scene === 'cave' ? S.caveX : scene === 'river' ? 360 : scene==='outpost'?470:640,
  );
  drawMinigame();
  const info =
    scene === 'combat' && S.combat ? '상대 체력 ' + S.combat.hp + ' · 탄약 ' + S.ammo + '발' : '';
  if (EL('combatInfo').textContent !== info) EL('combatInfo').textContent = info;
  ctx.clearRect(0, 0, W, H);
  if (!S || scene === 'title') drawTitle();
  else if (scene === 'town') drawTown();
  else if (scene === 'world') drawWorld();
  else if (scene === 'river') drawRiver();
  else if(scene==='outpost')drawSite();
  else if (scene === 'cave') drawCave();
  else if (scene === 'combat') drawCombat();
  else if (scene === 'treasure') drawTreasure();
  else if (scene === 'camp') drawCamp();
  else if (scene === 'interior') drawInterior();
  else if (scene === 'ending') drawEnding();
  atmosphere();
  routeMarker();
  if (S && !reduced && scene !== 'title') drawParticles(frameTime);
}
function update(dt) {
  t += dt;
  if (!S || S.gameOver || S.victory) return;
  if(lifting>0)lifting=Math.max(0,lifting-dt);
  if(!reduced)dust(dt);
  if(scene==='world')wind();
  if (miniGame) {
    miniGame.phase += dt * miniGame.speed;
    return;
  }
  if (scene === 'combat') {
    combatTick(dt);
    return;
  }
  move(dt);
  if(scene==="world"&&S.cargo.bags.some(b=>b.type==="mule"&&b.place))Cargo.sync(S);
  if (scene === 'cave' && S.flags.poison && random() < dt * 0.07) {
    S.health = cap(S.health - 1, 0, 100);
    if (!S.health) endGame(false, '독이 온몸에 퍼졌습니다.');
  }
}
let frameTime=0;
function loop(time) {
  const dt = timer.step(time, paused());
  frameN++;
  frameTime=dt;
  if (dt) update(dt);
  draw();
  if (frameN % 12 === 0) {
    renderMap();
    if (S) updateHUD();
  }
  requestAnimationFrame(loop);
}
const camera = gameCamera(EL('stage'), canvas);
const panels = gamePanels(EL);
const zoom = 1.1;
const cancelPress = bindStage(canvas, camera.point, tap);
function cancelWalk() {
  target = null;
  EL('cancelMove').disabled = true;
}
function walk(x, y, run) {
  if (paused() || miniGame || !S) return;
  if (scene === 'world') {
    const route = Willow.plan(S, { x, y });
    if (!route) return notice('길이 막혔습니다.');
    target = { ...route, run, goal: { x, y }, ...route.path.shift() };
  } else if (scene === 'town' || scene === 'cave')
    target = { x: scene === 'town' ? cap(x, 65, 1215) : cap(x, 83, 1130), run };
  else return;
  EL('cancelMove').disabled = false;
}
function approach(f) {
  walk(f.x, 0, () => openFacility(f.id));
}
function choose(matches) {
  cancelWalk();
  if (matches.length === 1) return matches[0].run();
  openModal(
    '<h2>어디로 갈까요?</h2><div class="choices">' +
      matches.map((item, i) => '<button data-act="' + i + '">' + item.name + '</button>').join('') +
      '</div>',
    (i) => {
      closeModal();
      matches[Number(i)].run();
    },
  );
}
function tap(p) {
  if (!S || paused() || S.gameOver || S.victory) return;
  canvas.focus({ preventScroll: true });
  if (miniGame) return strike();
  if (scene === 'town') {
    const hits = FACS.filter((f) => Math.abs(p.x - f.x) < (f.id === 'stable' ? 84 : 60) && p.y >= f.y - 37 && p.y <= 459);
    if (hits.length) return choose(hits.map((f) => ({ name: f.label, run: () => approach(f) })));
    walk(p.x);
  } else if (scene === 'cave') {
    const g = minePlan();
    if (Math.abs(p.x - g.exit) < 56 && p.y > 110 && p.y < 590) return walk(g.exit, 0, descend);
    if (g.gate && !Frontier.braced(S) && Math.abs(p.x - g.gate) < 45 && p.y < 440) return approachGate();
    const node = oreNodes(S.caves[S.curCave], S.caveLevel).find(
      (n) => Math.abs(n.x - p.x) < 68 && p.y > 418 && p.y < 580,
    );
    if (node) {
      const side = S.caveX <= node.x ? -1 : 1;
      return walk(node.x + side * 44, 0, () => {
        S.walkFacing = -side;
        mineAt(node.x);
      });
    }
    walk(p.x);
  } else if (scene === 'world') {
    const x = S.x + (p.x - W / 2) / zoom,
      y = S.y + (p.y - H / 2) / zoom;
    const hits = [];

    for (const c of S.caves) {
      if (Math.abs(x - c.x) < 46 && y > c.y - 74 && y < c.y + 24)
        hits.push({ name: '갱도 ' + (c.id + 1), run: () => walk(c.x, c.y, () => enterCave(c.id)) });
    }
    for (const p of trailSites)
      if (
        (p.id === 1 ? x > 330 && x < 510 : Math.abs(p.x - x) < 76) &&
        y > p.y - ([220, 130, 35, 45, 197, 46][p.id] ?? 88) &&
        y < p.y + 24
      )
        hits.push({ name: p.name, run: () => travel(p) });
    if (!hits.length && Math.abs(y - riverY(x)) < 72)
      hits.push({
        name: '강가',
        run: () =>
          walk(x, riverY(x) + (S.y >= riverY(x) ? 78 : -78), () => {
            scene = 'river';
            refreshScene();
            save();
          }),
      });
    if (hits.length) return choose(hits);
    walk(x, y);
  }
}
function routeMarker() {
  if (!target) return;
  const world = scene === 'world';
  const ax = world ? W / 2 : scene === 'town' ? S.townX : S.caveX;
  const ay = world ? H / 2 : scene === 'town' ? 628 : 590;
  const bx = world ? ax + (target.x - S.x) * zoom : target.x;
  const by = world ? ay + (target.y - S.y) * zoom : ay;
  ctx.save();
  ctx.shadowColor = '#291306';
  ctx.shadowBlur = 4;
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#fff1b0';
  ctx.setLineDash([8, 9]);
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(bx, by);
  if (world) for (const p of target.path) ctx.lineTo(ax + (p.x - S.x) * zoom, ay + (p.y - S.y) * zoom);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  const end = world ? target.path.at(-1) : null;
  ctx.ellipse(
    end ? ax + (end.x - S.x) * zoom : bx,
    end ? ay + (end.y - S.y) * zoom : by,
    22,
    12,
    0,
    0,
    Math.PI * 2,
  );
  ctx.fillStyle = '#b87a2366';
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}
function move(dt) {
  const down = (...names) => names.some((n) => keys.has(n));
  const world = scene === 'world',
    town = scene === 'town';
  if (!world && !town && scene !== 'cave') return;
  let vx = Number(down('arrowright', 'd')) - Number(down('arrowleft', 'a'));
  let vy = world ? Number(down('arrowdown', 's')) - Number(down('arrowup', 'w')) : 0;
  const x = world ? S.x : town ? S.townX : S.caveX,
    y = world ? S.y : 0;
  const terrain = world ? Willow.weight(x, y, S.day) || 1 : 1;
  const pace = S.life?.pace;
  const rate = pace?.day === S.day ? 1 + pace.n / 100 : 1;
  const speed = world ? rate * (S.energy < 20 ? 92 : 185) / terrain : town ? 237 : 180;
  if (vx || vy) cancelWalk();
  if (target) {
    vx = target.x - x;
    vy = world ? target.y - y : 0;
  }
  const distance = Math.hypot(vx, vy);
  if (!distance && !target) return;
  const step = target ? Math.min(distance, speed * dt) : speed * dt;
  const dx = (vx * step) / (distance || 1),
    dy = (vy * step) / (distance || 1);
  if (vx) S.walkFacing = Math.sign(vx);
  if (world) {
    if (!Willow.edge(x, y, x + dx, y + dy, S.day)) {
      cancelWalk();
      keys.clear();
      notice('통행 불가 · 지도에서 우회로를 찾으세요.');
      return;
    }
    S.x = cap(x + dx, 40, WORLD_W - 40);
    S.y = cap(y + dy, 40, WORLD_H - 40);
    const len = d2(x, y, S.x, S.y);
    S.walkDist += len;
    if (len) {
      if (frameN % 12 === 0) regionLabel();
      direction = Math.abs(vx) > Math.abs(vy) ? (vx > 0 ? 2 : 3) : vy > 0 ? 0 : 1;
      const previousStep=Math.floor(stride/3);
      stride += len / 16;
      if(S.burros&&Math.floor(stride/3)!==previousStep)tone(118,.08,'triangle',.055);
      if(S.x>650)preload('frontier');
      if(S.x>820)preload('shafts');
      if (!trail.length || d2(x, y, trail[0].x, trail[0].y) >= 5) {
        trail.unshift({ x, y, time:t, angle:Math.atan2(-vx,vy) });
        trail.length = Math.min(48, trail.length);
      }
    }
    const day = S.day;
    if (!advance((len * terrain) / 15.5)) return;
    if (day !== S.day) regionLabel();
    if (day !== S.day && Willow.high(S.day)) {
      if (!Willow.weight(S.x, S.y, S.day)) Object.assign(S, Willow.nearest(S.x, S.y, S.day));
      const previous = target;
      cancelWalk();
      openModal(
        '<h2>여울이 잠겼습니다</h2><p>오늘은 삼나무 다리를 이용하세요.</p>' +
          (previous ? '<button data-act="detour">다리로 우회</button>' : '') +
          '<button data-act="stop">정지</button>',
        (a) => {
          closeModal();
          if (a === 'detour') {
            walk(previous.goal.x, previous.goal.y, previous.run);
            if (target) target.safe = previous.safe;
          }
        },
      );
      return;
    }
    if (S.post && !S.post.choiceDay && d2(S.x, S.y, 380, 1080) < 52) return cart();
    const segment = signal(len, target?.safe);
    if (frameN % 12 === 0 && EL('more').classList.contains('signal') !== !!Life.pending(S)) markLife();
    if (
      segment &&
      !target?.safe &&
      (S.x > 900 || S.x < 300) &&
      S.walkDist > 250 &&
      !onRiver(S.x, S.y) &&
      !nearTown() &&
      random() < 0.045
    ) {
      S.walkDist = -400;
      spawnDanger();
      return;
    }
  } else {
    const pos = town ? cap(x + dx, 65, 1215) : cap(x + dx, 83, 1130);
    if (town) S.townX = pos;
    else {
      const g = minePlan();
      if (Frontier.crossing(S, pos)) {
        S.caveX = g.gate + Math.sign(x - g.gate) * 26;
        return obstacle(target);
      }
      S.caveX =
        g.id === 1 && !g.side ? (g.start < g.gate ? Math.min(pos, g.gate) : Math.max(pos, g.gate)) : pos;
    }
    signal(Math.abs((town ? S.townX : S.caveX) - x), false);
    if (!advance((Math.abs(pos - x) / speed) * (town ? 1.9 : 1.7))) return;
  }
  if (target && step >= distance) {
    if (world && target.path.length) {
      Object.assign(target, target.path.shift());
      return;
    }
    const run = target.run;
    cancelWalk();
    run?.();
  }
}
function markLife() {
  const active = !!Life.pending(S);
  EL('more').classList.toggle('signal', active);
  EL('more').textContent = active ? '사건' : '생활';
}
function signal(len, safe) {
  const l = Life.state(S),
    segment = l.distance + len >= 250,
    quiet = l.quiet;
  const hint = Life.travel(S, len, safe, random);
  if (segment) {
    markLife();
    if (hint) {
      notice(hint + ' · 사건을 누르세요');
      log(hint);
    }
  }
  return segment && !hint && !quiet;
}
function afterHours(id, { start, end, wait }) {
  const t = Math.ceil(wait),
    next = structuredClone(S);
  GoldfieldSimulation.advance(next, t);
  const loss = (k) => Math.ceil(S[k] - next[k]);
  openModal(
    '<h2>영업 준비 중</h2><p>' +
      start +
      '시부터 ' +
      end +
      '시까지 · ' +
      t +
      '분 뒤 개점</p><p>예상 소모 · 식량 ' +
      loss('hunger') +
      ' / 물 ' +
      loss('water') +
      ' / 체력 ' +
      loss('health') +
      '</p><button data-act="wait">개점까지 기다리기</button><button data-act="sleep">숙박 · 내일 9시까지 $5</button><button data-act="exit">거리로</button>',
    (a) => {
      if (a === 'exit') return exitFacility();
      if (a === 'sleep') return sleepSaloon();
      if (advance(t)) {
        save();
        showFacility(id);
      }
    },
  );
}
function portrait(i) {
  const [name, role, start, end, place] = Life.people[i];
  return (
    '<div class="resident"><i style="--face:' +
    ((i % 4) * 100) / 3 +
    '% ' +
    (i > 3 ? 100 : 0) +
    '%"></i><div><b>' +
    name +
    ' · ' +
    role +
    '</b><small>' +
    place +
    ' · ' +
    start +
    '~' +
    end +
    '시</small><small>' +
    (Life.active(S, i) ? '근무 중' : '휴식 중') +
    ' · 신뢰 ' +
    Life.state(S).rep[i] +
    '</small></div></div>'
  );
}
function nearbyPerson(i) {
  return [0, 2, 3, 7].includes(i)
    ? scene === 'town'
    : i === 4
      ? scene === 'cave'
      : i === 6
        ? scene === 'river'
        : scene === 'outpost' && S.site === (i === 1 ? 6 : 10);
}
function residents() {
  openModal(
    '<h2>주민 명부</h2>' +
      Life.people
        .map(
          (_, i) =>
            '<button class="life-option" data-act="person" data-arg="' +
            i +
            '">' +
            portrait(i) +
            '</button>',
        )
        .join(''),
    (_, i) => person(+i),
  );
}
function person(i) {
  const l = Life.state(S),
    can = nearbyPerson(i) && Life.active(S, i) && l.talk[i] !== S.day;
  openModal(
    '<h2>주민 수첩</h2>' +
      portrait(i) +
      '<p>“' +
      Life.memory(S, i) +
      '”</p><button data-act="talk" ' +
      (can ? '' : 'disabled') +
      '>' +
      (can ? '안부 묻기 · 10분' : l.talk[i] === S.day ? '오늘 대화함' : '근무 중인 장소에서 대화') +
      '</button><button data-act="list">명부로</button>',
    (a) => {
      if (a === 'list') return residents();
      if (!can || l.talk[i] === S.day) return;
      l.talk[i] = S.day;
      l.rep[i] = Math.min(99, l.rep[i] + 1);
      if (advance(10)) {
        save();
        person(i);
      }
    },
  );
}
function eventView() {
  const p = Life.pending(S);
  if (!p) return lifeMenu();
  const [title, hint, i, ...opts] = Life.events[p.id];
  const art = ['desert', 'butte', 'willow', 'mine-painting', 'town', 'camp-painting'][
    Math.floor(p.id / 4)
  ];
  const banner =
    '<div class="scene-card" style="--location:url(../assets/' + art + '.webp)">' + hint + '</div>';
  const names = {
    trust: '신뢰',
    cash: '$',
    health: '체력',
    water: '물',
    energy: '기력',
    hunger: '식량',
    price: '오늘 시세 ',
    pace: '오늘 속도 ',
    fish: '어군',
    guard: '안전 하강',
    bounty: '포획',
  };
  openModal(
    '<h2>' +
      Life.groups[Math.floor(p.id / 4)] +
      ' · ' +
      title +
      '</h2>' +
      banner +
      portrait(i) +
      opts
        .map(
          ([text, t, fx], j) =>
            '<button class="life-option" data-act="resolve" data-arg="' +
            j +
            '">' +
            text +
            ' · ' +
            t +
            '분<span>' +
            Object.entries(fx)
              .map(
                ([k, v]) =>
                  names[k] + (v > 0 ? '+' : '') + v + (['price', 'pace'].includes(k) ? '%' : ''),
              )
              .join(' · ') +
            '</span></button>',
        )
        .join(''),
    (_, j) => {
      const result = Life.choose(S, p.id, +j);
      if (!result) return notice('물과 체력, 기력을 확인하세요.');
      if (!advance(result.minutes)) return;
      markLife();
      log(result.story);
      save();
      openModal(
        '<h2>' +
          title +
          ' · 후일담</h2>' +
          portrait(i) +
          '<p>' +
          result.story +
          '</p><button data-act="return">생활로</button>',
        lifeMenu,
      );
    },
  );
}
function chronicles() {
  const records = Object.entries(Life.state(S).history).sort((a, b) => b[1].day - a[1].day);
  openModal(
    '<h2>사건 후일담</h2>' +
      (records
        .map(
          ([id, v]) =>
            '<p>' +
            v.day +
            '일 · ' +
            Life.events[id][0] +
            '<br>' +
            Life.events[id][3 + v.opt][3] +
            '</p>',
        )
        .join('') || '<p>길에서 징후를 만나면 사건을 눌러 대응하세요.</p>') +
      '<button data-act="return">생활로</button>',
    lifeMenu,
  );
}
function lifeMenu() {
  cancelWalk();
  const l = Life.state(S),
    site = scene === 'outpost' ? S.site : null,
    town = scene === 'town',
    cave = scene === 'cave',
    m = Willow.market(S);
  const actions = [];
  function add(key, label, fn) {
    actions.push([key, label, fn]);
  }
  if (Life.pending(S)) add('event', '✦ ' + Life.events[l.pending.id][1], eventView);
  if (site === 13 && !l.well) add('inspect', '파수꾼 우물 점검 · 25분');
  if (l.well === 1) {
    if ([6, 10].includes(site))
      add('allocate', site === 10 ? '목장 배분 · 무료 식수와 식사' : '역참 배분 · 운임 $6');
    add('decline', '두 곳 모두 거절 · 식수 보존');
  }
  if (cave && !l.mine) add('rescue', '세 번의 노크 · 광부 구조 40분');
  if (cave && S.curCave === l.shaft) {
    if (l.mine === 1) add('witness', '광부의 증언 듣기 · 10분');
    if (l.mine === 2) {
      add('share', '공동 채광 · 안전 하강, 내 몫 75%');
      add('solo', '단독 탐사 · 위험 감수, 내 몫 100%');
    }
  }
  if (site === 10 || town)
    add(
      'work',
      (town ? '짐 나르기' : '목장 노동') +
        ' · 60분, 식사와 $' +
        (l.rep[town ? 0 : 5] >= 3 ? 18 : 12),
    );
  if ([6, 10].includes(site)) add('coach', '마을행 역마차 · 45분 $' + (l.well === 3 ? 6 : 15));
  if (site || scene === 'river') {
    add('food', '육포 $' + m.price + ' · 재고 ' + m.remaining, () => buy('ration'));
    for (const kind of ['canteen', 'matches']) {
      const q = Willow.quote(S, kind, ITEM[kind].price);
      add(kind, ITEM[kind].name + ' $' + q.price + ' · 재고 ' + q.remaining, () => buy(kind));
    }
  }
  if (scene === 'camp')
    add('cook', '스튜 요리 · 육포 1개, 22분', () => {
      closeModal();
      spend('ration', 'cook');
    });
  if (town) {
    add('water', '마을 우물 · 무료 급수', () => {
      closeModal();
      refill();
    });
    add('sleep', '숙박 · 내일 9시까지 $5', sleepSaloon);
  }
  add('people', '주민 명부 · 대화', residents);
  add('history', '사건 후일담', chronicles);
  if (!town) add('emergency', '긴급 구조', requestRescue);
  const well = [
    '파수꾼 우물 점검',
    '백염 목장 또는 적벽 우편역에서 물 배분',
    '목장 급수 시 식사 제공',
    '마을행 역마차 $6',
    '식수 보존',
  ][l.well];
  const mine = [
    '갱도에서 광부 구조',
    '광부에게 증언 듣기',
    '“내가 낙석을 살피지. 광석을 나누겠나?”',
    '공동 채광 · 낙석 방지',
    '단독 탐사',
  ][l.mine];
  const guide =
    site === 10 ? 5 : site === 6 ? 1 : cave ? 4 : scene === 'river' ? 6 : town ? 0 : null;
  openModal(
    '<h2>개척 생활</h2>' +
      (guide === null ? '' : portrait(guide)) +
      actions
        .map(
          ([key, label]) =>
            '<button class="life-option" data-act="' + key + '">' + label + '</button>',
        )
        .join('') +
      '<p>수레 · ' +
      (S.post ? assignment() : '신문사에서 우편 받기') +
      '</p><p>우물 · ' +
      well +
      '</p><p>광산 ' +
      (l.mine ? '#' + (l.shaft + 1) : '') +
      ' · ' +
      mine +
      '</p>',
    (key) => {
      const action = actions.find((a) => a[0] === key);
      if (!action) return;
      if (action[2]) return action[2]();
      const t = Life.job(S, key);
      if (!t) return notice('비용과 의뢰 조건을 확인하세요.');
      if (!advance(t)) return;
      if (key === 'coach') {
        closeModal();
        return enterTown();
      }
      log(action[1]);
      save();
      lifeMenu();
    },
  );
}
function more() {
  if (!S) return;
  markLife();
  const options = [
    ['탐험 수첩', journal],
    ['수집 단서', showClues],
    ['도움말', help],
    [EL('soundBtn').textContent, () => EL('soundBtn').click()],
    [reduced?'효과 복원':'효과 축소',()=>{reduced=!reduced;particles=[];notice(reduced?'효과를 줄였습니다.':'효과를 복원했습니다.')}],
    ['전체 화면', () => EL('fullBtn').click()],
  ];
  if (!miniGame && !['ending','combat'].includes(scene))
    options.unshift([Life.pending(S)?'✦ 사건과 생활':'주민과 생활', lifeMenu]);
  if (scene === 'town' || scene === 'world')
    options.push(['휴식 / 캠프', () => EL('restBtn').click()]);
  openModal(
    '<h2>탐험 메뉴</h2><div class="choices">' +
      options.map(([label], n) => '<button data-act="' + n + '">' + label + '</button>').join('') +
      '</div><p>' +
      safe(EL('actionDesc').textContent) +
      '</p>',
    (i) => {
      const run = options[i][1];
      if ([journal, showClues, help].includes(run)) browse(run);
      else {
        closeModal();
        run();
      }
    },
  );
}
EL('more').onclick = more;
EL('cancelMove').onclick = cancelWalk;
EL('titleSave').onclick = openLedger;
EL('fold').onclick = () => {
  const folded = document.body.classList.toggle('folded');
  EL('fold').textContent = folded ? '지도 펼치기' : '지도 접기';
  EL('fold').setAttribute('aria-expanded', !folded);
};
window.addEventListener('keydown', (e) => {
  let key = e.key.toLowerCase();
  let block = ['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'space', 'f6'];
  if (EL('ledger').open || document.hidden || blurred) return;
  if (key === ' ' && e.target.matches?.('button:focus-visible')) return;
  if (block.includes(key) && EL('modal').hidden) e.preventDefault();
  if (!EL('modal').hidden) {
    if (key === 'escape') {
      if (luggage&&luggage.cancel())return;
      if (historyFrames.length||luggage&&scene==="interior") EL('back').click();
      else EL('modalClose').click();
    }
    return;
  }
  keys.add(key);
  if (!S || e.repeat) return;
  if (key === 'escape') {
    if (target) return cancelWalk();
    if (miniGame) return refreshScene();
    if (scene === 'interior') exitFacility();
    else if (['river','camp','outpost'].includes(scene)) goWorld();
    else if (scene === 'cave') leaveCave();
  }
  if (key === 'e' || key === ' ') actionTouch();
  if (key === 'm') showMap();
  if (key === 'i') showInventory();
  if (key === 'j') journal();
  if (key === 'f6') {
    if (save()) notice('모험이 저장되었습니다.');
  }
  if (['1', '2', '3', '4'].includes(key)) {
    let buttons = [...EL('actionBtns').children];
    buttons[Number(key) - 1]?.click();
  }
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
let blurred = false;
function resetInput() {
  keys.clear();
  cancelPress();
  timer.reset();
}
function paused() {
  return blurred || document.hidden || !EL('modal').hidden || EL('ledger').open;
}
window.addEventListener('blur', () => {
  blurred = true;
  resetInput();
});
window.addEventListener('focus', () => {
  blurred = false;
  resetInput();
});
document.addEventListener('visibilitychange', resetInput);

EL('startBtn').onclick = newGame;
EL('continueBtn').onclick = () => {
  if (!load() && !saves.blocked()) notice('저장된 모험이 없습니다.');
};
EL('helpBtn').onclick = help;
EL('saveBtn').onclick = () => {
  openLedger();
};
EL('mapExpandBtn').onclick = showMap;
mini.onclick = showMap;
EL('cluesBtn').onclick = showClues;
EL('restBtn').onclick = () => {
  if (!S) return;
  if (scene === 'world') camp();
  else if (scene === 'town') visit('saloon');
  else notice('야영은 황야에서만 가능합니다.');
};
EL('fullBtn').onclick = () => {
  if (!document.fullscreenElement)
    document.documentElement
      .requestFullscreen?.()
      .catch(() => notice('전체 화면을 사용할 수 없습니다.'));
  else document.exitFullscreen?.();
};
EL('soundBtn').onclick = () => {
  soundOn = !soundOn;
  EL('soundBtn').textContent = soundOn ? '♫ 소리 끄기' : '♪ 소리 켜기';
  tone(730, 0.17, 'triangle');
};
for (let bt of document.querySelectorAll('[data-panel]'))
  bt.onclick = () => {
    if (!S) return;
    if (bt.dataset.panel === 'inventory') showInventory();
    if (bt.dataset.panel === 'map') showMap();
    if (bt.dataset.panel === 'journal') journal();
  };
function actionTouch() {
  if (paused() || !S) return;
  cancelWalk();
  if (miniGame) strike();
  else if (scene === 'combat') shoot();
  else interact();
}
EL('touchAction').onclick = actionTouch;
EL('modal').addEventListener('keydown', (e) => {
  if (e.key !== 'Tab') return;
  const items = [...EL('modal').querySelectorAll('button:enabled')].filter(
    (b) => b.getClientRects().length,
  );
  if (e.shiftKey && document.activeElement === items[0]) {
    e.preventDefault();
    items.at(-1).focus();
  } else if (!e.shiftKey && document.activeElement === items.at(-1)) {
    e.preventDefault();
    items[0].focus();
  }
});
try {
  EL('continueBtn').hidden = !saves.load().state;
} catch {
  warnSave();
}
EL('titleOverlay').hidden = false;
setActions('1896년 애리조나의 황야가 부릅니다.', '새 게임을 시작해 전설의 황금을 찾아보세요.');
requestAnimationFrame(loop);
window.GoldfieldDebug = {
  newGame,
  load,
  save,
  scene: () => scene,
  state: () => S,
  setScene: (s) => {
    scene = s;
    refreshScene();
  },
  walkTo: (x, y) => {
    if (S) {
      S.x = x;
      S.y = y;
      scene = 'world';
      refreshScene();
    }
  },
  enterCave,
  addClue,
  pokerRank,
  assay,
  startMini,
};

})();

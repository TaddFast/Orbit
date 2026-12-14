/* Cosmetics, quests, account level, sounds and version label. */
(()=>{
const css=[],items=[];
function add(type,name,value,need){const id=type+items.length;items.push({id,type,name,value,need});
  if(type==='deco')css.push(`.av.${id}{box-shadow:${value}}`);
  if(type==='name')css.push(`.${id}{${value}}`);
  if(type==='fx')css.push(`.card.${id}{${value}}`);}
// need: 0 free, a number = account level, a string = quest id
const colours={Ember:'#ff6b4a',Ocean:'#2f9bff',Mint:'#3ddc97',Grape:'#9b6bff',Rose:'#ff6fae',Gold:'#f2b934',Ice:'#8fe3ff',Blood:'#e0364f'};
Object.entries(colours).forEach(([n,c],i)=>{
  add('deco',n+' ring',`0 0 0 3px ${c}`,i<2?0:i);
  add('deco',n+' double ring',`0 0 0 2px var(--main),0 0 0 4px ${c}`,i+4);
  add('deco',n+' aura',`0 0 12px 4px ${c}`,i+10);
  add('name',n+' name',`color:${c}!important`,i<2?0:i+1);
  add('name',n+' neon',`color:#fff!important;text-shadow:0 0 8px ${c},0 0 2px ${c}`,i+8);
  add('fx',n+' card border',`border:2px solid ${c}`,i+2);
  add('fx',n+' card glow',`box-shadow:0 0 24px ${c}`,i+12);});
const cl=Object.values(colours);
cl.forEach((a,i)=>cl.forEach((b,j)=>{if(i<j)add('banner',Object.keys(colours)[i]+' to '+Object.keys(colours)[j],[a,b],(i+j)%14)}));
const quests=[['m10','Say hello: send 10 messages','qm',10,100],['m100','Chatterbox: send 100 messages','qm',100,500],['m1000','Legend: send 1,000 messages','qm',1000,3000],['v5','Hang out: join lounges 5 times','ql',5,200],['f3','Squad: add 3 friends','fr',3,300],['bio','Introduce yourself: write an About me','bio',1,100]];
add('deco','Chatterbox crown','0 0 0 3px #f2b934,0 0 0 6px #9b6bff','m100');
add('name','Legend gradient','background:linear-gradient(90deg,#f2b934,#ff6fae,#2f9bff);-webkit-background-clip:text;color:transparent!important','m1000');
add('fx','Lounge lizard card','border:2px dashed #3ddc97','v5');
add('banner','Squad sunset',['#ff6b4a','#3b1d6e'],'f3');
add('deco','Hello halo','0 -6px 0 -1px #8fe3ff','m10');
add('name','Storyteller serif','font-family:Georgia,serif!important;font-style:italic','bio');
document.head.append(h('style',null,css.join('')+'.cos{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;width:100%}.cos button{border:1px solid var(--line);border-radius:8px;padding:10px;text-align:left}.cos button.on{border-color:var(--ac,#5b8cff);background:var(--hover)}.cos .sw{height:34px;border-radius:6px;margin-bottom:6px;display:grid;place-items:center}.cos .av{margin:auto}.ver{position:fixed;right:12px;bottom:10px;font-size:12px;color:var(--dim);z-index:30}'));

const me=()=>S.users[S.uid]||{};
const count=(u,k)=>k==='fr'?Object.keys(S.users).filter(isFriend).length:k==='bio'?(u.bio?1:0):u[k]||0;
const done=(u,q)=>(u.qd||{})[q[0]]||count(u,q[2])>=q[3];
const xp=u=>(u.qm||0)*10+quests.filter(q=>done(u,q)).reduce((t,q)=>t+q[4],0);
const base=u=>Math.floor(Math.sqrt(xp(u)/50))+1,level=u=>Math.max(base(u),G(S.uid).level);
const unlocked=(u,i)=>G(S.uid).items.includes(i.id)||(typeof i.need==='string'?done(u,quests.find(q=>q[0]===i.need)):level(u)>=i.need);
const save=p=>{S.users={...S.users,[S.uid]:{...me(),...p}};write('users/'+S.uid,'update',p).catch(()=>{});};
const find=id=>items.find(i=>i.id===id);
function progress(k){if(!S.users[S.uid])return;const before=level(me());if(k)save({[k]:(me()[k]||0)+1});
  const qd={};quests.forEach(q=>{if(!(me().qd||{})[q[0]]&&done(me(),q)){qd[q[0]]=true;toast('Quest complete: '+q[1]);}});
  if(Object.keys(qd).length)save({qd:{...me().qd,...qd}});
  if(level(me())>before){toast('Level '+level(me())+'! New cosmetics unlocked.');sfx([523,659,784,1047]);}}

let ac;
function sfx(notes){if(!S.prefs.sounds)return;try{ac=ac||new AudioContext();ac.resume();notes.forEach((f,i)=>{const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+i*.08;o.frequency.value=f;g.gain.setValueAtTime(.15,t);g.gain.exponentialRampToValueAtTime(.001,t+.14);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+.15);});}catch(e){}}
const tones={Mute:[520,330],Unmute:[330,520],Deafen:[440,330,220],Undeafen:[220,330,440]};
document.addEventListener('click',e=>{const b=e.target.closest('#me .ib');if(b&&tones[b.title])sfx(tones[b.title]);},true);
const _join=joinVoice,_leave=leaveVoice,_post=post,_av=avatar,_card=profileCard,_shell=shell,_open=openSettings;
let last=0;
joinVoice=ch=>{const fresh=S.voice!==ch;_join(ch);if(fresh){sfx([392,523,784]);progress('ql');}};
leaveVoice=()=>{_leave();sfx([784,523,392]);};
post=extra=>{const ok=S.chKey;_post(extra);if(ok&&Date.now()-last>2000){last=Date.now();progress('qm');}};
avatar=(id,size,st)=>{const a=_av(id,size,st),d=S.users[id]?.deco;if(find(d))a.classList.add(d);return a;};
profileCard=(id,sid,over)=>{const c=_card(id,sid,over),u={...S.users[id],...over},b=find(u.bnr);
  if(b)c.querySelector('.ban').style.background=`linear-gradient(120deg,${b.value})`;
  if(find(u.nfx))c.querySelector('h3').classList.add(u.nfx);
  if(find(u.cfx))c.classList.add(u.cfx);
  const g=G(id),h3=c.querySelector('h3');
  if(names[id])h3.after(h('div',{class:'dim'},'@'+names[id]));
  if(g.badges.length)h3.after(h('div',null,g.badges.map(t=>h('span',{class:'tag',style:'margin-right:4px'},t))));
  return c;};

/* usernames, owner tools: stored in their own locked-down tables */
let names={},grants={},owner=false,asked=false;
const G=id=>grants[id]||{level:0,items:[],badges:[]};
const BADGES=['Owner','Staff','Early user','Bug hunter','VIP','Verified'];
async function sync(){const sb=window.orbitSB;if(!sb||!S.users[S.uid])return;
  const [n,g,o]=await Promise.all([sb.from('usernames').select(),sb.from('grants').select(),sb.from('owners').select()]);
  if(n.error)return;
  names=Object.fromEntries(n.data.map(r=>[r.uid,r.name]));grants=Object.fromEntries((g.data||[]).map(r=>[r.uid,r]));
  window.orbitNames=names;owner=(o.data||[]).some(r=>r.uid===S.uid);
  if(!names[S.uid]&&!asked){asked=true;claim();}}
setInterval(sync,15000);setTimeout(sync,2000);setTimeout(sync,6000);
function claim(){const i=h('input',{placeholder:'username',maxLength:20,'aria-label':'Username'});
  modal('Choose your username',h('div',null,h('p',null,'3 to 20 letters, numbers, dots or underscores. It is permanent.'),i),[{t:'Later',cls:'ghost',fn:()=>{}},{t:'Claim',fn:async()=>{
    const name=i.value.trim().replace(/^@/,'').toLowerCase();const {error}=await window.orbitSB.from('usernames').insert({name});
    if(error){toast(error.code==='23505'?'That username is taken.':'Use 3 to 20 letters, numbers, dots or underscores.');asked=false;}else toast('You are @'+name);sync();}}]);}
function ownerPage(){const who=h('input',{placeholder:'username','aria-label':'Username'}),lv=h('input',{type:'number',min:0,max:999,placeholder:'leave blank to keep'}),
    item=select([['','No cosmetic'],['*','Every cosmetic'],...items.map(i=>[i.id,i.name])],''),badge=select([['','No badge'],...BADGES.map(b=>[b,b])],'');
  const give=async()=>{await sync();const name=who.value.trim().replace(/^@/,'').toLowerCase(),uid=Object.keys(names).find(k=>names[k]===name);
    if(!uid)return toast('No one has that username.');const g=G(uid);
    const {error}=await window.orbitSB.from('grants').upsert({uid,level:lv.value===''?g.level:Math.max(0,Math.min(999,+lv.value|0)),
      items:[...new Set([...g.items,...(item.value==='*'?items.map(i=>i.id):item.value?[item.value]:[])])],
      badges:[...new Set([...g.badges,...(badge.value?[badge.value]:[])])]});
    toast(error?'Not allowed: '+error.message:'Given to @'+name);sync();};
  return h('div',{style:'width:100%;max-width:420px'},field('Username',who),field('Set level',lv),field('Give cosmetic',item),field('Give badge',badge),btn('Give',give));}

const slot={deco:'deco',name:'nfx',banner:'bnr',fx:'cfx'},titles={deco:'Avatar decorations',name:'Name styles',banner:'Banners',fx:'Card effects'};
function page(p){const u=me(),box=h('div',{style:'width:100%'});
  if(p==='Cosmetics'){
    box.append(h('p',{class:'dim'},items.filter(i=>unlocked(u,i)).length+' of '+items.length+' unlocked. Click one to equip it, click again to remove.'),profileCard(S.uid,null,{}));
    for(const t in titles){box.append(h('h3',null,titles[t]),h('div',{class:'cos'},items.filter(i=>i.type===t).map(i=>{
      const open=unlocked(u,i),on=u[slot[t]]===i.id;
      const sw=t==='deco'?h('span',{class:'av '+i.id,style:'--s:30px;--c:#666'}):t==='name'?h('b',{class:i.id},'Aa'):null;
      return h('button',{type:'button',class:on?'on':'',style:open?'':'opacity:.5',onclick:()=>{if(!open)return toast('Locked');save({[slot[t]]:on?'':i.id});render();openSettings(p);}},
        h('div',{class:'sw'+(t==='fx'?' card '+i.id:''),style:t==='banner'?`background:linear-gradient(120deg,${i.value})`:''},sw),h('div',null,i.name),
        h('small',{class:'dim'},open?(on?'Equipped':'Unlocked'):typeof i.need==='string'?quests.find(q=>q[0]===i.need)[1]:'Reach level '+i.need));})));}
  }else{const l=base(u),lo=50*(l-1)**2,hi=50*l*l;
    box.append(h('h3',null,'Orbit level '+level(u)),h('progress',{max:hi-lo,value:xp(u)-lo,style:'width:100%'}),h('p',{class:'dim'},(hi-xp(u))+' XP to level '+(l+1)+'. Messages give 10 XP.'),
      ...quests.map(q=>h('div',{style:'margin:14px 0'},h('b',null,q[1]),h('progress',{max:q[3],value:done(u,q)?q[3]:count(u,q[2]),style:'width:100%'}),h('small',{class:'dim'},(done(u,q)?'Done. ':'')+q[4]+' XP and '+items.filter(i=>i.need===q[0]).map(i=>i.name).join(', ')))));}
  return box;}
const mine=['Cosmetics','Quests'];
const extra=()=>owner?[...mine,'Owner']:mine;
openSettings=p=>{if(!extra().includes(p))return _open(p);closeFloat();progress();shell(['Profile','Appearance','Notifications','Account','Shortcuts'],p,openSettings,[p==='Owner'?ownerPage():page(p)]);};
shell=(tabs,cur,onTab,content)=>{const user=tabs.includes('Shortcuts');_shell(user?[...tabs.slice(0,1),...extra(),...tabs.slice(1)]:tabs,cur,onTab,content);
  settingsEl.append(h('div',{class:'ver'},'Orbit '+(window.orbitDesktop?.version?'v'+window.orbitDesktop.version:'(browser)')));};
})();

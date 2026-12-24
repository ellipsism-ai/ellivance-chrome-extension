const $=(s,e=document)=>e.querySelector(s),$$=(s,e=document)=>[...e.querySelectorAll(s)];
const RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait=ms=>new Promise(r=>setTimeout(r,RM?0:ms));
/* ---- ASSET HOOKS: add real files here, e.g. AUDIO['01']='assets/audio/01.mp3'; MEDIA['02']='assets/videos/02.mp4'; RESP['01']='recorded text' ---- */
const AUDIO={},MEDIA={},RESP={'02':'Opening Spotify.'};
const CATS={conv:'AI Conversation',app:'Application Control',email:'Email',research:'Research',system:'System Control',memory:'Memory',remind:'Reminders',media:'Media',auto:'Automation',premium:'Premium Integrations'};
/* category|title|command (prefixed "Ellipse, ")|steps (visual sequence)|extra */
const D=`conv|Introduction|can you introduce yourself to our new users?|Command received>Response generated>Shown in chat
app|Open Spotify|open Spotify.|Command received>Launching application>Spotify open
app|Close Spotify|close Spotify.|Command received>Closing application>Spotify closed
conv|Natural language|can you understand what I’m saying without specific commands?|Natural phrasing>Intent interpreted>Response
email|Gmail check|check my Gmail. Do I have anything important?|Command received>Checking Gmail>Important mail flagged>Details redacted for privacy
email|Email summary|summarize my important emails.|Fetch important mail>Summarize>Summary card
research|Biomedical research|research the latest developments in biomedical engineering.|Research started>Gathering sources>Compiling result
research|Research findings|give me the key findings from your research.|Recall research>Extract key points>Findings cards
system|Set volume|set my system volume to 25 percent.|Read level>Set to 25%>Confirmed|meter=60,25
system|Current volume|what’s my current volume?|Query volume>Report level|meter=25,25
system|Increase volume|increase the volume by 10 percent.|Current volume>+10%>New volume|meter=25,35
system|Mute|mute my computer.|Audio>Muted|mute=Muted
system|Unmute|unmute my computer.|Muted>Audio restored|mute=Audio on
remind|Reminder|remind me tomorrow at 8 PM to review my research notes.|Parse time>Reminder created|kv=Date:Tomorrow;Time:8:00 PM;Task:Review research notes
remind|View reminders|what reminders do I have?|Query reminders>Show list
memory|Memory|find what I saved about my project.|Search memory>Match found>Saved-memory card
auto|Study workspace|open my study workspace.|Preparing workspace>Opening applications>Workspace ready
media|Spotify search|search Spotify for Kalyani.|Command received>Searching Spotify>Result
media|Play music|play ‘Blinding Lights’ by The Weeknd.|Locate track>Playback started|wave
media|Pause music|pause the music.|Playing>Paused
media|Resume playback|resume playback.|Paused>Playing
media|Skip track|skip this track.|Current track>Next track
system|Computer status|what’s happening on my computer right now?|Query status>Report only fields Ellipse provides
app|Open VS Code|open VS Code.|Command received>Launching application>VS Code open
app|Close browser|close the browser.|Browser>Closing>Closed
auto|Study mode|prepare my workspace for studying.|Preparing workspace>Setting environment>Opening applications>Starting music>Ready
auto|Multi-action|I’m going to study now. Set the volume to 25 percent, open VS Code, start my study music, and remind me in two hours to take a break.|Set volume → 25%>Open VS Code>Start study music>Create reminder>Workspace ready|flag
premium|Premium integration|connect to my premium productivity suite and pull today's priorities.|Command received>Authenticating connected service>Priorities retrieved>Summary shown
research|Live research|keep researching this topic and let me know as new results come in.|Live research started>Monitoring new sources>New result found>Update delivered`
.split('\n').map((l,i)=>{const[c,t,m,s,x='']=l.split('|');return{n:String(i+1).padStart(2,'0'),c,t,m:'Ellipse, '+m,s:s.split('>'),x}});
$$('.wave').forEach(w=>w.innerHTML=Array.from({length:+w.dataset.n||28},(_,i)=>`<i style="--i:${i}"></i>`).join(''));
async function type(el,s,sp=22){if(RM){el.textContent=s;return}el.textContent='';for(const ch of s){el.textContent+=ch;await wait(sp)}}
/* Inside Ellipse — rects are % of the screenshot [x,y,w,h] */
const HL=[['AI CORE','The central HUD: Ellipse’s status display, shown here as “INITIALISING”.',[15.5,6,56.5,91.5]],
['SYS MONITOR','CPU, memory, network and GPU readouts, plus uptime, process count and OS.',[.5,7.2,8.6,35.3]],
['TEXT COMMAND','Type commands or questions directly into Ellipse.',[78.5,83.3,21,5.7]],
['VOICE CONTROL','Microphone control for speaking to Ellipse.',[78.5,89.5,21,3.6]],
['ACTIVITY LOG','A running log of what Ellipse is doing.',[78.5,7.2,21,57]],
['FILE UPLOAD','Drop or browse for files: images, video, audio, PDF, docs, code and data.',[78.5,66,21,15.6]],
['SYSTEM CONTROLS','Fullscreen [F11] and mute [F4] hotkeys, plus status buttons.',[.5,84,8.6,12.5]]];
HL.forEach((h,i)=>{const b=document.createElement('button');b.innerHTML=`<b>${h[0]}</b><span>${h[1]}</span>`;b.onclick=b.onmouseenter=b.onfocus=()=>{const r=h[2],e=$('#hl');e.hidden=false;e.style.cssText=`left:${r[0]}%;top:${r[1]}%;width:${r[2]}%;height:${r[3]}%`;$$('#calls button').forEach(x=>x.removeAttribute('aria-current'));b.setAttribute('aria-current',true)};$('#calls').append(b)});
/* Command → Result */
let tok=0;
D.forEach((d,i)=>{const b=document.createElement('button');b.innerHTML=`<small>${d.n}</small>${d.t}`;b.onclick=()=>play(i);$('#dlist').append(b)});
function meter(el,a,b,T){el.innerHTML='<div class="mt"><i></i></div><b></b> <small class="m">start value is illustrative</small>';const bar=$('i',el),num=$('b',el),s=performance.now();const f=n=>{const p=RM?1:Math.min((n-s)/1400,1),v=Math.round(a+(b-a)*p);bar.style.width=v+'%';num.textContent=v+'%';if(p<1&&T==tok)requestAnimationFrame(f)};requestAnimationFrame(f)}
async function play(i){const d=D[i],T=++tok;$$('#dlist button').forEach((b,j)=>j==i?b.setAttribute('aria-current',true):b.removeAttribute('aria-current'));
const [k,v]=d.x.split('=');
$('#stage').innerHTML=`<div class="tag">${d.n} · ${CATS[d.c].toUpperCase()}${d.x=='flag'?' · MULTI-ACTION COMMAND':''}</div>
<div class="row"><div class="bub"><small>USER</small><p id="sc"></p></div><div class="ring" id="sr"></div><div class="bub e"><small>ELLIPSE</small><p id="se"><em>…</em></p></div></div>
<ol class="steps">${d.s.map(s=>`<li>${s}</li>`).join('')}</ol><div id="sx"></div>
${AUDIO[d.n]?`<div class="aud"><b>Ellipse Voice Response</b><audio controls preload="none" src="${AUDIO[d.n]}"></audio></div>`:`<div class="aud"><b>Ellipse Voice Response</b><button disabled>▶</button><button disabled>❚❚</button><span class="pg"></span><span>0:00 / --:--</span><em>PLACEHOLDER — add assets/audio/${d.n}.mp3 and set AUDIO['${d.n}']</em></div>`}
${MEDIA[d.n]?`<video controls preload="none" src="${MEDIA[d.n]}"></video>`:`<div class="ph">Result media placeholder — add assets/videos/${d.n}.mp4 and set MEDIA['${d.n}']</div>`}
<p class="note"><b>VISUAL ANIMATION</b> — the sequence illustrates the command flow. It is not a real system result.${d.x=='flag'?' “4 actions” is what was requested; confirm each against the recording.':''}</p>`;
await type($('#sc'),d.m,16);if(T!=tok)return;$('#sr').classList.add('on');
for(const li of $$('.steps li')){await wait(650);if(T!=tok)return;li.classList.add('on')}
await wait(400);if(T!=tok)return;$('#sr').classList.remove('on');
const r=RESP[d.n];$('#se').innerHTML=r?r:'<em>Recorded response not added yet — set RESP[\''+d.n+'\']</em>';
const x=$('#sx');if(k=='meter'){const[a,b]=v.split(',').map(Number);meter(x,a,b,T)}
else if(k=='kv')x.innerHTML='<dl class="kv">'+v.split(';').map(p=>{const[a,b]=p.split(':');return`<dt>${a}</dt><dd>${b}</dd>`}).join('')+'</dl>';
else if(k=='mute')x.innerHTML=`<p class="tag">SYSTEM AUDIO → ${v.toUpperCase()}</p>`;
else if(d.x=='wave')x.innerHTML='<div class="wave" data-n="32"></div><p class="note">Waveform is decorative. No copyrighted audio is embedded.</p>';
$$('.wave',x).forEach(w=>w.innerHTML=Array.from({length:32},(_,i)=>`<i style="--i:${i}"></i>`).join(''))}
play(0);
/* Live mode + push-to-talk */
$('#live').onclick=e=>{const b=e.currentTarget,on=b.getAttribute('aria-pressed')!='true';b.setAttribute('aria-pressed',on);b.textContent=on?'LIVE MODE ● ACTIVE':'LIVE MODE ○ OFF'};
const st=$$('#pst li');const setP=n=>st.forEach((l,i)=>l.classList.toggle('on',i<=n));let held=0;
async function down(){if(held)return;held=1;setP(1);await wait(600);if(held)setP(2)}
async function up(){if(!held)return;held=0;setP(3);await wait(500);setP(4);await wait(1800);setP(-1)}
const p=$('#ptt');p.onpointerdown=down;p.onpointerup=p.onpointerleave=up;p.onkeydown=e=>{if(e.code=='Space'){e.preventDefault();down()}};p.onkeyup=e=>{if(e.code=='Space')up()};
/* Text bar + terminal (simulated) */
const CH=[1,2,8,13,15,23];let tk=0;
CH.forEach(i=>{const b=document.createElement('button');b.textContent=D[i].t;b.onclick=async()=>{const T=++tk;$$('#tchips button').forEach(x=>x.removeAttribute('aria-selected'));b.setAttribute('aria-selected',true);$('#tout').textContent='';$('#tb').className='';await type($('#tb'),D[i].m,20);await wait(400);if(T!=tk)return;$('#tout').textContent='Processing…';await wait(900);if(T!=tk)return;$('#tout').innerHTML='<b style="color:var(--a)">ELLIPSE:</b> '+(RESP[D[i].n]||'<em>recorded response not added yet</em>')};$('#tchips').append(b)});
let tt=0;
[1,2,8,13,15,23,26].forEach(i=>{const b=document.createElement('button');b.textContent=D[i].m.replace('Ellipse, ','');b.onclick=async()=>{const T=++tt,L=$('#tlog');L.innerHTML='<p><b>USER:</b> <span id="l1"></span></p>';await type($('#l1'),D[i].m,15);if(T!=tt)return;await wait(500);L.innerHTML+=`<p><b>ELLIPSE:</b> ${RESP[D[i].n]||'<em>[recorded response not added yet]</em>'}</p>`;await wait(700);if(T!=tt)return;L.innerHTML+=`<p><b>SYSTEM:</b> [illustrative] ${D[i].s.at(-1)}</p>`};$('#tcmds').append(b)});
/* Video cards (only the full recording exists) */
['Voice interaction','Application control','Gmail','Research','System controls','Spotify','Memory','Study automation'].forEach(t=>$('#vcards').insertAdjacentHTML('beforeend',`<div class="vc"><div><b>${t}</b>Clip not added yet</div></div>`));
/* Gallery */
const G=[{s:'assets/screenshots/ellipse-interface.png',c:'Interface',cap:'Ellipse desktop interface (Mark XVII): AI core, system monitor, activity log, command input.'}];
const GC=['All','Interface','Voice','Applications','Research','System control','Memory','Automation'];let gcur='All',gi=0,gl=[];
function grid(){gl=G.filter(g=>gcur=='All'||g.c==gcur);$$('#gtabs button').forEach(b=>b.setAttribute('aria-selected',b.textContent==gcur));
$('#ggrid').innerHTML=gl.length?'':'<div class="vc"><div><b>'+gcur+'</b>No screenshots added yet</div></div>';
gl.forEach((g,i)=>{const b=document.createElement('button');b.className='gi';b.innerHTML=`<img loading="lazy" src="${g.s}" alt="${g.cap}"><span>${g.c.toUpperCase()}</span>`;b.onclick=()=>show(i,1);$('#ggrid').append(b)})}
GC.forEach(c=>{const b=document.createElement('button');b.textContent=c;b.setAttribute('role','tab');b.onclick=()=>{gcur=c;grid()};$('#gtabs').append(b)});grid();
function show(i,open){gi=(i+gl.length)%gl.length;$('#limg').src=gl[gi].s;$('#limg').alt=gl[gi].cap;$('#lcap').textContent=gl[gi].c.toUpperCase()+' — '+gl[gi].cap;$('#lbi').classList.remove('z');if(open)$('#lb').showModal()}
$('#lprev').onclick=()=>show(gi-1);$('#lnext').onclick=()=>show(gi+1);$('#lclose').onclick=()=>$('#lb').close();
$('#lzoom').onclick=()=>$('#lbi').classList.toggle('z');$('#lfs').onclick=()=>$('#lb').requestFullscreen?.();
$('#lb').addEventListener('keydown',e=>{if(e.key=='ArrowLeft')show(gi-1);if(e.key=='ArrowRight')show(gi+1)});
/* Capabilities */
[['AI CONVERSATION','◈','Natural-language interaction and responses.','conv'],['APPLICATION CONTROL','▣','Open and close supported applications.','app'],['EMAIL','✉','Check and summarize supported Gmail information.','email'],['RESEARCH','⌕','Research and summarize information in real time, including live-updating results, when web/research functionality is available.','research'],['SYSTEM CONTROL','⚙','Control supported system settings such as volume.','system'],['MEMORY','◉','Save and retrieve supported personal information.','memory'],['REMINDERS','◷','Create and retrieve reminders.','remind'],['MEDIA','♫','Search and control supported music playback.','media'],['AUTOMATION','⟳','Execute supported multi-step commands and advanced automations that chain across connected apps.','auto'],['PREMIUM INTEGRATIONS','◆','Connect paid productivity, research and automation services Ellipse can act through.','premium'],['VOICE','●','Live Mode and push-to-talk interaction.','voice']]
.forEach(([t,ic,d,c])=>{const e=document.createElement('div');e.innerHTML=`<div class="ic" aria-hidden="true">${ic}</div><h3>${t}</h3><p>${d}</p><button class="btn">View Demo</button>`;$('button',e).onclick=()=>{if(c=='voice')return location.hash='voice';play(D.findIndex(x=>x.c==c));$('#demos').scrollIntoView()};$('#capgrid').append(e)});
/* Scroll reveal */
const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}}),{threshold:.08});$$('.rv').forEach(s=>io.observe(s));

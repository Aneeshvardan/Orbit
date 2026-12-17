const fs=require('fs'),assert=require('node:assert/strict'),vm=require('vm')
const nodes={},events={},node=()=>({dataset:{},value:"",querySelectorAll:()=>[],add(){},setAttribute(){},addEventListener(){},reset(){},focus(){},replaceChildren(){},append(){},get children(){return Array.from({length:4},()=>({firstChild:{},lastChild:{},setAttribute(){}}))}})
let timers=new Map(),counter=0
const tick=()=>{for(const [k,{fn,ms}] of [...timers])if(ms<5000){timers.delete(k);fn()}}
const mock={console,assert,crypto,Option:class{},localStorage:{voice:'0'},document:{querySelector:s=>nodes[s]??=node(),createElement:node,querySelectorAll:()=>[],addEventListener(k,f){events[k]=f}},setInterval(){},setTimeout(fn,ms){timers.set(++counter,{fn,ms});return counter},clearTimeout(k){timers.delete(k)},addEventListener(){},tick,events,
SpeechRecognition:class{start(){this.onstart()}abort(){this.onend()}},
speechSynthesis:{cancel(){},getVoices(){return [{voiceURI:'Daniel',name:'Daniel',lang:'en-GB'}]},speak(u){this.last=u},addEventListener(){}},SpeechSynthesisUtterance:class{},location:{origin:'file://'}}
mock.window=mock
const run=s=>vm.runInNewContext(s,mock)
const html=fs.readFileSync('index.html','utf8')
const ids=new Set(Array.from(html.matchAll(/id="([a-zA-Z0-9_-]+)"/g),m=>m[1]))
const selector=mock.document.querySelector
mock.document.querySelector=s=>{
  if(s.startsWith('#'))assert(ids.has(s.slice(1))||s==='#empty','Missing control '+s)
  return selector(s)
}
selector('canvas').getContext=()=>new Proxy({}, {get(){return ()=>({addColorStop(){}})}})
for(const [,file,inline] of html.matchAll(/<script(?: src="([^"]+)")?>([\s\S]*?)<\/script>/g)){
  run(file?fs.readFileSync(file,'utf8'):inline)
}
run(`
$('#hands').onclick()
const hear=text=>active.onresult({resultIndex:0,results:[{isFinal:true,0:{transcript:text}}]})
assert(active.continuous)
document.hidden=true;events.visibilitychange()
hear('buy milk');assert(!pending)
hear('Hey Orbit could you remind me to call Sam tomorrow at six p.m.?')
assert(pending);hear('confirm');assert(tasks[0].at.includes('T18:00'))
hear('Hey Orbit, I finished call Sam');hear('cancel');assert(!tasks[0].done)
hear('Hey Orbit snooze Sam for twenty five minutes');hear('yes')
assert(Math.abs(new Date(tasks[0].at)-Date.now()-1500000)<1500)
hear('Hey Orbit start a 25 minute timer');hear('yes');assert.equal(tasks.length,2)
hear('Hey Orbit in ten minutes remind me to stretch');hear('yes');assert.equal(tasks[2].name,'stretch')
hear('Hey Orbit remember that I like tea');hear('yes');assert(localStorage.orbitNotes.includes('tea'))
hear('Hey Orbit open Calendar');assert(pending);hear('cancel')
hear('Hey Orbit pause Spotify');assert(pending);hear('no')
active.onerror({error:'network'});tick();assert(listening)
active.onerror({error:'no-speech'});tick();assert(listening)
active.onend();tick();assert(listening)
voice=true;hear('Hey Orbit what time is it');assert(active&&speaking);hear('Hey Orbit open Notes');assert(!pending);speechSynthesis.last.onend();tick();assert(listening)
hear('stop listening');tick();assert(!hands&&!active)
$('#hands').onclick();active.onerror({error:'not-allowed'});assert(!hands);assert($('#problem').textContent.includes('Allow'))
const finish=()=>{speechSynthesis.last.onend();tick()}
$('#mic').onclick()
hear('Remind me to call mom')
assert(pending.timeFor);assert(speaking);assert(!active)
finish();assert(active&&!hands&&follow)
hear('tomorrow at six thirty pm')
assert(pending.action);finish();assert(active)
hear('Yes, please!')
assert(!pending&&!follow);finish();assert(!active)
assert(tasks.at(-1).at.endsWith('18:30:00'))
const count=tasks.length
$('#mic').onclick();hear('add eggs');finish()
active.onerror({error:'no-speech'});tick()
hear('No thanks');finish();assert(!active);assert.equal(tasks.length,count)
$('#hands').onclick()
hear('Hey Orbit add eggs');finish()
hear('Make it in eight minutes');finish()
hear('Sure');finish();assert.equal(tasks.length,count+1)
assert(Math.abs(new Date(tasks.at(-1).at)-Date.now()-480000)<1200)
hear('Hey Orbit add snacks');finish()
hear('Yes or no');assert(pending)
hear('No, cancel it');finish();assert(!pending)
hear('Hey Orbit add pretzels');finish()
deadline=Date.now()-10;hear('yes');finish();assert(!pending);assert.equal(tasks.length,count+1)
stopMic();voice=false
$('#mic').onclick();hear('add pickles');tick();assert(active)
hear('go ahead');tick();assert(!active);assert.equal(tasks.at(-1).name,'pickles')
command('add soup');tick();assert(!active);command('no')
console.log('Passed: single Speak, automatic follow-ups, answer variants, time correction, timeout and typed privacy')
console.log('Passed: background recognition, commands, timers, notes, confirmation, retry, speech recovery and permission errors')
`)
run(`
$('#mic').onclick();hear('Take a note');tick();assert(active&&pending.dictate)
hear('Meet Priya at Café Blue, 3 PM.');tick();assert(active);hear('Yes please.')
assert.equal(notes().at(-1),'Meet Priya at Café Blue, 3 PM.')
assert.equal(copyedit('i want to talk in order to help'),'I want to talk to help.')
loadDraft('Good evening everyone.')
$('#findWord').value='evening';$('#newWord').value='morning';replaceWords()
assert.equal($('#revision').value,'Good morning everyone.')
assert.equal($('#draft').value,'Good evening everyone.')
command('What is 2.5 times 4?');assert.equal($('#reply').textContent,'10')
command('What is 20 percent of 50?');assert.equal($('#reply').textContent,'10')
command('How much time is left?');assert($('#reply').textContent.includes('left'))
command('cancel my timer');command('yes');assert.equal(activeTimers().length,0)
command('start a 5 second timer');command('yes')
tasks.at(-1).at=localTime(new Date(Date.now()-5000));check()
assert(dueIds.has(tasks.at(-1).id));command('snooze it for ten minutes');command('yes')
assert(!tasks.at(-1).fired);assert(!dueIds.size)
$('#offline').checked=true;$('#offline').onchange();$('#mic').onclick()
assert(!active);assert($('#problem').textContent.includes('Local recognition'))
Recognition.prototype.processLocally=false
$('#mic').onclick();assert(active.processLocally);stopMic()
$('#offline').checked=false;$('#offline').onchange()
$('#chat').checked=true;$('#hands').onclick();hear('Hey Orbit hello');hear('What time is it?');assert($('#heard').textContent.includes('What time'))
stopMic()
$('#mic').onclick();hear('Hey Orbit');tick();hear('Remind me to call mom tomorrow');tick();hear('at 8 am');tick();hear('yeah')
const tomorrow=new Date();tomorrow.setDate(tomorrow.getDate()+1)
assert.equal(new Date(tasks.at(-1).at).toDateString(),tomorrow.toDateString())
assert(!active&&!pending)
console.log('Passed: two-turn note dictation, copy editing, arithmetic, timer actions, offline enforcement, conversational follow-up')
`)
run(`(async()=>{
let entries=[]
mac=async(action,value)=>{if(action==='reminder')entries.push(JSON.parse(value));return 'OK'}
$('#apple').checked=true
command('remind me to test alerts in five minutes');command('yes');await reminderQueue
assert.equal(entries.length,1);assert.equal(entries[0].title,'test alerts')
command('snooze test alerts for ten minutes');command('yes');await reminderQueue
assert.equal(entries.length,2);assert.equal(entries[0].id,entries[1].id)
command('complete test alerts');command('yes');await reminderQueue
assert(entries[2].done);assert.equal(entries[2].id,entries[1].id)
$('#apple').checked=false;command('remind me to do laundry in five minutes');command('yes');await reminderQueue
assert.equal(entries.length,3)
console.log('Passed: mock Reminders create, update, complete, opt-out')
})()`)

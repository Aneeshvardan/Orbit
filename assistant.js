'use strict'
const numbers='zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(' ')
function numberOf(s){
  if(/^\d+$/.test(s))return Number(s)
  if(s==='a'||s==='an')return 1
  return ({thirty:30,forty:40,fortyfive:45,fifty:50,sixty:60})[s]??numbers.indexOf(s)
}
function localTime(d){
  return new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,19)
}
function schedule(input,now=new Date()){
  input=input.replace(/ at (\d{1,2}|\w+) (thirty|fifteen|forty five|fortyfive|\d\d)(?= |$)/,(_,h,m)=>' at '+h+':'+String(numberOf(m.replace(' ',''))).padStart(2,'0'))
  const relative=input.match(/^(.+?) (?:in|for) (\w+) (seconds?|minutes?|hours?|days?)$/)
  if(relative){
    const n=numberOf(relative[2]),unit=relative[3][0]
    if(n<1||n>9999)return null
    const d=new Date(now)
    if(unit==='d')d.setDate(d.getDate()+n)
    else d.setTime(+d+n*({s:1000,m:60000,h:3600000})[unit])
    return {name:relative[1],at:localTime(d)}
  }
  const clock=input.match(/^(.+?)(?: (today|tomorrow))? at (\w+)(?::(\d\d))?\s*(am|pm)?(?: (today|tomorrow))?$/)
  if(!clock)return null
  let [,name,day,h,m='0',period,after]=clock
  day=day||after
  h=numberOf(h)
  if(h<0||h>23||+m>59||(period&&(h<1||h>12)))return null
  if(period)h=h%12+(period==='pm'?12:0)
  const d=new Date(now)
  d.setHours(h,+m,0,0)
  if(day==='tomorrow'||(!day&&d<=now))d.setDate(d.getDate()+1)
  return d<=now?null:{name,at:localTime(d)}
}
const isMacApp=typeof bridge==='function'&&!!window.webkit?.messageHandlers?.orbit
const Recognition=isMacApp?LocalMic:window.SpeechRecognition||window.webkitSpeechRecognition
const address=word=>word+(localStorage.orbitName?', '+localStorage.orbitName:'')
let active=null,hands=false,pending=null,timer,expiry,awakeUntil=0
let spokenInput=false,follow=false,deadline=0
const wake=/^(?:(?:hey|hi|hello|ok|okay) )?(?:orbit|or bit|orb it|orbits|orbitz)\b */
function clean(text){
  return text.toLowerCase().trim().replace(/[.,!?]/g,'').replace(/\s+/g,' ')
}
function answer(text){
  let s=clean(text).replace(wake,'').replace(/^(?:please |kindly )/,'').replace(/ (?:please|thanks|thank you|orbit)$/,'')
  if(/^(?:y|yes|confirm|confirmed|go ahead|do it|sure|yep|yeah|yup|okay|ok|save it|sounds good|absolutely|that's right|that’s right|correct|yes (?:please|go ahead|do it|confirm|save it)|okay go ahead)$/.test(s))return 'yes'
  if(/^(?:no|no thanks|no thank you|cancel|cancel it|no cancel|no cancel it|never mind|nevermind|nope|forget it|stop|don't|don’t|don't do it|do not|discard it)$/.test(s))return 'no'
  return ''
}
let onBreak=localStorage.orbitBreak==='1'
const wantsBreak=text=>/^(?:(?:hey )?orbit )?(?:please )?take a break(?: orbit)?(?: please)?$/.test(clean(text))
const addressed=text=>/^(?:(?:hey|hello|hi|ok|okay) )?(?:orbit|or bit)\b/.test(clean(text))
function showBreak(){
  $('#breakMode').textContent=onBreak?'Resume':'Take a break'
  $('#breakMode').setAttribute('aria-pressed',onBreak)
  $('#breakHint').hidden=!onBreak
  if(isMacApp)bridge('breakMode',onBreak?'on':'off')
  indicators()
}
function enterBreak(){
  if(isMacApp)clearScreenText()
  historyPairs=[];lastContextAt=0
  onBreak=true;localStorage.orbitBreak='1'
  requestId++;cancelAnswer(false);stopSpeaking();clearProposal();endExchange()
  $('#direct').checked=false
  $('#heard').textContent='';$('#live').textContent=''
  $('#reply').textContent='On break. Say “Orbit” when you need me.'
  showBreak()
}
function leaveBreak(){
  onBreak=false;localStorage.orbitBreak='0'
  $('#direct').checked=false
  $('#reply').textContent='Listening.'
  showBreak()
}
function yieldFloor(){
  if(onBreak)return
  requestId++;cancelAnswer(false);stopSpeaking();clearProposal();endExchange()
  setFollow()
  $('#reply').textContent='Listening…'
  if(isMacApp)bridge('followMode','follow')
}
$('#breakMode').onclick=()=>{if(onBreak){leaveBreak();if(hands)setFollow()}else enterBreak()}

let checkingIn=false,extendOnReady=false,picking=false
function followTime(){
  const seconds=Number($('#followSeconds').value)
  return [15,25,40,60].includes(seconds)?seconds*1000:25000
}
function endExchange(){
  checkingIn=false;extendOnReady=false;awakeUntil=0
  if(isMacApp&&hands)bridge('followMode','wake')
  indicators()
}
function setFollow(){
  if(onBreak)return
  awakeUntil=Date.now()+followTime()
  if(!speaking)indicators()
}
function finishAction(text){
  if(onBreak)return
  const ask=hands&&$('#chat').checked&&$('#checkIn').checked&&!pending
    &&!/(cancelled|couldn’t|unavailable|failed|permission|muted|unsupported|unknown)/i.test(text)
  checkingIn=ask
  reply(ask?text+' Anything else?':text)
}
function setupConversation(){
  $('#followSeconds').value=localStorage.orbitSeconds||'25'
  $('#checkIn').checked=localStorage.orbitCheckIn!=='0'
  $('#pauseSeconds').value=localStorage.orbitPause||'1.6'
  $('#followSeconds').onchange=()=>{localStorage.orbitSeconds=$('#followSeconds').value;if(awakeUntil)setFollow()}
  $('#checkIn').onchange=()=>{localStorage.orbitCheckIn=+$('#checkIn').checked;checkingIn=false}
  $('#pauseSeconds').onchange=()=>{
    localStorage.orbitPause=$('#pauseSeconds').value
    if(isMacApp)bridge('speechPause',$('#pauseSeconds').value)
  }
  if(!isMacApp)$('#pauseChoice').hidden=true
}
setupConversation()

function reply(text){
  if(onBreak)return
  if(isMacApp&&!pending&&!/^(?:Yes, |Listening|Alright, |Cancelled)/.test(text)){lastSpokenAnswer=text;resumeText=''}
  logTurn('Orbit',text)
  $('#reply').textContent=text
  if(hands&&!pending&&$('#chat').checked)setFollow()
  if(voice)say(text)
}
function endNoteCapture(){
  if(!pending?.note)return
  if(pending.polishing){$('#yes').disabled=false;bridge('cancelAnswer').catch(()=>{})}
  clearTimeout(pending.reviewTimer)
  if(isMacApp&&pending.note.capturing)bridge('dictation','off')
  $('#yes').textContent='Yes'
}
function clearProposal(){
  endNoteCapture()
  const close=follow&&!hands
  pending=null;follow=false;deadline=0
  clearTimeout(expiry)
  $('#confirm').hidden=true
  if(close)pauseMic()
  indicators()
}
function armDeadline(ms=pending?.note?90000:30000){
  clearTimeout(expiry)
  deadline=Date.now()+ms;updateDeadline()
  expiry=setTimeout(expireProposal,ms)
}
function expireProposal(){
  if(!pending)return
  clearProposal()
  reply('Time is up. Nothing was changed.')
}
function askTurn(question,action,{timeFor='',adjust='',timerLabel='',dictate=false,listen=false,day=''}={}){
  clearTimeout(expiry)
  endNoteCapture()
  pending={action,question,timeFor,adjust,timerLabel,dictate,listen,day}
  follow=hands||spokenInput
  $('#confirm').hidden=false
  $('#yes').hidden=!!timeFor||dictate||listen
  $('#question').textContent=question
  // Include time for speech playback even when a browser loses its end event.
  armDeadline(voice?Math.max(45000,question.length*180+30000):30000)
  reply(question)
  if(!speaking)resumeMic(120)
}
function propose(text,action,options){
  askTurn(text+' Say yes or no.',action,options)
}
function askTime(name,timerLabel='',day=''){
  askTurn('When should I remind you to '+name+(day?' '+day:'')+'?',null,{timeFor:name,timerLabel,day})
}
function timeResponse(name,s){
  let when=normalize(s.replace(/^(?:no |actually )?(?:make (?:that|it) |change (?:that|it) to |move it to |instead |set it (?:for|to) )?/,'').replace(/ instead$/,''))
  if(/^(?:\w+ )?(?:seconds?|minutes?|hours?|days?)$/.test(when))when='in '+when
  if(/^(?:\d|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|noon|midnight)/.test(when))when='at '+when
  if(/^(today|tomorrow) (?!at )/.test(when))when=when.replace(' ',' at ')
  return normalize(name+' '+when)
}
function describeTime(at){
  const d=new Date(at),now=new Date(),next=new Date()
  next.setDate(next.getDate()+1)
  const day=d.toDateString()===now.toDateString()?'today':d.toDateString()===next.toDateString()?'tomorrow':d.toLocaleDateString(undefined,{month:'short',day:'numeric'})
  return day+' at '+d.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'})
}
function addDraft(body,draft,timerLabel=''){
  const relative=body.match(/ (?:in|for) (\w+ (?:seconds?|minutes?|hours?|days?))$/)
  const label=timerLabel?'Start a '+relative[1]+' timer?':draft.at?'Remind you to '+draft.name+' '+(relative?'in '+relative[1]:describeTime(draft.at))+'?':'Add '+draft.name+' to your list?'
  propose(label,()=>{
    if(relative&&draft.at)draft=schedule(body)
    if(draft.at&&new Date(draft.at)<=Date.now())return askTime(draft.name)
    if(timerLabel)draft.name=relative[1]+' timer'
    const t={...draft,id:crypto.randomUUID(),done:false,fired:false,isTimer:!!timerLabel}
    tasks.push(t)
    mode=0;save()
    finishAction(timerLabel?'Timer started.':draft.at?'Reminder set for '+draft.name+'.':'Added '+draft.name+'.')
  },{adjust:draft.name,timerLabel})
}
function command(raw,requireWake=false,microphone=false){
  const previous=spokenInput
  spokenInput=microphone
  try{return handle(raw,requireWake)}finally{spokenInput=previous}
}
function handle(raw,requireWake){
  const text=clean(raw)
  if(!text)return
  if(onBreak){
    if(spokenInput&&!addressed(text))return
    if(wantsBreak(text))return
    leaveBreak()
  }
  if(wantsBreak(text)&&(!requireWake||addressed(text)||text.includes('orbit')||awakeUntil>Date.now())){enterBreak();return}
  const keyed=wake.test(text)
  const original=raw.trim().replace(/^(?:(?:hey|hi|hello|ok|okay) )?(?:orbit|or bit|orb it|orbits|orbitz)\b[,!. ]*/i,'').replace(/^(?:(?:can|could|would|will) you |please |kindly )+/i,'')
  const s0=text.replace(wake,'').replace(/^(?:(?:can|could|would|will) you |please |kindly )+/,'').replace(/ please$/,'')
  if(keyed&&/^(?:stop|pause|listen|wait|hold on|enough|stop talking|stop speaking|let me speak|let me talk)$/.test(s0)){
    yieldFloor();return
  }
  if(picking&&(!requireWake||keyed)&&/^(cancel|cancel it|close (?:the )?(?:dialog|file picker)|never mind)$/.test(s0)){bridge('cancelPicker');return}
  if(s0==='stop listening'){cancelAnswer(false);if(isMacApp)localStorage.macPaused='1';stopMic();return reply('Microphone off.')}
  if(waiting&&/^(?:stop|cancel|stop thinking|cancel that|never mind|nevermind)$/.test(s0)){cancelAnswer();return}
  if(pending&&Date.now()>=deadline)return expireProposal()
  const decision=answer(raw)
  if(requireWake&&!keyed&&Date.now()>awakeUntil&&!pending)return
  if(pending&&requireWake&&!keyed&&!decision&&!pending.timeFor&&!pending.dictate&&!pending.note&&!/^(?:actually|make |change |move it |no |instead |in |at |tomorrow |today )/.test(s0))return
  cancelAnswer(false)
  if(!pending&&/^(?:new topic|start a new topic|change the subject)$/.test(s0)){
    resetTopic();return reply('What would you like to talk about?')
  }
  const more=checkingIn&&Date.now()<=awakeUntil&&!pending
  checkingIn=false;extendOnReady=false;awakeUntil=0
  logTurn('You',raw)
  $('#heard').textContent=(spokenInput?'Heard “':'You wrote “')+raw+'”'
  if(more&&decision==='yes')return reply('What else can I help with?')
  if(more&&(decision==='no'||/^(?:no that[’']?s all|nothing else|no i[’']?m good|i[’']?m good|that[’']?s it|no that[’']?s it)$/.test(s0))){
    reply(address('Alright')+'.');endExchange();return
  }
  if(pending){
    const turn=pending
    if(turn.note)return handleNote(turn,raw,s0,decision)
    if(decision==='no'){clearProposal();return reply('Cancelled.')}
    if(turn.listen){clearProposal();return command(raw,false,spokenInput)}
    if(turn.dictate){
      const note=raw.trim()
      propose('Save this note? “'+note+'”',()=>{saveNote(note);finishAction('Saved in your notebook.')})
      return
    }
    if(decision==='yes'&&turn.action){clearProposal();return turn.action()}
    if(turn.timeFor||turn.adjust){
      let body=timeResponse(turn.timeFor||turn.adjust,s0)
      if(turn.day&&!/ (today|tomorrow) /.test(body)&&body.includes(' at '))body=body.replace(' at ',' '+turn.day+' at ')
      const draft=schedule(body)
      if(draft&&draft.name===(turn.timeFor||turn.adjust)&&(!turn.timerLabel||/ (in|for) /.test(body))){
        return addDraft(body,draft,turn.timerLabel)
      }
    }
    if(requireWake&&!keyed&&!turn.timeFor)return
    if(turn.timeFor)return askTime(turn.timeFor,turn.timerLabel,turn.day)
    reply('I didn’t catch that. Please say yes or no.')
    if(!speaking)resumeMic(120)
    return
  }
  if(/^(?:never mind|nevermind|that[’']?s all|go back to sleep|end conversation)$/.test(s0)){
    reply(address('Alright')+'.')
    endExchange();return
  }
  if(!s0){
    if(!hands&&spokenInput){askTurn('What would you like me to do?',null,{listen:true});return}
    setFollow();return reply(address('Yes')+'?')
  }
  let s=more?s0.replace(/^(?:yes|yeah|sure|yep) (?:please )?/,''):s0
  requestId++
  if(isMacApp&&personalCommand(s,original))return
  if(isMacApp&&macControls(s,original))return
  if(/^(?:open|pick|choose|select|browse for|show me|help me open) (?:(?:a|the|my|an) )?(?:file|document|pdf|file picker|file browser)(?: (?:for me|on my mac))?$/.test(s))return chooseFile()
  if(/^(?:send|write and send) (?:a |an )?(?:email|e-mail|message)\b/.test(s))return reply('I can help draft the text, but I can’t send it.')
  if(deskCommand(s,original))return
  if(extra(s))return
  s=normalize(s)
  const list=openTasks().sort((a,b)=>(a.at||'z').localeCompare(b.at||'z'))
  const describe=t=>t.name+(t.at?', '+stamp(t):'')
  if(/^(give me a briefing|briefing|list tasks|read my tasks|what[’']?s on my list)$/.test(s))
    return reply(list.length?list.map(describe).join('. '):'Your list is clear.')
  if(/^(what[’']?s next|what is next|next task)$/.test(s))return reply(list.length?'Next up, '+describe(list[0]):'Your list is clear.')
  if(s==='what time is it')return reply(new Date().toLocaleTimeString([],{hour:'numeric',minute:'2-digit'}))
  if(/^(complete|snooze) /.test(s)){
    const snooze=s.startsWith('snooze '),name=s.replace(/^(complete|snooze) /,'')
    const change=snooze?schedule(name):{name}
    if(!change)return reply('Try snooze call Sam for ten minutes.')
    const exact=list.filter(t=>t.name.toLowerCase()===change.name)
    const matches=/^(?:it|that|this|the reminder)$/.test(change.name)?list.filter(t=>dueIds.has(t.id)):exact.length?exact:list.filter(t=>t.name.toLowerCase().includes(change.name))
    if(matches.length!==1)return reply('I need one matching open task. Check the task name.')
    const t=matches[0],before=JSON.stringify(t)
    return propose(snooze?'Move '+t.name+' to '+stamp(change)+'?':'Complete '+t.name+'?',()=>{
      if(!tasks.includes(t)||JSON.stringify(t)!==before)return reply('Task changed. Please try again.')
      if(snooze)Object.assign(t,{at:change.at,fired:false})
      else t.done=true
      save();finishAction(snooze?'Reminder moved.':'Task completed.')
    })
  }
  if(/^(add |remind me to )/.test(s)){
    const body=s.replace(/^(add (?:a task (?:to )?)?|remind me to )/,'')
    const draft=schedule(body)||(s.startsWith('add ')&&!/ (in|for) \w+ (seconds?|minutes?|hours?|days?)$/.test(body)?{name:body,at:''}:null)
    if(!body||body.length>220)return reply('Please give me a shorter task name.')
    if(!draft){
      const missing=body.match(/^(.+) (today|tomorrow)$/)
      if(missing)return askTime(missing[1], '',missing[2])
      return askTime(body)
    }
    return addDraft(body,draft)
  }
  askLocal(original)
}
$('#yes').onclick=()=>{if(pending)command(pending.note?.capturing?'review note':'confirm')}
$('#no').onclick=()=>{if(pending)command('cancel')}
function normalize(s){
  return s.replace(/^(?:give me |show me |read |tell me )?(?:my |a |the )?(?:daily |morning |evening )?(?:briefing|tasks|schedule|to do list|agenda|reminders)(?: for today)?$|^plan my day$/,'briefing')
    .replace(/^(?:what do i (?:need|have) to do|what[’']?s on my plate|what have i got)(?: today)?$/,'briefing')
    .replace(/^(?:what should i do next|what comes next|what[’']?s my next (?:task|reminder)|what is my next task)$/,'next task')
    .replace(/^(?:tell me the time|time|what[’']?s the time|what is the time)$/,'what time is it')
    .replace(/^(?:i finished|i completed|i[’']?ve finished|i did|finish|check off|cross off|done with|i am done with|i[’']?m done with) /,'complete ')
    .replace(/^mark (.+?) (?:as )?(?:done|complete|completed)$/,'complete $1')
    .replace(/^(?:delay|postpone|push back|reschedule|move) (.+?) (?:by|for|to) /,'snooze $1 for ')
    .replace(/^(?:i need to|i have to|i want to|create a task to|add a reminder to|add task|don[’']?t let me forget to|make sure i|remember to) /,'add ')
    .replace(/^add (.+?) to (?:my |the )?(?:list|to do list|checklist)$/,'add $1')
    .replace(/^(?:set |create )?(?:a )?reminder (?:for me )?to /,'remind me to ')
    .replace(/^(in .+?|(?:tomorrow |today )?at .+?) remind me to (.+)$/,'remind me to $2 $1')
    .replace(/^remind me (in .+?|(?:tomorrow |today )?at .+?) to (.+)$/,'remind me to $2 $1')
    .replace(/\bhalf an hour$/,'30 minutes').replace(/\bquarter of an hour$/,'15 minutes')
    .replace(/\b(mins?|hrs?)$/,x=>x.startsWith('m')?'minutes':'hours')
    .replace(/\b(twenty|thirty|forty|fifty)[ -](one|two|three|four|five|six|seven|eight|nine)\b/g,(_,a,b)=>numberOf(a)+numberOf(b))
    .replace(/\bat noon$/,'at 12 pm').replace(/\bat midnight$/,'at 12 am')
}
const apps='Calendar Notes Reminders Music Spotify Weather Calculator Maps Safari Finder Messages Photos Mail Pages Numbers Keynote Cursor'.split(' ').concat(['Google Chrome','System Settings'])
let historyPairs=[], lastContextAt=0
async function mac(action,value){
  if(isMacApp){
    try{return await bridge(action,value)}catch{return action==='ask'?'MODEL_SERVICE':'Mac action unavailable.'}
  }
  if(location.origin!=='http://127.0.0.1:8765')return 'Open Start Orbit.command for Mac controls and local AI.'
  try{
    const response=await fetch('/command',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,value})})
    if(response.ok)return await response.text()
  }catch{}
  return 'Restart Orbit with Start Orbit.command to connect to the Mac helper.'
}
let requestId=0,waiting=false,lastQuestion='',lastAnswer=''
function cancelAnswer(showMessage=true){
  if(!waiting)return
  requestId++;waiting=false;$('#stopAnswer').hidden=true
  if(isMacApp)bridge('cancelAnswer').catch(()=>{})
  if(showMessage)$('#reply').textContent='Stopped. Ready when you are.'
}
$('#stopAnswer').onclick=()=>cancelAnswer()
function boilerplate(text){
  return /\b(?:i['’]m|i am|this is) orbit\b/i.test(text)&&/personal assistant|help you with|let me know|your mac/i.test(text)
}
function followText(question){
  return clean(question).replace(/^(?:(?:okay|ok|so|well|please|then|can you|could you|would you|will you) )+/,'').replace(/ please$/,'')
}
function wantsExample(question){
  return /^(?:(?:give|show|tell) (?:me |us )?|provide )?(?:(?:a|an|one|another|some) )?(?:(?:simple|real[- ]world|practical|concrete|quick) )?examples?(?: of (?:that|this|it))?$/.test(followText(question))
}
function promptFor(question,interruption=false){
  const context=[]
  if(isMacApp&&!interruption){const style=stylePrompt(question);if(style)context.push(style)}
  if(!interruption&&/\b(my (?:tasks|notes|reminders|schedule|day)|what do i have|my agenda)\b/i.test(question)){
    context.push('Local reference data: '+JSON.stringify({upcoming:openTasks().slice(0,5).map(t=>[t.name,t.at]),recentNotes:notes().slice(-2).map(n=>n.slice(0,150))}).slice(0,600))
  }
  const followUp=/\b(it|that|those|this|they|them|there|more|another|again|why|simpler|previous|continue|he|she|his|her|instead|both|former|latter)\b|^(?:and |but |what about |how about |compare |give me an example|go on|elaborate|in simpler terms)/i
  const example=wantsExample(question)
  if(Date.now()-lastContextAt>300000||(!interruption&&!example&&!followUp.test(followText(question))))historyPairs=[]
  if(example&&historyPairs.length){
    const topic=historyPairs[0].split('\nAnswer:')[0].replace(/^Question: /,'')
    question='Give one concrete, everyday example illustrating the topic of this earlier question: '+JSON.stringify(topic)+'. Start directly with the example. Use at most two short sentences. Do not repeat the previous explanation or give another example.'
  }
  if(historyPairs.length){
    context.push('Recent exchanges for context only:\n'+historyPairs.map(pair=>pair.slice(0,450)).join('\n'))
  }
  return context.length?context.join('\n')+'\nCurrent question: '+question:question
}
let modelReplyInProgress=false
async function askLocal(question,interruption=false){
  if(wantsExample(question)&&(!historyPairs.length||Date.now()-lastContextAt>300000)){
    historyPairs=[]
    return reply('What topic would you like an example of?')
  }
  const id=++requestId
  waiting=true
  $('#stopAnswer').hidden=false
  $('#reply').textContent='Thinking…'
  const start=Date.now()
  let timeout
  const answer=await Promise.race([
    mac('ask',promptFor(question,interruption)),
    new Promise(resolve=>{timeout=setTimeout(()=>resolve('MODEL_TIMEOUT'),14000)})
  ])
  clearTimeout(timeout)
  if(id!==requestId)return
  waiting=false;$('#stopAnswer').hidden=true
  if(pending)return
  if(answer==='MODEL_TIMEOUT'&&isMacApp)bridge('cancelAnswer').catch(()=>{})
  if(unavailable(answer)){
    const msg=modelMessage(answer||'MODEL_REQUEST_FAILED')
    $('#brain').textContent=msg
    return reply(msg)
  }
  let text=withoutLabel(answer).replace(/^(?:(?:hey|hi|hello)[, ]+(?:[a-z]+)?[!. ,]+)?(?:i['’]m|i am|this is) orbit[.!]\s+/i,'')
  if(wantsExample(question)&&/\b(?:as an ai (?:chatbot|language model)|ai chatbot developed by apple)\b/i.test(text)){
    return reply('I couldn’t get a useful example. Which part would you like me to illustrate?')
  }
  if(wantsExample(question)){
    const sentences=text.split(/(?<=[.!?])\s+/)
    const start=sentences.findIndex(s=>/^(?:for (?:example|instance)|(?:a |one )?(?:concrete,? |everyday |simple |practical )*example\b|imagine\b|consider\b)/i.test(s))
    text=sentences.slice(Math.max(0,start),Math.max(0,start)+2).join(' ')
  }
  if(!text||boilerplate(answer)||(text.length>75&&clean(text)===lastAnswer&&clean(question)!==lastQuestion)){
    historyPairs=[]
    return reply('I missed your question. I’ve cleared the previous context. Could you rephrase it?')
  }
  lastAnswer=clean(text);lastQuestion=clean(question)
  lastContextAt=Date.now()
  historyPairs=[...historyPairs,'Question: '+question+'\nAnswer: '+text].slice(-3)
  $('#brain').textContent='Last local answer took '+((Date.now()-start)/1000).toFixed(1)+' seconds.'
  modelReplyInProgress=true
  try{reply(text)}finally{modelReplyInProgress=false}
}
async function chooseFile(){
  if(!isMacApp)return reply('Open Orbit.app to choose a file on this Mac.')
  if(picking)return reply('The file picker is still open.')
  const id=requestId
  picking=true
  $('#reply').textContent='Choose a file or say “Orbit, cancel”.'
  try{
    const message=await mac('pickFile','')
    if(id===requestId&&!pending)finishAction(message)
  }finally{picking=false}
}
function extra(s){
  let m
  if(/^(?:hi|hello|hey|good morning|good evening)$/.test(s))reply('Hey'+(localStorage.orbitName?', '+localStorage.orbitName:'')+'. What’s on your mind?')
  else if(/^(?:what day is it|what[’']?s (?:today[’']?s |the )?date|date|what is the date)(?: today)?$/.test(s))reply(new Date().toLocaleDateString(undefined,{dateStyle:'full'}))
  else if((m=s.match(/^(?:start|set|create|give me) (?:a |an )?(?:timer for (.+)|(.+) timer)$/))){
    const duration=m[1]||m[2]
    const body=normalize('timer in '+duration),draft=schedule(body)
    if(!draft){reply('Try a timer for five minutes.');return true}
    addDraft(body,draft,'timer');return true
  }
  else if(/^(?:what do you remember|(?:read|show|list)(?: me)? (?:my )?notes)$/.test(s))reply(JSON.parse(localStorage.orbitNotes||'[]').join('. ')||'No notes saved.')
  else if((m=s.match(/^(play|resume|pause|next|previous|skip)(?: the)?(?: track| song)?(?: on| in)? (spotify|apple music|music)$/))){
    const player=m[2]==='spotify'?'Spotify':'Music',op=({resume:'play',skip:'next'})[m[1]]||m[1]
    propose(op+' on '+player+'?',async()=>finishAction(await mac(player,op)))
  }
  else if((m=s.match(/^(?:open|launch|start|show me|bring up) (?:my |the )?(.+?)(?: app)?$/))||/^(?:what[’']?s|how[’']?s|what is) the weather(?: like)?(?: today)?$/.test(s)){
    const target=m?m[1].replace(/ for me$/,''):'weather'
    const app=apps.find(a=>a.toLowerCase()===target)||({chrome:'Google Chrome',settings:'System Settings','apple music':'Music'})[target]
    if(!app){
      if(/^open /.test(s)&&isMacApp){chooseFile();return true}
      return false
    }
    else propose('Open '+app+'?',async()=>finishAction(await mac('open',app)))
  }
  else if(/^(?:clear chat|forget this conversation)$/.test(s)){clearChat()}
  else return false
  return true
}
$('#send').onclick=()=>{const text=$('#ask').value.trim();if(text){$('#ask').value='';command(text)}}
$('#ask').onkeydown=e=>{if(e.key==='Enter')$('#send').click()}

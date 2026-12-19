'use strict'
const bridge=(action,value='',details={})=>window.webkit.messageHandlers.orbit.postMessage({action,value,...details})
let stream=null,localVoices=[],playback=null,utteranceID=0
class LocalMic {
  processLocally=true
  start(){
    stream=this
    bridge('listen',this.lang).catch(()=>{if(stream===this)this.onerror({error:'audio-capture'})})
  }
  abort(){
    if(stream===this){stream=null;bridge('pause')}
  }
}
const localSpeaker={
  getVoices:()=>localVoices,
  addEventListener(){},
  cancel(){if(playback){playback=null;bridge('quiet')}},
  speak(u){
    playback=u;spokenOffset=0
    if(hands&&$('#chat').checked&&modelReplyInProgress&&!pending)$('#state').textContent='SPEAKING · ASK A QUESTION'
    const id=++utteranceID
    bridge('speak','',{id,text:u.text,conversation:hands&&$('#chat').checked&&modelReplyInProgress&&!pending,voice:u.voice?.voiceURI||'',rate:u.rate,volume:u.volume}).catch(()=>{if(playback===u){playback=null;u.onerror()}})
  }
}
window.nativeEvent=(kind,value)=>{
  if(kind==='meeting'){meetingChanged(value);return}
  if(kind==='profile'){profileState(value);return}
  if(kind==='progress'){
    const [id,offset]=value.split('/').map(Number)
    if(id===utteranceID&&playback)spokenOffset=offset
    return
  }
  if(meetingMode&&['words','interruptedWords','ready'].includes(kind))return
  if(kind==='noteActivity'&&pending?.note?.capturing&&!speaking)noteActivity(pending)
  if(kind==='ready'&&stream){
    if(extendOnReady&&hands&&!pending){extendOnReady=false;setFollow()}
    stream.onstart()
    bridge('followMode',pending||awakeUntil>Date.now()?'follow':'wake')
    if(value)$('#privacy').textContent='On this Mac · '+value.replace('_','-')+' · Close the window to keep listening in the menu bar.'
  }
  if(kind==='panelClosed'||kind==='wake'){
    if(kind==='wake')endExchange()
    if(hands&&!active&&!speaking)resumeMic(150)
  }
  if((kind==='restart'||kind==='toggle')&&listeningMode()!=='always'){showSetup();return}
  if(kind==='restart'){
    stopSpeaking();pauseMic();hands=true;localStorage.macPaused='0';startMic()
  }
  if(kind==='retry'){listening=false;indicators();problem(value)}
  if(kind==='error'){
    if(stream)stream.onerror({error:'audio-capture'})
    problem(value)
  }
  if(kind==='takeBreak'){enterBreak();return}
  if(kind==='interrupt'&&Number(value)===utteranceID&&playback){
    if(playback.text===lastSpokenAnswer)resumeText=playback.text.slice(spokenOffset)
    playback=null
    clearTimeout(speechTimer);utterance=null;speaking=false
    listening=true;indicators()
    return
  }
  if(kind==='interruptedWords'&&stream){
    if(!addressed(value)&&!wantsBreak(value)){
      if(!hands||!$('#chat').checked||pending||onBreak||meetingMode||speaking||waiting)return
      const question=value.trim()
      if(!question)return
      logTurn('You',question)
      $('#heard').textContent='Heard “'+question+'”'
      endExchange()
      askLocal(question,true)
      return
    }
    if(wantsBreak(value)){enterBreak();return}
    if(!addressed(value))return
    if(onBreak)leaveBreak()
    const rest=clean(value).replace(wake,'')
    if(pending?.note){
      armDeadline(90000)
      if(rest&&!/^(?:stop|pause|wait|listen|hold on|stop talking|stop speaking)$/.test(rest))command(rest,false,true)
      return
    }
    yieldFloor()
    if(!rest||/^(?:stop|pause|listen|wait|hold on|enough|stop talking|stop speaking|let me speak|let me talk)$/.test(rest))return
    const next=rest.replace(/^(?:stop talking|stop speaking|listen|hold on|wait|stop) (?!listening\b|my timer\b|the timer\b|timer\b)(?:and )?/,'')
    command(next===rest?value:next,false,true);return
  }
  if(kind==='words'&&stream&&!speaking){
    let phrase=value.trim()
    if(onBreak&&!addressed(phrase))return
    stream.onresult({resultIndex:0,results:[{isFinal:true,0:{transcript:phrase}}]})
  }
  if(kind==='spoken'&&Number(value)===utteranceID&&playback){
    const u=playback;playback=null;u.onend()
  }
  if(kind==='toggle'){
    if(active||hands||follow)$('#mic').click()
    else $('#hands').click()
  }
  if(kind==='quiet')stopSpeaking()
}
async function bootMac(){
  $('#shortcutsMac').hidden=false
  $('#allowedNames').value=localStorage.orbitShortcutNames||''
  $('#saveNames').onclick=()=>{
    const names=$('#allowedNames').value.split('\n').map(n=>n.trim()).filter(Boolean)
    if(names.some(n=>n.length>100))return $('#namesStatus').textContent='Use names of 100 characters or less.'
    localStorage.orbitShortcutNames=[...new Set(names)].join('\n')
    $('#namesStatus').textContent='Saved on this Mac.'
  }
  $('#offline').checked=true;$('#offline').disabled=true
  $('#pack').hidden=true
  $('#chat').checked=localStorage.macChat!=='0'
  $('#chat').addEventListener('change',()=>{localStorage.macChat=+$('#chat').checked})
  $('#privacy').textContent='On-device recognition only. Close this window to keep Orbit in the menu bar.'
  $('#test').textContent='Check microphone'
  $('#test').onclick=()=>{if(!active)$('#mic').click();else problem('The microphone is active. Say “Orbit”.')}
  $('#bell').onclick=async()=>{
    alerts=!alerts&&(await bridge('notify'))==='granted'
    localStorage.alerts=+alerts;toggles()
  }
  alerts=localStorage.alerts==='1';toggles()
  $('#reply').textContent=onBreak?'On break. Say “Orbit” when you need me.':address('Hi')+'. Ready when you are.'
  $('#mic').onclick=()=>{
    if(active||hands||follow){stopSpeaking();stopMic();localStorage.macPaused='1';problem('Microphone off.');return}
    if(listeningMode()==='text')return
    hands=listeningMode()==='always';localStorage.macPaused='0';awakeUntil=hands?Date.now()+followTime():0
    stopSpeaking();startMic()
  }
  $('#hands').addEventListener('click',()=>{localStorage.macPaused=hands?'0':'1'})
  $('#mic').addEventListener('click',()=>{if(!active&&!hands)localStorage.macPaused='1'})
  const load=async()=>{
    localVoices=(await bridge('voices')).map(v=>({...v,localService:true}))
    voices()
  }
  setupPersonal()
  await setMeeting()
  await profileAction('status')
  const installed=await bridge('appNames')
  if(Array.isArray(installed))knownApps=installed
  await bridge('speechPause',$('#pauseSeconds').value)
  $('#brain').textContent=await bridge('modelStatus')
  const login=await bridge('login')
  $('footer').textContent='Stored on your Mac · '+login+' · Quit from the Orbit menu'
  await load()
  profileReady()
}

let knownApps=[]
const appKey=s=>s.toLowerCase().replace(/[^a-z0-9]/g,'')
function macControls(s,original){
  let m
  function perform(action,value=''){
    const id=requestId
    mac(action,value).then(result=>{
      if(id!==requestId||pending)return
      if(['running','front','battery'].includes(action)||value==='read')reply(result)
      else finishAction(result)
    })
  }
  if(/^(?:what(?:'s|’s| is) (?:my |the )?(?:battery(?: level| percentage)?|charge)|battery(?: status| level| percentage)?|how much battery (?:is left|do i have))$/.test(s))perform('battery')
  else if(/^(?:what apps are (?:open|running)|list (?:my )?(?:open |running )?apps|what is running)$/.test(s))perform('running')
  else if(/^(?:what app am i (?:in|using)|which app is active|active app)$/.test(s))perform('front')
  else if(/^(?:what(?:'s|’s| is) (?:my |the )?volume|volume level)$/.test(s))perform('volume','read')
  else if((m=s.match(/^(mute|unmute)(?: my mac| the sound| the volume| audio)?$/)))perform('volume',m[1])
  else if((m=s.match(/^(?:set |turn )?(?:my |the )?(?:system )?volume(?: to| at)? (\d{1,3})(?: ?%| percent)?$/))){
    if(+m[1]>100)reply('Pick a volume between zero and one hundred.')
    else if(+m[1]>70)propose('Set the volume to '+m[1]+' percent?',()=>perform('volume',m[1]))
    else perform('volume',m[1])
  }
  else if((m=s.match(/^(?:open|show|go to|take me to) (?:my |the )?(downloads|documents|desktop|movies|pictures|music folder)(?: folder)?(?: for me)?$/)))perform('folder',m[1].replace(' folder',''))
  else if((m=s.match(/^(?:run|start) (?:my )?shortcut (.+)$/))){
    const found=(localStorage.orbitShortcutNames||'').split('\n').filter(n=>n&&clean(n)===m[1])
    if(found.length!==1)reply('Choose a unique permitted name in Mac controls and Shortcuts first.')
    else propose('Run the Apple shortcut '+found[0]+'?',()=>perform('shortcut',found[0]))
  }
  else if((m=original.match(/^(?:search (?:the web |online )?for|look up|google) (.+)$/i))){
    const query=m[1].trim()
    propose('Search DuckDuckGo online for “'+query+'”?',()=>perform('webSearch',query))
  }
  else if((m=s.match(/^(?:switch to|bring up|open|launch|start|go to) (?:the )?(.+?)(?: app)?(?: for me)?$/))){
    const key=appKey(m[1])
    const alias=({chrome:'googlechrome',settings:'systemsettings',vscode:'visualstudiocode',applemusic:'music'})[key]||key
    const matches=knownApps.filter(n=>appKey(n)===alias)
    if(matches.length!==1)return false
    const target=matches[0]
    if(/^switch to /.test(s))perform('launchApp',target)
    else propose('Open '+target+'?',()=>perform('launchApp',target))
  }
  else return false
  return true
}

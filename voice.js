'use strict'
const synth=isMacApp?localSpeaker:window.speechSynthesis
let speaking=false, utterance, speechTimer, retry=0, starting=false, listening=false
const problem=text=>$('#problem').textContent=text
function voices(){
  const choices=(synth?.getVoices()||[]).filter(v=>v.lang.startsWith('en')&&(!$('#offline').checked||v.localService))
  const preferred=['Daniel','Rishi','Aman','Eddy','Reed','Alex','Google UK English Male']
  const rank=v=>{const i=preferred.findIndex(n=>v.name.startsWith(n));return i<0?99:i}
  choices.sort((a,b)=>rank(a)-rank(b))
  $('#speaker').replaceChildren(...choices.map(v=>new Option(v.name+' · '+v.lang,v.voiceURI)))
  if(!choices.length)$('#speaker').add(new Option('System default',''))
  if(choices.some(v=>v.voiceURI===localStorage.speaker))$('#speaker').value=localStorage.speaker
}
voices()
synth?.addEventListener('voiceschanged',voices)
for(const id of ['speaker','speed','volume','lang']){
  const control=$('#'+id)
  if(id!=='speaker'&&localStorage[id])control.value=localStorage[id]
  control.onchange=()=>{localStorage[id]=control.value;if(id==='lang'&&hands){pauseMic();resumeMic()}}
}
function stopSpeaking(){
  clearTimeout(speechTimer);utterance=null;speaking=false;synth?.cancel();resumeMic()
}
function withoutLabel(text){
  return String(text).trim().replace(/^(?:(?:\*{0,2}|\[)(?:orbit|assistant|answer)(?:\*{0,2}|\])\s*[:：·—–-]\s*\**\s*|\[orbit\]\s*|orbit[,!.]\s+|orbit\s*\n\s*)+/i,'').trim()
}
function speakOrbit(text){
  if(onBreak||(isMacApp&&(meetingMode||training)))return
  text=withoutLabel(text)
  if(!text)return
  if(!synth)return problem('Speech playback unavailable.')
  stopSpeaking()
  // Keep an established microphone session alive across background replies.
  if(!hands)pauseMic()
  if(isMacApp)listening=false
  speaking=true;indicators()
  const u=utterance=isMacApp?{text,conversational:modelReplyInProgress&&!pending}:new SpeechSynthesisUtterance(text)
  u.voice=synth.getVoices().find(v=>v.voiceURI===$('#speaker').value)||null
  if($('#offline').checked&&!u.voice?.localService){
    speaking=false;utterance=null;resumeMic()
    return problem('No local voice available. Offline replies will appear as text.')
  }
  u.lang=u.voice?.lang||'en-GB';u.pitch=1.04;u.rate=+$('#speed').value;u.volume=+$('#volume').value
  const turn=pending
  u.onend=u.onerror=()=>{
    if(utterance!==u)return
    utterance=null;speaking=false;clearTimeout(speechTimer)
    if(turn&&turn===pending)armDeadline()
    if(hands&&!pending&&awakeUntil){
      if(isMacApp&&active){extendOnReady=true;listening=false}
      else setFollow()
    }
    resumeMic(90)
  }
  speechTimer=setTimeout(stopSpeaking,Math.max(12000,text.length*160))
  try{synth.speak(u)}catch{u.onerror();problem("Speech playback unavailable. You can still answer.")}
}
$('#preview').onclick=()=>say('Take your time. I’m here when you need me.')
$('#quiet').onclick=stopSpeaking
function indicators(){
  $('#hands').setAttribute('aria-pressed',hands)
  $('#mic').setAttribute('aria-pressed',!!active)
  $('#mic').textContent=active||hands||follow?'Stop mic':'🎙 Speak'
  const waiting=pending?.listen?'LISTENING':pending?.dictate?'DICTATE NOTE':pending?.timeFor?'SAY A TIME':'SAY YES OR NO'
  $('#state').textContent=speaking?'SPEAKING':listening?(pending?waiting:hands&&Date.now()<awakeUntil?'LISTENING · FOLLOW-UP':hands&&!$('#direct').checked?'LISTENING · ORBIT':'LISTENING'):starting?'STARTING…':hands||follow?'CONNECTING…':'MIC OFF'
  if(isMacApp&&speaking&&hands&&active)$('#state').textContent=$('#chat').checked&&utterance?.conversational?'SPEAKING · ASK A QUESTION':'SPEAKING · SAY “ORBIT, STOP”'
  if(isMacApp&&meetingMode)$('#state').textContent='MEETING · MIC OFF'
  if(onBreak&&listening)$('#state').textContent='ON BREAK · SAY ORBIT'
  $('#assistant').dataset.phase=speaking?'speaking':listening?'listening':'quiet'
  $('#instruction').textContent=speaking?'Wait for Orbit to finish':listening?(pending?.listen?'Speak now':pending?.dictate?'Speak your note now':pending?.timeFor?'Try “in ten minutes”':'Answer now without the wake phrase'):follow?'Opening microphone…':'Type your answer or use the buttons'
  if(pending?.note&&!speaking)$('#instruction').textContent=pending.note.capturing?'Keep speaking or say “review note”.':'Say “save”, “edit”, “continue” or “cancel”.'
  $('#live').textContent=''
  document.title=(listening?'● ':hands?'◌ ':'')+'Orbit · Personal reminders'
}
function pauseMic(){
  clearTimeout(timer)
  const old=active
  active=null;starting=listening=false
  old?.abort()
  indicators()
}
function resumeMic(delay=350){
  clearTimeout(timer);indicators()
  if((hands||follow)&&!active&&!speaking)timer=setTimeout(startMic,delay)
}
function stopMic(){
  hands=false;extendOnReady=false;checkingIn=false;awakeUntil=0;retry=0;clearProposal();pauseMic()
  $('#direct').checked=false
}
function failure(code){
  pauseMic()
  if((hands||follow)&&['no-speech','aborted','network','busy'].includes(code)){
    if(code==='no-speech')return resumeMic()
    if(++retry<=5){
      problem('Recognition interrupted ('+code+'). Retrying '+retry+'/5…')
      return resumeMic(Math.min(8000,500*2**retry))
    }
  }
  hands=false;follow=false;retry=0;indicators()
  problem(({'not-allowed':'Allow the microphone in Chrome site settings and macOS Settings → Privacy & Security → Microphone, then try again.',
    'service-not-allowed':'Speech recognition is blocked. Use Google Chrome and allow microphone access.',
    'language-not-supported':'Check the offline voice pack or try English US.',
    'audio-capture':'No usable mic. Check Sound → Input in System Settings.',
    'network':'Chrome speech service unavailable. Check your internet connection or use the command box.',
    'no-speech':'No speech detected. Try Test microphone.'})[code]||'Recognition stopped ('+code+'). Try Speak again.')
}
function startMic(){
  if(active||speaking)return
  try{
    const r=active=new Recognition()
    if($('#offline').checked){
      if(!('processLocally' in r)){
        active=null;hands=false;follow=false;indicators()
        return problem('Local recognition not supported here. Use typed commands or switch off Offline mode.')
      }
      r.processLocally=true
    }
    starting=true;indicators()
    r.lang=$('#lang').value;r.continuous=hands;r.interimResults=true
    const started=Date.now()
    r.onstart=()=>{if(active===r){starting=false;listening=true;problem('');indicators()}}
    r.onresult=e=>{
      if(active!==r||speaking)return
      retry=0
      for(let i=e.resultIndex||0;i<e.results.length&&active===r;i++){
        const result=e.results[i]
        if(!result.isFinal){
          if(onBreak)continue
          if(!hands||pending||$('#direct').checked||wake.test(clean(result[0].transcript)))$('#live').textContent=result[0].transcript
          continue
        }
        $('#live').textContent=''
        const words=result[0].transcript.trim()
        if(speaking)break
        if(!hands)pauseMic()
        command(words,hands&&!$('#direct').checked,true)
        if(!hands&&follow&&!speaking)resumeMic(120)
        if(pending||speaking)break
      }
    }
    r.onerror=e=>{if(active===r)failure(e.error)}
    r.onend=()=>{
      if(active!==r)return
      active=null;starting=listening=false
      if((hands||follow)&&Date.now()-started<800)return failure('busy')
      if(Date.now()-started>10000)retry=0
      resumeMic()
    }
    r.start()
    timer=setTimeout(()=>{if(active===r&&starting&&!isMacApp)failure('busy')},12000)
  }catch{failure('busy')}
}
$('#mic').onclick=()=>{
  if(active||hands||follow){stopSpeaking();stopMic();problem('Microphone off.');return}
  stopSpeaking();startMic()
}
$('#hands').onclick=()=>{
  if(hands){stopSpeaking();stopMic();problem('Hands-free off.');return}
  stopSpeaking();pauseMic();hands=true;startMic()
}
$('#direct').onchange=indicators
$('#test').onclick=async()=>{
  try{
    const stream=await navigator.mediaDevices.getUserMedia({audio:true})
    const label=stream.getAudioTracks()[0]?.label
    stream.getTracks().forEach(track=>track.stop())
    problem('Microphone available: '+(label||'default input')+'. Use Speak to test recognition.')
  }catch(e){failure(e.name==='NotAllowedError'?'not-allowed':'audio-capture')}
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&(hands||follow)&&!active)resumeMic()})
window.addEventListener('pagehide',stopMic)
if(!Recognition){
  $('#hands').disabled=$('#mic').disabled=true
  problem('Open Orbit in Google Chrome for voice input. Typed commands still work.')
}

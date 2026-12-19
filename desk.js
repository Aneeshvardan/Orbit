'use strict'
const notes=()=>JSON.parse(localStorage.orbitNotes||'[]')
function updateDeadline(){
  if(pending?.note?.capturing&&pending.reviewAt){
    $('#remaining').textContent='Review in '+Math.max(0,Math.ceil((pending.reviewAt-Date.now())/1000))+'s'
    return
  }
  $('#remaining').textContent=speaking?'':Math.max(0,Math.ceil((deadline-Date.now())/1000))+'s to reply'
}
function timerWords(t){
  const [h,m,s]=countdown(t).split(':').map(Number)
  return [[h,'hour'],[m,'minute'],[s,'second']].filter(([v])=>v).map(([v,u])=>v+' '+u+(v===1?'':'s')).join(' ')||'zero seconds'
}
function deskCommand(s,raw){
  let m
  if(/^(?:thanks|thank you|thanks orbit|thank you orbit)$/.test(s))reply('Anytime. I’ll be here.')
  else if(/^(?:how are you|how are you doing|how[’']?s it going)$/.test(s))reply('All systems calm. How’s your day going?')
  else if(/^(?:i[’']?m |i am )(tired|overwhelmed|stressed|exhausted)$/.test(s))reply('That sounds like a lot. Want to pick just one thing to do next, or take a short break?')
  else if(/^(?:who are you|what can you do)$/.test(s))reply('I can keep track of your day, take notes, time a break, or help you work on a speech.')
  else if(/^(?:what[’']?s my name|what is my name)$/.test(s))reply(localStorage.orbitName?'You asked me to call you '+localStorage.orbitName+'.':'What should I call you? Say “call me” and your name.')
  else if((m=raw.match(/^(?:call me|my name is) ([a-zA-Z -]{1,35})[.!]?$/i))){
    const name=m[1].trim()
    propose('Call you '+name+'?',()=>{localStorage.orbitName=name;reply('Good to meet you, '+name+'.')})
  }
  else if(/^(?:what[’']?s on (?:my )?(?:agenda|schedule) today|today[’']?s plan|plan my day|what do i have today|what[’']?s due today)$/.test(s)){
    const end=new Date();end.setHours(23,59,59,999)
    const today=openTasks().filter(t=>t.at&&new Date(t.at)<=end).sort((a,b)=>a.at.localeCompare(b.at))
    reply(today.length?today.map(t=>t.name+', '+(new Date(t.at)<Date.now()?'overdue':describeTime(t.at))).join('. '):'Nothing scheduled for the rest of today.')
  }
  else if(/^(?:how much time is left|how (?:much )?long (?:is )?left|check (?:my )?timer|time remaining|how much time is left on my timer)$/.test(s)){
    const timers=activeTimers()
    reply(timers.length?timers.map(t=>t.name+', '+timerWords(t)+' left').join('. '):'No timers running.')
  }
  else if(/^(?:stop|cancel|end) (?:my |the |this )?timer$/.test(s)){
    const timers=activeTimers(),t=timers[0]
    if(!t)reply('No timers running.')
    else propose('Stop '+t.name+'?',()=>{if(tasks.includes(t)){t.done=true;save();reply('Timer stopped.')}else reply('That timer changed.')})
  }
  else if((m=raw.toLowerCase().replace(/[?!]$/,'').match(/^(?:what is |what[’']?s |calculate )?(-?\d+(?:\.\d+)?) *(plus|minus|times|divided by|multiplied by|percent of|[+*x/\-]) *(-?\d+(?:\.\d+)?)$/))){
    const a=Number(m[1]),b=Number(m[3]),op=m[2]
    const result=op==='plus'||op==='+'?a+b:op==='minus'||op==='-'?a-b:op==='divided by'||op==='/'?a/b:op==='percent of'?a*b/100:a*b
    reply(Number.isFinite(result)?String(+result.toPrecision(12)):'I can’t divide by zero.')
  }
  else if((m=raw.match(/^(?:remember that|note that|take a note|make a note|save a note|write this down|take note)[,: ]+(?:that )?([\s\S]+)/i))){
    const text=m[1].trim()
    if(isMacApp){beginNote(text);return true}
    propose('Save this note? “'+text+'”',()=>{saveNote(text);finishAction('Got it. Saved in your notebook.')})
  }
  else if(/^(?:take a note|make a note|write this down|note this)$/.test(s)){
    if(isMacApp){beginNote();return true}
    askTurn('What would you like me to write down?',null,{dictate:true})
  }
  else if(isMacApp&&/^(?:edit|change|update) (?:my |the )?(?:last|latest) note$/.test(s)){
    const list=notes()
    if(!list.length)reply('Your notebook is empty.')
    else reviewNote({text:list.at(-1),index:list.length-1,original:list.at(-1),literal:true},'What should I change?')
  }
  else if(/^(?:read|show)(?: me)? (?:my |the )?(?:last|latest) note$/.test(s))reply(notes().at(-1)||'Your notebook is empty.')
  else if(/^(?:read|say|play)(?: me)? (?:the |my )?(?:revision|edited speech|revised speech)$/.test(s))say($('#revision').value||'There is no revision yet.')
  else if(/^(?:read|say|play)(?: me)? (?:the |my )?(?:draft|speech)$/.test(s))say($('#draft').value||'Your draft is empty.')
  else if(/^(?:polish|rewrite|improve|edit) (?:my |the )?(?:last |latest )?(?:speech|note|draft|it)$|^(?:polish|rewrite|improve) (?:it|that)$/.test(s)){
    $('#notebook').open=true
    if(/note/.test(s)||!$('#draft').value.trim()){
      const latest=notes().at(-1)
      if(!latest){reply('There are no saved notes yet.');return true}
      if($('#draft').value.trim()&&$('#draft').value!==latest)saveNote($('#draft').value)
      loadDraft(latest)
    }
    polish()
  }
  else if((m=raw.match(/^(?:polish|rewrite|improve|rephrase)(?: my speech| this speech| this)?[: ,]+([\s\S]+)/i))){
    if($('#draft').value.trim()&&$('#draft').value!==m[1])saveNote($('#draft').value)
    $('#notebook').open=true;loadDraft(m[1]);polish()
  }
  else if((m=raw.match(/^(?:replace|change) (.+?) (?:with|to) (.+)$/i))&&$('#draft').value){
    $('#findWord').value=m[1];$('#newWord').value=m[2];replaceWords()
  }
  else return false
  return true
}
function loadDraft(text){
  $('#draft').value=text;$('#revision').value='';$('#writingStatus').textContent='';persistDraft()
}
function persistDraft(){
  localStorage.orbitDraft=$('#draft').value
  const count=$('#draft').value.trim().split(/\s+/).filter(Boolean).length
  $('#length').textContent=count+' words · '+Math.ceil(count/135*60)+' sec at 135 wpm'
}
function saveNote(text){
  if(!text.trim())return
  localStorage.orbitNotes=JSON.stringify([...notes(),text.trim()])
  renderNotes()
}
function renderNotes(){
  const area=$('#notes')
  area.replaceChildren()
  $('#noteCount').textContent=notes().length
  notes().map((text,index)=>({text,index})).reverse().forEach(({text,index})=>{
    const row=document.createElement('div'),load=document.createElement('button'),remove=document.createElement('button')
    row.className='row'
    load.textContent=text.slice(0,80)+(text.length>80?'…':'')
    load.onclick=()=>{
      if($('#draft').value&&$('#draft').value!==text&&!confirm('Replace the current draft with this saved note?'))return
      loadDraft(text)
    }
    remove.textContent='Delete'
    remove.onclick=()=>{
      if(!confirm('Delete this note?'))return
      const list=notes();list.splice(index,1);localStorage.orbitNotes=JSON.stringify(list);renderNotes()
    }
    row.append(load,remove);area.append(row)
  })
}
function copyedit(text){
  return text.trim().replace(/[ \t]+/g,' ').replace(/[ \t]+([,.!?])/g,'$1')
    .replace(/\b(in order to|due to the fact that|at this point in time|in the event that|a large number of|each and every|for the purpose of|I would like to thank|it is important to note that )\b/gi,
    x=>({'in order to':'to','due to the fact that':'because','at this point in time':'now','in the event that':'if','a large number of':'many','each and every':'every','for the purpose of':'for','i would like to thank':'I want to thank','it is important to note that ':''})[x.toLowerCase()])
    .replace(/\bi\b/g,'I').replace(/(^|[.!?]\s+|\n)([a-z])/g,(_,lead,c)=>lead+c.toUpperCase())
    .replace(/([a-zA-Z0-9])$/,'$1.')
}
function replaceWords(){
  const from=$('#findWord').value,text=$('#draft').value
  if(!from||!text.includes(from))return $('#writingStatus').textContent='Enter an exact phrase from your draft.'
  $('#revision').value=text.split(from).join($('#newWord').value)
  $('#writingStatus').textContent='Preview ready. Your draft is unchanged.'
  $('#notebook').open=true
}
function unavailable(text){
  return !text||/^(MODEL_|BUSY|Open Start Orbit|Restart Orbit|The request timed out|Mac command failed)/.test(text)
}
async function polish(){
  const text=$('#draft').value.trim()
  if(!text)return reply('Paste a draft in Notebook or dictate a note first.')
  $('#writingStatus').textContent='Working on a revision…'
  const tone=$('#tone').value
  const result=text.length<=4500?await mac('ask','Edit the following speech for clarity, rhythm, and a '+tone+' tone. Preserve names, meaning and facts. Output only the revised speech.\n\n'+text):'MODEL_OFFLINE'
  if($('#draft').value.trim()!==text)return
  const basic=unavailable(result)
  $('#revision').value=basic?copyedit(text):result
  $('#writingStatus').textContent=basic?(text.length>4500?'Long draft. ':'AI unavailable. ')+'Basic wording and punctuation pass only.':'Local AI revision · '+tone
  if(!pending)reply(basic?'I’ve done a light edit. The original is still there for comparison.':'Your revision is ready. Say “read the revision” to hear it.')
}
$('#draft').value=localStorage.orbitDraft||''
$('#draft').oninput=persistDraft
$('#saveNote').onclick=()=>{if($('#draft').value.trim()){saveNote($('#draft').value);$('#writingStatus').textContent='Saved as a new note.'}}
$('#polish').onclick=polish
$('#replace').onclick=replaceWords
$('#readRevision').onclick=()=>say($('#revision').value||$('#draft').value||'No draft yet.')
$('#saveRevision').onclick=()=>{if($('#revision').value.trim()){saveNote($('#revision').value);$('#writingStatus').textContent='Revision saved separately.'}}
$('#forget').onclick=()=>{if(confirm('Clear all saved Orbit notes?')){localStorage.removeItem('orbitNotes');renderNotes();reply('Notes cleared.')}}
persistDraft();renderNotes()
$('#today').onclick=()=>command('today’s plan')
$('#focus').onclick=()=>command('start a 25 minute timer')
$('#next').onclick=()=>command('next task')
$('#repeat').onclick=()=>say(pending?.question||$('#reply').textContent)

// Serialize writes. Only schedule new alerts after the user opts in.
let reminderQueue=Promise.resolve()
const syncKey=t=>JSON.stringify([t.name,t.at,t.done])
let seen=new Map(tasks.map(t=>[t.id,syncKey(t)]))
const linked=JSON.parse(localStorage.orbitLinked||'{}')
const outbox=JSON.parse(localStorage.orbitOutbox||'{}')
const syncStatus=message=>$('#syncStatus').textContent=message
function queueReminder(entry){
  outbox[entry.id]=entry
  localStorage.orbitOutbox=JSON.stringify(outbox)
  syncStatus('Saving to Apple Reminders…')
  reminderQueue=reminderQueue.then(async()=>{
    if(!$('#apple').checked||outbox[entry.id]!==entry)return
    const result=await mac('reminder',JSON.stringify(entry))
    if(result==='OK'){
      linked[entry.id]=entry
      localStorage.orbitLinked=JSON.stringify(linked)
      if(outbox[entry.id]===entry)delete outbox[entry.id]
      localStorage.orbitOutbox=JSON.stringify(outbox)
      syncStatus(Object.keys(outbox).length?'Some changes still need to sync.':'Apple Reminders updated.')
    }else syncStatus('Mac alert unconfirmed. '+result+' Use Retry after granting access.')
    $('#retry').hidden=!Object.keys(outbox).length
  })
}
function syncTasks(){
  const current=new Map(tasks.map(t=>[t.id,syncKey(t)]))
  if($('#apple').checked){
    for(const t of tasks){
      if(seen.get(t.id)===current.get(t.id))continue
      const previous=outbox[t.id]||linked[t.id]
      if(t.at&&!t.done&&new Date(t.at)>Date.now()){
        queueReminder({id:t.id,title:t.name,time:+new Date(t.at)/1000,done:false})
      }else if(previous)queueReminder({...previous,done:true})
    }
    for(const id of seen.keys()){
      const previous=outbox[id]||linked[id]
      if(previous&&!current.has(id))queueReminder({...previous,done:true})
    }
  }
  seen=current
}
$('#apple').checked=localStorage.orbitApple==='1'
$('#apple').onchange=()=>{
  localStorage.orbitApple=+$('#apple').checked
  syncStatus($('#apple').checked?'New timed tasks will request macOS permission on first save.':'Mac updates off. Existing Apple reminders remain.')
}
$('#retry').hidden=!Object.keys(outbox).length
$('#retry').onclick=()=>{
  if(!$('#apple').checked)return syncStatus('Turn on Apple Reminders first.')
  for(const item of Object.values(outbox)){
    const t=tasks.find(t=>t.id===item.id)
    if(t&&!t.done&&t.at&&new Date(t.at)>Date.now())queueReminder({id:t.id,title:t.name,time:+new Date(t.at)/1000,done:false})
    else queueReminder({...item,done:true})
  }
}
$('#syncNow').onclick=()=>{
  if(!$('#apple').checked)return syncStatus('Turn on Apple Reminders first.')
  const scheduled=openTasks().filter(t=>t.at&&new Date(t.at)>Date.now())
  if(!scheduled.length)return syncStatus('No upcoming reminders to send.')
  for(const t of scheduled)seen.delete(t.id)
  syncTasks()
}
$('#offline').checked=isMacApp||localStorage.orbitOffline==='1'
function privacy(){
  $('#privacy').textContent=$('#offline').checked?'Offline mode · Only on-device recognition and local voices.':'Chrome may send audio to its speech service. Hands-free listens across tabs, including before the wake phrase.'
  $('#pack').hidden=!$('#offline').checked
}
$('#offline').onchange=()=>{
  stopMic();stopSpeaking()
  localStorage.orbitOffline=+$('#offline').checked;voices();privacy()
  problem($('#offline').checked?'Offline mode on. If your language is unavailable, use the command box.':'Chrome speech recognition enabled.')
}
$('#pack').onclick=async()=>{
  const options={langs:[$('#lang').value],processLocally:true}
  try{
    const state=await Recognition.available(options)
    if(state==='available')return problem('On-device speech is ready.')
    if(state==='downloadable'&&confirm('Download the Chrome speech pack for '+options.langs[0]+'? This requires internet access.')){
      const ok=await Recognition.install(options)
      return problem(ok?'Speech pack installed.':'Speech pack installation failed.')
    }
    problem('Speech pack: '+state+'. Try English US or type your command.')
  }catch{problem('No on-device recognition support detected. Use typed commands in offline mode.')}
}
privacy();voices()
function modelMessage(result){
  if(result==='MODEL_TIMEOUT')return 'The local model took too long. I stopped that request. You can still use commands.'
  if(result==='MODEL_SERVICE')return 'Apple Intelligence is enabled, but its model service did not respond. Try Test local AI again after the model is ready.'
  if(result==='MODEL_DISABLED')return 'Apple Intelligence is off. Enable it in System Settings → Apple Intelligence & Siri, let the model download, then test again.'
  if(result==='MODEL_LOADING')return 'Apple Intelligence is preparing its model. Test again once the download finishes.'
  if(result==='MODEL_REQUEST_FAILED')return 'The model could not process that. Try a shorter question or draft.'
  if(result==='BUSY')return 'I’m still working on your last question.'
  if(result==='MODEL_OFFLINE')return 'No local model is ready. Check Apple Intelligence or a local Ollama installation.'
  return result
}
$('#probe').onclick=async()=>{
  $('#brain').textContent='Checking the local model…'
  const result=await mac('ask','Reply with the word ready.')
  $('#brain').textContent=unavailable(result)?modelMessage(result):'Local model responded. Ask a question or polish a draft.'
}
$('#aiSettings').onclick=async()=>{$('#brain').textContent=await mac('settings','intelligence')}
function logTurn(who,text){
  const log=$('#thread'),line=document.createElement('p')
  line.textContent=who+' · '+text
  log.append(line)
  if(log.children.length>24)log.firstElementChild.remove()
  log.scrollTop=log.scrollHeight
}
function clearChat(){
  if(isMacApp){lastSpokenAnswer='';resumeText='';clearScreenText()}
  cancelAnswer(false);historyPairs=[];lastQuestion=lastAnswer='';requestId++
  $('#thread').replaceChildren()
  $('#heard').textContent=''
  $('#reply').textContent='Conversation cleared.'
  stopSpeaking()
}
function resetTopic(){
  clearProposal();endExchange();clearChat();lastContextAt=0
  $('#reply').textContent='Ready for a new topic.'
}
if(isMacApp)$('#newTopic')?.addEventListener('click',resetTopic)
$('#clearChat').onclick=resetTopic
$('#chat').onchange=()=>{
  endExchange()
  if($('#chat').checked&&!hands)problem('Start Hands-free to use automatic follow-ups.')
  indicators()
}
function mergeData(text){
  const data=JSON.parse(text)
  if(data.format!=='orbit-backup-1'||!Array.isArray(data.tasks)||!Array.isArray(data.notes))throw Error('Not an Orbit backup')
  const ids=new Set(tasks.map(t=>t.id)), additions=[]
  for(const entry of data.tasks){
    if(typeof entry?.name!=='string'||entry.name.length>220||!entry.name.trim()||typeof entry.at!=='string'||(entry.at&&!Number.isFinite(+new Date(entry.at)))||typeof entry.id!=='string'||!/^([0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12})$/.test(entry.id))throw Error('Invalid task')
    if(ids.has(entry.id))continue
    ids.add(entry.id)
    additions.push({id:entry.id,name:entry.name,at:entry.at,done:!!entry.done,fired:!!entry.fired,star:!!entry.star,isTimer:!!entry.isTimer})
  }
  const newNotes=data.notes.filter(n=>typeof n==='string'&&n.trim())
  if(typeof data.draft==='string'&&data.draft.trim())newNotes.push(data.draft)
  const merged=[...new Set([...notes(),...newNotes])]
  localStorage.orbitNotes=JSON.stringify(merged)
  for(const t of additions){tasks.push(t);seen.set(t.id,syncKey(t))}
  save();renderNotes()
  $('#backupStatus').textContent='Imported '+additions.length+' tasks. Notebook now has '+merged.length+' notes.'
}
$('#exportData').onclick=async()=>{
  const text=JSON.stringify({format:'orbit-backup-1',tasks,notes:notes(),draft:$('#draft').value})
  if(isMacApp){$('#backupStatus').textContent=await bridge('export',text);return}
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([text],{type:'application/json'}))
  link.download='Orbit.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000)
}
$('#importData').onclick=async()=>{
  if(!isMacApp)return $('#backupFile').click()
  const raw=await bridge('import')
  if(raw)try{mergeData(raw)}catch{$('#backupStatus').textContent='Unable to load this backup.'}
}
$('#backupFile').onchange=async e=>{
  try{mergeData(await e.target.files[0].text())}catch{$('#backupStatus').textContent='Unable to load this backup.'}
}

// A speech recognition result is a fragment, not the end of a note.
function beginNote(text=''){
  const note={text,capturing:true}
  if(text&&!spokenInput)return reviewNote(note)
  if(!text)return promptNote(note,'Go ahead. Pause whenever you need. Say “review note” when you’re done.')
  // Inline dictation may be followed immediately by a second fragment.
  pending={note,dictate:true}
  follow=hands||spokenInput
  $('#confirm').hidden=false
  bridge('dictation','on')
  noteActivity(pending)
}
function promptNote(note,question){
  const keepListening=follow
  askTurn(question,null,{dictate:note.capturing})
  pending.note=note
  follow=follow||keepListening
  if(note.capturing)bridge('dictation','on')
  $('#yes').textContent=note.capturing?'Review':'Save'
  $('#yes').hidden=note.capturing&&!note.text
  armDeadline(Math.max(90000,question.length*180+30000))
  if(!speaking)resumeMic(120)
}
function noteActivity(turn){
  clearTimeout(turn.reviewTimer)
  const seconds=Number($('#notePause').value)
  const delay=[5,10,20,30].includes(seconds)?seconds*1000:10000
  if(turn.note.text)turn.reviewAt=Date.now()+delay
  armDeadline(90000)
  if(!turn.note.text)return
  $('#yes').hidden=false
  $('#yes').textContent='Review'
  $('#question').textContent=turn.note.text+' …'
  indicators()
  turn.reviewTimer=setTimeout(()=>{
    if(pending===turn&&turn.note.capturing)reviewNote(turn.note)
  },delay)
}
function reviewNote(source,hint=''){
  const note={...source,capturing:false}
  if(!note.text)return promptNote({...note,capturing:true},'I haven’t caught any words yet. What should I write?')
  const lead=note.literal?null:note.text.match(/^(?:(?:ok(?:ay)?|so|um|uh)[, ]+)*(?:let['’]?s start (?:by|with)|let me start (?:by|with)|please write down|write this down|start the note with)\b[\s,:.\-]*/i)
  if(lead&&note.text.slice(lead[0].length).trim()){
    note.untrimmed=note.text
    note.text=note.text.slice(lead[0].length).trim()
    hint='I left out “'+lead[0].trim()+'”. Say “keep original” to restore it.'
  }
  note.literal=true
  const question=(hint?hint+' ':'')+'“'+note.text+'” Save, edit, continue, or polish?'
  promptNote(note,question)
}
function handleNote(turn,raw,s,decision){
  const note=turn.note
  const input=raw.trim().replace(/^(?:hey )?orbit\b[,!. ]*/i,'')
  if(/^(?:cancel|cancel it|cancel note|discard it|discard note|never mind|nevermind)$/.test(s)||(!note.capturing&&decision==='no'&&s!=='no')){
    clearProposal();return reply('Cancelled. Your notebook is unchanged.')
  }
  if(turn.polishing){
    if(/^(?:keep original|keep the original|stop|undo)$/.test(s))return reviewNote(note,'Kept your wording.')
    return
  }
  if(/^(?:start over|start again|redo note)$/.test(s))
    return promptNote({...note,text:'',capturing:true,literal:false,untrimmed:null},'What should the new version say?')
  if(note.capturing){
    if(/^(?:review note|review the note|end note|finish note|done dictating|save note|save it|done)$/.test(s))return reviewNote(note)
    note.text=[note.text,raw.trim()].filter(Boolean).join(' ')
    if(!spokenInput)return reviewNote(note)
    noteActivity(turn)
    return
  }
  if(/^(?:yes|yes please|yes save it|yes save the note|confirm|confirmed|save|save it|save note|save this note|save the note|save changes|go ahead)$/.test(s)){
    if(note.index!==undefined){
      const list=notes()
      if(list[note.index]!==note.original){clearProposal();return reply('That note changed. Please reopen it before editing.')}
      list[note.index]=note.text
      localStorage.orbitNotes=JSON.stringify(list);renderNotes()
    }else saveNote(note.text)
    clearProposal();return finishAction(note.index===undefined?'Saved in your notebook.':'Updated your note.')
  }
  if(/^(?:keep original|keep the original|restore original)$/.test(s)&&note.untrimmed)
    return reviewNote({...note,text:note.untrimmed,untrimmed:null})
  if(/^(?:continue|keep going|add more|continue dictating)$/.test(s))
    return promptNote({...note,capturing:true},'Go ahead. I’ll add to the note.')
  if(/^(?:polish|polish it|polish the note|polish my note|clean it up|clean up the note|make it clearer)$/.test(s))return polishNote(turn)
  if(/^(?:no|edit|edit it|edit note|edit the note|change it|change the note)$/.test(s))
    return promptNote(note,'Say “change Friday to Monday”, “add” followed by more words, or “start over”.')
  const correction=input.match(/^(?:change|replace) (.+?) (?:to|with) (.+)$/i)
  let text=note.text
  if(correction){
    const old=correction[1].trim()
    const pattern=new RegExp('(?<![\\p{L}\\p{N}])'+old.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?![\\p{L}\\p{N}])','giu')
    const matches=[...text.matchAll(pattern)]
    if(matches.length!==1)return promptNote(note,'I need one matching phrase. Try a longer phrase or say “read it back”.')
    text=text.replace(pattern,()=>correction[2].replace(/[.!?]$/,''))
  }else if(/^(?:add|append) .+/i.test(input))text+=' '+input.replace(/^(?:add|append) /i,'')
  else if(/^(?:make it say|replace the note with) .+/i.test(input))text=input.replace(/^(?:make it say|replace the note with) /i,'')
  else return reviewNote(note,/^(?:read it back|repeat|review note)$/.test(s)?'':'Say “edit” for options, or “continue” to add more.')
  return reviewNote({...note,text,untrimmed:null})
}

async function polishNote(turn){
  const note=turn.note, original=note.text
  if(turn.polishing)return
  if(original.length>4500)return promptNote(note,'That note is too long for one AI edit. You can save it as written or edit a shorter section.')
  turn.polishing=true
  armDeadline(90000)
  $('#question').textContent='Polishing your note… Say “keep original” to stop.'
  $('#yes').disabled=true
  const result=await mac('ask','Edit this dictated note for clarity and punctuation. Keep the writer’s meaning, facts, names, and first person voice. Remove only obvious speech-recognition filler. Do not add facts. Return only the edited note.\n\n'+original)
  if(pending!==turn||turn.note!==note)return
  turn.polishing=false
  $('#yes').disabled=false
  const revised=String(result||'').trim()
  if(!revised||unavailable(revised)||revised.length>original.length*2+250){
    return promptNote(note,'The edit was unavailable. Your original note is unchanged.')
  }
  reviewNote({...note,text:revised,untrimmed:original},'Here is a suggested edit. Say “keep original” to undo it.')
}

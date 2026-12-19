const fs=require('fs'),os=require('os'),assert=require('assert/strict'),vm=require('vm')
const html=fs.readFileSync((process.env.ORBIT_APP||os.homedir()+'/Applications/Orbit Preview.app')+'/Contents/Resources/index.html','utf8')
const controls={},events=[],queue=new Map()
const el=()=>({showModal(){this.open=true},close(){this.open=false},value:'',dataset:{},style:{},children:[],get firstElementChild(){return {remove:()=>this.children.shift()}},querySelectorAll:()=>[],add(){},append(x){this.children.push(x)},replaceChildren(...a){this.children=a;this.value=a[0]?.value||''},setAttribute(){},addEventListener(k,f){this[k+'Fn']=f},click(){this.onclick?.();this.clickFn?.()},getContext(){return new Proxy({}, {get(){return ()=>({addColorStop(){}})}})}})
const select=s=>controls[s]??=el()
let tickID=0
const mock={assert,console,crypto,document:{documentElement:{dataset:{}},querySelector:select,querySelectorAll:()=>[],createElement:el,addEventListener(){}},localStorage:{},addEventListener(){},setInterval(){},clearTimeout(id){queue.delete(id)},setTimeout(fn,ms){queue.set(++tickID,{fn,ms});return tickID},Option:class{constructor(name,value){this.value=value}},
webkit:{messageHandlers:{orbit:{postMessage:async data=>{
  events.push(data)
  if(data.action==='agenda')return 'Design review at noon.'
  if(data.action==='weather')return 'High of 24 degrees Celsius.'
  if(data.action==='screen')return 'Sample OCR text'
  if(data.action==='profile')return data.value==='enroll'?'enrolling':'empty'
  if(data.action==='appNames')return ['Safari','Preview','Google Chrome']
  if(data.action==='launchApp')return 'Opened '+data.value+'.'
  if(data.action==='voices')return [{lang:'en-GB',name:'Daniel',voiceURI:'daniel'}]
  if(data.action==='pickFile')return 'Opened example.txt.'
  if(data.action==='ask'){
    if(data.value.includes('Give one concrete')&&data.value.includes('quantum computing'))return "Sure, here's an example: As an AI chatbot developed by Apple, I cannot provide an example."
    if(data.value.includes('Give one concrete')&&data.value.includes('solar power'))return 'Solar power uses sunlight. For example, a rooftop panel powers a fan. More light can make it spin faster. Another example is a calculator.'
    if(data.value==='simulate hang')return new Promise(()=>{})
    if(data.value==='simulate greeting')return "Orbit: Hey Alex! I'm Orbit, your Mac's personal assistant. I can help you with tasks like sending emails."
    if(data.value==='simulate prefix')return '**Orbit:** The answer is 42.'
    return 'Local answer for Alex'
  }
  return 'OK'
}}}},events}
mock.window=mock
const run=s=>vm.runInNewContext(s,mock)
for(const [,code] of html.matchAll(/<script>([\s\S]*?)<\/script>/g))run(code)
setImmediate(async()=>{
  run(`
    assert(isMacApp&&!hands&&!stream);assert($('#setup').open)
    assert(!events.some(e=>e.action==='listen'))
    $('#applyProfile').click();assert(!hands&&!stream&&$('#mic').disabled)
    $('#editProfile').click();$('#profileMode').value='press';$('#applyProfile').click()
    $('#mic').click();assert(!hands&&stream);nativeEvent('ready','en_IN');nativeEvent('words','What time is it')
    assert(!stream&&!hands)
    $('#editProfile').click();$('#profileName').value='Alex';$('#profileMode').value='always';$('#profileTalk').checked=true;$('#applyProfile').click()
    assert(isMacApp&&hands&&stream);assert.equal(localStorage.orbitName,'Alex')
    assert.equal(events.at(-1).action,'listen')
    nativeEvent('ready','en_IN')
    const hear=s=>nativeEvent('words',s)
    const finish=()=>{nativeEvent('spoken',String(utteranceID));nativeEvent('ready','en_IN')}
    hear('ignore this unrelated sound');assert(!playback);assert.equal(historyPairs.length,0)
    hear('Orbit');assert(playback.text.includes('Alex'));finish()
    hear('Take a note');finish()
    hear('Alex will review the design tomorrow.')
    if(pending.note)hear('review note')
    finish()
    hear('Yes please');finish()
    assert.equal(notes().length,1)
    hear('Orbit why is the sky blue?')
  `)
  await new Promise(resolve=>setImmediate(resolve))
  run(`
    assert.equal(playback.text,'Local answer for Alex');finish()
    hear('Explain that in simpler terms')
    assert(events.at(-1).value.includes('why is the sky blue'))
  `)
  await new Promise(resolve=>setImmediate(resolve))
  const flush=()=>new Promise(resolve=>setImmediate(resolve))
  run(`finish();hear('Can you open a file for me');assert.equal(events.at(-1).action,'pickFile')`)
  await flush()
  run(`assert.equal(playback.text,'Opened example.txt. Anything else?')
    awakeUntil=Date.now()-3000
    nativeEvent('spoken',String(utteranceID))
    assert(extendOnReady);nativeEvent('ready','en_IN')
    assert(awakeUntil-Date.now()>24000)
    hear('Yes');assert(playback.text.includes('What else'));finish()
    for(const label of ['Orbit: ','**Orbit:** ','[Orbit] ','Orbit — ','Orbit · ','Assistant: '])assert.equal(withoutLabel(label+'Hello'),'Hello')
    assert.equal(withoutLabel('Plan an orbit around Earth'),'Plan an orbit around Earth')
    hear('simulate prefix')`)
  await flush()
  run(`assert.equal(playback.text,'The answer is 42.');finish();hear('simulate greeting')`)
  await flush()
  run(`assert(!playback.text.includes('personal assistant'));assert(!historyPairs.length);finish()
    hear('simulate hang');assert(waiting);hear('stop');assert(!waiting);assert.equal(events.at(-1).action,'cancelAnswer')
    hear('Orbit simulate hang');assert(waiting)`)
  for(const [id,{fn,ms}] of queue)if(ms===14000){queue.delete(id);fn()}
  await flush()
  run(`assert(!waiting);assert(playback.text.includes('took too long'));finish();hear('Orbit what time is it');assert(playback)`)
  console.log('Passed: file picker routing, spoken label removal, introduction rejection, stop, timeout and recovery')
  run(`finish();document.hidden=true;hear('Orbit switch to Chrome');assert.equal(events.at(-1).value,'Google Chrome')`)
  await flush()
  run(`assert(playback.text.includes('Anything else'));finish();hear('no thanks');finish();assert.equal(awakeUntil,0);assert(hands&&stream)
    const before=events.length;hear('background conversation');assert.equal(events.length,before)
    hear('Orbit open downloads');assert.equal(events.at(-1).action,'folder')`)
  await flush()
  run(`finish();hear('yes set volume to 30 percent');assert.equal(events.at(-1).value,'30')`)
  await flush()
  run(`finish();hear('Search the web for coffee');assert(pending);finish();hear('cancel');finish()
    assert(!events.some(e=>e.action==='webSearch'))
    hear('Orbit run shortcut Workout');assert(!pending);finish()
    $('#allowedNames').value='Workout';$('#saveNames').click()
    hear('Orbit run shortcut Workout');assert(pending);finish();hear('yes')
    assert.equal(events.at(-1).action,'shortcut')`)
  await flush()
  run(`finish();nativeEvent('panelClosed','');assert(stream&&hands)
    hear('Orbit, take a note');finish();assert(pending)
    hear('Take a break, Orbit.');assert(onBreak&&!pending&&stream&&!playback)
    const previousLog=$('#thread').children.length
    const eventsOnBreak=events.length
    $('#direct').checked=true
    hear('Yes please');hear('I told Orbit to open a file');hear('Open downloads');hear('What time is it?')
    assert(onBreak);assert.equal(events.length,eventsOnBreak);assert.equal($('#thread').children.length,previousLog)
    hear('Orbit what time is it?');assert(!onBreak&&playback)
    nativeEvent('interrupt',String(utteranceID));nativeEvent('interruptedWords','orbit stop')
    assert(!speaking&&!playback&&awakeUntil>Date.now())
    hear('What time is it');assert(playback)
    nativeEvent('interrupt',String(utteranceID));nativeEvent('interruptedWords','orbit what is 15 plus 18')
    assert.equal(playback.text,'33')
    nativeEvent('interrupt',String(utteranceID));nativeEvent('interruptedWords','take a break orbit')
    assert(onBreak&&!playback&&hands)
    hear('Orbit');assert(!onBreak&&playback.text.includes('Alex'));finish()
    hear('simulate hang');assert(waiting);hear('Take a break Orbit')
    assert(onBreak&&!waiting&&!speaking);hear('Orbit');finish()
    console.log('Passed: break, bystander speech, wake, mid-reply stop, replacement command and cancellation')

    nativeEvent('toggle','');assert(!stream);nativeEvent('restart','');nativeEvent('ready','en_US')
    assert(stream&&hands);nativeEvent('toggle','');assert(!hands&&!stream);assert.equal(localStorage.macPaused,'1')`)
  run(`
    nativeEvent('restart','');nativeEvent('ready','en_IN')
    hear('Orbit remember that my project is Tulip');assert(pending);finish();hear('yes');finish()
    assert(memories().includes('my project is Tulip'))
    $('#styleTone').value='Professional';$('#styleLength').value='Detailed'
    assert(promptFor('Tell me about my project').includes('Tulip'))
    assert(promptFor('Compose a letter').includes('Length: detailed'))
    nativeEvent('meeting','Zoom')
    const beforeMeeting=events.length
    hear('Orbit open downloads');assert.equal(events.length,beforeMeeting)
    nativeEvent('meeting','');nativeEvent('ready','en_IN')
    hear('Orbit read my screen');assert(pending);finish()
    assert(!events.some(e=>e.action==='screen'));hear('cancel');finish()
    assert(!events.some(e=>e.action==='screen'))
    hear('Orbit read my screen');finish();hear('yes')
  `)
  await flush()
  run(`
    assert.equal(screenText,'Sample OCR text');finish();clearScreenText()
    assert(!screenText&&!historyPairs.some(p=>p.includes('Sample OCR text')))
    $('#useCalendar').checked=true;assert(!$('#useWeather').checked);$('#city').value='Oslo'
    tasks.push({id:'a',name:'Finish report',done:false,star:true,at:''})
    hear('Orbit morning briefing')
  `)
  await flush()
  run(`
    assert(playback.text.includes('Design review'));assert(!events.some(e=>e.action==='weather'))
    assert(playback.text.includes('Finish report'));finish()
    endExchange();$('#nudges').checked=true
    const now=new Date();now.setHours(12,0,0,0)
    routine(now);assert(playback.text.includes('Finish report'));finish()
    assert.equal(nudgeId,'a')
    reply('The first sentence. A second sentence.');finish()
    hear('Make it shorter');assert.equal(playback.text,'The first sentence.');finish()
    reply('Some more helpful information.');nativeEvent('progress',utteranceID+'/5')
    nativeEvent('interrupt',String(utteranceID));nativeEvent('interruptedWords','orbit stop')
    hear('Continue where you stopped');assert.equal(playback.text,'more helpful information.');finish()
    profileAction('enroll')
  `)
  await flush()
  run(`assert(training);nativeEvent('profile','1');assert.equal(enrollIndex,1)
    nativeEvent('profile','2');nativeEvent('profile','saved');assert(!training&&$('#filterVoice').checked)`)
  console.log('Passed: meeting suppression, memory, style, OCR confirmation, briefing, proactive prompts, follow-ups, voice setup')
  if(html.includes('id="newTopic"'))run(`
    historyPairs=['first turn','second turn','third turn'];lastContextAt=Date.now()
    const followPrompt=promptFor('Compare both options')
    assert(followPrompt.includes('first turn')&&followPrompt.includes('third turn'))
    assert(!promptFor('Define gravity').includes('first turn'))
    assert(!historyPairs.length)
    historyPairs=['old topic'];lastContextAt=Date.now()-301000
    assert(!promptFor('Why?').includes('old topic'))
    historyPairs=['private topic'];lastContextAt=Date.now()
    command('Orbit new topic',false,false)
    assert(!historyPairs.length&&!pending)
    assert(!promptFor('What about that?').includes('private topic'))
  `)
  if(html.includes('modelReplyInProgress')){
    run(`finish();resetTopic();$('#chat').checked=true
      $('#ask').value='What is quantum computing?';$('#send').click()`)
    await flush()
    run(`assert(hands&&stream&&playback);assert(events.filter(e=>e.action==='speak').at(-1).conversation)
      nativeEvent('interrupt',String(utteranceID));nativeEvent('interruptedWords','orbit stop')
      assert(!playback);nativeEvent('ready','en_IN')
      hear('Okay can you give me an example')
      const exampleRequest=events.filter(e=>e.action==='ask').at(-1).value
      assert(exampleRequest.includes('Give one concrete')&&exampleRequest.includes('quantum computing'))`)
    await flush()
    run(`assert(!playback.text.includes('AI chatbot'));assert(playback.text.includes('illustrate'))
      assert.equal(historyPairs.length,1);finish();resetTopic()
      command('Give me an example');assert(playback.text.includes('What topic'))`)
    console.log('Passed typed question, interruption, spoken example, unrelated model response and missing topic')
  }
  if(html.includes('SPEAKING · ASK A QUESTION')){
    run(`finish();resetTopic();$('#ask').value='How does solar power work?';$('#send').click()`)
    await flush()
    run(`assert.equal($('#state').textContent,'SPEAKING · ASK A QUESTION')
      nativeEvent('interrupt',String(utteranceID))
      nativeEvent('interruptedWords','how much would a home need')
      assert(!playback&&waiting)
      const followRequest=events.filter(e=>e.action==='ask').at(-1).value
      assert(followRequest.includes('solar power')&&followRequest.includes('how much would a home need'))`)
    await flush()
    run(`nativeEvent('interrupt',String(utteranceID))
      nativeEvent('interruptedWords','can you give me an example')`)
    await flush()
    run(`assert.equal(playback.text,'For example, a rooftop panel powers a fan. More light can make it spin faster.')
      const noActions=events.length
      nativeEvent('interrupt',String(utteranceID))
      nativeEvent('interruptedWords','can you open downloads')
      assert(events.slice(noActions).some(e=>e.action==='ask'))
      assert(!events.slice(noActions).some(e=>e.action==='folder'))`)
    await flush()
    console.log('Passed mid-answer questions without stop, short examples and no implicit Mac actions')
  }
  if(html.includes('function handleNote(')){
    run(`finish();resetTopic()
      const beforeNotes=notes().length
      hear('Orbit take a note');finish()
      hear("Let's start by");assert(!playback)
      const timerBefore=pending.reviewTimer
      nativeEvent('noteActivity','')
      assert.notEqual(timerBefore,pending.reviewTimer)
      hear('Call Sam on Friday');assert(!playback)
      assert.equal(notes().length,beforeNotes)`)
    const reviewTimers=[...queue.values()].filter(t=>t.ms===10000)
    assert.equal(reviewTimers.length,1);reviewTimers[0].fn()
    run(`assert(playback.text.includes('left out'))
      assert.equal(pending.note.text,'Call Sam on Friday')
      nativeEvent('interrupt',String(utteranceID));nativeEvent('interruptedWords','orbit stop')
      assert(pending.note&&!playback);nativeEvent('ready','en_IN')
      hear('edit');finish();hear('Change Friday to Monday');finish()
      assert.equal(pending.note.text,'Call Sam on Monday')
      hear('continue');finish();hear('after lunch');hear('review note');finish()
      assert.equal(notes().length,beforeNotes);hear('save');finish()
      assert.equal(notes().at(-1),'Call Sam on Monday after lunch')
      hear('Orbit edit my last note');finish();hear('replace Sam with Lee');finish()
      assert.equal(notes().at(-1),'Call Sam on Monday after lunch')
      hear('yes');finish();assert.equal(notes().length,beforeNotes+1)
      assert.equal(notes().at(-1),'Call Lee on Monday after lunch')
      hear('Orbit take a note Let’s start by listening');hear('done');finish()
      hear('keep original');finish();assert.equal(pending.note.text,'Let’s start by listening')
      hear('start over');finish();hear('Do not save');hear('cancel note');finish()
      assert(!pending);assert.equal(notes().length,beforeNotes+1)`)
    console.log('Passed pause buffering, cleanup, review, editing, continuation, original wording and cancellation')
  }
  console.log('Packaged UI passed simulated Mac launch, name, wake, note, spoken confirmation, context and pause checks')
})

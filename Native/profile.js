'use strict'
const listeningMode=()=>localStorage.listenMode||'text'
const theme=()=>{document.documentElement.dataset.color=localStorage.accent||'mint'}
function showMode(){
  $('#modeInfo').textContent={
    text:'Start with typed commands. The microphone stays off.',
    press:'Click Speak for a request. Orbit listens again for confirmation if needed.',
    always:'Orbit starts listening on launch and across apps, even with its window closed.'
  }[$('#profileMode').value]
}
function showSetup(){
  $('#profileName').value=localStorage.orbitName||''
  $('#profileMode').value=listeningMode()
  $('#profileTheme').value=localStorage.accent||'mint'
  $('#profileTalk').checked=localStorage.voice==='1'
  $('#applyProfile').textContent=localStorage.setupDone?'Save settings':'Start Orbit'
  showMode()
  $('#setup').showModal()
}
function applyListeningMode(){
  const mode=listeningMode()
  $('#mic').disabled=mode==='text'
  $('#hands').disabled=mode!=='always'
  $('#test').disabled=mode==='text'
  $('#direct').disabled=mode!=='always'
  $('#trainVoice').disabled=mode!=='always'
  if(mode==='always'&&localStorage.macPaused!=='1'&&!hands)$('#hands').click()
  if(mode==='text')$('#privacy').textContent='Text only · Enable voice in Assistant settings → Profile.'
  else if(mode==='press')$('#privacy').textContent='Press Speak to start one voice request.'
  else $('#privacy').textContent='On-device recognition · Pause from the menu bar.'
  indicators()
}
function profileReady(){
  theme()
  $('#profileMode').onchange=()=>{
    showMode()
    $('#profileTalk').checked=$('#profileMode').value!=='text'
  }
  $('#profileTheme').onchange=()=>{document.documentElement.dataset.color=$('#profileTheme').value}
  $('#editProfile').onclick=showSetup
  $('#setup').oncancel=e=>{if(!localStorage.setupDone)e.preventDefault();else theme()}
  $('#applyProfile').onclick=()=>{
    stopSpeaking();stopMic()
    const changed=listeningMode()!==$('#profileMode').value
    localStorage.orbitName=$('#profileName').value.trim()
    localStorage.listenMode=$('#profileMode').value
    localStorage.accent=$('#profileTheme').value
    if(changed||!localStorage.setupDone)localStorage.macPaused='0'
    voice=$('#profileTalk').checked
    localStorage.voice=+voice
    localStorage.setupDone='1'
    $('#setup').close()
    theme();toggles();render();applyListeningMode()
    $('#reply').textContent=address('Welcome')+'. What would you like to do?'
  }
  if(localStorage.setupDone)applyListeningMode()
  else showSetup()
}

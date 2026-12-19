'use strict'
const $=id=>document.getElementById(id)
let data=JSON.parse(localStorage.pocket||'{"tasks":[],"notes":[]}'),mode='tasks',edit=-1
function save(next){
  try{localStorage.pocket=JSON.stringify(next)}catch{alert('Storage full. Export a backup before making more changes.');return false}
  data=next;render();return true
}
function reset(){
  edit=-1;$('editor').reset()
  $('timing').style.display=mode==='tasks'?'flex':'none'
  $('entry').maxLength=mode==='tasks'?220:50000
  $('entry').placeholder=mode==='tasks'?'What needs doing?':'Write a note…'
  $('save').textContent=mode==='tasks'?'Add task':'Save note'
  $('cancel').hidden=true
}
function render(){
  const n=data.tasks.length,done=data.tasks.filter(t=>t.done).length
  $('title').textContent=localStorage.pocketName?'Hello, '+localStorage.pocketName:'Your day'
  $('date').textContent=new Date().toLocaleDateString(undefined,{weekday:'long',month:'short',day:'numeric'}).toUpperCase()
  $('stats').textContent=(n-done)+' open · '+done+' done · '+data.notes.length+' notes'
  $('progress').max=n||1;$('progress').value=done
  for(const k of ['tasks','notes'])$(k).setAttribute('aria-pressed',mode===k)
  $('filter').hidden=mode!=='tasks'
  const q=$('search').value.toLowerCase(),items=data[mode].map((item,i)=>({item,i}))
  if(mode==='tasks')items.sort(({item:a},{item:b})=>a.done-b.done||b.star-a.star||(a.at||'z').localeCompare(b.at||'z'))
  else items.reverse()
  $('list').replaceChildren()
  for(const {item,i} of items){
    const task=mode==='tasks',text=task?item.name:item
    if(!text.toLowerCase().includes(q))continue
    const row=document.createElement('article'),body=document.createElement('div')
    if(task){
      const filter=$('filter').value
      if(filter==='done'&&!item.done)continue
      if(['open','today','late','star'].includes(filter)&&item.done)continue
      if(filter==='star'&&!item.star)continue
      if(filter==='today'&&new Date(item.at).toDateString()!==new Date().toDateString())continue
      if(filter==='late'&&!(Date.parse(item.at)<Date.now()))continue
      const check=document.createElement('input');check.type='checkbox';check.checked=item.done;check.setAttribute('aria-label',text)
      if(item.done)row.className='done'
      check.onchange=()=>{const next=structuredClone(data);next.tasks[i].done=check.checked;if(!save(next))check.checked=item.done}
      row.append(check)
    }
    body.textContent=(item.star?'★ ':'')+text
    if(task&&item.at){const time=document.createElement('time');time.textContent=(!item.done&&Date.parse(item.at)<=Date.now()?'Due · ':'')+new Date(item.at).toLocaleString();body.append(time)}
    const change=document.createElement('button'),remove=document.createElement('button')
    change.textContent='Edit';remove.textContent='Delete'
    change.onclick=()=>{edit=i;$('entry').value=text;$('due').value=item.at||'';$('star').checked=!!item.star;$('save').textContent='Save changes';$('cancel').hidden=false;$('entry').focus()}
    remove.onclick=()=>{if(confirm('Delete this item?')){const next=structuredClone(data);next[mode].splice(i,1);if(save(next))reset()}}
    row.append(body,change,remove);$('list').append(row)
  }
  if(!$('list').children.length){const p=document.createElement('p');p.textContent=q?'No matches.':'Your '+mode+' will appear here.';$('list').append(p)}
}
$('editor').onsubmit=e=>{
  e.preventDefault()
  const next=structuredClone(data),text=$('entry').value.trim()
  if(!text)return
  const old=next[mode][edit],at=$('due').value
  const item=mode==='tasks'?{id:old?.id||crypto.randomUUID(),name:text,at,done:old?.done||false,star:$('star').checked,fired:at===old?.at&&!!old?.fired,isTimer:!!old?.isTimer}:text
  if(edit<0)next[mode].push(item);else next[mode][edit]=item
  if(save(next)){reset();$('search').value='';render()}
}
$('filter').onchange=render
$('cancel').onclick=reset;$('search').oninput=render
for(const k of ['tasks','notes'])$(k).onclick=()=>{if(mode===k)return;mode=k;$('search').value='';reset();render()}
$('settings').onclick=()=>{$('result').textContent='';$('sheet').showModal()}
$('close').onclick=()=>$('sheet').close()
$('name').value=localStorage.pocketName||'';$('name').oninput=()=>{localStorage.pocketName=$('name').value.trim();render()}
$('color').value=localStorage.pocketColor||'mint'
$('color').onchange=()=>{document.documentElement.dataset.color=localStorage.pocketColor=$('color').value}
$('color').onchange()
$('export').onclick=()=>{
  const file=new Blob([JSON.stringify({format:'orbit-backup-1',...data})],{type:'application/json'})
  const a=document.createElement('a');a.download='Orbit.json';a.href=URL.createObjectURL(file);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
$('import').onclick=()=>$('file').click()
$('file').onchange=async()=>{
  try{
    const file=$('file').files[0];if(!file)return
    if(file.size>5000000)throw Error()
    const next=mergeBackup(data,await file.text())
    if(save(next)){reset();$('result').textContent='Imported. '+next.tasks.length+' tasks and '+next.notes.length+' notes.'}
  }catch{$('result').textContent='Choose a valid Orbit backup up to 5 MB.'}
  $('file').value=''
}
reset();render();window.addEventListener('focus',render)
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready).then(()=>{$('offline').textContent='Ready offline.'}).catch(()=>{$('offline').textContent='Offline cache unavailable.'})

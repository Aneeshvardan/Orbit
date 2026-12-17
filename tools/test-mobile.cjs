const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm')
const mergeBackup=require('../mobile/data.js')
const dir=__dirname+'/../mobile/'
const id='b5288643-42a0-4866-bc65-aef1cafeef64'
const backup={format:'orbit-backup-1',tasks:[{id,name:'Test',at:'2026-12-17T16:30:00',star:true}],notes:['sample'],draft:'idea'}
const merged=mergeBackup({tasks:[],notes:[]},JSON.stringify(backup))
assert.equal(merged.tasks[0].star,true)
assert.deepEqual(merged.notes,['sample','idea'])
merged.tasks[0].name='local change'
assert.deepEqual(mergeBackup(merged,JSON.stringify(backup)),merged)
assert.throws(()=>mergeBackup(merged, JSON.stringify({...backup,tasks:[{id:'bad'}]})))
const html=fs.readFileSync(dir+'index.html','utf8')
const elements={}
function element(){return {value:'',children:[],style:{},setAttribute(){},replaceChildren(){this.children=[]},append(...kids){this.children.push(...kids)},focus(){},reset(){},showModal(){},close(){}}}
function get(id){assert(html.includes('id="'+id+'"'));return elements[id]??=element()}
const mock={mergeBackup,localStorage:{},document:{getElementById:get,createElement:element,documentElement:{dataset:{}}},navigator:{},window:{addEventListener(){}},confirm:()=>true,crypto,structuredClone}
vm.runInNewContext(fs.readFileSync(dir+'pocket.js','utf8'),mock)
const submit=()=>get('editor').onsubmit({preventDefault(){}})
get('entry').value='New task';submit()
assert.equal(JSON.parse(mock.localStorage.pocket).tasks[0].name,'New task')
const check=get('list').children[0].children[0];check.checked=true;check.onchange()
assert(JSON.parse(mock.localStorage.pocket).tasks[0].done)
get('notes').onclick();get('entry').value='My note';submit()
assert.deepEqual(JSON.parse(mock.localStorage.pocket).notes,['My note'])
get('list').children[0].children[2].onclick()
assert.equal(JSON.parse(mock.localStorage.pocket).notes.length,0)
for(const item of JSON.parse(fs.readFileSync(dir+'manifest.webmanifest','utf8')).icons)assert(fs.existsSync(dir+item.src))
console.log('Pocket data, duplicate merge, task and note controls, manifest passed')

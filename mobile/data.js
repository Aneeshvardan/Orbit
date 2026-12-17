'use strict'
function mergeBackup(current,raw){
  const data=JSON.parse(raw)
  if(data?.format!=='orbit-backup-1'||!Array.isArray(data.tasks)||!Array.isArray(data.notes))throw Error('Invalid backup')
  const tasks=current.tasks.slice(),ids=new Set(tasks.map(t=>t.id))
  for(const item of data.tasks){
    const {id,name,at}=item||{}
    if(typeof name!=='string'||!name.trim()||name.length>220||typeof id!=='string'||!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id)||typeof at!=='string'||(at&&(!/^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d)?$/.test(at)||!Number.isFinite(Date.parse(at)))))throw Error('Invalid task')
    if(ids.has(id))continue
    ids.add(id)
    tasks.push({name,at,id,done:!!item.done,star:!!item.star,fired:!!item.fired,isTimer:!!item.isTimer})
  }
  const notes=[...new Set([...current.notes,...data.notes,data.draft].filter(n=>typeof n==='string'&&n.trim()))]
  return {tasks,notes}
}
if(typeof module!=='undefined')module.exports=mergeBackup

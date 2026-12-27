// Transactions on the projects store serialize across windows. Read the
// expected revision inside the same transaction as the write or deletion.
export function transactProject(db, session, record, files=new Map()){
 return new Promise((resolve,reject)=>{
  const tx=db.transaction(['projects','files'],'readwrite')
  const projects=tx.objectStore('projects'),media=tx.objectStore('files')
  const read=projects.get(session.id)
  let failure
  tx.onabort=()=>reject(failure||tx.error||Error('Storage unavailable'))
  tx.oncomplete=()=>{
   session.revision=record?.revision??null
   resolve()
  }
  read.onsuccess=()=>{
   try{
    const previous=read.result
    if(revision(previous)!==session.revision){
     failure=Error('Another window changed or deleted this project.')
     failure.name='ConflictError'
     tx.abort()
     return
    }
    if(record){
     if(record.id!==session.id)throw Error('Wrong project')
     for(const [key,file] of files)media.put(file,key)
     record.revision=crypto.randomUUID()
     projects.put(record)
    }else if(previous){
     const ids=q=>[...q.assets,...(q.history?.extra||[])].filter(a=>!a.demo).map(a=>a.id)
     const unused=new Set(ids(previous))
     projects.delete(session.id)
     const all=projects.getAll()
     all.onsuccess=()=>{
      for(const q of all.result)for(const key of ids(q))unused.delete(key)
      for(const key of unused)media.delete(key)
     }
    }
   }catch(err){failure=err;tx.abort()}
  }
 })
}
export function revision(project){
 return project?(project.revision||'legacy-'+project.updated):null
}

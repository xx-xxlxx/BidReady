// A self-contained sandbox for each visitor. Only the simulated fixture is fetched.
let workspace
async function api(path,d) {
  if (!sessionStorage.getItem('visit')) throw Error('请进入演示')
  if (!workspace) {
    workspace=JSON.parse(sessionStorage.getItem('work')) || await (await fetch('./static/demo.json')).json()
    workspace.logs ??= []
  }
  const {project:p,profiles,logs}=workspace
  const {pathname,searchParams}=new URL(path,location.origin)
  const user={name:'Demo',profile:'Xia',admin:false}
  if(pathname==='/me') return {user,profiles,zone:p.zone}
  if(pathname==='/projects'){
    const q=searchParams.get('q')||''
    return (p.title+p.filename).toLowerCase().includes(q.toLowerCase()) ?
      [{...p,analyzed:true,total:p.tasks.length,done:p.tasks.filter(t=>t.status==='Done').length}] : []
  }
  if(!pathname.startsWith('/projects/harbor')) throw Error('请选择演示项目')
  if(pathname.endsWith('/audit')) return logs
  if(pathname.endsWith('/personal-agent')){
    const tasks=p.tasks.filter(t=>['Xia','@Demo'].includes(t.owner)&&t.status!=='Done')
    return new Blob(['# BidReady · Simulated Data\n\n',JSON.stringify(tasks,null,2)],{type:'text/markdown'})
  }
  if(pathname.includes('/report/')){
    const csv=pathname.endsWith('/csv')
    const rows=[['ID','要求','来源','原文','结论','证据','复核备注'],...p.rows.map(r=>[r.requirement_id,r.requirement_description,r.source_location,r.source_text,r.review||r.ai,r.evidence,r.notes])]
    const cell=v=>'"'+String(v).replace(/^[\s]*[=+@-]/,"'$&").replaceAll('"','""')+'"'
    return new Blob([csv?'\uFEFF'+rows.map(row=>row.map(cell).join(',')).join('\r\n'):
      '# '+p.title+' · Simulated Data\n\n'+rows.slice(1).map(row=>row.map((v,i)=>rows[0][i]+' · '+v).join('  \n')).join('\n\n')])
  }
  const record=(subject,obj,patch)=>{
    const changes={}
    for(const [k,v] of Object.entries(patch))if(obj[k]!==v) changes[k]=[obj[k],v]
    logs.unshift({actor:'Demo',at:new Date().toISOString(),subject,changes})
    Object.assign(obj,patch)
  }
  if(d){
    let count=0
    if(d.op==='task'){
      if(d.patch.title!==undefined&&!d.patch.title.trim())throw Error('请输入任务标题')
      if(!d.ids.length){
        const id=crypto.randomUUID()
        p.tasks.push({id})
        d.ids.push(id)
      }
      for(const id of d.ids) record(id,p.tasks.find(t=>t.id===id),d.patch)
    }else if(d.op==='review'){
      const r=p.rows.find(r=>r.requirement_id===d.id)
      if(d.review&&d.review!==r.ai&&!d.notes.trim())throw Error('请填写复核理由')
      record(d.id,r,{review:d.review,notes:d.notes,suggestion:!d.review||d.review===r.ai?r.action:d.review==='Matched'?'留存复核证据。':'请根据复核记录跟进。'})
    }else if(d.op==='follow'){
      for(const r of p.rows){
        if((r.review||r.ai)==='Matched'||p.tasks.some(t=>t.requirement_id===r.requirement_id)) continue
        const t={id:crypto.randomUUID()}
        record(t.id,t,{owner:'Xia',priority:'High',due_date:p.today,status:'To do',title:'复核 · '+r.requirement_description,requirement_id:r.requirement_id})
        p.tasks.push(t); count++
      }
    }else throw Error('此功能请使用本机完整版')
    p.version++
    sessionStorage.setItem('work',JSON.stringify(workspace))
    return {count}
  }
  p.summary=['Matched','Needs Verification','Gap Identified'].map(k=>k+' · '+p.rows.filter(r=>(r.review||r.ai)===k).length).join('　')
  for(const row of p.preview)if(row.change==='keep')Object.assign(row,p.tasks.find(t=>t.id===row.id))
  return structuredClone(p)
}

(function(root){
 const fields={name:'称呼',company:'公司',phone:'联系方式',product:'意向产品',amount:'意向金额',budget:'预算',decision:'决策人',vehicle:'车型 / 规格',need:'需求与顾虑',stage:'沟通阶段'};
 const stages=['初步接触','需求沟通','方案评估','报价沟通','跟进中','已成交'];
 const clone=x=>JSON.parse(JSON.stringify(x)),compact=s=>String(s||'').replace(/[\s\p{P}\p{S}]/gu,'');
 const hash=s=>{let n=2166136261;for(const c of s)n=Math.imul(n^c.charCodeAt(0),16777619);return (n>>>0).toString(36)};
 const eventId=(m,i=0)=>m.id||'turn-'+hash((m.created||'')+'|'+m.text+'|'+i);
 function setup(p){const n=clone(p);if(!n.crm){n.crm={enabled:true,manual:{},fieldMeta:{},logs:[],processed:[],suggestions:[]};for(const k of Object.keys(fields))if(n[k]&&!(k==='stage'&&n[k]==='需求沟通'))n.crm.manual[k]=true}n.crm={enabled:true,manual:{},fieldMeta:{},logs:[],processed:[],suggestions:[],...n.crm};return n}
 function dates(text,now){const s=String(text||'');let day;const explicit=s.match(/(20\d{2})[年/-](\d{1,2})[月/-](\d{1,2})(?:日|号)?/);const base=new Date(now+8*3600000);if(explicit)day=`${explicit[1]}-${explicit[2].padStart(2,'0')}-${explicit[3].padStart(2,'0')}`;else if(/今天|明天|后天/.test(s)){base.setUTCDate(base.getUTCDate()+(/后天/.test(s)?2:/明天/.test(s)?1:0));day=base.toISOString().slice(0,10)}else return '';
 const t=s.match(/(上午|下午|晚上|中午)?\s*(\d{1,2})(?:[点时](半|\d{1,2}分?)?|:(\d{2}))/);if(!t)return '';let h=Number(t[2]),m=t[3]==='半'?30:Number((t[3]||t[4]||'0').replace('分',''));if(/下午|晚上|中午/.test(t[1]||'')&&h<12)h+=12;if(h>23||m>59)return '';const result=day+'T'+String(h).padStart(2,'0')+':'+String(m).padStart(2,'0');const check=new Date(result+':00+08:00');if(Number.isNaN(+check)||new Date(+check+8*3600000).toISOString().slice(0,10)!==day)return '';return result}
 function apply(profile,followups,data,messages,now=Date.now()){
  const p=setup(profile),tasks=clone(followups),crm=p.crm;if(!crm.enabled)return {profile:p,followups:tasks,changed:[],skipped:[]};
  const events=messages.filter(m=>m.role==='customer'&&m.text).map((m,i)=>({...m,id:eventId(m,i),at:m.created||0}));
  const source=evidence=>events.findLast(m=>compact(m.text).includes(compact(evidence)));
  const changed=[],skipped=[];
  for(const item of (data?.facts||[]).slice(0,15)){
   if(!fields[item.field]||typeof item.value!=='string'||!item.value.trim()||item.value.length>500||typeof item.evidence!=='string'||item.evidence.length<2)continue;
   const src=source(item.evidence);if(!src||!compact(item.evidence).includes(compact(item.value))&&item.field!=='stage')continue;
   if(item.field==='stage'&&(!stages.includes(item.value)||item.value==='已成交'&&(!/已付款|已经付款|已付|已签约|已成交|合同签了|付款成功/.test(item.evidence)||/如果|假如|假设|还没|未付款|没有/.test(item.evidence))))continue;
   if(item.field==='amount'&&!/^\d+(?:\.\d{1,2})?$/.test(item.value))continue;
   const value=item.value.trim(),old=String(p[item.field]||'');if(old===value)continue;
   if(crm.manual[item.field]){if(!crm.suggestions.some(s=>s.field===item.field&&s.value===value))crm.suggestions.push({...item,sourceId:src.id,at:now});skipped.push(item.field);continue}
   if((crm.fieldMeta[item.field]?.sourceAt||0)>src.at)continue;
   p[item.field]=value;if(item.field==='name')p.initial=Array.from(value)[0];crm.fieldMeta[item.field]={evidence:item.evidence,sourceId:src.id,sourceAt:src.at,updatedAt:now};changed.push(item.field);
  }
  const f=data?.followup;
  if(f&&typeof f.title==='string'&&f.title.trim()&&!/已预约|预约成功|已联系|已完成|已下单|已成交/.test(f.title)&&typeof f.evidence==='string'&&source(f.evidence)){
   const src=source(f.evidence),kind=['price','scope','schedule','warranty','decision','other'].includes(f.kind)?f.kind:'other',same=tasks.find(t=>t.customerId===p.id&&t.autoKind===kind&&!t.done),doneSame=tasks.some(t=>t.customerId===p.id&&t.autoSourceId===src.id&&t.done);
   if(!doneSame&&!crm.processed.includes(src.id)){
    const dueText=typeof f.dueText==='string'&&f.dueText&&compact(src.text).includes(compact(f.dueText))?f.dueText:'';
    const entry={id:same?.id||'follow-auto-'+p.id+'-'+hash(src.id+kind),industry:'general',customerId:p.id,customerName:p.name,title:f.title.slice(0,100),detail:'客户原话：'+f.evidence.slice(0,600),due:dates(dueText,src.at||now),dueText,created:same?.created||new Date(now).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai'}),done:false,origin:'auto',autoKind:kind,autoSourceId:src.id,updatedAt:now};
    if(same){if(!same.manualEdited)tasks.splice(tasks.indexOf(same),1,entry)}else tasks.push(entry);
   }
  }
  for(const src of events){if(crm.processed.includes(src.id))continue;if(!crm.logs.some(l=>l.sourceId===src.id))crm.logs.unshift({id:'log-'+src.id,sourceId:src.id,created:src.at||now,text:src.text});crm.processed.push(src.id)}
  crm.lastSyncedAt=now;crm.lastChanges=changed;return {profile:p,followups:tasks,changed,skipped};
 }
 function manualEdit(previous,next){const p=setup(next),old=previous||{};for(const k of Object.keys(fields))if(String(p[k]||'')!==String(old[k]||''))p.crm.manual[k]=true;return p}
 const api={fields,eventId,setup,apply,manualEdit,dates};if(typeof module==='object'&&module.exports)module.exports=api;else root.CustomerCRM=api;
})(typeof window==='object'?window:globalThis);

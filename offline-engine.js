(function(root){
 const normalize=s=>String(s||'').replace(/[\s\p{P}\p{S}]/gu,'');
 function signature(s){let a=2166136261,b=2246822519;for(const c of normalize(s)){const n=c.codePointAt(0);a=Math.imul(a^n,16777619);b=Math.imul(b^n,3266489917)}return 'sig:'+(a>>>0).toString(16).padStart(8,'0')+(b>>>0).toString(16).padStart(8,'0')}
 const topics={
 price:[['价格咱们可以具体聊。','这笔钱花得是否合适，确实需要算清楚。','您希望花得值，我明白。','我先把费用和对应内容给您对清楚。'],['您是跟其他方案比觉得高，还是超出了原来的预算？','您最希望保留哪一项，咱们先按实际需要核对？','您最在意的是总价，还是后面还会不会产生费用？','您觉得哪一部分和预期差得最多？','您希望我先说明具体包含什么，还是可调整的范围？','您判断合适与否，最看重哪一个条件？']],
 think:[['可以，您按自己的节奏考虑。','没问题，咱们不用急着定。','好的，先把没想清楚的地方聊明白。','您先考虑，有疑问随时说。'],['您现在最拿不准的是哪一部分？','还有哪项信息需要我补充，方便您做判断？','您是想再比较一下，还是时间上还需要安排？','您最想再确认的是费用、内容还是后续服务？']],
 competitor:[['比较一下很正常，咱们按相同条件看。','您多了解几家也好，我把能确认的内容说清楚。','选择适合自己的更重要。'],['您看到的另一份方案主要差在哪一项？','您比较时最看重价格、具体范围还是售后？','您方便说一下对方包含的内容，咱们逐项核对？']],
 authority:[['可以，大家确认清楚再决定。','没问题，需要一起商量的内容我可以整理。','您先和家人或同事沟通。'],['对方最关心哪一项，我先把那部分说清楚？','需要我先整理费用、范围还是后续安排？','还有谁会一起参与决定，最想先了解什么？']],
 general:[['这部分我先按您的具体情况核对。','我先把情况了解清楚，再给您准确说明。','可以，咱们把关键条件说清楚。','您提到的细节需要再确认一下。'],['您具体指的是哪款产品或哪项服务？','您最想先确认哪一部分？','您方便补充一下具体需求或使用情况吗？','有哪些条件是您一定要满足的？']]
 };
 function classify(t){if(/贵|价格.*高|报价.*高|便宜|不划算|预算不够|超出预算/.test(t))return'price';if(/考虑|想想|再说|不急/.test(t))return'think';if(/别家|对比|竞品|比较/.test(t))return'competitor';if(/家人|老板|领导|商量|拍板/.test(t))return'authority';return'general'}
 function grounded(doc){let s=String(doc?.answer||doc?.content||'').replace(/^您好[，,]?/,'').replace(/非常受欢迎的|高品质|最合适的/g,'');const sentences=s.match(/[^。！？\n]+[。！？]?/g)||[];return sentences.filter(x=>x.length<=92&&!/[？?]|我让|留个|发个定位|预约成功|已经|已为|保证|绝对|免费|百分之百|根治/.test(x)).slice(0,1).join('')}
 function generate(ctx){
  const text=String(ctx.text||''),topic=classify(text),profile=ctx.profile||{},history=ctx.history||[];
  const previous=[...(ctx.avoidReplies||[]),...history.filter(m=>m.role==='assistant').map(m=>m.text||'')],used=new Set([...(ctx.usedSignatures||[]),...previous.map(signature)]);
  const name=String(profile.name||'').slice(0,24),address=name&&!/客户|待填/.test(name)?name+'，':'';
  let documents=(ctx.docs||[]).filter(d=>d.enabled!==false);if(/二手车/.test(profile.product||'')&&!/保养|机油|套餐|198/.test(text))documents=documents.filter(d=>!/198|保养套餐/.test(d.title+' '+d.content));
  const best=topic==='general'?documents[0]:null,fact=grounded(best);let bodies,questions,sources=[];
  if(fact){bodies=[fact];questions=['您想再确认哪项具体条件？','具体适用情况还需要按您的需求核对。','其他细节我核实清楚后再告诉您。','您还有哪一点需要说明？'];sources=[best.id]}
  else [bodies,questions]=topics[topic];
  if(/质保|保修|保证|不用排队|一定|承诺/.test(text)&&!fact){bodies=['这项条件需要核实具体范围和适用情况，确认后再明确告诉您。'];questions=['您最关心的是哪一条？','您方便说一下具体产品或服务吗？','我先按您关心的项目逐项确认。']}
  if(/刹车|制动|胸痛|用药|诊断/.test(text)&&!fact){bodies=['这类情况需要专业人员结合实际情况检查，不能只凭描述下结论。'];questions=['您方便说明一下具体表现吗？','您先把出现问题的情况告诉我。']}
  const offset=previous.length;
  for(let n=0;n<512;n++){const i=n+offset,body=bodies[i%bodies.length],q=questions[Math.floor(i/bodies.length)%questions.length];let reply=(i%3===0?address:'')+body+q;
   if(topic==='price'&&profile.budget&&/预算/.test(q))reply=(i%3===0?address:'')+'您说的预算我会一起考虑。'+body+'您最不愿意舍弃的是哪一项？';
   if(reply.length>120)reply=body+q;if(reply.length>120)reply=body;
   if(i>=bodies.length*questions.length*3){const leads=['我先跟您确认一下。','咱们从实际需要出发。','您也可以先不着急决定。','我会按您关心的部分说明。'];reply=leads[Math.floor(i/(bodies.length*questions.length*3))%leads.length]+body+(q.length+body.length<85?q:'')}
   if(!used.has(signature(reply)))return {paragraphs:[reply],sources,topic:'客户回复',reason:'',next:'',crm:{facts:[],followup:null},provider:'本地保障',mode:'local',created:Date.now()};
  }
  return {paragraphs:['您最关心的细节我记下了，具体条件还需要逐项核对。您再补充一个最重要的要求，我按这个给您确认。'],sources:[],topic:'客户回复',crm:{facts:[],followup:null},provider:'本地保障',mode:'local',created:Date.now()};
 }
 const api={generate,signature};if(typeof module==='object'&&module.exports)module.exports=api;else root.OfflineEngine=api;
})(typeof window==='object'?window:globalThis);

(function(root){
  const clean=s=>String(s||'').toLowerCase().replace(/[\s\p{P}\p{S}]/gu,'');
  const groups=[['套餐','团购','198','项目','包含','包括'],['全合成','半合成','合成油'],['适用','适配','能用','够吗','什么车'],['额外','另外收费','隐形','增项','其他收费'],['预约','预定','约时间'],['品牌','牌子'],['多久','多长时间','分钟','小时'],['排队','周末','等多久'],['质保','保修','售后'],['抖动','发抖','不稳'],['刹车','制动'],['轮胎','鼓包','花纹'],['空调','异味'],['油耗','耗油'],['雨刮','刮不干净'],['电瓶','电池','启动'],['变速箱','换挡'],['防冻液','冷却液'],['底盘','过坑'],['结束','截止','有效期','活动'],['定位','地址','位置','路线','远'],['机油','润滑油'],['多少钱','费用','收费','价格']];
  const words=s=>{s=clean(s).replace(/你们|这个|那个|一下|客户|您好|请问|我们|觉得|就是|什么|可以|还是/g,'');const set=new Set();for(let i=0;i<s.length-1;i++)set.add(s.slice(i,i+2));return set};
  function classify(t){if(/老板|领导|拍板|家人|审批|决策|先生|老公|老婆/.test(t))return 'authority';if(/再考虑|考虑一下|想想|暂时不|不急|以后|商量|等等/.test(t))return 'think';if(/贵|不划算|不值|预算有限|预算不够|超[出预算]|价格.*高|价位.*高|价钱.*高|这个价.*高|报价.*高|不便宜|不低|预算有压力|预算吃紧|收费.*高|花不起|承受不了|负担不起|便宜点|降价|打折|优惠点/.test(t))return 'price';if(/竞品|对比|比较|别家|别人家|隔壁|其他品牌/.test(t))return 'competitor';return 'general'}
  function rank(text,docs,history=[]){const q=clean(text),qw=words(text),g=groups.map(x=>x.some(w=>q.includes(w)));const prior=history.filter(m=>m.role==='customer').slice(-4).map(m=>m.text).join(' ');const packageContext=/198|套餐|团购/.test(text+' '+prior);return docs.filter(d=>d.enabled!==false).map(d=>{const title=d.question||d.title||'',t=clean(title),tw=words(title);let overlap=0;qw.forEach(w=>{if(tw.has(w))overlap++});let score=overlap*2+overlap/Math.max(1,qw.size)*6;groups.forEach((x,i)=>{if(g[i]&&x.some(w=>t.includes(w)))score+=7});for(const tag of d.tags||[])if(tag.length>=2&&q.includes(clean(tag)))score+=3;if(q===t)score+=80;if(packageContext&&/198/.test(d.sourceFile||title))score+=2;const hasSpecific=g.some((v,i)=>v&&i>=9&&i<=18);if(hasSpecific){groups.forEach((x,i)=>{if(i>=9&&i<=18&&g[i]&&!x.some(w=>t.includes(w)))score-=7})}if(qw.size&&overlap===0&&!g.some((v,i)=>v&&groups[i].some(w=>t.includes(w))))score=0;return {doc:d,score}}).filter(x=>x.score>=7).sort((a,b)=>b.score-a.score).slice(0,3)}
  const normalizeReply=s=>String(s||'').replace(/[\s\p{P}\p{S}]/gu,'');
  const replySignature=s=>{let a=2166136261,b=2246822519;for(const c of normalizeReply(s)){const n=c.codePointAt(0);a=Math.imul(a^n,16777619);b=Math.imul(b^n,3266489917)}return 'sig:'+((a>>>0).toString(16).padStart(8,'0'))+((b>>>0).toString(16).padStart(8,'0'))};
  const plan=(angle,body,questions)=>({angle,body:Array.isArray(body)?body:[body],questions});
  const plans={
    price:[
      plan('弄清价格顾虑',['咱们先把您觉得贵的地方聊清楚，看看是预算需要调整，还是方案里的价值还没说明白。','价格合不合适，要结合您实际需要的内容来看。我先听听您最在意的地方。'],['您觉得贵，主要是超出了预期预算，还是和其他方案相比有差距？','您希望控制在什么范围内，或者先弄清哪一项费用？','您方便说说，哪一部分让您觉得不太值吗？','您更想先比较具体内容，还是看看有没有更合适的配置？']),
      plan('确认预算',['方案可以围绕您的实际需要来核对，咱们先把必须保留的项目找出来。','我先了解您的预算，再帮您看看哪些是必要项目、哪些可以另外选择，能调整的地方给您说清楚。'],['您原来计划的预算大概是多少？','在预算范围内，您最不愿意舍弃的是哪一项？','您想控制的是这次总支出，还是后面持续产生的费用？','您希望我先帮您核对哪些可以调整的地方？']),
      plan('确认值得投入的价值',['我们可以从您最想解决的问题往回看，确认方案里哪些内容真正用得上。','这笔投入要不要花，还是要看它能不能解决您眼前最在意的事。'],['您最希望这次先解决哪一个问题？','如果只能保留一个最有价值的部分，您会选哪一个？','您判断这笔钱花得值，最看重什么结果？','您更关心眼前效果，还是后续使用和服务是否省心？']),
      plan('把费用说具体',['我把已包含的、可选的和需要另外确认的项目分开列，您就容易判断总共要花多少。','总价里每一项是做什么的，咱们可以一项一项过，没必要的内容也一起确认。'],['您比较在意哪些具体费用？','您最想先确认的是服务内容，还是后面会不会再加费用？','您手头有没有报价明细？我可以按同一个口径帮您核对。','咱们先从您最有疑问的那一项开始，好吗？']),
      plan('先验证效果',['您还拿不准的话，我们可以先用一个具体场景把方案讲明白，再决定要不要继续。','我想让您看到这项服务怎么用在您的情况里，先把关键问题验证清楚。'],['您愿意先拿一个实际遇到的问题来核对吗？','您最想先看清楚哪一个使用环节？','如果要进一步确认效果，您希望先验证什么？','咱们先约定一个判断标准，您看怎样才算满足需要？']),
      plan('核实可调整条件',['能否调整费用，需要结合具体项目和条件确认，我把可以商量的部分核实清楚再回复您。','我先了解您希望保留的内容，再核对有没有更合适的配置或安排。'],['您希望总价调整到什么范围？','如果调整方案，哪些条件是您一定要保留的？','除了价格，您还有哪些必须满足的要求？','您更倾向于调整范围，还是先确认现有方案的价值？'])
    ],
    think:[
      plan('找出未解决的顾虑','您认真考虑很正常，我先把您还不确定的地方补清楚。',['现在最让您犹豫的是预算、方案，还是后续服务？','您还缺哪一项信息，才比较好做判断？','您最想再确认的一个细节是什么？','有没有哪个地方我还没解释清楚？']),
      plan('尊重客户节奏','咱们不用急着定，按您的节奏来，有针对性的资料我先整理给您。',['您是想再比较一下，还是最近暂时没有安排这件事？','您方便说说预计什么时候再考虑吗？','下次联系前，我先帮您准备什么会更有用？','您更愿意先看资料，还是找个时间聊具体问题？']),
      plan('约定有价值的跟进','我先围绕您最关心的一点整理说明，下次就聊这一项，不占用您太多时间。',['您希望我先补充哪部分内容？','我们下一次沟通，您最希望弄清楚什么？','您觉得什么时候再联系比较合适？','我先把关键区别列清楚，您看完再聊，可以吗？'])
    ],
    competitor:[
      plan('统一比较标准','您多看几家是应该的，咱们把范围和条件对齐，比较起来才更清楚。',['您比较时最看重哪几个方面？','哪家的哪一点更符合您的期待？','您方便把两份方案的主要内容说一下吗？','您想先比费用、配置，还是服务保障？']),
      plan('听懂选择偏好','我先了解您为什么更倾向另一份方案，再把我们这边能做到的具体说清楚。',['对方最打动您的是什么？','您觉得另一份方案解决了您哪个顾虑？','您最希望我们说明哪一处差异？','您已经比较过哪些实际使用或交付细节？']),
      plan('用可核实的内容比较','我把可以确认的项目列出来，需要补充的也如实写清，方便您自己判断。',['咱们先从最重要的一项开始核对，好吗？','您手上有没有详细清单，可以一起对照？','您更希望看实际使用说明，还是服务和交付条款？','哪一个条件会影响您的最终选择？'])
    ],
    authority:[
      plan('了解共同决策人','这类决定一起确认更稳妥，我可以把重点整理得容易转述一些。',['其他参与人最关心预算、效果，还是后续安排？','对方一般会重点看哪几项？','还有谁需要一起了解这个方案？','您最希望我补充哪一点，方便您和对方讨论？']),
      plan('准备一页说明','我把需求、方案范围和待确认项整理成一页，您们讨论时也省得反复找信息。',['您觉得说明里最应该突出什么？','您愿意先看一版简要说明，再决定怎么沟通吗？','要不要把对方关心的问题也一起列进来？','哪部分内容您觉得最难向对方解释？']),
      plan('安排共同确认','如果您觉得合适，我们可以邀请相关人一起沟通，问题当面确认会更直接。',['您们通常什么时候方便一起聊？','下次沟通需要谁一起参加比较合适？','您希望先内部讨论，还是一起确认几个关键问题？','下一次会面，您最想先达成哪一点共识？'])
    ],
    general:[
      plan('先了解具体需求','我先了解您的实际情况，再给您有针对性的说明。',['您现在最希望解决什么问题？','您问的是哪款产品或哪项服务呢？','您方便说说具体的使用情况吗？','您最想先确认哪一部分？']),
      plan('把要求说清楚','您告诉我关键要求，我按这些条件逐项核对，避免给您不合适的信息。',['有什么条件是一定要满足的？','您目前已经了解了哪些信息？','您更关心费用、内容，还是后续安排？','您之前遇到过什么不太满意的情况吗？']),
      plan('补齐必要信息','这部分我想核实清楚再回答您，具体条件不同，适用的方案也会不同。',['您能补充一下产品、规格或使用场景吗？','您希望我先核对哪个具体问题？','您手上有没有相关说明，方便我们按同一口径确认？','还有什么背景信息会影响您的选择？'])
    ]
  };
  const openings={
    price:['您把这笔投入算清楚，我完全理解。','您会认真比较价格，我理解。','这笔钱要花得明白，您的顾虑我理解。','您提到的价格问题，我们可以具体聊清楚。','您希望花得值，这一点我明白。','您的顾虑很实际，我先把情况了解清楚。','我明白，您想选一个合适又值得的方案。','价格这部分，咱们可以仔细核对一下。'],
    think:['没问题，您认真考虑是应该的。','当然可以，不用急着做决定。','我理解，您希望再想清楚一些。','好的，咱们把还不确定的地方慢慢说清楚。','您按自己的节奏来就好。','我明白，重要的决定确实需要想一想。'],
    competitor:['您多比较几家很正常。','选之前多做些功课，确实更踏实。','我理解，您希望把不同方案看明白。','好的，咱们把您关心的区别具体聊一聊。','您愿意多比较，说明对这件事很认真。','我先听听您的想法，方便把差异说准确。'],
    authority:['理解，一起确认会更稳妥。','当然，这件事需要相关人都了解清楚。','没问题，咱们先把讨论需要的信息备齐。','我明白，您也需要把方案向对方说明白。','好的，我先帮您把沟通重点梳理清楚。','这一步很重要，咱们可以配合您们的安排。'],
    general:['可以，我先了解一下。','好的，我帮您一起梳理。','没问题，您具体说说。','我明白，咱们先把关键问题弄清楚。','可以的，您先说说现在的情况。','我先听听您的需求。']
  };
  const bridges=['','这样您做决定时，心里也更有数。','我把能确认的内容说明白，您再按自己的需要判断。','咱们先把最重要的一点确认好。','您关心的细节，咱们可以逐项核对。','先把情况弄清楚，后面安排起来也更合适。'];
  function safeAnswer(doc){
    let a=String(doc.answer||doc.content||'').replace(/\[[^\]]+\]/g,'').replace(/^您好[，,！!。\s]*/,'');
    a=a.replace(/非常受欢迎|高品质|100%|万无一失/g,'').replace(/保证您来了就能做|不用排队等待|不用排队|到店免排队|无隐形消费|没有隐形消费/g,'');
    const sentences=a.match(/[^。！？]+[。！？]?/g)||[a];const result=[];
    for(let sentence of sentences){
      if(/已为您|登记成功|专属顾问|期待您的|祝您|我让技术顾问|覆盖了.*90%|直接进车间|锁定.*名额/.test(sentence))continue;
      sentence=sentence.split(/您方便|您留个|您可以发|您留一下|我确认后给您/)[0].replace(/[，,；;\s]+$/,'');
      if(sentence.length<7)continue;sentence=sentence.replace(/^[是的好的，,]+/,'').replace(/包含了/g,'包含').replace(/，。/g,'。');
      if(!/[。！？]$/.test(sentence))sentence+='。';result.push(sentence);if(result.length>=3)break;
    }
    return result.join('');
  }
  function knowledgePlans(text,doc,profile){
    const raw=String(doc.answer||doc.content||''),q=String(doc.question||doc.title||'');let fact=safeAnswer(doc);let angle='说明服务内容';
    let asks=['您最想再确认哪一个细节？','您方便说说具体使用情况吗？','您希望我先帮您核对哪部分适用条件？','您还有哪一点不太放心，我再给您说明？','您比较关心的是具体内容，还是后续安排？','您把实际需求告诉我，我再帮您核对是否合适。','您想先确认范围，还是具体怎么安排？','您希望我把哪部分再说详细一点？'];
    if(/我的.*(车|电话)|电话是|号码是|1[3-9]\d{9}/.test(text)){fact='信息收到了，接下来还需要核对服务是否适配，以及您方便的时间。';angle='确认后续安排';asks=['您希望哪天安排呢？','您有没有比较方便的时间段？','您还有什么希望提前确认的细节？','我们先把服务范围确认清楚，再安排时间，您看可以吗？']}
    else if(/刹车|制动|轮胎|冷却液|防冻液|方向盘|底盘|油耗|变速箱/.test(text)){fact='您说的情况，需要结合车辆信息和实际检查来判断。我先把发生的条件了解清楚，再由技师核实原因和处理项目。';angle='先了解车况';asks=['这个情况通常在什么速度、路况或者操作下出现？','您方便说一下车型、年份和现在的里程吗？','这个现象是最近才出现的，还是已经持续一段时间了？','最近有没有做过维修、换过配件，或者出现其他变化？','除了您提到的表现，还有没有声音、气味或其他异常？','您先把出现问题时的情况描述一下，好吗？']}
    else if(/品牌|牌子/.test(text)){const ex=raw.match(/[（(]如([^）)]+)[）)]/);if(ex)fact='资料列出的品牌有'+ex[1].replace(/等$/,'')+'等，实际可选的系列需要结合车型和门店供应确认。';angle='确认品牌与规格';asks=['您是什么车型、哪一年的车呢？','您有没有常用的品牌或明确的规格要求？','您方便提供车型信息，我先核对合适的系列？','您更想先了解品牌，还是具体规格和适配情况？','您之前使用的是哪个系列？我先把信息核对准确。','您把车型和年份告诉我，咱们再看实际可选范围。']}
    else if(/时间|多久|预约|周末|排队/.test(text)){angle='确认服务时间';asks=['您哪天、哪个时间段过来比较方便？','您希望工作日安排，还是周末呢？','您有没有必须在几点之前完成的安排？','您把方便的时间告诉我，我先核对工位和等候情况。','您是想尽快安排，还是提前约一个方便的时段？','您预计什么时候到店，我先把需要确认的项目记清楚？','如果需要等待，您大概能预留多长时间？','您想先确认服务时长，还是可预约的时间段？']}
    else if(/质保|保修|售后/.test(text)){angle='核实售后范围';asks=['您想重点了解哪一项配件或服务的质保？','您更关心质保期限，还是适用条件呢？','我先把对应的书面条款核实清楚，再给您说明，好吗？','您有没有之前遇到的售后问题，希望这次先说清楚？','您说一下具体项目，我们按对应条款来确认。','您最想先看清楚的是保障范围，还是后续处理方式？'];fact+='具体期限、范围和条件以对应书面条款为准。'}
    else if(/额外|其他收费|增项|另外收费/.test(text)){angle='核对费用边界';asks=['您最担心哪一类额外费用？','咱们把包含项和需要另行确认的项目列清楚，您看可以吗？','您希望我先解释哪一项收费？','您手上有没有报价明细，方便我们一起对照？','您比较关心本次总价，还是后续还会不会有费用？','您告诉我具体需求，我先核对是否都在当前范围里。']}
    else if(/车型|机油|套餐|保养|198/.test(text+' '+q)){angle='说明范围与适配';asks=profile.vehicle?['您提供的情况我会一起参考，还有哪些具体要求需要核对？','您最想先确认套餐内容，还是实际适配情况呢？','除了已记录的信息，还有什么需要提前说明的条件？','您更关心费用是否覆盖，还是具体使用的规格？','您希望我先把哪一项再说详细一些？','咱们先按您提供的情况核对适配范围，您看可以吗？']:['您方便说一下车型和年份吗？我先帮您核对适配范围。','您的车是什么车型，现在大概多少公里了？','您把车型信息告诉我，我先看看具体规格怎么匹配。','您最想先确认套餐内容，还是自己的车型能不能用呢？','您之前做保养时，用的是什么规格？我先一起核对。','您有没有特别想确认的项目，比如具体规格或服务范围？','您方便补充车型、年份和里程，我们把适用条件先确认清楚。','您更关心套餐里包含什么，还是到店前还要准备什么？']}
    if(!fact)fact='这部分还需要结合具体条件核实，我先了解您的要求，再给您准确说明。';
    return {angle,fact,asks};
  }
  function generate(text,ctx){
    const key=classify(text),profile=ctx.profile||{},messages=ctx.messages||[],previous=messages.filter(m=>m.role==='assistant'),priorSame=previous.filter(m=>m.key===key).length;
    const used=new Set([...(ctx.usedReplies||[]).map(x=>typeof x==='string'?x:x.text||x.paragraphs?.join('\n\n')||''),...previous.map(x=>x.paragraphs?.join('\n\n')||'')].map(x=>/^sig:[a-f0-9]{16}$/.test(x)?x:replySignature(x)));
    const ranked=rank(text,ctx.docs||[],messages),best=ranked[0]?.doc,tone=ctx.tone||'natural';
    const address=profile.name&&!/^(客户|新客户|待填写)$/.test(profile.name)?profile.name+'，':'';
    const budget=profile.budget?`您提到的预算是${profile.budget}，我会把这个条件一起考虑。`:'';
    const known=key==='general'&&best?knowledgePlans(text,best,profile):null;
    let candidates=plans[key]||plans.general;
    if(key==='price'&&priorSame===0){let preferred=/预算|超出|花不起|承受不了|负担不起/.test(text)?1:/不划算|不值/.test(text)?2:/别家|隔壁|便宜/.test(text)?0:0;candidates=[candidates[preferred],...candidates.filter((_,i)=>i!==preferred)]}
    const closers=['您看这样可以吗？','咱们先把这一点弄清楚，好吗？','您觉得从这一点开始确认合适吗？','您把最关心的地方告诉我就好。','您方便先说说自己的想法吗？','我们可以按您最在意的顺序来。'];
    const leads=known?['我给您说清楚。','可以，您问的这部分是这样的。','好的，我先把具体内容说明一下。','这项我先为您解释清楚。','您关心的这点，我具体说一下。','可以的，咱们先看清楚这一项。']:openings[key]||openings.general;
    for(let attempt=0;attempt<12000;attempt++){
      const n=priorSame+attempt;let angle,body,question,opening,bridge,extra='';
      if(known){angle=known.angle;body=known.fact;question=known.asks[n%known.asks.length];opening=leads[(n+Math.floor(n/known.asks.length))%leads.length];bridge=bridges[Math.floor(n/(known.asks.length*leads.length))%bridges.length];if(n>=known.asks.length*leads.length*bridges.length)extra=closers[Math.floor(n/(known.asks.length*leads.length*bridges.length))%closers.length]}
      else{const p=candidates[n%candidates.length];angle=p.angle;body=p.body[Math.floor(n/candidates.length)%p.body.length];question=p.questions[Math.floor(n/(candidates.length*p.body.length))%p.questions.length];opening=leads[(n+Math.floor(n/(candidates.length*p.body.length*p.questions.length)))%leads.length];bridge=bridges[Math.floor(n/(candidates.length*p.body.length*p.questions.length*leads.length))%bridges.length];if(profile.budget&&angle==='确认预算'){body=budget+body;question=question.replace('您原来计划的预算大概是多少？','在这个预算里，您最看重哪些必须保留的内容？')}if(n>=2000)extra=closers[Math.floor(n/2000)%closers.length]}
      let paragraphs;
      if(tone==='brief')paragraphs=[body,question+(bridge?' '+bridge:'')+(extra?' '+extra:'')];
      else if(tone==='professional')paragraphs=[(n%2===0?address:'')+opening+body,question+(bridge?' '+bridge:'')+(extra?' '+extra:'')];
      else paragraphs=[(n%3===0?address:'')+opening+body,question+(bridge?' '+bridge:'')+(extra?' '+extra:'')];
      if(tone==='brief'&&attempt>=1000)paragraphs[0]=opening+paragraphs[0];
      if(used.has(replySignature(paragraphs.join('\n\n'))))continue;
      return {role:'assistant',key,paragraphs,sources:known?[best.id]:[],custom:known?best.id:undefined,tone,angle,input:text,customerName:profile.name,customerId:profile.id,created:Date.now(),variantId:`${key}:${n}:${tone}`,topic:known?'知识问答':({price:'价格异议',think:'决策犹豫',competitor:'竞品比较',authority:'共同决策',general:'需求澄清'}[key]),reason:known?`参考「${best.title}」中的业务事实，用${angle}的方式回应；具体价格、范围和适用条件保持不变。`:`本轮从「${angle}」切入，先回应顾虑，再提出一个明确的问题。`,next:question};
    }
    // Never emit a duplicate as a fallback when all available combinations are exhausted.
    return null;
  }
  const api={classify,rank,generate,normalizeReply,replySignature};if(typeof module==='object'&&module.exports)module.exports=api;else root.ResponseEngine=api;
})(typeof window==='object'?window:globalThis);

/* Parse supported knowledge files locally. Source bytes never leave the browser. */
window.KnowledgeFiles = (() => {
  const decoder = new TextDecoder('utf-8');
  const nodes = (root,name) => [...root.getElementsByTagNameNS('*',name)];
  function xml(text){const d=new DOMParser().parseFromString(text,'application/xml');if(d.querySelector('parsererror'))throw Error('表格 XML 无法读取');return d}
  function normalizePath(path){const parts=[];for(const p of path.split('/')){if(p==='..')parts.pop();else if(p&&p!=='.')parts.push(p)}return parts.join('/')}
  async function unzip(buffer){
    const view=new DataView(buffer);let end=-1;
    for(let i=buffer.byteLength-22;i>=Math.max(0,buffer.byteLength-65557);i--){if(view.getUint32(i,true)===0x06054b50){end=i;break}}
    if(end<0)throw Error('不是有效的 XLSX 文件，请使用 Excel 另存为 .xlsx');
    const count=view.getUint16(end+10,true),offset=view.getUint32(end+16,true);if(count>3000)throw Error('文件内容过多，请拆分后导入');
    const entries=new Map();let pos=offset,total=0;
    for(let i=0;i<count;i++){
      if(pos+46>buffer.byteLength||view.getUint32(pos,true)!==0x02014b50)throw Error('表格压缩结构损坏');
      const flags=view.getUint16(pos+8,true),method=view.getUint16(pos+10,true),size=view.getUint32(pos+20,true),raw=view.getUint32(pos+24,true),nl=view.getUint16(pos+28,true),el=view.getUint16(pos+30,true),cl=view.getUint16(pos+32,true),loc=view.getUint32(pos+42,true);
      if(flags&1)throw Error('不支持加密表格，请移除密码后导入');total+=raw;if(total>30*1024*1024)throw Error('解压后内容超过 30 MB，请拆分表格');
      const name=decoder.decode(new Uint8Array(buffer,pos+46,nl));entries.set(name,{method,size,raw,loc});pos+=46+nl+el+cl;
    }
    const cache=new Map();
    return async name=>{if(cache.has(name))return cache.get(name);const e=entries.get(name);if(!e)return null;if(e.loc+30>buffer.byteLength||view.getUint32(e.loc,true)!==0x04034b50)throw Error('文件数据损坏');const start=e.loc+30+view.getUint16(e.loc+26,true)+view.getUint16(e.loc+28,true);if(start+e.size>buffer.byteLength)throw Error('表格数据不完整');const bytes=new Uint8Array(buffer,start,e.size);let out;
      if(e.method===0)out=bytes;
      else if(e.method===8){try{out=fflate.inflateSync(bytes,{out:new Uint8Array(e.raw)})}catch{throw Error('表格压缩数据损坏，请重新保存为 XLSX')}}else throw Error('表格采用了不支持的压缩格式');const text=decoder.decode(out);cache.set(name,text);return text;
    };
  }
  function col(ref){let n=0;for(const c of ref.match(/^[A-Z]+/i)?.[0]||'A')n=n*26+c.toUpperCase().charCodeAt(0)-64;return n-1}
  const norm=s=>String(s||'').replace(/[\s：:]/g,'').toLowerCase();
  function entriesFromRows(rows,file,sheet){
    const questionNames=['客户问题','问题','客户原话','问法','question','标题'];const answerNames=['回复话术','回答','回复','话术','标准答案','answer','内容'];
    let header=-1,q=-1,a=-1,n=-1;
    for(let i=0;i<Math.min(rows.length,12);i++){const values=rows[i].values.map(norm);q=values.findIndex(v=>questionNames.includes(v));a=values.findIndex(v=>answerNames.includes(v));if(q>=0&&a>=0){header=i;n=values.findIndex(v=>['备注','说明','notes'].includes(v));break}}
    if(header<0)return {entries:[],warning:`${sheet}：未找到“客户问题 / 回复话术”列，未导入此工作表。`};
    const entries=[];let skipped=0;
    for(const row of rows.slice(header+1)){const question=String(row.values[q]||'').trim(),answer=String(row.values[a]||'').trim(),notes=n>=0?String(row.values[n]||'').trim():'';if(!question&&!answer)continue;if(!question||!answer){skipped++;continue}if(answer.length>30000){skipped++;continue}entries.push({title:question.slice(0,160),question,answer,notes,content:answer,type:'话术模板',industry:'general',author:file,sourceFile:file,sourceSheet:sheet,sourceRow:row.row,custom:true,faq:true})}
    return {entries,warning:skipped?`${sheet}：跳过 ${skipped} 行缺失问题、回答或正文超长的数据。`:''};
  }
  async function xlsx(file){const read=await unzip(await file.arrayBuffer());const workbook=await read('xl/workbook.xml'),relsText=await read('xl/_rels/workbook.xml.rels');if(!workbook||!relsText)throw Error('缺少工作簿结构');const rels=new Map(nodes(xml(relsText),'Relationship').map(e=>[e.getAttribute('Id'),e.getAttribute('Target')]));const shared=await read('xl/sharedStrings.xml');const ss=shared?nodes(xml(shared),'si').map(si=>nodes(si,'t').map(t=>t.textContent).join('')):[];let entries=[],warnings=[],sheets=[];
    for(const sheet of nodes(xml(workbook),'sheet')){const name=sheet.getAttribute('name'),rid=sheet.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id')||sheet.getAttribute('r:id'),target=rels.get(rid);if(!target)continue;const body=await read(normalizePath(target.startsWith('/')?target:'xl/'+target));if(!body)continue;const rows=nodes(xml(body),'row').map(r=>{const values=[];for(const c of nodes(r,'c')){let v=nodes(c,'v')[0]?.textContent||'';if(c.getAttribute('t')==='s')v=ss[Number(v)]||'';else if(c.getAttribute('t')==='inlineStr')v=nodes(c,'t').map(t=>t.textContent).join('');values[col(c.getAttribute('r')||'A')]=v}return {row:Number(r.getAttribute('r'))||1,values}});const parsed=entriesFromRows(rows,file.name,name);entries.push(...parsed.entries);if(parsed.warning)warnings.push(parsed.warning);sheets.push({name,count:parsed.entries.length});if(entries.length>2000)throw Error('单次最多导入 2000 条知识，请拆分文件')}
    return {entries,warnings,sheets};
  }
  function csvRows(text){const rows=[];let row=[],value='',quoted=false;for(let i=0;i<text.length;i++){const c=text[i];if(c==='"'){if(quoted&&text[i+1]==='"'){value+='"';i++}else quoted=!quoted}else if(c===','&&!quoted){row.push(value);value=''}else if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&text[i+1]==='\n')i++;row.push(value);rows.push({row:rows.length+1,values:row});row=[];value=''}else value+=c}if(value||row.length){row.push(value);rows.push({row:rows.length+1,values:row})}return rows}
  async function parse(file){if(file.size>10*1024*1024)throw Error('文件超过 10 MB，请拆分后导入');const ext=file.name.split('.').pop().toLowerCase();if(ext==='xlsx')return xlsx(file);if(ext==='csv'){const p=entriesFromRows(csvRows((await file.text()).replace(/^\uFEFF/,'')),file.name,'CSV');return {entries:p.entries,warnings:p.warning?[p.warning]:[],sheets:[{name:'CSV',count:p.entries.length}]}}if(['txt','md'].includes(ext)){const content=(await file.text()).trim();if(content.length<10||content.length>30000)throw Error('文本长度需为 10–30,000 字');return {entries:[{title:file.name.replace(/\.[^.]+$/,''),content,type:'产品资料',industry:'general',author:file.name,sourceFile:file.name,custom:true}],warnings:[],sheets:[]}}throw Error('支持 XLSX、CSV、TXT 和 Markdown 文件')}
  return {parse};
})();

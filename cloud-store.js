/* The temporary release stores records only on this device. No cloud claims. */
(() => {
  const KEYS=['champion-customers-v1','champion-docs','champion-history','champion-followups','champion-saved','champion-reply-memory-v2','champion-profile-general','champion-workspaces','champion-industry'];
  let phase='saved',note='已保存到此浏览器';
  const snapshot=()=>({version:1,values:Object.fromEntries(KEYS.filter(k=>localStorage.getItem(k)!==null).map(k=>[k,localStorage.getItem(k)]))});
  function statusHTML(){return `<button class="save-status" data-save-status data-phase="${phase}" data-action="storage-status" title="客户、知识与对话自动保存在此浏览器"><span class="save-dot"></span><span>${note}</span></button>`}
  function paint(){document.querySelectorAll('[data-save-status]').forEach(el=>{el.dataset.phase=phase;el.querySelector('span:last-child').textContent=note})}
  function exportBackup(){download('销冠工作空间备份-'+new Date().toISOString().slice(0,10)+'.json',JSON.stringify({format:'champion-workspace',createdAt:new Date().toISOString(),snapshot:snapshot()},null,2),'application/json');toast('完整备份已导出')}
  function validate(data){
    if(data.format!=='champion-workspace'||data.snapshot?.version!==1||!data.snapshot.values?.['champion-customers-v1'])throw Error('请选择销冠工作空间导出的完整备份');
    for(const [k,v] of Object.entries(data.snapshot.values)){
      if(!KEYS.includes(k)||typeof v!=='string')throw Error('备份内容格式无效');const parsed=JSON.parse(v);
      if(k==='champion-customers-v1'&&(!parsed||parsed.version!==1||!Array.isArray(parsed.customers)||!parsed.customers.length||!parsed.sessions||!parsed.customers.some(c=>c.id===parsed.activeId)))throw Error('客户档案格式无效');
      if(['champion-docs','champion-history','champion-followups','champion-saved','champion-reply-memory-v2'].includes(k)&&!Array.isArray(parsed))throw Error('记录格式无效');
    }
    return data.snapshot;
  }
  function restore(text){
    if(text.length>3000000)throw Error('备份文件过大，请先整理内容');
    const incoming=validate(JSON.parse(text)),prior=snapshot();
    localStorage.setItem('champion-device-recovery-v1',JSON.stringify({format:'champion-workspace',createdAt:new Date().toISOString(),snapshot:prior}));
    try{for(const k of KEYS){if(incoming.values[k]===undefined)localStorage.removeItem(k);else localStorage.setItem(k,incoming.values[k])}}
    catch(error){for(const k of KEYS){if(prior.values[k]===undefined)localStorage.removeItem(k);else localStorage.setItem(k,prior.values[k])}throw Error('存储空间不足，原有记录已保留')}
    location.reload();
  }
  function info(){
    showModal('工作空间与保存',`<div class="storage-summary"><span class="storage-emblem">${icon('shield')}</span><div><h3>${note}</h3><p>客户、知识库、对话、草稿、收藏与跟进记录即时保存。</p></div></div><div class="storage-facts"><div><span>保存位置</span><strong>当前浏览器 · 自动恢复</strong></div><div><span>网络依赖</span><strong>本地保障无需模型联网</strong></div></div><p class="storage-note">重新打开同一网址会恢复此浏览器的记录。业务记录不自动同步到原站；换设备或换浏览器，请导出完整备份后导入。清除网站数据或使用无痕模式不会保留这些记录。</p><div class="actions-row"><button class="btn primary" id="export-workspace">${icon('download')} 导出完整备份</button><button class="btn" id="import-workspace">${icon('upload')} 导入完整备份</button><input id="backup-file" type="file" accept=".json,application/json" hidden></div><details style="margin-top:18px"><summary style="cursor:pointer;color:var(--muted);font-size:12px">粘贴备份内容</summary><div class="form-field" style="margin-top:12px"><label for="backup-text">工作空间备份 JSON</label><textarea id="backup-text" rows="5" placeholder="粘贴完整备份文件中的内容"></textarea></div><button class="btn" id="restore-text">恢复工作空间</button></details><div class="divider"></div><button class="btn" data-action="model-link">展示保障</button><p class="storage-caption">网页备用版使用本地保障，不需要密钥。需要实时模型时请使用桌面版。</p><details class="storage-capabilities"><summary>当前功能</summary><p>知识检索与多样化话术整理已启用；当前网页使用本地知识与沟通方法生成，未连接实时模型。客户消息和预约需要你确认执行。知识文件仅在浏览器读取，导入内容不会公开给其他访客。</p></details><p id="storage-error" class="form-error" role="alert"></p>`);
    document.getElementById('export-workspace').onclick=exportBackup;
    document.getElementById('import-workspace').onclick=()=>document.getElementById('backup-file').click();
    document.getElementById('backup-file').onchange=async e=>{try{const file=e.target.files[0];if(!file)return;if(file.size>3000000)throw Error('备份文件过大');restore(await file.text())}catch(error){document.getElementById('storage-error').textContent=error.message}};
    document.getElementById('restore-text').onclick=()=>{try{restore(document.getElementById('backup-text').value)}catch(error){document.getElementById('storage-error').textContent=error.message}};
  }
  function prepare(){try{localStorage.setItem('champion-device-probe','ok');localStorage.removeItem('champion-device-probe')}catch{phase='error';note='浏览器未允许保存'}}
  function start(){window.addEventListener('champion:changed',event=>{if(!KEYS.includes(event.detail?.key))return;phase='saved';note='已保存到此浏览器';paint()});window.addEventListener('storage',event=>{if(!KEYS.includes(event.key)||document.getElementById('other-tab-notice'))return;document.getElementById('app').inert=true;const banner=document.createElement('div');banner.id='other-tab-notice';banner.className='other-tab-notice';banner.innerHTML='<strong>另一窗口已更新记录</strong><p>刷新以载入最新内容，避免覆盖另一窗口的修改。</p><button class="btn primary" id="reload-workspace">刷新并恢复</button>';document.body.append(banner);document.getElementById('reload-workspace').onclick=()=>location.reload()})}
  window.CloudStore={prepare,start,statusHTML,info};
})();

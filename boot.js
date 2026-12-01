(async()=>{
  const root=document.getElementById('app');
  root.innerHTML='<div class="workspace-loading"><div class="loading-mark">冠</div><strong>正在恢复你的工作空间</strong><p>读取上次保存的客户、知识与对话…</p></div>';
  await CloudStore.prepare();
  CloudStore.start();
  for(const path of ['fflate.js','app.js','knowledge-files.js','response-engine.js','offline-engine.js','customer-store.js','customer-crm.js','ai-chat.js','workspace.js'])await new Promise((resolve,reject)=>{const script=document.createElement('script');script.src=path;script.onload=resolve;script.onerror=reject;document.body.append(script)});
})().catch(()=>{document.getElementById('app').innerHTML='<div class="workspace-loading"><strong>页面暂时未能加载</strong><p>已保存的内容不会清除，请刷新后重试。</p><button class="btn" onclick="location.reload()">重新加载</button></div>'});

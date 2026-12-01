(function(root){
  const clone=x=>JSON.parse(JSON.stringify(x));
  const emptySession=()=>({messages:[],draft:'',scenario:'general',tone:'natural',practice:[],practiceStarted:false,practiceDone:false,practiceDraft:''});
  function initialize(saved,legacy={}){
    if(saved&&saved.version===1&&Array.isArray(saved.customers)&&saved.customers.length){const book=clone(saved);if(!book.customers.some(p=>p.id===book.activeId))book.activeId=book.customers[0].id;book.sessions=book.sessions||{};return book}
    const profile={...legacy.profile,id:'customer-primary'};if(!profile.name||profile.name==='陈总'){profile.name='火哥';profile.initial='火'};
    return {version:1,activeId:profile.id,customers:[profile],sessions:{[profile.id]:{...emptySession(),...clone(legacy.session||{})}}};
  }
  function current(book){return book.customers.find(p=>p.id===book.activeId)||book.customers[0]}
  function saveSession(book,session){const next=clone(book);next.sessions[next.activeId]=clone(session);return next}
  function select(book,id){if(!book.customers.some(p=>p.id===id))throw Error('客户不存在');const next=clone(book);next.activeId=id;return next}
  function upsert(book,profile){if(!profile.id||!String(profile.name||'').trim())throw Error('客户名称不能为空');const next=clone(book),index=next.customers.findIndex(p=>p.id===profile.id);if(index>=0)next.customers[index]=clone(profile);else{next.customers.push(clone(profile));next.sessions[profile.id]=emptySession()}return next}
  const api={initialize,current,saveSession,select,upsert,emptySession};if(typeof module==='object'&&module.exports)module.exports=api;else root.CustomerStore=api;
})(typeof window==='object'?window:globalThis);

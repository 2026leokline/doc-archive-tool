const DB={db:null,
open(){return new Promise((res,rej)=>{const r=indexedDB.open('DocArchiveDB',1);
r.onupgradeneeded=e=>{const d=e.target.result;
const rec=d.createObjectStore('records',{keyPath:'id'});rec.createIndex('docNumber','docNumber',{unique:true});rec.createIndex('sha256','sha256',{unique:true});
['category','docType','issueDate','needsReview','status','createdAt'].forEach(k=>rec.createIndex(k,k));
const au=d.createObjectStore('audit_logs',{keyPath:'logId'});au.createIndex('recordId','recordId');
d.createObjectStore('counters',{keyPath:'dateKey'});d.createObjectStore('settings',{keyPath:'key'});};
r.onsuccess=e=>{DB.db=e.target.result;res()};r.onerror=e=>rej(e.target.error)})},
tx(store,mode){return DB.db.transaction(store,mode).objectStore(store)},
req(r){return new Promise((res,rej)=>{r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})},
all(store){return DB.req(DB.tx(store,'readonly').getAll())},
put(store,v){return DB.req(DB.tx(store,'readwrite').put(v))},
get(store,k){return DB.req(DB.tx(store,'readonly').get(k))},
async audit(recordId,action,before,after,reason){await DB.put('audit_logs',{logId:crypto.randomUUID(),recordId,action,before,after,reason:reason||'',timestamp:new Date().toISOString()})},
async nextNumber(category){const now=new Date();const roc=now.getFullYear()-1911;
const dk=String(roc)+String(now.getMonth()+1).padStart(2,'0')+String(now.getDate()).padStart(2,'0');
const mode=(await DB.getSetting('numberPrefixMode'))||'shared';
const key=mode==='category'?category[0]+'-'+dk:dk;
const cur=await DB.get('counters',key);const seq=(cur?cur.lastSeq:0)+1;
await DB.put('counters',{dateKey:key,lastSeq:seq});
return (mode==='category'?category[0]+'-':'')+dk+'-'+String(seq).padStart(3,'0')},
async getSetting(k){const s=await DB.get('settings',k);return s?s.value:null},
async setSetting(k,v){await DB.put('settings',{key:k,value:v})},
async clearAll(){for(const s of['records','audit_logs','counters','settings'])await DB.req(DB.tx(s,'readwrite').clear())}
};

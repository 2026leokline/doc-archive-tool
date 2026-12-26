let pending=null,allRecords=[];
const dirHandles={'收文':null,'發文':null};
function dirLabel(cat){const h=dirHandles[cat];return h?h.name:'未選擇（下載到下載資料夾）'}
function renderDirLabels(){$('#dirInName').textContent=dirLabel('收文');$('#dirOutName').textContent=dirLabel('發文');
if(pending)$('#destInfo').textContent=pending.category+'歸檔資料夾：'+dirLabel(pending.category)}
async function pickDir(cat){if(!window.showDirectoryPicker){alert('此瀏覽器不支援選資料夾，請用 Chrome／Edge，或改選下載到下載資料夾');return null}
try{const h=await showDirectoryPicker({mode:'readwrite'});dirHandles[cat]=h;
await DB.setSetting('archiveDir_'+cat,h);renderDirLabels();return h}
catch(e){if(e.name!=='AbortError')alert('選擇資料夾失敗：'+e.message);return null}}
async function ensurePerm(h){if(!h.queryPermission)return true;
if(await h.queryPermission({mode:'readwrite'})==='granted')return true;
return await h.requestPermission({mode:'readwrite'})==='granted'}
async function writeToArchive(cat,archivePath,file){
let h=dirHandles[cat];if(!h)h=await pickDir(cat);if(!h)throw new Error('尚未選擇'+cat+'歸檔資料夾');
if(!await ensurePerm(h))throw new Error('未授權存取歸檔資料夾');
const parts=archivePath.split('/').map(x=>x.trim()).filter(x=>x&&x!=='.'&&x!=='..');
const fname=parts.pop();const dir=await ensureDir(h,parts);
try{await dir.getFileHandle(fname);throw new Error('歸檔位置已有同名檔案：'+fname)}catch(e){if(e.name!=='NotFoundError')throw e}
const fh=await dir.getFileHandle(fname,{create:true});const w=await fh.createWritable();
await w.write(await file.arrayBuffer());await w.close();
if((await fh.getFile()).size!==file.size)throw new Error('寫入後大小不一致');
return h.name+'/'+parts.concat(fname).join('/')}
function buildArchiveOptions(){
const form=$('#confirmForm');if(!pending)return;
const roc=new Date().getFullYear()-1911,cat=pending.category,sub=form.docType.value||'函文',renamed=pending.renamed;
const root=dirHandles[cat]?dirHandles[cat].name:'（尚未選擇資料夾）';
const opts=[
['folder|'+roc+'/'+cat+'/'+sub+'/'+renamed,root+'／'+roc+'／'+cat+'／'+sub+'／'+renamed],
['folder|'+roc+'/'+cat+'/'+renamed,root+'／'+roc+'／'+cat+'／'+renamed],
['folder|'+cat+'/'+sub+'/'+renamed,root+'／'+cat+'／'+sub+'／'+renamed],
['folder|'+renamed,root+'／'+renamed+'（直接放資料夾根目錄）'],
['pick|','選擇其他資料夾…'],
['download|','下載到下載資料夾']];
const cur=form.archivePath.value;
form.archivePath.innerHTML=opts.map(o=>`<option value="${o[0]}">${o[1]}</option>`).join('');
form.archivePath.value=opts.some(o=>o[0]===cur)?cur:(dirHandles[cat]?opts[0][0]:'pick|');
renderDirLabels()}
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const SUBS_DEFAULT=['函文','通知單','備忘錄','開會通知','其他'];
async function subs(){return (await DB.getSetting('subCategories'))||SUBS_DEFAULT}
document.querySelectorAll('.tab').forEach(t=>t.onclick=()=>{$$('.tab').forEach(x=>x.classList.toggle('active',x===t));
['new','archive','settings'].forEach(k=>$('#tab-'+k).hidden=k!==t.dataset.tab);if(t.dataset.tab==='settings')renderAudit()});
let curCat='收文';
$$('.zone').forEach(z=>{z.onclick=()=>{curCat=z.dataset.cat;$('#fileInput').click()};
z.ondragover=e=>{e.preventDefault();z.classList.add('drag')};z.ondragleave=()=>z.classList.remove('drag');
z.ondrop=e=>{e.preventDefault();z.classList.remove('drag');handleFiles(e.dataTransfer.files,z.dataset.cat)}});
$('#fileInput').onchange=e=>handleFiles(e.target.files,curCat);
async function handleFiles(files,category){for(const f of files)await prepare(f,category)}
async function prepare(file,category){
const hash=await sha256(file);
const dup=allRecords.find(r=>r.sha256===hash);
if(dup){alert('已登記過，文號 '+dup.docNumber+'，攔截重複登記');return}
const{ text,flag}=await extractText(file).catch(()=>({text:'',flag:'[待人工確認]'}));
const fields=parseFields(text,flag);
const docNumber=await DB.nextNumber(category);
const renamed=docNumber+'-'+sanitizeName(file.name);
const roc=new Date().getFullYear()-1911;
pending={file,hash,category,docNumber,renamed,...fields};
const form=$('#confirmForm');form.category.value=category;form.docNumber.value=docNumber;
form.issueNumber.value=fields.issueNumber;form.issueDate.value=fields.issueDate;form.subject.value=fields.subject;
const s=await subs();form.docType.innerHTML=s.map(x=>`<option>${x}</option>`).join('');
form.docType.onchange=buildArchiveOptions;
buildArchiveOptions();
$('#preview').innerHTML=file.type==='application/pdf'?`<iframe src="${URL.createObjectURL(file)}"></iframe>`:'<p class="note">'+file.name+'<br>（此格式無內嵌預覽，請開原檔核對）</p>';
$('#modal').hidden=false;}
$('#btnCancel').onclick=()=>{$('#modal').hidden=true;pending=null};
$('#confirmForm').archivePath.onchange=async e=>{if(e.target.value!=='pick|'||!pending)return;
const h=await pickDir(pending.category);buildArchiveOptions();
if(h)$('#confirmForm').archivePath.selectedIndex=0};
$('#btnDirIn').onclick=()=>pickDir('收文');
$('#btnDirOut').onclick=()=>pickDir('發文');
$('#confirmForm').onsubmit=async e=>{e.preventDefault();const f=e.target;const now=new Date().toISOString();
let finalPath='';
const[destMode,destPath]=f.archivePath.value.split('|');
try{if(destMode==='folder')finalPath=await writeToArchive(pending.category,destPath,pending.file);
else if(destMode==='download'){download(pending.renamed,pending.file);finalPath='下載資料夾/'+pending.renamed}
else{const h=await pickDir(pending.category);if(!h)throw new Error('尚未選擇歸檔資料夾');
buildArchiveOptions();throw new Error('已選擇資料夾，請在下拉選單確認歸檔位置後再按確認登記')}}
catch(err){alert('存檔失敗，尚未登記：'+err.message+'\n可改選歸檔位置，或改為下載到下載資料夾後再確認登記。');return}
const rec={id:crypto.randomUUID(),docNumber:pending.docNumber,category:pending.category,docType:f.docType.value,
issueNumber:f.issueNumber.value,issueDate:f.issueDate.value,subject:f.subject.value,archivePath:finalPath,
originalName:pending.file.name,renamedName:pending.renamed,sha256:pending.hash,
needsReview:pending.needsReview,status:pending.needsReview?'待人工確認':'正常',createdAt:now,updatedAt:now};
await DB.put('records',rec);await DB.audit(rec.id,'CREATE',null,rec);
$('#modal').hidden=true;pending=null;await refresh();
alert('登記完成，檔案已存到：'+finalPath)};
async function refresh(){allRecords=(await DB.all('records')).sort((a,b)=>b.createdAt.localeCompare(a.createdAt));renderTable()}
function filtered(){const c=$('#fCat').value,st=$('#fStatus').value,m=$('#fMonth').value,kw=$('#fKw').value;
return allRecords.filter(r=>(!c||r.category===c)&&(!st||r.status===st)&&(!m||r.createdAt.startsWith(m))&&(!kw||(r.subject+r.docNumber+r.originalName).includes(kw)))}
function renderTable(){const rows=filtered();
$('#tableWrap').innerHTML=rows.length?`<table><tr><th>文號</th><th>類別</th><th>主旨</th><th>發文日期</th><th>狀態</th><th>操作</th></tr>${rows.map(r=>`<tr class="${r.needsReview?'review':''}"><td>${r.docNumber}</td><td>${r.category}／${r.docType}</td><td>${r.subject}${r.needsReview?' <span class="badge">待確認</span>':''}</td><td>${r.issueDate||''}</td><td>${r.status}</td><td><button onclick="editRec('${r.id}')">更正</button> <button onclick="voidRec('${r.id}')">作廢</button></td></tr>`).join('')}</table>`:'<p class="note">尚無登記資料。</p>'}
['fCat','fStatus','fMonth','fKw'].forEach(id=>$('#'+id).oninput=renderTable);
window.editRec=async id=>{const r=allRecords.find(x=>x.id===id);const s=prompt('更正主旨',r.subject);if(s===null)return;
const reason=prompt('更正原因（必填）');if(!reason)return alert('未填原因，取消');
const before={...r};r.subject=s;r.needsReview=false;r.status='正常';r.updatedAt=new Date().toISOString();
await DB.put('records',r);await DB.audit(id,'EDIT',before,r,reason);await refresh()};
window.voidRec=async id=>{const r=allRecords.find(x=>x.id===id);const reason=prompt('作廢原因（必填）');if(!reason)return;
const before={...r};r.status='已作廢';r.updatedAt=new Date().toISOString();
await DB.put('records',r);await DB.audit(id,'VOID',before,r,reason);await refresh()};
$('#btnExport').onclick=()=>exportExcel(filtered(),'收發文總表.xlsx');
$('#btnMonth').onclick=()=>{const m=$('#fMonth').value||new Date().toISOString().slice(0,7);
const rows=allRecords.filter(r=>r.createdAt.startsWith(m)&&r.status==='正常');
exportExcel(rows,'月底彙報_'+m+'.xlsx');alert('彙報已匯出，共 '+rows.length+' 筆。建議同步下載 JSON 全站備份。')};
$('#btnScan').onclick=async()=>{if(!window.showDirectoryPicker)return alert('此瀏覽器不支援 File System Access API，請用 Chrome／Edge');
rootHandle=await showDirectoryPicker({mode:'readwrite'});const out=[];await scanDir(rootHandle,'',out);dryRows=[];
const seen=new Set(allRecords.map(r=>r.sha256));
for(const item of out){const hash=await sha256(item.file);
const{ text,flag}=await extractText(item.file).catch(()=>({text:'',flag:'[待人工確認]'}));
const fields=parseFields(text,flag);
const category=item.path.includes('發文')?'發文':'收文';
dryRows.push({...item,hash,category,...fields,dup:seen.has(hash)});seen.add(hash)}
$('#dryWrap').innerHTML=`<table><tr><th>勾選</th><th>原路徑</th><th>類別</th><th>主旨</th><th>狀態</th></tr>${dryRows.map((r,i)=>`<tr class="${r.needsReview?'review':''}"><td><input type="checkbox" id="dry${i}" ${r.dup?'':'checked'}></td><td>${r.path}</td><td>${r.category}</td><td>${r.subject}</td><td>${r.dup?'疑似重複':r.needsReview?'待確認':'正常'}</td></tr>`).join('')}</table>`;
$('#btnExec').disabled=false};
$('#btnExec').onclick=async()=>{const roc=new Date().getFullYear()-1911;const plan=[];const errors=[];
for(let i=0;i<dryRows.length;i++){if(!$('#dry'+i).checked)continue;const r=dryRows[i];
const docNumber=await DB.nextNumber(r.category);const renamed=docNumber+'-'+sanitizeName(r.file.name);
const dest=[String(roc),r.category,'函文'];plan.push({from:r.path,to:dest.join('/')+'/'+renamed,row:r,docNumber,renamed,dest})}
download('歸檔操作前對照表_'+new Date().toISOString().slice(0,16).replace(/[-:T]/g,'')+'.json',
new Blob([JSON.stringify(plan.map(p=>({from:p.from,to:p.to})),null,2)],{type:'application/json'}));
for(const p of plan){try{const dir=await ensureDir(rootHandle,p.dest);
try{await dir.getFileHandle(p.renamed);errors.push(p.from+'：目標已存在，跳過');continue}catch(e){}
const fh=await dir.getFileHandle(p.renamed,{create:true});const w=await fh.createWritable();
await w.write(await p.row.file.arrayBuffer());await w.close();
const check=await (await fh.getFile()).size;if(check!==p.row.file.size)throw new Error('大小不一致');
await p.row.parent.removeEntry(p.row.file.name);
const now=new Date().toISOString();
const rec={id:crypto.randomUUID(),docNumber:p.docNumber,category:p.row.category,docType:'函文',issueNumber:p.row.issueNumber,issueDate:p.row.issueDate,subject:p.row.subject,archivePath:p.to,originalName:p.row.file.name,renamedName:p.renamed,sha256:p.row.hash,needsReview:p.row.needsReview,status:p.row.needsReview?'待人工確認':'正常',createdAt:now,updatedAt:now};
await DB.put('records',rec);await DB.audit(rec.id,'ARCHIVE_MOVE',null,rec);
}catch(e){errors.push(p.from+'：'+e.message)}}
alert('歸檔完成。異常 '+errors.length+' 筆'+(errors.length?'\n'+errors.join('\n'):''));await refresh()};
async function renderAudit(){const logs=(await DB.all('audit_logs')).sort((a,b)=>b.timestamp.localeCompare(a.timestamp)).slice(0,50);
$('#auditWrap').innerHTML=logs.length?`<table><tr><th>時間</th><th>動作</th><th>原因</th></tr>${logs.map(l=>`<tr><td>${l.timestamp}</td><td>${l.action}</td><td>${l.reason||''}</td></tr>`).join('')}</table>`:'<p class="note">尚無稽核紀錄。</p>'}
$('#btnSaveSettings').onclick=async()=>{await DB.setSetting('numberPrefixMode',$('#setPrefix').value);
await DB.setSetting('subCategories',$('#setSubs').value.split(',').map(s=>s.trim()).filter(Boolean));alert('設定已儲存')};
$('#btnBackup').onclick=backupJSON;
$('#restoreInput').onchange=async e=>{const data=JSON.parse(await e.target.files[0].text());
for(const s of['records','audit_logs','counters','settings'])for(const v of data[s]||[]){if(s==='settings'&&String(v.key).startsWith('archiveDir_'))continue;await DB.put(s,v)}
await DB.audit('system','BACKUP_IMPORT',null,null);alert('還原完成');await refresh()};
$('#btnReset').onclick=async()=>{if(!confirm('清空前請先匯出 JSON 備份。確定繼續？'))return;
if(prompt('輸入 RESET 確認清空')!=='RESET')return alert('取消');
await DB.clearAll();alert('已清空');await refresh()};
(async()=>{await DB.open();
for(const cat of['收文','發文']){const h=await DB.getSetting('archiveDir_'+cat);if(h&&h.kind==='directory')dirHandles[cat]=h}
renderDirLabels();
$('#setPrefix').value=(await DB.getSetting('numberPrefixMode'))||'shared';
$('#setSubs').value=(await subs()).join(',');await refresh();
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{})})();

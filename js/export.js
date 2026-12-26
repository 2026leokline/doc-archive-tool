const COLS=['docNumber','category','docType','issueNumber','issueDate','subject','archivePath','originalName','renamedName','status','createdAt'];
const HEAD={docNumber:'公文文號',category:'類別',docType:'子分類',issueNumber:'發文文號',issueDate:'發文日期',subject:'主旨',archivePath:'歸檔位置',originalName:'原檔名',renamedName:'改名後檔名',status:'狀態',createdAt:'登記時間'};
function download(name,blob){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)}
function exportExcel(rows,name){const data=[COLS.map(c=>HEAD[c]),...rows.map(r=>COLS.map(c=>r[c]||''))];
const ws=XLSX.utils.aoa_to_sheet(data);const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'總表');
XLSX.writeFile(wb,name)}
async function backupJSON(){const data={records:await DB.all('records'),audit_logs:await DB.all('audit_logs'),counters:await DB.all('counters'),settings:(await DB.all('settings')).filter(x=>!x.key.startsWith('archiveDir_'))};
download('歸檔備份_'+new Date().toISOString().slice(0,10)+'.json',new Blob([JSON.stringify(data,null,2)],{type:'application/json'}))}

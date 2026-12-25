function sanitizeName(n){return n.replace(/[\/\\:*?"<>|]/g,'_').slice(0,120)}
async function sha256(file){const buf=await file.arrayBuffer();const h=await crypto.subtle.digest('SHA-256',buf);
return [...new Uint8Array(h)].map(b=>b.toString(16).padStart(2,'0')).join('')}
async function extractText(file){
const ext=file.name.split('.').pop().toLowerCase();
if(ext==='doc'||ext==='xls')return{text:'',flag:'[舊格式-待人工填寫]'};
if(ext==='docx'){const zip=await JSZip.loadAsync(file);const xml=await zip.file('word/document.xml').async('string');
return{text:xml.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ')}}
if(ext==='pdf'){pdfjsLib.GlobalWorkerOptions.workerSrc='lib/pdf.worker.min.js';
const pdf=await pdfjsLib.getDocument({data:await file.arrayBuffer()}).promise;let t='';
for(let i=1;i<=pdf.numPages;i++){const p=await pdf.getPage(i);const c=await p.getTextContent();t+=c.items.map(x=>x.str).join(' ')+' '}
if(!t.trim())return{text:'',flag:'[掃描檔-待人工填寫]'};return{text:t}}
if(ext==='xlsx'){const wb=XLSX.read(await file.arrayBuffer());const ws=wb.Sheets[wb.SheetNames[0]];
return{text:XLSX.utils.sheet_to_csv(ws)}}
return{text:await file.text().catch(()=>''),flag:'[待人工確認]'};}
function parseFields(text,flag){
let issueNumber='',issueDate='',subject=flag||'[待人工確認]',review=!!flag;
const m1=text.match(/發文字號[:：]?\s*([^\s，。]+字第[^\s，。]+號)/)||text.match(/([^\s，。]{2,20}字第\d+號)/);
if(m1)issueNumber=m1[1];else review=true;
const m2=text.match(/中華民國\s*(\d+)\s*年\s*(\d+)\s*月\s*(\d+)\s*日/);
if(m2)issueDate=m2[1]+'/'+m2[2].padStart(2,'0')+'/'+m2[3].padStart(2,'0');else review=true;
const m3=text.match(/主旨[:：]\s*(.+?)(說明[:：]|辦法[:：]|$)/s);
if(m3&&m3[1].trim().length<=300)subject=m3[1].trim();else if(!flag)review=true;
return{issueNumber,issueDate,subject,needsReview:review}}

let dryRows=[],rootHandle=null;
async function scanDir(handle,path,out){for await(const e of handle.values()){
if(e.kind==='directory')await scanDir(e,path+e.name+'/',out);
else{const f=await e.getFile();out.push({handle:e,parent:handle,file:f,path:path+e.name})}}}
async function ensureDir(root,parts){let h=root;for(const p of parts)h=await h.getDirectoryHandle(p,{create:true});return h}

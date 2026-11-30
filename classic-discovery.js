/* COMBIN V01.5: shared automatic discovery, no catalog.json required. */
(()=>{
 const base=new URL('./',document.currentScript.src), dir=new URL('classic/',base);
 const key='combin-classic-files-v1:'+dir.href;
 const valid=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]+$/.test(id);
 const suffix='_sentences.json';
 function fromNames(names){const files=new Set(names);return [...files].filter(n=>n.endsWith(suffix)).map(n=>n.slice(0,-suffix.length)).filter(id=>valid(id)&&files.has(id+'_pdf.pdf')&&files.has(id+'_video.mp4')).sort();}
 async function fetchOK(url){const ctl=new AbortController(),t=setTimeout(()=>ctl.abort(),8000);try{const r=await fetch(url,{cache:'no-cache',signal:ctl.signal});if(!r.ok)throw Error('HTTP '+r.status);return r;}finally{clearTimeout(t);}}
 async function discover(){
   try{
     let names;
     if(/^[\w-]+\.github\.io$/i.test(base.hostname)){
       const owner=base.hostname.split('.')[0], repo=base.pathname.split('/').filter(Boolean)[0]||owner+'.github.io';
       const api='https://api.github.com/repos/'+encodeURIComponent(owner)+'/'+encodeURIComponent(repo)+'/contents/classic';
       const rows=await (await fetchOK(api)).json();
       if(!Array.isArray(rows))throw Error('GitHub 清單格式錯誤');
       if(rows.length>=1000)throw Error('GitHub 目錄已達 API 上限');
       names=rows.filter(x=>x.type==='file').map(x=>x.name);
     }else{
       const html=await (await fetchOK(dir)).text();
       const doc=new DOMParser().parseFromString(html,'text/html');
       // Python SimpleHTTPRequestHandler generates an explicit directory listing.
       if(!/Directory listing for/i.test(doc.title))throw Error('伺服器未提供目錄清單');
       names=[...doc.querySelectorAll('a[href]')].map(a=>{try{const u=new URL(a.getAttribute('href'),dir);return u.origin===dir.origin&&u.pathname.startsWith(dir.pathname)?decodeURIComponent(u.pathname.slice(dir.pathname.length)):'';}catch{return '';}});
     }
     const ids=fromNames(names);try{localStorage.setItem(key,JSON.stringify(ids));}catch{}return {ids,cached:false};
   }catch(error){let ids=[];try{const saved=JSON.parse(localStorage.getItem(key)||'[]');if(Array.isArray(saved))ids=saved.filter(valid);}catch{}return {ids,cached:true,error:String(error)};}
 }
 async function load(id){if(!valid(id))throw Error('教材代號錯誤');const r=await fetchOK(new URL(id+suffix,dir));const data=await r.json();if(data.schema_version!==2||!Array.isArray(data.sentences)||!data.sentences.length)throw Error('教材格式錯誤');const name=data.sentences.find(x=>x.type==='title')?.text||data.sentences[0].text||id;return {id,name,data};}
 window.CombinClassics={discover,load,valid};
})();

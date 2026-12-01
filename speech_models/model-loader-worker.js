/* Temporary loader used only by learn; recognition runs in its original worker. */
importScripts('model-manager.js');
onmessage=async({data})=>{if(data.type!=='prepare')return;try{const result=await CombinModels.prepare((type,info)=>postMessage({type,...info}),{storageOnly:data.storageOnly===true});if(data.storageOnly===true)postMessage({type:'ready'});else postMessage({type:'files',names:result.names,blobs:result.files});}catch(e){postMessage({type:'error',text:String(e.message||e)});}};

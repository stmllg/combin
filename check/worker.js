let recognizer,stream,epoch=0,sid=0,previous='',lastVoice=-Infinity,recent=[],count=0,compute=0,ModuleReady,manifest;
const send=(type,data={})=>postMessage({type,...data});
importScripts('../speech_models/model-manager.js');
async function prepare(){const result=await CombinModels.prepare(send);manifest=result.manifest;return result.files;}
async function init(){const t=performance.now();const files=await prepare();const loadStart=performance.now();send('status',{text:'模型已完整保存，正在載入 WASM…'});const engineNames=['sherpa-onnx-asr.js','sherpa-onnx-wasm-main-asr.js','sherpa-onnx-wasm-main-asr.wasm'];const urls={};
 try{for(const n of engineNames){const f=files.find(f=>f.name===n);if(!f)throw Error('模型清單缺少引擎 '+n);urls[n]=URL.createObjectURL(new Blob([f],{type:n.endsWith('.wasm')?'application/wasm':'text/javascript'}));}
 await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('WASM 初始化逾時')),120000);const done=e=>{clearTimeout(timer);e?reject(Error(String(e))):resolve();};self.Module={locateFile:p=>urls[p]||new URL('../speech_models/'+p,self.location.href).href,onRuntimeInitialized:()=>done(),onAbort:e=>done(e||'WASM 啟動失敗'),printErr:t=>send('engineLog',{text:String(t)})};try{importScripts(urls[engineNames[0]],urls[engineNames[1]]);}catch(e){done(e);}});
 }finally{for(const u of Object.values(urls))URL.revokeObjectURL(u);}
 const M=self.Module;M.FS.mkdir('/models');M.FS.mount(M.WORKERFS,{files},'/models');const path=n=>'/models/'+n;recognizer=createOnlineRecognizer(M,{featConfig:{sampleRate:16000,featureDim:80},modelConfig:{transducer:{encoder:path(manifest.roles.encoder),decoder:path(manifest.roles.decoder),joiner:path(manifest.roles.joiner)},tokens:path(manifest.roles.tokens),numThreads:1,provider:'cpu',modelType:'zipformer',debug:0},decodingMethod:'greedy_search',maxActivePaths:4,enableEndpoint:0});if(!recognizer.handle)throw Error('Sherpa 初始化失敗');send('ready',{ms:performance.now()-t,initMs:performance.now()-loadStart,version:manifest.version});}
importScripts('recite-core.js');
let diagFed=0;let round=null,armed=false,gate=new Recite.VoiceGate(),speechChunks=0,lastSpeech=0,lastText='',silenceFired=false,transition=[],retry=false;
const now=()=>performance.timeOrigin+performance.now();
// The model receives unmodified PCM. Adapt only the voice/silence gate.
let gateEnabled=false,voiceThreshold=6,gateHistory=[],gateCount=0;
function resetAdaptiveGate(enabled){gateEnabled=enabled;voiceThreshold=6;gateHistory=[];gateCount=0;lastVoice=-Infinity;}
function rawLevel(a){let sum=0;for(const x of a)sum+=x*x;return Math.min(100,Math.sqrt(sum/a.length)*32768/150);}
function gateSample(raw){if(!gateEnabled)return raw>=6;
 gateHistory.push(raw);if(gateHistory.length>100)gateHistory.shift();
 if(++gateCount%20===0&&gateHistory.length>=40){const sorted=[...gateHistory].sort((a,b)=>a-b),q=p=>sorted[Math.floor((sorted.length-1)*p)],noise=q(.2),speech=q(.9);let target=voiceThreshold;
 // Only calibrate with measurable contrast; a silent or constant-noise room cannot lower the gate.
 if(lastText&&speech>=.4&&speech>=Math.max(noise*2.5,noise+.25)){
  if(speech<6)target=Math.min(6,Math.max(.35,noise*2.5,speech*.5));
  else if(speech>=8)target=6;
 }
 target=Math.round(target*100)/100;
 if(Math.abs(target-voiceThreshold)>=.1){const old=voiceThreshold;voiceThreshold=target;send('adaptive_gate',{epoch,sid,old_threshold:old,voice_threshold:target,noise_p20:noise,speech_p90:speech});}}
 return raw>=voiceThreshold;}

function feed(samples,report=true,at=now()){
 diagFed+=samples.length;const t=performance.now();stream.acceptWaveform(16000,samples);while(recognizer.isReady(stream))recognizer.decode(stream);const text=recognizer.getResult(stream).text.replace(/\s/g,'');const ms=performance.now()-t;count++;compute+=ms;
 if(text&&text!==previous){previous=text;lastText=text;if(report)send('result',{epoch,sid,text,final:false});}
 return ms;
}
function reset(m){const t=performance.now();if(m.adaptiveSession||!!m.adaptiveEnabled!==gateEnabled)resetAdaptiveGate(!!m.adaptiveEnabled);if(stream)stream.free();stream=recognizer.createStream();if(!stream.handle)throw Error('stream 建立失敗');epoch=m.epoch;sid=m.sid;diagFed=0;previous='';count=0;compute=0;lastText='';speechChunks=0;lastSpeech=0;silenceFired=false;gate.reset();armed=false;retry=!!m.retry;
 const clean=m.clean||m.single||retry;const replayMs=Math.max(400,Math.min(1500,Number(m.adaptiveReplayMs)||400));transition=(!clean&&m.replay&&now()-lastVoice<=200)?recent.slice(-Math.ceil(replayMs/50)):[];const replaySamples=transition.reduce((n,p)=>n+p.samples.length,0);recent=[];
 round={quiet:!!m.quiet||!!m.single||retry,single:!!m.single,clean:!!clean,armAt:now()+Math.max(m.single?200:0,m.pause||0),retry,continuous:!!m.continuous};
 send('reset',{epoch,sid,ms:performance.now()-t,replay_ms:replaySamples/16,replay_target_ms:replayMs});if(!round.quiet&&!m.pause)arm(now());
}
function arm(at){if(!round||armed||round.waitTone||at<round.armAt||round.quiet&&at-lastVoice<(round.single?100:350))return false;
 if(round.retry){transition=[];round.retry=false;round.quiet=false;round.waitTone=true;send('retry-ready',{epoch,sid});return false;}
 armed=true;send('armed',{epoch,sid});for(const p of transition){if(p.voiced??(p.level>=6)){lastSpeech=p.at;speechChunks++;}feed(p.samples,false,p.at);}transition=[];if(lastText)send('result',{epoch,sid,text:lastText,final:false});return true;}
function pcm(m){const a=m.samples,raw=rawLevel(a),l=Math.floor(raw),voiced=round?.waitTone||round?.releaseAt&&m.at<round.releaseAt?false:gateSample(raw),at=m.at;const fedBefore=diagFed,armedBefore=armed,transitionBefore=transition.length;let ms=0;if(voiced&&!round?.waitTone)lastVoice=at;
 if(!armed&&round&&round.releaseAt&&at>=round.releaseAt){round.releaseAt=0;round.quiet=false;round.armAt=0;lastVoice=-Infinity;arm(at);}
 if(!armed&&round){if(!round.clean){transition.push({samples:a,level:l,voiced,at});if(transition.length>50)transition.shift();}const just=arm(at);if(just&&round.clean){/* current packet predates the arm; discard */}}
 else if(armed){recent.push({samples:a,level:l,voiced,at});if(recent.length>30)recent.shift();if(voiced){lastSpeech=at;speechChunks++;silenceFired=false;round.shortSilence=false;}if(round.single){if(gate.feed(voiced?6:0)){armed=false;round=null;send('voice-pass',{epoch,sid});}}else{ms=feed(a,true,at);if(round.continuous&&!round.shortSilence&&speechChunks>=6&&lastText&&lastSpeech>0&&at-lastSpeech>=350){round.shortSilence=true;send('silence-candidate',{epoch,sid,text:lastText,quiet_ms:at-lastSpeech});}if(!silenceFired&&speechChunks>=6&&lastText&&lastSpeech>0&&at-lastSpeech>=2500){silenceFired=true;if(round.continuous){send('silence-cut',{epoch,sid,text:lastText});}else{armed=false;round=null;send('result',{epoch,sid,text:lastText,final:true});}}}}
 send('ack',{epoch,sid,ms,latency:now()-at,rtf:count?compute/(count*50):0,text:lastText,level:l,voiced,voice_threshold:voiceThreshold,heap:self.Module.HEAPU8?.byteLength,...(m.diag?{seq:m.seq,raw_level:raw,input_samples:a.length,fed_samples:diagFed-fedBefore,fed_total:diagFed,armed_before:armedBefore,armed_after:armed,transition_before:transitionBefore,transition_after:transition.length,worker_at_ms:now(),sent_at_ms:at}: {})});}
let busy=false;onmessage=async({data:m})=>{try{if(m.type==='init'){if(busy||recognizer)return;busy=true;await init();busy=false;}else if(m.type==='reset'&&recognizer)reset(m);else if(m.type==='retry-release'&&m.epoch===epoch&&m.sid===sid&&round?.waitTone){round.waitTone=false;round.releaseAt=m.at;round.armAt=m.at;send('retry-release',{epoch,sid,at:m.at});}else if(m.type==='safe-cut'&&m.epoch===epoch&&m.sid===sid&&round?.continuous&&armed&&lastText===m.text&&now()-lastVoice>=2500&&silenceFired){const next=recognizer.createStream();if(!next.handle)throw Error('stream 建立失敗');stream.free();stream=next;previous=lastText='';speechChunks=0;lastSpeech=0;silenceFired=false;recent=[];send('safe-cut-done',{epoch,sid});}else if(m.type==='block'){resetAdaptiveGate(false);armed=false;round=null;transition=[];recent=[];epoch=m.epoch;}else if(m.type==='pcm'&&stream&&m.epoch===epoch&&m.sid===sid)pcm(m);else if(m.type==='pcm'&&m.diag)send('pcm_ignored',{seq:m.seq,packet_epoch:m.epoch,packet_sid:m.sid,epoch,sid,samples:m.samples.length,reason:'stream_or_epoch_mismatch'});}catch(e){send('error',{text:String(e?.message||e)});}};

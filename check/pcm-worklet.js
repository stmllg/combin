class PCM extends AudioWorkletProcessor {
 constructor(){
  super();this.enabled=false;this.gain=1;this.targetGain=1;this.hp=0;this.previousInput=0;this.previousOutput=0;this.sum=0;this.weight=0;this.left=sampleRate/16000;this.buf=new Float32Array(800);this.pos=0;this.n=0;
  this.port.onmessage=({data})=>{if(data?.type==='configure'){this.enabled=!!data.enabled;if(Number.isFinite(data.gain))this.targetGain=data.gain;if(Number.isFinite(data.highpassHz))this.highpassHz=Math.max(0,data.highpassHz);this.hp=this.highpassHz?Math.exp(-2*Math.PI*this.highpassHz/sampleRate):0;}};
 }
 emit(){
  const b=this.buf;let sumSquares=0,peak=0;for(const x of b){sumSquares+=x*x;const a=Math.abs(x);if(a>peak)peak=a;}
  this.port.postMessage({samples:b,seq:++this.n,rms:Math.sqrt(sumSquares/b.length),peak},[b.buffer]);this.buf=new Float32Array(800);this.pos=0;
 }
 process(inputs,outputs){
  const a=inputs[0]?.[0];
  if(a){const ratio=sampleRate/16000,smooth=1-Math.exp(-1/(sampleRate*.05));
   for(const raw of a){this.gain+=(this.targetGain-this.gain)*smooth;let x=raw;
    if(this.enabled){if(this.hp){x=this.hp*(this.previousOutput+raw-this.previousInput);this.previousInput=raw;this.previousOutput=x;}x*=this.gain;}
    let remain=1;while(remain>1e-8){const take=Math.min(remain,this.left);this.sum+=x*take;this.weight+=take;remain-=take;this.left-=take;if(this.left<1e-8){this.buf[this.pos++]=this.sum/this.weight;this.left=ratio;this.sum=0;this.weight=0;if(this.pos===800)this.emit();}}}
  }
  for(const ch of outputs[0]||[])ch.fill(0);return true;
 }
}registerProcessor('pcm50',PCM);

// Offline-bank proof scheduler. Passage time is always the audio clock (seconds), never a frame counter.
export interface PhoneCue { t: number; v: string; d?: number }
type Span = { start:number; end:number; shape:string|null };
export type MouthCue = { first:string|null; next:string|null; mix:number };
const rest=():MouthCue=>({first:null,next:null,mix:0});
const smooth=(x:number)=>x*x*(3-2*x);

/** Leave closure and vowel centers intact. Only blend in the interval between neighboring holds.
 * Explicit silence and long uncovered gaps remain native rest. An interrupted or finished line needs no reset state. */
export function mouthCues(events:readonly PhoneCue[], duration:number, softTransitions=false) {
  if(!Number.isFinite(duration)||duration<0)throw Error('Invalid passage duration');
  const spans:Span[]=[];
  function add(start:number,end:number,shape:string|null){if(end<=start)return;const last=spans.at(-1);
    if(last&&last.end===start&&last.shape===shape)last.end=end;else spans.push({start,end,shape})}
  for(let i=0;i<events.length;i++){
    const e=events[i],next=Math.min(duration,events[i+1]?.t??duration);
    if(!Number.isFinite(e.t)||e.t<0||(i>0&&e.t<events[i-1].t)||(e.d!==undefined&&(!Number.isFinite(e.d)||e.d<0)))throw Error('Invalid phoneme timing');
    if(e.t>=duration)continue;
    if(!i)add(0,e.t,null);
    const end=e.d!==undefined&&next-e.t-e.d>.075?e.t+e.d:next;
    add(e.t,end,e.v==='sil'||e.v==='PP'?null:e.v+'_2');add(end,next,null);
  }
  // The target reaches rest no later than end of the audio. The quiet margins also make leading/trailing fades local.
  const knots:{t:number;shape:string|null}[]=[{t:0,shape:null}];
  for(const s of spans){const d=s.end-s.start;
    const soft = softTransitions && s.shape !== null;
    const attack = Math.min(soft ? .085 : .040, (soft ? .49 : .32)*d);
    const release = Math.min(soft ? .090 : .050, (soft ? .49 : .32)*d);
    // Closures meet just ahead of onset; don't spend most of a short /p/ fading away the preceding vowel.
    const on=s.start+(s.shape?attack:0),off=s.end-release;
    knots.push({t:on,shape:s.shape},{t:Math.max(on,off),shape:s.shape});
  }
  knots.push({t:duration,shape:null});
  return (time:number):MouthCue=>{
    if(!Number.isFinite(time)||time<0||time>=duration)return rest();
    let a=0,b=knots.length;while(a+1<b){const m=(a+b)>>>1;if(knots[m].t<=time)a=m;else b=m}
    const l=knots[a],r=knots[a+1];if(!r||l.shape===r.shape)return {first:l.shape,next:l.shape,mix:0};
    return {first:l.shape,next:r.shape,mix:smooth(Math.max(0,Math.min(1,(time-l.t)/(r.t-l.t))))};
  };
}

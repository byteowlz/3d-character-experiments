// Orthographic controls, no character assets. Run: bun scripts/groom.ts out/groom
import { mkdir } from "node:fs/promises";
import { guide } from "../experiments/hair/crown/guide";
import { buildStrips, stripRows, type HairCardAsset } from "../experiments/hair/cards/cards";
import { buildFibres, planFibres, FIBRE_POINTS } from "../experiments/hair/cards/fibres";
import { pressUnderProps } from "../experiments/hair/contact/press";
import { HairSim } from "../experiments/hair/dynamics/sim";

const dir = Bun.argv[2];
if (!dir) throw Error("Supply a new output directory");
await mkdir(dir);
const seq = <T>(n:number, f:(i:number)=>T) => Array.from({length:n}, (_,i)=>f(i));
const point = (x:number,y:number) => x.toFixed(1)+","+y.toFixed(1);
function panel(x:number, label:string, drawing:string) {
  return `<g transform="translate(${x} 0)">${drawing}
  <text x="0" y="376" fill="#ffeede" font-family="sans-serif" font-size="21" text-anchor="middle">${label}</text></g>`;
}
function save(name:string, panels:string[]) {
  return Bun.write(dir+"/"+name+".svg", `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="406" viewBox="0 0 960 406">
<rect width="960" height="406" fill="#13202b"/>${panels.join("\n")}</svg>\n`);
}
function stroke(path:string[], colour:string, width=2) {
  return `<polyline points="${path.join(" ")}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round"/>`;
}

// One invented wavy lock in metres. Only the centre, width and frame enter the strip builder.
const n = 21;
const f = (size:number) => new Float32Array(size);
function sample(): HairCardAsset {
  const centre = f(3*n), across = f(3*n), out = f(3*n), halfWidth = f(n);
  for (let i=0; i<n; i++) {
    const t=i/(n-1);
    centre.set([.019*Math.sin(t*7),-.16*t,0],3*i);
    across[3*i]=-1;
    out[3*i+2]=1;
    halfWidth[i]=.024*(1-.98*t**3);
  }
  return {
    info:{schema:"control", id:"wave", label:"wave", lockCount:1, pointsPerLock:n, bodyNeighbours:0, atlasTiles:8, layout:[]},
    centre, across, out, halfWidth, headDistance:f(n),
    bindTri:new Uint32Array(), bindBary:f(0), bindLocalOff:f(0), bodyIndex:new Uint32Array(), bodyWeight:f(0),
    lockLayer:f(1).fill(.9), lockRandom:f(1).fill(.3), lockTile:new Uint8Array(1), lockStart:f(1), lockEdge:f(1),
  };
}
const lock=sample();
const project = (v:Float32Array, i:number) => point(1800*(v[i]+.7*v[i+2]),34-1800*v[i+1]);
function strips(split:number) {
  const rows=stripRows(n,1);
  const size=9*split*rows.length, positions=f(size);
  buildStrips(lock,lock.centre,rows,split,positions,f(size),f(size));
  return seq(split,k=>[0,1].map(side=>{
    const edge=(s:number)=>rows.map((_,j)=>project(positions,9*(k*rows.length+j)+3*s));
    const outline=edge(side).concat(edge(side+1).reverse());
    return `<polygon points="${outline.join(" ")}" fill="${side?"#ba6841":"#723c30"}" stroke="#f1ae72" stroke-width="1"/>`;
  }).join("")).join("");
}
function hairs(count:number) {
  const specs=planFibres(lock,count), samples=FIBRE_POINTS, points=f(count*samples*3);
  buildFibres(lock,lock.centre,specs,points,f(count*samples));
  return specs.map((spec,i)=>stroke(seq(samples,j=>project(points,3*(i*samples+j))),
    spec.kind==="length"?["#da8855","#9f573d","#ebad73","#66322a"][i%4]:"#ffdaa4",.9)).join("");
}
await save("cards",[panel(165,"Guide",stroke(seq(n,i=>project(lock.centre,i*3)),"#66d5c6",4)),
  panel(480,"One strip",strips(1)),panel(795,"Three strips",strips(3))]);
await save("fibres",[panel(165,"Base",strips(3)),panel(480,"160 fibres",hairs(160)),panel(795,"Combined",strips(3)+hairs(160))]);

function guides(angle:number) {
  return seq(30,i=>[-1,1].map(side=>{
    const curve=guide(side,i/29,.8*i,.5,0);
    return stroke(curve.getPoints(70).map(p=>point(7*(p.x*Math.cos(angle)+p.z*Math.sin(angle)),144-p.y*7)),
      i%3===0?"#ffe2b7":i%3===1?"#c4734b":"#e4a36f",1.5);
  }).join("")).join("");
}
await save("guides",["Front","Oblique","Side"].map((label,i)=>panel(165+315*i,label,guides(i*Math.PI/4))));

const band = seq(5,h=>seq(180,i=>[.085*Math.cos(i*Math.PI/90),.05+.005*h,.085*Math.sin(i*Math.PI/90)])).flat(2);
const points = Float32Array.from(seq(17,i=>[.095,.10-.005*i,0]).flat());
function section() {
  const path=seq(17,i=>point((points[3*i]-.085)*7000,34+(.1-points[3*i+1])*3600));
  return '<path d="M-70 30V328" stroke="#6b8795" stroke-width="12"/><path d="M5 142V214" stroke="#78e6d3" stroke-width="10"/>'+
    stroke(path,"#ffaf70",4)+path.map(xy=>`<circle cx="${xy.split(",")[0]}" cy="${xy.split(",")[1]}" r="4" fill="#ffdbac"/>`).join("");
}
const before=section();
pressUnderProps(points,17,f(17).fill(.02),Float32Array.from(band),{core:[0,.11,0]});
await save("contact",[panel(260,"Hair outside the band",before),panel(700,"Pressed toward scalp",section())]);

const hanging=Float32Array.from(seq(9,i=>[0,.1-.04*i,0]).flat());
const sim=new HairSim(hanging,1,9,Float32Array.from(seq(9,i=>i<2?.005:.03*i)),{stride:1});
function advance(x:number) {
  sim.step(1/60,new Float32Array([1,0,0,x,0,1,0,0,0,0,1,0]),[]);
}
for (let frame=0; frame<30; frame++) advance(0);
const frames=[];
for (let frame=1; frame<=120; frame++) {
  advance(.05);
  if (![1,6,18,120].includes(frame)) continue;
  const path=seq(9,i=>point(830*sim.displacement[4*i],44+830*(.04*i-sim.displacement[4*i+1])));
  if (frame===1 && sim.displacement[32]>-.035) throw Error("No tip lag");
  frames.push(panel(120+240*frames.length,"Frame "+frame,
    '<path d="M0 44V310" stroke="#678096" stroke-width="2" stroke-dasharray="6 6"/>'+
    stroke(path,"#f1ae72",5)+'<circle cx="0" cy="44" r="8" fill="#78e6d3"/>'));
}
await save("dynamics",frames);

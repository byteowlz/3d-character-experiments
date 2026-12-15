// An identity-free side view: the same lock follows a curved support or releases at the nape.
import { Vector2 } from "three";

export function lock(t:number, layer:number, release:boolean, sway=0) {
  const support = (s:number) => new Vector2(70 + 128*Math.sin(2.82*s), 35 + 245*s);
  const pivot = .75;
  const p = support(t);
  if (release && t > pivot) {
    const tangent = support(pivot).sub(support(pivot-.16)).divideScalar(.16);
    p.lerp(support(pivot).addScaledVector(tangent,t-pivot), (t-pivot)/(1-pivot));
  }
  p.x += layer * 14 * Math.sin(Math.PI*t*.86)**.72 + sway*t*t*(3-2*t);
  const taper = Math.min(1,(1-t)/.49)**.84;
  return {p, width:[22,13,6][layer]*(.64+.36*Math.sin(Math.PI*Math.min(1,t/.5)/2))*taper};
}

function panel(x:number, release:boolean) {
  const curves = [];
  for (let layer=0; layer<3; layer++) for (let i=0; i<10; i++) {
    // Split each cambered strip into a light and a dark side.
    const rows = Array.from({length:51},(_,j)=>{
      const {p,width}=lock(j/50,layer,release,Math.sin(i*3)*6);
      p.x += 7*i;
      p.y *= .91 + .1*Math.cos(i*1.6);
      return [-1,0,1].map(side=>[p.x+side*width*.35,p.y+(side===0?-width*.1:0)].join(","));
    });
    for (const edge of [0,2]) {
      const xy = rows.map(r=>r[edge]).concat(rows.map(r=>r[1]).reverse());
      const light = 28+layer*9+edge*6+i%3*3;
      curves.push(`<polygon points="${xy.join(" ")}" fill="hsl(21,51%,${light}%)"/>`);
    }
  }
  return `<g transform="translate(${x} 10)">
    <path d="M66 31 C250 75 213 214 66 302" stroke="#647487" fill="#263544" stroke-width="2"/>
    ${curves.join("")}
    <text x="165" y="346" fill="#ffead2" font-size="21" font-family="sans-serif" text-anchor="middle">${release?"Free tips":"Follow support"}</text></g>`;
}

if (import.meta.main) {
  const path = Bun.argv[2];
  if (!path) throw Error("Supply an output SVG path");
  await Bun.write(path, `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="390" viewBox="0 0 800 390"><rect width="800" height="390" fill="#101a26"/>${panel(25,false)}${panel(417,true)}</svg>\n`);
}

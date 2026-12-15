#version 300 es
precision highp float;
precision highp int;
uniform bool clay;
uniform vec4 view,pose,speech,lids,mood;
out vec4 frag;
float time,aa,turn,c,s,blink,lift,jaw,rounding,smile,lipWidth,opening;
vec3 camera,key,halfV;
float sat(float v){return clamp(v,0.,1.);}
float ramp(float a,float b,float t){float q=sat((t-a)/(b-a));return q*q*(3.-2.*q);}
float sq(float x){return x*x;}
float g(float x){return exp(-x*x);}
float spot(vec2 p,vec2 ctr,vec2 span){vec2 u=(p-ctr)/span;return exp(-dot(u,u));}
float line(float d,float w){return 1.-smoothstep(w-aa*.46,w+aa*.46,abs(d));}
float cut(float d){return 1.-smoothstep(-.55*aa,.55*aa,d);}
float hash(vec2 p){
 // Quantize the address before mixing; exact on the integer lattice of noise().
 uvec2 cell=uvec2(ivec2(round(p*64.)));
 uint a=cell.x*317357119u+cell.y*197114569u+117661u;
 a^=a>>13; a*=269968631u;
 a^=a>>15; a*=715225739u;
 return float((a^(a>>16))&16777215u)/16777216.;
}
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
vec2 rotate(vec2 p,float a){return mat2(cos(a),sin(a),-sin(a),cos(a))*p;}
vec3 world(vec2 p,float z){return vec3(c*p.x-s*z,p.y,s*p.x+c*z);}
float spec(vec3 n,float sharp){return pow(max(dot(n,halfV),.0),sharp);}
void setup(){
 time=view.y;turn=view.z;c=cos(turn);s=sin(turn);aa=3.81/view.x/view.w;
 camera=vec3(-s,0,c);
 key=normalize(vec3(-.57*c-.78*s,.7,.78*c-.57*s));
 halfV=normalize(key+camera);
 blink=ramp(.055,.885,lids.x);
 jaw=clamp(speech.x*2.15,0.,1.08)*(1.-sat(speech.w*1.35));
 lift=lids.y*.047+lids.z*.032+.008*sin(1.7*time)+.004*sin(3.21*time)+.006*jaw;
 rounding=sat(speech.y+.69*speech.z);
 smile=clay?0.:.26+.76*mood.x+.073*sin(time*1.7-.58)-.14*rounding;
 lipWidth=.249+.052*smile+.079*mood.y-.097*rounding-.013*jaw;
 opening=(.112*jaw+.053*mood.z+.014*mood.w+.017*rounding)*(1.-sat(speech.w*2.4));
}

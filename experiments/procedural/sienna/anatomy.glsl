// Local coordinates are decimetres; y=0 through both canthi, z towards the viewer.
struct Eye{vec2 p;float upper;float lower;float arch;};
Eye socket(vec2 uv){
 float side=sign(uv.x);
 vec2 p=vec2(sqrt(uv.x*uv.x+.00012)-.313,uv.y-.006*side*ramp(.0,.13,abs(uv.x)));
 float u=p.x/.141;
 float arch=pow(max(0.,1.-u*u),.851);
 float base=.008*clamp(u,-1.,1.)-.033*arch-.001-.006*g((u+.78)/.19);
 float top=base+arch*(.088+.021*lids.w-.013*smile+.24*lift)*(1.-blink)*(1.-.17*u);
 float bottom=base-(.014-.008*smile)*arch*(1.-blink);
 return Eye(p,top,bottom,arch);
}
struct Lips{ float u;float arch;float top;float bot;float high;float low; };
Lips mouth(vec2 q){
 float u=q.x/lipWidth;
 float a=max(0.,1.-u*u);
 float cupid=.016*g((abs(u)-.265)/.208)-.005*g(u/.145);
 float seam=-.609+(.003+.061*smile)*sq(u)+.008*u-.006*g(u/.225)+.0035*g((abs(u)-.37)/.19);
 float top=seam+opening*.218*sqrt(a)-.004*rounding+.009*mood.w*a;
 float bot=top-opening*pow(a,.64)*(1.+.13*g((abs(u)-.48)/.25));
 return Lips(u,a,top,bot,top+(.059+.008*rounding+.73*cupid)*pow(a,.72),bot-(.071+.008*rounding-.035*mood.w)*pow(a,.78));
}
float relief(vec2 q){
 float x=sqrt(q.x*q.x+.00032),y=q.y;
 vec2 p=vec2(x,y);
 float h=.041*spot(p,vec2(.336,-.213+.043*smile),vec2(.222,.16));
 h+=.014*spot(p,vec2(.45,-.293),vec2(.136,.161));
 h-=.011*spot(p,vec2(.53,.108),vec2(.125,.181));
 h-=.019*spot(p,vec2(.41,-.462),vec2(.17,.18));
 if(y>-.405 && y<.55){
  Eye e=socket(q);
  vec2 a=e.p;
  h-=.108*spot(a,vec2(-.025,.024),vec2(.225,.151));
  h+=.031*spot(a,vec2(-.018,.172+lift),vec2(.178,.067));
  h+=.091*spot(a,vec2(.012,-.009),vec2(.16,.117));
  h+=(.44*a.x-.003)*spot(a,vec2(.01,-.004),vec2(.195,.126));
  h-=.009*spot(a,vec2(-.014,-.106),vec2(.161,.035));
  float k=1.-ramp(.102,.18,abs(a.x));
  h+=k*(.012*g((a.y-e.upper-.017)/.029)-.007*g((a.y-e.upper-.06)/.018)+.007*g((a.y-e.lower+.017)/.026));
 }
 // Glabella, dorsal planes, tip, lower alae and philtrum.
 if(x<.32){
  h+=.116*g(q.x/(.083+.037*g((y-.062)/.146)))*g((y+.18)/.268);
  h+=.119*spot(p,vec2(0.,-.309),vec2(.11,.092));
  h+=.066*spot(p,vec2(.109,-.345),vec2(.063,.058));
  h-=.015*spot(p,vec2(.092,-.378),vec2(.044,.026));
  h+=.033*spot(p,vec2(.0,-.385),vec2(.045,.054));
  h+=.006*spot(p,vec2(.047,-.481),vec2(.033,.073));
  h-=.003*spot(p,vec2(0.,-.471),vec2(.026,.066));
 }
 if(y<-.205){
  h+=.042*ramp(-.205,-.355,y)*spot(p,vec2(0.,-.596-.042*jaw),vec2(.31,.176));
  h-=.011*spot(p,vec2(lipWidth,-.606+.041*smile),vec2(.037,.045));
  h+=.033*spot(p,vec2(.0,-.882-.125*jaw),vec2(.184,.117));
  if(x<lipWidth){
   Lips l=mouth(q);
   float a=pow(l.arch,1.14);
   h+=a*(.039*g((y-l.top-.024)/.044)+.044*g((y-l.bot+.031)/.051)
    -.017*g((y-l.low+.028)/.049)+.046*rounding*g((y-l.top+.035)/.135));
   h-=.021*a*ramp(l.top+.022,l.top-.017,y)*ramp(l.bot-.02,l.bot+.021,y);
   h-=.011*a*g((y-l.top)/.013)*g(opening/.04);
  }
 }
 return h;
}
// Smooth skull slices with a projecting chin and near-planar central face.
float skull(vec3 p){
 float y=p.y+.132*jaw*ramp(-.42,-.96,p.y);
 float lower=ramp(-.11,-1.07,y);
 float v=(y+.044)/(y>-.044?1.13:1.0);
 float f=sqrt(max(.00004,1.-v*v));
 float width=(.723+.032*ramp(.19,.62,y)-.122*lower-.023*g((y-.055)/.147))*f;
 width+=.003*g((y+.597)/.147)+.012*ramp(-.87,-1.03,y)*ramp(0.,.25,f);
 float vault=ramp(.0,1.1,y);
 float forward=.746+.026*g((y-.25)/.35)-.026*lower-.042*jaw*lower;
 forward-=.269*sq(ramp(-.832,-1.117,y))+.04*sq(vault);
 float back=-1.03+.18*sq(vault)+.75*ramp(.07,-.80,y);
 float center=(forward+back)*.5;
 float zRadius=.5*(forward-back)*f;
 forward=mix(forward,center+zRadius,ramp(.22,1.08,y));
 zRadius=mix(zRadius,.5*(forward-back)*mix(.0,1.,pow(f,.71)),ramp(.29,-.18,y));
 float u=abs(p.x)/width;
 float z=(p.z-forward+zRadius)/zRadius;
 // Broader jaw at its hinge than at the mental pad.
 float angle=ramp(-.19,-.68,y)*ramp(-.989,-.77,y);
 u*=1.-angle*.036*g((p.z-.18)/.27);
 float d=length(vec2(u,z))-1.;
 if(p.z>0. && u<1.15 && p.y<.56 && p.y>-1.25){
  float raise=relief(p.xy)*ramp(.0,.39,p.z)*ramp(-1.044,-.984,y);
  d=length(vec2(u,z-raise/zRadius))-1.;
 }
 float shell=d*min(width,zRadius)+max(0.,abs(v)-1.);
 vec3 occ=(p-vec3(0.,.307,-.249))/vec3(.686,.786,.808);
 float brain=.69*(length(occ)-1.);
 float join=max(.0,.131-abs(shell-brain));
 float head=min(shell,brain)-join*join/.524;
 // Helix and concha in a local tilted frame, mostly behind the temple locks.
 if(abs(p.x)>.52 && abs(p.z)<.41 && abs(p.y+.165)<.51){
  vec2 yz=rotate(p.yz-vec2(-.155,-.045),.206);
  float r=length(yz/vec2(.288,.142+.078*yz.x));
  float rim=.031*g((r-.82)/.12)-.032*g(r/.48);
  rim+=.023*g((r-.514)/.128)*ramp(.045,-.012,yz.y);
  rim+=.026*spot(yz,vec2(-.063,.073),vec2(.054,.034));
  rim+=.017*spot(yz,vec2(.144,.021),vec2(.06,.027));
  rim+=.018*spot(yz,vec2(-.22,.014),vec2(.077,.086));
  float axial=abs(p.x)-.66+.23*yz.y-.064*yz.x-rim;
  float ear=.102*(length(vec2(axial/.102,r))-1.);
  float blend=max(.0,.065-abs(head-ear));
  head=min(head,ear)-blend*blend/.26;
 }
 return mix(head,brain,ramp(.892,1.079,y));
}
float traceFace(vec2 xy){
 if(abs(xy.x)>1.17||xy.y>1.145||xy.y< -1.066-.132*jaw)return -5.;
 float z=1.19;
 for(int i=0;i<76;i++){
  float d=skull(world(xy,z));
  if(d<.00036)return z;
  z-=max(.00055,d*.68);
  if(z<-.91)break;
 }
 return -5.;
}
vec3 normalFace(vec3 p){
 vec2 d=vec2(.0018,0.);
 return normalize(vec3(skull(p+d.xyy)-skull(p-d.xyy),skull(p+d.yxy)-skull(p-d.yxy),skull(p+d.yyx)-skull(p-d.yyx)));
}

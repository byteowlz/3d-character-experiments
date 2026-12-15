// Horizontal sections of a layered, swept groom. Guide coordinates stay in head space.
vec3 copper(float u,float d,float phase,float gloss,float rim){
 float warp=.024*sin(u*13.+d*4.)+.007*sin(u*34.-d*3.);
 float st=u+warp;
 float broad=noise(vec2(21.*st,d*.75));
 float thread=noise(vec2(117.*st,d*1.3));
 float fine=noise(vec2(272.*st,d*3.1));
 float tone=.55*broad+.29*thread+.16*fine;
 vec3 tint=mix(vec3(.069,.023,.021),vec3(.39,.154,.078),tone);
 tint*=.74+.28*sin(phase+d*3.+4.*broad)*.5;
 tint+=vec3(.32,.162,.09)*gloss*(.45+.65*thread);
 tint+=rim*vec3(.798,.409,.176)*(.26+.75*tone);
 return tint*(.704+.28*thread+.315*fine);
}
vec3 bonnet(vec2 p,vec3 col){
 float y=p.y;
 float t=max(0.,-y);
 float r=.908+.093*t+.031*sin(6.*y+.8)+.018*sin(y*13.);
 float x=p.x-s*.125;
 float h=sq(x/r)+sq(max(0.,y-.187)/1.066);
 if(h>1.)return col;
 float u=x+.051*sin(6.*y+4.*x)+.027*sin(11.*y+x);
 vec3 hair=copper(u,y,1.,.04,ramp(.72,1.,h)*.6)*(.4+.56*ramp(.55,.99,h));
 return mix(col,hair,cut(h-1.));
}
vec3 crown(vec2 p,inout float depth,vec3 col){
 if(p.y<.03)return col;
 float X=p.x-.134*s;
 float H=1.-sq(X/.902)-sq((p.y-.155)/1.092);
 if(H<0.)return col;
 float nearZ=.134*c+.902*sqrt(H);
 vec3 a=world(p,nearZ);
 float part=a.x-.114-.021*cos(a.z*13.);
 float side=sign(part);
 float u=abs(part);
 float hairline=.747-.047*g(part/.127)-.86*sq(a.x)-.056*sq(a.x*a.x)-.147*ramp(.44,.69,abs(a.x))+.035*sin(10.*part);
 float v=p.y-hairline;
 float layer=ramp(-.066,.037,v+.021*(noise(vec2((a.x+a.y*sign(part))*152.,a.y*31.))-.5)+.01*sin(a.x*41.));
 if(nearZ<depth||layer<.003)return col;
 float b=atan(a.y-.155,a.z-.134);
 float flow=b-.745*sqrt(.024+u)+.782*u*u+.035*sin(8.*u+2.*b);
 float phase=flow*2.+side;
 vec3 tint=copper(flow*.97,a.x,phase,.093+.181*g((u-.314-.112*sin(b*6.))/.115),.58*ramp(.82,.03,H)*(.71+.31*side));
 tint*=.69+.14*sin(16.*flow+u)+.32*ramp(.0,.155,v);
 tint=mix(tint,vec3(.454,.254,.155),(.54+.3*noise(a.xy*71.))*g(part/.009));
 depth=mix(depth,nearZ,layer);
 return mix(col,tint,layer);
}
vec3 locks(vec2 p,float depth,vec3 col){
 float y=p.y;
 for(int k=0;k<2;k++){
  float side=float(k)*2.-1.;
  float t=1.2-y;
  if(t<0.)continue;
  float drop=max(0.,t-1.24);
  for(int j=6;j>=0;j--){
   float n=float(j),f=n/6.;
   float seed=n*19.45+5.23*side;

   float arc=sqrt(max(.0,1.-sq(clamp((y-.17)/1.04,-.23,1.))));
   float push=sin(5.*drop+seed)*(.035+.031*drop)*ramp(.0,.56,drop);
   push+=.066*sin(5.3*y+1.5*side+f)*ramp(.21,-.57,y);
   float swing=.022*sin(2.4*time+seed*3.+y*4.)*ramp(.1,2.4,drop);
   float bend=sin(4.6*y+seed*.43+side)*(.028+.017*drop);
   float x=.115*(1.-arc)+side*(arc*(.73+.182*f)+push+swing+.022*sin(6.*y+seed)+.03*drop+bend*ramp(.0,1.17,drop));
   float z=.68-.74*f-.189*arc+.235*drop-.105*drop*f+.055*sin(4.5*y+seed)*ramp(.6,-.22,y);
   z+=.107*ramp(-.52,-1.49,y);
   float width=(.121+.03*sin(seed))*(.87+.34*arc);
   if(y>.16)width+=.094*(1.-arc);
   float rel=(p.x-c*x-s*z)/width;
   if(abs(rel)>1.63)continue;
   float d=sqrt(max(.0,1.-rel*rel));
   float nearZ=c*z-s*x+width*d;
   float breakup=.009*(noise(vec2((rel+.021*sin(y*9.))*42.,y*3.))-.5);
   float coverage=cut((abs(rel)-1.)*width+breakup);
   float halo=0.;
   if(abs(rel)>.8){
    float u=abs(rel)*width;
    for(int h=0;h<5;h++){
     float phase=seed+float(h)*14.77;
     float shift=sin(y*4.3+phase)+.52*cos(9.*y+phase*.47);
     float reach=width*(1.01+.069*float(h))+shift*.022;
     halo+=.43*line(u-reach,.00145+.00042*sin(phase));
    }
   }
   float mask=max(coverage,sat(halo))*ramp(.036,-.04,depth-nearZ)*ramp(1.028,.587,y);
   if(mask<.001)continue;
   float sheen=g((sin(y*4.2+seed*.36+rel*.53)-.72)*3.)*.63;
   float glow=ramp(-.1,1.19,rel*side)*(.51+.31*side)*(.28+.86*f);
   glow+=.34*f*sat(halo);
   vec3 tint=copper(rel*width+.54*n+.009*sin(y*5.+n*9.+rel*4.),y,seed,(.54+.24*f)*sheen*d,glow)*(.46+.72*d);
   col=mix(col,tint,mask);
   depth=mix(depth,max(depth,nearZ),ramp(.57,.98,coverage)*ramp(1.028,.587,y));
  }
 }
 return col;
}

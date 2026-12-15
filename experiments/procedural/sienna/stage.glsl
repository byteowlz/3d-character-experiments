vec3 studio(vec2 p){
 vec3 bg=mix(vec3(.025,.051,.08),vec3(.114,.242,.292),ramp(-1.95,1.69,p.y-p.x*.38));
 bg+=vec3(.29,.284,.221)*spot(p,vec2(-.86,.34),vec2(.77,1.15))+vec3(.208,.083,.061)*spot(p,vec2(1.07,-.41),vec2(.58,1.31));
 for(int i=0;i<13;i++){
  float k=float(i);
  vec2 center=vec2(1.47*sin(k*13.+8.),1.8*cos(k*8.46)-.6);
  float r=.04+.105*hash(center);
  bg+=vec3(.763,.389,.137)*(.23+.46*hash(center+.14))*ramp(r+.051,r-.041,length(center-p));
 }
 return bg;
}
vec3 bust(vec2 p,inout float z,vec3 col){
 float x=p.x,y=p.y;
 float width=.375+.13*ramp(-1.12,-1.86,y)+.036*ramp(-1.09,-.63,y);
 float u=x/width;
 if(abs(u)<1.&&y<-.34){
  float n=sqrt(1.-u*u);
  vec3 skin=vec3(.773,.483,.357)*(.71+.24*n-.21*u);
  skin*=.37+.55*ramp(-.932,-1.49,y);
  skin*=.81+.16*g((u+.42)/.24)+.11*g((u-.4)/.24);
  skin+=vec3(.11,.055,.021)*pow(1.-n,3.);
  col=clay?vec3(.69,.68,.65)*(.3+.59*n-.21*u):skin;z=.4*n-.144-.42*ramp(-.81,-.34,y);
 }
 float shoulder=-1.342-.12*ramp(.21,.60,abs(x))-.126*abs(x)-.29*pow(abs(x)*.64,5.);
 float collar=-1.214+.076*sq(x/.47)-.019*sin(6.*x);
 float bound=max(shoulder,min(collar,-1.13-1.68*ramp(.43,.518,abs(x))));
 if(y<bound&&!clay){
  float v=x/(.545-.124*(y+1.35));
  float rib=.5+.5*cos(221.*v+3.*sin(4.*y+v));
  float high=.69+.16*sin(6.*v+3.*y)+.082*cos(19.*v-y);
  col=vec3(.101,.139,.161)*high*(.76+.18*rib+.14*noise(p*197.));
  col+=vec3(.028,.075,.09)*g((y-bound)/.06);
  col*=1.-.39*line(y-bound+.019,.006);
  col*=1.-.45*g((abs(x)-.77)/.267);
  col+=vec3(.153,.224,.24)*g((y-bound)/.043)*ramp(.93,1.9,-x);
  col+=vec3(.38,.165,.078)*g((y-bound)/.052)*ramp(.94,1.93,x);
  z=.343-.09*sq(x);
 }
 return col;
}
void main(){
 setup();
 vec2 uv=gl_FragCoord.xy/view.xx;
 vec2 p=(uv-.5)*3.81/view.w+vec2(0.,mix(-.518,-.246,sat((view.w-1.)/.85)));
 vec3 col=studio(p);
 vec2 q=rotate(p,pose.x); q.y-=.009*sin(time*1.77)+.31*pose.y;
 if(!clay)col=bonnet(q,col);
 else col=vec3(.31,.345,.35);
 float z=-4.;
 col=bust(p,z,col);
 float f=traceFace(q);
 if(f>z){
  z=f;
  col=face(world(q,z));
 }
 if(!clay){col=crown(q,z,col);col=locks(q,z,col);}
 col=pow(max(col,vec3(.0)),vec3(1.031,1.022,1.002))*1.033;
 col*=1.018-.36*dot(uv-.5,uv-.5);
 frag=vec4(clamp(col+.009*(hash(gl_FragCoord.xy)-.5),0.,1.),1.);
}

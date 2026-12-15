vec3 enamel(vec2 p,float width){
 float u=p.x/width, cell=floor(u);
 float t=fract(u)-.5;
 float value=.945-.066*abs(u)-.045*pow(abs(t*2.),5.)-.04*abs(sin(cell*4.29+.47));
 vec3 col=vec3(.99,.942,.866)*value;
 return col*(.8+.16*ramp(-.04,-.006,p.y));
}
vec3 oral(vec2 p,Lips l){
 vec2 v=vec2(p.x+.041*camera.x,p.y);
 float top=-.625+.012*mood.w+.005*rounding+.028*sq(v.x/.21)+.018*g((abs(v.x)-.185)/.032);
 float curve=.004*pow(abs(fract(v.x/.081)*2.-1.),4.)+.003*sq(sin(v.x*31.));
 float dark=.88-.47*sq(l.u);
 vec3 col=vec3(.155,.035,.042);
 col+=vec3(.46,.156,.155)*spot(v,vec2(.0,l.bot+.007),vec2(.138,.054));
 col-=.052*g(v.x/.018)*g((v.y-l.bot)/.034);
 float upper=cut(top+curve-v.y)*ramp(.218,.135,abs(v.x));
 float lower=cut(v.y+.632+.116*jaw+curve)*ramp(.186,.124,abs(v.x))*ramp(.022,.095,opening);
 col=mix(col,enamel(vec2(v.x,v.y-top-.015),.082),upper);
 col=mix(col,enamel(v,.061)*.54,lower*(1.-upper));
 return col*dark*(.65+.35*ramp(.0,.019,l.top-v.y))*(.46+.54*ramp(.0,.019,v.y-l.bot));
}
vec3 lips(vec3 col,vec2 q,vec3 n){
 if(abs(q.x)>=lipWidth||q.y>-.459)return col;
 Lips l=mouth(q);
 float z=min(q.y-l.low,l.high-q.y);
 float rim=ramp(-.014,.015,z)*ramp(.0,.13,l.arch);
 float ridge=.32*noise(vec2(q.x*197.,q.y*26.))+.68*noise(vec2(q.x*93.,q.y*11.));
 float light=dot(n,key);
 vec3 pigment=mix(vec3(.461,.139,.123),vec3(.749,.301,.277),sat(.51+light*.48+.26*(ridge-.5)));
 pigment+=vec3(.059,.031,.042)*ramp(l.top,l.low,q.y);
 pigment*=.88+.12*l.arch;
 pigment+=spec(n,26.)*vec3(.42,.318,.279)*(.23+.94*ridge);
 col=mix(col,pigment,rim);
 col+=.048*g((q.y-l.high)/.009)*l.arch;
 float slit=min(l.top-q.y,q.y-l.bot);
 float seam=ramp(-.012,.0,slit)*ramp(0.,.12,l.arch);
 col=mix(col,vec3(.25,.048,.052),seam*.85);
 return mix(col,oral(q,l),ramp(-.001,.0035,slit)*ramp(.0,.05,l.arch)*ramp(.0,.006,opening));
}
vec3 iris(vec2 d,float lid){
 float r=length(d),a=atan(d.y,d.x);
 float wave=sin(a*39.+sin(a*13.)*2.+3.*sin(119.*r));
 float rays=.4*wave+.6*sin(92.*a+wave+4.*sin(66.*r));
 float glint=g((r-.048)/.017)*(.62-.36*sin(a));
 vec3 tint=mix(vec3(.072,.144,.146),vec3(.228,.456,.396),glint);
 tint+=vec3(.23,.115,.014)*g((r-.033)/.014);
 tint+=.049*rays+.08*(noise(d*138.)-.5);
 tint*=1.-.7*ramp(.049,.061,r);
 tint=mix(vec3(.018,.014,.021),tint,ramp(.0275,.0315,r));
 vec3 sclera=vec3(.779,.735,.692)-vec3(.16,.195,.18)*ramp(.053,.148,r);
 vec3 col=mix(tint,sclera,ramp(.062,.066,r));
 col*=.44+.55*ramp(.0,.049,lid);
 col+=vec3(.14,.155,.18)*spot(d,vec2(-.008,.026),vec2(.036,.014));
 col+=vec3(1.,.945,.84)*spot(d,vec2(-.02,.022),vec2(.0085,.007));
 col+=vec3(.60,.78,.85)*spot(d,vec2(.028,.01),vec2(.004,.006));
 return col;
}
vec3 eyePaint(vec3 col,vec2 q,float z){
 Eye e=socket(q);
 float dir=sign(q.x),u=e.p.x/.149;
 float upper=e.upper-e.p.y,lower=e.p.y-e.lower;
 float width=ramp(1.09,.85,abs(u));
 float fold=upper+.051-.008*u;
 col*=1.-width*(.28*g(fold/.009)*(.94-.58*blink)+.12*g((lower+.042)/.014));
 col=mix(col,vec3(.42,.186,.133),.24*width*g((upper+.073)/.042));
 // Project a common fixation direction; do not stretch the pupil with the cheek plane.
 float glance=.0035*sin(time*2.7)+.005*tanh(4.*sin(1.69*time+.04));
 vec2 aim=vec2(camera.x*.1+.083*pose.z-.004*dir+glance,.004+pose.w*.072+.004*sin(1.72*time));
 vec2 irisUV=vec2(c*e.p.x*dir+s*(z-.657),e.p.y)-aim;
 vec3 eye=iris(irisUV,upper);
 eye=mix(eye,vec3(.7,.335,.283),ramp(-.77,-.986,u));
 col=mix(col,eye,cut(-min(upper,lower))*cut(abs(e.p.x)-.148)*ramp(.0,.07,1.-blink));
 float waterline=line(lower+.003,.0016)*e.arch;
 col*=1.-.19*g((lower+.01)/.012)*width*(1.-blink);
 col+=waterline*(.092+.165*g((u-.17)/.32));
 float wing=max(0.,u-.73);
 float lash=upper+.002+wing*.038;
 float taper=ramp(-1.,-.14,u)*ramp(1.29,.88,u);
 float whisker=fract(14.*u+.218*sin(u*24.)+92.*upper*u*.209);
 float len=(.017+.022*taper)*(.84+.16*sin(floor(14.*u)*19.));
 float tufts=ramp(.28,.025,abs(whisker-.5))*ramp(-len,-.007,upper)*step(upper,.0)*taper;
 float k=line(lash,.002+.006*taper)*ramp(-1.04,-.75,u)*ramp(1.26,.98,u);
 col=mix(col,vec3(.079,.026,.026),max(k,.65*tufts));
 col*=1.-.19*line(lower+.011,.002)*width;
 col=mix(col,vec3(.261,.095,.058),width*.185*g((upper+.04)/.058));
 // Natural brow with tapered, broken ends.
 float t=(e.p.x+.178)/.394;
 float base=.158+.07*sin(t*2.78)-.004*t+lift+.008*dir-.009*sin(7.*t);
 float h=e.p.y-base;
 float broad=mix(.028,.008,ramp(.34,1.,t));
 float strand=noise(vec2(154.*(e.p.x-h*(.36+t*2.4))+.83*noise(e.p*65.),h*25.));
 float density=ramp(-.05,.17,t)*ramp(1.08,.67,t)*g(h/broad);
 col=mix(col,vec3(.145,.055,.032),sat(pow(density,.8)*(.65+.59*strand)));
 return col;
}
vec3 face(vec3 p){
 vec2 q=p.xy,a=vec2(abs(q.x),q.y);
 vec3 n=normalFace(p);
 float nL=dot(n,key),v=sat(dot(n,camera));
 if(clay)return vec3(.91,.892,.86)*(.31+.61*ramp(-.65,.97,nL)+.04*spec(n,36.));
 float side=ramp(-.35,1.04,nL);
 float halo=pow(sat(dot(n,normalize(vec3(c*.876+s*.42,.36,s*.876-c*.42)))),3.);
 float bridge=spot(q,vec2(.132,-.394),vec2(.167,.052));
 side*=1.-.33*bridge-.18*spot(q,vec2(.123,-.25),vec2(.076,.199));
 vec3 skin=vec3(.829,.561,.435);
 float blush=spot(a,vec2(.414,-.237),vec2(.206,.146));
 skin+=vec3(.053,-.04,-.023)*blush;
 skin+=vec3(.046,-.024,-.014)*spot(a,vec2(.01,-.319),vec2(.149,.116));
 float orbit=spot(a,vec2(.299,.031),vec2(.232,.133));
 skin-=vec3(.092,.142,.118)*orbit;
 vec3 col=skin*(vec3(.432,.339,.365)+vec3(.688,.696,.688)*side);
 col+=vec3(.115,.165,.215)*(.52-.5*n.x)*(.5-.5*nL);
 col+=vec3(.133,.128,.116)*(spec(n,36.)+.19*spec(n,9.))*(.6+.4*noise(q*265.));
 col+=vec3(.255,.133,.079)*pow(1.-v,2.1)*sat(n.x+.44)*ramp(.11,.38,a.x)*ramp(-1.04,-.83,p.y);
 col*=1.-.115*spot(a,vec2(.135,-.421),vec2(.124,.041));
 vec2 grain=q*vec2(51.,58.);
 float seed=hash(floor(grain));
 float dotty=ramp(.215,.01,length(fract(grain)-.22-.56*vec2(seed,hash(floor(grain)+4.))))*ramp(.73,.98,seed);
 col*=1.-.23*dotty*g((q.y+.207)/.108);
 vec2 scatter=q*vec2(19.,23.);
 float cell=hash(floor(scatter));
 float fleck=length(fract(scatter)-.18-.64*vec2(cell,hash(floor(scatter)+.17)));
 col-=vec3(.139,.15,.125)*ramp(.156,.026,fleck)*ramp(.47,.96,cell)*g((q.y+.225)/.127);
 col*=1.-.09*spot(a,vec2(.413,-.541),vec2(.132,.134));
 col+=.021*(noise(q*16.)-.5)+.035*(noise(q*220.)-.5)+.012*(noise(q*107.)-.5);
 col-=vec3(.245,.224,.183)*spot(q,vec2(-.38,-.47),vec2(.011,.009));
 float edge=ramp(.43,.751,a.x)*ramp(-.82,.12,q.y);
 float fringe=ramp(.356,.79,q.y+.245*sq(q.x/.6));
 col*=1.-.31*edge-.31*fringe;
 col+=vec3(.69,.31,.162)*halo;
 col+=vec3(.039,.062,.105)*ramp(.3,.7,-q.x);
 col+=vec3(.061,.046,.039)*spot(a,vec2(.298,-.172),vec2(.142,.047))*(.61+.62*noise(q*180.));
 col+=vec3(.093,.069,.038)*spot(q,vec2(-.024,-.299),vec2(.036,.024));
 col*=1.-.125*spot(a,vec2(.079,-.4),vec2(.127,.045));
 col*=1.-.054*spot(a,vec2(.275,-.685),vec2(.076,.097));
 col+=vec3(.045,.024,.016)*spot(a,vec2(.161,-.492),vec2(.064,.061));
 float naso=(a.x-.17+.62*(a.y+.388)+1.4*sq(a.y+.412));
 col*=1.-(.043+.064*smile)*g(naso/.024)*g((q.y+.461)/.114);
 if(p.z>.28){
  if(abs(p.y)<.34)col=eyePaint(col,q,p.z);
  float nostril=length(vec2((a.x-.086)/.032,(q.y+.373-.011*sin((a.x-.09)*38.)+.008*sq((a.x-.086)/.03))/.011));
  col=mix(col,vec3(.209,.047,.034),ramp(1.48,.46,nostril)*.89);
  col*=1.-.19*g((length((a-vec2(.115,-.345))/vec2(.052,.049))-1.)/.2)*ramp(.0,.13,a.x)*ramp(-.29,-.376,a.y);
  col=lips(col,q,n);
 }
 return col;
}

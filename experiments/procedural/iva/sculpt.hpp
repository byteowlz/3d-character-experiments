#pragma once
#include "form.hpp"

// Deliberately small recipe subset: scalar assignments, then two tables
// with one eight-number row per line. See iva.toml for ordering and units.
struct Identity {
    std::map<std::string,double> values;
    std::vector<Row<8>> sections,strokes;
    double operator()(const std::string& k) const {return values.at(k);}
    explicit Identity(std::string file) {
        std::ifstream in(file);
        if(!in) throw std::runtime_error("cannot open identity");
        std::string line,key,eq;
        bool strokesMode=false;
        while(getline(in,line)) {
            line=line.substr(0,line.find('#'));
            for(char& c:line) if(c==',' || c=='[' || c==']') c=' ';
            std::istringstream s(line);
            if(!(s>>key) || key=="sections") continue;
            if(key=="strokes") {strokesMode=true;continue;}
            if(std::isalpha(static_cast<unsigned char>(key[0]))) {
                double d;
                if(!(s>>eq>>d) || eq!="=" || !std::isfinite(d)) throw std::runtime_error("invalid control: "+key);
                std::string extra;
                if((s>>extra) || !values.emplace(key,d).second)
                    throw std::runtime_error("invalid or duplicate scalar: "+key);
            } else {
                Row<8> row{std::stod(key)};
                for(int i=1;i<8;i++) if(!(s>>row[i])) throw std::runtime_error("invalid section");
                std::string extra;
                if((s>>extra) || !std::all_of(row.begin(),row.end(),[](double x){return std::isfinite(x);}))
                    throw std::runtime_error("invalid row");
                if(strokesMode) {
                    if(!(row[2]>0 && row[3]>0)) throw std::runtime_error("stroke radii");
                    strokes.push_back(row);
                    continue;
                }
                if(!sections.empty() && row[0]<=sections.back()[0]) throw std::runtime_error("station order");
                sections.push_back(row);
            }
        }
        if(sections.size()<4 || sections.front()[0]!=-180 || sections.back()[0]!=110)
            throw std::runtime_error("sections must span -180 to 110");
        for(auto name:{"eye_spacing","eye_depth","lid_height","nose_width","mouth_width"})
            if(!(values.at(name)>0)) throw std::runtime_error("nonpositive dimension");
        if(values.size()!=14) throw std::runtime_error("expected 14 controls");
    }
};

struct Sculpt {
    const Identity& id;
    double spacing=id("eye_spacing")*.5, depth=id("eye_depth"), asym=id("asymmetry");
    double width=id("nose_width"), projection=id("nose_projection"), lip=id("lip_fullness");
    double mouth=id("mouth_width")*.5, tilt=id("lid_tilt"), height=id("lid_height");
    double cheek=id("cheek"),chin=id("chin");
    static constexpr double rx=16.5,ry=12.4,rz=12.7;
    double eyeY(int side) const {return side*.46*asym;}
    // A continuous outer envelope seats lids over the sclera and inserts.
    double cornea(double x,double y) const {
        return .72*g(sqrt(sq(x)+sq(y+.39))/4.95);
    }
    double globe(double x,double y) const {
        return depth+rz*sqrt(max(.001,1-sq(x/rx)-sq(y/ry)))+cornea(x,y);
    }

    // Continue the support plane tangent to the globe near its sides.
    // The projected sphere alone has an infinite slope at its edge.
    static double support(double r) {
        constexpr double cut=.045;
        return r>=cut?sqrt(r):sqrt(cut)+(r-cut)/(2*sqrt(cut));
    }

    void orbit(double x,double t,int side,bool upper,V& p) const {
        double dx=x-spacing;
        if(abs(dx)>30 || abs(t)>28) return;
        double u=dx/14.3;
        // Broaden the transition away from the aperture so the canthus
        // does not propagate as a crease through brow and cheek.
        double opening=1-u*u, blur=.72*ease(0,4.7,abs(t));
        double arc=pow(.5*(opening+sqrt(sq(opening)+sq(blur))),.73);
        double h=height*(1+side*.041*asym);
        double inner=g((u+.82)/.12);
        double center=eyeY(side)+tilt*.5*u-1.25-.86*inner+.63*g((u-.92)/.21);
        double rim=center+arc*h*(upper?.51-.16*u+.09*u*u:-.49-.178*u+.196*u*u);
        double d=abs(t);
        p.y+=rim*ease(25,13,abs(dx))*ease(22,1,d);
        // Turn the thin leading edge in against the globe.
        double contact=ease(14.55,11.3,abs(dx));
        p.y-=(upper?1:-1)*.52*contact*ease(0,.84,d)*ease(3.7,1.,d);
        double y=p.y-eyeY(side);
        double r=1-sq(dx/rx)-sq(y/ry);
        double edge2=1-sq(dx/rx)-sq((rim-eyeY(side))/ry);
        double edge=depth+rz*sqrt(.5*(edge2+.13+sqrt(sq(edge2-.13)+.012)));
        double corner=ease(9.,14.6,abs(dx));
        double roll=(upper?1.75:1.16)*(1-.32*corner);
        double lid=edge+roll*ease(-.12,1.,d)-(upper?.16:.26)*d;
        lid+=corner*(.19+ease(0,2,d)*.61);
        double fold=2.81+.91*u-1.35*u*u+.54*side*asym;
        double blend=ease(upper?9.8:7.8,.74,d)*ease(18.35,10.8,abs(dx));
        blend*=1-.71*ease(-8,-16,dx)*ease(0,4.5,d);
        p.z=mix(p.z,lid,blend);
        if(upper) {
            double dist=d-fold;
            p.z+=(-(.99-.34*ease(-.4,-.78,u))*g(dist/.82)+(2.2-.81*ease(-.38,-.82,u))*g((dist-2.28)/3.52)+.77*g((u-.59)/.32)*g((dist-1.3)/1.8))*ease(dx<0?14.1:15.7,8,abs(dx))*ease(0,1.8,d);
        } else {
            p.z+=(.24*g((d-1.35)/1.18)-.44*g((d-2.74-.79*u)/1.02)+.82*g((d-4.9-.76*u)/2.35))*ease(15,9,abs(dx))*ease(0,1,d);
        }
        // Soften the transition into the infraorbital rim beyond the lid.
        if(r>-.52) {
            double floor=depth+rz*support(r)+.04+ease(0,2,d)*.78;
            double k=max(.001,1.2*ease(.6,4,d));
            double padded=max(floor,p.z)+.25*k*sq(sat(1-abs(p.z-floor)/k));
            p.z=mix(p.z,padded,ease(-.42,0,r));
            if(d<1.6 && abs(u)<1)
                p.z+=cornea(dx,y)*ease(1.6,0,d);
            p.z=mix(p.z,globe(dx,y)+.048,ease(.38,0,d)*ease(15.71,14.31,abs(dx)));
        }
    }

    void nose(double x,double t,V& p) const {
        if(t<=-59 || t>=28 || x>32) return;
        // Station, dorsal height, width, vertical turn under tip.
        static const std::vector<Row<4>> bridge={
            {-59,0,6,0},{-53,.8,4,1.3},{-50,3,3.8,1.25},{-48,8,4.35,-.3},
            {-46,13.1,5.25,-1.43},{-43,20.56,7.61,-.36},{-40,23.6,9.05,.11},
            {-36,23.51,9.17,.15},{-32,21.34,8.61,.1},{-27,19,8.6,0},
            {-18,15.2,9.6,0},{-7,10.8,10.4,0},{3,6.6,10,0},{14,3,11,0},{28,0,15,0}};
        auto [s,b,w,dy]=sample(bridge,t);
        double a=sqrt(sq(x/width)+.23);
        double dorsal=exp(-pow(a/w,2.1));
        p.z+=b*dorsal;
        p.y+=dy*dorsal;
        // Paired lobules, alar wings, sulcus and nasal sill.
        p.z+=1.91*g((a-3.35)/3.7)*g((t+38)/4.25);
        double r=sqrt(sq((a-11.72+.19*(t+42))/6.6)+sq((t+42.04)/7.54));
        p.z+=11.28*exp(-pow(r,2.72))-1.73*g((r-1.073)/.205)*ease(7,14,a);
        double nare=t+46.64-.24*(a-8);
        double rim=sqrt(sq((a-8.92)/4.26)+sq(nare/2.51));
        double pit=1/(1+pow(rim,4.28));
        p.z+=.64*g((rim-1.33)/.48)-3.14*pit-2.05*g((a-18)/6.1)*g((t+44)/8.3);
        p.y+=3.48*pit-.39*g((rim-1.22)/.48)-.57*g((a-11)/4)*g((t+44)/4.1);
    }

    void oral(double x,double t,int side,V& p) const {
        double v=t+70,u=x/mouth,d=abs(v);
        if(d>22 || u>1.55) return;
        // Sections run from the mentolabial furrow over both rolls and
        // down into a common closed seam. The upper tubercle overlaps it.
        static const std::vector<Row<3>> lips={
            {-1.75,0,0},{-1.36,-.22,0},{-1.04,.86,0},{-.86,2.75,-.12},
            {-.63,5.2,-.17},{-.4,6.7,-.05},{-.19,6.24,.15},{-.14,5.7,.14},{-.09,4.6,.1},
            {0,1.35,0},{.10,4.31,-.08},{.17,4.86,-.12},{.28,5.03,-.25},{.55,5.62,-.22},
            {.81,5.46,.1},{.98,4.7,.14},{1.17,2.87,0},{1.59,.66,0},{2.1,0,0}};
        double cusp=g((x-5.8)/4.3);
        double seal=-.56*g(x/4.46)+.37*cusp-.45*g((x-14)/5.5)+.48*side*asym*u-2.33*u*u+.21*side*asym*g((x-8)/4);
        double thickness=(v>=0?6.25+1.86*cusp:9.6-.42*cusp)*max(.23,1-.65*u*u);
        auto [s,volume,roll]=sample(lips,v/thickness);
        double cover=ease(1.12,.73,u);
        double lobes=v>=0 ?
            1.01*g((x+.48*side)/4.96)*g((v-2.25)/2.7)+.77*g((x-11)/6)*g((v-4.8)/2.83) :
            1.28*g((x-7)/6.7)*g((v+4)/3.3);
        p.y+=(seal+1.06+.6*g(x/4.7)*g((v+2.7)/1.9))*ease(1.52,1.04,u)*ease(17,2,d)+roll*cover;
        p.y+=1.87*ease(1.47,.76,u)*ease(21,8,d);
        p.z+=.41*g((v/thickness-.95)/.142)*cover*(1-.69*u*u);
        p.z+=lip*(volume+lobes)*cover*(1-.62*u*u);
        p.z-=2.13*g((x-mouth)/3.8)*g((v-.12)/2.3);
        p.z+=1.01*g((x-(4.8-.18*(v-10)))/2.18)*g((v-12)/6.7);
        p.z-=.78*g(x/3.5)*g((v-13)/6);
        p.z-=1.81*g((v+12.7)/4.1)*g(x/14);
    }

    V skin(double angle,double t,bool upper) const {
        auto [s,w,f,mid,back,y0,y1,y2]=sample(id.sections,t);
        double c=cos(angle),a=sin(angle);
        int side=angle<0?-1:1;
        double x=abs(w*a),flatten=.11*ease(-132,-85,t)*ease(95,42,t);
        flatten+=.16*ease(-54,-11,t)*ease(45,0,t);
        double z=c>=0?mix(mid,f,c+flatten*c*(1-c*c)):mix(mid,back,-c);
        double front=mix(pow(max(0.,c),1.6),1-sq(1-c),.34);
        double y=c>=0?mix(y1,y0,front):mix(y1,y2,ease(0,1,-c));
        V p={a*w,y,z};
        // Angle of mandible and its undercut into the paired neck cords.
        double jaw=-74-.43*(p.z-20)-.0015*sq(p.z-20);
        double ramus=ease(-18,10,p.z)*ease(87,58,p.z);
        double tendon=-2-.41*(y+60);
        p.x+=side*ease(24,44,x)*(
            3.69*g((y-jaw-4)/15)*ramus-6.15*g((y-jaw+18)/16)*ramus
            +4.9*g((p.z-tendon)/9)*ease(-28,-65,y)*ease(-195,-147,y)
            -2.8*g((p.z-tendon+20)/20)*g((y+85)/41));
        if(c<=0) return p;
        auto hill=[&](double X,double Y,double W,double H,double slope=0.) {
            return g((x-X)/W)*g((t-Y-(x-X)*slope)/H);
        };
        double fade=ease(.03,.45,c);
        p.z+=fade*(
            // Temple, brow arch, orbit and malar pad.
            -4.5*hill(54,5,12,22)+3.29*hill(31,15.9+side*asym-.012*sq(x-33),22,7.35,.051)-2.1*hill(0,19,22,20)
            -4.13*hill(32,3,21,11,-.06)-2.91*hill(16,-3,10,11)
            +cheek*hill(39,-24+side*asym,21,17,.32)+1.16*hill(48,-16,11,11,.2)-.61*hill(25,-14,11,4.85,-.42)+3.1*hill(27,-12,15,7,-.19)
            +.18*hill(47,-51,12,22,.66)
            +1.96*hill(28,-34,17,20,-.67)
            // Muzzle, corners and mental pad.
            +.79*hill(0,-61,20,19)+2.86*hill(33,-51,18,26,-.64)-1.05*hill(26,-71,9,10)-.74*hill(14,-66,18,14)-.74*hill(21-.43*(t+54),-54,4.55,14)
            +(3.3+chin)*hill(0,-97,20,11)-1*hill(30,-96,14,14)
            +2.25*hill(25-.24*(t+142),-142,7,33)+1.4*hill(0,-132,8,14));
        nose(x,t,p);
        orbit(x,t,side,upper,p);
        oral(x,t,side,p);
        p.x+=asym*(1.1*g((t+100)/21)+.52*g((t+37)/14)*g(x/16)*ease(-6,-18,t))*fade;
        return p;
    }

    void build(Mesh& m,int res) const {
        // Split rows at eyelids and lip seal for local sampling.
        struct Band {double a,b;int n;};
        std::vector<double> rows;
        for(auto band:std::vector<Band>{{-180,-90,86},{-90,-70,64},{-70,-25,132},
                                        {-25,0,82},{0,24,82},{24,110,108}}) {
            for(int j=0;j<res*band.n;j++) rows.push_back(mix(band.a,band.b,double(j)/(res*band.n)));
        }
        rows.push_back(110);
        int w=res*480,h=int(rows.size())-1;
        m.patch("head",w,h,[&](double u,double v) {
            double r=2*u-1, t=rows[lround(v*h)];
            return skin(pi*r*(.39+.61*r*r),t,t>=0);
        });
        // Duplicate the lower aperture boundary, leaving only the openings free.
        int line=int(std::lower_bound(rows.begin(),rows.end(),0.)-rows.begin());
        for(int i=0;i<=w;i++) {
            double r=2.*i/w-1;
            int k=line*(w+1)+i;
            if(m.p[k].z<0 || abs(abs(m.p[k].x)-spacing)>=14.3) continue;
            for(int j=max(i-1,0);j<=min(i,w-1);j++) for(int b:{0,1}) {
                auto& f=m.faces[((line-1)*w+j)*2+b];
                if(f.b==k) f.b=m.p.size();
                if(f.c==k) f.c=m.p.size();
            }
            m.rims.emplace_back(k,m.p.size());
            m.p.push_back(skin(pi*r*(.39+.61*r*r),0,false));
        }
        // Fair low-frequency back and side sections on the actual curved surface.
        for(int stride:{1,w+1,1,w+1}) {
            auto original=m.p;
            for(int y=1;y<h;y++) for(int x=0;x<=w;x++) {
                int i=y*(w+1)+x;
                V v=original[i];
                double outer=max(ease(72,28,v.z),ease(14,47,v.y));
                double sigma=mix(2.45,8.4,outer);
                double strength=ease(109,92,v.y)*max({outer,ease(25,41,abs(v.x))*ease(-14,-34,v.y),ease(-77,-100,v.y),.28*ease(4,8,abs(v.y+69))*ease(19,12,abs(v.y+69))});
                if(strength<=0) continue;
                V sum=v;
                double norm=1;
                for(int sign:{-1,1}) for(int d=1;d<=res*54;d++) {
                    int j=i+d*sign*stride;
                    if(stride==1) {
                        if(x+d*sign<0) j+=w;
                        if(x+d*sign>w) j-=w;
                    } else if(j<0 || j>=(h+1)*(w+1)) break;
                    V delta=original[j]-v;
                    double dist=delta.dot(delta)/sq(sigma);
                    if(dist>6.25) break;
                    double weight=exp(-dist);
                    if(j>=stride && j+stride<(h+1)*(w+1) && stride>1) {
                        V tangent=original[j+stride]-original[j-stride];
                        weight*=sqrt(tangent.dot(tangent))*res;
                    }
                    sum=sum+original[j]*weight;
                    norm+=weight;
                }
                m.p[i]=v+(sum*(1/norm)-v)*strength;
            }
        }
        // Local surface relaxation. Lock the contact rims and mouth seam.
        for(int pass=0;pass<6*res*res;pass++) {
            auto original=m.p;
            for(int j=1;j<h;++j) {
                double t=rows[j];
                if(t>54 || t< -120) continue;
                for(int i=1;i<w;i++) {
                    int k=j*(w+1)+i;
                    V v=original[k];
                    if(v.z<8) continue;
                    double a=abs(v.x);
                    double eye=ease(21,14,abs(a-spacing))*ease(13,1,abs(t));
                    double lipLock=ease(29,22,a)*ease(5,.25,abs(t+70));
                    double amt=.84*(1-.98*lipLock)*(1-.96*eye);
                    if(abs(a-spacing)<14.6 && abs(t)<.66) continue;
                    amt=max(amt,.63*ease(14.7,16.9,abs(a-spacing))*ease(7,3,abs(t)));
                    if(abs(t+70)<.5 && a<26) continue;
                    if(a<20) amt*=1-.945*ease(21,14,a)*ease(13,3,abs(t+44));
                    V avg=(original[k-1]+original[k+1]+original[k-w-1]+original[k+w+1])*.25;
                    // Fade the operator across the neck and forehead. A hard
                    // cutoff here creates a rectangular seam in profile.
                    amt*=ease(8,28,v.z)*ease(-120,-106,t)*ease(54,36,t);
                    m.p[k]=v+(avg-v)*amt;
                }
            }
        }
        // Ease the corners of the eyelid into the cheek and brow. The
        // narrow notch at the tear duct should not extend down the face.
        for(int j=0;j<h;j++) {
            double t=abs(rows[j]);
            if(t<.42 || t>18) continue;
            auto begin=m.p.begin()+j*(w+1);
            std::vector<V> row(begin,begin+w+1);
            for(int i=1;i<w;i++) {
                V v=row[i];
                double dx=abs(v.x)-spacing;
                double amount=ease(10,2,abs(abs(dx)-12.95))*ease(.42,3.8,t)*ease(18,9,t);
                amount*=ease(37,54,v.z);
                if(amount<=0) continue;
                V sum;
                double norm=0;
                double radius=mix(1.34,3.86,ease(.65,5.25,t));
                for(int k=max(0,i-res*32);k<=min(i+res*32,w);k++) {
                    double wt=g((row[k].x-v.x)/radius);
                    sum=sum+row[k]*wt;
                    norm+=wt;
                }
                begin[i]=v+(sum*(1/norm)-v)*amount;
            }
        }
        // Identity-specific plane changes on the relaxed mesh. Strokes
        // live in model space. Preserve the globe fit and the seal.
        for(int j=0;j<=h;j++) for(int i=0;i<=w;i++) {
            V& p=m.p[j*(w+1)+i];
            double t=rows[j];
            if(p.z<16 || t>80 || t< -150) continue;
            double lock=ease(21,14.7,abs(abs(p.x)-spacing))*ease(9,1.1,abs(t));
            double gain=ease(16,54,p.z)*(1-lock);
            V delta;
            for(auto [x,y,a,b,slope,dx,dy,dz]:id.strokes) {
                double d=sq((p.x-x)/a)+sq((p.y-y-(p.x-x)*slope)/b);
                if(d<12) delta=delta+V{dx,dy,dz}*exp(-d);
            }
            p=p+delta*gain;
            // The ring is locked, but relaxation outside the corner can
            // still expose a sliver of the globe. Constrain the entire socket.
            double ex=abs(p.x)-spacing,ey=p.y-eyeY(p.x<0?-1:1);
            double r=1-sq(ex/rx)-sq(ey/ry);
            if(r>-.52) {
                double tissue=max(ease(14.31,15.71,abs(ex)),ease(0,1.3,abs(t)));
                double shell=depth+rz*support(r)+cornea(ex,ey)+.048+.52*tissue;
                double d=max(.0001,1.14*tissue);
                double padded=max(shell,p.z)+.25*d*sq(sat(1-abs(p.z-shell)/d));
                p.z=mix(p.z,padded,ease(-.42,0,r));
            }
            // Last, a bounded edit on the finished surface. Never feed this
            // displacement back through the smoother or another brush.
            if(p.z>66)
                p.z+=projection*ease(-55,-39,p.y)*ease(-10,-35,p.y)*ease(18,2,abs(p.x)/width);
        }
        for(int side:{-1,1}) {
            double offset=id("globe_offset");
            double aim=-side*id("convergence"),vertical=id("aim_height");
            m.patch(side<0?"eye_R":"eye_L",res*242,res*124,[&](double u,double v) {
                double a=(2*u-1)*pi,b=(v-.5)*pi;
                double x=rx*sin(a)*cos(b),y=ry*sin(b);
                return V{side*spacing+x,eyeY(side)+y,depth+rz*cos(a)*cos(b)
                    +cornea(x,y)*ease(0,.5,cos(a))+offset};
            });
            for(bool pupil:{false,true}) {
                std::string part=pupil?"eye_pupil":"eye_iris";
                m.patch(part+(side<0?"_R":"_L"),res*128,res*36,[&](double u,double v) {
                    double a=u*2*pi,b=(v-.5)*pi;
                    double radius=(pupil?2.58:6.0)*cos(b);
                    double x=aim+radius*cos(a),y=vertical+radius*sin(a);
                    double cap=(pupil?.077:.039)-.25*sq(min(0.,b));
                    if(!pupil) cap+=-.03*g((radius-5.55)/.26)+.026*g((radius-3.3)/1.61);
                    return V{side*spacing+x,eyeY(side)+y,globe(x,y)+offset+cap};
                });
            }
            m.patch(side<0?"duct_R":"duct_L",res*32,res*18,[&](double u,double v) {
                double a=(2*u-1)*pi,b=(v-.5)*pi;
                double x=-13.6+2.35*sin(a)*cos(b);
                double y=-3.03+1.46*sin(b)+.03*(x+13);
                return V{side*(spacing+x),eyeY(side)+y,globe(x,y)-.19+.52*cos(a)*cos(b)};
            },side<0);
            m.patch(side<0?"ear_R":"ear_L",res*96,res*72,[&](double u,double v) {
                double a=(2*u-1)*pi,b=(v-.5)*pi;
                double h=sin(b),l=sin(a)*cos(b),q=cos(a)*cos(b);
                // Helix turns into the bowl anteriorly. Antihelix divides
                // above the concha. Retain a fleshy lobule below both.
                double r=sqrt(sq(h)+sq(l));
                auto mound=[&](double u0,double v0,double su,double sv) {
                    return g((l-u0)/su)*g((h-v0)/sv);
                };
                double helix=4.45*g((r-.851)/.10)*ease(-.79,-.43,h);
                double anti=4.1*g((l+.45-.82*sq(h+.02))/.16)*ease(-.65,-.27,h)*ease(.76,.38,h)
                            +2.6*mound(.02,.39+.23*l,.41,.091);
                double relief=helix+anti-4.35*mound(.06,-.13,.37,.31)
                    -1.6*mound(-.05,.21,.33,.15)+5.23*mound(.51,-.17,.151,.16)
                    +2.3*mound(-.17,-.41,.2,.11)+2.4*mound(0,-.72,.45,.21)
                    +3.03*mound(.45,.13+.24*l,.31,.098);
                double lateral=67.1+3.45*h+7.4*q-.69*ease(-.66,-1,h)-3.48*l+relief*ease(0,.35,q)-5*ease(.38,1,l);
                double fore=1-7*h+15.6*l*(1+.18*h)+2*q-1.7*g((h+.44)/.28);
                return V{side*lateral,-10.86+28.75*h+.52*asym*side,fore};
            },side>0);
        }
        m.weld();
        m.normals();
    }
};

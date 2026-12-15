#pragma once
#include "form.hpp"
#include <thread>

struct Camera {
    V right,up,eye;
    Camera(V dir):eye(dir.unit()){
        right=V{0,1,0}.cross(eye).unit();
        up=eye.cross(right);
    }
    Camera(double yaw,double tilt):Camera(V{sin(yaw)*cos(tilt),sin(tilt),cos(yaw)*cos(tilt)}){}
    V project(V a) const {return {a.dot(right),a.dot(up),a.dot(eye)};}
};

struct Raster {
    int w,h;
    std::vector<V> points;
    std::vector<float> z,color;
    Raster(int width,int height):w(width),h(height),z(w*h),color(w*h) {}
    void draw(const Mesh& mesh,Camera cam,V center,double scale,const std::vector<float>* light=nullptr) {
        std::fill(z.begin(),z.end(),-1e6f);
        points.clear();
        for(auto v:mesh.p) {
            V p=cam.project(v-center)*scale;
            points.push_back({w*.5+p.x-.5,h*.5-p.y-.5,p.z});
        }
        for(auto [i,j,k]:mesh.faces) {
            V a=points[i],b=points[j],c=points[k],u=b-a,v=c-a;
            double det=u.x*v.y-u.y*v.x;
            if(det>=-1.e-10) continue;
            int left=max(0,int(ceil(min({a.x,b.x,c.x}))));
            int top=max(0,int(ceil(min({a.y,b.y,c.y}))));
            int right=min(w-1,int(floor(max({a.x,b.x,c.x}))));
            int bottom=min(h-1,int(floor(max({a.y,b.y,c.y}))));
            if(right<left || top>bottom) continue;
            for(int y=top;y<=bottom;++y) for(int x=left;x<=right;++x) {
                double s=((x-a.x)*v.y-(y-a.y)*v.x)/det;
                double t=((y-a.y)*u.x-(x-a.x)*u.y)/det;
                if(s< -1e-8 || t< -1e-8 || s+t>1.00000001) continue;
                int q=y*w+x;
                double depth=a.z+s*u.z+t*v.z;
                if(depth<=z[q]) continue;
                z[q]=depth;
                if(light) {
                    const auto& l=*light;
                    color[q]=l[i]+s*(l[j]-l[i])+t*(l[k]-l[i]);
                }
            }
        }
    }
};

// Integrate visibility over the unit sphere once per sculpt. Store the lost
// irradiance and its directional moment for a broad, movable studio source.
struct Light {
    struct Loss {V direction; double amount=0;};
    std::vector<Loss> lost;
    Light(const Mesh& mesh,int count,int size):lost(mesh.p.size()) {
        constexpr int workers=6;
        std::array<std::vector<Loss>,workers> sums;
        std::vector<std::thread> jobs;
        for(int w=0;w<workers;w++) jobs.emplace_back([&,w] {
            auto& sum=sums[w];
            sum.resize(lost.size());
            Raster r(size,size);
            for(int i=w;i<count;i+=workers) {
                double h=2.*(i+.5)/count-1,a=i*2.39996323;
                V d={cos(a)*sqrt(1-h*h),h,sin(a)*sqrt(1-h*h)};
                r.draw(mesh,Camera(d),{0,-26,0},size/376.);
                for(size_t j=0;j<lost.size();j++) {
                    double cosine=d.dot(mesh.n[j]);
                    if(cosine<=0) continue;
                    auto p=r.points[j];
                    int x=int(p.x+.5),y=int(p.y+.5);
                    if(x<0 || y<0 || x>=size || y>=size) continue;
                    double diff=r.z[y*size+x]-p.z;
                    double weight=ease(.67,1.3,diff*cosine)*cosine*4/count;
                    sum[j].direction=sum[j].direction+d*weight;
                    sum[j].amount+=weight;
                }
            }
        });
        for(auto& t:jobs) t.join();
        for(auto& s:sums) for(size_t j=0;j<lost.size();j++) {
            lost[j].amount+=s[j].amount;
            lost[j].direction=lost[j].direction+s[j].direction;
        }
        for(int step=0;step<4;step++) {
            std::vector<Loss> smooth=lost;
            std::vector<double> weights(lost.size(),1.);
            auto add=[&](int i,int j) {
                double w=.55*ease(.61,1.,mesh.n[i].dot(mesh.n[j]));
                smooth[i].direction=smooth[i].direction+lost[j].direction*w;
                smooth[i].amount+=lost[j].amount*w;
                weights[i]+=w;
            };
            for(auto [a,b,c]:mesh.faces) {add(a,b);add(b,c);add(c,a);}
            for(size_t i=0;i<lost.size();i++)
                lost[i]={smooth[i].direction*(1/weights[i]),smooth[i].amount/weights[i]};
        }
    }
    // Disc source. Reuse adjacent azimuth samples during the continuous turn.
    int rays=16, mapSize=1024;
    std::vector<float> disc(const Mesh& mesh,Camera cam,V key) const {
        Camera axis(cam.right*key.x+cam.up*key.y+cam.eye*key.z);
        constexpr int workers=6;
        std::array<std::vector<float>,workers> blocked;
        std::vector<std::thread> jobs;
        for(int w=0;w<workers;w++) jobs.emplace_back([&,w] {
            auto& sum=blocked[w];
            sum.resize(mesh.p.size());
            Raster r(mapSize,mapSize);
            for(int i=w;i<rays;i+=workers) {
                double radius=.49*sqrt((i+.5)/rays),a=i*2.39996323;
                V d=(axis.eye+axis.right*(radius*cos(a))+axis.up*(radius*sin(a))).unit();
                r.draw(mesh,Camera(d),{0,-26,0},mapSize/360.);
                for(size_t j=0;j<sum.size();j++) {
                    double cosine=d.dot(mesh.n[j]);
                    if(cosine<=0) continue;
                    auto p=r.points[j];
                    int x=int(p.x+.5),y=int(p.y+.5);
                    if(x<0 || y<0 || x>=mapSize || y>=mapSize) continue;
                    double diff=r.z[y*mapSize+x]-p.z;
                    sum[j]+=ease(.64,1.35,diff*cosine)*cosine/rays;
                }
            }
        });
        for(auto& t:jobs) t.join();
        auto& sum=blocked[0];
        for(int w=1;w<workers;w++) for(size_t j=0;j<sum.size();j++) sum[j]+=blocked[w][j];
        for(int step=0;step<4;step++) {
            std::vector<float> smooth=sum,weights(sum.size(),1);
            auto add=[&](int i,int j) {
                double w=.5*ease(.76,1.,mesh.n[i].dot(mesh.n[j]));
                smooth[i]+=sum[j]*w;
                weights[i]+=w;
            };
            for(auto [a,b,c]:mesh.faces) {add(a,b);add(b,c);add(c,a);}
            for(size_t j=0;j<sum.size();j++) sum[j]=smooth[j]/weights[j];
        }
        return sum;
    }
    bool uniform=false;
    V mainKey=V{-.84,1.,.75}.unit();
    void render(const Mesh& m,std::string path,double yaw,double tilt,V center,double span,
                int w,int h,int aa,bool reverse=false,const std::vector<float>* cached=nullptr) const {
        Camera cam(yaw*pi/180,tilt*pi/180);
        V key=reverse?V{1.,.32,.67}.unit():mainKey;
        std::vector<float> local;
        if(!cached) local=disc(m,cam,key);
        const auto& block=cached?*cached:local;
        std::vector<float> light;
        for(size_t i=0;i<m.p.size();++i) {
            auto n=cam.project(m.n[i]), shadow=cam.project(lost[i].direction);
            double ao=sat(1-lost[i].amount);
            double l=n.dot(key);
            double diffuse=.5*(l+sqrt(l*l+.047));
            double vis=sat(ao-.86*(key.dot(shadow)-.667*l*lost[i].amount));
            double rim=sq(sat(1-n.z))*(.5+.45*n.y);
            double direct=max(0.,diffuse-block[i]);
            double fill=(.125+.052*n.y+.03*n.x)*ao*ao;
            light.push_back(fill+.68*direct*sqrt(vis)+.115*rim*ao+.008);
        }
        // Constant reflectance by physical piece. No image maps.
        if(!uniform) {
            for(auto it=m.groups.begin();it!=m.groups.end();++it) {
                double albedo=reflectance(it->second);
                if(albedo==1) continue;
                auto next=std::next(it);
                int end=next==m.groups.end()?int(m.p.size()):m.faces[next->first].a;
                for(int j=m.faces[it->first].a;j<end;j++) light[j]*=albedo;
            }
        }
        Raster r(w*aa,h*aa);
        r.draw(m,cam,center,w*aa/span,&light);
        std::ofstream file;
        if(path!="-") file.open(path,std::ios::binary);
        std::ostream& out=path=="-"?std::cout:file;
        out.exceptions(std::ios::failbit|std::ios::badbit);
        out<<"P6\n"<<w<<" "<<h<<"\n255\n";
        for(int y=0;y<h;y++) for(int x=0;x<w;x++) {
            V col;
            for(int b=0;b<aa;b++) for(int a=0;a<aa;a++) {
                int i=(y*aa+b)*w*aa+x*aa+a;
                col=col+(r.z[i]<-1e5 ? V{.043,.053,.065} : V{1.,.959,.903}*r.color[i]);
            }
            for(double f:{col.x,col.y,col.z}) out.put(char(int(255*pow(sat(f/(aa*aa)),1/2.2)+.5)));
        }
    }
};

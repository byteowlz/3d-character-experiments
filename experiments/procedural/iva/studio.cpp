#include "sculpt.hpp"
#include "clay.hpp"
#include "inspect.hpp"
#include <filesystem>

int main(int argc,char** argv) try {
    const char* usage="usage: studio identity.toml directory draft|review|mesh|turn|test|profile";
    if(argc!=4) throw std::runtime_error(usage);
    Identity id(argv[1]);
    std::string dir=std::string(argv[2])+"/",mode=argv[3];
    if(mode!="draft" && mode!="review" && mode!="mesh" && mode!="turn" && mode!="test" && mode!="profile")
        throw std::runtime_error(usage);
    std::filesystem::create_directories(dir);
    bool draft=mode=="draft";
    Sculpt sculpt{id};
    Mesh m;
    sculpt.build(m,draft?1:2);
    std::cerr<<m.p.size()<<" points\n";
    auto contact=inspect(m);
    contact.report(std::cerr);
    if(mode=="test") {
        contact.report(std::cout);
        return contact.ok()?0:2;
    }
    if(mode!="draft" && !contact.ok()) return 2;
    if(mode=="mesh") {m.save(dir);return 0;}
    Light light(m,draft?54:144,draft?864:1440);
    light.rays=draft?18:54;
    light.mapSize=draft?1080:1760;
    V center={0,-22,0};
    if(mode=="profile") {
        light.render(m,dir+"90.ppm",90,0,center,244,1100,1320,2);
        return 0;
    }
    if(mode=="turn") {
        // Stream consecutive lossless PPMs. Only key occlusion is interpolated.
        std::ios::sync_with_stdio(false);
        std::vector<float> prev,next,blocked(m.p.size());
        int az=-2;
        for(int i=0;i<=192;i++) {
            double yaw=-90*cos(i*pi/192);
            double step=(yaw+90)/7.5;
            int k=min(23,int(step));
            auto disc=[&](int n) {
                return light.disc(m,Camera((-90+n*7.5)*pi/180,0),light.mainKey);
            };
            if(k!=az) {
                prev=k==az+1?std::move(next):disc(k);
                next=disc(k+1);
                az=k;
            }
            for(size_t j=0;j<prev.size();j++) blocked[j]=mix(prev[j],next[j],step-k);
            light.render(m,"-",yaw,0,center,244,720,864,2,false,&blocked);
        }
        std::cout.flush();
        return 0;
    }
    int w=draft?510:1100;
    for(int angle:{0,42,-42,90,-90})
        light.render(m,dir+std::to_string(angle)+".ppm",angle,0,center,244,w,w*6/5,2);
    light.render(m,dir+"portrait.ppm",21,3,{0,-18,36},212,w,w*13/10,2);
    light.render(m,dir+"reverse.ppm",0,0,center,244,w,w*6/5,2,true);
    light.render(m,dir+"low.ppm",61,-19,center,244,w,w*6/5,2);
    light.render(m,dir+"eye.ppm",12,0,{31,0,81},59,w*3/2,w,2);
    light.render(m,dir+"lip.ppm",0,0,{0,-67,90},75,w*3/2,w,2);
    light.render(m,dir+"nose.ppm",30,-29,{0,-37,96},63,w*3/2,w,2);
    light.uniform=true;
    for(int angle:{0,42,-42,90,-90})
        light.render(m,dir+"uniform"+std::to_string(angle)+".ppm",angle,0,center,244,w,w*6/5,2);
    return 0;
} catch(const std::exception& e) {
    std::cerr<<e.what()<<"\n";
    return 1;
}

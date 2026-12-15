#pragma once
#include "form.hpp"

// Intersect each lid edge sample with the actual eye triangles in +Z.
// No use of the sculpt's analytic surface or its depth/offset parameters.
struct Contact {
    int samples=0,misses=0,through=0;
    double near=1e9,far=-1e9,aperture=0;
    bool ok() const {
        return samples>100 && !misses && !through && near>-.16 && far<.16 && aperture>6 && aperture<13;
    }
    void report(std::ostream& out) const {
        out<<"{\"samples\":"<<samples<<",\"misses\":"<<misses
           <<",\"skin_inside\":"<<through<<",\"min_mm\":"<<near<<",\"max_mm\":"<<far
           <<",\"opening_mm\":"<<aperture<<",\"contact\":"<<(ok()?"true":"false")<<"}\n";
    }
};

Contact inspect(const Mesh& m) {
    std::map<int,std::vector<Mesh::Tri>> slices;
    bool eye=false;
    for(int i=0;i<int(m.faces.size());i++) {
        if(auto it=m.groups.find(i);it!=m.groups.end()) eye=it->second.starts_with("eye_");
        if(!eye) continue;
        auto [a,b,c]=m.faces[i];
        double lo=min({m.p[a].x,m.p[b].x,m.p[c].x}),hi=max({m.p[a].x,m.p[b].x,m.p[c].x});
        for(int x=int(floor(lo));x<=int(floor(hi));x++) slices[x].push_back({a,b,c});
    }
    Contact result;
    auto front=[&](V p) {
        double z=-1.e6;
        for(auto [i,j,k]:slices[int(floor(p.x))]) {
            V a=m.p[i],u=m.p[j]-a,v=m.p[k]-a,d=p-a;
            double det=u.x*v.y-v.x*u.y;
            if(det<=1.e-10) continue;
            double s=(d.x*v.y-d.y*v.x)/det,t=(u.x*d.y-u.y*d.x)/det;
            if(s>=-1.e-9 && t>=-1.e-9 && s+t<=1.000000001) z=max(z,a.z+s*u.z+t*v.z);
        }
        return z;
    };
    // Detect protrusions beyond the exposed aperture too.
    int skinEnd=m.groups.size()>1?std::next(m.groups.begin())->first:0;
    std::vector<bool> seen(m.p.size());
    for(int i=0;i<skinEnd;i++) {
        auto [a,b,c]=m.faces[i];
        for(int k:{a,b,c}) {
            if(seen[k]) continue;
            seen[k]=true;
            V p=m.p[k];
            if(p.z>45 && abs(p.y)<18 && front(p)>p.z+.04) result.through++;
        }
    }
    auto test=[&](V p) {
        double z=front(p);
        result.samples++;
        if(z< -1.e5) {result.misses++;return;}
        result.near=min(result.near,p.z-z);
        result.far=max(result.far,p.z-z);
    };
    for(size_t i=0;i<m.rims.size();i++) {
        auto [a,b]=m.rims[i];
        result.aperture=max(result.aperture,m.p[a].y-m.p[b].y);
        test(m.p[a]);test(m.p[b]);
        if(i>0) {
            auto [prevA,prevB]=m.rims[i-1];
            if(m.p[prevA].x*m.p[a].x>0) {
                test((m.p[a]+m.p[prevA])*.5);
                test((m.p[b]+m.p[prevB])*.5);
            }
        }
    }
    return result;
}

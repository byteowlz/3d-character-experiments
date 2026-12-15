#include "sculpt.hpp"
#include "inspect.hpp"

int main(int argc,char** argv) try {
    if(argc!=3) throw std::runtime_error("expected original and edited identities");
    Identity original(argv[1]),edited(argv[2]);
    Mesh a,b;
    Sculpt{original}.build(a,2);
    Sculpt{edited}.build(b,2);
    if(!inspect(a).ok() || !inspect(b).ok()) throw std::runtime_error("lid contact");
    if(a.p.size()!=b.p.size() || a.faces.size()!=b.faces.size() || a.groups!=b.groups)
        throw std::runtime_error("different topology");
    for(size_t i=0;i<a.faces.size();++i) {
        auto [p,q,r]=a.faces[i];
        auto [u,v,w]=b.faces[i];
        if(p!=u || q!=v || r!=w) throw std::runtime_error("changed indices");
    }
    int moved=0,escaped=0;
    double peak=0;
    for(size_t i=0;i<a.p.size();++i) {
        V p=a.p[i],d=b.p[i]-p;
        if(!std::isfinite(p.x+p.y+p.z+d.x+d.y+d.z)) throw std::runtime_error("invalid vertex");
        if(d.dot(d)==0) continue;
        ++moved;
        if(d.x!=0 || d.y!=0 || d.z<0 || abs(p.x)>19 || p.z<66 || p.y< -55 || p.y> -10)
            ++escaped;
        peak=max(peak,d.z);
    }
    std::cout<<"{\"vertices\":"<<a.p.size()<<",\"triangles\":"<<a.faces.size()
             <<",\"changed\":"<<moved<<",\"outside\":"<<escaped<<",\"peak_mm\":"<<peak<<"}\n";
    return moved>100 && !escaped && abs(peak-5)<1e-8?0:1;
} catch(const std::exception& e) {
    std::cerr<<e.what()<<"\n";
    return 1;
}

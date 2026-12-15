#pragma once
#include <algorithm>
#include <array>
#include <cmath>
#include <cctype>
#include <stdexcept>
#include <utility>
#include <fstream>
#include <iostream>
#include <map>
#include <sstream>
#include <string>
#include <vector>

using std::abs, std::min, std::max, std::sqrt;
constexpr double pi = 3.141592653589793;
double sq(double x) { return x*x; }
double g(double x) { return exp(-x*x); }
double sat(double x) { return std::clamp(x,0.,1.); }
double ease(double a,double b,double x) {
    double u=sat((x-a)/(b-a));
    return u*u*(3-2*u);
}
double mix(double a,double b,double t) { return a+(b-a)*t; }

struct V {
    double x=0,y=0,z=0;
    V operator+(V b) const {return {x+b.x,y+b.y,z+b.z};}
    V operator-(V b) const {return {x-b.x,y-b.y,z-b.z};}
    V operator*(double s) const {return {x*s,y*s,z*s};}
    double dot(V b) const {return x*b.x+y*b.y+z*b.z;}
    V cross(V b) const {return {y*b.z-z*b.y,z*b.x-x*b.z,x*b.y-y*b.x};}
    V unit() const {return *this*(1/sqrt(max(1.e-30,dot(*this))));}
};

// Cubic Hermite sections with non-uniform spacing.
template<size_t N> using Row = std::array<double,N>;
template<size_t N> Row<N> sample(const std::vector<Row<N>>& keys,double u) {
    if (u<=keys.front()[0]) return keys.front();
    if (u>=keys.back()[0]) return keys.back();
    size_t i=1;
    while(keys[i][0]<u) ++i;
    auto &a=keys[i-1], &b=keys[i], &l=keys[i>1?i-2:0], &r=keys[min(i+1,keys.size()-1)];
    double h=b[0]-a[0],t=(u-a[0])/h;
    Row<N> out{};
    for(size_t j=0;j<N;++j) {
        double m=(b[j]-l[j])/(b[0]-l[0]), n=(r[j]-a[j])/(r[0]-a[0]);
        out[j]=mix(a[j],b[j],t*t*(3-2*t))+h*t*(1-t)*((1-t)*m-t*n);
    }
    return out;
}

double reflectance(const std::string& part) {
    if(part.starts_with("eye_iris")) return .308;
    if(part.starts_with("eye_pupil")) return .067;
    return 1.;
}

struct Mesh {
    struct Tri { int a,b,c; };
    std::vector<V> p,n;
    std::vector<Tri> faces;
    std::map<int,std::string> groups;
    std::vector<std::pair<int,int>> rims;
    // Merge the two meridians and collapse each pole to one vertex.
    // The head is open at its base. Each organ keeps its own indices.
    struct Grid {int start,w,h;bool bottomPole;};
    std::vector<Grid> grids;
    void weld() {
        std::vector<int> index(p.size());
        for(size_t i=0;i<p.size();i++) index[i]=i;
        for(auto [start,w,h,bottom]:grids) {
            for(int j=0;j<=h;j++) {
                int row=start+j*(w+1);
                index[row+w]=row;
                if(j==h || (j==0 && bottom))
                    for(int i=1;i<w;i++) index[row+i]=row;
            }
        }
        int count=0;
        for(int i=0;i<int(p.size());i++) {
            if(index[i]==i) {p[count]=p[i];index[i]=count++;}
            else index[i]=index[index[i]];
        }
        p.resize(count);
        std::map<int,std::string> parts;
        count=0;
        for(int i=0;i<int(faces.size());i++) {
            if(groups.count(i)) parts[count]=groups.at(i);
            auto [a,b,c]=faces[i];
            a=index[a];b=index[b];c=index[c];
            if(a!=b && b!=c && a!=c) faces[count++]={a,b,c};
        }
        faces.resize(count);
        for(auto& [a,b]:rims) {a=index[a];b=index[b];}
        groups=std::move(parts);
    }
    template<class F> void patch(std::string name,int w,int h,F f,bool reverse=false) {
        groups[faces.size()]=name;
        grids.push_back({int(p.size()),w,h,name!="head"});
        for(int j=0;j<=h;j++) for(int i=0;i<=w;i++) {
            int k=p.size();
            p.push_back(f(double(i)/w,double(j)/h));
            if(!i || !j) continue;
            int a=k-w-2,b=a+1,c=k,d=k-1;
            if(reverse) std::swap(b,d);
            faces.push_back({a,b,c});
            faces.push_back({a,c,d});
        }
    }
    void normals() {
        n.assign(p.size(),{});
        for(auto [a,b,c]:faces) {
            V m=(p[b]-p[a]).cross(p[c]-p[a]);
            for(int i:{a,b,c}) n[i]=n[i]+m;
        }
        for(auto& v:n) v=v.unit();
    }
    void save(const std::string& dir) const {
        std::ofstream materials(dir+"head.mtl");
        materials.exceptions(std::ios::badbit|std::ios::failbit);
        for(const auto& item:groups) {
            double k=reflectance(item.second);
            materials<<"newmtl "<<item.second<<"\nKd "<<k<<" "<<.959*k<<" "<<.903*k
                     <<"\nKs 0 0 0\nillum 1\n\n";
        }
        std::ofstream s(dir+"head.obj");
        s.exceptions(std::ios::badbit|std::ios::failbit);
        s<<"# mm, Y up, Z forward\nmtllib head.mtl\n";
        s.precision(9);
        for(auto v:p) s<<"v "<<v.x<<" "<<v.y<<" "<<v.z<<"\n";
        for(auto v:n) s<<"vn "<<v.x<<" "<<v.y<<" "<<v.z<<"\n";
        int i=0;
        for(auto [a,b,c]:faces) {
            if(groups.count(i)) s<<"o "<<groups.at(i)<<"\nusemtl "<<groups.at(i)<<"\n";
            ++i;
            s<<"f "<<a+1<<"//"<<a+1<<" "<<b+1<<"//"<<b+1<<" "<<c+1<<"//"<<c+1<<"\n";
        }
    }
};

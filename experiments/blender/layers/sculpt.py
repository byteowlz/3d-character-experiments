"""Surface displacements in mm. Each pass samples the same reference anatomy."""
import numpy as np


def fade(v, a, b):
    t = np.clip((v-a)/(b-a), 0, 1)
    return t*t*(3-2*t)


class Surface:
    def __init__(self, base):
        self.base = base
        self.x, self.d, self.z = base.T
        self.u = abs(self.x)
        self.side = np.tanh(self.x / 2)
        self.delta = np.zeros_like(base)

    def push(self, weight, vector):
        for i, v in enumerate(vector):
            self.delta[:, i] += weight*v

    def grab(self, center, radii, move, *, pair=False, tilt=0, mask=1):
        """Feathered ellipsoid in frontal, depth, vertical coordinates.

        Positive tilt raises the lateral end. Radii give the 1/e contour.
        """
        x, d, z = center
        a, b, c = radii
        dx = (self.u if pair else self.x)-x
        dz = self.z-z
        cs, sn = np.cos(np.radians(tilt)), np.sin(np.radians(tilt))
        r2 = ((cs*dx+sn*dz)/a)**2 + ((self.d-d)/b)**2 + ((cs*dz-sn*dx)/c)**2
        w = np.exp(-r2)*fade(r2, 12, 8)*mask
        vx, vd, vz = move
        self.push(w, (vx*self.side if pair else vx, vd, vz))

    def bilateral(self, *args, **kwargs):
        self.grab(*args, pair=True, **kwargs)

    def stroke(self, points, radii, move, *, pair=True, mask=1):
        """Continuous rounded brush along a piecewise 3D centreline."""
        q = self.base.copy()
        if pair:
            q[:, 0] = self.u
        best = np.full(len(q), np.inf)
        path = np.asarray(points)/radii
        q /= radii
        for a,b in zip(path, path[1:]):
            v = b-a
            t = np.clip(((q-a)*v).sum(1)/np.dot(v, v), 0, 1)
            r2 = ((q-a-t[:,None]*v)**2).sum(1)
            best = np.minimum(best, r2)
        dx, dd, dz = move
        self.push(np.exp(-best)*mask, (dx*self.side if pair else dx, dd, dz))

    def ribbon(self, knots, move, reach=4, mask=1, pair=True):
        """Draw a tapered contour. Knots are (x, depth, height, width, gain)."""
        path = np.asarray(knots, dtype=float)
        x = self.u if pair else self.x
        keep = (x >= path[0,0]) & (x <= path[-1,0])
        if not (np.diff(path[:,0]) > 0).all():
            raise ValueError("Contour runs from left to right")
        t = x[keep]
        def interp(col):
            # Cubic Hermite with slopes averaged at each interior knot.
            xp, fp = path[:,0], path[:,col]
            slope = np.gradient(fp,xp)
            i = np.clip(np.searchsorted(xp,t)-1,0,len(xp)-2)
            step = xp[i+1]-xp[i]
            w = (t-xp[i])/step
            return (fp[i]*(1-w)**2*(1+2*w) + fp[i+1]*w*w*(3-2*w)
                    + step*w*(1-w)*(slope[i]*(1-w)-slope[i+1]*w))
        depth,height,width,gain = map(interp,range(1,5))
        weight = np.zeros_like(x)
        weight[keep] = np.exp(-((self.d[keep]-depth)/reach)**2
                              -((self.z[keep]-height)/width)**2)*gain
        dx,dd,dz = move
        self.push(weight*mask,(dx*self.side if pair else dx,dd,dz))

    def relax(self, weight, iterations):
        """Blend the neighbourhood mean along edges, never through an air gap."""
        a, b = self.edges.T
        src, dst = np.r_[a,b], np.r_[b,a]
        degree = np.bincount(dst, minlength=len(self.base)).clip(min=1)
        p = self.current.copy()
        for _ in range(iterations):
            for col in p.T:
                avg = np.bincount(dst, col[src], minlength=len(p))/degree
                col += .6*(avg-col)
        self.delta += (p-self.current)*weight[:,None]

    def blend_forms(self, sigma, weight):
        """Feather the displacement field at a physical scale, retaining the base.

        Splat displacement and density into a grid, blur, then normalize after
        quadratic interpolation. Use on broad planes, away from free margins.
        """
        from itertools import product

        p = (self.base - self.base.min(0)) / (sigma / 2)
        lo = np.rint(p).astype(int)
        frac = p - lo
        dims = tuple(lo.max(0) + 3)
        grid = np.zeros((*dims, 4))
        fields = np.column_stack((self.current - self.base, np.ones(len(p))))

        def corners():
            weights = np.array([.5 * (.5 - frac)**2, .75 - frac**2, .5 * (.5 + frac)**2])
            for offset in product((0, 1, 2), repeat=3):
                idx = tuple((lo + offset).T)
                w = (weights[offset[0], :, 0] * weights[offset[1], :, 1]
                     * weights[offset[2], :, 2])
                yield idx, w[:, None]

        for idx, w in corners():
            np.add.at(grid, idx, w * fields)
        for axis in range(3):
            dst = np.moveaxis(grid, axis, 0)
            src = dst.copy()
            for step in range(1, 7):
                gain = np.exp(-step**2 / 8)
                dst[step:] += gain * src[:-step]
                dst[:-step] += gain * src[step:]
        smooth = sum(w * grid[idx] for idx, w in corners())
        self.delta += weight[:, None] * (
            smooth[:, :3] / smooth[:, 3:4] - fields[:, :3]
        )


def projection(s):
    # Compact falloff on the neutral surface, independent of the source axes.
    q = Surface(s.current)
    region = (fade(q.u, 15, 7) * fade(q.d, 23, 36)
              * fade(q.z, -52, -40) * fade(q.z, -15, -29))
    s.push(3 * region, (0, 1, 0))

// The gas and dust of the solar nebula around one growing planet, worked out beforehand.
//
// Two-dimensional, locally isothermal hydrodynamics on a polar grid that is even in ln r, after the FARGO
// scheme (Masset 2000, A&AS 141, 165): staggered mesh, van Leer upwinding, and orbital advection by whole cells.
// The set-up follows Izidoro et al. 2025 (Science Advances, doi 10.1126/sciadv.ady4823): surface density falling
// as 1/r, aspect ratio rising as r^0.25, almost no viscosity, the planet held on a circle and brought in slowly.
// A second fluid without pressure stands for pebbles. It feels the gas through drag and spreads a little.
//
// Lengths are in units of the planet's distance and GM = 1, so one run serves any planet of that mass ratio.
//
//   g++ -O3 -march=native -ffast-math -fopenmp disc.cpp -o disc
//   ./disc <mass ratio> <orbits> <orbits to bring the planet in> <Nphi> <out prefix>

#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <string>
#include <vector>
#include <algorithm>
#include <omp.h>

typedef float F;
static const int G = 4;                       // ghost columns on each side, for the periodic angle
static int NR, NP, S;                         // rings, sectors, stride
static const double RIN = 0.28, ROUT = 4.6;
static const double H0 = 0.07, FLARE = 0.25;  // the solar nebula's aspect ratio at 5.4 au is 0.076
static const double ST0 = 0.06;               // drag time of the pebbles, in units of 1/Omega, where density is as at the start
static const double ALPHA_D = 2e-4;           // how strongly turbulence spreads the pebbles
static const double CVNR = 1.41;

struct Field {
  std::vector<F> a;
  void init() { a.assign((size_t)(NR + 1) * S, 0); }
  F *row(int i) { return a.data() + (size_t)i * S + G; }
  void wrap(int i) { F *p = row(i); for (int g = 1; g <= G; g++) p[-g] = p[NP - g]; for (int g = 0; g < G; g++) p[NP + g] = p[g]; }
};

static std::vector<double> Ri, Rm, Vk, Cs2, Surf, Om;   // edges, middles, equilibrium speed, sound speed squared, area, Omega
static double dphi;

struct Fluid { Field d, vr, vt, rp, rm, tp, tm; void init() { d.init(); vr.init(); vt.init(); rp.init(); rm.init(); tp.init(); tm.init(); } };
static Fluid gas, dust;
static Field pot, tmp1[64], work[64];

static inline F vl(F a, F b) { F p = a * b; return p > 0 ? (F)2 * p / (a + b) : (F)0; }   // van Leer's slope

// ---- moving things along r ----
static void advect_r(Fluid &f, double dt) {
  static Field ds, qs; static bool made = false; if (!made) { ds.init(); qs.init(); made = true; }
  Field *q[4] = {&f.rp, &f.rm, &f.tp, &f.tm};
  static Field d0; static bool m2 = false; if (!m2) { d0.init(); m2 = true; }
  auto star = [&](auto get, Field &out) {
#pragma omp parallel for schedule(static)
    for (int i = 0; i <= NR; i++) {
      F *o = out.row(i); F *v = f.vr.row(i);
      if (i == 0 || i == NR) {                                  // open edges: only outflow carries matter
        int c = i == 0 ? 0 : NR - 1;
        for (int j = 0; j < NP; j++) o[j] = get(c, j);
        continue;
      }
      double dl = Rm[i] - Rm[i - 1];
      double dm1 = i > 1 ? Rm[i - 1] - Rm[i - 2] : dl, dp1 = i < NR - 1 ? Rm[i + 1] - Rm[i] : dl;
      F il = 1 / dl, im = 1 / dm1, ip = 1 / dp1;
      F a = Ri[i] - Rm[i - 1], b = Ri[i] - Rm[i], h = 0.5 * dt;
      int k0 = std::max(i - 2, 0), k3 = std::min(i + 1, NR - 1);
      for (int j = 0; j < NP; j++) {
        F q0 = get(k0, j), q1 = get(i - 1, j), q2 = get(i, j), q3 = get(k3, j);
        F s1 = vl((q1 - q0) * im, (q2 - q1) * il), s2 = vl((q2 - q1) * il, (q3 - q2) * ip);
        o[j] = v[j] > 0 ? q1 + (a - v[j] * h) * s1 : q2 + (b - v[j] * h) * s2;
      }
    }
  };
#pragma omp parallel for schedule(static)
  for (int i = 0; i < NR; i++) std::copy(f.d.row(i), f.d.row(i) + NP, d0.row(i));
  star([&](int i, int j) { return d0.row(i)[j]; }, ds);
  for (int n = 0; n < 5; n++) {
    Field *Q = n < 4 ? q[n] : nullptr;
    if (Q) star([&](int i, int j) { return Q->row(i)[j] / d0.row(i)[j]; }, qs);
    // the flux through each edge, then the change in each ring
#pragma omp parallel for schedule(static)
    for (int i = 0; i < NR; i++) {
      F c0 = dt * dphi * Ri[i] / Surf[i], c1 = dt * dphi * Ri[i + 1] / Surf[i];
      F *v0 = f.vr.row(i), *v1 = f.vr.row(i + 1), *d_0 = ds.row(i), *d_1 = ds.row(i + 1);
      F *o = Q ? Q->row(i) : f.d.row(i);
      if (Q) { F *a = qs.row(i), *b = qs.row(i + 1); for (int j = 0; j < NP; j++) o[j] += c0 * v0[j] * d_0[j] * a[j] - c1 * v1[j] * d_1[j] * b[j]; }
      else for (int j = 0; j < NP; j++) o[j] += c0 * v0[j] * d_0[j] - c1 * v1[j] * d_1[j];
    }
  }
}

// ---- moving things round, a whole number of cells at once and then the rest ----
static void advect_phi(Fluid &f, double dt) {
#pragma omp parallel for schedule(static)
  for (int i = 0; i < NR; i++) {
    int th = omp_get_thread_num();
    static thread_local std::vector<F> buf; buf.resize(S * 8);
    F *v = f.vt.row(i), *d = f.d.row(i);
    double mean = 0; for (int j = 0; j < NP; j++) mean += v[j]; mean /= NP;
    double dx = Rm[i] * dphi, whole = (mean + Vk[i]) * dt / dx;
    int n = (int)std::floor(whole + 0.5); double rest = (whole - n) * dx / dt;
    F *u = buf.data() + G; for (int j = 0; j < NP; j++) u[j] = v[j] - mean + rest; u[NP] = u[0];
    F *ds = buf.data() + S + G, *qs = buf.data() + 2 * S + G, *w = buf.data() + 3 * S + G, *d0 = buf.data() + 4 * S + G, *out = buf.data() + 5 * S + G;
    F idx = 1 / dx, h = 0.5 * dt, c = dt / dx; F half = 0.5 * dx;
    for (int j = -G; j < NP + G; j++) d0[j] = d[(j + NP) % NP];
    auto star = [&](F *q, F *o) {
      for (int j = 0; j <= NP; j++) {
        F a = (q[j - 1] - q[j - 2]) * idx, b = (q[j] - q[j - 1]) * idx, e = (q[j + 1] - q[j]) * idx;
        F s1 = vl(a, b), s2 = vl(b, e);
        o[j] = u[j] > 0 ? q[j - 1] + (half - u[j] * h) * s1 : q[j] - (half + u[j] * h) * s2;
      }
    };
    star(d0, ds);
    Field *q[5] = {&f.rp, &f.rm, &f.tp, &f.tm, &f.d};
    for (int k = 0; k < 5; k++) {
      F *Q = q[k]->row(i);
      if (k < 4) {
        for (int j = 0; j < NP; j++) w[j] = Q[j] / d0[j];
        for (int g = 1; g <= G; g++) w[-g] = w[NP - g]; for (int g = 0; g < G; g++) w[NP + g] = w[g];
        star(w, qs);
        for (int j = 0; j < NP; j++) out[j] = Q[j] + c * (u[j] * ds[j] * qs[j] - u[j + 1] * ds[j + 1] * qs[j + 1]);
      } else for (int j = 0; j < NP; j++) out[j] = Q[j] + c * (u[j] * ds[j] - u[j + 1] * ds[j + 1]);
      int m = ((n % NP) + NP) % NP;                             // the whole cells
      std::copy(out, out + NP - m, Q + m); std::copy(out + NP - m, out + NP, Q);
    }
    (void)th;
  }
}

static void transport(Fluid &f, double dt) {
#pragma omp parallel for schedule(static)
  for (int i = 0; i < NR; i++) {
    F *d = f.d.row(i), *v0 = f.vr.row(i), *v1 = f.vr.row(i + 1), *t = f.vt.row(i); t[NP] = t[0];
    F *a = f.rp.row(i), *b = f.rm.row(i), *p = f.tp.row(i), *m = f.tm.row(i); F r = Rm[i], vk = Vk[i];
    for (int j = 0; j < NP; j++) { a[j] = d[j] * v1[j]; b[j] = d[j] * v0[j]; p[j] = d[j] * r * (t[j + 1] + vk); m[j] = d[j] * r * (t[j] + vk); }
  }
  advect_r(f, dt); advect_phi(f, dt);
#pragma omp parallel for schedule(static)
  for (int i = 0; i < NR; i++) {
    F *d = f.d.row(i); for (int j = 0; j < NP; j++) d[j] = std::max(d[j], (F)1e-9);
    f.d.wrap(i); f.tp.wrap(i);
    F *p = f.tp.row(i), *m = f.tm.row(i), *t = f.vt.row(i); F ir = 1 / Rm[i], vk = Vk[i];
    for (int j = 0; j < NP; j++) t[j] = (p[j - 1] + m[j]) / (d[j - 1] + d[j]) * ir - vk;
    f.vt.wrap(i);
  }
#pragma omp parallel for schedule(static)
  for (int i = 1; i < NR; i++) {
    F *a = f.rp.row(i - 1), *b = f.rm.row(i), *d0 = f.d.row(i - 1), *d1 = f.d.row(i), *v = f.vr.row(i);
    for (int j = 0; j < NP; j++) v[j] = (a[j] + b[j]) / (d0[j] + d1[j]);
    f.vr.wrap(i);
  }
}

int main(int argc, char **argv) {
  double q = atof(argv[1]); int orbits = atoi(argv[2]); double bring = atof(argv[3]); NP = atoi(argv[4]); std::string out = argv[5];
  dphi = 2 * M_PI / NP; NR = (int)(std::log(ROUT / RIN) / dphi + 0.5); S = NP + 2 * G;
  Ri.resize(NR + 1); Rm.resize(NR); Vk.resize(NR); Cs2.resize(NR); Surf.resize(NR); Om.resize(NR);
  double L = std::log(ROUT / RIN) / NR;
  for (int i = 0; i <= NR; i++) Ri[i] = RIN * std::exp(L * i);
  for (int i = 0; i < NR; i++) {
    Rm[i] = 2. / 3 * (pow(Ri[i + 1], 3) - pow(Ri[i], 3)) / (Ri[i + 1] * Ri[i + 1] - Ri[i] * Ri[i]);
    Surf[i] = 0.5 * dphi * (Ri[i + 1] * Ri[i + 1] - Ri[i] * Ri[i]);
    double h = H0 * pow(Rm[i], FLARE); Om[i] = pow(Rm[i], -1.5); Cs2[i] = h * h / Rm[i];
    Vk[i] = std::sqrt((1 - h * h * (2 - 2 * FLARE)) / Rm[i]);          // the gas is held up a little by its pressure
  }
  gas.init(); dust.init(); pot.init();
  std::vector<double> D0(NR), dampg(NR);
  for (int i = 0; i < NR; i++) {
    D0[i] = 1 / Rm[i];
    for (int j = 0; j < NP; j++) {
      double n = 1e-3 * (rand() / (double)RAND_MAX - 0.5);             // a grain of unevenness, so that eddies can begin
      gas.d.row(i)[j] = D0[i] * (1 + n); dust.d.row(i)[j] = D0[i];
      dust.vt.row(i)[j] = 0;
    }
    gas.d.wrap(i); dust.d.wrap(i);
  }
  double t = 0, T = 2 * M_PI; long step = 0; double t0 = omp_get_wtime(); int nextp = 1, nexts = 1;
  Field pr; pr.init(); Field qr, qt; qr.init(); qt.init();
  std::vector<int> saves; for (int s : {10, 25, 50, 100, 150, 200, 300, 400, 500, 700, 1000}) if (s <= orbits) saves.push_back(s); if (saves.empty() || saves.back() != orbits) saves.push_back(orbits);
  size_t si = 0;
  auto write = [&](int n) {
    char name[512]; snprintf(name, 512, "%s-%04d.f32", out.c_str(), n); FILE *f = fopen(name, "wb");
    int hd[4] = {NR, NP, 2, n}; fwrite(hd, 4, 4, f);
    std::vector<float> r(NR);
    for (int k = 0; k < 2; k++) for (int i = 0; i < NR; i++) { F *a = (k ? dust : gas).d.row(i); for (int j = 0; j < NP; j++) { r.resize(NP); r[j] = a[j] / D0[i]; } fwrite(r.data(), 4, NP, f); }
    fclose(f);
  };
  while (t < orbits * T) {
    double grow = t < bring * T ? pow(std::sin(0.5 * M_PI * t / (bring * T)), 2) : 1, m = q * grow;
    // the planet sits at angle 0 in the turning frame; here the frame is still and the planet goes round
    double pa = fmod(t, T), px = cos(pa), py = sin(pa), eps2 = pow(0.6 * H0, 2);
    // the longest step that is safe
    double dt = 1e9;
#pragma omp parallel for reduction(min : dt) schedule(static)
    for (int i = 0; i < NR; i++) {
      double dx = Rm[i] * dphi, c = std::sqrt(Cs2[i]); F *v = gas.vt.row(i), *u = gas.vr.row(i), *dv = dust.vt.row(i), *du = dust.vr.row(i);
      double mean = 0, md = 0; for (int j = 0; j < NP; j++) { mean += v[j]; md += dv[j]; } mean /= NP; md /= NP;
      F a = 0, b = 0, e = 0; for (int j = 0; j < NP; j++) { a = std::max(a, std::max(std::fabs(v[j] - (F)mean), std::fabs(dv[j] - (F)md))); b = std::max(b, std::max(std::fabs(u[j]), std::fabs(du[j]))); }
      F *u1 = gas.vr.row(i + 1); for (int j = 0; j < NP; j++) e = std::max(e, std::max(u[j] - u1[j], (F)0));
      double inv = pow((c + a) / dx, 2) + pow((c + b) / dx, 2) + pow(4 * CVNR * CVNR * e / dx, 2) + pow(0.6 * dx / dx * 0.5 / 1e9, 2);
      dt = std::min(dt, 0.5 / std::sqrt(inv));
      if (i > 0) { double sh = std::fabs((Vk[i] + mean) / Rm[i] - Vk[i - 1] / Rm[i - 1]); dt = std::min(dt, 0.5 * dphi / sh); }   // neighbouring rings must not part
    }
    // gravity of the planet, softened by the thickness of the disc, and the pull on the Sun
#pragma omp parallel for schedule(static)
    for (int i = 0; i < NR; i++) {
      F *p = pot.row(i); double r = Rm[i];
      static thread_local std::vector<F> cs, sn; if ((int)cs.size() != NP) { cs.resize(NP); sn.resize(NP); for (int j = 0; j < NP; j++) { cs[j] = cos((j + 0.5) * dphi); sn[j] = sin((j + 0.5) * dphi); } }
      F fr = r, fx = px, fy = py, fm = m, e2 = eps2;
      for (int j = 0; j < NP; j++) { F x = fr * cs[j], y = fr * sn[j]; F s = (x - fx) * (x - fx) + (y - fy) * (y - fy) + e2; p[j] = -fm / std::sqrt(s) + fm * (x * fx + y * fy); }
      pot.wrap(i);
    }
    // forces. The gas turns at Vk + vt, and Vk already balances the Sun's pull and the starting pressure
    for (int k = 0; k < 2; k++) {
      Fluid &f = k ? dust : gas; static Field nr, nt; static bool mk = false; if (!mk) { nr.init(); nt.init(); mk = true; }
#pragma omp parallel for schedule(static)
      for (int i = 0; i < NR; i++) {
        F *d = gas.d.row(i), *p = pot.row(i), *vt = f.vt.row(i), *o = nt.row(i); F ix = dt / (Rm[i] * dphi), c = Cs2[i];
        if (k == 0) for (int j = 0; j < NP; j++) o[j] = vt[j] - ix * (c * (d[j] - d[j - 1]) * 2 / (d[j] + d[j - 1]) + p[j] - p[j - 1]);
        else {
          F *gt = gas.vt.row(i), *g0 = d; F om = Om[i], s0 = 1 / (ST0) * om / D0[i];
          for (int j = 0; j < NP; j++) { F x = dt * s0 * (F)0.5 * (g0[j] + g0[j - 1]); o[j] = (vt[j] - ix * (p[j] - p[j - 1]) + x * gt[j]) / (1 + x); }
        }
        if (i == 0) continue;
        F *d1 = gas.d.row(i - 1), *p1 = pot.row(i - 1), *w1 = f.vt.row(i - 1), *vr = f.vr.row(i), *u = nr.row(i);
        double r = Ri[i], idr = 1 / (Rm[i] - Rm[i - 1]); F idr_ = dt * idr;
        double vkm = 0.5 * (Vk[i] + Vk[i - 1]); double sun = 1 / (r * r);
        F c1 = Cs2[i - 1], c0 = Cs2[i], two = 2 * vkm / r * dt, one = dt / r, bal = dt * (vkm * vkm / r - sun);
        if (k == 0) for (int j = 0; j < NP; j++) {
            F v = (F)0.25 * (vt[j] + vt[j + 1] + w1[j] + w1[j + 1]);
            u[j] = vr[j] + bal + two * v + one * v * v - idr_ * ((c0 * d[j] - c1 * d1[j]) * 2 / (d[j] + d1[j]) + p[j] - p1[j]);
          }
        else {
          F *gr = gas.vr.row(i); F s0 = 1 / ST0 * pow(r, -1.5) * r;
          for (int j = 0; j < NP; j++) {
            F v = (F)0.25 * (vt[j] + vt[j + 1] + w1[j] + w1[j + 1]); F x = dt * s0 * (F)0.5 * (d[j] + d1[j]);
            u[j] = (vr[j] + bal + two * v + one * v * v - idr_ * (p[j] - p1[j]) + x * gr[j]) / (1 + x);
          }
        }
      }
#pragma omp parallel for schedule(static)
      for (int i = 0; i < NR; i++) { std::copy(nt.row(i), nt.row(i) + NP, f.vt.row(i)); f.vt.wrap(i); if (i) { std::copy(nr.row(i), nr.row(i) + NP, f.vr.row(i)); f.vr.wrap(i); } }
      if (k == 0) {                                                      // shocks: von Neumann and Richtmyer's viscosity
#pragma omp parallel for schedule(static)
        for (int i = 0; i < NR; i++) {
          F *a = qr.row(i), *b = qt.row(i), *v0 = gas.vr.row(i), *v1 = gas.vr.row(i + 1), *w = gas.vt.row(i), *d = gas.d.row(i); F c = CVNR * CVNR;
          for (int j = 0; j < NP; j++) { F x = v1[j] - v0[j], y = w[j + 1] - w[j]; a[j] = x < 0 ? c * d[j] * x * x : 0; b[j] = y < 0 ? c * d[j] * y * y : 0; }
          qr.wrap(i); qt.wrap(i);
        }
#pragma omp parallel for schedule(static)
        for (int i = 0; i < NR; i++) {
          F *b = qt.row(i), *d = gas.d.row(i), *w = gas.vt.row(i); F ix = dt / (Rm[i] * dphi);
          for (int j = 0; j < NP; j++) w[j] -= ix * 2 / (d[j] + d[j - 1]) * (b[j] - b[j - 1]); gas.vt.wrap(i);
          if (i == 0) continue;
          F *a = qr.row(i), *a1 = qr.row(i - 1), *d1 = gas.d.row(i - 1), *v = gas.vr.row(i); F id = dt / (Rm[i] - Rm[i - 1]);
          for (int j = 0; j < NP; j++) v[j] -= id * 2 / (d[j] + d1[j]) * (a[j] - a1[j]); gas.vr.wrap(i);
        }
      } else {                                                           // turbulence spreads the pebbles: a push down their own slope
#pragma omp parallel for schedule(static)
        for (int i = 1; i < NR; i++) {
          F *d = dust.d.row(i), *d1 = dust.d.row(i - 1), *g = gas.d.row(i), *g1 = gas.d.row(i - 1); F *u = qr.row(i), *w = qt.row(i);
          double nu = ALPHA_D * Cs2[i] / Om[i]; F a = -nu / (Rm[i] - Rm[i - 1]), b = -nu / (Rm[i] * dphi), lim = 0.3 * std::sqrt(Cs2[i]);
          for (int j = 0; j < NP; j++) {
            F c = d[j] / g[j], cr = d1[j] / g1[j], ct = d[j - 1] / g[j - 1];
            u[j] = std::max(-lim, std::min(lim, a * 2 * (c - cr) / (c + cr))); w[j] = std::max(-lim, std::min(lim, b * 2 * (c - ct) / (c + ct)));
          }
        }
#pragma omp parallel for schedule(static)
        for (int i = 1; i < NR; i++) { F *u = qr.row(i), *w = qt.row(i), *vr = dust.vr.row(i), *vt = dust.vt.row(i); for (int j = 0; j < NP; j++) { vr[j] += u[j]; vt[j] += w[j]; } dust.vr.wrap(i); dust.vt.wrap(i); }
      }
    }
    transport(gas, dt); transport(dust, dt);
    // the push of turbulence is a flow and not a speed the pebbles keep
#pragma omp parallel for schedule(static)
    for (int i = 1; i < NR; i++) { F *u = qr.row(i), *w = qt.row(i), *vr = dust.vr.row(i), *vt = dust.vt.row(i); for (int j = 0; j < NP; j++) { vr[j] -= u[j]; vt[j] -= w[j]; } dust.vr.wrap(i); dust.vt.wrap(i); }
    // waves die near the two edges and do not come back
#pragma omp parallel for schedule(static)
    for (int i = 0; i < NR; i++) {
      double r = Rm[i], a = RIN * 1.25, b = ROUT * 0.84, x = r < a ? (a - r) / (a - RIN) : r > b ? (r - b) / (ROUT - b) : 0; if (x <= 0) continue;
      F k = 1 / (1 + dt * x * x * Om[i] * 3); F *d = gas.d.row(i), *v = gas.vr.row(i), *w = gas.vt.row(i), *e = dust.d.row(i); F D = D0[i];
      for (int j = 0; j < NP; j++) { d[j] = D + (d[j] - D) * k; v[j] *= k; w[j] *= k; if (r > b) e[j] = D + (e[j] - D) * k; }
      gas.d.wrap(i); gas.vr.wrap(i); gas.vt.wrap(i); dust.d.wrap(i);
    }
    t += dt; step++;
    if (t >= saves[si] * T) { write(saves[si]); si = std::min(si + 1, saves.size() - 1); }
    if (t >= nextp * T) {
      double mn = 1e9, mx = 0, dm = 0; for (int i = 0; i < NR; i++) for (int j = 0; j < NP; j++) { double x = gas.d.row(i)[j] / D0[i]; mn = std::min(mn, x); mx = std::max(mx, x); dm = std::max(dm, dust.d.row(i)[j] / D0[i]); }
      printf("orbit %d  steps %ld  dt %.4f  gas %.4g..%.4g  pebbles to %.4g  %.0fs\n", nextp, step, dt, mn, mx, dm, omp_get_wtime() - t0); fflush(stdout);
      if (!(mx < 1e6)) return 1;
      nextp += nextp < 10 ? 1 : 10; if (nextp > 10) nextp = nextp / 10 * 10;
    }
  }
  write(orbits);
}

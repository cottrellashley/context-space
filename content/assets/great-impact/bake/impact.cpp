// The great impact: two rocky worlds with iron cores fall into one another. Smoothed particle hydrodynamics with
// self-gravity, worked out beforehand. Lengths are in radii of the Earth, masses in Earths and G is 1, so a unit of
// time is 806.8 s and a unit of speed 7.905 km/s.
//
//   ./impact <particles> <mass of the small one> <angle in degrees> <speed over escape speed> <hours> <prefix> [out of 1]
//
// Writes prefix-NNN.bin for each kept moment: a header, then for each particle place, speed, density, heat and temperature.
// Equation of state: Tillotson, with iron after Benz and others (1989) and dunite after Marinova and others (2011).
#include <algorithm>
#include <chrono>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <numeric>
#include <omp.h>
#include <string>
#include <vector>
using std::vector;

static const double RE = 6.371e6, ME = 5.972e24, GN = 6.6743e-11;
static const double UT = std::sqrt(RE * RE * RE / (GN * ME)), UV = RE / UT, UU = UV * UV, UD = ME / (RE * RE * RE), UP = UD * UU;
static const double PI = 3.14159265358979;

struct Rock { double r0, a, b, A, B, E0, Eiv, Ecv, al, be, cv; };
static const Rock IRON = {7800, 0.5, 1.5, 1.28e11, 1.05e11, 9.5e6, 2.4e6, 8.67e6, 5, 5, 450};
static const Rock DUNITE = {3500, 0.5, 1.4, 1.31e11, 0.49e11, 5.5e8, 4.5e6, 1.5e7, 5, 5, 1000};

static double pressureSI(const Rock &m, double r, double u) {
  double eta = r / m.r0, mu = eta - 1, w = 1 + u / (m.E0 * eta * eta);
  auto cold = [&] { return (m.a + m.b / w) * r * u + m.A * mu + (eta > 1 ? m.B * mu * mu : m.B * mu * mu * 0); };
  auto hot = [&] { double k = 1 / eta - 1; return m.a * r * u + (m.b * r * u / w + m.A * mu * std::exp(-m.be * k)) * std::exp(-m.al * k * k); };
  double p; if (eta >= 1 || u < m.Eiv) p = cold(); else if (u > m.Ecv) p = hot(); else p = (hot() * (u - m.Eiv) + cold() * (m.Ecv - u)) / (m.Ecv - m.Eiv);
  if (eta < 0.98 && p < 0) p = 0;       // melt and rubble do not hold together when pulled
  return std::max(p, -1e8);
}
// Everything is looked up from tables, even in log density and log heat, so that a better equation of state can take its place.
struct Table {
  static const int NR = 360, NU = 360; double lr0 = std::log(1e-3), lr1 = std::log(3e4), lu0 = std::log(1e4), lu1 = std::log(1e9); vector<float> p, c; vector<double> cold; Rock m;
  void make(const Rock &k) {
    m = k; p.resize(NR * NU); c.resize(NR * NU); cold.assign(NR, 0);
    for (int i = 0; i < NR; i++) for (int j = 0; j < NU; j++) {
      double r = std::exp(lr0 + (lr1 - lr0) * i / (NR - 1)), u = std::exp(lu0 + (lu1 - lu0) * j / (NU - 1)), P = pressureSI(m, r, u), d = r * 1e-3, e = u * 1e-3;
      double pr = (pressureSI(m, r + d, u) - pressureSI(m, r - d, u)) / (2 * d), pu = (pressureSI(m, r, u + e) - pressureSI(m, r, u - e)) / (2 * e);
      p[i * NU + j] = P / UP; c[i * NU + j] = std::sqrt(std::max(pr + P / (r * r) * pu, 0.02 * m.A / m.r0 * std::min(1.0, r / m.r0) + 0.1 * u)) / UV;
    }
    // heat along the cold curve, taken off before the rest is read as temperature
    double r = m.r0, u = 0; vector<std::pair<double, double>> q{{r, 0}}; while (r < 3e4) { double d = r * 1e-3; u += pressureSI(m, r, u) / (r * r) * d; r += d; q.push_back({r, u}); }
    for (int i = 0; i < NR; i++) { double x = std::exp(lr0 + (lr1 - lr0) * i / (NR - 1)); if (x > m.r0) { auto it = std::lower_bound(q.begin(), q.end(), std::make_pair(x, 0.0)); cold[i] = it == q.end() ? q.back().second : it->second; } }
  }
  inline void at(float rho, float u, float &P, float &C) const {
    float x = (std::log(rho * UD) - lr0) / (lr1 - lr0) * (NR - 1), y = (std::log(std::max((double)u * UU, 1.01e4)) - lu0) / (lu1 - lu0) * (NU - 1);
    x = std::min(std::max(x, 0.f), NR - 1.001f); y = std::min(std::max(y, 0.f), NU - 1.001f); int i = x, j = y; x -= i; y -= j; const float *a = &p[i * NU + j], *b = &c[i * NU + j];
    P = (a[0] * (1 - y) + a[1] * y) * (1 - x) + (a[NU] * (1 - y) + a[NU + 1] * y) * x; C = (b[0] * (1 - y) + b[1] * y) * (1 - x) + (b[NU] * (1 - y) + b[NU + 1] * y) * x;
    if (rho * UD < 1.1e-3) P = 0.5 * rho * u;
  }
  double temperature(double rho, double u) const { double x = std::min(std::max((std::log(rho * UD) - lr0) / (lr1 - lr0) * (NR - 1), 0.0), NR - 1.001); int i = x; x -= i; double c0 = cold[i] * (1 - x) + cold[i + 1] * x; return std::max((u * UU - c0) / m.cv, 50.0); }
};
static Table T[2];                                                  // 0 iron, 1 rock

// ---- particles, kept in the order of a space-filling tree ----
struct P3 { vector<float> x, y, z, vx, vy, vz, m, u, h, rho, P, c, ax, ay, az, du, bal; vector<int> kind, id; };
static P3 p; static int N;
static void sizeAll(P3 &q, int n) { for (auto *v : {&q.x, &q.y, &q.z, &q.vx, &q.vy, &q.vz, &q.m, &q.u, &q.h, &q.rho, &q.P, &q.c, &q.ax, &q.ay, &q.az, &q.du, &q.bal}) v->assign(n, 0); q.kind.assign(n, 0); q.id.assign(n, 0); }

struct Node { float lo[3], hi[3], cx, cy, cz, m, q[6], r2, hmax; int a, b, l, r; };    // l is -1 for a leaf
static vector<Node> tree; static vector<int> leaves; static const int LEAF = 24;
static int build(vector<int> &o, int a, int b) {                      // halves at the median of the longest side; serial for the top, tasks below
  int me; 
#pragma omp critical(grow)
  { me = tree.size(); tree.emplace_back(); }
  Node n; n.a = a; n.b = b; n.l = n.r = -1; for (int k = 0; k < 3; k++) { n.lo[k] = 1e30f; n.hi[k] = -1e30f; }
  for (int i = a; i < b; i++) { int j = o[i]; float q[3] = {p.x[j], p.y[j], p.z[j]}; for (int k = 0; k < 3; k++) { n.lo[k] = std::min(n.lo[k], q[k]); n.hi[k] = std::max(n.hi[k], q[k]); } }
  if (b - a > LEAF) {
    int k = 0; for (int i = 1; i < 3; i++) if (n.hi[i] - n.lo[i] > n.hi[k] - n.lo[k]) k = i; const vector<float> &c = k == 0 ? p.x : k == 1 ? p.y : p.z;
    int mid = a + ((b - a + 1) / 2 + LEAF - 1) / LEAF * LEAF; if (mid >= b) mid = (a + b) / 2; std::nth_element(o.begin() + a, o.begin() + mid, o.begin() + b, [&](int i, int j) { return c[i] < c[j]; });
    int l, r;
#pragma omp task shared(l, o) if (b - a > 4000)
    l = build(o, a, mid);
    r = build(o, mid, b);
#pragma omp taskwait
    n.l = l; n.r = r;
  }
#pragma omp critical(grow)
  tree[me] = n;
  return me;
}
static void moments(int i) {
  Node &n = tree[i]; double m = 0, c[3] = {0, 0, 0}, q[6] = {0}; n.hmax = 0;
  if (n.l < 0) { for (int j = n.a; j < n.b; j++) { m += p.m[j]; c[0] += p.m[j] * p.x[j]; c[1] += p.m[j] * p.y[j]; c[2] += p.m[j] * p.z[j]; n.hmax = std::max(n.hmax, p.h[j]); } }
  else {
#pragma omp task if (n.b - n.a > 8000)
    moments(n.l);
    moments(n.r);
#pragma omp taskwait
    for (int k : {n.l, n.r}) { const Node &s = tree[k]; m += s.m; c[0] += s.m * s.cx; c[1] += s.m * s.cy; c[2] += s.m * s.cz; n.hmax = std::max(n.hmax, s.hmax); } }
  for (double &x : c) x /= m; n.m = m; n.cx = c[0]; n.cy = c[1]; n.cz = c[2];
  auto add = [&](double w, double x, double y, double z) { double r = x * x + y * y + z * z; q[0] += w * (3 * x * x - r); q[1] += w * 3 * x * y; q[2] += w * 3 * x * z; q[3] += w * (3 * y * y - r); q[4] += w * 3 * y * z; q[5] += w * (3 * z * z - r); };
  if (n.l < 0) for (int j = n.a; j < n.b; j++) add(p.m[j], p.x[j] - c[0], p.y[j] - c[1], p.z[j] - c[2]);
  else for (int k : {n.l, n.r}) { const Node &s = tree[k]; add(s.m, s.cx - c[0], s.cy - c[1], s.cz - c[2]); for (int e = 0; e < 6; e++) q[e] += s.q[e]; }
  for (int e = 0; e < 6; e++) n.q[e] = q[e];
  double r2 = 0; for (int k = 0; k < 3; k++) { double d = std::max(std::fabs(n.hi[k] - c[k]), std::fabs(c[k] - n.lo[k])); r2 += d * d; } n.r2 = r2;
}
static void sortTree() {
  static vector<int> o; o.resize(N); std::iota(o.begin(), o.end(), 0); tree.clear(); tree.reserve(N / 4 + 1000);
#pragma omp parallel
#pragma omp single
  build(o, 0, N);
  static vector<float> t; auto move = [&](vector<float> &v) { t.resize(N);
#pragma omp parallel for
    for (int i = 0; i < N; i++) t[i] = v[o[i]]; v.swap(t); };
  for (auto *v : {&p.x, &p.y, &p.z, &p.vx, &p.vy, &p.vz, &p.m, &p.u, &p.h, &p.rho, &p.P, &p.c, &p.ax, &p.ay, &p.az, &p.du, &p.bal}) move(*v);
  vector<int> k(N), d(N); for (int i = 0; i < N; i++) { k[i] = p.kind[o[i]]; d[i] = p.id[o[i]]; } p.kind.swap(k); p.id.swap(d);
#pragma omp parallel
#pragma omp single
  moments(0);
  leaves.clear(); for (int i = 0; i < (int)tree.size(); i++) if (tree[i].l < 0) leaves.push_back(i);
}

// Wendland C2 in three dimensions, reaching to 2h
static const float KN = 21.0f / (16.0f * (float)PI); static const float NEAR = 1.30f, THETA2 = 0.55f * 0.55f;
struct List { vector<float> x, y, z, vx, vy, vz, m, h, rho, P, c, b; int n = 0; void clear() { n = 0; for (auto *v : {&x, &y, &z, &vx, &vy, &vz, &m, &h, &rho, &P, &c, &b}) v->clear(); } };
static void around(const Node &g, float reach, bool both, List &L, bool full) {      // everything within reach of a leaf
  int st[128], s = 0; st[s++] = 0; L.clear();
  while (s) { const Node &n = tree[st[--s]]; float w = both ? std::max(reach, 2 * n.hmax) : reach, d2 = 0; for (int k = 0; k < 3; k++) { float d = std::max(0.f, std::max(n.lo[k] - g.hi[k], g.lo[k] - n.hi[k])); d2 += d * d; } if (d2 > w * w) continue;
    if (n.l >= 0) { st[s++] = n.l; st[s++] = n.r; continue; }
    for (int j = n.a; j < n.b; j++) { L.x.push_back(p.x[j]); L.y.push_back(p.y[j]); L.z.push_back(p.z[j]); L.m.push_back(p.m[j]); L.vx.push_back(p.vx[j]); L.vy.push_back(p.vy[j]); L.vz.push_back(p.vz[j]); if (full) { L.h.push_back(p.h[j]); L.rho.push_back(p.rho[j]); L.P.push_back(p.P[j]); L.c.push_back(p.c[j]); L.b.push_back(p.bal[j]); } } }
  L.n = L.x.size();
}
static void density() {
#pragma omp parallel
  { List L;
#pragma omp for schedule(dynamic, 16)
    for (size_t q = 0; q < leaves.size(); q++) { const Node &g = tree[leaves[q]]; float hm = 0; for (int i = g.a; i < g.b; i++) hm = std::max(hm, p.h[i]); hm *= 1.25f; around(g, 2 * hm, false, L, false);
      for (int i = g.a; i < g.b; i++) { float h = p.h[i], rho = 0, div = 0, cx = 0, cy = 0, cz = 0;
        for (int it = 0; it < 6; it++) {
          float ih = 1 / h, s = 0, dv = 0, wx = 0, wy = 0, wz = 0, X = p.x[i], Y = p.y[i], Z = p.z[i], A = p.vx[i], B = p.vy[i], C = p.vz[i];
#pragma omp simd reduction(+ : s, dv, wx, wy, wz)
          for (int j = 0; j < L.n; j++) { float dx = X - L.x[j], dy = Y - L.y[j], dz = Z - L.z[j], r = std::sqrt(dx * dx + dy * dy + dz * dz), k = r * ih, t = std::max(0.f, 1 - 0.5f * k), t3 = t * t * t; s += L.m[j] * t3 * t * (2 * k + 1);
            float dw = -5 * t3 * L.m[j], ax = A - L.vx[j], ay = B - L.vy[j], az = C - L.vz[j]; dv += dw * (ax * dx + ay * dy + az * dz); wx += dw * (ay * dz - az * dy); wy += dw * (az * dx - ax * dz); wz += dw * (ax * dy - ay * dx); }
          rho = s * KN * ih * ih * ih; float n5 = KN * ih * ih * ih * ih * ih / rho; div = -dv * n5; cx = wx * n5; cy = wy * n5; cz = wz * n5;
          float want = std::min(NEAR * std::cbrt(p.m[i] / rho), 0.6f), next = std::min(std::max(0.5f * (h + want), 0.8f * h), 1.25f * h); if (std::fabs(want - h) < 0.01f * h || it == 5) break; if (next > hm) { next = hm; if (h >= hm) break; } h = next; }
        p.h[i] = h; p.rho[i] = rho; T[p.kind[i]].at(rho, p.u[i], p.P[i], p.c[i]); float cu = std::sqrt(cx * cx + cy * cy + cz * cz); p.bal[i] = std::fabs(div) / (std::fabs(div) + cu + 1e-4f * p.c[i] / h); }
    }
  }
  for (int i : leaves) { float m = 0; for (int j = tree[i].a; j < tree[i].b; j++) m = std::max(m, p.h[j]); tree[i].hmax = m; }
  for (int i = (int)tree.size() - 1; i >= 0; i--) if (tree[i].l >= 0) tree[i].hmax = std::max(tree[tree[i].l].hmax, tree[tree[i].r].hmax);
}
static vector<float> deep;                              // how deep each particle lies in the pull of all the others, to check that energy is kept
static double forces() {
  deep.assign(N, 0);
  double fastest = 1e30;
#pragma omp parallel reduction(min : fastest)
  { List L; vector<float> gx, gy, gz, gm, fx, fy, fz, fm, q0, q1, q2, q3, q4, q5; vector<int> st(4096);
#pragma omp for schedule(dynamic, 8)
    for (size_t q = 0; q < leaves.size(); q++) { const Node &g = tree[leaves[q]];
      for (auto *v : {&gx, &gy, &gz, &gm, &fx, &fy, &fz, &fm, &q0, &q1, &q2, &q3, &q4, &q5}) v->clear();
      int s = 0; st[s++] = 0;
      while (s) { const Node &n = tree[st[--s]]; float d2 = 0; const float c[3] = {n.cx, n.cy, n.cz}; for (int k = 0; k < 3; k++) { float d = std::max(0.f, std::max(c[k] - g.hi[k], g.lo[k] - c[k])); d2 += d * d; }
        if (n.r2 < THETA2 * d2) { fx.push_back(n.cx); fy.push_back(n.cy); fz.push_back(n.cz); fm.push_back(n.m); q0.push_back(n.q[0]); q1.push_back(n.q[1]); q2.push_back(n.q[2]); q3.push_back(n.q[3]); q4.push_back(n.q[4]); q5.push_back(n.q[5]); }
        else if (n.l >= 0) { st[s++] = n.l; st[s++] = n.r; } else for (int j = n.a; j < n.b; j++) { gx.push_back(p.x[j]); gy.push_back(p.y[j]); gz.push_back(p.z[j]); gm.push_back(p.m[j]); } }
      around(g, 2 * g.hmax, true, L, true); int n1 = gx.size(), n2 = fx.size();
      for (int i = g.a; i < g.b; i++) { float X = p.x[i], Y = p.y[i], Z = p.z[i], ax = 0, ay = 0, az = 0, e2 = 0.25f * p.h[i] * p.h[i], well = -p.m[i] / std::sqrt(e2);
#pragma omp simd reduction(+ : ax, ay, az, well)
        for (int j = 0; j < n1; j++) { float dx = gx[j] - X, dy = gy[j] - Y, dz = gz[j] - Z, r2 = dx * dx + dy * dy + dz * dz + e2, k = gm[j] / (r2 * std::sqrt(r2)); ax += dx * k; ay += dy * k; az += dz * k; well += k * r2; }
#pragma omp simd reduction(+ : ax, ay, az, well)
        for (int j = 0; j < n2; j++) { float dx = fx[j] - X, dy = fy[j] - Y, dz = fz[j] - Z, r2 = dx * dx + dy * dy + dz * dz + 1e-12f, i1 = 1 / std::sqrt(r2), i2 = i1 * i1, i5 = i2 * i2 * i1; float a = q0[j] * dx + q1[j] * dy + q2[j] * dz, b = q1[j] * dx + q3[j] * dy + q4[j] * dz, c = q2[j] * dx + q4[j] * dy + q5[j] * dz; float t = 2.5f * (a * dx + b * dy + c * dz) * i5 * i2 + fm[j] * i2 * i1; ax += dx * t - a * i5; ay += dy * t - b * i5; az += dz * t - c * i5; well += fm[j] * i1 + 0.5f * (a * dx + b * dy + c * dz) * i5; }
        deep[i] = well;
        float hi = p.h[i], ih = 1 / hi, ri = p.rho[i], Pi = p.P[i] / (ri * ri), ci = p.c[i], bi = p.bal[i], A = p.vx[i], B = p.vy[i], C = p.vz[i], du = 0, sx = 0, sy = 0, sz = 0, vs = ci;
        float n5 = -5 * KN * ih * ih * ih * ih * ih;
#pragma omp simd reduction(+ : sx, sy, sz, du) reduction(max : vs)
        for (int j = 0; j < L.n; j++) { float dx = X - L.x[j], dy = Y - L.y[j], dz = Z - L.z[j], r2 = dx * dx + dy * dy + dz * dz, r = std::sqrt(r2); float jh = 1 / L.h[j], ti = std::max(0.f, 1 - 0.5f * r * ih), tj = std::max(0.f, 1 - 0.5f * r * jh); float wi = n5 * ti * ti * ti, wj = -5 * KN * jh * jh * jh * jh * jh * tj * tj * tj, on = (wi + wj) < 0 ? 1.f : 0.f;
          float ux = A - L.vx[j], uy = B - L.vy[j], uz = C - L.vz[j], vr = ux * dx + uy * dy + uz * dz, w = std::min(vr, 0.f) / (r + 0.01f * hi), sig = ci + L.c[j] - 3 * w, vis = -0.75f * sig * w * (bi + L.b[j]) * 0.5f / (0.5f * (ri + L.rho[j])), Pj = L.P[j] / (L.rho[j] * L.rho[j]);
          float f = L.m[j] * (Pi * wi + Pj * wj + vis * 0.5f * (wi + wj)); sx -= f * dx; sy -= f * dy; sz -= f * dz; du += L.m[j] * (Pi * wi + 0.25f * vis * (wi + wj)) * vr; vs = std::max(vs, on * sig); }
        p.ax[i] = ax + sx; p.ay[i] = ay + sy; p.az[i] = az + sz; p.du[i] = du; double a2 = p.ax[i] * p.ax[i] + p.ay[i] * p.ay[i] + p.az[i] * p.az[i]; fastest = std::min(fastest, (double)std::min(0.5f * hi / vs, 0.3f * std::sqrt(hi / (float)std::sqrt(a2 + 1e-12)))); }
    }
  }
  return fastest;
}
static double evaluate(bool sort) { if (sort) sortTree(); else {
#pragma omp parallel
#pragma omp single
    moments(0); } density(); return forces(); }

// ---- a world at rest: iron inside rock, held up by its own pressure, with the heat of an adiabat ----
struct World { vector<double> r, m, rho, u; double R; };
static World settle(double mass, double iron, double Tface) {
  World w; const int n = 4000; double mc = mass * iron, R = std::pow(mass, 0.27);
  vector<double> m(n), rho(n), u(n), r(n), P(n); for (int i = 0; i < n; i++) { m[i] = mass * (i + 0.5) / n; rho[i] = (m[i] < mc ? 11000 : 4500) / UD; }
  auto P_ = [](const Rock &k, double ro, double uu) { return pressureSI(k, ro * UD, uu * UU) / UP; };
  for (int it = 0; it < 400; it++) {
    double v = 0, dm = mass / n; for (int i = 0; i < n; i++) { double dv = dm / rho[i]; r[i] = std::cbrt(3 / (4 * PI) * (v + 0.5 * dv)); v += dv; } R = std::cbrt(3 / (4 * PI) * v);
    double q = 0; for (int i = n - 1; i >= 0; i--) { double g = m[i] / (4 * PI * std::pow(r[i], 4)) * dm; P[i] = q + 0.5 * g; q += g; }
    double uf = 0, last = 0; bool rock = true; for (int i = n - 1; i >= 0; i--) { const Rock &k = m[i] < mc ? IRON : DUNITE;
      if (i == n - 1) { uf = k.cv * Tface / UU; last = k.r0 / UD; } if (rock && m[i] < mc) { rock = false; double Tc = std::max((uf * UU - T[1].cold[0]) / DUNITE.cv, 100.0); uf = IRON.cv * std::min(Tc, 4500.0) * 1.1 / UU + (rho[i] * UD > IRON.r0 ? 0.6e6 : 0) / UU; last = rho[i]; }
      double lo = 0.6 * k.r0 / UD, hi = 6 * k.r0 / UD, ud = uf; for (int b = 0; b < 50; b++) { double c = 0.5 * (lo + hi); ud = uf + std::max(0.0, P[i] / (c * c)) * (c - last); (P_(k, c, ud) < P[i] ? lo : hi) = c; }
      double c = 0.5 * (lo + hi); u[i] = ud; uf = ud; last = c; rho[i] = 0.6 * rho[i] + 0.4 * c; }
  }
  w.r = r; w.m = m; w.rho = rho; w.u = u; w.R = R; return w;
}
static void place(const World &w, double iron, int n, double mp, double X, double Y, double VX, double VY, int first, P3 &q) {
  double mass = w.m.back() + w.m[0], done = 0; int k = 0; unsigned s = 1234 + first; auto rnd = [&] { s = s * 1664525u + 1013904223u; return s / 4294967296.0; };
  auto find = [&](double m) { return std::min<int>(w.m.size() - 1, std::lower_bound(w.m.begin(), w.m.end(), m) - w.m.begin()); };
  auto radius = [&](double m) { int i = find(m); double m0 = i ? w.m[i - 1] : 0, v0 = i ? std::pow(w.r[i - 1], 3) : 0; return std::cbrt(v0 + (std::pow(w.r[i], 3) - v0) * std::clamp((m - m0) / (w.m[i] - m0), 0.0, 1.0)); };
  auto within = [&](double r) { int i = std::min<int>(w.r.size() - 1, std::lower_bound(w.r.begin(), w.r.end(), r) - w.r.begin()); double m0 = i ? w.m[i - 1] : 0, v0 = i ? std::pow(w.r[i - 1], 3) : 0; return m0 + (w.m[i] - m0) * std::clamp((r * r * r - v0) / (std::pow(w.r[i], 3) - v0), 0.0, 1.0); };
  while (k < n) {                                                    // shells as thick as the particles are apart
    int i = find(done * mp); double sp = std::cbrt(mp / w.rho[i]); double r0 = done == 0 ? 0 : radius(done * mp), rm = r0;
    int c = std::max(1, (int)std::lround((within(r0 + sp) - done * mp) / mp)); c = std::min(c, n - k); if (n - k - c < 0.6 * c) c = n - k; int h = find((done + 0.5 * c) * mp); rm = c == 1 && k == 0 ? 0 : radius((done + 0.5 * c) * mp); double a = rnd() * 2 * PI, b = std::acos(2 * rnd() - 1), t0 = rnd() * 2 * PI;
    for (int e = 0; e < c; e++, k++) { double z = 1 - (2 * e + 1.0) / c, f = e * PI * (3 - std::sqrt(5.0)) + t0, ro = std::sqrt(1 - z * z); if (c == 1) ro = z = 0; double x = ro * std::cos(f), y = ro * std::sin(f), y2 = y * std::cos(b) - z * std::sin(b), z2 = y * std::sin(b) + z * std::cos(b), x2 = x * std::cos(a) - y2 * std::sin(a), y3 = x * std::sin(a) + y2 * std::cos(a); int d = first + k; q.x[d] = X + rm * x2; q.y[d] = Y + rm * y3; q.z[d] = rm * z2; q.vx[d] = VX; q.vy[d] = VY; q.m[d] = mp; q.u[d] = w.u[h]; q.rho[d] = w.rho[h]; q.h[d] = NEAR * std::cbrt(mp / w.rho[h]); q.kind[d] = (done + 0.5 * c) * mp < iron * mass ? 0 : 1; q.id[d] = d; }
    done += c;
  }
}
static void write(const char *pre, int k, double hours) {
  char f[400]; std::snprintf(f, 400, "%s-%03d.bin", pre, k); FILE *o = std::fopen(f, "wb"); int hd[2] = {N, 10}; float t = hours; fwrite(hd, 4, 2, o); fwrite(&t, 4, 1, o); vector<int> at(N); for (int i = 0; i < N; i++) at[p.id[i]] = i; vector<float> r(10 * N);
  for (int d = 0; d < N; d++) { int i = at[d]; float *w = &r[10 * d]; w[0] = p.x[i]; w[1] = p.y[i]; w[2] = p.z[i]; w[3] = p.vx[i]; w[4] = p.vy[i]; w[5] = p.vz[i]; w[6] = p.rho[i] * UD; w[7] = p.u[i] * UU; w[8] = T[p.kind[i]].temperature(p.rho[i], p.u[i]); w[9] = p.kind[i] + (d >= N ? 0 : 0); } fwrite(r.data(), 4, r.size(), o); std::fclose(o);
}
static void sums(double *E) { double k = 0, u = 0, L = 0, px = 0, py = 0, g = 0; for (int i = 0; i < N; i++) { double m = p.m[i]; k += 0.5 * m * (p.vx[i] * p.vx[i] + p.vy[i] * p.vy[i] + p.vz[i] * p.vz[i]); u += m * p.u[i]; g -= 0.5 * m * deep[i]; L += m * (p.x[i] * p.vy[i] - p.y[i] * p.vx[i]); px += m * p.vx[i]; py += m * p.vy[i]; } E[0] = k; E[1] = u; E[2] = L; E[3] = px; E[4] = py; E[5] = k + u + g; }

int main(int argc, char **argv) {
  int n = atoi(argv[1]); double small = atof(argv[2]), angle = atof(argv[3]) * PI / 180, fast = atof(argv[4]), hours = atof(argv[5]); const char *pre = argv[6]; double total = argc > 7 ? atof(argv[7]) : 1.02;
  T[0].make(IRON); T[1].make(DUNITE); const double fe = 0.30; double big = total - small, mp = total / n; int n2 = std::lround(small / mp), n1 = n - n2; N = n;
  World A = settle(big, fe, 2000), B = settle(small, fe, 2000); std::printf("big: %.3f Earths, radius %.3f, middle %.0f kg/m3; small: %.3f, radius %.3f, middle %.0f\n", big, A.R, A.rho[0] * UD, small, B.R, B.rho[0] * UD); std::fflush(stdout);
  sizeAll(p, N); const double apart = 40; place(A, fe, n1, mp, 0, 0, 0, 0, 0, p); place(B, fe, n2, mp, apart, 0, 0, 0, n1, p);
  auto clock = [] { return std::chrono::duration<double>(std::chrono::steady_clock::now().time_since_epoch()).count(); }; double w0 = clock();
  // let the shells find their rest, one far from the other, with the heat held to the adiabat
  double dt = evaluate(true), t = 0; int step = 0; vector<float> u0(N); for (int i = 0; i < N; i++) u0[p.id[i]] = p.u[i]; const double rest = 2.5 * 3600 / UT;
  for (; t < rest; step++) { dt = std::min(dt, 0.02); float k = std::exp(-dt * (t < 0.6 * rest ? 2.0 : 0.6));
#pragma omp parallel for
    for (int i = 0; i < N; i++) { p.vx[i] = (p.vx[i] + p.ax[i] * dt) * k; p.vy[i] = (p.vy[i] + p.ay[i] * dt) * k; p.vz[i] = (p.vz[i] + p.az[i] * dt) * k; p.x[i] += p.vx[i] * dt; p.y[i] += p.vy[i] * dt; p.z[i] += p.vz[i] * dt; p.u[i] = std::max(1e-4f, p.u[i] + (float)(p.du[i] * dt)); }
    t += dt; dt = evaluate(step % 4 == 0); if (step % 100 == 0) { double v = 0; for (int i = 0; i < N; i++) v = std::max(v, (double)std::hypot(p.vx[i], p.vy[i], p.vz[i])); std::printf("rest %.2f h  dt %.1f s  fastest %.3f km/s  %.0f s\n", t * UT / 3600, dt * UT, v * UV / 1000, clock() - w0); std::fflush(stdout); } }
  // set them on their way: a fall that touches at the given angle and speed
  double c1[6] = {0}, c2[6] = {0}, m1 = 0, m2 = 0; auto one = [&](int i) { return p.id[i] < n1; }; for (int i = 0; i < N; i++) { double *c = one(i) ? c1 : c2; (one(i) ? m1 : m2) += p.m[i]; c[0] += p.m[i] * p.x[i]; c[1] += p.m[i] * p.y[i]; c[2] += p.m[i] * p.z[i]; c[3] += p.m[i] * p.vx[i]; c[4] += p.m[i] * p.vy[i]; c[5] += p.m[i] * p.vz[i]; } for (int k = 0; k < 6; k++) { c1[k] /= m1; c2[k] /= m2; }
  double M = m1 + m2, touch = A.R + B.R, v = fast * std::sqrt(2 * M / touch), x = touch * std::cos(angle), y = touch * std::sin(angle), vx = -v, vy = 0; double back = 0; while (std::hypot(x, y) < 5.0) { double d = 2e-4, r3 = std::pow(x * x + y * y, 1.5); vx += M * x / r3 * d; vy += M * y / r3 * d; x -= vx * d; y -= vy * d; back += d; }
  for (int i = 0; i < N; i++) { bool a = one(i); double *c = a ? c1 : c2, f = a ? -m2 / M : m1 / M; p.x[i] += f * x - c[0]; p.y[i] += f * y - c[1]; p.z[i] -= c[2]; p.vx[i] += f * vx - c[3]; p.vy[i] += f * vy - c[4]; p.vz[i] -= c[5]; }
  std::printf("they touch after %.2f h at %.2f km/s\n", back * UT / 3600, v * UV / 1000);
  vector<double> keep; for (double h = 0; h <= hours + 1e-9;) { keep.push_back(h); double s = h - back * UT / 3600; h += s < -0.25 ? 0.1 : s < 1 ? 0.04 : s < 4 ? 0.1 : s < 10 ? 0.25 : 0.5; }
  t = 0; dt = evaluate(true); double E[6]; sums(E); double e0 = E[5], l0 = E[2]; size_t k = 0; step = 0; const double end = hours * 3600 / UT;
  while (true) {
    if (k < keep.size() && t >= keep[k] * 3600 / UT - 1e-9) { write(pre, k, t * UT / 3600); k++; if (k == keep.size()) break; }
    double d = std::min(dt, keep[k] * 3600 / UT - t); d = std::max(d, 1e-6);
#pragma omp parallel for
    for (int i = 0; i < N; i++) { float g = 0.5 * d; p.vx[i] += p.ax[i] * g; p.vy[i] += p.ay[i] * g; p.vz[i] += p.az[i] * g; p.u[i] = std::max(1e-4f, p.u[i] + p.du[i] * g); p.x[i] += p.vx[i] * d; p.y[i] += p.vy[i] * d; p.z[i] += p.vz[i] * d; }
    dt = evaluate(true);
#pragma omp parallel for
    for (int i = 0; i < N; i++) { float g = 0.5 * d; p.vx[i] += p.ax[i] * g; p.vy[i] += p.ay[i] * g; p.vz[i] += p.az[i] * g; p.u[i] = std::max(1e-4f, p.u[i] + p.du[i] * g); }
    t += d; step++; if (step % 100 == 0) { sums(E); std::printf("%.2f h  step %d  dt %.1f s  moving %.4f  heat %.4f  spin %.4f (%.4f)  all energy %.4f (%.4f)  %.0f s\n", t * UT / 3600, step, dt * UT, E[0], E[1], E[2], l0, E[5], e0, clock() - w0); std::fflush(stdout); } if (t > end * 1.01) break;
  }
}

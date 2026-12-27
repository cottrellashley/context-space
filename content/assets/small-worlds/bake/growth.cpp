// How small worlds between the Sun and Jupiter ran into one another until a few were left.
//
// Every body pulls on every other. Between pulls each goes along its own Kepler ellipse, so the step can be a good part of a month
// (Wisdom and Holman 1991, in the heliocentric form of Duncan, Levison and Lee 1998). Bodies that come close to one another are
// taken aside and followed with short steps until they part or touch (after Chambers 1999). Two that touch become one.
//
// g++ -O3 -march=native -mprefer-vector-width=512 -ffast-math -fopenmp-simd -o growth growth.cpp
// ./growth <seed> <bodies> <inner au> <outer au> <mass in Earths> <million years> <step in days> <output prefix>
#include <immintrin.h>
#include <cstdio>
#include <cstdlib>
#include <cmath>
#include <vector>
#include <random>
#include <algorithm>
#include <string>
using std::vector;
const int MOST = 128;
const double GM = 2.9591220828559e-4;                  // the Sun, au^3 / day^2
const double EARTH = 3.0034896e-6, AU = 1.495978707e13; // in Suns; in centimetres
#define EACH _Pragma("omp simd") for (int i = 0; i < n; i++)
struct alignas(64) Set { double x[MOST], y[MOST], z[MOST], u[MOST], v[MOST], w[MOST], m[MOST], R[MOST], H[MOST], I[MOST]; int id[MOST]; int n = 0; };

// Along the ellipse for a time dt, in universal variables. The step is short against the orbit, so the series are short too.
template <int TURNS> static void along(double* __restrict x, double* __restrict y, double* __restrict z, double* __restrict u, double* __restrict v, double* __restrict w, int n, double dt) {
  EACH {
    double r = sqrt(x[i] * x[i] + y[i] * y[i] + z[i] * z[i]), vv = u[i] * u[i] + v[i] * v[i] + w[i] * w[i], rv = x[i] * u[i] + y[i] * v[i] + z[i] * w[i], a = 2 * GM / r - vv;
    double p = dt / r, e = rv / r, s = p * (1 - 0.5 * p * e + p * p * (0.5 * e * e - (GM - a * r) / (6 * r) * 1.0)), G1 = 0, G2 = 0, G3 = 0, q = r;      // the first terms of the series, then Newton
    for (int k = 0; k < TURNS; k++) {
      double Z = a * s * s;
      double c3 = (1 - Z / 20 * (1 - Z / 42 * (1 - Z / 72 * (1 - Z / 110 * (1 - Z / 156 * (1 - Z / 210 * (1 - Z / 272 * (1 - Z / 342)))))))) / 6;
      double c2 = (1 - Z / 12 * (1 - Z / 30 * (1 - Z / 56 * (1 - Z / 90 * (1 - Z / 132 * (1 - Z / 182 * (1 - Z / 240 * (1 - Z / 306)))))))) / 2;
      G3 = c3 * s * s * s; G2 = c2 * s * s; G1 = s - a * G3; double G0 = 1 - a * G2;
      double f = r * G1 + rv * G2 + GM * G3 - dt; q = r * G0 + rv * G1 + GM * G2; s -= k < TURNS - 1 ? f / q : 0.0;
    }
    double f = 1 - GM / r * G2, g = dt - GM * G3, fd = -GM / (q * r) * G1, gd = 1 - GM / q * G2;
    double X = f * x[i] + g * u[i], Y = f * y[i] + g * v[i], Zz = f * z[i] + g * w[i], U = fd * x[i] + gd * u[i], V = fd * y[i] + gd * v[i], Wv = fd * z[i] + gd * w[i];
    x[i] = X; y[i] = Y; z[i] = Zz; u[i] = U; v[i] = V; w[i] = Wv;
  }
}
static inline double share(double q) { q = std::min(1.0, std::max(0.0, (q - 0.1) / 0.9)); return q * q * q * (10 - q * (15 - 6 * q)); }      // how much of a pull is left to the long step

struct Run {
  Set s; double t = 0, dt; FILE *hits = nullptr; bool changed = true;
  alignas(64) double ax[MOST], ay[MOST], az[MOST]; vector<std::pair<int, int>> close, may;
  void sizes() { for (int i = 0; i < s.n; i++) { double a = sqrt(s.x[i] * s.x[i] + s.y[i] * s.y[i] + s.z[i] * s.z[i]); s.H[i] = std::max(3.0 * std::min(a, 6.0) * cbrt(s.m[i] / 3), 0.4 * sqrt(GM / std::max(a, 0.3)) * dt); s.I[i] = 1 / s.H[i]; } }
  void pull() {                                         // the far part of every pull; pairs that may be close within the next step are noted
    int n = s.n; may.clear(); const __m512d c0 = _mm512_set1_pd(0.1 / 0.9), c1 = _mm512_set1_pd(1 / 0.9), one = _mm512_set1_pd(1), zero = _mm512_setzero_pd(), half = _mm512_set1_pd(0.5), th = _mm512_set1_pd(1.5), wide = _mm512_set1_pd(1 / 5.3), c6 = _mm512_set1_pd(6), c15 = _mm512_set1_pd(15), c10 = _mm512_set1_pd(10), G = _mm512_set1_pd(GM);
    for (int j = 0; j < n; j++) {
      __m512d X = _mm512_set1_pd(s.x[j]), Y = _mm512_set1_pd(s.y[j]), Z = _mm512_set1_pd(s.z[j]), I = _mm512_set1_pd(s.I[j]), sx = zero, sy = zero, sz = zero;
      for (int i = 0; i < n; i += 8) {
        __mmask8 on = n - i >= 8 ? 255 : (1 << (n - i)) - 1; if (j >= i && j < i + 8) on &= ~(1 << (j - i));
        __m512d dx = _mm512_sub_pd(_mm512_load_pd(s.x + i), X), dy = _mm512_sub_pd(_mm512_load_pd(s.y + i), Y), dz = _mm512_sub_pd(_mm512_load_pd(s.z + i), Z), r2 = _mm512_mask_mov_pd(one, on, _mm512_fmadd_pd(dx, dx, _mm512_fmadd_pd(dy, dy, _mm512_mul_pd(dz, dz))));
        __m512d k = _mm512_rsqrt14_pd(r2), h2 = _mm512_mul_pd(r2, half); k = _mm512_mul_pd(k, _mm512_fnmadd_pd(_mm512_mul_pd(k, k), h2, th)); k = _mm512_mul_pd(k, _mm512_fnmadd_pd(_mm512_mul_pd(k, k), h2, th));
        __m512d ih = _mm512_min_pd(I, _mm512_load_pd(s.I + i)), rh = _mm512_mul_pd(_mm512_mul_pd(r2, k), ih), q = _mm512_min_pd(one, _mm512_max_pd(zero, _mm512_fmsub_pd(rh, c1, c0)));
        __m512d f = _mm512_mul_pd(_mm512_mul_pd(q, _mm512_mul_pd(q, q)), _mm512_fnmadd_pd(q, _mm512_fnmadd_pd(q, c6, c15), c10)), g = _mm512_maskz_mul_pd(on, _mm512_mul_pd(G, _mm512_load_pd(s.m + i)), _mm512_mul_pd(f, _mm512_mul_pd(k, _mm512_mul_pd(k, k))));
        sx = _mm512_fmadd_pd(g, dx, sx); sy = _mm512_fmadd_pd(g, dy, sy); sz = _mm512_fmadd_pd(g, dz, sz);
        __mmask8 near_ = _mm512_mask_cmp_pd_mask(on, _mm512_mul_pd(_mm512_mul_pd(r2, wide), _mm512_mul_pd(ih, ih)), one, _CMP_LT_OQ); while (near_) { int b = __builtin_ctz(near_); near_ &= near_ - 1; if (i + b > j) may.push_back({j, i + b}); }
      }
      ax[j] = _mm512_reduce_add_pd(sx); ay[j] = _mm512_reduce_add_pd(sy); az[j] = _mm512_reduce_add_pd(sz);
    }
  }
  void look() {                                         // which of those will be close
    close.clear();
    for (auto [j, i] : may) {
      double dx = s.x[i] - s.x[j], dy = s.y[i] - s.y[j], dz = s.z[i] - s.z[j], du = s.u[i] - s.u[j], dv = s.v[i] - s.v[j], dw = s.w[i] - s.w[j], k = std::min(dt, std::max(0.0, -(dx * du + dy * dv + dz * dw) / (du * du + dv * dv + dw * dw + 1e-30))), h = std::max(s.H[i], s.H[j]);
      dx += k * du; dy += k * dv; dz += k * dw; if (dx * dx + dy * dy + dz * dz < 1.1 * h * h) close.push_back({j, i});
    }
  }
  void kick(double h) { int n = s.n; EACH { s.u[i] += h * ax[i]; s.v[i] += h * ay[i]; s.w[i] += h * az[i]; } }
  void jump(double h) { double a = 0, b = 0, c = 0; for (int i = 0; i < s.n; i++) { a += s.m[i] * s.u[i]; b += s.m[i] * s.v[i]; c += s.m[i] * s.w[i]; } int n = s.n; EACH { s.x[i] += h * a; s.y[i] += h * b; s.z[i] += h * c; } }
  void drift() {
    if (close.empty()) { along<4>(s.x, s.y, s.z, s.u, s.v, s.w, s.n, dt); return; }
    static Set c; int at[MOST]; std::fill(at, at + s.n, -1); c.n = 0; vector<int> back; double worst = 0;
    auto put = [&](int i) { if (at[i] < 0) { at[i] = c.n; back.push_back(i); int k = c.n++; c.x[k] = s.x[i]; c.y[k] = s.y[i]; c.z[k] = s.z[i]; c.u[k] = s.u[i]; c.v[k] = s.v[i]; c.w[k] = s.w[i]; c.m[k] = s.m[i]; c.R[k] = s.R[i]; c.H[k] = s.H[i]; } return at[i]; };
    struct Pair { int a, b; double h; }; static vector<Pair> P; P.clear();
    for (auto [i, j] : close) {
      double dx = s.x[i] - s.x[j], dy = s.y[i] - s.y[j], dz = s.z[i] - s.z[j], du = s.u[i] - s.u[j], dv = s.v[i] - s.v[j], dw = s.w[i] - s.w[j], vv = du * du + dv * dv + dw * dw, k = std::min(dt, std::max(0.0, -(dx * du + dy * dv + dz * dw) / std::max(vv, 1e-30)));
      dx += k * du; dy += k * dv; dz += k * dw; double d = std::max(sqrt(dx * dx + dy * dy + dz * dz), s.R[i] + s.R[j]), g = GM * (s.m[i] + s.m[j]); vv += 2 * g / d; worst = std::max(worst, sqrt(vv) * dt / d); P.push_back({put(i), put(j), std::max(s.H[i], s.H[j])});
    }
    along<4>(s.x, s.y, s.z, s.u, s.v, s.w, s.n, dt);
    int many = std::min(4000, (int)ceil(2 + 8 * worst)); busy++; subs += many; double h = dt / many; static bool gone[MOST]; std::fill(gone, gone + c.n, false);
    auto pairs = [&](double k) { for (auto& p : P) { if (gone[p.a] || gone[p.b]) continue; double dx = c.x[p.b] - c.x[p.a], dy = c.y[p.b] - c.y[p.a], dz = c.z[p.b] - c.z[p.a], r2 = dx * dx + dy * dy + dz * dz, r = sqrt(r2), g = k * GM / (r2 * r) * (1 - share(r / p.h));
      c.u[p.a] += g * c.m[p.b] * dx; c.v[p.a] += g * c.m[p.b] * dy; c.w[p.a] += g * c.m[p.b] * dz; c.u[p.b] -= g * c.m[p.a] * dx; c.v[p.b] -= g * c.m[p.a] * dy; c.w[p.b] -= g * c.m[p.a] * dz; } };
    pairs(h / 2);
    for (int q = 0; q < many; q++) {
      along<3>(c.x, c.y, c.z, c.u, c.v, c.w, c.n, h);
      for (auto& p : P) if (!gone[p.a] && !gone[p.b]) {
        double dx = c.x[p.b] - c.x[p.a], dy = c.y[p.b] - c.y[p.a], dz = c.z[p.b] - c.z[p.a], du = c.u[p.b] - c.u[p.a], dv = c.v[p.b] - c.v[p.a], dw = c.w[p.b] - c.w[p.a], vv = du * du + dv * dv + dw * dw, k = std::max(-h, std::min(0.0, -(dx * du + dy * dv + dz * dw) / vv)), ex = dx + k * du, ey = dy + k * dv, ez = dz + k * dw, R = c.R[p.a] + c.R[p.b];
        if (ex * ex + ey * ey + ez * ez < R * R) {
          int big = c.m[p.a] >= c.m[p.b] ? p.a : p.b, small = big == p.a ? p.b : p.a, I = back[big], J = back[small]; double M = c.m[big] + c.m[small], b = sqrt(std::max(0.0, ex * ex + ey * ey + ez * ez)) / R, ve = sqrt(2 * GM * M / R);
          fprintf(hits, "%.6f %d %d %.5f %.5f %.3f %.3f %.5f %.5f %.5f\n", (t + (q + 1) * h) / 365.25e6, s.id[I], s.id[J], c.m[big] / EARTH, c.m[small] / EARTH, asin(std::min(1.0, b)) * 57.2958, sqrt(vv) / ve, c.x[big], c.y[big], c.z[big]); fflush(hits);
          auto mean = [&](double* a) { a[big] = (a[big] * c.m[big] + a[small] * c.m[small]) / M; }; mean(c.x); mean(c.y); mean(c.z); mean(c.u); mean(c.v); mean(c.w); c.m[big] = M; c.R[big] = cbrt(pow(c.R[big], 3) + pow(c.R[small], 3)); gone[small] = true; changed = true;
        }
      }
      pairs(q == many - 1 ? h / 2 : h);
    }
    for (int k = 0; k < c.n; k++) { int i = back[k]; s.x[i] = c.x[k]; s.y[i] = c.y[k]; s.z[i] = c.z[k]; s.u[i] = c.u[k]; s.v[i] = c.v[k]; s.w[i] = c.w[k]; s.m[i] = gone[k] ? 0 : c.m[k]; s.R[i] = c.R[k]; }
    if (changed) tidy();
  }
  void drop(int i) { int l = --s.n; for (double* a : {s.x, s.y, s.z, s.u, s.v, s.w, s.m, s.R, s.H, s.I}) a[i] = a[l]; s.id[i] = s.id[l]; }
  void tidy() { for (int i = s.n - 1; i >= 0; i--) if (s.m[i] <= 0) drop(i); }
  void edges() { for (int i = s.n - 1; i >= 0; i--) { double r2 = s.x[i] * s.x[i] + s.y[i] * s.y[i] + s.z[i] * s.z[i]; if (r2 < 0.01 || r2 > 1600) { fprintf(hits, "%.6f %d %d 0 %.5f 0 0 0 0 0\n", t / 365.25e6, r2 < 1 ? -1 : -2, s.id[i], s.m[i] / EARTH); fflush(hits); drop(i); changed = true; } } }
  bool ready = false; long busy = 0, subs = 0;
  void step() { if (!ready) { pull(); kick(dt / 2); ready = true; } jump(dt / 2); look(); changed = false; drift(); if (changed) sizes(); jump(dt / 2); pull(); kick(dt); t += dt; }      // two half pulls that follow one another are one
  void rest() { if (ready) { kick(-dt / 2); ready = false; } }
  double energy() { double e = 0, a = 0, b = 0, c = 0; for (int i = 0; i < s.n; i++) { e += s.m[i] * (0.5 * (s.u[i] * s.u[i] + s.v[i] * s.v[i] + s.w[i] * s.w[i]) - GM / sqrt(s.x[i] * s.x[i] + s.y[i] * s.y[i] + s.z[i] * s.z[i])); a += s.m[i] * s.u[i]; b += s.m[i] * s.v[i]; c += s.m[i] * s.w[i]; for (int j = 0; j < i; j++) e -= GM * s.m[i] * s.m[j] / sqrt(pow(s.x[i] - s.x[j], 2) + pow(s.y[i] - s.y[j], 2) + pow(s.z[i] - s.z[j], 2)); } return e + 0.5 * (a * a + b * b + c * c); }
};
static void add(Set& s, double a, double e, double inc, double node, double peri, double M, double m, double rho, int id) {
  double E = M; for (int k = 0; k < 30; k++) E -= (E - e * sin(E) - M) / (1 - e * cos(E)); double b = a * sqrt(1 - e * e), X = a * (cos(E) - e), Y = b * sin(E), nn = sqrt(GM / (a * a * a)), r = a * (1 - e * cos(E)), U = -a * a * nn / r * sin(E), V = a * b * nn / r * cos(E);
  double cw = cos(peri), sw = sin(peri), cn = cos(node), sn = sin(node), ci = cos(inc), si = sin(inc); int i = s.n++; auto put = [&](double p, double q, double& x, double& y, double& z) { double c = cw * p - sw * q, d = sw * p + cw * q; x = cn * c - sn * ci * d; y = sn * c + cn * ci * d; z = si * d; };
  put(X, Y, s.x[i], s.y[i], s.z[i]); put(U, V, s.u[i], s.v[i], s.w[i]); s.m[i] = m * EARTH; s.R[i] = cbrt(3 * m * 5.972e27 / (4 * M_PI * rho)) / AU; s.id[i] = id;
}
int main(int c, char** a) {
  if (c < 9) return 1; int seed = atoi(a[1]), n = atoi(a[2]); double in = atof(a[3]), out = atof(a[4]), mass = atof(a[5]), end = atof(a[6]) * 365.25e6, start = 5e6 * 365.25; std::string pre = a[8]; std::mt19937_64 g(seed); std::uniform_real_distribution<double> U(0, 1);
  Run r; r.dt = atof(a[7]); r.t = start; r.hits = fopen((pre + ".hits").c_str(), "w"); FILE* f = fopen((pre + ".paths").c_str(), "wb");
  add(r.s, 5.4, 0.01, 0.005, 0.3, 1.0, 2.0, 317.8, 1.33, 1000); add(r.s, 9.6, 0.01, 0.010, 2.3, 0.2, 4.0, 95.2, 0.69, 1001);
  for (int i = 0; i < n; i++) { double k = (i + U(g)) / n, A = pow(pow(in, 0.5) + k * (pow(out, 0.5) - pow(in, 0.5)), 2); add(r.s, A, 0.02 * U(g), 0.01 * U(g), 2 * M_PI * U(g), 2 * M_PI * U(g), 2 * M_PI * U(g), mass / n * (0.6 + 0.8 * U(g)), 3.0, i); }
  r.sizes(); double E0 = r.energy(), every = 2e4 * 365.25, next = r.t, say = r.t; long k = 0;
  while (r.t < end) {
    if (r.t >= next) { r.rest(); next += every; float h[2] = {(float)(r.t / 365.25e6), (float)r.s.n}; fwrite(h, 4, 2, f); double px = 0, py = 0, pz = 0; for (int i = 0; i < r.s.n; i++) { px += r.s.m[i] * r.s.u[i]; py += r.s.m[i] * r.s.v[i]; pz += r.s.m[i] * r.s.w[i]; }
      for (int i = 0; i < r.s.n; i++) { float q[8] = {(float)r.s.id[i], (float)(r.s.m[i] / EARTH), (float)r.s.x[i], (float)r.s.y[i], (float)r.s.z[i], (float)(r.s.u[i] + px), (float)(r.s.v[i] + py), (float)(r.s.w[i] + pz)}; fwrite(q, 4, 8, f); } r.edges(); r.sizes(); }
    if (r.t >= say) { r.rest(); say += 1e6 * 365.25; printf("%.1f Myr  %d bodies  energy %+.2e  %ld steps, close in %.0f%%, %.1f short steps each\n", r.t / 365.25e6, r.s.n, r.energy() / E0 - 1, k, 100.0 * r.busy / std::max(k, 1L), double(r.subs) / std::max(r.busy, 1L)); fflush(stdout); fflush(f); }
    r.step(); k++;
  }
  printf("%ld steps, close in %.0f%%, %.1f short steps each, energy %+.2e\n", k, 100.0 * r.busy / k, double(r.subs) / std::max(r.busy, 1L), (r.rest(), r.energy()) / E0 - 1); fclose(f); fclose(r.hits);
}

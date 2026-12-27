// The ground of the Moon on a row of dates, from the list of its craters.
//
// Craters are laid down one after another, oldest first, each over what was there. Lava comes up in its turn and fills what lies
// lower. The shape of a crater is the same as in the shaders: depth and height after Pike 1977.
//
// Between two dates each place turns from the old ground to the new at its own moment: that of the last blow which changed it, or of
// the lava which covered it. So every crater appears on its own day, and nothing fades in.
//
// g++ -O3 -march=native -ffast-math -fopenmp -o ground ground.cpp
// ./ground <list> <columns> <output folder> <date> <date> ...      dates in billions of years ago, the oldest first
//
// It writes three nets for each date, along longitude and latitude, from the north and from 180 degrees west:
//   height-N.raw  16 bits, half metres above a ball of 1737.4 km
//   lava-N.raw    8 bits, how much of the ground lava covers, 0 to 250
//   turn-N.raw    8 bits, how far along between the last date and this one the place turned, 0 to 250. 0 where nothing changed
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <string>
#include <vector>
using std::vector;
const float MOON = 1737.4f, PI = 3.14159265f;
struct Blow { float x, y, z, wide, seed, kind, ring, age; };
struct Shape { float height, takes; };
static float clamp(float v, float a, float b) { return std::min(b, std::max(a, v)); }
static float smooth(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
static float mix(float a, float b, float t) { return a + (b - a) * t; }
// The edge is never a true round.
static float edge(float a, float seed, float much) {
  return 1 + much * (0.5f * sinf(a * 2 + seed * 1.7f) + 0.4f * sinf(a * 3 + seed * 2.9f) + 0.35f * sinf(a * 5 + seed * 4.1f) + 0.25f * sinf(a * 8 + seed * 0.7f) + 0.18f * sinf(a * 13 + seed * 3.3f));
}
// At r times its own radius from the middle: the height in kilometres, and how far it takes the place of the ground that was there.
static Shape crater(float r, float a, float D, float seed, bool basin, float inner) {
  float bowl = smooth(12, 9, D), deep = mix(std::min(1.044f * powf(D, 0.301f), 5.6f), 0.196f * powf(D, 1.01f), bowl), high = mix(std::min(0.236f * powf(D, 0.399f), 2.4f), 0.036f * powf(D, 1.014f), bowl), flat = mix(clamp(0.187f * powf(D, 0.249f), 0.25f, 0.80f), 0.02f, bowl);
  if (r < 1) {
    float s = smooth(flat, 1, r), h = -(deep - high) + deep * powf(s, mix(1.5f, 1.2f, bowl)) + 0.10f * (1 - bowl) * deep * sinf(s * 12) * s * (1 - s);      // a wall that has slid down in steps
    if (D < 150) { float p = r / 0.16f; h += 0.30f * deep * expf(-p * p) * smooth(20, 60, D); }                                                              // a peak in the middle
    else { float p = (r - (inner > 0 ? inner : 0.5f) * edge(a, seed + 9, 0.06f)) / 0.055f; h += 0.34f * deep * expf(-p * p) * (0.6f + 0.4f * sinf(a * 7 + seed)); }      // or a ring of them
    return {h, mix(0.93f, 1, smooth(1, 0.8f, r))};
  }
  float rays = 0.75f + 0.25f * sinf(a * 11 + seed * 5 + 3 * r), far = mix(1, rays, smooth(1, 1.4f, r)), h = high * powf(r, -3) * far;
  if (basin) { float p = (r - 1.45f) / 0.07f; h += 0.22f * high * expf(-p * p); }
  return {h, smooth(1.9f, 1, r) * 0.93f * mix(1, rays, smooth(1, 1.5f, r))};
}
int main(int n, char** a) {
  if (n < 6) { fprintf(stderr, "ground <list> <columns> <output folder> <date> <date> ...\n"); return 1; }
  vector<Blow> all; { FILE* f = fopen(a[1], "rb"); if (!f) { perror(a[1]); return 1; } Blow b; while (fread(&b, sizeof b, 1, f) == 1) all.push_back(b); fclose(f); }
  const int W = atoi(a[2]), H = W / 2; const std::string out = a[3]; vector<float> dates; for (int i = 4; i < n; i++) dates.push_back(atof(a[i]));
  vector<float> rock(size_t(W) * H), lava(size_t(W) * H, -6), up(H * 2), round_(W * 2); vector<uint8_t> turn(size_t(W) * H), cover(size_t(W) * H); vector<int16_t> told(size_t(W) * H);
  for (int j = 0; j < H; j++) { float b = PI * (0.5f - (j + 0.5f) / H); up[j * 2] = cosf(b); up[j * 2 + 1] = sinf(b); }
  for (int i = 0; i < W; i++) { float l = 2 * PI * ((i + 0.5f) / W - 0.5f); round_[i * 2] = cosf(l); round_[i * 2 + 1] = sinf(l); }
  auto write = [&](const char* name, size_t k, const void* p, size_t size) { FILE* f = fopen((out + "/" + name + "-" + std::to_string(k) + ".raw").c_str(), "wb"); fwrite(p, size, size_t(W) * H, f); fclose(f); };
  size_t at = 0;
  for (size_t k = 0; k < dates.size(); k++) {
    std::fill(turn.begin(), turn.end(), 0); const float from = k ? dates[k - 1] : 5, to = dates[k]; size_t first = at;
    for (; at < all.size() && all[at].age >= to; at++) {
      const Blow b = all[at]; const bool plain = b.kind == 2, basin = b.kind == 1; const float D = b.wide, reach = std::min(D * 0.5f / MOON * (plain ? 1.5f : 1.9f) * 1.12f, 1.4f), big = D > 250 ? 0.05f : 0.035f, near = cosf(reach);
      const uint8_t moment = uint8_t(clamp(1 + 249 * (from - b.age) / (from - to), 1, 250));
      // the ways east and north from the middle, as the shaders have them
      float tx, ty, tz; if (fabsf(b.z) > 0.9f) { tx = 0; ty = -b.z; tz = b.y; } else { tx = -b.y; ty = b.x; tz = 0; } float tl = sqrtf(tx * tx + ty * ty + tz * tz); tx /= tl; ty /= tl; tz /= tl;
      const float sx = b.y * tz - b.z * ty, sy = b.z * tx - b.x * tz, sz = b.x * ty - b.y * tx, lat = asinf(clamp(b.z, -1, 1)), lon = atan2f(b.y, b.x);
      const int j0 = std::max(0, int((0.5f - (lat + reach) / PI) * H) - 1), j1 = std::min(H - 1, int((0.5f - (lat - reach) / PI) * H) + 1);
#pragma omp parallel for schedule(dynamic, 16)
      for (int j = j0; j <= j1; j++) {
        // how far to go east and west on this row
        const float c = up[j * 2] * cosf(lat), q = c > 1e-6f ? (near - up[j * 2 + 1] * sinf(lat)) / c : -1; if (q > 1) continue; const float half = q < -1 ? PI : acosf(q); const int m = std::min(W / 2, int(half / (2 * PI) * W) + 2), mid = int((lon / (2 * PI) + 0.5f) * W);
        for (int d = -m; d < m; d++) {
          const int i = ((mid + d) % W + W) % W; const float x = up[j * 2] * round_[i * 2], y = up[j * 2] * round_[i * 2 + 1], z = up[j * 2 + 1], along = x * b.x + y * b.y + z * b.z; if (along < near) continue;
          const float e = x * tx + y * ty + z * tz, g = x * sx + y * sy + z * sz, far = atan2f(sqrtf(e * e + g * g), along) * MOON, angle = atan2f(g, e); const size_t p = size_t(j) * W + i;
          if (plain) { const float r = far / (D * 0.5f * edge(angle, b.seed, 0.07f)), level = (6.6f + 1.4f * b.ring) * (1 - smooth(0.70f, 1.45f, r)) - 6; if (level > lava[p]) { if (level > rock[p] + 0.02f) turn[p] = moment; lava[p] = level; } continue; }
          const float r = far / (D * 0.5f * edge(angle, b.seed, big)); if (r > 1.9f) continue; const Shape s = crater(r, angle, D, b.seed, basin, b.ring); const float was = std::max(rock[p], lava[p]);
          rock[p] = mix(rock[p], s.height, s.takes) ; lava[p] = mix(lava[p], -6, s.takes); const float is = std::max(rock[p], lava[p]); if (r < 1.03f || fabsf(is - was) > 0.12f) turn[p] = moment;
        }
      }
    }
#pragma omp parallel for
    for (size_t p = 0; p < rock.size(); p++) { told[p] = int16_t(lrintf(clamp(std::max(rock[p], lava[p]) * 2000, -32000, 32000))); cover[p] = uint8_t(250 * smooth(-0.02f, 0.06f, lava[p] - rock[p])); }
    write("height", k, told.data(), 2); write("lava", k, cover.data(), 1); write("turn", k, turn.data(), 1); size_t changed = 0; for (uint8_t t : turn) changed += t > 0;
    printf("%.3f billion years ago: %zu more, %.0f%% of the ground is new\n", to, at - first, 100.0 * changed / turn.size()); fflush(stdout);
  }
}

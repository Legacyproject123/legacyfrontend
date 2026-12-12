// The picture OrbField draws, worked out per pixel on the graphics chip.
// Light enters each glass orb, bends, crosses it, bends again on the way out and
// lands on the backdrop, so what you see inside is the real scene upside down.

export const ORB_COUNT = 7;

export const VERTEX = `
attribute vec2 position;
void main() { gl_Position = vec4(position, 0.0, 1.0); }
`;

export const FRAGMENT = `
precision highp float;

const int N = ${ORB_COUNT};
const float WALL = -1.15; // how far behind the orbs the backdrop sits

uniform vec2 uRes;
uniform float uTime;
uniform float uDark;
uniform vec4 uOrb[N];    // x, y, z, radius
uniform float uPearl[N]; // 1 = solid pearl, 0 = glass

// a rounded studio light, seen in direction d
float lightBox(vec3 d, vec3 at, vec2 size, float soft) {
  vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), at));
  vec3 up = cross(at, side);
  float front = step(0.0, dot(d, at));
  vec2 q = abs(vec2(dot(d, side), dot(d, up))) - size;
  float dist = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
  return front * smoothstep(soft, -soft, dist);
}

vec3 studio(vec3 d) {
  vec3 top = mix(vec3(0.97, 0.86, 1.0), vec3(0.50, 0.32, 0.62), uDark);
  vec3 low = mix(vec3(0.52, 0.26, 0.66), vec3(0.08, 0.03, 0.12), uDark);
  vec3 c = mix(low, top, smoothstep(-0.9, 0.9, d.y));
  c += vec3(1.0, 0.97, 1.0) * 2.6 * lightBox(d, normalize(vec3(-0.55, 0.72, 0.55)), vec2(0.20, 0.27), 0.035);
  c += vec3(1.0, 0.80, 0.92) * 1.3 * lightBox(d, normalize(vec3(0.92, 0.12, 0.30)), vec2(0.06, 0.48), 0.05);
  c += vec3(1.0, 0.62, 0.46) * 0.55 * pow(max(-d.y, 0.0), 2.5);
  return c;
}

// the wall behind: the logo's orchid, a pool of light, and one soft sweeping arc
vec3 wall(vec2 p) {
  float aspect = uRes.x / uRes.y;
  vec3 a = mix(vec3(0.800, 0.530, 0.885), vec3(0.330, 0.180, 0.405), uDark);
  vec3 b = mix(vec3(0.905, 0.715, 0.950), vec3(0.500, 0.290, 0.590), uDark);
  vec3 c = mix(a, b, smoothstep(-1.1, 1.3, p.x / aspect * 0.9 + p.y * 0.55));

  vec2 q = p - vec2(aspect * 0.52, -0.05);
  float ring = abs(length(q * vec2(1.0, 0.86)) - 0.98);
  float open = smoothstep(0.85, -0.3, q.x / (length(q) + 0.001));
  c += mix(vec3(0.15, 0.17, 0.12), vec3(0.15, 0.10, 0.17), uDark) * smoothstep(0.24, 0.0, ring) * open;
  return c;
}

// shadows and the bright spots glass focuses onto the wall
vec3 litWall(vec2 p) {
  vec3 c = wall(p);
  for (int i = 0; i < N; i++) {
    vec4 s = uOrb[i];
    vec2 q = p - s.xy - vec2(0.20, -0.30) * (0.35 + s.w);
    float d = length(q) / s.w;
    float shade = smoothstep(1.55, 0.25, d);
    c *= 1.0 - shade * mix(0.30, 0.42, uDark) * mix(0.75, 1.0, uPearl[i]);
    float focus = exp(-d * d * 7.0) * (1.0 - uPearl[i]);
    c += vec3(1.0, 0.86, 0.96) * focus * mix(0.42, 0.34, uDark);
  }
  return c;
}

vec3 film(float facing, float shift) {
  return 0.5 + 0.5 * cos(6.2832 * (vec3(0.0, 0.33, 0.67) + (1.0 - facing) * 1.35 + shift));
}

// where a ray ends up on the wall after crossing the orb
vec2 throughGlass(vec3 hit, vec3 n, vec4 s, float ior) {
  vec3 inside = refract(vec3(0.0, 0.0, -1.0), n, 1.0 / ior);
  vec3 leave = hit + inside * (-2.0 * dot(inside, n) * s.w);
  vec3 m = (leave - s.xyz) / s.w;
  vec3 outside = refract(inside, -m, ior);
  if (dot(outside, outside) < 0.01) outside = reflect(inside, -m);
  float far = (WALL - leave.z) / min(outside.z, -0.18);
  return leave.xy + outside.xy * far;
}

vec3 glass(vec3 hit, vec3 n, vec4 s) {
  float facing = n.z;
  // each colour bends a little differently, which fringes the edges
  vec3 seen = vec3(
    wall(throughGlass(hit, n, s, 1.36)).r,
    wall(throughGlass(hit, n, s, 1.39)).g,
    wall(throughGlass(hit, n, s, 1.42)).b
  );
  seen *= mix(vec3(0.90, 0.80, 0.95), vec3(1.06, 1.04, 1.06), facing);

  float fresnel = 0.045 + 0.955 * pow(1.0 - facing, 4.2);
  vec3 mirror = studio(reflect(vec3(0.0, 0.0, -1.0), n));
  vec3 c = mix(seen, min(mirror, vec3(1.5)), fresnel * 0.85);
  c += max(mirror - 1.15, 0.0) * 0.52; // the studio lights

  // a fainter second reflection from the inside of the far wall
  vec3 back = studio(reflect(vec3(0.0, 0.0, -1.0), normalize(vec3(-n.xy * 0.9, n.z))));
  c += max(back - 1.2, 0.0) * 0.13;

  c += (film(facing, uTime * 0.02) - 0.45) * pow(1.0 - facing, 1.8) * 0.36;
  return c;
}

vec3 pearl(vec3 n, vec4 s) {
  float facing = n.z;
  vec3 key = normalize(vec3(-0.55, 0.72, 0.55));
  float light = smoothstep(-0.55, 1.0, dot(n, key));
  vec3 shadow = mix(vec3(0.62, 0.37, 0.73), vec3(0.22, 0.11, 0.29), uDark);
  vec3 body = mix(vec3(1.0, 0.955, 0.985), vec3(0.83, 0.68, 0.89), uDark);
  vec3 c = mix(shadow, body, light);
  c += vec3(1.0, 0.60, 0.52) * 0.16 * pow(max(-n.y, 0.0), 1.6); // light bouncing up
  c += (film(facing, 0.12 + s.x * 0.05) - 0.5) * 0.11 * (0.35 + 0.65 * (1.0 - facing));

  vec3 mirror = studio(reflect(vec3(0.0, 0.0, -1.0), n));
  float fresnel = 0.05 + 0.6 * pow(1.0 - facing, 4.0);
  c = mix(c, min(mirror, vec3(1.3)), fresnel);
  c += max(mirror - 1.15, 0.0) * 0.30;
  return c;
}

float grain(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

void main() {
  vec2 p = (gl_FragCoord.xy * 2.0 - uRes) / uRes.y;
  float pixel = 2.0 / uRes.y;
  vec3 color = litWall(p);

  for (int i = 0; i < N; i++) {
    vec4 s = uOrb[i];
    vec2 q = p - s.xy;
    float d = length(q);
    if (d < s.w + pixel) {
      vec2 e = q / s.w;
      float z = sqrt(max(1.0 - dot(e, e), 0.0004));
      vec3 n = normalize(vec3(e, z));
      vec3 hit = s.xyz + n * s.w;
      vec3 c = uPearl[i] > 0.5 ? pearl(n, s) : glass(hit, n, s);
      color = mix(color, c, smoothstep(s.w + pixel * 0.75, s.w - pixel * 0.75, d));
    }
  }

  color += (grain(gl_FragCoord.xy) - 0.5) / 160.0; // hides banding in the soft gradients
  gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
}
`;

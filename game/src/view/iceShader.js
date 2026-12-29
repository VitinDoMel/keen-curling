import * as sheet from '../rules/sheet.js';
import { LANTERN_BANK, LANTERN_SPACING, LOWER_ROW_START, UPPER_ROW_START } from './lanterns.js';

const float = (value) => value.toFixed(4);

/** Paints lake ice, rings, snow banks and lantern light, and shows how keen every spot of ice is. */
export const ICE_FRAGMENT_SHADER = `#version 300 es
precision highp float;
uniform vec4 uView;      // ice x and y at the top left pixel, pixels per metre, screen height
uniform vec2 uOrigin;    // top left pixel of this view
uniform float uTime;
uniform float uRead;     // 1 when the player reads the ice: the lake goes dark, the keen lines burn
uniform float uLong;     // 1 for the long view of the whole sheet
uniform sampler2D uKeen; // r: how keen the ice is, g: where brushes have been
uniform sampler2D uNoise;
uniform sampler2D uLake;  // r: cracks deep in the lake ice, g: trapped bubbles
out vec4 colour;

const float HALF_WIDTH = ${float(sheet.HALF_WIDTH)};
const vec3 AMBER = vec3(1.0, 0.60, 0.12);
const vec3 LAMPLIGHT = vec3(1.0, 0.93, 0.66);

float grain(vec2 p) { return texture(uNoise, p).r; }
float soft(vec2 p) { return texture(uNoise, p).g; }

float lantern(vec2 p, float start, float side) {
  float k = floor((p.x - start) / ${float(LANTERN_SPACING)});
  float light = 0.0;
  for (float i = -1.0; i <= 2.0; i++) {
    float x = start + (k + i) * ${float(LANTERN_SPACING)};
    vec2 d = p - vec2(x, side * ${float(LANTERN_BANK)});
    float flicker = 0.94 + 0.06 * sin(uTime * 5.0 + (k + i) * 9.0) * sin(uTime * 3.1 + (k + i) * 4.0);
    light += flicker / (1.0 + dot(d, d) * 1.15);
  }
  return light;
}

float disc(float r, float radius, float edge) { return 1.0 - smoothstep(radius - edge, radius + edge, r); }
float line(float d, float half_, float edge) { return 1.0 - smoothstep(half_ - edge, half_ + edge, abs(d)); }

vec3 paintedIce(vec2 p, float edge, float lamps) {
  // Deep lake under clear ice: slow clouds of blue, white cracks, strings of trapped bubbles.
  float depth = soft(p * vec2(0.045, 0.06)) * 0.6 + soft(p * vec2(0.13, 0.17) + 0.3) * 0.4;
  vec3 ice = mix(vec3(0.58, 0.77, 0.92), vec3(0.82, 0.935, 0.99), smoothstep(0.25, 0.75, depth));
  vec2 lake = texture(uLake, (p - vec2(${float(sheet.SHEET_START)}, -HALF_WIDTH)) / vec2(${float(sheet.SHEET_LENGTH)}, 2.0 * HALF_WIDTH)).rg;
  ice += vec3(0.20, 0.17, 0.12) * lake.r + vec3(0.15, 0.13, 0.10) * lake.g;

  // Rings and lines are painted under the last flood, so the ice lies over them.
  float edgeLine = edge * 1.2;
  float r = length(p);
  float near = length(p - vec2(${float(sheet.NEAR_TEE)}, 0.0));
  r = min(r, near);
  vec3 white = vec3(0.95, 0.975, 1.0);
  vec3 outer = vec3(0.09, 0.43, 0.50);
  vec3 inner = vec3(0.84, 0.27, 0.24);
  float worn = 0.90 + 0.10 * soft(p * 0.31);
  ice = mix(ice, outer, disc(r, ${float(sheet.HOUSE_RADIUS)}, edge) * 0.86 * worn);
  ice = mix(ice, white, disc(r, ${float(sheet.EIGHT_FOOT)}, edge) * 0.94);
  ice = mix(ice, inner, disc(r, ${float(sheet.FOUR_FOOT)}, edge) * 0.88 * worn);
  ice = mix(ice, white, disc(r, ${float(sheet.BUTTON)}, edge) * 0.97);
  vec3 ink = vec3(0.13, 0.22, 0.36);
  float marks = line(p.y, 0.011, edgeLine) * 0.62;
  marks = max(marks, line(p.x, 0.012, edgeLine) * 0.7);
  marks = max(marks, line(p.x - ${float(sheet.NEAR_TEE)}, 0.012, edgeLine) * 0.7);
  marks = max(marks, line(p.x - ${float(sheet.BACK_LINE)}, 0.012, edgeLine) * 0.7);
  marks = max(marks, line(p.x - ${float(sheet.HACK)}, 0.05, edgeLine) * step(abs(p.y), 0.24));
  ice = mix(ice, ink, marks);
  float hog = max(line(p.x - ${float(sheet.FAR_HOG)}, 0.05, edgeLine), line(p.x - ${float(sheet.NEAR_HOG)}, 0.05, edgeLine));
  ice = mix(ice, vec3(0.80, 0.20, 0.20), hog * 0.88);
  return ice * (0.78 + 0.26 * min(1.2, lamps)) + vec3(0.22, 0.10, 0.0) * smoothstep(0.15, 1.0, lamps);
}

/** The idea of the game: pebble scatters the evening, polished ice mirrors the lanterns. */
vec3 rememberKeen(vec3 ice, vec2 p, vec2 at) {
  vec2 spot = texture(uKeen, at).rg;
  float keen = spot.r;
  float pebble = grain(p * vec2(1.9, 1.9)) * 0.6 + grain(p * vec2(3.7, 3.7) + 0.5) * 0.4;
  ice += (pebble - 0.5) * 0.13 * (1.0 - keen) * (1.0 - uLong);
  ice += vec3(0.75, 0.85, 1.0) * smoothstep(0.73, 0.86, pebble) * 0.30 * (1.0 - keen) * (1.0 - uLong);

  // The groove has a lit lip and a shaded one, which is what makes it read as glass and not paint.
  vec2 across = vec2(0.0, 0.012);
  float slope = textureLod(uKeen, at + across, 0.0).r - textureLod(uKeen, at - across, 0.0).r;
  float shine = smoothstep(0.03, 0.30, keen);
  float glass = smoothstep(0.22, 0.85, keen);
  // Reflections lie along the lane, long and thin, and slide slowly as the watcher breathes.
  float streak = soft(vec2(p.x * 0.035 + uTime * 0.004, p.y * 1.15)) * 0.6 + soft(vec2(p.x * 0.09 - uTime * 0.003, p.y * 2.3 + 0.4)) * 0.4;
  float lampNear = 0.5 + 0.5 * cos((p.x - ${float(UPPER_ROW_START)}) * 6.28318 / ${float(LANTERN_SPACING)});
  float weave = abs(fract(p.x * 5.5 + (p.y + 0.02) * 4.0 * sign(sin(p.x * 3.7))) - 0.5) * 2.0;
  float strokes = smoothstep(0.06, 0.35, spot.g) * smoothstep(0.62, 0.92, weave) * (1.0 - uLong);
  vec3 sky = mix(vec3(0.62, 0.86, 0.97), vec3(0.93, 0.98, 1.0), streak);
  vec3 gold = mix(vec3(1.0, 0.70, 0.18), vec3(1.0, 0.90, 0.56), smoothstep(0.40, 0.66, streak));
  float inner = smoothstep(0.17, 0.46, keen);
  ice = mix(ice, sky, shine * 0.85);
  ice = mix(ice, gold, inner * (0.80 + 0.18 * lampNear));
  ice = mix(ice, vec3(1.0, 0.99, 0.93), smoothstep(0.60, 0.95, keen) * smoothstep(0.42, 0.62, streak) * 0.9);
  ice -= vec3(0.30, 0.18, 0.06) * clamp(-slope * 2.6, 0.0, 0.7);
  ice += vec3(0.5, 0.6, 0.7) * clamp(slope * 2.0, 0.0, 0.5);
  ice = mix(ice, vec3(1.0), strokes * 0.38);
  return ice;
}

/** Reading the ice: everything but its memory goes dark, in steps like a chart of depths. */
vec3 chartOfKeen(vec3 seen, vec2 p, vec2 at, float edge) {
  float keen = texture(uKeen, at).r;
  vec3 dark = mix(vec3(0.03, 0.07, 0.17), vec3(0.10, 0.22, 0.40), dot(seen, vec3(0.33)));
  float r = min(length(p), length(p - vec2(${float(sheet.NEAR_TEE)}, 0.0)));
  float rings = max(line(r - ${float(sheet.HOUSE_RADIUS)}, 0.02, edge), line(r - ${float(sheet.EIGHT_FOOT)}, 0.014, edge));
  rings = max(rings, max(line(r - ${float(sheet.FOUR_FOOT)}, 0.014, edge), disc(r, ${float(sheet.BUTTON)}, edge) * 0.7));
  dark += vec3(0.05, 0.11, 0.17) * disc(r, ${float(sheet.HOUSE_RADIUS)}, edge);
  dark = mix(dark, vec3(0.52, 0.80, 0.98), rings * 0.8);
  float level = keen * 6.0;
  float contour = 1.0 - smoothstep(0.0, 1.3, abs(fract(level + 0.5) - 0.5) / max(fwidth(level), 0.0001));
  vec3 heat = mix(vec3(0.62, 0.15, 0.32), AMBER, smoothstep(0.05, 0.45, keen));
  heat = mix(heat, vec3(1.0, 0.97, 0.80), smoothstep(0.45, 0.95, keen));
  dark = mix(dark, heat, smoothstep(0.03, 0.16, keen) * 0.94);
  return dark + contour * vec3(0.22, 0.14, 0.05) * step(0.05, keen);
}

vec3 snowBank(vec2 p, float lamps) {
  float beyond = abs(p.y) - HALF_WIDTH;
  float drift = soft(p * 0.11) * 0.65 + soft(p * 0.33 + 0.2) * 0.35;
  float slope = soft(p * 0.11 + vec2(0.0, 0.012)) - soft(p * 0.11 - vec2(0.0, 0.012));
  vec3 snow = mix(vec3(0.20, 0.27, 0.47), vec3(0.42, 0.52, 0.74), drift);
  snow += slope * vec3(0.8, 0.7, 0.6);
  snow += (grain(p * 1.7) - 0.5) * 0.06;
  snow += vec3(1.05, 0.62, 0.27) * lamps * 0.95;
  snow *= mix(1.0, 0.62, smoothstep(0.5, 1.6, beyond));
  return snow;
}

void main() {
  vec2 pixel = vec2(gl_FragCoord.x, uView.w - gl_FragCoord.y) - uOrigin;
  vec2 p = uView.xy + pixel / uView.z;
  float edge = 0.75 / uView.z;
  float lamps = lantern(p, ${float(UPPER_ROW_START)}, -1.0) + lantern(p, ${float(LOWER_ROW_START)}, 1.0);
  float rim = max(abs(p.y) - HALF_WIDTH, max(p.x - ${float(sheet.SHEET_END)}, ${float(sheet.SHEET_START)} - p.x));
  vec2 at = vec2((p.x - ${float(sheet.SHEET_START)}) / ${float(sheet.SHEET_LENGTH)}, (p.y + HALF_WIDTH) / (2.0 * HALF_WIDTH));
  bool onSheet = rim < 0.0;

  vec3 seen;
  if (onSheet) {
    seen = paintedIce(p, edge, lamps);
    seen += vec3(1.0, 0.66, 0.30) * lamps * lamps * 0.05;
    seen = mix(rememberKeen(seen, p, at), chartOfKeen(seen, p, at, edge), uRead);
    seen *= 1.0 - 0.38 * smoothstep(-0.13, 0.0, rim);
  } else {
    seen = snowBank(p, lamps);
    // A low plank keeps the stones off the snow.
    float plank = smoothstep(0.085, 0.075, rim);
    float joint = smoothstep(0.012, 0.004, abs(fract(p.x / 2.3) - 0.5) * 2.3);
    vec3 wood = vec3(0.30, 0.19, 0.14) * (0.7 + 0.5 * soft(vec2(p.x * 0.4, p.y * 5.0))) * (1.0 - 0.5 * joint);
    wood += vec3(0.75, 0.42, 0.18) * lamps * 0.35;
    seen = mix(seen, wood, plank);
    seen *= 1.0 - 0.35 * smoothstep(0.22, 0.085, rim) * (1.0 - plank);
    seen *= mix(1.0, 0.45, uRead);
  }
  colour = vec4(seen, 1.0);
}`;

export const FULL_SCREEN_VERTEX_SHADER = `#version 300 es
void main() {
  vec2 corner = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}`;

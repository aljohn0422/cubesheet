const TURN = `
vec3 turn(vec4 q, vec3 v) {
    return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v);
}
`;

const CAMERA = `
const float cameraDistance = 11.0;
const float zoom = 3.35;
const float lift = 0.04;

vec4 project(vec3 world) {
    float depth = cameraDistance - world.z;
    float near = cameraDistance - 4.0;
    float far = cameraDistance + 4.0;
    return vec4(world.x * zoom, world.y * zoom + lift * depth, (depth * (far + near) - 2.0 * far * near) / (far - near), depth);
}
`;

const SHAPE = `
const vec3 SUN = vec3(-0.348, 0.735, 0.581);
const float SHADOW_REACH = 0.4;
uniform vec4 body;
uniform vec3 turnAxis;
uniform vec3 turnAngles;
uniform vec4 unturns[3];

vec3 toBody(vec3 v) {
    return turn(vec4(-body.xyz, body.w), v);
}

float shape(vec3 p) {
    vec3 halfSize = vec3(1.5) - abs(turnAxis);
    float best = 100.0;
    for (int i = 0; i < 3; i++) {
        vec3 q = turnAngles[i] == 0.0 ? p : turn(unturns[i], p);
        vec3 d = abs(q - turnAxis * (float(i) - 1.0)) - halfSize;
        best = min(best, length(max(d, 0.0)) + min(max(d.x, max(d.y, d.z)), 0.0));
    }
    return best;
}

bool mayBeShaded(vec3 from, vec3 direction, float angle) {
    vec3 halfSize = vec3(1.5 + SHADOW_REACH) - abs(turnAxis);
    for (int i = 0; i < 3; i++) {
        if (turnAngles[i] == angle) continue;
        vec3 start = turn(unturns[i], from) - turnAxis * (float(i) - 1.0);
        vec3 along = turn(unturns[i], direction);
        vec3 middle = -start / along;
        vec3 spread = halfSize / abs(along);
        vec3 enter = middle - spread;
        vec3 leave = middle + spread;
        if (max(max(enter.x, enter.y), max(enter.z, 0.0)) < min(leave.x, min(leave.y, leave.z))) return true;
    }
    return false;
}

float sunlight(vec3 from, vec3 direction, float sharpness) {
    float lit = 1.0;
    float at = 0.05;
    for (int i = 0; i < 18; i++) {
        float gap = shape(from + direction * at);
        lit = min(lit, sharpness * gap / at);
        at += clamp(gap, 0.05, 0.4);
        if (lit < 0.01 || at > 4.5) break;
    }
    lit = clamp(lit, 0.0, 1.0);
    return lit * lit * (3.0 - 2.0 * lit);
}
`;

export const VERTEX_SHADER = `#version 300 es
in vec3 position;
in vec3 normal;
uniform vec4 rotation;
uniform vec3 offset;
uniform float size;
out vec3 local;
out vec3 coatNormal;
out vec3 worldNormal;
out vec3 world;
flat out vec3 grainStart;
${TURN}
${CAMERA}
void main() {
    local = position;
    grainStart = offset * 7.3 + 20.0;
    world = turn(rotation, position * size + offset);
    worldNormal = turn(rotation, normal);
    coatNormal = turn(rotation, normal + position * 0.16);
    gl_Position = project(world);
}
`;

export const FRAGMENT_SHADER = `#version 300 es
precision highp float;
in vec3 local;
in vec3 coatNormal;
in vec3 worldNormal;
in vec3 world;
flat in vec3 grainStart;
uniform vec3 faceNormals[6];
uniform vec4 plastics[6];
uniform vec3 core;
uniform float turned;
out vec4 color;
${TURN}
${CAMERA}
${SHAPE}

float hash(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.x + p.y) * p.z);
}

float noise(vec3 p) {
    vec3 cell = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    vec4 near = vec4(hash(cell), hash(cell + vec3(1, 0, 0)), hash(cell + vec3(0, 1, 0)), hash(cell + vec3(1, 1, 0)));
    cell.z += 1.0;
    vec4 far = vec4(hash(cell), hash(cell + vec3(1, 0, 0)), hash(cell + vec3(0, 1, 0)), hash(cell + vec3(1, 1, 0)));
    vec4 mixed = mix(near, far, f.z);
    return mix(mix(mixed.x, mixed.y, f.x), mix(mixed.z, mixed.w, f.x), f.y);
}

float lamp(vec3 ray, vec3 direction, vec3 across, vec2 halfSize, float blur) {
    vec3 along = cross(direction, across);
    vec2 at = abs(vec2(dot(ray, across), dot(ray, along))) - halfSize;
    vec2 inside = 1.0 - smoothstep(vec2(-blur), vec2(blur), at);
    return inside.x * inside.y * step(0.0, dot(ray, direction));
}

float studio(vec3 ray, float rough) {
    float room = 0.10 + 0.22 * smoothstep(-0.2, 1.0, ray.y);
    float above = lamp(ray, normalize(vec3(-0.25, 0.93, -0.28)), vec3(0.966, 0.259, 0.0), vec2(0.30, 0.17), rough);
    float side = lamp(ray, normalize(vec3(-0.75, -0.25, 0.6)), vec3(0.625, 0.0, 0.781), vec2(0.07, 0.42), rough * 0.7);
    return room + 2.1 * above + 1.3 * side;
}

void main() {
    vec3 plastic = core;
    float nearest = -1.0;
    float second = -1.0;
    for (int i = 0; i < 6; i++) {
        float reach = dot(local, faceNormals[i]);
        if (plastics[i].a < 0.5) continue;
        if (reach > nearest) {
            second = nearest;
            nearest = reach;
            plastic = plastics[i].rgb;
        } else {
            second = max(second, reach);
        }
    }

    float width = max(fwidth(nearest - second), 0.002);
    float joint = nearest > -0.9 && second > -0.9 ? 1.0 - smoothstep(0.004, 0.004 + width * 1.5, nearest - second) : 0.0;
    float groove = nearest > -0.9 ? smoothstep(0.025, 0.15, 0.489 - nearest) : 0.0;

    vec3 n = normalize(worldNormal);
    vec3 eye = normalize(vec3(0.0, 0.0, cameraDistance) - world);
    vec3 fill = normalize(vec3(-0.1, 0.0, 1.0));

    vec3 at = toBody(world);
    vec3 bodyNormal = toBody(n);
    float open = clamp(shape(at + bodyNormal * 0.35) / 0.35, 0.0, 1.0);
    float dark = mix(0.35, 0.97, groove) * (1.0 - open);
    float facingSun = dot(n, SUN);
    float shade = 0.0;
    if (dot(abs(turnAngles), vec3(1.0)) > 0.01 && facingSun > 0.0) {
        vec3 from = at + bodyNormal * 0.03;
        vec3 toSun = toBody(SUN);
        if (mayBeShaded(from, toSun, turned)) shade = (1.0 - sunlight(from, toSun, 7.0)) * smoothstep(0.0, 0.25, facingSun);
    }

    vec3 grain = local * 34.0 + grainStart;
    float grainSize = max(length(dFdx(grain)), length(dFdy(grain)));
    float visible = 1.0 - smoothstep(0.35, 0.9, grainSize);
    vec3 bumps = vec3(noise(grain), noise(grain + 11.7), noise(grain + 27.1)) - 0.5;
    float patches = noise(local * 4.0 + grainStart);
    float rough = 0.09 + 0.09 * patches;

    vec3 base = pow(plastic, vec3(2.2));
    float light = 0.58 + 0.06 * n.y + 0.24 * max(facingSun, 0.0) * (1.0 - shade) + 0.34 * max(dot(n, fill), 0.0);
    vec3 lit = base * light * (1.0 - dark) * (1.0 - 0.34 * shade) * (1.0 - 0.3 * joint);
    vec3 coat = normalize(normalize(coatNormal) + bumps * 0.018 * visible);
    float facing = max(dot(coat, eye), 0.0);
    float mirror = 0.045 + 0.5 * pow(1.0 - facing, 5.0);
    float shine = mirror * studio(reflect(-eye, coat), rough) * (1.1 - 0.2 * patches) * (1.0 - groove) * mix(0.4, 1.0, open) * (1.0 - 0.5 * shade);
    lit = lit * (1.0 - 0.3 * pow(1.0 - facing, 3.0)) + shine;
    color = vec4(pow(min(lit, vec3(1.0)), vec3(1.0 / 2.2)), 1.0);
}
`;

export const GROUND_VERTEX_SHADER = `#version 300 es
in vec2 corner;
uniform vec4 room;
uniform float height;
out vec3 world;
${TURN}
${CAMERA}
void main() {
    world = turn(room, vec3(corner.x * 5.0, -height, corner.y * 5.0));
    gl_Position = project(world);
    gl_Position.z = gl_Position.w;
}
`;

export const GROUND_FRAGMENT_SHADER = `#version 300 es
precision highp float;
in vec3 world;
uniform vec4 room;
uniform float strength;
out vec4 color;
${TURN}
${CAMERA}
${SHAPE}
void main() {
    vec3 at = toBody(world);
    vec3 toLight = toBody(turn(room, vec3(-0.22, 1.0, -0.3)));
    float covered = 0.0;
    float total = 0.0;
    for (int i = 0; i < 6; i++) {
        float reach = 0.08 + 0.3 * float(i);
        float weight = 1.0 / (0.6 + reach);
        covered += weight * clamp(1.0 - shape(at + toLight * reach) / reach, 0.0, 1.0);
        total += weight;
    }
    float shadow = covered / total;
    vec2 screen = abs(world.xy * zoom / (cameraDistance - world.z) + vec2(0.0, lift));
    vec2 edge = 1.0 - smoothstep(0.68, 1.0, screen);
    color = vec4(0.0, 0.0, 0.0, 0.4 * strength * shadow * edge.x * edge.y);
}
`;

export const ARROW_VERTEX_SHADER = `#version 300 es
in vec2 corner;
uniform vec4 body;
uniform vec3 axis;
uniform vec3 fromFace;
uniform vec3 toFace;
uniform float layer;
uniform float scale;
uniform float reach;
out vec2 at;
${TURN}
${CAMERA}
const float SURFACE = 1.53;
const float BEND = 0.12;

vec3 alongSurface(float s) {
    float arc = BEND * 0.7854;
    float angle = clamp(s, -arc, arc) / BEND + 0.7854;
    vec3 place = (SURFACE - BEND) * (fromFace + toFace) + BEND * (cos(angle) * fromFace + sin(angle) * toFace);
    return place - max(s - arc, 0.0) * fromFace - max(-s - arc, 0.0) * toFace;
}

void main() {
    float along = corner.x * (reach + 0.12 * scale);
    float across = corner.y * 0.6 * scale;
    vec3 world = turn(body, alongSurface(along) + axis * (layer + across));
    at = vec2(along, across) / scale;
    gl_Position = project(world);
}
`;

export const ARROW_FRAGMENT_SHADER = `#version 300 es
precision highp float;
in vec2 at;
uniform float reach;
uniform float scale;
uniform float heads;
uniform vec3 ink;
uniform float strength;
uniform float outline;
out vec4 color;
const float HEAD_LENGTH = 0.6;
const float HEAD_WIDTH = 0.38;
const float SHAFT = 0.14;

float head(vec2 p, float tip) {
    vec2 slope = normalize(vec2(HEAD_WIDTH, HEAD_LENGTH));
    return max(dot(vec2(p.x - tip, abs(p.y)), slope), tip - HEAD_LENGTH - p.x);
}

void main() {
    float tip = reach / scale;
    float end = tip - HEAD_LENGTH * (heads > 1.5 ? 1.6 : 0.9);
    vec2 d = abs(at - vec2((end - tip) * 0.5, 0.0)) - vec2((end + tip) * 0.5, SHAFT);
    float distance = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
    distance = min(distance, head(at, tip));
    if (heads > 1.5) distance = min(distance, head(at, tip - HEAD_LENGTH * 0.8));
    float blur = max(fwidth(distance), 0.001);
    float inside = 1.0 - smoothstep(-blur, blur, distance);
    float shown = 1.0 - smoothstep(-blur, blur, distance - outline);
    color = vec4(mix(vec3(1.0), ink, inside), 1.0) * shown * strength;
}
`;

export const FADE_VERTEX_SHADER = `#version 300 es
out vec2 at;
void main() {
    at = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0;
    gl_Position = vec4(at * 2.0 - 1.0, 0.0, 1.0);
}
`;

export const FADE_FRAGMENT_SHADER = `#version 300 es
precision highp float;
in vec2 at;
uniform sampler2D before;
uniform float share;
out vec4 color;
void main() {
    color = texture(before, at) * share;
}
`;

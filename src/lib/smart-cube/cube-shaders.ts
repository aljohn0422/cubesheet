const TURN = `
vec3 turn(vec4 q, vec3 v) {
    return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v);
}
`;

const SHAPE = `
const vec3 SUN = vec3(-0.348, 0.735, 0.581);
uniform vec4 body;
uniform vec3 turnAxis;
uniform float turnAngle;
uniform vec3 turnLayers;

vec3 toBody(vec3 v) {
    return turn(vec4(-body.xyz, body.w), v);
}

float shape(vec3 p) {
    vec3 turned = turn(vec4(-turnAxis * sin(turnAngle * 0.5), cos(turnAngle * 0.5)), p);
    vec3 halfSize = vec3(1.5) - abs(turnAxis);
    float best = 100.0;
    for (int i = 0; i < 3; i++) {
        vec3 q = turnLayers[i] > 0.5 ? turned : p;
        vec3 d = abs(q - turnAxis * (float(i) - 1.0)) - halfSize;
        best = min(best, length(max(d, 0.0)) + min(max(d.x, max(d.y, d.z)), 0.0));
    }
    return best;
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
uniform float cameraDistance;
uniform float zoom;
uniform float lift;
out vec3 local;
out vec3 coatNormal;
out vec3 worldNormal;
out vec3 world;
flat out vec3 grainStart;
${TURN}
void main() {
    local = position;
    grainStart = offset * 7.3 + 20.0;
    world = turn(rotation, position * size + offset);
    worldNormal = turn(rotation, normal);
    coatNormal = turn(rotation, normal + position * 0.16);
    float depth = cameraDistance - world.z;
    float near = cameraDistance - 4.0;
    float far = cameraDistance + 4.0;
    gl_Position = vec4(world.x * zoom, world.y * zoom + lift * depth, (depth * (far + near) - 2.0 * far * near) / (far - near), depth);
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
uniform float cameraDistance;
out vec4 color;
${TURN}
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
    if (abs(turnAngle) > 0.01 && facingSun > 0.0) {
        shade = (1.0 - sunlight(at + bodyNormal * 0.03, toBody(SUN), 7.0)) * smoothstep(0.0, 0.25, facingSun);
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
uniform float cameraDistance;
uniform float zoom;
uniform float lift;
out vec3 world;
${TURN}
void main() {
    world = turn(room, vec3(corner.x * 5.0, -height, corner.y * 5.0));
    float depth = cameraDistance - world.z;
    gl_Position = vec4(world.x * zoom, world.y * zoom + lift * depth, 0.0, depth);
}
`;

export const GROUND_FRAGMENT_SHADER = `#version 300 es
precision highp float;
in vec3 world;
uniform vec4 room;
uniform float cameraDistance;
uniform float zoom;
uniform float lift;
uniform float strength;
out vec4 color;
${TURN}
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

export const VERTEX_SHADER = `#version 300 es
in vec3 position;
in vec3 normal;
uniform vec4 rotation;
uniform vec3 offset;
uniform float size;
uniform float cameraDistance;
uniform float zoom;
out vec3 local;
out vec3 coatNormal;
out vec3 worldNormal;
out vec3 world;

vec3 turn(vec4 q, vec3 v) {
    return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v);
}

void main() {
    local = position;
    world = turn(rotation, position * size + offset);
    worldNormal = turn(rotation, normal);
    coatNormal = turn(rotation, normal + position * 0.16);
    float depth = cameraDistance - world.z;
    float near = cameraDistance - 4.0;
    float far = cameraDistance + 4.0;
    gl_Position = vec4(world.xy * zoom, (depth * (far + near) - 2.0 * far * near) / (far - near), depth);
}
`;

export const FRAGMENT_SHADER = `#version 300 es
precision highp float;
in vec3 local;
in vec3 coatNormal;
in vec3 worldNormal;
in vec3 world;
uniform vec3 faceNormals[6];
uniform vec4 plastics[6];
uniform vec3 core;
uniform float cameraDistance;
out vec4 color;

float lamp(vec3 ray, vec3 direction, vec3 across, vec2 halfSize, float blur) {
    vec3 along = cross(direction, across);
    vec2 at = abs(vec2(dot(ray, across), dot(ray, along))) - halfSize;
    vec2 inside = 1.0 - smoothstep(vec2(-blur), vec2(blur), at);
    return inside.x * inside.y * step(0.0, dot(ray, direction));
}

float studio(vec3 ray) {
    float room = 0.10 + 0.22 * smoothstep(-0.2, 1.0, ray.y);
    float above = lamp(ray, normalize(vec3(-0.25, 0.93, -0.28)), vec3(0.966, 0.259, 0.0), vec2(0.30, 0.17), 0.035);
    float side = lamp(ray, normalize(vec3(-0.75, -0.25, 0.6)), vec3(0.625, 0.0, 0.781), vec2(0.07, 0.42), 0.03);
    return room + 2.6 * above + 1.3 * side;
}

void main() {
    vec3 plastic = core;
    float nearest = -1.0;
    float second = -1.0;
    float buried = 0.0;
    for (int i = 0; i < 6; i++) {
        float reach = dot(local, faceNormals[i]);
        if (plastics[i].a < 0.5) {
            buried = max(buried, reach);
        } else if (reach > nearest) {
            second = nearest;
            nearest = reach;
            plastic = plastics[i].rgb;
        } else {
            second = max(second, reach);
        }
    }

    float width = max(fwidth(nearest - second), 0.002);
    float joint = nearest > -0.9 && second > -0.9 ? 1.0 - smoothstep(0.004, 0.004 + width * 1.5, nearest - second) : 0.0;
    float groove = smoothstep(0.445, 0.497, buried);

    vec3 n = normalize(worldNormal);
    vec3 eye = normalize(vec3(0.0, 0.0, cameraDistance) - world);
    vec3 sun = normalize(vec3(-0.45, 0.95, 0.75));
    vec3 fill = normalize(vec3(-0.1, 0.0, 1.0));

    vec3 base = pow(plastic, vec3(2.2));
    float light = 0.58 + 0.06 * n.y + 0.24 * max(dot(n, sun), 0.0) + 0.34 * max(dot(n, fill), 0.0);
    vec3 lit = base * light * (1.0 - 0.4 * groove) * (1.0 - 0.45 * groove * smoothstep(0.36, 0.47, nearest)) * (1.0 - 0.3 * joint);
    vec3 coat = normalize(coatNormal);
    float facing = max(dot(coat, eye), 0.0);
    float mirror = 0.045 + 0.5 * pow(1.0 - facing, 5.0);
    float shine = mirror * studio(reflect(-eye, coat)) * (1.0 - groove);
    lit = lit * (1.0 - 0.3 * pow(1.0 - facing, 3.0)) + shine;
    color = vec4(pow(min(lit, vec3(1.0)), vec3(1.0 / 2.2)), 1.0);
}
`;

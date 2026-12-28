export const VERTEX_SHADER = `#version 300 es
in vec3 position;
in vec3 normal;
uniform vec4 rotation;
uniform vec3 offset;
uniform float size;
uniform float cameraDistance;
uniform float zoom;
out vec3 local;
out vec3 worldNormal;
out vec3 world;

vec3 turn(vec4 q, vec3 v) {
    return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v);
}

void main() {
    local = position;
    world = turn(rotation, position * size + offset);
    worldNormal = turn(rotation, normal);
    float depth = cameraDistance - world.z;
    float near = cameraDistance - 4.0;
    float far = cameraDistance + 4.0;
    gl_Position = vec4(world.xy * zoom, (depth * (far + near) - 2.0 * far * near) / (far - near), depth);
}
`;

export const FRAGMENT_SHADER = `#version 300 es
precision highp float;
in vec3 local;
in vec3 worldNormal;
in vec3 world;
uniform vec3 faceNormals[6];
uniform vec4 plastics[6];
uniform vec3 core;
uniform float cameraDistance;
out vec4 color;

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
    float shine = pow(max(dot(n, normalize(sun + eye)), 0.0), 48.0) * 0.16;
    float rim = pow(1.0 - max(dot(n, eye), 0.0), 3.0);
    lit = lit * (1.0 - 0.35 * rim) + shine * (1.0 - groove);
    color = vec4(pow(min(lit, vec3(1.0)), vec3(1.0 / 2.2)), 1.0);
}
`;

// fast inverse sqrt for length approximation
float fastLength(vec2 v) {
    return inversesqrt(dot(v, v)) * dot(v, v);
}

// fast gaussian (no pow, no exp)
float fastGauss(vec2 p, float r) {
    float d = dot(p, p);
    return 1.0 / (1.0 + (d * (1.0 / (r * r))));
}

#define size iResolution.xy
#define SAMPLE(a, p, s) texture2D(a, (p) / (s))

float gauss(vec2 x, float r) {
    return exp(-pow(length(x) / r, 2.0));
}

const float radius = 2.0;

uniform sampler2D iChannel0;
uniform sampler2D iChannel1;
uniform vec2 iResolution;
uniform float iTime;
uniform float iFrame;
uniform vec4 iMouse;

float dt = 0.016;

vec4 B(vec2 pos) {
    return SAMPLE(iChannel1, pos, size);
}

vec3 pdensity(vec2 pos) {
    vec4 particle_param = SAMPLE(iChannel0, pos, size);
    float d = gauss(pos - particle_param.xy, 0.7 * radius);
    return vec3(particle_param.zw, d);
}

const vec2 damp = vec2(0.000, 0.01);
const vec2 ampl = vec2(0.1, 1.0);

void mainImage(out vec4 u, in vec2 pos) {
    vec4 prev = SAMPLE(iChannel1, pos, size);

    vec3 density = pdensity(pos);

    u.xyz = 0.5 * density;

    float div = 
          B(pos + vec2(1.0, 0.0)).x
        - B(pos - vec2(1.0, 0.0)).x
        + B(pos + vec2(0.0, 1.0)).y
        - B(pos - vec2(0.0, 1.0)).y;

    u.zw = 0.25 * (
          B(pos + vec2(0.0, 1.0)).zw
        + B(pos + vec2(1.0, 0.0)).zw
        + B(pos - vec2(0.0, 1.0)).zw
        + B(pos - vec2(1.0, 0.0)).zw
    ) * (1.0 - 0.001);

    u.zw += ampl * vec2(div, density.z);
}

void main() {
    vec2 pos = gl_FragCoord.xy;
    vec4 u;
    mainImage(u, pos);
    gl_FragColor = u;
}
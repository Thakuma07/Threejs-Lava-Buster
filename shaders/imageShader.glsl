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
uniform sampler2D iChannel2;

uniform vec2 iResolution;
uniform float iTime;
uniform float iFrame;
uniform vec4 iMouse;

float dt = 0.016;

vec4 B(vec2 pos) {
    return SAMPLE(iChannel1, pos, size);
}

vec3 pdensity(vec2 pos) {
    vec4 particle = SAMPLE(iChannel0, pos, size);
    float d = gauss(pos - particle.xy, 0.7 * radius);
    return vec3(particle.zw, d);
}

void mainImage(out vec4 fragColor, in vec2 pos) {
    vec3 density = pdensity(pos);
    vec4 blur = SAMPLE(iChannel1, pos, size);

    float vorticity =
          B(pos + vec2(1.0, 0.0)).y
        - B(pos - vec2(1.0, 0.0)).y
        - B(pos + vec2(0.0, 1.0)).x
        + B(pos - vec2(0.0, 1.0)).x;

    float l1 = 490.0 * abs(vorticity);
    float l2 = 1.0 - l1;

    vec3 col1 = vec3(1.0, 0.3, 0.1);
    vec3 col2 = vec3(0.1, 0.1, 0.1);

    fragColor = vec4(col1 * l1 + col2 * l2, 1.0);
}

void main() {
    vec2 pos = gl_FragCoord.xy;
    vec4 fragColor;
    mainImage(fragColor, pos);
    gl_FragColor = fragColor;
}
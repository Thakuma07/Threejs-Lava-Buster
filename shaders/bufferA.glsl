#define size iResolution.xy
#define SAMPLE(a, p, s) texture2D(a, (p) / (s))

float gauss(vec2 x, float r) {
    return exp(-pow(length(x) / r, 2.0));
}

#define SPEED
#define BLASTER

#define PI 3.14159265

#ifdef SPEED
    #define at 8.5
    #define P 0.01
#else
    #define at 2.0
    #define P 0.05
#endif

#define particle_density 1.0
#define minimal_density 0.8

const float radius = 2.0;

uniform sampler2D iChannel0;
uniform sampler2D iChannel1;
uniform vec2 iResolution;
uniform vec4 iMouse;
uniform float iTime;
uniform float iFrame;

void Check(inout vec4 U, vec2 pos, vec2 dx) {
    vec4 Unb = SAMPLE(iChannel0, pos + dx, size);
    vec2 rpos1 = mod(pos - Unb.xy + size * 0.5, size) - size * 0.5;
    vec2 rpos2 = mod(pos - U.xy + size * 0.5, size) - size * 0.5;
    
    if (length(rpos1) < length(rpos2)) {
        U = Unb;
    }
}

vec4 B(vec2 pos) {
    return 5.0 * SAMPLE(iChannel1, pos, size);
}

void mainImage(out vec4 U, in vec2 pos) {
    U = SAMPLE(iChannel0, pos, size);
    
    // Check neighbours
    Check(U, pos, vec2(-1.0, 0.0));
    Check(U, pos, vec2(1.0, 0.0));
    Check(U, pos, vec2(0.0, -1.0));
    Check(U, pos, vec2(0.0, 1.0));
    Check(U, pos, vec2(-1.0, -1.0));
    Check(U, pos, vec2(1.0, 1.0));
    Check(U, pos, vec2(1.0, -1.0));
    Check(U, pos, vec2(-1.0, 1.0));
    
    U.xy = mod(U.xy, size);
    
    if (length(mod(pos - U.xy + size * 0.5, size) - size * 0.5) > 1.0 / minimal_density) {
        U.xy = pos;
    }

    vec2 ppos = U.xy;

    vec2 pressure = vec2(
        B(ppos + vec2(1.0, 0.0)).z - B(ppos + vec2(-1.0, 0.0)).z,
        B(ppos + vec2(0.0, 1.0)).z - B(ppos + vec2(0.0, -1.0)).z
    );
    
    if (iMouse.z > 0.0) {
        float k = gauss(ppos - iMouse.xy, 25.0);
        U.zw = U.zw * (1.0 - k) + k * 0.2 * vec2(cos(0.02 * iTime), sin(0.02 * iTime));
    }
    
#ifdef BLASTER
    U.zw += 0.002 * vec2(cos(0.01 * iTime), sin(0.01 * iTime)) * gauss(ppos - size * vec2(0.5, 0.5), 8.0);
#endif
    
    U.zw = U.zw * 0.9995;
    U.zw += P * pressure;
    
    vec2 velocity = 0.0 * B(ppos).xy + U.zw;
    U.xy += velocity;
    U.xy = mod(U.xy, size);
    
    if (iFrame < 1.0) {
        if (mod(pos.x, 1.0 / particle_density) < 1.0 && mod(pos.y, 1.0 / particle_density) < 1.0) {
            U = vec4(pos, 0.0, 0.0);
        }
    }
}

void main() {
    vec2 pos = gl_FragCoord.xy;
    vec4 U;
    mainImage(U, pos);
    gl_FragColor = U;
}
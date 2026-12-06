uniform float uTime;
uniform vec3 uNear;
uniform vec3 uFar;
uniform vec3 uPulse;

varying float vNearness;
varying float vVisible;
varying float vPhase;
varying float vHero;
varying float vViewDepth;

void main() {
  if (vVisible < 0.5) discard;
  vec2 uv = gl_PointCoord - 0.5;
  float radius = length(uv);
  if (radius > 0.5) discard;
  float core = exp(-radius * radius * 110.0);
  float glow = exp(-radius * radius * 18.0) * 0.46;
  float ray = (exp(-abs(uv.x) * 42.0) + exp(-abs(uv.y) * 42.0))
    * exp(-radius * 12.0) * (0.06 + vHero * 0.2);
  float sharedPhase = 0.8 + 0.2 * sin(uTime * 0.8 + vPhase * 6.2831853);
  float depthAlpha = mix(0.16, 1.0, pow(clamp(vNearness, 0.0, 1.0), 1.25));
  float viewFade = 1.0 - smoothstep(7.0, 12.0, vViewDepth) * 0.42;
  float alpha = (core + glow * 0.85 + ray * 1.2) * sharedPhase * depthAlpha * viewFade;
  vec3 color = mix(uFar, uNear, pow(clamp(vNearness, 0.0, 1.0), 1.2));
  color = mix(color, uPulse, core * (0.45 + vHero * 0.25));
  gl_FragColor = vec4(color, alpha);
}
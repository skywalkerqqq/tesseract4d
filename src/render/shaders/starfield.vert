attribute float aSize;
attribute float aPhase;
attribute float aTint;

uniform float uTime;
uniform float uPixelRatio;

varying float vAlpha;
varying float vTint;

void main() {
  vTint = aTint;
  float shimmer = 0.76 + 0.24 * sin(uTime * (0.35 + aPhase * 0.4) + aPhase * 18.0);
  vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
  float viewDepth = max(1.0, -viewPosition.z);
  float distanceFade = mix(1.0, 0.28, smoothstep(22.0, 55.0, viewDepth));
  vAlpha = shimmer * distanceFade;
  gl_Position = projectionMatrix * viewPosition;
  gl_PointSize = aSize * uPixelRatio * clamp(34.0 / viewDepth, 0.5, 1.5);
}
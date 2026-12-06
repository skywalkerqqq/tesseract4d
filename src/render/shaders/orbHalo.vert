attribute float aNearness;
attribute float aVisible;
attribute float aPhase;
attribute float aSize;

uniform float uPixelRatio;

varying float vNearness;
varying float vVisible;
varying float vPhase;
varying float vHero;
varying float vViewDepth;

void main() {
  vNearness = aNearness;
  vVisible = aVisible;
  vPhase = aPhase;
  vHero = smoothstep(3.8, 6.0, aSize);
  vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * viewPosition;
  float attenuation = 9.0 / max(2.0, -viewPosition.z);
  float depthSize = mix(0.42, 1.65, clamp(aNearness, 0.0, 1.0));
  vViewDepth = -viewPosition.z;
  gl_PointSize = aSize * 1.7 * depthSize * attenuation * uPixelRatio * aVisible;
}
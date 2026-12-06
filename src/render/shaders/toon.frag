uniform vec3 uNear;
uniform vec3 uFar;
uniform vec3 uMiddle;
uniform vec3 uShadow;
uniform vec3 uLit;
uniform vec3 uLightDirection;
uniform float uRadius;
uniform float uNearAlpha;
uniform float uTime;

varying float vW;
varying float vCellTint;
varying vec3 vNormal;
varying vec3 vViewPosition;

void main() {
  vec3 normal = normalize(vNormal);
  vec3 viewDirection = normalize(-vViewPosition);
  if (!gl_FrontFacing || dot(normal, viewDirection) < 0.0) normal = -normal;
  float ndl = max(dot(normal, normalize(uLightDirection)), 0.0);
  float band = smoothstep(0.28, 0.32, ndl) * 0.5
             + smoothstep(0.62, 0.66, ndl) * 0.5;
  float nearness = clamp((vW + uRadius) / (2.0 * uRadius), 0.0, 1.0);
  vec3 depthColor = nearness < 0.5
    ? mix(uFar, uMiddle, nearness * 2.0)
    : mix(uMiddle, uNear, (nearness - 0.5) * 2.0);
  vec3 toon = mix(uShadow, uLit, band);
  vec3 base = mix(toon, depthColor, 0.68) * (0.96 + 0.04 * vCellTint);
  float temporal = 0.92 + 0.08 * sin(uTime * 0.65 + vW * 2.2);
  base *= temporal;

  float hatchCoordinate = fract((gl_FragCoord.x + gl_FragCoord.y) * 0.16);
  float hatchWidth = max(fwidth(hatchCoordinate), 0.001);
  float hatch = 1.0 - smoothstep(0.09, 0.09 + hatchWidth, hatchCoordinate);
  hatch *= (1.0 - smoothstep(0.0, 0.5, band)) * 0.18;
  base = mix(base, uShadow, hatch);

  float alpha = mix(0.06, uNearAlpha, nearness) + hatch * 0.18;
  gl_FragColor = vec4(base, clamp(alpha, 0.0, 0.4));
}
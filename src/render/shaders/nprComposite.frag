uniform sampler2D tDiffuse;
uniform sampler2D tNormal;
uniform sampler2D tDepth;
uniform vec2 uInvResolution;
uniform float uCameraNear;
uniform float uCameraFar;
uniform float uGrainStrength;
uniform float uVignetteStrength;
uniform float uEdgeStrength;
uniform vec3 uInk;

varying vec2 vUv;

float linearDepth(vec2 uv) {
  float depth = texture2D(tDepth, uv).x;
  float viewZ = (uCameraNear * uCameraFar) / ((uCameraFar - uCameraNear) * depth - uCameraFar);
  return -viewZ;
}

float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

void main() {
  vec3 beauty = texture2D(tDiffuse, vUv).rgb;
  float edge = 0.0;

  if (uEdgeStrength > 0.5) {
    float centerDepth = linearDepth(vUv);
    vec3 centerNormal = normalize(texture2D(tNormal, vUv).xyz * 2.0 - 1.0);
    for (int x = -1; x <= 1; x++) {
      for (int y = -1; y <= 1; y++) {
        if (x == 0 && y == 0) continue;
        vec2 offset = vec2(float(x), float(y)) * uInvResolution;
        float sampleDepth = linearDepth(vUv + offset);
        float depthDifference = abs(centerDepth - sampleDepth);
        float depthEdge = step(0.02 * min(centerDepth, sampleDepth), depthDifference);
        vec3 sampleNormal = normalize(texture2D(tNormal, vUv + offset).xyz * 2.0 - 1.0);
        float normalEdge = step(dot(centerNormal, sampleNormal), 0.85);
        edge = max(edge, max(depthEdge, normalEdge));
      }
    }
    float distanceFade = 1.0 - smoothstep(uCameraNear, uCameraFar, centerDepth);
    edge *= distanceFade;
  }

  vec3 color = mix(beauty, uInk, edge * 0.82);
  float luminance = dot(color, vec3(0.2126, 0.7152, 0.0722));
  color = mix(vec3(luminance), color, 1.04);
  color *= vec3(0.985, 1.0, 1.02);
  float grain = (hash(gl_FragCoord.xy) - 0.5) * 2.0 * uGrainStrength;
  color *= 1.0 + grain;
  vec2 centered = vUv * 2.0 - 1.0;
  float vignette = dot(centered, centered) * 0.25 * uVignetteStrength;
  color *= 1.0 - vignette;
  gl_FragColor = vec4(color, 1.0);
}
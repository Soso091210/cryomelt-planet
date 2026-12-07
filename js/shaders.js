export function createAuroraMaterial(THREE, color) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { time: { value: 0 }, color: { value: new THREE.Color(color) } },
    vertexShader: "varying vec2 vUv; void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}",
    fragmentShader: `
      precision mediump float;
      varying vec2 vUv;
      uniform float time;
      uniform vec3 color;
      void main() {
        float wave = sin(vUv.x * 8.0 + time * .28) * .12 + sin(vUv.x * 17.0 - time * .2) * .07;
        float band = smoothstep(.02, .24, vUv.y + wave) * (1.0 - smoothstep(.31, .72, vUv.y + wave));
        float glow = sin(vUv.x * 12.0 + time * .35) * .5 + .5;
        vec3 aurora = mix(color, vec3(.18, .48, 1.0), glow * .42);
        gl_FragColor = vec4(aurora, band * (.12 + glow * .16));
      }
    `
  });
}

export function createSkyMaterial(THREE, horizonColor, zenithColor) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      horizon: { value: new THREE.Color(horizonColor) },
      zenith: { value: new THREE.Color(zenithColor) },
      time: { value: 0 }
    },
    vertexShader: "varying vec3 vPos;void main(){vPos=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}",
    fragmentShader: `
      precision mediump float;
      varying vec3 vPos;
      uniform vec3 horizon;
      uniform vec3 zenith;
      uniform float time;
      void main() {
        float height = clamp(normalize(vPos).y * .5 + .5, 0.0, 1.0);
        vec3 sky = mix(horizon, zenith, pow(height, .55));
        float twilight = exp(-pow((height - .42) * 18.0, 2.0));
        sky += vec3(.11, .18, .25) * twilight * (.7 + .3 * sin(time * .12));
        gl_FragColor = vec4(sky, 1.0);
      }
    `
  });
}

import * as T from 'three'

// Sample the actual handoff meshes once. Give the people and small objects
// more points than the back of the building, even when their area is tiny.
function sampleSet(meshes, count) {
  let seed = 162
  const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
  const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3()
  const triangle = new T.Triangle(a, b, c), point = new T.Vector3()
  let total = 0
  const parts = meshes.map(mesh => {
    const {name, geometry} = mesh
    const xyz = geometry.attributes.position, index = geometry.index.array
    const weight = /_SMPL|plastic_bag/.test(name) ? 6 :
      /cart|awning|canopy|banner|chalkboard|flower|arrangement|plant/.test(name) ? 2.25 :
      /floor|street|shop_.*return|back_wall|recess|kitchen|inner_header/.test(name) ? .34 : 1
    const tint = name.includes('person_0') ? 2 : /person_1|cart/.test(name) ? 1 : 0
    const cumulative = new Float64Array(index.length / 3)
    for (let j = 0; j < index.length; j += 3) {
      triangle.setFromAttributeAndIndices(xyz, index[j], index[j + 1], index[j + 2])
      const y = (a.y + b.y + c.y) / 3
      const attenuation = 1 - .93 * T.MathUtils.smoothstep(y, .99, 1.26)
      total += triangle.getArea() * weight * attenuation
      cumulative[j / 3] = total
    }
    return {cumulative, tint, xyz, index}
  })
  const positions = new Float32Array(count * 3)
  const params = new Float32Array(count * 3)
  // Stratification lets one linear pass cover all triangles, including the
  // fine florist geometry, without a per-particle search.
  let cursor = 0
  for (const {cumulative, tint, xyz, index} of parts) {
    for (let j = 0; j < cumulative.length; j++) {
      if (cursor + .5 >= cumulative[j] * count / total) continue
      triangle.setFromAttributeAndIndices(xyz, index[j * 3], index[j * 3 + 1], index[j * 3 + 2])
      while (cursor + .5 < cumulative[j] * count / total) {
        const r = Math.sqrt(rand()), s = rand()
        point.copy(a).multiplyScalar(1 - r).addScaledVector(b, r * (1 - s)).addScaledVector(c, r * s)
        point.toArray(positions, cursor * 3)
        params[cursor * 3] = rand()
        params[cursor * 3 + 1] = rand()
        params[cursor * 3 + 2] = tint
        cursor++
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.BufferAttribute(positions, 3))
  geo.setAttribute('aGrain', new T.BufferAttribute(params, 3))
  return geo
}

const vertexShader = /* glsl */ `
  uniform float uCut, uSeconds, uRatio;
  attribute vec3 aGrain;
  varying vec4 vDust;
  void main() {
    float dz = position.z - uCut;
    float reveal = smoothstep(-.006, .008, dz);
    float hot = 1. - smoothstep(.0, .017, abs(dz));
    float pulse = .5 + .5 * sin(aGrain.x * 241. + uSeconds * (3. + 8. * aGrain.y));
    float spark = pow(pulse, 10.) * smoothstep(.77, 1., aGrain.y);
    float scatter = smoothstep(.0, .065, dz) * smoothstep(.70, 1., aGrain.x);
    vec3 p = position;
    vec3 drift = vec3(sin(142. * aGrain.x + uSeconds), cos(320. * aGrain.y + uSeconds),
                      .8 + sin(139. * aGrain.y + 2. * uSeconds));
    p += drift * scatter * (.002 + .012 * aGrain.y);
    vec4 view = modelViewMatrix * vec4(p, 1.);
    gl_Position = projectionMatrix * view;
    float lens = clamp(sqrt(projectionMatrix[1][1] / max(.2, -view.z) * .63), .77, 1.65);
    gl_PointSize = uRatio * lens * (1.15 + 1.25 * aGrain.y + 1.4 * spark + hot);
    vec3 amber = vec3(1., .46, .105);
    vec3 ivory = vec3(1., .91, .71);
    vec3 color = mix(amber, ivory, aGrain.x);
    if (aGrain.z > 1.5) color = mix(vec3(.19, .76, .98), vec3(.76, .99, 1.), aGrain.x);
    else if (aGrain.z > .5) color = mix(amber, vec3(1., .75, .32), aGrain.x);
    float light = (aGrain.z > .5 ? 1.1 : .7) * (.62 + .38 * pulse);
    light *= 1. - .64 * smoothstep(.97, 1.28, position.y);
    vDust = vec4(mix(color, ivory, min(1., hot + spark)),
                 reveal * min(1., light + hot + spark) * (1. - .42 * scatter));
  }
`

const fragmentShader = /* glsl */ `
  varying vec4 vDust;
  void main() {
    vec2 p = gl_PointCoord * 2. - 1.;
    float alpha = vDust.a * (1. - smoothstep(.06, 1., dot(p,p)));
    if (alpha < .015) discard;
    gl_FragColor = vec4(vDust.rgb, alpha);
  }
`

export function makeLift(scene, meshes, coarse) {
  const uCut = {value: 10}, uSeconds = {value: 0}, uRatio = {value: 1}
  // The same shader program and cut plane serve all original materials.
  // The hook is deliberately absent from the stage, wire and depth passes.
  for (const mesh of meshes) {
    mesh.material.onBeforeCompile = shader => {
      shader.uniforms.uCut = uCut
      shader.vertexShader = 'varying float vLiftZ;\n' + shader.vertexShader.replace(
        '#include <project_vertex>',
        '#include <project_vertex>\n vLiftZ = (modelMatrix * vec4(transformed, 1.)).z;'
      )
      shader.fragmentShader = 'varying float vLiftZ; uniform float uCut;\n' + shader.fragmentShader
        .replace('#include <clipping_planes_fragment>', `
          #include <clipping_planes_fragment>
          if (vLiftZ > uCut) discard;
        `)
        .replace('#include <opaque_fragment>', `
          float deltaZ = uCut - vLiftZ;
          outgoingLight += vec3(1., .44, .08) *
            (4. * (1. - smoothstep(0., .003, deltaZ)) + .61 * (1. - smoothstep(0., .016, deltaZ)));
          #include <opaque_fragment>
        `)
    }
  }
  const cloud = new T.Points(sampleSet(meshes, coarse ? 68000 : 116000), new T.ShaderMaterial({
    uniforms: {uCut, uSeconds, uRatio}, vertexShader, fragmentShader,
    transparent: true, depthWrite: false, toneMapped: false
  }))
  cloud.visible = false
  cloud.renderOrder = 3
  cloud.raycast = () => {}
  scene.add(cloud)
  return (t = -1, pixelRatio = 1) => {
    cloud.visible = t >= 2.7 && t < 4.92
    if (!cloud.visible) {
      uCut.value = 10
      return
    }
    uSeconds.value = t
    uRatio.value = pixelRatio
    const progress = T.MathUtils.clamp(t < 3.72 ? (t - 2.7) / .7 : (4.92 - t) / 1.2, 0, 1)
    uCut.value = T.MathUtils.lerp(.30, -.246, progress)
  }
}

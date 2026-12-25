// Orthographic globe. Sample the NASA Black Marble equirectangular map on
// the sphere, keeping the sun and atmospheric scattering in camera space.
const vertex = `
attribute vec2 position;
varying vec2 xy;
void main() {
  // Include the sky above the limb (130% canvas in OrbitalScene).
  xy = 1.3 * vec2(position.x, -position.y);
  gl_Position = vec4(position, 0., 1.);
}`

const fragment = `
precision highp float;
varying vec2 xy;
uniform sampler2D night;
uniform vec2 viewCenter;
uniform float seconds;
uniform float drift;
uniform float flight;
uniform float surfaceEnd;
#ifdef MOBILE_GLOBE
uniform bool sunlight;
#endif
uniform sampler2D noiseMap;

// Warp a tileable noise field in longitude/latitude so the cloud bands move
// independently of the night lights and wrap at the international date line.
float clouds(vec2 uv) {
  vec2 p = uv * vec2(4.,1.4) + vec2(drift,0.);
#ifdef MOBILE_GLOBE
  float n = texture2D(noiseMap, p*.25).r * .48
          + texture2D(noiseMap, p).a * .32
          + texture2D(noiseMap, p*3.).r * .20;
#else
  vec2 warp = texture2D(noiseMap, p*.5).ra - .5;
  p += .008 * warp;
  float n = texture2D(noiseMap, p*.25).r * .42
          + texture2D(noiseMap, p).a * .31
          + texture2D(noiseMap, p*3.).r * .18
          + texture2D(noiseMap, p*8.).a * .09;
#endif
  return smoothstep(.52,.82,n);
}

vec3 globe(float r, float facing, float dawn, float network) {
  float z = sqrt(max(0., 1. - r*r));
  float roll = .3 * (1. - network);
  vec2 axis = mat2(cos(roll),-sin(roll),-sin(roll),-cos(roll)) * xy;
  float tilt = viewCenter.y;
  float lon = atan(axis.x, z*cos(tilt) - axis.y*sin(tilt));
  float lat = asin(clamp(axis.y*cos(tilt) + z*sin(tilt), -1., 1.));
  vec2 uv = vec2(.5 + (viewCenter.x + lon)/6.283185, .5 - lat/3.141593);
  uv.x = fract(uv.x);
  vec3 surface = texture2D(night, uv).rgb;
  float terrain = max(0., surface.b - .058) * 6.8;
  float cities = pow(max(0., surface.r - .149), .64);
  // Diffuse the strongest city lights into the surrounding haze.
#ifdef MOBILE_GLOBE
  float glow = surface.r * .65;
#else
  vec2 d = vec2(.00065, .0013);
  float glow = (texture2D(night, uv+d).r + texture2D(night, uv-d).r
             + texture2D(night, uv+vec2(d.x,-d.y)).r
             + texture2D(night, uv+vec2(-d.x,d.y)).r) * .25;
#endif
  float solar = facing - z*1.15;
  float daylight = max(0., solar);
  float dusk = daylight*daylight*(1.-.8*network);

  vec3 color = vec3(.015,.037,.079);
  color += vec3(.155,.211,.285) * terrain * (.39 + dawn*1.35*dusk);
  color += vec3(1.55,.99,.52) * cities * (1. - dusk);
  color += vec3(.68,.35,.09) * max(0., glow - .18);
  float cloud = clouds(uv) * (1. - .72*network) * smoothstep(.05,.19,uv.y);
  color += cities * vec3(.12,.075,.03) * sin(uv.x*433. + uv.y*114. + drift*1880.);
  color *= 1. - cloud*.23;
  color += vec3(.53,.68,.88) * cloud * (.18 + .68*dusk*dawn);
  // High clouds catch the first warm light before the ground does.
  float twilight = dawn * (1. - network) * smoothstep(.12,.66,facing);
  float grazing = smoothstep(-.14,.08,solar) * (1. - smoothstep(.1,.58,solar));
  float crest = smoothstep(.04,.54,cloud) * (1. - smoothstep(.54,1.,cloud));
  color += twilight * grazing * (vec3(.31,.185,.08)*crest + vec3(.085,.06,.046)*cloud);
  color += vec3(1.,.72,.38) * cities * .55 * sin(flight*3.141593);
  color += network * (vec3(.034,.06,.091) * terrain + vec3(.008,.018,.04));
  return color;
}

void main() {
  float y = .5 + xy.y / 2.6;
  if (y >= surfaceEnd) discard;
  float network = smoothstep(.06,.66,flight);
  float r = length(xy);
  float altitude = r - 1.;
  if (altitude > .3) discard;

  // The sun crosses the limb along its normal. Light first spreads along
  // the tangent, then the visible disc and lens bloom reach peak exposure.
  vec2 normal = normalize(vec2(-.405,-.914));
  float facing = max(0., dot(xy,normal) / max(.0001,r));
  float dawn = smoothstep(.75, 3.8, seconds);
  float rise = smoothstep(2.1, 5.6, seconds);
  float peak = smoothstep(2.8,4.7,seconds) * (1. - smoothstep(4.7,7.,seconds));
  vec2 offset = xy - normal * mix(.963,1.006,rise);
  float distanceToSun = length(offset);
  float altitudeAbs = abs(altitude);
  float arc = pow(facing, 120. - 104.*dawn);
  float light = dawn * (.74 + .38*peak);
  float exposure = .24 + .76*smoothstep(0.,1.2,seconds);

  vec3 color = vec3(0.);
#ifdef MOBILE_GLOBE
  // The light pass is independent of longitude and can be reused while rotating.
  if (!sunlight && altitude <= 0.) color = globe(r, facing*r, dawn, network);
#else
  if (altitude <= 0.) color = globe(r, facing*r, dawn, network);
#endif

  if (altitude > 0.) {
    float disc = 1. - smoothstep(.013,.016,distanceToSun);
    color += vec3(1.6,1.44,1.2)*disc*(1.-smoothstep(.28,.54,flight));
  }

  // The atmosphere fades faster into space than over the surface.
  float density = exp(-altitudeAbs * (altitude > 0. ? 38. : 20.));
  float edge = exp(-altitudeAbs * 164.);
  vec3 atmosphere = vec3(.17,.4,.82) * density * (.11 + facing*facing*(.42 + .43*dawn));
  atmosphere += vec3(.45,.73,1.) * edge * (.16 + .78*facing);
  atmosphere.b *= 1. - .44 * arc * dawn;
  // A thin warm lower layer gives way to cooler high-altitude haze.
  float scatter = light * pow(facing, 8.) * density * (1. - edge);
  atmosphere += scatter * mix(vec3(.39,.21,.085), vec3(.12,.23,.42), smoothstep(.0,.045,altitude));
  vec3 ground = color;
  color = atmosphere;
  color += vec3(.93,.5,.19) * arc * light * (edge + .43*density);
  color += vec3(.9,.38,.1) * light * pow(facing,65.) * exp(-altitudeAbs*48.);

  // Optical bloom extends in front of the silhouette, unlike the solar disc.
  float visible = smoothstep(.51,.91,rise);
  float glare = visible * (1. + peak*.64);
  float halo = exp(-distanceToSun*11.);
  float core = exp(-distanceToSun*47.);
  float streak = exp(-abs(offset.y)*390. - abs(offset.x)*7.);
  color += glare * (vec3(.51,.337,.195)*halo + vec3(1.28,1.04,.85)*core
                  + vec3(.51,.44,.34)*streak);
  color = ground + color * (1. - smoothstep(.26,.61,flight));
  color += network * (vec3(.19,.4,.66)*edge + vec3(.11,.2,.37)*density * (.28 + facing));
  color *= mix(exposure,1.,flight) * (1. - smoothstep(.21,.3,altitude));
  float alpha = max(altitude <= 0. ? 1. : 0., min(1., max(color.r,max(color.g,color.b))));
#ifdef MOBILE_GLOBE
  if (sunlight) {
    color *= smoothstep(.32,.92,facing);
    alpha = clamp(max(color.r,max(color.g,color.b)),0.,1.);
  }
#endif
  // Fade within the drawing buffer instead of repainting a full-size CSS mask.
  float fade = clamp((surfaceEnd - y) / .22, 0., 1.) * clamp(y * 10., 0., 1.);
  gl_FragColor = vec4(color,alpha) * fade;
}`

function cloudNoise(gl) {
  const noise = gl.createTexture()
  const data = new Uint8Array(256 * 256 * 2)
  let seed = 718
  for (let i = 0; i < data.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    data[i] = seed >>> 24
  }
  gl.activeTexture(gl.TEXTURE1)
  gl.bindTexture(gl.TEXTURE_2D, noise)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE_ALPHA, 256, 256, 0, gl.LUMINANCE_ALPHA, gl.UNSIGNED_BYTE, data)
  gl.generateMipmap(gl.TEXTURE_2D)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
  return noise
}

export function drawEarth(canvas, image, opening, onReady, camera, sunCanvas) {
  const gl = canvas.getContext('webgl', { antialias: false, depth: false, powerPreference: 'low-power' })
  if (!gl || gl.getParameter(gl.MAX_TEXTURE_SIZE) < image.width) return
  const sun = sunCanvas?.getContext('2d')
  const mobile = Boolean(sun)
  const source = mobile ? '#define MOBILE_GLOBE\n' + fragment : fragment
  const program = gl.createProgram()
  for (const [kind, src] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, source]]) {
    const shader = gl.createShader(kind)
    gl.shaderSource(shader, src)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program)
    return
  }
  gl.useProgram(program)
  const buffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW)
  const position = gl.getAttribLocation(program, 'position')
  gl.enableVertexAttribArray(position)
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0)
  const texture = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, texture)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image)
  const noise = cloudNoise(gl)
  gl.uniform1i(gl.getUniformLocation(program, 'noiseMap'), 1)
  const flight = gl.getUniformLocation(program, 'flight')
  const surfaceEnd = gl.getUniformLocation(program, 'surfaceEnd')
  const drift = gl.getUniformLocation(program, 'drift')
  const center = gl.getUniformLocation(program, 'viewCenter')
  const seconds = gl.getUniformLocation(program, 'seconds')
  const sunlight = gl.getUniformLocation(program, 'sunlight')
  let lightReady = false
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  let visible = true, frame, last, elapsed = 0, ready = false
  let finished = !opening
  let previous = 0, fullSize = 0
  function invalidate() {
    if (frame == null && visible && !document.hidden && fullSize) frame = requestAnimationFrame(render)
  }
  function updatePose(now) {
    // The scroll timeline composites the last surface and the cached sun.
    // Only a change of geographic position needs another map draw.
    if (mobile && now != null && ready && camera.traveling) return
    invalidate()
  }
  function render(now) {
    frame = null
    const progress = mobile ? 1 : camera?.progress || 0
    const mobileMap = mobile && camera.progress > 0
    if (mobile && !lightReady) {
      gl.uniform1i(sunlight, 1)
      gl.uniform1f(surfaceEnd, 1.25)
      gl.uniform1f(seconds, 7)
      gl.uniform1f(flight, 0)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      sunCanvas.width = sunCanvas.height = fullSize
      sun.drawImage(canvas, 0, 0)
      gl.uniform1i(sunlight, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      lightReady = true
    }
    const idle = (mobile || finished) && !camera?.moving && progress === previous
    const interval = idle ? (mobile ? 100 : 40) : 0
    if (!motion.matches && last != null && now - last < interval) {
      invalidate()
      return
    }
    gl.uniform1f(surfaceEnd, mobile ? 1.25 : camera?.surfaceEnd ?? 1.25)
    const dt = last == null ? 0 : Math.min(now - last, 100)
    elapsed += dt
    previous = progress
    gl.uniform1f(flight, progress)
    gl.uniform1f(drift, elapsed / 1450000)
    last = now
    const t = Math.min(1, Math.max(0, (progress - .06) / .6))
    const blend = t*t*(3-2*t)
    const driftLon = 126.72 + 11.52 * Math.sin(elapsed / 38000)
    const target = camera?.lon ?? driftLon
    const delta = target - driftLon
    const lon = driftLon + (delta - 360 * Math.round(delta / 360)) * blend
    const lat = 21.2 + ((camera?.lat ?? 21.2) - 21.2) * blend
    gl.uniform2f(center, lon * Math.PI / 180, lat * Math.PI / 180)
    finished ||= mobile || motion.matches || elapsed >= 7000
    gl.uniform1f(seconds, finished ? 7 : elapsed / 1000)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    if (!ready) {
      ready = true
      onReady()
    }
    // At the map the camera is stationary. Drag and selection invalidate it.
    if (!motion.matches && !camera?.traveling && !mobileMap) invalidate()
  }
  function sync() {
    cancelAnimationFrame(frame)
    frame = null
    last = null
    invalidate()
  }
  if (camera) camera.invalidate = updatePose
  const resize = new ResizeObserver(() => {
    const density = camera ? Math.max(2, devicePixelRatio) : devicePixelRatio
    // Keep one backing store through sunrise, scroll and drag on iOS.
    const size = mobile
      ? Math.min(1536, Math.ceil(canvas.clientWidth * density * 1.5))
      : Math.min(1920, Math.ceil(canvas.clientWidth * density))
    if (size === fullSize) return
    lightReady = false
    fullSize = size
    if (size) {
      canvas.width = canvas.height = size
      gl.viewport(0, 0, size, size)
    }
    sync()
  })
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    sync()
  })
  observer.observe(canvas)
  resize.observe(canvas)
  document.addEventListener('visibilitychange', sync)
  motion.addEventListener('change', sync)
  return () => {
    cancelAnimationFrame(frame)
    observer.disconnect()
    resize.disconnect()
    document.removeEventListener('visibilitychange', sync)
    motion.removeEventListener('change', sync)
    if (camera) delete camera.invalidate
    gl.deleteTexture(noise)
    gl.deleteTexture(texture)
    gl.deleteBuffer(buffer)
    gl.deleteProgram(program)
  }
}

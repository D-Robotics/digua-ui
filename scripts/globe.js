/* Digua UI · 原创暖色类地行星
   地形、云与色彩均由固定种子程序生成，不使用地图数据，不表示真实行政边界或地点。
   原生 WebGL 分层渲染：地表反照率 / 高度法线 / 海洋反射 / 独立云层 / 云影 / 大气边缘。 */
(function () {
  'use strict';

  var stage = document.getElementById('terraGlobe');
  if (!stage) return;
  var canvas = document.getElementById('terraGlobeCanvas');
  var toggle = document.getElementById('terraGlobeToggle');
  var toggleLabel = document.getElementById('terraGlobeToggleLabel');
  var toggleIcon = document.getElementById('terraGlobeToggleIcon');
  var status = document.getElementById('terraGlobeStatus');
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var TAU = Math.PI * 2;
  var initialRotation = -0.44;
  var initialTilt = 0.27;
  var rotation = initialRotation;
  var tilt = initialTilt;
  var paused = reduceMotion.matches;
  var dragging = false;
  var visible = true;
  var dirty = true;
  var frameRequest = null;
  var lastFrame = 0;
  var frames = 0;
  var width = 0;
  var height = 0;
  var pixelRatio = 1;
  var centerX = 0;
  var centerY = 0;
  var radius = 0;
  var renderMs = 0;
  var surfacePixels = 0;
  var lastPointer = { x: 0, y: 0 };

  function clamp(value, minimum, maximum) {
    return Math.max(minimum, Math.min(maximum, value));
  }

  function smoothstep(minimum, maximum, value) {
    var amount = clamp((value - minimum) / (maximum - minimum), 0, 1);
    return amount * amount * (3 - 2 * amount);
  }

  function lerp(start, end, amount) { return start + amount * (end - start); }

  function randomFactory(seed) {
    return function () {
      seed |= 0;
      seed = seed + 0x6D2B79F5 | 0;
      var value = Math.imul(seed ^ seed >>> 15, 1 | seed);
      value = value + Math.imul(value ^ value >>> 7, 61 | value) ^ value;
      return ((value ^ value >>> 14) >>> 0) / 4294967296;
    };
  }

  var random = randomFactory(20261220);
  var permutation = Array.from({ length: 256 }, function (_, index) { return index; });
  for (var index = 255; index > 0; index -= 1) {
    var swap = Math.floor(random() * (index + 1));
    var value = permutation[index];
    permutation[index] = permutation[swap];
    permutation[swap] = value;
  }
  permutation = permutation.concat(permutation);

  function fade(value) {
    return value * value * value * (value * (value * 6 - 15) + 10);
  }

  function gradient(hash, x, y, z) {
    var h = hash & 15;
    var u = h < 8 ? x : y;
    var v = h < 4 ? y : h === 12 || h === 14 ? x : z;
    return ((h & 1) === 0 ? u : -u) + ((h & 2) === 0 ? v : -v);
  }

  function noise(x, y, z) {
    var floorX = Math.floor(x), floorY = Math.floor(y), floorZ = Math.floor(z);
    var ix = floorX & 255, iy = floorY & 255, iz = floorZ & 255;
    x -= floorX; y -= floorY; z -= floorZ;
    var u = fade(x), v = fade(y), w = fade(z);
    var a = permutation[ix] + iy, aa = permutation[a] + iz, ab = permutation[a + 1] + iz;
    var b = permutation[ix + 1] + iy, ba = permutation[b] + iz, bb = permutation[b + 1] + iz;
    return lerp(
      lerp(
        lerp(gradient(permutation[aa], x, y, z), gradient(permutation[ba], x - 1, y, z), u),
        lerp(gradient(permutation[ab], x, y - 1, z), gradient(permutation[bb], x - 1, y - 1, z), u), v
      ),
      lerp(
        lerp(gradient(permutation[aa + 1], x, y, z - 1), gradient(permutation[ba + 1], x - 1, y, z - 1), u),
        lerp(gradient(permutation[ab + 1], x, y - 1, z - 1), gradient(permutation[bb], x - 1, y - 1, z - 1), u), v
      ), w
    );
  }

  function terrain(x, y, z) {
    var warpX = noise(x * 0.86 + 4.1, y * 0.86 - 1.3, z * 0.86 + 2.6) * 0.34;
    var warpY = noise(x * 0.86 - 3.4, y * 0.86 + 5.2, z * 0.86 - 0.8) * 0.34;
    var continental = noise(x * 1.18 + warpX + 1.7, y * 1.18 + warpY - 2.4, z * 1.18 + 0.9);
    var detail = noise(x * 3.45 - 2.1, y * 3.45 + 0.7, z * 3.45 + 3.8) * 0.25;
    var coast = noise(x * 8.8 + 1.2, y * 8.8 + 4.6, z * 8.8 - 2.7) * 0.085;
    return continental + detail + coast;
  }

  function mixColor(from, to, amount) {
    return [
      lerp(from[0], to[0], amount),
      lerp(from[1], to[1], amount),
      lerp(from[2], to[2], amount)
    ];
  }

  /* RGB 为地表反照率，A 为独立云密度；数据纹理存储高度、陆地与湿度。 */
  var textureWidth = 1024;
  var textureHeight = 512;
  var albedoCloud = new Uint8Array(textureWidth * textureHeight * 4);
  var surfaceData = new Uint8Array(textureWidth * textureHeight * 4);
  var landTexels = 0;
  var cloudTexels = 0;

  function buildTextures() {
    for (var y = 0; y < textureHeight; y += 1) {
      var latitude = (0.5 - y / (textureHeight - 1)) * Math.PI;
      var ny = Math.sin(latitude);
      var ring = Math.cos(latitude);
      for (var x = 0; x < textureWidth; x += 1) {
        var longitude = (x / textureWidth - 0.5) * TAU;
        var nx = Math.cos(longitude) * ring;
        var nz = Math.sin(longitude) * ring;
        var elevation = terrain(nx, ny, nz);
        var macro = noise(nx * 2.4 + 1.8, ny * 2.4 - 3.1, nz * 2.4 + 4.2);
        var moisture = noise(nx * 4.9 - 8.2, ny * 4.9 + 1.7, nz * 4.9 + 6.4);
        var fine = noise(nx * 24.0 - 4.6, ny * 24.0 + 2.7, nz * 24.0 - 1.4);
        var ridge = 1 - Math.abs(noise(nx * 12.5 + 7.3, ny * 12.5 - 5.1, nz * 12.5 + 2.9));
        var land = smoothstep(-0.045, 0.035, elevation);
        var heightValue = clamp(0.49 + elevation * 0.72 + fine * 0.025 + ridge * land * 0.035, 0, 1);

        var depth = smoothstep(0.08, -0.38, elevation);
        var oceanTone = clamp(0.60 + macro * 0.34 + fine * 0.035, 0, 1);
        var ocean = mixColor([196, 107, 69], [143, 65, 47], depth * 0.82);
        ocean = mixColor(ocean, [224, 135, 84], oceanTone * (1 - depth) * 0.40);
        var coast = smoothstep(-0.14, -0.035, elevation) * (1 - land);
        ocean = mixColor(ocean, [226, 146, 98], coast * 0.34);

        var altitude = smoothstep(-0.01, 0.43, elevation);
        var landTone = clamp(0.44 + macro * 0.26 + moisture * 0.19 + fine * 0.035, 0, 1);
        var landColor = mixColor([190, 128, 83], [231, 190, 139], landTone);
        landColor = mixColor(landColor, [246, 224, 187], altitude * 0.76);
        var mineral = smoothstep(0.62, 0.94, ridge) * land * smoothstep(0.02, 0.24, elevation);
        landColor = mixColor(landColor, [250, 234, 207], mineral * 0.44);
        var color = mixColor(ocean, landColor, land);

        var cloudWarp = noise(nx * 1.9 + 13.1, ny * 1.9 - 7.4, nz * 1.9 + 3.8) * 0.54;
        var cloudMacro = noise(nx * 3.2 + cloudWarp + 9.4, ny * 3.2 - cloudWarp * 0.4 - 4.7, nz * 3.2 + 6.1);
        var cloudDetail = noise(nx * 8.4 - cloudWarp * 0.5 - 2.6, ny * 8.4 + 7.2, nz * 8.4 + cloudWarp - 5.4) * 0.43;
        var cloudFine = noise(nx * 19.5 + 4.4, ny * 19.5 - 8.6, nz * 19.5 + 1.2) * 0.14;
        var latitudeBand = Math.cos(ny * Math.PI * 4.6 + cloudWarp) * 0.055 - Math.abs(ny) * 0.055;
        var cloud = smoothstep(0.13, 0.47, cloudMacro + cloudDetail + cloudFine + latitudeBand) * 0.88;

        var offset = (y * textureWidth + x) * 4;
        albedoCloud[offset] = Math.round(color[0]);
        albedoCloud[offset + 1] = Math.round(color[1]);
        albedoCloud[offset + 2] = Math.round(color[2]);
        albedoCloud[offset + 3] = Math.round(cloud * 255);
        surfaceData[offset] = Math.round(heightValue * 255);
        surfaceData[offset + 1] = Math.round(land * 255);
        surfaceData[offset + 2] = Math.round(clamp(0.5 + moisture * 0.5, 0, 1) * 255);
        surfaceData[offset + 3] = 255;
        if (land > 0.65) landTexels += 1;
        if (cloud > 0.25) cloudTexels += 1;
      }
    }
  }

  var vertexSource = [
    'attribute vec2 aPosition;',
    'void main() { gl_Position = vec4(aPosition, 0.0, 1.0); }'
  ].join('\n');

  var fragmentSource = [
    'precision highp float;',
    'uniform vec2 uResolution;',
    'uniform vec2 uCenter;',
    'uniform float uRadius;',
    'uniform float uRotation;',
    'uniform float uTilt;',
    'uniform float uDark;',
    'uniform sampler2D uAlbedoCloud;',
    'uniform sampler2D uSurfaceData;',
    'const float PI = 3.141592653589793;',
    'const float TAU = 6.283185307179586;',
    'vec3 rotateObject(vec3 n, float angle, float tiltAngle) {',
    '  float ct = cos(tiltAngle), st = sin(tiltAngle);',
    '  float cr = cos(angle), sr = sin(angle);',
    '  float oy = n.y * ct + n.z * st;',
    '  float oz = -n.y * st + n.z * ct;',
    '  return vec3(n.x * cr - oz * sr, oy, n.x * sr + oz * cr);',
    '}',
    'vec3 rotateView(vec3 n, float angle, float tiltAngle) {',
    '  float cr = cos(angle), sr = sin(angle);',
    '  float ox = n.x * cr + n.z * sr;',
    '  float oz = -n.x * sr + n.z * cr;',
    '  float ct = cos(tiltAngle), st = sin(tiltAngle);',
    '  return vec3(ox, n.y * ct - oz * st, n.y * st + oz * ct);',
    '}',
    'vec2 sphereUv(vec3 n) {',
    '  return vec2(atan(n.z, n.x) / TAU + 0.5, 0.5 - asin(clamp(n.y, -1.0, 1.0)) / PI);',
    '}',
    'vec3 aces(vec3 x) {',
    '  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);',
    '}',
    'vec3 finishColor(vec3 color) { return pow(aces(color), vec3(1.0 / 2.2)); }',
    'void main() {',
    '  vec2 p = (gl_FragCoord.xy - uCenter) / uRadius;',
    '  float distanceToCenter = length(p);',
    '  vec3 sunDirection = normalize(vec3(-0.58, 0.48, 0.82));',
    '  if (distanceToCenter > 1.0) {',
    '    float outer = distanceToCenter - 1.0;',
    '    float glow = exp(-outer * 30.0) * (1.0 - smoothstep(0.0, 0.13, outer));',
    '    float directional = clamp(dot(normalize(vec3(p, 0.12)), sunDirection) * 0.5 + 0.5, 0.0, 1.0);',
    '    float twilight = exp(-pow((directional - 0.52) * 4.0, 2.0));',
    '    vec3 glowColor = mix(vec3(1.0, 0.37, 0.12), vec3(1.0, 0.73, 0.43), directional);',
    '    glowColor = mix(glowColor, vec3(1.0, 0.47, 0.20), twilight * 0.28);',
    '    vec2 shadowP = vec2(p.x * 0.88, (p.y + 0.87) * 5.2);',
    '    float shadow = exp(-dot(shadowP, shadowP) * 3.4) * (1.0 - smoothstep(0.0, 0.28, outer));',
    '    float glowAlpha = glow * mix(0.19, 0.28, uDark) * (0.28 + directional * 0.72);',
    '    float shadowAlpha = shadow * mix(0.115, 0.20, uDark);',
    '    float alpha = glowAlpha + shadowAlpha * (1.0 - glowAlpha);',
    '    vec3 color = (glowColor * glowAlpha + vec3(0.26, 0.12, 0.065) * shadowAlpha * (1.0 - glowAlpha)) / max(alpha, 0.0001);',
    '    gl_FragColor = vec4(color, alpha);',
    '    return;',
    '  }',
    '  vec3 viewNormal = vec3(p.x, p.y, sqrt(max(0.0, 1.0 - dot(p, p))));',
    '  vec3 objectNormal = rotateObject(viewNormal, uRotation, uTilt);',
    '  vec2 uv = sphereUv(objectNormal);',
    '  vec2 texel = vec2(1.0 / 1024.0, 1.0 / 512.0);',
    '  vec4 albedoSample = texture2D(uAlbedoCloud, uv);',
    '  vec4 data = texture2D(uSurfaceData, uv);',
    '  float land = smoothstep(0.18, 0.82, data.g);',
    '  float hLeft = texture2D(uSurfaceData, uv - vec2(texel.x * 1.5, 0.0)).r;',
    '  float hRight = texture2D(uSurfaceData, uv + vec2(texel.x * 1.5, 0.0)).r;',
    '  float hDown = texture2D(uSurfaceData, uv - vec2(0.0, texel.y * 1.5)).r;',
    '  float hUp = texture2D(uSurfaceData, uv + vec2(0.0, texel.y * 1.5)).r;',
    '  vec3 east = normalize(cross(objectNormal, vec3(0.0, 1.0, 0.0)) + vec3(0.00001, 0.0, 0.0));',
    '  vec3 north = normalize(cross(east, objectNormal));',
    '  float bumpStrength = mix(5.0, 15.0, land);',
    '  vec3 bumpedObject = normalize(objectNormal - east * (hRight - hLeft) * bumpStrength + north * (hUp - hDown) * bumpStrength);',
    '  vec3 normal = normalize(rotateView(bumpedObject, -uRotation, -uTilt));',
    '  float geometricSun = dot(viewNormal, sunDirection);',
    '  float sunAmount = dot(normal, sunDirection);',
    '  float day = smoothstep(-0.16, 0.24, geometricSun);',
    '  float diffuse = max(sunAmount, 0.0);',
    '  vec3 sunObject = rotateObject(sunDirection, uRotation, uTilt);',
    '  vec2 shadowUv = uv + vec2(-sunObject.x, sunObject.y) * 0.009;',
    '  float cloudShadow = smoothstep(0.20, 0.80, texture2D(uAlbedoCloud, shadowUv).a);',
    '  diffuse *= 1.0 - cloudShadow * 0.24 * day;',
    '  vec3 albedo = pow(albedoSample.rgb, vec3(2.2));',
    '  float hemisphere = normal.y * 0.5 + 0.5;',
    '  vec3 ambient = mix(vec3(0.225, 0.205, 0.19), vec3(0.32, 0.28, 0.235), hemisphere);',
    '  ambient *= mix(1.0, 0.86, uDark);',
    '  vec3 sunColor = vec3(1.0, 0.86, 0.69);',
    '  vec3 color = albedo * (ambient + sunColor * diffuse * 1.24);',
    '  float ocean = 1.0 - land;',
    '  vec3 reflection = reflect(-sunDirection, normal);',
    '  float specular = pow(max(dot(reflection, vec3(0.0, 0.0, 1.0)), 0.0), mix(28.0, 92.0, ocean));',
    '  float roughnessVariation = mix(0.55, 1.0, data.b);',
    '  color += sunColor * specular * ocean * day * 0.64 * roughnessVariation;',
    '  color += sunColor * pow(max(sunAmount, 0.0), 18.0) * land * 0.018;',
    '  vec2 cloudUv = uv + vec2(uRotation * 0.036 / TAU + 0.012, -0.006);',
    '  float cloud = smoothstep(0.16, 0.79, texture2D(uAlbedoCloud, cloudUv).a);',
    '  float cloudSun = smoothstep(-0.25, 0.32, geometricSun);',
    '  vec3 cloudNight = vec3(0.095, 0.087, 0.09);',
    '  vec3 cloudDay = vec3(1.55, 1.36, 1.12);',
    '  vec3 cloudColor = mix(cloudNight, cloudDay, cloudSun);',
    '  cloudColor *= 0.92 + max(sunAmount, 0.0) * 0.16;',
    '  color = mix(color, cloudColor, cloud * mix(0.60, 0.84, cloudSun));',
    '  float fresnel = pow(clamp(1.0 - viewNormal.z, 0.0, 1.0), 3.2);',
    '  float terminator = exp(-pow(geometricSun * 4.2, 2.0));',
    '  vec3 atmosphereDay = vec3(1.0, 0.43, 0.16);',
    '  vec3 atmosphereTwilight = vec3(1.0, 0.19, 0.055);',
    '  vec3 atmosphere = mix(atmosphereTwilight, atmosphereDay, smoothstep(-0.10, 0.50, geometricSun));',
    '  color += atmosphere * fresnel * (0.11 + day * 0.22 + terminator * 0.12);',
    '  float limb = 1.0 - pow(1.0 - viewNormal.z, 5.0) * 0.12;',
    '  color *= limb;',
    '  color = finishColor(color);',
    '  float alpha = clamp((1.0 - distanceToCenter) * uRadius + 0.5, 0.0, 1.0);',
    '  gl_FragColor = vec4(color, alpha);',
    '}'
  ].join('\n');

  var gl = null;
  var program = null;
  var uniforms = {};
  var renderer = 'layered-webgl';

  function fallback(message) {
    renderer = 'static-fallback';
    stage.dataset.renderer = renderer;
    stage.classList.add('is-fallback');
    canvas.style.opacity = '0';
    toggle.disabled = true;
    toggleLabel.textContent = '静态星球';
    toggleIcon.textContent = '●';
    status.textContent = '当前设备使用静态星球';
    canvas.dataset.ready = 'true';
    canvas.dataset.fallback = message || 'WebGL unavailable';
    window.DiguaTerra = {
      getState: function () {
        return { rotation: rotation, tilt: tilt, paused: true, frames: 0, renderer: renderer, textureSamples: 0, landTexels: 0, cloudTexels: 0, surfacePixels: 0, renderMs: 0 };
      },
      setPaused: function () {},
      requestDraw: function () {}
    };
  }

  function compileShader(type, source) {
    var shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      var log = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw new Error(log || 'Shader compilation failed');
    }
    return shader;
  }

  function createTexture(unit, data) {
    var texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, textureWidth, textureHeight, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    return texture;
  }

  function initializeWebGL() {
    gl = canvas.getContext('webgl', {
      alpha: true,
      antialias: true,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: true,
      premultipliedAlpha: false,
      powerPreference: 'high-performance'
    });
    if (!gl) { fallback('WebGL unavailable'); return false; }
    try {
      var vertex = compileShader(gl.VERTEX_SHADER, vertexSource);
      var fragment = compileShader(gl.FRAGMENT_SHADER, fragmentSource);
      program = gl.createProgram();
      gl.attachShader(program, vertex);
      gl.attachShader(program, fragment);
      gl.linkProgram(program);
      gl.deleteShader(vertex);
      gl.deleteShader(fragment);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) || 'Shader link failed');
      gl.useProgram(program);
      var buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
      var position = gl.getAttribLocation(program, 'aPosition');
      gl.enableVertexAttribArray(position);
      gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
      ['uResolution', 'uCenter', 'uRadius', 'uRotation', 'uTilt', 'uDark', 'uAlbedoCloud', 'uSurfaceData'].forEach(function (name) {
        uniforms[name] = gl.getUniformLocation(program, name);
      });
      buildTextures();
      createTexture(0, albedoCloud);
      createTexture(1, surfaceData);
      gl.uniform1i(uniforms.uAlbedoCloud, 0);
      gl.uniform1i(uniforms.uSurfaceData, 1);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.clearColor(0, 0, 0, 0);
      return true;
    } catch (error) {
      fallback(error.message);
      return false;
    }
  }

  function draw() {
    if (!width || !height || !gl || !program) return;
    var started = performance.now();
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(uniforms.uResolution, canvas.width, canvas.height);
    gl.uniform2f(uniforms.uCenter, centerX * pixelRatio, canvas.height - centerY * pixelRatio);
    gl.uniform1f(uniforms.uRadius, radius * pixelRatio);
    gl.uniform1f(uniforms.uRotation, rotation);
    gl.uniform1f(uniforms.uTilt, tilt);
    gl.uniform1f(uniforms.uDark, document.documentElement.getAttribute('data-theme') === 'dark' ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    renderMs = performance.now() - started;
    frames += 1;
    canvas.dataset.frames = String(frames);
    canvas.dataset.rotation = rotation.toFixed(5);
    canvas.dataset.tilt = tilt.toFixed(5);
    canvas.dataset.renderMs = renderMs.toFixed(2);
    canvas.dataset.ready = 'true';
    dirty = false;
  }

  function requestDraw() {
    dirty = true;
    if (frameRequest === null && visible && gl && program) frameRequest = window.requestAnimationFrame(frame);
  }

  function frame(time) {
    frameRequest = null;
    if (!visible) return;
    if (!paused && !dragging && !reduceMotion.matches) {
      if (!lastFrame || time - lastFrame >= 1000 / 24) {
        rotation += 0.00105 * Math.min(50, Math.max(0, time - lastFrame || 16.67));
        lastFrame = time;
        draw();
      }
    } else {
      lastFrame = time;
      if (dirty) draw();
    }
    if ((!paused && !reduceMotion.matches) || dragging || dirty) frameRequest = window.requestAnimationFrame(frame);
  }

  function updateToggle() {
    stage.dataset.paused = String(paused);
    toggle.setAttribute('aria-pressed', String(paused));
    toggleLabel.textContent = paused ? '继续自转' : '暂停自转';
    toggleIcon.textContent = paused ? '▶' : 'Ⅱ';
    toggle.setAttribute('aria-label', paused ? '继续星球自转' : '暂停星球自转');
    status.textContent = paused ? '星球自转已暂停' : '星球自转已继续';
    lastFrame = 0;
    requestDraw();
  }

  function setPaused(next) {
    paused = next;
    updateToggle();
  }

  function resize() {
    if (!gl || !program) return;
    var rect = stage.getBoundingClientRect();
    pixelRatio = Math.min(window.devicePixelRatio || 1, width < 480 ? 1.5 : 1.75);
    width = Math.max(1, rect.width);
    height = Math.max(1, rect.height);
    pixelRatio = Math.min(window.devicePixelRatio || 1, width < 480 ? 1.5 : 1.75);
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    centerX = width * 0.5;
    centerY = height * (width < 480 ? 0.47 : 0.485);
    radius = Math.min(width * 0.46, height * (width < 480 ? 0.425 : 0.45));
    surfacePixels = Math.round(Math.PI * Math.pow(radius * pixelRatio, 2));
    requestDraw();
  }

  canvas.addEventListener('pointerdown', function (event) {
    if (!gl || !program) return;
    dragging = true;
    lastPointer = { x: event.clientX, y: event.clientY };
    canvas.setPointerCapture(event.pointerId);
    canvas.focus({ preventScroll: true });
    stage.classList.add('is-dragging');
    requestDraw();
  });
  canvas.addEventListener('pointermove', function (event) {
    if (!dragging) return;
    rotation += (event.clientX - lastPointer.x) * 0.007;
    tilt = clamp(tilt + (event.clientY - lastPointer.y) * 0.005, -0.95, 0.95);
    lastPointer = { x: event.clientX, y: event.clientY };
    requestDraw();
  });
  function endDrag(event) {
    if (!dragging) return;
    dragging = false;
    stage.classList.remove('is-dragging');
    if (event && canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
    lastFrame = 0;
    requestDraw();
  }
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  canvas.addEventListener('keydown', function (event) {
    if (!gl || !program) return;
    var handled = true;
    if (event.key === 'ArrowLeft') rotation -= 0.09;
    else if (event.key === 'ArrowRight') rotation += 0.09;
    else if (event.key === 'ArrowUp') tilt = clamp(tilt - 0.07, -0.95, 0.95);
    else if (event.key === 'ArrowDown') tilt = clamp(tilt + 0.07, -0.95, 0.95);
    else if (event.key === 'Home') { rotation = initialRotation; tilt = initialTilt; }
    else if (event.key === ' ') { setPaused(!paused); }
    else handled = false;
    if (handled) { event.preventDefault(); requestDraw(); }
  });
  toggle.addEventListener('click', function () { setPaused(!paused); });

  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(stage);
  else window.addEventListener('resize', resize, { passive: true });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
      if (visible) { lastFrame = 0; requestDraw(); }
      else if (frameRequest !== null) { window.cancelAnimationFrame(frameRequest); frameRequest = null; }
    }, { rootMargin: '120px' }).observe(stage);
  }
  document.addEventListener('visibilitychange', function () {
    visible = !document.hidden && stage.getBoundingClientRect().bottom > 0;
    if (visible) { lastFrame = 0; requestDraw(); }
  });
  reduceMotion.addEventListener('change', function () {
    if (reduceMotion.matches) setPaused(true);
    requestDraw();
  });
  if ('MutationObserver' in window) {
    new MutationObserver(requestDraw).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  }
  canvas.addEventListener('webglcontextlost', function (event) {
    event.preventDefault();
    if (frameRequest !== null) window.cancelAnimationFrame(frameRequest);
    frameRequest = null;
    fallback('WebGL context lost');
  });

  if (!initializeWebGL()) return;
  stage.dataset.renderer = renderer;
  stage.dataset.textureSize = textureWidth + 'x' + textureHeight;
  updateToggle();
  resize();

  window.DiguaTerra = {
    getState: function () {
      return {
        rotation: rotation,
        tilt: tilt,
        paused: paused,
        frames: frames,
        renderer: renderer,
        textureSamples: textureWidth * textureHeight,
        landTexels: landTexels,
        cloudTexels: cloudTexels,
        surfacePixels: surfacePixels,
        radius: radius,
        renderMs: renderMs,
        terrainNormalMap: true,
        independentClouds: true,
        cloudShadows: true,
        atmosphericRim: true
      };
    },
    setPaused: setPaused,
    requestDraw: requestDraw
  };
})();

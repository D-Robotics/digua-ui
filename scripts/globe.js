/* Digua UI · 抽象地瓜橙陶瓷星球
   连续纹理由确定性噪声生成，不使用地理数据，不表示真实行政边界或地点。 */
(function () {
  'use strict';

  var stage = document.getElementById('terraGlobe');
  if (!stage) return;
  var canvas = document.getElementById('terraGlobeCanvas');
  var toggle = document.getElementById('terraGlobeToggle');
  var toggleLabel = document.getElementById('terraGlobeToggleLabel');
  var toggleIcon = document.getElementById('terraGlobeToggleIcon');
  var status = document.getElementById('terraGlobeStatus');
  var context = canvas.getContext('2d', { alpha: true });
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  if (!context) {
    stage.classList.add('is-fallback');
    toggle.disabled = true;
    toggleLabel.textContent = '静态星球';
    return;
  }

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
  var centerX = 0;
  var centerY = 0;
  var radius = 0;
  var renderMs = 0;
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

  var random = randomFactory(20261219);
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

  /* 大尺度连续地形只决定色面，不再把地形离散成点阵。 */
  function terrain(x, y, z) {
    var warpX = noise(x * 0.82 + 4.1, y * 0.82 - 1.3, z * 0.82 + 2.6) * 0.24;
    var warpY = noise(x * 0.82 - 3.4, y * 0.82 + 5.2, z * 0.82 - 0.8) * 0.24;
    var continental = noise(x * 1.14 + warpX + 1.7, y * 1.14 + warpY - 2.4, z * 1.14 + 0.9);
    var detail = noise(x * 3.15 - 2.1, y * 3.15 + 0.7, z * 3.15 + 3.8) * 0.28;
    var coast = noise(x * 7.4 + 1.2, y * 7.4 + 4.6, z * 7.4 - 2.7) * 0.09;
    return continental + detail + coast;
  }

  function mixColor(from, to, amount) {
    return [
      lerp(from[0], to[0], amount),
      lerp(from[1], to[1], amount),
      lerp(from[2], to[2], amount)
    ];
  }

  /* 橙、杏、奶油白构成连续材质；色彩只来自程序纹理，不读取地图或图片。 */
  var textureWidth = 1024;
  var textureHeight = 512;
  var texture = new Uint8Array(textureWidth * textureHeight * 4);
  var ivoryTexels = 0;

  function buildTexture() {
    for (var y = 0; y < textureHeight; y += 1) {
      var latitude = (0.5 - y / (textureHeight - 1)) * Math.PI;
      var ny = Math.sin(latitude);
      var ring = Math.cos(latitude);
      for (var x = 0; x < textureWidth; x += 1) {
        var longitude = (x / textureWidth - 0.5) * TAU;
        var nx = Math.cos(longitude) * ring;
        var nz = Math.sin(longitude) * ring;
        var elevation = terrain(nx, ny, nz);
        var macro = noise(nx * 2.35 + 1.8, ny * 2.35 - 3.1, nz * 2.35 + 4.2);
        var fine = noise(nx * 18.2 - 4.6, ny * 18.2 + 2.7, nz * 18.2 - 1.4);
        var ivory = smoothstep(-0.075, 0.065, elevation);
        var coastalLight = smoothstep(-0.19, -0.035, elevation) * (1 - ivory);

        var oceanTone = clamp(0.53 + macro * 0.52 + fine * 0.055, 0, 1);
        var ocean = mixColor([213, 70, 31], [255, 133, 66], oceanTone);
        ocean = mixColor(ocean, [255, 166, 100], coastalLight * 0.38);

        var ivoryTone = clamp(0.55 + macro * 0.35 + fine * 0.065 + elevation * 0.12, 0, 1);
        var land = mixColor([255, 188, 126], [255, 241, 214], ivoryTone);
        var color = mixColor(ocean, land, ivory);
        var offset = (y * textureWidth + x) * 4;
        texture[offset] = Math.round(color[0]);
        texture[offset + 1] = Math.round(color[1]);
        texture[offset + 2] = Math.round(color[2]);
        texture[offset + 3] = 255;
        if (ivory > 0.72) ivoryTexels += 1;
      }
    }
  }

  /* 只在尺寸或倾角变化时重建投影；自转每帧仅平移纹理坐标。 */
  var surface = document.createElement('canvas');
  var surfaceContext = surface.getContext('2d', { alpha: true });
  var surfaceImage = null;
  var sourceX = new Float32Array(0);
  var sourceY = new Uint16Array(0);
  var shading = new Uint8Array(0);
  var specular = new Uint8Array(0);
  var coverage = new Uint8Array(0);
  var projectionTilt = null;
  var surfacePixels = 0;

  function buildProjection() {
    var ratio = Math.min(window.devicePixelRatio || 1, 1.5);
    var size = clamp(Math.ceil(radius * 2 * ratio), 280, 720);
    surface.width = size;
    surface.height = size;
    surfaceImage = surfaceContext.createImageData(size, size);
    var count = size * size;
    sourceX = new Float32Array(count);
    sourceY = new Uint16Array(count);
    shading = new Uint8Array(count);
    specular = new Uint8Array(count);
    coverage = new Uint8Array(count);
    surfacePixels = 0;

    var cosineTilt = Math.cos(tilt), sineTilt = Math.sin(tilt);
    var half = size / 2;
    for (var y = 0; y < size; y += 1) {
      var ny = (half - y - 0.5) / half;
      for (var x = 0; x < size; x += 1) {
        var nx = (x + 0.5 - half) / half;
        var distance = Math.sqrt(nx * nx + ny * ny);
        var alpha = clamp((1 - distance) * half + 0.5, 0, 1);
        if (alpha <= 0) continue;
        var nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
        var objectY = ny * cosineTilt + nz * sineTilt;
        var objectZ = -ny * sineTilt + nz * cosineTilt;
        var u = Math.atan2(objectZ, nx) / TAU + 0.5;
        var v = 0.5 - Math.asin(clamp(objectY, -1, 1)) / Math.PI;
        var i = y * size + x;
        sourceX[i] = (u - Math.floor(u)) * textureWidth;
        sourceY[i] = clamp(Math.floor(v * textureHeight), 0, textureHeight - 1);

        /* 左上方宽主光与柔和镜面反射，暗部仍保留橙色而非变黑。 */
        var diffuse = clamp(nx * -0.34 + ny * 0.48 + nz * 0.84, 0, 1);
        var edge = Math.pow(1 - nz, 2);
        var light = clamp(0.72 + diffuse * 0.34 - edge * 0.10, 0.58, 1.06);
        var halfLight = clamp(nx * -0.22 + ny * 0.35 + nz * 0.91, 0, 1);
        var sheen = Math.pow(halfLight, 30) * 64 + Math.pow(diffuse, 6) * 7;
        shading[i] = Math.round(light * 240);
        specular[i] = Math.round(sheen);
        coverage[i] = Math.round(alpha * 255);
        surfacePixels += 1;
      }
    }
    projectionTilt = tilt;
  }

  function drawSurface() {
    if (projectionTilt !== tilt || !surfaceImage) buildProjection();
    var pixels = surfaceImage.data;
    var offset = ((rotation / TAU) % 1) * textureWidth;
    if (offset < 0) offset += textureWidth;

    for (var i = 0, p = 0; i < coverage.length; i += 1, p += 4) {
      if (!coverage[i]) continue;
      var u = sourceX[i] + offset;
      if (u >= textureWidth) u -= textureWidth;
      var source = (sourceY[i] * textureWidth + Math.floor(u)) * 4;
      var light = shading[i] / 240;
      var highlight = specular[i];
      pixels[p] = Math.min(255, texture[source] * light + highlight);
      pixels[p + 1] = Math.min(255, texture[source + 1] * light + highlight * 0.94);
      pixels[p + 2] = Math.min(255, texture[source + 2] * light + highlight * 0.84);
      pixels[p + 3] = coverage[i];
    }
    surfaceContext.putImageData(surfaceImage, 0, 0);
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';
    context.drawImage(surface, centerX - radius, centerY - radius, radius * 2, radius * 2);
  }

  function drawAtmosphere() {
    var halo = context.createRadialGradient(
      centerX - radius * 0.16, centerY - radius * 0.20, radius * 0.20,
      centerX, centerY, radius * 1.38
    );
    halo.addColorStop(0, 'rgba(255,170,110,0.14)');
    halo.addColorStop(0.52, 'rgba(255,132,70,0.075)');
    halo.addColorStop(0.82, 'rgba(255,113,52,0.025)');
    halo.addColorStop(1, 'rgba(255,105,40,0)');
    context.fillStyle = halo;
    context.fillRect(0, 0, width, height);

    /* 用暖色软阴影把球体落在首屏，而不是再套一层技术卡片。 */
    context.save();
    context.translate(centerX, centerY + radius * 0.76);
    context.scale(1, 0.22);
    var shadow = context.createRadialGradient(0, 0, radius * 0.12, 0, 0, radius * 0.78);
    shadow.addColorStop(0, 'rgba(112,48,22,0.16)');
    shadow.addColorStop(0.55, 'rgba(139,64,30,0.07)');
    shadow.addColorStop(1, 'rgba(139,64,30,0)');
    context.fillStyle = shadow;
    context.fillRect(-radius, -radius, radius * 2, radius * 2);
    context.restore();
  }

  function draw() {
    if (!width || !height) return;
    var started = performance.now();
    context.clearRect(0, 0, width, height);
    drawAtmosphere();
    drawSurface();
    renderMs = performance.now() - started;
    frames += 1;
    canvas.dataset.frames = String(frames);
    canvas.dataset.rotation = rotation.toFixed(5);
    canvas.dataset.tilt = tilt.toFixed(5);
    canvas.dataset.renderMs = renderMs.toFixed(2);
    dirty = false;
  }

  function requestDraw() {
    dirty = true;
    if (frameRequest === null && visible) frameRequest = window.requestAnimationFrame(frame);
  }

  function frame(time) {
    frameRequest = null;
    if (!visible) return;
    if (!paused && !dragging && !reduceMotion.matches) {
      if (!lastFrame || time - lastFrame >= 1000 / 24) {
        rotation += 0.00125 * Math.min(50, time - lastFrame || 16.67);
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
    var rect = stage.getBoundingClientRect();
    var ratio = Math.min(window.devicePixelRatio || 1, 2);
    width = Math.max(1, rect.width);
    height = Math.max(1, rect.height);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    /* CSS 始终跟随容器；不在元素上写死像素尺寸，避免视口切换瞬间撑宽页面。 */
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    centerX = width * 0.5;
    centerY = height * (width < 480 ? 0.47 : 0.485);
    radius = Math.min(width * 0.46, height * (width < 480 ? 0.425 : 0.45));
    projectionTilt = null;
    requestDraw();
  }

  canvas.addEventListener('pointerdown', function (event) {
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

  buildTexture();
  stage.dataset.renderer = 'continuous-surface';
  stage.dataset.textureSize = textureWidth + 'x' + textureHeight;
  canvas.dataset.ready = 'true';
  updateToggle();
  resize();

  window.DiguaTerra = {
    getState: function () {
      return {
        rotation: rotation,
        tilt: tilt,
        paused: paused,
        frames: frames,
        renderer: 'continuous-surface',
        textureSamples: textureWidth * textureHeight,
        ivoryTexels: ivoryTexels,
        surfacePixels: surfacePixels,
        radius: radius,
        renderMs: renderMs
      };
    },
    setPaused: setPaused,
    requestDraw: requestDraw
  };
})();

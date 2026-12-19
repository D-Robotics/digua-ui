/* Digua UI · 抽象地瓜橙点阵星球
   地形由确定性噪声生成，不使用地理数据，不表示真实行政边界或地点。 */
(function () {
  'use strict';

  var stage = document.getElementById('terraGlobe');
  if (!stage) return;
  var canvas = document.getElementById('terraGlobeCanvas');
  var toggle = document.getElementById('terraGlobeToggle');
  var toggleLabel = document.getElementById('terraGlobeToggleLabel');
  var toggleIcon = document.getElementById('terraGlobeToggleIcon');
  var status = document.getElementById('terraGlobeStatus');
  var context = canvas.getContext('2d');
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
  var visibleLandPoints = 0;
  var renderMs = 0;
  var lastPointer = { x: 0, y: 0 };

  function clamp(value, minimum, maximum) {
    return Math.max(minimum, Math.min(maximum, value));
  }

  function smoothstep(minimum, maximum, value) {
    var amount = clamp((value - minimum) / (maximum - minimum), 0, 1);
    return amount * amount * (3 - 2 * amount);
  }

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

  function lerp(start, end, amount) { return start + amount * (end - start); }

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

  /* 大尺度噪声决定完整陆块，高频只负责海岸细节，避免碎成均匀噪点。 */
  function terrain(x, y, z) {
    var warpX = noise(x * 0.82 + 4.1, y * 0.82 - 1.3, z * 0.82 + 2.6) * 0.24;
    var warpY = noise(x * 0.82 - 3.4, y * 0.82 + 5.2, z * 0.82 - 0.8) * 0.24;
    var continental = noise(x * 1.14 + warpX + 1.7, y * 1.14 + warpY - 2.4, z * 1.14 + 0.9);
    var detail = noise(x * 3.15 - 2.1, y * 3.15 + 0.7, z * 3.15 + 3.8) * 0.28;
    var coast = noise(x * 7.4 + 1.2, y * 7.4 + 4.6, z * 7.4 - 2.7) * 0.09;
    return continental + detail + coast;
  }

  var landPoints = [];
  var oceanPoints = [];
  var pointCount = 52000;
  var goldenAngle = Math.PI * (3 - Math.sqrt(5));
  for (var pointIndex = 0; pointIndex < pointCount; pointIndex += 1) {
    var py = 1 - pointIndex / (pointCount - 1) * 2;
    var ring = Math.sqrt(Math.max(0, 1 - py * py));
    var angle = goldenAngle * pointIndex;
    var px = Math.cos(angle) * ring;
    var pz = Math.sin(angle) * ring;
    var elevation = terrain(px, py, pz);
    var point = {
      x: px, y: py, z: pz,
      size: 0.78 + random() * 0.72,
      tone: random(),
      elevation: elevation
    };
    if (elevation > -0.035) landPoints.push(point);
    else if (pointIndex % 7 === 0) oceanPoints.push(point);
  }

  /* 单帧只投影一次；颜色分桶合批，避免高密度点阵逐点切换样式。 */
  var landColors = [
    [88, 28, 13, 0.42], [103, 31, 13, 0.48], [119, 34, 12, 0.55],
    [139, 38, 12, 0.63], [160, 43, 12, 0.70], [181, 49, 13, 0.77],
    [204, 56, 14, 0.82], [224, 65, 16, 0.88], [241, 78, 22, 0.92],
    [250, 96, 35, 0.95], [255, 119, 53, 0.97], [255, 145, 77, 0.98],
    [255, 172, 107, 0.99], [255, 198, 143, 1]
  ];
  var oceanColors = [
    [102, 37, 18, 0.055], [123, 40, 17, 0.075],
    [150, 47, 18, 0.105], [177, 56, 20, 0.14]
  ];

  function project(point) {
    var cosineY = Math.cos(rotation), sineY = Math.sin(rotation);
    var x = point.x * cosineY + point.z * sineY;
    var z = -point.x * sineY + point.z * cosineY;
    var cosineX = Math.cos(tilt), sineX = Math.sin(tilt);
    var y = point.y * cosineX - z * sineX;
    var depth = point.y * sineX + z * cosineX;
    return {
      x: centerX + x * radius,
      y: centerY - y * radius,
      nx: x,
      ny: y,
      z: depth
    };
  }

  function drawPointField(points, colors, land) {
    var paths = colors.map(function () { return new Path2D(); });
    var visibleCount = 0;
    points.forEach(function (point) {
      var projected = project(point);
      if (projected.z < 0.005) return;
      visibleCount += 1;

      /* 左上方主光、正前方补光；右下方保留暗面，形成完整球体体积。 */
      var diffuse = projected.nx * -0.38 + projected.ny * 0.38 + projected.z * 0.84;
      var daylight = smoothstep(-0.55, 0.9, diffuse);
      var limb = smoothstep(0.0, 0.3, projected.z);
      var tonalVariation = (point.tone - 0.5) * (land ? 0.14 : 0.05);
      var elevationLight = land ? clamp((point.elevation + 0.2) * 0.12, -0.025, 0.055) : 0;
      var lightness = clamp(0.11 + daylight * 0.79 + limb * 0.06 + tonalVariation + elevationLight, 0, 0.999);
      var bucket = Math.min(colors.length - 1, Math.floor(lightness * colors.length));
      var size = point.size * (land ? 0.84 + daylight * 0.28 : 0.62) * (0.82 + projected.z * 0.18);
      paths[bucket].moveTo(projected.x + size, projected.y);
      paths[bucket].arc(projected.x, projected.y, size, 0, TAU);
    });
    paths.forEach(function (path, index) {
      var color = colors[index];
      context.fillStyle = 'rgba(' + color[0] + ',' + color[1] + ',' + color[2] + ',' + color[3] + ')';
      context.fill(path);
    });
    return visibleCount;
  }

  function drawAtmosphere() {
    var halo = context.createRadialGradient(
      centerX - radius * 0.18, centerY - radius * 0.2, radius * 0.42,
      centerX, centerY, radius * 1.42
    );
    halo.addColorStop(0, 'rgba(255,100,35,0.105)');
    halo.addColorStop(0.56, 'rgba(255,91,26,0.055)');
    halo.addColorStop(0.82, 'rgba(255,83,20,0.018)');
    halo.addColorStop(1, 'rgba(255,83,20,0)');
    context.fillStyle = halo;
    context.fillRect(0, 0, width, height);
  }

  function drawSphereBase() {
    var ocean = context.createRadialGradient(
      centerX - radius * 0.38, centerY - radius * 0.42, radius * 0.04,
      centerX + radius * 0.12, centerY + radius * 0.12, radius * 1.08
    );
    ocean.addColorStop(0, '#2a160e');
    ocean.addColorStop(0.35, '#180e09');
    ocean.addColorStop(0.72, '#0b0705');
    ocean.addColorStop(1, '#030202');
    context.beginPath();
    context.arc(centerX, centerY, radius, 0, TAU);
    context.fillStyle = ocean;
    context.fill();
  }

  function drawLighting() {
    context.save();
    context.beginPath();
    context.arc(centerX, centerY, radius - 0.4, 0, TAU);
    context.clip();

    var terminator = context.createLinearGradient(
      centerX - radius * 0.7, centerY - radius * 0.72,
      centerX + radius * 0.72, centerY + radius * 0.62
    );
    terminator.addColorStop(0, 'rgba(0,0,0,0)');
    terminator.addColorStop(0.48, 'rgba(0,0,0,0.015)');
    terminator.addColorStop(0.76, 'rgba(0,0,0,0.16)');
    terminator.addColorStop(1, 'rgba(0,0,0,0.34)');
    context.fillStyle = terminator;
    context.fillRect(centerX - radius, centerY - radius, radius * 2, radius * 2);

    var edgeShade = context.createRadialGradient(centerX, centerY, radius * 0.64, centerX, centerY, radius);
    edgeShade.addColorStop(0, 'rgba(0,0,0,0)');
    edgeShade.addColorStop(0.82, 'rgba(0,0,0,0.045)');
    edgeShade.addColorStop(1, 'rgba(0,0,0,0.32)');
    context.fillStyle = edgeShade;
    context.fillRect(centerX - radius, centerY - radius, radius * 2, radius * 2);
    context.restore();

    var rim = context.createLinearGradient(
      centerX - radius * 0.72, centerY - radius * 0.8,
      centerX + radius * 0.72, centerY + radius * 0.8
    );
    rim.addColorStop(0, 'rgba(255,178,111,0.72)');
    rim.addColorStop(0.28, 'rgba(255,117,47,0.38)');
    rim.addColorStop(0.62, 'rgba(255,87,24,0.09)');
    rim.addColorStop(1, 'rgba(255,76,18,0.025)');
    context.beginPath();
    context.arc(centerX, centerY, radius + 0.2, 0, TAU);
    context.strokeStyle = rim;
    context.lineWidth = 1.15;
    context.stroke();

    context.beginPath();
    context.arc(centerX, centerY, radius + 1.6, Math.PI * 0.94, Math.PI * 1.67);
    context.strokeStyle = 'rgba(255,116,49,0.11)';
    context.lineWidth = 5;
    context.stroke();
  }

  function draw() {
    if (!width || !height) return;
    var started = performance.now();
    context.clearRect(0, 0, width, height);
    drawAtmosphere();
    drawSphereBase();

    context.save();
    context.beginPath();
    context.arc(centerX, centerY, radius - 0.25, 0, TAU);
    context.clip();
    drawPointField(oceanPoints, oceanColors, false);
    visibleLandPoints = drawPointField(landPoints, landColors, true);
    context.restore();
    drawLighting();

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
      if (!lastFrame || time - lastFrame >= 1000 / 30) {
        rotation += 0.00125 * Math.min(40, time - lastFrame || 16.67);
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

  stage.dataset.landPoints = String(landPoints.length);
  stage.dataset.oceanPoints = String(oceanPoints.length);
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
        landPoints: landPoints.length,
        oceanPoints: oceanPoints.length,
        visibleLandPoints: visibleLandPoints,
        radius: radius,
        renderMs: renderMs
      };
    },
    setPaused: setPaused,
    requestDraw: requestDraw
  };
})();

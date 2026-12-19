/* Digua UI · 抽象橙色点阵星球
   地形由确定性噪声生成，不使用地理数据，不表示真实行政边界或地点。 */
(function () {
  'use strict';

  var stage = document.getElementById('terraGlobe');
  if (!stage) return;
  var canvas = document.getElementById('terraGlobeCanvas');
  var toggle = document.getElementById('terraGlobeToggle');
  var toggleLabel = document.getElementById('terraGlobeToggleLabel');
  var toggleIcon = document.getElementById('terraGlobeToggleIcon');
  var rotationLabel = document.getElementById('terraGlobeRotation');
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
  var rotation = -0.58;
  var tilt = 0.34;
  var paused = reduceMotion.matches;
  var dragging = false;
  var visible = true;
  var dirty = true;
  var frameRequest = null;
  var lastFrame = 0;
  var lastReadout = 0;
  var frames = 0;
  var width = 0;
  var height = 0;
  var centerX = 0;
  var centerY = 0;
  var radius = 0;
  var lastPointer = { x: 0, y: 0 };
  var rgb = '255, 99, 42';

  function clamp(value, minimum, maximum) {
    return Math.max(minimum, Math.min(maximum, value));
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

  function noise(x, y, z) {
    var floorX = Math.floor(x), floorY = Math.floor(y), floorZ = Math.floor(z);
    var ix = floorX & 255, iy = floorY & 255, iz = floorZ & 255;
    x -= floorX; y -= floorY; z -= floorZ;
    var u = fade(x), v = fade(y), w = fade(z);
    var a = permutation[ix] + iy, aa = permutation[a] + iz, ab = permutation[a + 1] + iz;
    var b = permutation[ix + 1] + iy, ba = permutation[b] + iz, bb = permutation[b + 1] + iz;
    function lerp(start, end, amount) { return start + amount * (end - start); }
    return lerp(
      lerp(
        lerp(gradient(permutation[aa], x, y, z), gradient(permutation[ba], x - 1, y, z), u),
        lerp(gradient(permutation[ab], x, y - 1, z), gradient(permutation[bb], x - 1, y - 1, z), u), v
      ),
      lerp(
        lerp(gradient(permutation[aa + 1], x, y, z - 1), gradient(permutation[ba + 1], x - 1, y, z - 1), u),
        lerp(gradient(permutation[ab + 1], x, y - 1, z - 1), gradient(permutation[bb + 1], x - 1, y - 1, z - 1), u), v
      ), w
    );
  }

  function terrain(x, y, z) {
    var total = 0;
    var amplitude = 0.58;
    var frequency = 1.32;
    for (var octave = 0; octave < 4; octave += 1) {
      total += amplitude * noise(x * frequency + 1.7, y * frequency - 2.4, z * frequency + 0.9);
      frequency *= 2.03;
      amplitude *= 0.49;
    }
    return total;
  }

  var landPoints = [];
  var oceanPoints = [];
  var stars = [];
  var pointCount = 7600;
  var goldenAngle = Math.PI * (3 - Math.sqrt(5));
  for (var pointIndex = 0; pointIndex < pointCount; pointIndex += 1) {
    var py = 1 - pointIndex / (pointCount - 1) * 2;
    var ring = Math.sqrt(Math.max(0, 1 - py * py));
    var angle = goldenAngle * pointIndex;
    var px = Math.cos(angle) * ring;
    var pz = Math.sin(angle) * ring;
    var point = { x: px, y: py, z: pz, size: 0.7 + random() * 0.75, tone: random() };
    if (terrain(px, py, pz) > 0.045) landPoints.push(point);
    else if (pointIndex % 5 === 0) oceanPoints.push(point);
  }
  for (var starIndex = 0; starIndex < 86; starIndex += 1) {
    stars.push({ x: random(), y: random(), size: 0.35 + random() * 0.85, alpha: 0.08 + random() * 0.24 });
  }

  function normalize(vector) {
    var length = Math.hypot(vector.x, vector.y, vector.z) || 1;
    return { x: vector.x / length, y: vector.y / length, z: vector.z / length };
  }

  var anchors = [
    normalize({ x: -0.56, y: 0.34, z: 0.76 }),
    normalize({ x: 0.2, y: 0.58, z: 0.79 }),
    normalize({ x: 0.69, y: -0.12, z: 0.71 }),
    normalize({ x: -0.28, y: -0.56, z: 0.78 })
  ];
  var routes = [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2]];

  function project(point) {
    var cosineY = Math.cos(rotation), sineY = Math.sin(rotation);
    var x = point.x * cosineY + point.z * sineY;
    var z = -point.x * sineY + point.z * cosineY;
    var cosineX = Math.cos(tilt), sineX = Math.sin(tilt);
    var y = point.y * cosineX - z * sineX;
    var depth = point.y * sineX + z * cosineX;
    var perspective = 3.8 / (3.8 - depth);
    return {
      x: centerX + x * radius * perspective,
      y: centerY - y * radius * perspective,
      z: depth,
      scale: perspective
    };
  }

  function routePoint(route, amount) {
    var start = anchors[route[0]], end = anchors[route[1]];
    var dot = clamp(start.x * end.x + start.y * end.y + start.z * end.z, -1, 1);
    var omega = Math.acos(dot);
    var sine = Math.sin(omega) || 1;
    var a = Math.sin((1 - amount) * omega) / sine;
    var b = Math.sin(amount * omega) / sine;
    var elevation = 1 + Math.sin(Math.PI * amount) * 0.12;
    return project({
      x: (start.x * a + end.x * b) * elevation,
      y: (start.y * a + end.y * b) * elevation,
      z: (start.z * a + end.z * b) * elevation
    });
  }

  function drawOrbit(orbitRadius, squash, angle, alpha) {
    context.save();
    context.translate(centerX, centerY);
    context.rotate(angle);
    context.scale(1, squash);
    context.beginPath();
    context.arc(0, 0, orbitRadius, 0, TAU);
    context.strokeStyle = 'rgba(' + rgb + ',' + alpha + ')';
    context.lineWidth = 0.8;
    context.stroke();
    context.restore();
  }

  function drawPoints(points, land, time) {
    var buckets = land ? 7 : 3;
    for (var bucket = 0; bucket < buckets; bucket += 1) {
      var alpha = land ? 0.24 + bucket * 0.115 : 0.045 + bucket * 0.035;
      context.fillStyle = 'rgba(' + rgb + ',' + alpha + ')';
      context.beginPath();
      points.forEach(function (point) {
        var projected = project(point);
        if (projected.z < -0.03) return;
        var light = clamp((projected.z + 0.28) / 1.18, 0, 0.999);
        var pointBucket = Math.min(buckets - 1, Math.floor((land ? light * 0.82 + point.tone * 0.18 : light) * buckets));
        if (pointBucket !== bucket) return;
        var shimmer = land ? 1 + Math.sin(time * 0.0007 + point.tone * 12) * 0.06 : 1;
        var size = point.size * projected.scale * shimmer * (land ? 1 : 0.72);
        context.moveTo(projected.x + size, projected.y);
        context.arc(projected.x, projected.y, size, 0, TAU);
      });
      context.fill();
    }
  }

  function drawRoutes(time) {
    routes.forEach(function (route, routeIndex) {
      var drawing = false;
      context.beginPath();
      for (var step = 0; step <= 48; step += 1) {
        var projected = routePoint(route, step / 48);
        if (projected.z < 0.04) { drawing = false; continue; }
        if (!drawing) context.moveTo(projected.x, projected.y);
        else context.lineTo(projected.x, projected.y);
        drawing = true;
      }
      context.strokeStyle = 'rgba(' + rgb + ',0.34)';
      context.lineWidth = 0.85;
      context.stroke();

      var progress = reduceMotion.matches ? 0.58 : (time * 0.000085 + routeIndex * 0.217) % 1;
      var pulse = routePoint(route, progress);
      if (pulse.z > 0.04) {
        context.beginPath();
        context.arc(pulse.x, pulse.y, 5.5 * pulse.scale, 0, TAU);
        context.fillStyle = 'rgba(' + rgb + ',0.12)';
        context.fill();
        context.beginPath();
        context.arc(pulse.x, pulse.y, 1.65 * pulse.scale, 0, TAU);
        context.fillStyle = 'rgba(255,232,216,0.96)';
        context.fill();
      }
    });

    anchors.forEach(function (anchor, anchorIndex) {
      var projected = project(anchor);
      if (projected.z < 0.08) return;
      context.beginPath();
      context.arc(projected.x, projected.y, 8, 0, TAU);
      context.strokeStyle = 'rgba(' + rgb + ',0.26)';
      context.lineWidth = 0.8;
      context.stroke();
      context.beginPath();
      context.arc(projected.x, projected.y, 2.2, 0, TAU);
      context.fillStyle = 'rgba(255,225,205,0.95)';
      context.fill();
      if (width > 480) {
        context.fillStyle = 'rgba(247,222,207,0.68)';
        context.font = '500 8px "JetBrains Mono", monospace';
        context.fillText('NODE 0' + (anchorIndex + 1), projected.x + 12, projected.y - 9);
      }
    });
  }

  function draw(time) {
    if (!width || !height) return;
    context.clearRect(0, 0, width, height);
    stars.forEach(function (star) {
      context.beginPath();
      context.arc(star.x * width, star.y * height, star.size, 0, TAU);
      context.fillStyle = 'rgba(255,214,190,' + star.alpha + ')';
      context.fill();
    });

    var halo = context.createRadialGradient(centerX, centerY, radius * 0.55, centerX, centerY, radius * 1.42);
    halo.addColorStop(0, 'rgba(' + rgb + ',0.02)');
    halo.addColorStop(0.72, 'rgba(' + rgb + ',0.075)');
    halo.addColorStop(1, 'rgba(' + rgb + ',0)');
    context.fillStyle = halo;
    context.fillRect(0, 0, width, height);

    drawOrbit(radius * 1.28, 0.29, -0.24, 0.2);
    drawOrbit(radius * 1.17, 0.42, 0.76, 0.1);

    var ocean = context.createRadialGradient(
      centerX - radius * 0.34, centerY - radius * 0.4, radius * 0.08,
      centerX, centerY, radius * 1.04
    );
    ocean.addColorStop(0, '#271108');
    ocean.addColorStop(0.52, '#120a06');
    ocean.addColorStop(1, '#050403');
    context.beginPath();
    context.arc(centerX, centerY, radius, 0, TAU);
    context.fillStyle = ocean;
    context.fill();
    context.strokeStyle = 'rgba(' + rgb + ',0.22)';
    context.lineWidth = 0.9;
    context.stroke();

    context.save();
    context.beginPath();
    context.arc(centerX, centerY, radius * 1.04, 0, TAU);
    context.clip();
    drawPoints(oceanPoints, false, time);
    drawPoints(landPoints, true, time);
    drawRoutes(time);
    context.restore();

    frames += 1;
    canvas.dataset.frames = String(frames);
    canvas.dataset.rotation = rotation.toFixed(5);
    canvas.dataset.tilt = tilt.toFixed(5);
    if (time - lastReadout > 160 || dirty) {
      var degrees = ((rotation * 180 / Math.PI) % 360 + 360) % 360;
      rotationLabel.textContent = 'ROT ' + degrees.toFixed(1).padStart(5, '0') + '°';
      lastReadout = time;
    }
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
        rotation += 0.0018 * Math.min(40, time - lastFrame || 16.67);
        lastFrame = time;
        draw(time);
      }
    } else {
      lastFrame = time;
      if (dirty) draw(time);
    }
    if ((!paused && !reduceMotion.matches) || dragging || dirty) frameRequest = window.requestAnimationFrame(frame);
  }

  function updateToggle() {
    stage.dataset.paused = String(paused);
    toggle.setAttribute('aria-pressed', String(paused));
    toggleLabel.textContent = paused ? '继续自转' : '暂停自转';
    toggleIcon.textContent = paused ? '▶' : 'Ⅱ';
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
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    centerX = width * 0.5;
    centerY = height * (width < 480 ? 0.48 : 0.5);
    radius = Math.min(width * 0.39, height * 0.37);
    rgb = getComputedStyle(stage).getPropertyValue('--terra-rgb').trim() || rgb;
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
    rotation += (event.clientX - lastPointer.x) * 0.008;
    tilt = clamp(tilt + (event.clientY - lastPointer.y) * 0.006, -0.95, 0.95);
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
    else if (event.key === 'Home') { rotation = -0.58; tilt = 0.34; }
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
      return { rotation: rotation, tilt: tilt, paused: paused, frames: frames, landPoints: landPoints.length, oceanPoints: oceanPoints.length };
    },
    setPaused: setPaused,
    requestDraw: requestDraw
  };
})();

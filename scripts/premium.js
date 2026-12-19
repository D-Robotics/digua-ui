/* Digua UI · Premium interaction layer
   零依赖：阅读进度、共享指针光与按钮局部涟漪。 */
(function () {
  'use strict';

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var canHover = window.matchMedia('(hover: hover)');

  /* 阅读进度只写 transform；滚动监听被动化，每帧最多更新一次。 */
  var progress = document.createElement('div');
  progress.id = 'scrollProgress';
  progress.className = 'dg-scroll-progress';
  progress.setAttribute('aria-hidden', 'true');
  document.body.appendChild(progress);
  var scrollRaf = null;
  function updateProgress() {
    var max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    var value = Math.min(1, Math.max(0, window.scrollY / max));
    progress.style.transform = 'scaleX(' + value.toFixed(4) + ')';
    scrollRaf = null;
  }
  function requestProgress() {
    if (scrollRaf === null) scrollRaf = requestAnimationFrame(updateProgress);
  }
  window.addEventListener('scroll', requestProgress, { passive: true });
  window.addEventListener('resize', requestProgress, { passive: true });
  updateProgress();

  /* 所有面板共享一套坐标协议，避免各组件各自实现光照。 */
  if (canHover.matches && !reduceMotion.matches) {
    var glowRaf = null;
    var glowEvent = null;
    document.addEventListener('pointermove', function (event) {
      var target = event.target.closest('.component-block__body, .dg-card, .dg-table-wrap, .dg-datagrid');
      if (!target) return;
      glowEvent = { target: target, x: event.clientX, y: event.clientY };
      if (glowRaf !== null) return;
      glowRaf = requestAnimationFrame(function () {
        var rect = glowEvent.target.getBoundingClientRect();
        glowEvent.target.style.setProperty('--dg-glow-x', (glowEvent.x - rect.left).toFixed(1) + 'px');
        glowEvent.target.style.setProperty('--dg-glow-y', (glowEvent.y - rect.top).toFixed(1) + 'px');
        glowRaf = null;
      });
    }, { passive: true });
  }

  /* 涟漪限制在按钮局部，480ms 后删除；不是全屏粒子装饰。 */
  document.addEventListener('pointerdown', function (event) {
    if (reduceMotion.matches || event.button !== 0) return;
    var button = event.target.closest('.dg-btn');
    if (!button || button.disabled || button.getAttribute('aria-disabled') === 'true') return;
    var rect = button.getBoundingClientRect();
    var ripple = document.createElement('span');
    ripple.className = 'dg-ripple';
    ripple.setAttribute('aria-hidden', 'true');
    ripple.style.left = (event.clientX - rect.left) + 'px';
    ripple.style.top = (event.clientY - rect.top) + 'px';
    button.appendChild(ripple);
    window.setTimeout(function () { ripple.remove(); }, 500);
  }, { passive: true });
})();

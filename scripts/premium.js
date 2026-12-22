/* Digua UI · Apple glass interactions
   零依赖：环境光场、实时预览、组件搜索、业务模板、阅读位置与安装命令复制。 */
(function () {
  'use strict';

  var $ = function (selector, root) { return (root || document).querySelector(selector); };
  var $$ = function (selector, root) { return Array.prototype.slice.call((root || document).querySelectorAll(selector)); };
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- 液态玻璃选中：一个共享透镜在选择项之间连续移动 ---------- */
  var liquidInstances = [];
  function ensureLiquidFilter() {
    if (document.getElementById('dgLiquidGlassFilter')) return;
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', '0'); svg.setAttribute('height', '0');
    svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('focusable', 'false');
    svg.style.position = 'absolute'; svg.style.overflow = 'hidden'; svg.style.pointerEvents = 'none';
    svg.innerHTML = '<filter id="dgLiquidGlassFilter" x="-8%" y="-16%" width="116%" height="132%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="0.012 0.028" numOctaves="2" seed="17" result="noise"/><feGaussianBlur in="noise" stdDeviation="1.1" result="softNoise"/><feDisplacementMap in="SourceGraphic" in2="softNoise" scale="8" xChannelSelector="R" yChannelSelector="G"/></filter>';
    document.body.appendChild(svg);
  }
  function attachLiquidSelection(container, selectedSelector, options) {
    if (!container) return null;
    ensureLiquidFilter();
    options = options || {};
    var lens = document.createElement('span');
    lens.className = 'dg-liquid-selection';
    lens.setAttribute('aria-hidden', 'true');
    if (options.radius) lens.style.setProperty('--dg-liquid-radius', options.radius);
    container.insertBefore(lens, container.firstChild);
    container.classList.add('has-liquid-selection');
    var previousTarget = null, previousX = 0, previousY = 0, moveTimer = null, resizeFrame = null;
    function update() {
      var target = $(selectedSelector, container);
      if (!target || target.hidden || !container.clientWidth || !target.getClientRects().length) {
        lens.classList.remove('is-ready'); previousTarget = null; return;
      }
      var containerBox = container.getBoundingClientRect(), targetBox = target.getBoundingClientRect();
      var x = targetBox.left - containerBox.left + container.scrollLeft;
      var y = targetBox.top - containerBox.top + container.scrollTop;
      var first = !lens.classList.contains('is-ready');
      if (first) lens.style.transition = 'none';
      lens.style.setProperty('--dg-liquid-x', x.toFixed(2) + 'px');
      lens.style.setProperty('--dg-liquid-y', y.toFixed(2) + 'px');
      lens.style.setProperty('--dg-liquid-width', targetBox.width.toFixed(2) + 'px');
      lens.style.setProperty('--dg-liquid-height', targetBox.height.toFixed(2) + 'px');
      if (!reduceMotion.matches && previousTarget && previousTarget !== target) {
        var vertical = Math.abs(y - previousY) > Math.abs(x - previousX);
        lens.style.setProperty('--dg-liquid-scale-x', vertical ? '.985' : '1.045');
        lens.style.setProperty('--dg-liquid-scale-y', vertical ? '1.055' : '.955');
        lens.classList.remove('is-moving');
        void lens.offsetWidth;
        lens.classList.add('is-moving');
        if (moveTimer) window.clearTimeout(moveTimer);
        moveTimer = window.setTimeout(function () {
          lens.style.setProperty('--dg-liquid-scale-x', '1');
          lens.style.setProperty('--dg-liquid-scale-y', '1');
          lens.classList.remove('is-moving'); moveTimer = null;
        }, 150);
      }
      previousTarget = target; previousX = x; previousY = y;
      lens.classList.add('is-ready');
      if (first) {
        void lens.offsetWidth;
        lens.style.transition = '';
      }
    }
    function requestUpdate() {
      if (resizeFrame !== null) return;
      resizeFrame = requestAnimationFrame(function () { resizeFrame = null; update(); });
    }
    var observer = window.ResizeObserver ? new ResizeObserver(requestUpdate) : null;
    if (observer) observer.observe(container);
    window.addEventListener('resize', requestUpdate, { passive: true });
    container.addEventListener('pointermove', function (event) {
      if (reduceMotion.matches || !finePointer.matches || !previousTarget) return;
      if (!previousTarget.contains(event.target)) return;
      var box = lens.getBoundingClientRect();
      lens.style.setProperty('--dg-liquid-light-x', (((event.clientX - box.left) / box.width) * 100).toFixed(1) + '%');
      lens.style.setProperty('--dg-liquid-light-y', (((event.clientY - box.top) / box.height) * 100).toFixed(1) + '%');
    }, { passive: true });
    container.addEventListener('pointerleave', function () {
      lens.style.setProperty('--dg-liquid-light-x', '28%');
      lens.style.setProperty('--dg-liquid-light-y', '0%');
    });
    var instance = { update: update, element: lens, container: container };
    liquidInstances.push(instance);
    update();
    return instance;
  }
  window.DiguaLiquidSelection = {
    attach: attachLiquidSelection,
    refresh: function () { liquidInstances.forEach(function (instance) { instance.update(); }); }
  };
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { window.DiguaLiquidSelection.refresh(); });

  function copyText(text, done) {
    function legacy() {
      var area = document.createElement('textarea');
      area.value = text; area.style.position = 'fixed'; area.style.opacity = '0';
      document.body.appendChild(area); area.select();
      try { document.execCommand('copy'); } catch (error) {}
      area.remove(); done();
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, legacy);
    else legacy();
  }

  /* ---------- 阅读位置：每帧最多写一次 transform ---------- */
  var progress = document.createElement('div');
  progress.id = 'scrollProgress'; progress.className = 'dg-scroll-progress'; progress.setAttribute('aria-hidden', 'true');
  document.body.appendChild(progress);
  var scrollRaf = null;
  var categoryBar = $('.catbar-wrap');
  function updateProgress() {
    var max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    progress.style.transform = 'scaleX(' + Math.min(1, Math.max(0, window.scrollY / max)).toFixed(4) + ')';
    if (!reduceMotion.matches) {
      document.documentElement.style.setProperty('--dg-ambient-scroll', (-Math.min(160, window.scrollY * 0.035)).toFixed(1) + 'px');
    }
    if (categoryBar) {
      var visibleComponentSections = $$('section[data-cat]').filter(function (section) { return !section.hidden; });
      var lastVisibleSection = visibleComponentSections[visibleComponentSections.length - 1];
      var beyondComponents = !!lastVisibleSection && window.scrollY > lastVisibleSection.offsetTop + lastVisibleSection.offsetHeight - 180;
      categoryBar.classList.toggle('is-context-hidden', beyondComponents);
    }
    scrollRaf = null;
  }
  function requestProgress() { if (scrollRaf === null) scrollRaf = requestAnimationFrame(updateProgress); }
  window.addEventListener('scroll', requestProgress, { passive: true });
  window.addEventListener('resize', requestProgress, { passive: true });
  document.addEventListener('digua:categorychange', requestProgress);
  updateProgress();

  /* ---------- 苹果风背景：指针柔光与滚动景深，每帧最多写一次 ---------- */
  var ambientPointer = $('.ambient-scene__pointer');
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  var ambientFrame = null;
  var ambientX = window.innerWidth * 0.72, ambientY = window.innerHeight * 0.22;
  function renderAmbientPointer() {
    var rootStyle = document.documentElement.style;
    var normalizedX = ambientX / Math.max(1, window.innerWidth) - 0.5;
    var normalizedY = ambientY / Math.max(1, window.innerHeight) - 0.5;
    rootStyle.setProperty('--dg-ambient-x', (normalizedX * 30).toFixed(1) + 'px');
    rootStyle.setProperty('--dg-ambient-y', (normalizedY * 22).toFixed(1) + 'px');
    rootStyle.setProperty('--dg-pointer-x', (ambientX - 180).toFixed(1) + 'px');
    rootStyle.setProperty('--dg-pointer-y', (ambientY - 180).toFixed(1) + 'px');
    ambientFrame = null;
  }
  function requestAmbientPointer(event) {
    if (reduceMotion.matches || (event.pointerType && event.pointerType !== 'mouse' && event.pointerType !== 'pen')) return;
    ambientX = event.clientX; ambientY = event.clientY;
    if (ambientFrame === null) ambientFrame = requestAnimationFrame(renderAmbientPointer);
  }
  if (ambientPointer && finePointer.matches) {
    window.addEventListener('pointermove', requestAmbientPointer, { passive: true });
    renderAmbientPointer();
  }

  function showCopySuccess(button, label, duration) {
    if (!button._diguaCopyOriginal) button._diguaCopyOriginal = button.innerHTML;
    if (button._diguaCopyTimer) window.clearTimeout(button._diguaCopyTimer);
    button.classList.add('is-copied');
    button.innerHTML = '<span>' + label + '</span><svg width="14" height="14" aria-hidden="true"><use href="#i-check"/></svg>';
    button._diguaCopyTimer = window.setTimeout(function () {
      button.innerHTML = button._diguaCopyOriginal;
      button.classList.remove('is-copied'); button._diguaCopyTimer = null;
    }, duration);
  }

  /* ---------- 顶部安装命令：图标与文字同时进入成功态 ---------- */
  var installButton = $('#installCopy');
  if (installButton) installButton.addEventListener('click', function () {
    copyText('npm install digua-ui antd react react-dom', function () { showCopySuccess(installButton, '已复制安装命令', 1800); });
  });

  /* ---------- AI 任务预设：同一份指令可直接复制到编程工具 ---------- */
  var aiPrompt = $('#codeAi'), aiPresetTitle = $('#aiPresetTitle'), aiCopyStatus = $('#aiCopyStatus');
  if (aiPrompt) {
    var integratePrompt = aiPrompt.textContent;
    var aiPresets = {
      integrate: { title: '任务 01 · 接入现有 React 项目', prompt: integratePrompt },
      generate: { title: '任务 02 · 生成机器人控制台', prompt: '请使用 Digua UI v1.8.1 在当前项目中生成一个可运行的机器人算力控制台，并直接完成修改与验证：\n1. 先检查现有工程，复用其 React、路由、状态管理与包管理器；安装 digua-ui antd react react-dom 并引入 digua-ui/styles.css。\n2. 页面包含集群概览、训练任务、节点健康、告警与空状态；使用 DiguaProvider、PageHeader、Sidebar、MetricCard、DataGrid、Sparkline 和反馈组件，正式 API 以 src/index.ts 与 docs/components.md 为准。\n3. 内容语境使用地瓜机器人 RDK 开发者套件、NodeHub 与机器人训练场景；所有指标明确标注“示例数据”，不得伪装成真实集群或未经授权的官方上线产品。\n4. 统一消费 --dg-* 令牌，完成桌面与移动布局、键盘操作、读屏名称、加载/空/错误状态和 reduced-motion 降级。\n5. 官方 Logo 与地瓜机器人相关标识不在 MIT 授权范围内，不得修改、再分发或用于暗示官方背书。\n6. 运行类型检查、测试与构建，汇报页面入口、修改文件、验证结果和未覆盖边界。' },
      audit: { title: '任务 03 · 审查并迁移现有页面', prompt: '请从上到下审查当前页面并迁移到 Digua UI v1.8.1，直接完成修改与验证：\n1. 先输出页面信息架构与现有组件映射，识别导航、首屏、表单、数据、反馈、页尾及所有自定义样式，再按现有工程架构实施。\n2. 使用 digua-ui 正式导出与 digua-ui/styles.css 替换重复基础组件；复杂表格、日期、上传等能力优先保留 antd，不重复造轮子。\n3. 将颜色、字阶、间距、圆角、阴影和动效迁移到 --dg-* 令牌；保证信息顺序能回答“这是什么、用在哪里、如何开始、如何验证”。\n4. 检查 375/768/1440px 布局、键盘焦点、读屏名称、44px 触控目标、对比度、空/错/载状态和 reduced-motion。\n5. 保留合法品牌来源与权属声明；地瓜机器人名称、官方 Logo、D-Robotics、旭日与 RDK 等资产不属于 MIT 许可，不得修改或暗示官方背书。\n6. 运行类型检查、测试、构建与关键浏览器交互，逐项汇报已修复问题、修改文件、测试结果及未覆盖边界。' }
    };
    $$('[data-ai-preset]').forEach(function (button) {
      button.addEventListener('click', function () {
        var preset = aiPresets[button.getAttribute('data-ai-preset')]; if (!preset) return;
        aiPrompt.textContent = preset.prompt; aiPresetTitle.textContent = preset.title;
        $$('[data-ai-preset]').forEach(function (item) { item.setAttribute('aria-pressed', String(item === button)); });
        aiCopyStatus.textContent = '已切换任务。点击“一键复制 AI 指令”，再粘贴到你的 AI 编程工具。';
      });
    });
    var copyAiButton = $('#copyAiPrimary');
    if (copyAiButton) copyAiButton.addEventListener('click', function () {
      window.setTimeout(function () { aiCopyStatus.textContent = 'AI 指令已复制。粘贴到 WorkBuddy、Codex 或 Claude Code 即可开始。'; }, 80);
    });
  }

  /* ---------- 当前章节：导航只标记主区域，不干扰组件内部定位 ---------- */
  if ('IntersectionObserver' in window) {
    var navLinks = $$('.topbar__nav a');
    var sectionObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        navLinks.forEach(function (link) {
          var active = link.getAttribute('href') === '#' + entry.target.id;
          if (active) link.setAttribute('aria-current', 'location'); else link.removeAttribute('aria-current');
        });
      });
    }, { rootMargin: '-18% 0px -68% 0px', threshold: 0 });
    ['start', 'library', 'templates', 'palette'].forEach(function (id) {
      var section = document.getElementById(id); if (section) sectionObserver.observe(section);
    });
  }

  /* ---------- 动态序曲：可操作的开关与部署状态机 ---------- */
  var microAutoScale = $('#microAutoScale');
  if (microAutoScale) microAutoScale.addEventListener('click', function () {
    var enabled = microAutoScale.getAttribute('aria-checked') !== 'true';
    microAutoScale.setAttribute('aria-checked', String(enabled));
    $('#microAutoScaleStatus').textContent = enabled ? '已开启 · 32 节点' : '已暂停 · 固定 32 节点';
  });
  var microDeploy = $('#microDeploy'), microDeployTimer = null;
  if (microDeploy) microDeploy.addEventListener('click', function () {
    if (microDeploy.getAttribute('data-state') === 'loading') return;
    if (microDeployTimer) window.clearTimeout(microDeployTimer);
    if (microDeploy.getAttribute('data-state') === 'success') {
      microDeploy.setAttribute('data-state', 'idle');
      $('#microDeployLabel').textContent = '部署模型';
      $('#microDeployStatus').textContent = '已重置，等待部署示例';
      return;
    }
    microDeploy.setAttribute('data-state', 'loading');
    microDeploy.setAttribute('aria-busy', 'true');
    microDeploy.setAttribute('aria-disabled', 'true');
    $('#microDeployLabel').textContent = '部署中';
    $('#microDeployStatus').textContent = '正在运行本地部署状态示例';
    microDeployTimer = window.setTimeout(function () {
      microDeploy.setAttribute('data-state', 'success');
      microDeploy.removeAttribute('aria-busy');
      microDeploy.removeAttribute('aria-disabled');
      $('#microDeployLabel').textContent = '部署完成';
      $('#microDeployStatus').textContent = '本地部署状态示例已完成，再次点击可重置';
      microDeployTimer = null;
    }, reduceMotion.matches ? 0 : 760);
  });

  /* ---------- 界面元素实验场：十二组真实本地状态，不依赖外部运行时 ---------- */
  var elementAction = $('#elementAction'), elementActionTimer = null;
  if (elementAction) elementAction.addEventListener('click', function () {
    if (elementAction.getAttribute('data-state') === 'loading') return;
    if (elementActionTimer) window.clearTimeout(elementActionTimer);
    if (elementAction.getAttribute('data-state') === 'success') {
      elementAction.setAttribute('data-state', 'idle');
      $('#elementActionLabel').textContent = '运行任务';
      $('#elementActionStatus').textContent = '已重置，可以再次运行';
      return;
    }
    elementAction.setAttribute('data-state', 'loading');
    elementAction.setAttribute('aria-disabled', 'true');
    elementAction.setAttribute('aria-busy', 'true');
    $('#elementActionLabel').textContent = '运行中';
    $('#elementActionStatus').textContent = '正在创建本地示例任务';
    elementActionTimer = window.setTimeout(function () {
      elementAction.setAttribute('data-state', 'success');
      elementAction.removeAttribute('aria-disabled');
      elementAction.removeAttribute('aria-busy');
      $('#elementActionLabel').textContent = '运行成功';
      $('#elementActionStatus').textContent = '任务已完成，再次点击可重置';
      elementActionTimer = null;
    }, reduceMotion.matches ? 0 : 720);
  });
  $$('[data-element-feedback]').forEach(function (button) {
    button.addEventListener('click', function () {
      $('#elementActionStatus').textContent = button.getAttribute('data-element-feedback') + '已执行';
    });
  });

  var elementRange = $('#elementRange');
  function renderElementRange() {
    if (!elementRange) return;
    var value = Number(elementRange.value);
    elementRange.style.setProperty('--element-range', value + '%');
    elementRange.setAttribute('aria-valuetext', value + '% 训练资源');
    $('#elementRangeValue').textContent = String(value);
  }
  if (elementRange) {
    elementRange.addEventListener('input', renderElementRange);
    renderElementRange();
  }

  var segmentDescriptions = {
    '概览': '集群运行状态一屏尽览',
    '训练': '聚焦任务、吞吐与收敛趋势',
    '部署': '检查服务版本与节点覆盖'
  };
  $$('[data-element-segment]').forEach(function (button) {
    button.addEventListener('click', function () {
      $$('[data-element-segment]').forEach(function (item) { item.setAttribute('aria-pressed', String(item === button)); });
      var value = button.getAttribute('data-element-segment');
      $('#elementSegmentValue').textContent = value + '视图';
      $('.element-segmented-stage > small').textContent = segmentDescriptions[value];
    });
  });

  var elementStepValue = 32;
  function renderElementStepper() {
    $('#elementStepValue').textContent = String(elementStepValue);
    $('#elementStepDown').disabled = elementStepValue <= 1;
    $('#elementStepUp').disabled = elementStepValue >= 64;
    $('#elementStepValue').setAttribute('aria-label', elementStepValue + ' 个计算节点');
  }
  if ($('#elementStepDown')) $('#elementStepDown').addEventListener('click', function () {
    elementStepValue = Math.max(1, elementStepValue - 1); renderElementStepper();
  });
  if ($('#elementStepUp')) $('#elementStepUp').addEventListener('click', function () {
    elementStepValue = Math.min(64, elementStepValue + 1); renderElementStepper();
  });
  if ($('#elementStepValue')) renderElementStepper();

  function renderElementChoices() {
    var count = $$('[data-element-choice][aria-pressed="true"]').length;
    $('#elementChoiceCount').textContent = '已选择 ' + count + ' 项能力';
  }
  $$('[data-element-choice]').forEach(function (button) {
    button.addEventListener('click', function () {
      button.setAttribute('aria-pressed', String(button.getAttribute('aria-pressed') !== 'true'));
      renderElementChoices();
    });
  });

  var elementSkeleton = $('#elementSkeleton'), elementSkeletonToggle = $('#elementSkeletonToggle');
  if (elementSkeleton && elementSkeletonToggle) elementSkeletonToggle.addEventListener('click', function () {
    var loading = elementSkeleton.getAttribute('aria-busy') !== 'true';
    elementSkeleton.setAttribute('aria-busy', String(loading));
    elementSkeletonToggle.setAttribute('aria-pressed', String(loading));
    elementSkeletonToggle.textContent = loading ? '查看完整内容' : '查看加载状态';
  });

  var elementToast = $('#elementToast'), elementToastTimer = null;
  function hideElementToast() {
    if (!elementToast) return;
    elementToast.classList.remove('is-visible');
    $('#elementToastStage').setAttribute('data-toast-visible', 'false');
    if (elementToastTimer) window.clearTimeout(elementToastTimer);
    elementToastTimer = null;
  }
  function showElementToast() {
    if (!elementToast) return;
    if (elementToastTimer) window.clearTimeout(elementToastTimer);
    elementToast.classList.add('is-visible');
    $('#elementToastStage').setAttribute('data-toast-visible', 'true');
    elementToastTimer = window.setTimeout(hideElementToast, reduceMotion.matches ? 4000 : 2800);
  }
  if ($('#elementToastReplay')) $('#elementToastReplay').addEventListener('click', showElementToast);
  if ($('#elementToastClose')) $('#elementToastClose').addEventListener('click', hideElementToast);

  var elementPage = 1;
  function renderElementPage() {
    $('#elementPageLabel').textContent = '任务列表 · 第 ' + elementPage + ' 页';
    $$('[data-element-page]').forEach(function (button) {
      if (Number(button.getAttribute('data-element-page')) === elementPage) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    });
    $('#elementPagePrev').disabled = elementPage === 1;
    $('#elementPageNext').disabled = elementPage === 3;
  }
  $$('[data-element-page]').forEach(function (button) {
    button.addEventListener('click', function () { elementPage = Number(button.getAttribute('data-element-page')); renderElementPage(); });
  });
  if ($('#elementPagePrev')) $('#elementPagePrev').addEventListener('click', function () { elementPage = Math.max(1, elementPage - 1); renderElementPage(); });
  if ($('#elementPageNext')) $('#elementPageNext').addEventListener('click', function () { elementPage = Math.min(3, elementPage + 1); renderElementPage(); });

  var elementStatusRun = $('#elementStatusRun'), elementStatusTimer = null;
  if (elementStatusRun) elementStatusRun.addEventListener('click', function () {
    if (elementStatusTimer) window.clearTimeout(elementStatusTimer);
    var badge = $('#elementHealthBadge');
    badge.setAttribute('data-state', 'loading'); badge.textContent = '检测中';
    elementStatusRun.setAttribute('aria-disabled', 'true'); elementStatusRun.setAttribute('aria-busy', 'true');
    elementStatusTimer = window.setTimeout(function () {
      badge.setAttribute('data-state', 'success'); badge.textContent = '运行正常';
      elementStatusRun.removeAttribute('aria-disabled'); elementStatusRun.removeAttribute('aria-busy');
      elementStatusRun.textContent = '重新检查'; elementStatusTimer = null;
    }, reduceMotion.matches ? 0 : 680);
  });

  var elementGlassCard = $('#elementGlassCard'), elementPlay = $('#elementPlay');
  if (elementGlassCard && elementPlay) elementPlay.addEventListener('click', function () {
    var playing = elementGlassCard.getAttribute('data-playing') !== 'true';
    elementGlassCard.setAttribute('data-playing', String(playing));
    elementPlay.setAttribute('aria-pressed', String(playing));
    elementPlay.setAttribute('aria-label', playing ? '暂停训练声波' : '播放训练声波');
    $('#elementPlayStatus').textContent = playing ? '训练声波播放中' : '训练声波已暂停';
  });

  var elementCopy = $('#elementCopy');
  if (elementCopy) elementCopy.addEventListener('click', function () {
    copyText('npm install digua-ui antd react react-dom', function () {
      showCopySuccess(elementCopy, '已复制', 1500);
      $('#elementCopyStatus').textContent = '安装命令已复制到剪贴板';
      window.setTimeout(function () { $('#elementCopyStatus').textContent = '键盘聚焦同样显示提示'; }, 1500);
    });
  });

  var elementOrbitReplay = $('#elementOrbitReplay');
  if (elementOrbitReplay) elementOrbitReplay.addEventListener('click', function () {
    var dot = $('#elementOrbit .element-orbit > i');
    dot.style.animation = 'none';
    void dot.offsetWidth;
    dot.style.animation = '';
    $('#elementOrbitStatus').textContent = reduceMotion.matches ? '已应用静态帧 · 遵循减少动态偏好' : '动效已重播 · 1.8 秒平滑收敛';
  });

  /* ---------- 精选交互画廊：只负责定位，真实交互仍由原示例执行 ---------- */
  var commandHighlightTimer = null;
  function highlightCommandTarget(target) {
    if (commandHighlightTimer) window.clearTimeout(commandHighlightTimer);
    $$('.is-command-target').forEach(function (element) { element.classList.remove('is-command-target'); });
    target.classList.add('is-command-target');
    commandHighlightTimer = window.setTimeout(function () {
      target.classList.remove('is-command-target'); commandHighlightTimer = null;
    }, 1500);
  }
  $$('[data-gallery-target]').forEach(function (button) {
    button.addEventListener('click', function () {
      var category = button.getAttribute('data-gallery-cat');
      var categoryButton = $('.catbar__item[data-cat="' + category + '"]');
      if (categoryButton) categoryButton.click();
      var target = document.getElementById(button.getAttribute('data-gallery-target'));
      if (!target) return;
      var block = target.closest('.component-block') || target;
      block.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block: 'start' });
      highlightCommandTarget(block);
    });
  });

  /* ---------- 业务模板：模板 / 视口 / 全屏 ---------- */
  var showcase = $('#templateShowcase');
  var templateLiquid = null;
  var templateMeta = {
    portal: { url: 'digua.robotics / discover', caption: '01 / DISCOVER — 品牌门户与产品生态' },
    console: { url: 'd-cloud / workspace / overview', caption: '02 / OPERATE — 高密度算力控制台' },
    profile: { url: 'developers / account / settings', caption: '03 / PERSONAL — 开发者账号与偏好' },
    platform: { url: 'nodehub / algorithms', caption: '04 / EXPLORE — 机器人算法产品平台' },
    glass: { url: 'lumina.local / wealth / overview', caption: '05 / REFRACT — 地瓜橙主题玻璃资产平台' },
    afterglow: { url: 'digua.local / optics / linked-gallery', caption: '06 / AFTERGLOW — 地瓜橙浮光联动展台' }
  };
  function updateTemplate(name) {
    if (!showcase || !templateMeta[name]) return;
    var previous = showcase.getAttribute('data-active-template');
    $$('[data-template-page]', showcase).forEach(function (page) { page.hidden = page.getAttribute('data-template-page') !== name; });
    $$('[data-template-tab]', showcase).forEach(function (tab) {
      var active = tab.getAttribute('data-template-tab') === name;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
    });
    if (templateLiquid) templateLiquid.update();
    showcase.setAttribute('data-active-template', name);
    $('#templateUrl').textContent = templateMeta[name].url; $('#templateCaption').textContent = templateMeta[name].caption;
    $('#templateCanvas').scrollTop = 0;
    if (previous !== name && !reduceMotion.matches) {
      var activePage = $('[data-template-page="' + name + '"]', showcase);
      if (activePage && activePage.animate) activePage.animate([
        { opacity: 0, transform: 'translateY(12px) scale(.994)' },
        { opacity: 1, transform: 'translateY(0) scale(1)' }
      ], { duration: 520, easing: 'cubic-bezier(.16,1,.3,1)' });
      var caption = $('#templateCaption');
      if (caption && caption.animate) caption.animate([
        { opacity: 0, transform: 'translateY(5px)' },
        { opacity: 1, transform: 'translateY(0)' }
      ], { duration: 360, easing: 'cubic-bezier(.16,1,.3,1)' });
    }
  }
  function selectTemplate(name) {
    /* 模板只替换局部面板；避免全页视图过渡在快速切换时互相中断。 */
    updateTemplate(name);
  }
  if (showcase) {
    var templateTabs = $$('[data-template-tab]', showcase);
    templateTabs.forEach(function (tab, index) {
      var name = tab.getAttribute('data-template-tab');
      var panel = $('[data-template-page="' + name + '"]', showcase);
      tab.id = 'templateTab-' + name;
      tab.setAttribute('aria-controls', 'templatePanel-' + name);
      tab.tabIndex = tab.getAttribute('aria-selected') === 'true' ? 0 : -1;
      if (panel) {
        panel.id = 'templatePanel-' + name;
        panel.setAttribute('aria-labelledby', tab.id);
      }
      tab.addEventListener('click', function () { selectTemplate(name); });
      tab.addEventListener('keydown', function (event) {
        if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return;
        event.preventDefault();
        var nextIndex = event.key === 'Home' ? 0 : event.key === 'End' ? templateTabs.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + templateTabs.length) % templateTabs.length;
        var next = templateTabs[nextIndex];
        next.focus(); next.click();
      });
    });
    templateLiquid = attachLiquidSelection($('.template-tabs', showcase), '[data-template-tab][aria-selected="true"]', { radius: '9px' });
    $$('[data-viewport-set]', showcase).forEach(function (button) {
      button.addEventListener('click', function () {
        var viewport = button.getAttribute('data-viewport-set'); showcase.setAttribute('data-viewport', viewport);
        $$('[data-viewport-set]', showcase).forEach(function (item) { item.setAttribute('aria-pressed', String(item === button)); });
      });
    });
    var fullscreenButton = $('#templateFullscreen');
    function setTemplateFullscreen(open) {
      showcase.classList.toggle('is-fullscreen', open); document.body.classList.toggle('template-open', open);
      fullscreenButton.setAttribute('aria-pressed', String(open)); $('span', fullscreenButton).textContent = open ? '退出全屏' : '全屏查看';
      if (open) { showcase.setAttribute('role', 'dialog'); showcase.setAttribute('aria-modal', 'true'); showcase.setAttribute('aria-label', '业务模板全屏预览'); }
      else { showcase.removeAttribute('role'); showcase.removeAttribute('aria-modal'); showcase.removeAttribute('aria-label'); }
      fullscreenButton.focus({ preventScroll: true });
    }
    fullscreenButton.addEventListener('click', function () { setTemplateFullscreen(!showcase.classList.contains('is-fullscreen')); });
    showcase.addEventListener('keydown', function (event) { if (event.key === 'Escape' && showcase.classList.contains('is-fullscreen')) { event.stopPropagation(); setTemplateFullscreen(false); } });
  }

  /* ---------- 六套模板总览：克隆真实 DOM，只读、去 ID、按容器缩放 ---------- */
  var templateOverview = $('#templateOverview');
  if (templateOverview && showcase) {
    var overviewStatus = $('#templateOverviewStatus');
    function scaleTemplatePreview(preview) {
      var scale = preview.clientWidth / 1200;
      preview.style.setProperty('--overview-scale', String(scale));
    }
    $$('[data-template-preview]', templateOverview).forEach(function (preview) {
      var name = preview.getAttribute('data-template-preview');
      var source = $('[data-template-page="' + name + '"]', showcase);
      if (!source) {
        var fallback = $('.template-overview__loading', preview);
        if (fallback) fallback.textContent = '预览暂不可用，请使用下方完整模板。';
        return;
      }
      var scaleSurface = document.createElement('div');
      scaleSurface.className = 'template-overview__scale';
      scaleSurface.setAttribute('aria-hidden', 'true');
      scaleSurface.setAttribute('inert', '');
      var clone = source.cloneNode(true);
      clone.hidden = false;
      clone.removeAttribute('id');
      clone.removeAttribute('role');
      clone.removeAttribute('aria-label');
      [clone].concat($$('[id]', clone)).forEach(function (element) { element.removeAttribute('id'); });
      $$('[tabindex]', clone).forEach(function (element) { element.removeAttribute('tabindex'); });
      scaleSurface.appendChild(clone);
      preview.textContent = '';
      preview.appendChild(scaleSurface);
      scaleTemplatePreview(preview);
      if (window.ResizeObserver) new ResizeObserver(function () { scaleTemplatePreview(preview); }).observe(preview);
    });
    window.addEventListener('resize', function () {
      $$('[data-template-preview]', templateOverview).forEach(scaleTemplatePreview);
    }, { passive: true });
    $$('[data-template-open]', templateOverview).forEach(function (button) {
      button.addEventListener('click', function () {
        var name = button.getAttribute('data-template-open');
        selectTemplate(name);
        if (overviewStatus) overviewStatus.textContent = '已打开' + button.getAttribute('aria-label').replace('打开', '') + '。';
        showcase.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block: 'start' });
        var selectedTab = $('[data-template-tab="' + name + '"]', showcase);
        if (selectedTab) selectedTab.focus({ preventScroll: true });
      });
    });
  }

  /* 控制台侧栏：当前项与页头同步，保留真实导航反馈。 */
  $$('[data-console-nav]', showcase).forEach(function (button) {
    button.addEventListener('click', function () {
      $$('[data-console-nav]', showcase).forEach(function (item) { item.classList.toggle('is-active', item === button); });
      $('#consoleTemplateTitle').textContent = button.getAttribute('data-console-nav');
    });
  });

  /* 个人中心选项卡：状态语义完整，键盘可聚焦。 */
  $$('.profile-settings__tabs button', showcase).forEach(function (button) {
    button.setAttribute('role', 'tab');
    button.addEventListener('click', function () {
      $$('.profile-settings__tabs button', showcase).forEach(function (item) { item.setAttribute('aria-selected', String(item === button)); });
    });
  });

  /* 算法平台：分类与关键词共同过滤，空态真实可见。 */
  var platformFilter = 'all', platformSearch = $('#platformSearch');
  function filterAlgorithms() {
    var query = platformSearch ? platformSearch.value.trim().toLowerCase() : '', visible = 0;
    $$('[data-algorithm]', $('#platformGrid')).forEach(function (card) {
      var category = card.getAttribute('data-algorithm').split(' ')[0];
      var matches = (platformFilter === 'all' || category === platformFilter) && (!query || (card.getAttribute('data-algorithm') + ' ' + card.textContent).toLowerCase().indexOf(query) !== -1);
      card.hidden = !matches; if (matches) visible++;
    });
    $('#platformEmpty').hidden = visible !== 0;
  }
  $$('[data-platform-filter]', showcase).forEach(function (button) {
    button.addEventListener('click', function () {
      platformFilter = button.getAttribute('data-platform-filter');
      $$('[data-platform-filter]', showcase).forEach(function (item) { item.classList.toggle('is-active', item === button); });
      filterAlgorithms();
    });
  });
  if (platformSearch) platformSearch.addEventListener('input', filterAlgorithms);

  /* ---------- 玻璃资产平台：完整模块、隐私与本地反馈 ---------- */
  var glassPage = $('[data-template-page="glass"]', showcase);
  if (glassPage) {
    var glassModules = {
      overview: { title: '资产总览', kicker: 'OVERVIEW / 示例数据', description: '资产、趋势与近期记录，一屏尽览。', metrics: [], rows: [] },
      accounts: { title: '资产账户', kicker: 'ACCOUNTS / 示例数据', description: '现金、对公与长期资产，余额与额度分开呈现。', metrics: [['账户数量', '4'], ['可用余额', '¥86,420'], ['状态', '全部正常']], rows: [['日常现金账户', '尾号 6428 · 今日更新', '¥42,680'], ['对公结算账户', '尾号 0916 · 3 笔待入账', '¥28,400'], ['长期资产账户', '稳健组合 · 示例数据', '¥177,600']] },
      transactions: { title: '交易记录', kicker: 'TRANSACTIONS / 示例数据', description: '按对象、分类与状态检索，每笔记录清晰可查。', metrics: [['本月交易', '128 笔'], ['待确认', '3 笔'], ['已导出', '12 月账单']], rows: [['云栖设计工作室', '经营收入 · 12 月 20 日', '+¥8,800'], ['山屿咖啡', '餐饮消费 · 12 月 19 日', '-¥86'], ['稳健理财', '收益结转 · 12 月 17 日', '+¥326.48']] },
      payments: { title: '付款管理', kicker: 'PAYMENTS / 示例数据', description: '付款、审批与执行结果，沿同一流程呈现。', metrics: [['待审批', '3 笔'], ['今日已付', '¥6,280'], ['失败', '0 笔']], rows: [['云服务年度结算', '等待财务复核 · 对公账户', '¥12,800'], ['办公设备采购', '审批通过 · 明日执行', '¥4,680'], ['团队空间订阅', '已完成 · 企业账户', '¥399']] },
      'direct-debits': { title: '自动扣款', kicker: 'DIRECT DEBITS / 示例数据', description: '授权额度、扣款日期与服务商，集中查看。', metrics: [['生效授权', '6 项'], ['本月扣款', '¥2,460'], ['即将执行', '2 项']], rows: [['云服务结算', '每月 23 日 · 上限 ¥2,000', '¥1,280'], ['数据备份服务', '每月 28 日 · 上限 ¥600', '¥328'], ['软件许可证', '每年 1 月 8 日 · 企业账户', '¥3,600']] },
      recurring: { title: '周期付款', kicker: 'RECURRING / 示例数据', description: '周期、金额与账户一目了然，执行节奏清楚。', metrics: [['周期计划', '8 项'], ['每月计划', '¥4,280'], ['暂停', '1 项']], rows: [['工作空间订阅', '每月 21 日 · 企业账户', '¥399'], ['团队云存储', '每月 24 日 · 对公账户', '¥680'], ['设备维护计划', '每季度 6 日 · 对公账户', '¥1,200']] },
      requests: { title: '付款申请', kicker: 'REQUESTS / 示例数据', description: '申请原因、附件与审批人，归入同一记录。', metrics: [['等待我审批', '3 笔'], ['本周新增', '12 笔'], ['平均处理', '2.4 小时']], rows: [['设计素材采购', '林一提交 · 等待复核', '¥1,280'], ['差旅费用报销', '周宁提交 · 等待复核', '¥2,460'], ['测试设备租用', '陈川提交 · 补充附件', '¥3,200']] },
      splits: { title: '账单分账', kicker: 'BILL SPLITS / 示例数据', description: '按人数或份额拆分账单，金额确认更清楚。', metrics: [['进行中', '4 组'], ['待确认成员', '7 人'], ['本月已分账', '¥8,620']], rows: [['年度团队聚餐', '4 人均分 · 2 人已确认', '¥860'], ['联合项目云费用', '按项目份额 · 3 个团队', '¥2,400'], ['共享设备采购', '2 人均分 · 待对方确认', '¥1,680']] },
      recipients: { title: '收款人', kicker: 'RECIPIENTS / 示例数据', description: '常用对象、校验状态与最近交易，集中管理。', metrics: [['常用收款人', '18 位'], ['企业账户', '6 个'], ['待校验', '1 个']], rows: [['林一', '个人收款人 · 最近交易 12 月 18 日', '已校验'], ['云栖设计工作室', '企业收款人 · 最近交易 12 月 20 日', '已校验'], ['山屿咖啡', '商户收款人 · 最近交易 12 月 19 日', '已校验']] },
      insights: { title: '数据洞察', kicker: 'INSIGHTS / 示例数据', description: '从现金流、预算与储蓄中，提取可执行的提示。', metrics: [['储蓄率', '49.8%'], ['预算剩余', '¥17,539'], ['月度变化', '+8.4%']], rows: [['储蓄目标提前完成', '本月储蓄率较上月提升 4.6%', '积极'], ['订阅支出可优化', '两项服务使用频率连续下降', '查看'], ['现金储备充足', '可覆盖 6.8 个月示例支出', '稳定']] },
      settings: { title: '平台设置', kicker: 'SETTINGS / 示例数据', description: '通知、隐私与安全偏好，统一维护。', metrics: [['安全会话', '本地'], ['通知规则', '6 项'], ['数据同步', '未连接']], rows: [['金额默认隐藏', '每次进入平台时保护资产隐私', '已关闭'], ['付款前二次确认', '所有示例付款均需主动确认', '已开启'], ['减少动态效果', '跟随系统辅助功能偏好', '跟随系统']] }
    };
    var glassCurrentModule = 'overview';
    var glassDashboard = $('#glassDashboard'), glassModuleView = $('#glassModuleView');
    var glassSearch = $('#glassSearch'), glassLive = $('#glassLiveStatus');

    function renderGlassModule(config) {
      var metrics = $('#glassModuleMetrics'), rows = $('#glassModuleRows');
      metrics.innerHTML = ''; rows.innerHTML = '';
      config.metrics.forEach(function (metric) {
        var card = document.createElement('div'), label = document.createElement('span'), value = document.createElement('strong');
        label.textContent = metric[0]; value.textContent = metric[1]; card.appendChild(label); card.appendChild(value); metrics.appendChild(card);
      });
      config.rows.forEach(function (record, index) {
        var row = document.createElement('div'), icon = document.createElement('i'), copy = document.createElement('div');
        var title = document.createElement('strong'), meta = document.createElement('small'), value = document.createElement('b');
        row.className = 'glass-module-row'; row.setAttribute('data-glass-module-row', '');
        icon.setAttribute('aria-hidden', 'true'); icon.textContent = String(index + 1).padStart(2, '0');
        title.textContent = record[0]; meta.textContent = record[1]; value.textContent = record[2];
        copy.appendChild(title); copy.appendChild(meta); row.appendChild(icon); row.appendChild(copy); row.appendChild(value); rows.appendChild(row);
      });
    }

    function filterGlassRecords() {
      var query = glassSearch.value.trim().toLowerCase(), visible = 0;
      if (glassCurrentModule === 'overview') {
        $$('[data-glass-transaction]', glassPage).forEach(function (row) {
          var match = !query || row.textContent.toLowerCase().indexOf(query) !== -1;
          row.hidden = !match; if (match) visible += 1;
        });
        $('#glassSearchEmpty').hidden = visible !== 0;
      } else {
        $$('[data-glass-module-row]', glassPage).forEach(function (row) {
          var match = !query || row.textContent.toLowerCase().indexOf(query) !== -1;
          row.hidden = !match; if (match) visible += 1;
        });
        $('#glassModuleEmpty').hidden = visible !== 0;
      }
    }

    function selectGlassModule(name) {
      var config = glassModules[name]; if (!config) return;
      glassCurrentModule = name;
      $$('[data-glass-nav]', glassPage).forEach(function (button) {
        var active = button.getAttribute('data-glass-nav') === name;
        button.classList.toggle('is-active', active);
        if (active) button.setAttribute('aria-current', 'page'); else button.removeAttribute('aria-current');
      });
      $('#glassPageTitle').textContent = config.title;
      $('#glassPageKicker').textContent = config.kicker;
      $('#glassPageDescription').textContent = config.description;
      glassDashboard.hidden = name !== 'overview'; glassModuleView.hidden = name === 'overview';
      if (name !== 'overview') {
        $('#glassModuleEyebrow').textContent = config.kicker;
        $('#glassModuleTitle').textContent = config.title;
        $('#glassModuleDescription').textContent = config.description;
        renderGlassModule(config);
      }
      glassSearch.value = ''; filterGlassRecords();
      $('#templateUrl').textContent = name === 'overview' ? templateMeta.glass.url : 'lumina.local / wealth / ' + name;
      glassLive.textContent = '已打开' + config.title + '模块，示例数据。';
    }
    $$('[data-glass-nav]', glassPage).forEach(function (button) { button.addEventListener('click', function () { selectGlassModule(button.getAttribute('data-glass-nav')); }); });
    glassSearch.addEventListener('input', filterGlassRecords);

    var glassPrivate = false;
    function renderGlassPrivacy() {
      $$('[data-glass-money]', glassPage).forEach(function (amount) { amount.textContent = glassPrivate ? '••••••' : amount.getAttribute('data-value'); });
      var button = $('#glassPrivacy'); button.setAttribute('aria-pressed', String(glassPrivate)); button.textContent = glassPrivate ? '显示金额' : '隐藏金额';
    }
    $('#glassPrivacy').addEventListener('click', function () {
      glassPrivate = !glassPrivate; renderGlassPrivacy(); glassLive.textContent = glassPrivate ? '示例金额已隐藏。' : '示例金额已显示。';
    });

    var glassRanges = {
      '7D': { line: 'M0 156 C64 148 88 108 142 124 S238 154 296 92 S394 56 448 82 S548 42 680 34', change: '近 7 天 +¥6,420.18', axis: ['12/14', '12/16', '12/18', '12/20'] },
      '30D': { line: 'M0 176 C50 166 74 144 116 150 S182 166 224 126 S298 64 344 92 S420 146 466 104 S548 38 680 48', change: '近 30 天 +¥19,240.60', axis: ['12/01', '12/08', '12/15', '12/20'] },
      '1Y': { line: 'M0 188 C58 174 96 182 148 142 S232 156 286 116 S370 126 426 72 S526 94 580 46 S632 30 680 24', change: '近 1 年 +¥68,420.36', axis: ['2026 Q1', '2026 Q2', '2026 Q3', '2026 Q4'] }
    };
    $$('[data-glass-range]', glassPage).forEach(function (button) {
      button.addEventListener('click', function () {
        var range = button.getAttribute('data-glass-range'), config = glassRanges[range];
        $$('[data-glass-range]', glassPage).forEach(function (item) { var active = item === button; item.classList.toggle('is-active', active); item.setAttribute('aria-pressed', String(active)); });
        $('#glassChartLine').setAttribute('d', config.line); $('#glassChartArea').setAttribute('d', config.line + ' V210H0Z');
        $('#glassChartChange').textContent = config.change;
        $$('#glassChartAxis span', glassPage).forEach(function (label, index) { label.textContent = config.axis[index]; });
        $('.glass-chart', glassPage).setAttribute('aria-label', config.change + '净资产趋势');
        glassLive.textContent = '资产趋势已切换为' + range + '。';
      });
    });

    /* 玻璃材质实验台：所有滑块直接改变真实 CSS 渲染参数。 */
    var materialLab = $('#glassMaterialLab'), materialSample = $('#glassMaterialSample'), materialTone = '地瓜橙';
    function renderGlassMaterial() {
      if (!materialLab) return;
      var blur = Number($('#glassBlurRange').value), opacity = Number($('#glassOpacityRange').value), light = Number($('#glassLightRange').value);
      materialSample.style.setProperty('--glass-lab-blur', blur + 'px');
      materialSample.style.setProperty('--glass-lab-alpha', String(opacity / 100));
      materialSample.style.setProperty('--glass-lab-light', String(light / 100));
      $('#glassBlurValue').textContent = blur + ' px'; $('#glassOpacityValue').textContent = opacity + '%'; $('#glassLightValue').textContent = light + '%';
      $('#glassBlurRange').setAttribute('aria-valuetext', blur + ' 像素'); $('#glassOpacityRange').setAttribute('aria-valuetext', opacity + '%'); $('#glassLightRange').setAttribute('aria-valuetext', light + '%');
      $('#glassMaterialStatus').textContent = materialTone + '玻璃 · 模糊 ' + blur + ' px · 不透明度 ' + opacity + '%';
    }
    if (materialLab) {
      ['glassBlurRange', 'glassOpacityRange', 'glassLightRange'].forEach(function (id) { document.getElementById(id).addEventListener('input', renderGlassMaterial); });
      var toneNames = { copper: '地瓜橙', champagne: '香槟', smoke: '烟灰' };
      $$('[data-glass-tone]', materialLab).forEach(function (button) {
        button.addEventListener('click', function () {
          var tone = button.getAttribute('data-glass-tone'); materialTone = toneNames[tone]; materialLab.setAttribute('data-tone', tone);
          $$('[data-glass-tone]', materialLab).forEach(function (item) { var active = item === button; item.classList.toggle('is-active', active); item.setAttribute('aria-pressed', String(active)); });
          renderGlassMaterial();
        });
      });
      renderGlassMaterial();
    }

    /* 五分钟专注计时：暂停、继续与重置共享同一状态机。 */
    var timerToggle = $('#glassTimerToggle'), timerReset = $('#glassTimerReset');
    if (timerToggle) {
      var timerTotal = 300, timerRemaining = 300, timerInterval = null;
      var renderTimer = function () {
        var minutes = Math.floor(timerRemaining / 60), seconds = timerRemaining % 60;
        $('#glassTimerValue').textContent = String(minutes).padStart(2, '0') + ':' + String(seconds).padStart(2, '0');
        $('#glassTimerRing').style.strokeDashoffset = String(100 * (1 - timerRemaining / timerTotal));
        timerToggle.textContent = timerInterval === null ? (timerRemaining < timerTotal ? '继续专注' : '开始专注') : '暂停计时';
        timerToggle.setAttribute('aria-pressed', String(timerInterval !== null));
      };
      var stopTimer = function () { if (timerInterval !== null) window.clearInterval(timerInterval); timerInterval = null; };
      timerToggle.addEventListener('click', function () {
        if (timerInterval !== null) { stopTimer(); $('#glassTimerStatus').textContent = '计时已暂停，可从当前时间继续。'; renderTimer(); return; }
        if (timerRemaining <= 0) timerRemaining = timerTotal;
        timerInterval = window.setInterval(function () {
          timerRemaining -= 1;
          if (timerRemaining <= 0) { timerRemaining = 0; stopTimer(); $('#glassTimerStatus').textContent = '本轮专注已完成。'; }
          else $('#glassTimerStatus').textContent = '专注计时进行中，剩余 ' + Math.ceil(timerRemaining / 60) + ' 分钟。';
          renderTimer();
        }, 1000);
        $('#glassTimerStatus').textContent = '专注计时已开始。'; renderTimer();
      });
      timerReset.addEventListener('click', function () { stopTimer(); timerRemaining = timerTotal; $('#glassTimerStatus').textContent = '计时已重置为 5 分钟。'; renderTimer(); });
      renderTimer();
    }

    /* 折光卡片：精细指针控制外框，按钮与键盘控制内层翻面。 */
    var tiltCard = $('#glassTiltCard');
    if (tiltCard) {
      tiltCard.addEventListener('pointermove', function (event) {
        if (reduceMotion.matches || !finePointer.matches) return;
        var rect = tiltCard.getBoundingClientRect(), x = (event.clientX - rect.left) / rect.width - .5, y = (event.clientY - rect.top) / rect.height - .5;
        tiltCard.style.setProperty('--tilt-x', (-y * 8).toFixed(2) + 'deg'); tiltCard.style.setProperty('--tilt-y', (x * 10).toFixed(2) + 'deg');
      });
      tiltCard.addEventListener('pointerleave', function () { tiltCard.style.setProperty('--tilt-x', '0deg'); tiltCard.style.setProperty('--tilt-y', '0deg'); });
      tiltCard.addEventListener('click', function () {
        var revealed = !tiltCard.classList.contains('is-revealed'); tiltCard.classList.toggle('is-revealed', revealed); tiltCard.setAttribute('aria-pressed', String(revealed));
        $('#glassTiltStatus').textContent = revealed ? '已显示卡片背面，再次点击返回正面。' : '已返回卡片正面，可继续移动指针查看折光。';
      });
    }

    /* 通知堆栈：最多三条，每条都能独立关闭。 */
    var toastPush = $('#glassToastPush');
    if (toastPush) {
      var toastIndex = 0;
      var toastMessages = [['资产周报已生成', '本月储蓄率较上月提升 4.6%'], ['周期付款提醒', '工作空间订阅将于明日执行'], ['玻璃参数已保存', '当前材质配置仅保留在本地示例']];
      var updateToastStatus = function () {
        var count = $$('.glass-toast-item', $('#glassToastStage')).length;
        $('#glassToastEmpty').hidden = count !== 0;
        $('#glassToastStatus').textContent = count ? '当前有 ' + count + ' 条通知，可逐条关闭。' : '当前没有通知，最多保留三条。';
      };
      toastPush.addEventListener('click', function () {
        var stage = $('#glassToastStage'), items = $$('.glass-toast-item', stage);
        if (items.length >= 3) items[0].remove();
        var message = toastMessages[toastIndex % toastMessages.length]; toastIndex += 1;
        var item = document.createElement('div'), icon = document.createElement('i'), copy = document.createElement('div'), title = document.createElement('strong'), meta = document.createElement('small'), close = document.createElement('button');
        item.className = 'glass-toast-item'; icon.setAttribute('aria-hidden', 'true'); icon.textContent = String(toastIndex).padStart(2, '0'); title.textContent = message[0]; meta.textContent = message[1];
        copy.appendChild(title); copy.appendChild(meta); close.type = 'button'; close.setAttribute('aria-label', '关闭通知：' + message[0]); close.textContent = '×';
        close.addEventListener('click', function () { item.remove(); updateToastStatus(); toastPush.focus({ preventScroll: true }); });
        item.appendChild(icon); item.appendChild(copy); item.appendChild(close); stage.appendChild(item); updateToastStatus();
      });
    }
  }

  /* ---------- 全局组件搜索：真实索引、键盘导航、定位高亮 ---------- */
  var palette = $('#componentPalette'), searchButton = $('#componentSearchButton'), searchInput = $('#componentSearchInput');
  var searchItems = [], filteredItems = [], activeResult = 0, searchReturnFocus = null;
  if (palette && searchInput) {
    searchItems = $$('.component-block').map(function (block, index) {
      if (!block.id) block.id = 'component-example-' + (index + 1);
      var section = block.closest('section');
      return {
        title: ($('.component-block__title', block) || {}).textContent || '组件示例',
        meta: ($('.component-block__api', block) || {}).textContent || '',
        category: section ? ($('.section__title', section) || {}).textContent || '组件' : '组件',
        target: block.id, template: ''
      };
    });
    $$('.element-card').forEach(function (card, index) {
      if (!card.id) card.id = 'interface-element-' + (index + 1);
      searchItems.push({
        title: ($('h3', card) || {}).textContent || '界面元素',
        meta: card.getAttribute('data-element-keywords') || '可交互界面元素',
        category: '界面元素', target: card.id, template: ''
      });
    });
    Object.keys(templateMeta).forEach(function (name) {
      var labels = { portal: '机器智能门户模板', console: '算力控制台模板', profile: '开发者个人中心模板', platform: '模型产品平台模板', glass: '玻璃资产平台模板', afterglow: '浮光联动展台模板' };
      searchItems.push({ title: labels[name], meta: '完整业务页面 · 支持移动视口与全屏', category: '业务模板', target: 'templates', template: name });
    });

    function visibleResults() { return $$('.command-result', $('#componentResults')); }
    function setActiveResult(index) {
      var results = visibleResults(); if (!results.length) return;
      activeResult = (index + results.length) % results.length;
      results.forEach(function (result, i) {
        var active = i === activeResult; result.classList.toggle('is-active', active); result.setAttribute('aria-selected', String(active));
        if (active) { searchInput.setAttribute('aria-activedescendant', result.id); result.scrollIntoView({ block: 'nearest' }); }
      });
    }
    function renderSearchResults() {
      var query = searchInput.value.trim().toLowerCase();
      var catalogItems = window.DiguaCatalog ? window.DiguaCatalog.searchItems() : [];
      var sourceItems = catalogItems.length ? catalogItems.concat(searchItems.filter(function (item) { return item.template; })) : searchItems;
      filteredItems = sourceItems.filter(function (item) { return !query || (item.title + ' ' + item.meta + ' ' + item.category).toLowerCase().indexOf(query) !== -1; }).slice(0, 10);
      var container = $('#componentResults'); container.innerHTML = ''; activeResult = 0;
      filteredItems.forEach(function (item, index) {
        var button = document.createElement('button'); button.type = 'button'; button.className = 'command-result'; button.id = 'command-result-' + index;
        button.setAttribute('role', 'option'); button.setAttribute('aria-selected', 'false');
        var title = document.createElement('strong'), meta = document.createElement('small'), category = document.createElement('span');
        title.textContent = item.title; meta.textContent = item.meta; category.textContent = item.category;
        button.appendChild(title); button.appendChild(meta); button.appendChild(category);
        button.addEventListener('click', function () { openSearchItem(item); });
        button.addEventListener('mousemove', function () { setActiveResult(index); });
        container.appendChild(button);
      });
      if (!filteredItems.length) { var empty = document.createElement('div'); empty.className = 'command-palette__empty'; empty.textContent = '没有匹配的组件或模板，请尝试其他关键词。'; container.appendChild(empty); searchInput.removeAttribute('aria-activedescendant'); }
      else setActiveResult(0);
      $('#commandResultCount').textContent = query ? filteredItems.length + ' 个结果' : sourceItems.length + ' 个可检索示例';
    }
    function openSearch() {
      searchReturnFocus = document.activeElement; palette.hidden = false; document.body.classList.add('command-open');
      searchInput.value = ''; renderSearchResults(); searchInput.focus({ preventScroll: true });
    }
    function closeSearch() {
      palette.hidden = true; document.body.classList.remove('command-open');
      if (searchReturnFocus && searchReturnFocus.focus) searchReturnFocus.focus({ preventScroll: true });
    }
    function openSearchItem(item) {
      closeSearch();
      if (item.slug && window.DiguaCatalog) {
        window.DiguaCatalog.select(item.slug, { scroll: true, share: true, focusDetail: true });
        return;
      }
      if (!item.template && window.DiguaCatalog) {
        var catalogSlug = window.DiguaCatalog.slugForTarget(document.getElementById(item.target));
        if (catalogSlug) {
          window.DiguaCatalog.select(catalogSlug, { scroll: true, share: true, focusDetail: true });
          return;
        }
      }
      if (item.template) {
        var templateTab = $('[data-template-tab="' + item.template + '"]', showcase);
        if (templateTab) templateTab.click(); else selectTemplate(item.template);
      }
      var target = document.getElementById(item.target); if (!target) return;
      var section = target.closest('section[data-cat]');
      if (section && section.hidden) $('.catbar__item[data-cat="all"]').click();
      window.setTimeout(function () {
        target.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block: 'start' });
        if (target.classList.contains('component-block') || target.classList.contains('element-card')) highlightCommandTarget(target);
      }, 60);
    }
    searchButton.addEventListener('click', openSearch);
    $('[data-command-close]', palette).addEventListener('click', closeSearch);
    searchInput.addEventListener('input', renderSearchResults);
    searchInput.addEventListener('keydown', function (event) {
      if (event.key === 'ArrowDown') { event.preventDefault(); setActiveResult(activeResult + 1); }
      else if (event.key === 'ArrowUp') { event.preventDefault(); setActiveResult(activeResult - 1); }
      else if (event.key === 'Enter' && filteredItems[activeResult]) { event.preventDefault(); openSearchItem(filteredItems[activeResult]); }
      else if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); closeSearch(); }
    });
    palette.addEventListener('keydown', function (event) {
      if (event.key !== 'Tab') return;
      var focusable = [searchInput].concat(visibleResults()), first = focusable[0], last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    });
    document.addEventListener('keydown', function (event) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); if (palette.hidden) openSearch(); else closeSearch(); }
      else if (event.key === 'Escape' && !palette.hidden) closeSearch();
    });
  }
})();

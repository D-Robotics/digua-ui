/* Digua UI · Apple glass interactions
   零依赖：环境光场、实时预览、组件搜索、业务模板、阅读位置与安装命令复制。 */
(function () {
  'use strict';

  var $ = function (selector, root) { return (root || document).querySelector(selector); };
  var $$ = function (selector, root) { return Array.prototype.slice.call((root || document).querySelectorAll(selector)); };
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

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

  var heroInstallButton = $('#heroInstallCopy');
  if (heroInstallButton) heroInstallButton.addEventListener('click', function () {
    copyText('npm install digua-ui antd react react-dom', function () { showCopySuccess(heroInstallButton, '已复制，粘贴到终端', 2200); });
  });

  /* ---------- AI 任务预设：同一份指令可直接复制到编程工具 ---------- */
  var aiPrompt = $('#codeAi'), aiPresetTitle = $('#aiPresetTitle'), aiCopyStatus = $('#aiCopyStatus');
  if (aiPrompt) {
    var integratePrompt = aiPrompt.textContent;
    var aiPresets = {
      integrate: { title: '任务 01 · 接入现有 React 项目', prompt: integratePrompt },
      generate: { title: '任务 02 · 生成机器人控制台', prompt: '请使用 Digua UI v1.1.2 在当前项目中生成一个可运行的机器人算力控制台，并直接完成修改与验证：\n1. 先检查现有工程，复用其 React、路由、状态管理与包管理器；安装 digua-ui antd react react-dom 并引入 digua-ui/styles.css。\n2. 页面包含集群概览、训练任务、节点健康、告警与空状态；使用 DiguaProvider、PageHeader、Sidebar、MetricCard、DataGrid、Sparkline 和反馈组件，正式 API 以 src/index.ts 与 docs/components.md 为准。\n3. 内容语境使用地瓜机器人 RDK 开发者套件、NodeHub 与机器人训练场景；所有指标明确标注“演示数据”，不得伪装成真实集群或未经授权的官方上线产品。\n4. 统一消费 --dg-* 令牌，完成桌面与移动布局、键盘操作、读屏名称、加载/空/错误状态和 reduced-motion 降级。\n5. 官方 Logo 与地瓜机器人相关标识不在 MIT 授权范围内，不得修改、再分发或用于暗示官方背书。\n6. 运行类型检查、测试与构建，汇报页面入口、修改文件、验证结果和未覆盖边界。' },
      audit: { title: '任务 03 · 审查并迁移现有页面', prompt: '请从上到下审查当前页面并迁移到 Digua UI v1.1.2，直接完成修改与验证：\n1. 先输出页面信息架构与现有组件映射，识别导航、首屏、表单、数据、反馈、页尾及所有自定义样式，再按现有工程架构实施。\n2. 使用 digua-ui 正式导出与 digua-ui/styles.css 替换重复基础组件；复杂表格、日期、上传等能力优先保留 antd，不重复造轮子。\n3. 将颜色、字阶、间距、圆角、阴影和动效迁移到 --dg-* 令牌；保证信息顺序能回答“这是什么、用在哪里、如何开始、如何验证”。\n4. 检查 375/768/1440px 布局、键盘焦点、读屏名称、44px 触控目标、对比度、空/错/载状态和 reduced-motion。\n5. 保留合法品牌来源与权属声明；地瓜机器人名称、官方 Logo、D-Robotics、旭日与 RDK 等资产不属于 MIT 许可，不得修改或暗示官方背书。\n6. 运行类型检查、测试、构建与关键浏览器交互，逐项汇报已修复问题、修改文件、测试结果及未覆盖边界。' }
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

  /* ---------- 首屏实时工作台：三个真实数据视图 ---------- */
  var heroViews = {
    overview: {
      panel: '集群实时概览', title: 'BPU 利用率趋势',
      labels: ['集群利用率', '在训任务', '在线节点'], values: ['87.4', '128', '32'], units: ['%', '个', '/32'],
      trends: ['↗ 4.2%', '过去 24 小时', '全部可用'],
      line: 'M0 124 C35 116 52 88 84 94 S136 110 168 76 S224 38 252 58 S308 112 340 82 S392 30 424 48 S486 88 560 26', dot: 26
    },
    jobs: {
      panel: '训练队列实时概览', title: '任务吞吐趋势',
      labels: ['任务完成率', '排队任务', '今日训练时长'], values: ['96.2', '18', '1.8'], units: ['%', '个', 'kh'],
      trends: ['↗ 2.8%', '预计 12 分钟', '较昨日 +12%'],
      line: 'M0 132 C32 126 58 132 84 110 S138 68 168 88 S220 122 252 94 S304 54 340 64 S396 98 424 72 S490 38 560 54', dot: 54
    },
    nodes: {
      panel: '节点健康实时概览', title: '节点健康趋势',
      labels: ['平均核心温度', '节点可用率', '未恢复告警'], values: ['42', '99.98', '0'], units: ['°C', '%', '个'],
      trends: ['温度正常', '过去 30 天', '集群状态正常'],
      line: 'M0 86 C38 82 54 90 84 80 S138 72 168 78 S222 66 252 70 S306 62 340 68 S396 60 424 64 S492 54 560 58', dot: 58
    }
  };
  var heroTabs = $$('[data-hero-view]');
  function setMetric(valueId, unitId, labelId, value, unit, label) {
    var valueElement = document.getElementById(valueId);
    if (valueElement.firstChild && valueElement.firstChild.nodeType === 3) valueElement.firstChild.nodeValue = value;
    else valueElement.insertBefore(document.createTextNode(value), valueElement.firstChild);
    document.getElementById(unitId).textContent = unit; document.getElementById(labelId).textContent = label;
  }
  function renderHeroView(name) {
    var view = heroViews[name]; if (!view) return;
    setMetric('heroMetricA', 'heroMetricAUnit', 'heroMetricALabel', view.values[0], view.units[0], view.labels[0]);
    setMetric('heroMetricB', 'heroMetricBUnit', 'heroMetricBLabel', view.values[1], view.units[1], view.labels[1]);
    setMetric('heroMetricC', 'heroMetricCUnit', 'heroMetricCLabel', view.values[2], view.units[2], view.labels[2]);
    $$('.workbench__metrics em').forEach(function (item, index) { item.textContent = view.trends[index]; });
    $('#heroChartTitle').textContent = view.title; $('#heroChartPath').setAttribute('d', view.line);
    $('#heroChartArea').setAttribute('d', view.line + ' V150 H0 Z'); $('#heroChartDot').setAttribute('cy', String(view.dot));
    $('#heroChartSvgDesc').textContent = view.title + '示意数据曲线'; $('#heroWorkbenchPanel').setAttribute('aria-label', view.panel);
    heroTabs.forEach(function (tab) { tab.setAttribute('aria-selected', String(tab.getAttribute('data-hero-view') === name)); });
  }
  heroTabs.forEach(function (tab, index) {
    tab.addEventListener('click', function () { renderHeroView(tab.getAttribute('data-hero-view')); });
    tab.addEventListener('keydown', function (event) {
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
      event.preventDefault(); var direction = event.key === 'ArrowRight' ? 1 : -1;
      var next = heroTabs[(index + direction + heroTabs.length) % heroTabs.length]; next.focus(); next.click();
    });
  });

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
      $('#microDeployStatus').textContent = '已重置，等待部署演示';
      return;
    }
    microDeploy.setAttribute('data-state', 'loading');
    microDeploy.setAttribute('aria-busy', 'true');
    microDeploy.setAttribute('aria-disabled', 'true');
    $('#microDeployLabel').textContent = '部署中';
    $('#microDeployStatus').textContent = '正在运行本地部署状态演示';
    microDeployTimer = window.setTimeout(function () {
      microDeploy.setAttribute('data-state', 'success');
      microDeploy.removeAttribute('aria-busy');
      microDeploy.removeAttribute('aria-disabled');
      $('#microDeployLabel').textContent = '部署完成';
      $('#microDeployStatus').textContent = '本地部署状态演示已完成，再次点击可重置';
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
    $('#elementActionStatus').textContent = '正在创建本地演示任务';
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
  var templateMeta = {
    portal: { url: 'digua.robotics / discover', caption: '01 / DISCOVER — 品牌门户与产品生态' },
    console: { url: 'd-cloud / workspace / overview', caption: '02 / OPERATE — 高密度算力控制台' },
    profile: { url: 'developers / account / settings', caption: '03 / PERSONAL — 开发者账号与偏好' },
    platform: { url: 'nodehub / algorithms', caption: '04 / EXPLORE — 机器人算法产品平台' }
  };
  function updateTemplate(name) {
    if (!showcase || !templateMeta[name]) return;
    $$('[data-template-page]', showcase).forEach(function (page) { page.hidden = page.getAttribute('data-template-page') !== name; });
    $$('[data-template-tab]', showcase).forEach(function (tab) { tab.setAttribute('aria-selected', String(tab.getAttribute('data-template-tab') === name)); });
    $('#templateUrl').textContent = templateMeta[name].url; $('#templateCaption').textContent = templateMeta[name].caption;
    $('#templateCanvas').scrollTop = 0;
  }
  function selectTemplate(name) {
    /* 模板只替换局部面板；避免全页视图过渡在快速切换时互相中断。 */
    updateTemplate(name);
  }
  if (showcase) {
    var templateTabs = $$('[data-template-tab]', showcase);
    templateTabs.forEach(function (tab, index) {
      tab.addEventListener('click', function () { selectTemplate(tab.getAttribute('data-template-tab')); });
      tab.addEventListener('keydown', function (event) {
        if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
        event.preventDefault(); var next = templateTabs[(index + (event.key === 'ArrowRight' ? 1 : -1) + templateTabs.length) % templateTabs.length];
        next.focus(); next.click();
      });
    });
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

  /* ---------- 四套模板总览：克隆真实 DOM，只读、去 ID、按容器缩放 ---------- */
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
      var labels = { portal: '机器智能门户模板', console: '算力控制台模板', profile: '开发者个人中心模板', platform: '模型产品平台模板' };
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
      if (item.template) selectTemplate(item.template);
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

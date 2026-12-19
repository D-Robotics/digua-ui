/* Digua UI · Editorial craft interactions
   零依赖：实时预览、组件搜索、业务模板、阅读位置与安装命令复制。 */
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
  var categoryBar = $('.catbar-wrap'), lastComponentSection = $('#blocks');
  function updateProgress() {
    var max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    progress.style.transform = 'scaleX(' + Math.min(1, Math.max(0, window.scrollY / max)).toFixed(4) + ')';
    if (categoryBar && lastComponentSection) {
      var beyondComponents = window.scrollY > lastComponentSection.offsetTop + lastComponentSection.offsetHeight - 180;
      categoryBar.classList.toggle('is-context-hidden', beyondComponents);
    }
    scrollRaf = null;
  }
  function requestProgress() { if (scrollRaf === null) scrollRaf = requestAnimationFrame(updateProgress); }
  window.addEventListener('scroll', requestProgress, { passive: true });
  window.addEventListener('resize', requestProgress, { passive: true });
  updateProgress();

  /* ---------- 顶部安装命令：复制结果直接反馈在控件上 ---------- */
  var installButton = $('#installCopy');
  if (installButton) installButton.addEventListener('click', function () {
    copyText('npm install digua-ui antd react react-dom', function () {
      var label = $('span', installButton), original = label.textContent;
      label.textContent = '已复制安装命令'; installButton.classList.add('is-copied');
      window.setTimeout(function () { label.textContent = original; installButton.classList.remove('is-copied'); }, 1800);
    });
  });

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
    ['library', 'templates', 'palette', 'guide'].forEach(function (id) {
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

  /* 控制台侧栏：当前项与页头同步，保留真实导航反馈。 */
  $$('[data-console-nav]').forEach(function (button) {
    button.addEventListener('click', function () {
      $$('[data-console-nav]').forEach(function (item) { item.classList.toggle('is-active', item === button); });
      $('#consoleTemplateTitle').textContent = button.getAttribute('data-console-nav');
    });
  });

  /* 个人中心选项卡：状态语义完整，键盘可聚焦。 */
  $$('.profile-settings__tabs button').forEach(function (button) {
    button.setAttribute('role', 'tab');
    button.addEventListener('click', function () {
      $$('.profile-settings__tabs button').forEach(function (item) { item.setAttribute('aria-selected', String(item === button)); });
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
  $$('[data-platform-filter]').forEach(function (button) {
    button.addEventListener('click', function () {
      platformFilter = button.getAttribute('data-platform-filter');
      $$('[data-platform-filter]').forEach(function (item) { item.classList.toggle('is-active', item === button); });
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
      filteredItems = searchItems.filter(function (item) { return !query || (item.title + ' ' + item.meta + ' ' + item.category).toLowerCase().indexOf(query) !== -1; }).slice(0, 10);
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
      $('#commandResultCount').textContent = query ? filteredItems.length + ' 个结果' : searchItems.length + ' 个可检索示例';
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
      if (item.template) selectTemplate(item.template);
      var target = document.getElementById(item.target); if (!target) return;
      var section = target.closest('section[data-cat]');
      if (section && section.hidden) $('.catbar__item[data-cat="all"]').click();
      window.setTimeout(function () {
        target.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block: 'start' });
        if (target.classList.contains('component-block')) {
          target.classList.add('is-command-target'); window.setTimeout(function () { target.classList.remove('is-command-target'); }, 1500);
        }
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

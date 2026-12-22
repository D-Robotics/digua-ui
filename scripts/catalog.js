(function () {
  'use strict';

  var $ = function (selector, scope) { return (scope || document).querySelector(selector); };
  var $$ = function (selector, scope) { return Array.prototype.slice.call((scope || document).querySelectorAll(selector)); };
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var main = $('.page');
  var library = document.getElementById('library');
  if (!main || !library) return;

  var groupOrder = ['general', 'form', 'layout', 'data', 'feedback', 'motion', 'spatial', 'blocks'];
  var groupNames = { general: '通用', form: '表单输入', layout: '导航布局', data: '数据展示', feedback: '反馈', motion: '动效', spatial: '空间与玻璃', blocks: '业务区块' };
  var categoryGroups = { basic: 'general', form: 'form', layout: 'layout', data: 'data', feedback: 'feedback', motion: 'motion', spatial: 'spatial', glass: 'spatial', blocks: 'blocks' };
  var singleSlugs = ['button', '', '', '', '', 'form', 'password', 'otp', 'autocomplete', 'cascader', 'date-picker', 'upload', 'rate', 'sidebar', 'grid', 'steps', 'timeline', '', 'shared-element', 'dynamic-island', 'scene-lens', 'glass-metrics', 'glass-dock', 'glass-sheet', 'glass-token', 'scroll-story', 'expandable-search', 'spotlight', 'border-beam', 'magnetic-button', 'marquee', 'split-text', 'number-ticker', 'text-scramble', 'typewriter', 'table', 'progress', 'data-grid', 'list', 'description-list', 'line-chart', 'bar-chart', 'donut-chart', 'alert', '', 'popconfirm', 'result', 'dashboard', 'login', 'portal-cards'];
  // 目录条目统一“组件名 + 中文用途”；旧块标题与惯例不一致的在此覆盖。
  var titleOverrides = { 'glass-token': 'Glass Token 毛玻璃配方', 'description-list': 'DescriptionList 描述列表', login: 'Login 登录卡', 'portal-cards': 'Portal Cards 门户卡片', 'magnetic-button': 'Magnetic Button 磁吸按钮', 'border-beam': 'Border Beam 流光边框' };
  // 不属于 component-block / element-card 的示例：按选择器整体进入目录，保持原有事件与内部结构。
  var selectorItems = [
    { slug: 'micro-status', title: 'Micro Tiles 状态微动效', meta: '节点脉冲 · 吞吐声波 · 任务计数 · Epoch 进度环 · 自动缩放开关 · 部署状态机', group: 'motion', selector: '#motionPrelude .micro-launch__grid' },
    { slug: 'glass-material-lab', title: 'Glass Material 玻璃材质实验台', meta: '背景模糊 · 表面不透明度 · 边缘高光 · 地瓜橙 / 香槟 / 烟灰材质', group: 'spatial', selector: '#glassMaterialLab' },
    { slug: 'glass-focus-timer', title: 'Glass Focus 玻璃专注计时', meta: '五分钟专注 · 开始 · 暂停 · 继续 · 重置', group: 'spatial', selector: '#glassFocusTimer' },
    { slug: 'glass-refraction-card', title: 'Glass Refraction 折光卡片', meta: '指针折光 · 点击或 Enter 翻面 · 减少动态降级', group: 'spatial', selector: '#glassRefractionCard' },
    { slug: 'glass-toast-stack', title: 'Glass Toast 玻璃通知堆栈', meta: '透明通知层级 · 最多三条 · 逐条关闭', group: 'spatial', selector: '#glassToastStack' },
    { slug: 'afterglow-player', title: 'Afterglow Player 光丝播放器', meta: '本地合成短曲 · 四段光丝图案 · 播放进度 · 随机与循环', group: 'spatial', selector: '#afterglowPlayerCard' },
    { slug: 'afterglow-motifs', title: 'Afterglow Motifs 图案切换', meta: '绽放 · 星环 · 潮汐 · 蝶翼 · 方向键切换 · 地瓜橙浮光', group: 'spatial', selector: '#afterglowMotifsCard' },
    { slug: 'afterglow-clock', title: 'Afterglow Clock 世界时钟', meta: '浏览器时区数据库 · 当地时间 · 昼夜日月与山景', group: 'spatial', selector: '#afterglowClockCard' },
    { slug: 'afterglow-export', title: 'Afterglow Export 壁纸导出', meta: '地瓜橙 PNG · 无文字壁纸 · 当前图案与画幅联动', group: 'spatial', selector: '#afterglowExportCard' }
  ];
  var splitItems = {
    1: [
      { slug: 'tag', title: 'Tag 标签', meta: '状态标签 · 颜色与文字共同表达', row: 'tag' },
      { slug: 'badge', title: 'Badge 徽标', meta: '计数徽标 · 状态圆点', row: 'badge' }
    ],
    2: [
      { slug: 'segmented', title: 'Segmented 分段选择', meta: '互斥视图切换 · 键盘可操作', row: 'segmented', hide: '.dg-tooltip' },
      { slug: 'tooltip', title: 'Tooltip 文字提示', meta: '悬停与键盘聚焦提示', row: 'segmented', hide: '#demoSegmented' },
      { slug: 'dropdown', title: 'Dropdown 下拉菜单', meta: '操作菜单 · 键盘导航', row: 'dropdown' },
      { slug: 'divider-backtop', title: 'Divider 与 BackTop', meta: '内容分割与返回顶部', row: 'divider' }
    ],
    3: [
      { slug: 'input', title: 'Input 输入框', meta: '文本输入 · 图标 · 校验错误态', fields: ['demoTask', 'demoSearch', 'demoErr'] },
      { slug: 'select', title: 'Select 选择器', meta: '列表选择 · 单选与键盘操作', fields: ['demoSelect'] },
      { slug: 'textarea', title: 'Textarea 文本域', meta: '多行文本输入', fields: ['demoArea'] }
    ],
    4: [
      { slug: 'switch', title: 'Switch 开关', meta: '二态切换 · 禁用状态', row: 'switch' },
      { slug: 'checkbox', title: 'Checkbox 复选框', meta: '多项选择', row: 'checkbox' },
      { slug: 'radio', title: 'Radio 单选框', meta: '互斥选项', row: 'radio' },
      { slug: 'slider', title: 'Slider 滑动输入', meta: '范围选择 · 实时读数', row: 'slider' }
    ],
    17: [
      { slug: 'breadcrumb', title: 'Breadcrumb 面包屑', meta: '层级路径导航', row: 'breadcrumb' },
      { slug: 'tabs', title: 'Tabs 选项卡', meta: '内容分区切换', row: 'tabs' },
      { slug: 'pagination', title: 'Pagination 分页', meta: '列表分页导航', row: 'pagination' }
    ],
    44: [
      { slug: 'toast', title: 'Toast 轻提示', meta: '成功 · 警告 · 失败反馈', row: 'toast' },
      { slug: 'notification', title: 'Notification 通知', meta: '全局状态通知', row: 'overlay', buttons: ['notifyDemo'] },
      { slug: 'modal', title: 'Modal 对话框', meta: '模态交互 · 焦点管理', row: 'overlay', buttons: ['openModal'] },
      { slug: 'drawer', title: 'Drawer 抽屉', meta: '侧边任务面板', row: 'overlay', buttons: ['openDrawer'] }
    ]
  };
  var elementSlugs = ['button-lab', 'precision-slider', 'segmented-control', 'node-stepper', 'choice-chips', 'skeleton', 'toast-card', 'pagination-compact', 'status-badge', 'glass-player', 'tooltip-copy', 'orbit-replay'];
  var elementGroups = ['general', 'form', 'general', 'form', 'form', 'feedback', 'feedback', 'layout', 'data', 'spatial', 'general', 'motion'];
  var elementMetas = ['按钮变体与反馈', '精确数值滑动', '分段视图切换', '节点数量步进', '能力多选与计数', '内容加载状态', '可关闭操作反馈', '小空间分页导航', '健康状态表达', '玻璃播放器与声波', '键盘可发现提示', '轨道动效重播'];
  // 目录使用“中文名 + 组件名”，卡片内的文案式标题保留在示例说明里。
  var elementTitles = ['按钮体系 Button', '精确滑块 Slider', '分段选择 Segmented', '节点步进器 Stepper', '能力多选 Chips', '骨架屏 Skeleton', '轻量通知 Toast', '紧凑分页 Pagination', '状态徽章 StatusBadge', '玻璃播放器 Glass Player', '提示与复制 Tooltip', '轨道动效重播 Orbit'];
  var items = [];
  var sourceBlocks = [];
  var bySlug = {};
  var current = '';
  var currentBlock = null;
  var currentCode = '';
  var homes = new WeakMap();
  var catalog = null;
  var liquidSelection = null;

  function after(reference, element) {
    if (reference.nextSibling === element) return element;
    reference.parentNode.insertBefore(element, reference.nextSibling);
    return element;
  }

  function hideLegacySection(id) {
    var element = document.getElementById(id);
    if (element) element.hidden = true;
  }

  function addItem(config) {
    var item = {
      slug: config.slug,
      title: config.title,
      meta: config.meta || '',
      category: config.category,
      group: config.group || categoryGroups[config.category] || 'general',
      blockIndex: config.blockIndex,
      elementIndex: config.elementIndex,
      row: config.row || '',
      fields: config.fields || [],
      buttons: config.buttons || [],
      hide: config.hide || '',
      selector: config.selector || ''
    };
    if (bySlug[item.slug]) throw new Error('重复的组件目录标识：' + item.slug);
    items.push(item);
    bySlug[item.slug] = item;
  }

  function buildItems() {
    var blocks = sourceBlocks = $$('section[data-cat] .component-block');
    blocks.forEach(function (block, index) {
      var section = block.closest('section[data-cat]');
      var title = ($('.component-block__title', block) || {}).textContent || '';
      var meta = ($('.component-block__api', block) || {}).textContent || '';
      if (splitItems[index]) {
        splitItems[index].forEach(function (part) {
          addItem({ slug: part.slug, title: part.title, meta: part.meta, category: section.id, blockIndex: index, row: part.row, fields: part.fields, buttons: part.buttons, hide: part.hide });
        });
      } else {
        addItem({ slug: singleSlugs[index], title: titleOverrides[singleSlugs[index]] || (index === 43 ? 'Alert 内联提示' : title), meta: index === 43 ? '成功 · 警告 · 错误 · 品牌提示' : meta, category: section.id, blockIndex: index });
      }
    });
    selectorItems.forEach(function (part) {
      var node = $(part.selector);
      if (!node) return;
      addItem({ slug: part.slug, title: part.title, meta: part.meta, category: part.group, group: part.group, selector: part.selector });
      bySlug[part.slug].node = node;
    });
    $$('.element-card').forEach(function (card, index) {
      addItem({ slug: elementSlugs[index], title: elementTitles[index] + ' · ' + ($('h3', card) || {}).textContent.trim(), meta: elementMetas[index] + ' · ' + card.getAttribute('data-element-keywords'), category: 'feedback', group: elementGroups[index], elementIndex: index });
    });
    if (window.DiguaKinetics) {
      window.DiguaKinetics.items.forEach(function (part) {
        addItem({
          slug: part.slug,
          title: part.title,
          meta: part.meta,
          category: 'motion',
          group: part.group,
          selector: '[data-kinetic="' + part.slug + '"]'
        });
        bySlug[part.slug].node = part.node;
      });
    }
    // 分页顺序必须与目录的八组视觉顺序一致；现代 JavaScript 的稳定排序保留组内原始顺序。
    items.sort(function (a, b) { return groupOrder.indexOf(a.group) - groupOrder.indexOf(b.group); });
  }

  function buildCatalog() {
    library.className = 'catalog reveal in';
    library.setAttribute('role', 'region');
    library.setAttribute('aria-labelledby', 'catalogTitle');
    library.innerHTML = '';
    var head = document.createElement('header');
    head.className = 'catalog__head';
    head.innerHTML = '<div><span>COMPONENT LIBRARY / ' + items.length + '</span><h2 id="catalogTitle">' + items.length + ' 种可能，随取随用。</h2></div><p>八组分类，搜索即达。</p>';
    library.appendChild(head);
    catalog = document.createElement('div');
    catalog.className = 'catalog__shell';
    library.appendChild(catalog);
    var toolbar = document.createElement('div');
    toolbar.className = 'catalog__toolbar';
    toolbar.innerHTML = '<label class="catalog__search"><span class="sr-only">搜索组件目录</span><svg width="17" height="17" aria-hidden="true"><use href="#i-search"/></svg><input id="catalogSearch" type="search" placeholder="搜索 Button、表格、动效…" autocomplete="off"></label><span class="catalog__count" id="catalogCount" aria-live="polite"></span><button class="catalog__mobile-toggle" id="catalogMobileToggle" type="button" aria-expanded="false" aria-controls="catalogSidebar">选择组件</button>';
    catalog.appendChild(toolbar);
    var layout = document.createElement('div');
    layout.className = 'catalog__layout';
    catalog.appendChild(layout);
    var sidebar = document.createElement('aside');
    sidebar.id = 'catalogSidebar';
    sidebar.className = 'catalog__sidebar';
    var nav = document.createElement('nav');
    nav.setAttribute('aria-label', '组件目录');
    groupOrder.forEach(function (group) {
      var section = document.createElement('section');
      section.className = 'catalog__group';
      section.dataset.group = group;
      var heading = document.createElement('h3');
      heading.textContent = groupNames[group];
      section.appendChild(heading);
      items.filter(function (item) { return item.group === group; }).forEach(function (item) {
        var button = document.createElement('button');
        button.type = 'button';
        button.className = 'catalog__item';
        button.dataset.slug = item.slug;
        button.setAttribute('aria-current', 'false');
        var title = document.createElement('span');
        title.textContent = item.title;
        var mark = document.createElement('i');
        mark.setAttribute('aria-hidden', 'true');
        button.appendChild(mark);
        button.appendChild(title);
        button.addEventListener('click', function () { selectItem(item.slug, { scroll: false, share: true, focusDetail: false }); });
        section.appendChild(button);
      });
      nav.appendChild(section);
    });
    var close = document.createElement('button');
    close.type = 'button';
    close.id = 'catalogMobileClose';
    close.className = 'catalog__mobile-close';
    close.textContent = '关闭目录';
    close.addEventListener('click', toggleSidebar);
    // 关闭按钮放在目录列表之前：手机端列表可滚动，按钮需始终位于可见的首屏。
    sidebar.appendChild(close);
    sidebar.appendChild(nav);
    layout.appendChild(sidebar);
    if (window.DiguaLiquidSelection) liquidSelection = window.DiguaLiquidSelection.attach(nav, '.catalog__item[aria-current="true"]', { radius: '10px' });

    var detail = document.createElement('article');
    detail.className = 'catalog__detail';
    detail.setAttribute('aria-labelledby', 'catalogItemTitle');
    detail.innerHTML = '<div class="catalog__detail-head"><div><span id="catalogItemGroup"></span><h3 id="catalogItemTitle" tabindex="-1"></h3><p id="catalogItemMeta"></p></div><div class="catalog__detail-actions"><button class="copy-btn" id="catalogCopy" type="button">复制当前代码</button><a id="catalogDoc" href="https://github.com/D-Robotics/digua-ui/blob/main/docs/components.md" target="_blank" rel="noreferrer">组件文档 ↗</a></div></div><div class="catalog__tabs" role="tablist" aria-label="组件详情视图"><button id="catalogPreviewTab" type="button" role="tab" aria-selected="true" aria-controls="catalogPreview" data-catalog-tab="preview">预览</button><button id="catalogCodeTab" type="button" role="tab" aria-selected="false" aria-controls="catalogCode" data-catalog-tab="code" tabindex="-1">代码</button><button id="catalogApiTab" type="button" role="tab" aria-selected="false" aria-controls="catalogApi" data-catalog-tab="api" tabindex="-1">说明</button></div><div id="catalogPreview" class="catalog__preview" role="tabpanel" aria-labelledby="catalogPreviewTab"></div><div id="catalogCode" class="catalog__code" role="tabpanel" aria-labelledby="catalogCodeTab" hidden><pre><code id="catalogCodeText"></code></pre></div><div id="catalogApi" class="catalog__api" role="tabpanel" aria-labelledby="catalogApiTab" hidden><strong id="catalogApiTitle"></strong><p id="catalogApiText"></p><p>门户示例用于展示组合方式；React 正式导出与属性以组件文档和 <code>src/index.ts</code> 为准。</p></div><div class="catalog__pager"><button id="catalogPrevious" type="button" aria-label="上一个组件">← 上一个</button><span id="catalogPosition" aria-live="polite"></span><button id="catalogNext" type="button" aria-label="下一个组件">下一个 →</button></div>';
    layout.appendChild(detail);

    $('#catalogSearch').addEventListener('input', filterItems);
    $('#catalogPrevious').addEventListener('click', function () { moveItem(-1); });
    $('#catalogNext').addEventListener('click', function () { moveItem(1); });
    $('#catalogMobileToggle').addEventListener('click', toggleSidebar);
    $('#catalogCopy').addEventListener('click', copyCurrentCode);
    $$('[data-catalog-tab]', detail).forEach(function (tab, index) {
      tab.addEventListener('click', function () { selectTab(tab.getAttribute('data-catalog-tab')); });
      tab.addEventListener('keydown', function (event) {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
        event.preventDefault();
        var tabs = $$('[data-catalog-tab]', detail);
        var next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
        tabs[next].focus(); selectTab(tabs[next].getAttribute('data-catalog-tab'));
      });
    });
    $('#catalogSearch').addEventListener('keydown', function (event) {
      if (event.key !== 'ArrowDown') return;
      event.preventDefault();
      var first = $('.catalog__item:not([hidden])', sidebar);
      if (first) first.focus();
    });
    $$('.catalog__item', sidebar).forEach(function (button, index, buttons) {
      button.addEventListener('keydown', function (event) {
        if (!['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
        event.preventDefault();
        var visible = buttons.filter(function (item) { return !item.hidden; });
        var position = visible.indexOf(button);
        var next = event.key === 'Home' ? 0 : event.key === 'End' ? visible.length - 1 : (position + (event.key === 'ArrowDown' ? 1 : -1) + visible.length) % visible.length;
        visible[next].focus();
      });
    });
  }

  function selectTab(name) {
    $$('[data-catalog-tab]', catalog).forEach(function (tab) {
      var active = tab.getAttribute('data-catalog-tab') === name;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
    });
    ['preview', 'code', 'api'].forEach(function (panel) {
      document.getElementById('catalog' + panel.charAt(0).toUpperCase() + panel.slice(1)).hidden = panel !== name;
    });
    if (name === 'code') renderCode();
  }

  function filterItems() {
    var query = $('#catalogSearch').value.trim().toLowerCase();
    var shown = 0;
    items.forEach(function (item) {
      var button = $('.catalog__item[data-slug="' + item.slug + '"]', catalog);
      var match = !query || (item.title + ' ' + item.meta + ' ' + groupNames[item.group]).toLowerCase().indexOf(query) !== -1;
      button.hidden = !match;
      if (match) shown += 1;
    });
    $$('.catalog__group', catalog).forEach(function (group) {
      group.hidden = !$('.catalog__item:not([hidden])', group);
    });
    $('#catalogCount').textContent = query ? shown + ' / ' + items.length + ' 个条目' : items.length + ' 个目录条目';
    var empty = $('.catalog__empty', catalog);
    if (!shown && !empty) {
      empty = document.createElement('p');
      empty.className = 'catalog__empty';
      empty.textContent = '没有匹配条目，请尝试英文组件名或中文用途。';
      $('.catalog__sidebar nav', catalog).appendChild(empty);
    } else if (shown && empty) empty.remove();
  }

  function resetSplit(block) {
    $$('.demo-row, .dg-field, .dg-btn, .dg-tooltip, .dg-segmented', block).forEach(function (element) { element.hidden = false; });
  }

  function applySplit(item, block) {
    resetSplit(block);
    if (item.row) {
      $$('.demo-row', block).forEach(function (row) {
        var label = $('.demo-label', row);
        row.hidden = !label || label.textContent.trim() !== item.row;
      });
    }
    if (item.fields.length) {
      $$('.dg-field', block).forEach(function (field) {
        field.hidden = !item.fields.some(function (id) { return document.getElementById(id) && field.contains(document.getElementById(id)); });
      });
    }
    if (item.buttons.length) {
      $$('.demo-row > .dg-btn', block).forEach(function (button) { button.hidden = item.buttons.indexOf(button.id) === -1; });
    }
    if (item.hide) {
      var hidden = $(item.hide, block);
      if (hidden) hidden.hidden = true;
    }
  }

  function restoreCurrent() {
    if (!currentBlock) return;
    var home = homes.get(currentBlock);
    if (home) home.parent.insertBefore(currentBlock, home.nextSibling);
    currentBlock = null;
  }

  function getElement(index) { return $$('.element-card')[index]; }

  function positionActiveItem(center) {
    var active = $('.catalog__item[aria-current="true"]', catalog);
    var nav = $('#catalogSidebar nav');
    if (!active || !nav || !nav.clientHeight) return;
    var itemBox = active.getBoundingClientRect(), navBox = nav.getBoundingClientRect();
    var outside = itemBox.top < navBox.top || itemBox.bottom > navBox.bottom;
    if (center || outside) {
      var offset = center ? Math.max(14, (nav.clientHeight - itemBox.height) / 2) : 14;
      nav.scrollTop += itemBox.top - navBox.top - offset;
    }
    if (liquidSelection) liquidSelection.update();
  }

  function selectItem(slug, options) {
    var item = bySlug[slug];
    if (!item) return;
    options = options || {};
    restoreCurrent();
    current = item.slug;
    var block = item.selector ? item.node
      : item.elementIndex === undefined ? sourceBlocks[item.blockIndex] : getElement(item.elementIndex);
    if (!block) return;
    if (!homes.has(block)) homes.set(block, { parent: block.parentNode, nextSibling: block.nextSibling });
    if (item.elementIndex === undefined) applySplit(item, block);
    block.hidden = false;
    block.classList.add('in');
    $('#catalogPreview').appendChild(block);
    if (!reduceMotion.matches && block.animate) {
      block.animate([
        { opacity: 0, transform: 'translateY(10px) scale(.995)' },
        { opacity: 1, transform: 'translateY(0) scale(1)' }
      ], { duration: 420, easing: 'cubic-bezier(.16,1,.3,1)' });
    }
    currentBlock = block;
    $('#catalogItemTitle').textContent = item.title;
    $('#catalogItemGroup').textContent = groupNames[item.group] + ' / 可交互预览';
    $('#catalogItemMeta').textContent = item.meta || '直接操作预览，查看默认、悬停、聚焦与反馈状态。';
    $('#catalogApiTitle').textContent = item.title;
    $('#catalogApiText').textContent = item.meta || '组合交互示例';
    $('#catalogDoc').href = item.elementIndex === undefined ? 'https://github.com/D-Robotics/digua-ui/blob/main/docs/components.md' : 'https://github.com/D-Robotics/digua-ui';
    var index = items.indexOf(item);
    $('#catalogPosition').textContent = String(index + 1).padStart(2, '0') + ' / ' + String(items.length).padStart(2, '0');
    $$('.catalog__item', catalog).forEach(function (button) { button.setAttribute('aria-current', button.getAttribute('data-slug') === item.slug ? 'true' : 'false'); });
    // 只滚动目录容器自身，不带动页面滚动；透镜在 ARIA 状态确定后同步位置。
    positionActiveItem(false);
    selectTab('preview');
    if (options.share) {
      var url = new URL(window.location.href);
      url.searchParams.set('component', item.slug);
      url.searchParams.delete('cat');
      var method = url.href === window.location.href ? 'replaceState' : 'pushState';
      window.history[method]({ diguaComponent: item.slug }, '', url.href);
    }
    if (catalog.classList.contains('is-sidebar-open')) toggleSidebar();
    if (options.scroll) library.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block: 'start' });
    if (options.focusDetail) $('#catalogItemTitle').focus({ preventScroll: true });
    document.dispatchEvent(new CustomEvent('digua:componentchange', { detail: { slug: item.slug, title: item.title } }));
  }

  function moveItem(direction) {
    var index = items.indexOf(bySlug[current]);
    selectItem(items[(index + direction + items.length) % items.length].slug, { share: true, focusDetail: true });
  }

  function toggleSidebar() {
    var open = !catalog.classList.contains('is-sidebar-open');
    catalog.classList.toggle('is-sidebar-open', open);
    $('#catalogMobileToggle').setAttribute('aria-expanded', String(open));
    $('#catalogMobileToggle').textContent = open ? '收起目录' : '选择组件';
    if (open) {
      // 侧栏从 display:none 恢复后立即重新测量，当前项在长目录中仍保持可见。
      positionActiveItem(true);
      var active = $('.catalog__item[aria-current="true"]', catalog);
      if (active) active.focus({ preventScroll: true });
    } else $('#catalogMobileToggle').focus({ preventScroll: true });
  }

  function escapeCode(value) {
    return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  var voidCodeElements = { area: true, base: true, br: true, col: true, embed: true, hr: true, img: true, input: true, link: true, meta: true, param: true, source: true, track: true, wbr: true };

  function formatCodeNode(node, depth) {
    var indent = new Array(depth + 1).join('  ');
    if (node.nodeType === Node.TEXT_NODE) {
      var text = node.textContent.replace(/\s+/g, ' ').trim();
      return text ? indent + escapeCode(text) : '';
    }
    if (node.nodeType === Node.COMMENT_NODE) return indent + '<!--' + node.textContent + '-->';
    if (node.nodeType !== Node.ELEMENT_NODE) return '';
    var tag = node.tagName.toLowerCase();
    var attributes = Array.prototype.map.call(node.attributes, function (attribute) {
      return ' ' + attribute.name + '="' + escapeCode(attribute.value).replace(/"/g, '&quot;') + '"';
    }).join('');
    var opening = '<' + tag + attributes + '>';
    var closing = '</' + tag + '>';
    if (voidCodeElements[tag]) return indent + opening;
    var childElements = $$(':scope > *', node);
    if (!childElements.length) return indent + opening + escapeCode(node.textContent.trim()) + closing;
    var lines = [indent + opening];
    Array.prototype.forEach.call(node.childNodes, function (child) {
      var formatted = formatCodeNode(child, depth + 1);
      if (formatted) lines.push(formatted);
    });
    lines.push(indent + closing);
    return lines.join('\n');
  }

  function highlightTag(tag) {
    var tokens = /("[^"]*"|'[^']*')|(<\/?[a-zA-Z][\w:-]*|\/?>)|(\s+[a-zA-Z_:][\w:.-]*(?=\s|=|\/?>))/g;
    var output = '', position = 0, match;
    while ((match = tokens.exec(tag))) {
      output += escapeCode(tag.slice(position, match.index));
      var className = match[1] ? 'catalog-code__value' : match[2] ? 'catalog-code__tag' : 'catalog-code__attr';
      output += '<span class="' + className + '">' + escapeCode(match[0]) + '</span>';
      position = match.index + match[0].length;
    }
    return output + escapeCode(tag.slice(position));
  }

  function highlightMarkup(code) {
    var tags = /<!--[\s\S]*?-->|<\/?[a-zA-Z](?:[^>"']|"[^"]*"|'[^']*')*>/g;
    var output = '', position = 0, match;
    while ((match = tags.exec(code))) {
      output += escapeCode(code.slice(position, match.index));
      output += match[0].indexOf('<!--') === 0
        ? '<span class="catalog-code__comment">' + escapeCode(match[0]) + '</span>'
        : highlightTag(match[0]);
      position = match.index + match[0].length;
    }
    return output + escapeCode(code.slice(position));
  }

  function renderCode() {
    var item = bySlug[current];
    currentCode = currentBlock ? formatCodeNode(currentBlock, 0) : '';
    // currentCode 是可复制的 HTML 源码；高亮时再做一次 DOM 转义，界面仍显示源码中的实体原文。
    $('#catalogCodeText').innerHTML = highlightMarkup(currentCode);
    $('#catalogCopy').textContent = '复制 ' + item.title + ' 代码';
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    var area = document.createElement('textarea');
    area.value = text;
    document.body.appendChild(area);
    area.select();
    document.execCommand('copy');
    area.remove();
    return Promise.resolve();
  }

  function copyCurrentCode() {
    renderCode();
    copyText(currentCode).then(function () {
      var button = $('#catalogCopy');
      var previous = button.textContent;
      button.textContent = '已复制';
      window.setTimeout(function () { button.textContent = previous; }, 1500);
    });
  }

  function itemForTarget(target) {
    var block = target && target.closest ? target.closest('.component-block') : null;
    var blockIndex = sourceBlocks.indexOf(block);
    if (blockIndex >= 0) {
      var match = items.filter(function (item) { return item.blockIndex === blockIndex; })[0];
      if (match) return match.slug;
    }
    var card = target && target.closest ? target.closest('.element-card') : null;
    if (card) return elementSlugs[$$('.element-card').indexOf(card)];
    var custom = items.filter(function (item) { return item.selector && target && target.closest && item.node.contains(target); })[0];
    return custom ? custom.slug : '';
  }

  function searchItems() {
    return items.map(function (item) {
      return { title: item.title, meta: item.meta, category: groupNames[item.group], slug: item.slug, target: '' };
    });
  }

  function buildShowcase() {
    var section = document.getElementById('templates');
    var showcase = document.getElementById('templateShowcase');
    var overview = document.getElementById('templateOverview');
    if (!section || !showcase) return;
    if (overview) overview.hidden = true;
    var head = $('.section__head', section);
    $('.section__title', head).textContent = '六种产品形态，一套设计语言。';
    $('.section__index', head).textContent = '02';
    $('.section__desc', head).textContent = '完整作品，直接操作。';
    showcase.classList.add('is-launch-ready');
  }

  function reorderPage() {
    var cursor = $('.hero');
    [document.getElementById('start'), document.getElementById('templates'), library].forEach(function (element) { if (element) cursor = after(cursor, element); });
    ['basic', 'form', 'layout', 'spatial', 'glass', 'motion', 'data', 'feedback', 'blocks'].forEach(function (id) { var section = document.getElementById(id); if (section) { section.hidden = true; cursor = after(cursor, section); } });
    ['palette', 'tokens'].forEach(function (id) { var section = document.getElementById(id); if (section) cursor = after(cursor, section); });
    var context = $('.robotics-context');
    if (context) {
      context.classList.add('robotics-context--standalone');
      cursor = after(cursor, context);
    }
    ['motionPrelude', 'elements', 'featured'].forEach(hideLegacySection);
    var strip = $('.release-strip');
    if (strip) $('.hero').insertAdjacentElement('afterend', strip);
  }

  reorderPage();
  buildItems();
  buildCatalog();
  buildShowcase();
  filterItems();
  var params = new URLSearchParams(window.location.search);
  var initial = params.get('component');
  if (!bySlug[initial]) {
    var oldCategory = params.get('cat');
    initial = oldCategory ? (items.filter(function (item) { return item.category === oldCategory; })[0] || items[0]).slug : items[0].slug;
  }
  selectItem(initial, { share: false });
  window.addEventListener('popstate', function () {
    var slug = new URLSearchParams(window.location.search).get('component');
    if (bySlug[slug]) selectItem(slug, { share: false });
  });
  window.DiguaCatalog = {
    select: function (slug, options) { selectItem(slug, options || { scroll: true, share: true, focusDetail: true }); },
    slugForTarget: itemForTarget,
    searchItems: searchItems
  };
  document.documentElement.setAttribute('data-catalog-ready', 'true');
})();

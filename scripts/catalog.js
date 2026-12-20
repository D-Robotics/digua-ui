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
  // 不属于 component-block / element-card 的演示：按选择器整体进入目录，保持原有事件与内部结构。
  var selectorItems = [
    { slug: 'micro-status', title: 'Micro Tiles 状态微动效', meta: '节点脉冲 · 吞吐声波 · 任务计数 · Epoch 进度环 · 自动缩放开关 · 部署状态机', group: 'motion', selector: '#motionPrelude .micro-launch__grid' }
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
  // 目录使用“中文名 + 组件名”，卡片内的文案式标题保留在演示说明里。
  var elementTitles = ['按钮体系 Button', '精确滑块 Slider', '分段选择 Segmented', '节点步进器 Stepper', '能力多选 Chips', '骨架屏 Skeleton', '轻量通知 Toast', '紧凑分页 Pagination', '状态徽章 StatusBadge', '玻璃播放器 Glass Player', '提示与复制 Tooltip', '轨道动效重播 Orbit'];
  var items = [];
  var sourceBlocks = [];
  var bySlug = {};
  var current = '';
  var currentBlock = null;
  var homes = new WeakMap();
  var catalog = null;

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
      addItem({ slug: part.slug, title: part.title, meta: part.meta, category: 'motion', group: part.group, selector: part.selector });
      bySlug[part.slug].node = node;
    });
    $$('.element-card').forEach(function (card, index) {
      addItem({ slug: elementSlugs[index], title: elementTitles[index] + ' · ' + ($('h3', card) || {}).textContent.trim(), meta: elementMetas[index] + ' · ' + card.getAttribute('data-element-keywords'), category: 'feedback', group: elementGroups[index], elementIndex: index });
    });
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
    head.innerHTML = '<div><span>COMPONENT LIBRARY / SEARCH &amp; BROWSE</span><h2 id="catalogTitle">按组件查找，按需取用。</h2></div><p>目录按用途分成八组，一次只看一个组件；所有演示均可直接操作，目录与搜索支持可分享地址。</p>';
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

    var detail = document.createElement('article');
    detail.className = 'catalog__detail';
    detail.setAttribute('aria-labelledby', 'catalogItemTitle');
    detail.innerHTML = '<div class="catalog__detail-head"><div><span id="catalogItemGroup"></span><h3 id="catalogItemTitle" tabindex="-1"></h3><p id="catalogItemMeta"></p></div><div class="catalog__detail-actions"><button class="copy-btn" id="catalogCopy" type="button">复制当前代码</button><a id="catalogDoc" href="https://github.com/D-Robotics/digua-ui/blob/main/docs/components.md" target="_blank" rel="noreferrer">组件文档 ↗</a></div></div><div class="catalog__tabs" role="tablist" aria-label="组件详情视图"><button id="catalogPreviewTab" type="button" role="tab" aria-selected="true" aria-controls="catalogPreview" data-catalog-tab="preview">预览</button><button id="catalogCodeTab" type="button" role="tab" aria-selected="false" aria-controls="catalogCode" data-catalog-tab="code" tabindex="-1">代码</button><button id="catalogApiTab" type="button" role="tab" aria-selected="false" aria-controls="catalogApi" data-catalog-tab="api" tabindex="-1">说明</button></div><div id="catalogPreview" class="catalog__preview" role="tabpanel" aria-labelledby="catalogPreviewTab"></div><div id="catalogCode" class="catalog__code" role="tabpanel" aria-labelledby="catalogCodeTab" hidden><pre id="catalogCodeText"></pre></div><div id="catalogApi" class="catalog__api" role="tabpanel" aria-labelledby="catalogApiTab" hidden><strong id="catalogApiTitle"></strong><p id="catalogApiText"></p><p>门户演示用于展示组合方式；React 正式导出与属性以组件文档和 <code>src/index.ts</code> 为准。</p></div><div class="catalog__pager"><button id="catalogPrevious" type="button" aria-label="上一个组件">← 上一个</button><span id="catalogPosition" aria-live="polite"></span><button id="catalogNext" type="button" aria-label="下一个组件">下一个 →</button></div>';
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
    currentBlock = block;
    $('#catalogItemTitle').textContent = item.title;
    $('#catalogItemGroup').textContent = groupNames[item.group] + ' / 可交互预览';
    $('#catalogItemMeta').textContent = item.meta || '直接操作预览，查看默认、悬停、聚焦与反馈状态。';
    $('#catalogApiTitle').textContent = item.title;
    $('#catalogApiText').textContent = item.meta || '组合演示示例';
    $('#catalogDoc').href = item.elementIndex === undefined ? 'https://github.com/D-Robotics/digua-ui/blob/main/docs/components.md' : 'https://github.com/D-Robotics/digua-ui';
    var index = items.indexOf(item);
    $('#catalogPosition').textContent = String(index + 1).padStart(2, '0') + ' / ' + String(items.length).padStart(2, '0');
    $$('.catalog__item', catalog).forEach(function (button) { button.setAttribute('aria-current', button.getAttribute('data-slug') === item.slug ? 'true' : 'false'); });
    // 只滚动目录容器自身，不带动页面滚动（初始化与远程定位时页面位置由调用方决定）。
    var active = $('.catalog__item[aria-current="true"]', catalog);
    var nav = $('#catalogSidebar nav');
    if (active && nav) {
      var itemBox = active.getBoundingClientRect();
      var navBox = nav.getBoundingClientRect();
      if (itemBox.top < navBox.top || itemBox.bottom > navBox.bottom) nav.scrollTop += itemBox.top - navBox.top - 14;
    }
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
    if (open) $('.catalog__item[aria-current="true"]', catalog).focus();
    else $('#catalogMobileToggle').focus({ preventScroll: true });
  }

  function renderCode() {
    var item = bySlug[current];
    $('#catalogCodeText').textContent = currentBlock ? currentBlock.outerHTML : '';
    $('#catalogCopy').textContent = '复制 ' + item.title + ' 演示代码';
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
    copyText($('#catalogCodeText').textContent).then(function () {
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

  function buildDemoTour() {
    var section = document.getElementById('templates');
    var showcase = document.getElementById('templateShowcase');
    var overview = document.getElementById('templateOverview');
    if (!section || !showcase) return;
    if (overview) overview.hidden = true;
    var head = $('.section__head', section);
    $('.section__title', head).textContent = 'DEMO 巡览';
    $('.section__index', head).textContent = '02';
    $('.section__desc', head).textContent = '五套完整作品依次巡览。直接操作真实预览，或打开全屏检查桌面与移动布局；玻璃资产平台下方另附四组透明特效组件。';
    var controls = document.createElement('div');
    controls.className = 'demo-tour__controls';
    controls.innerHTML = '<div role="group" aria-label="Demo 巡览控制"><button id="demoTourPrevious" type="button" aria-label="上一个 Demo">← 上一个</button><button id="demoTourPlay" type="button" aria-pressed="true">暂停巡览</button><button id="demoTourNext" type="button" aria-label="下一个 Demo">下一个 →</button></div><span id="demoTourStatus" aria-live="polite"></span>';
    showcase.parentNode.insertBefore(controls, showcase);
    var tags = document.createElement('div');
    tags.className = 'demo-tour__components';
    tags.innerHTML = '<span>本作品使用的组件</span><div id="demoTourTags"></div>';
    showcase.parentNode.insertBefore(tags, showcase.nextSibling);
    var names = ['portal', 'console', 'profile', 'platform', 'glass'];
    var labels = { portal: '机器智能门户', console: '算力控制台', profile: '开发者个人中心', platform: '模型产品平台', glass: '玻璃资产平台' };
    var used = { portal: ['button', 'scene-lens', 'glass-metrics'], console: ['data-grid', 'progress', 'switch', 'sidebar'], profile: ['form', 'switch', 'tabs', 'tooltip'], platform: ['button', 'input', 'status-badge', 'dropdown'], glass: ['glass-token', 'glass-sheet', 'glass-dock', 'glass-metrics'] };
    var playing = !reduceMotion.matches;
    var paused = false;
    var inView = false;
    function status(name) {
      $('#demoTourStatus').textContent = labels[name] + ' · ' + String(names.indexOf(name) + 1).padStart(2, '0') + ' / ' + String(names.length).padStart(2, '0');
      var container = $('#demoTourTags');
      container.innerHTML = '';
      used[name].forEach(function (slug) {
        var item = bySlug[slug];
        if (!item) return;
        var button = document.createElement('button');
        button.type = 'button';
        button.textContent = item.title;
        button.addEventListener('click', function () { selectItem(slug, { scroll: true, share: true, focusDetail: true }); });
        container.appendChild(button);
      });
    }
    function update(name) {
      var tab = $('[data-template-tab="' + name + '"]', showcase);
      if (tab) tab.click();
      status(name);
    }
    function move(direction) {
      var selected = $('[data-template-tab][aria-selected="true"]', showcase);
      var index = names.indexOf(selected.getAttribute('data-template-tab'));
      update(names[(index + direction + names.length) % names.length]);
    }
    function updatePlayButton() {
      var button = $('#demoTourPlay');
      button.setAttribute('aria-pressed', String(playing));
      button.textContent = playing ? '暂停巡览' : '播放巡览';
    }
    $('#demoTourPrevious').addEventListener('click', function () { move(-1); });
    $('#demoTourNext').addEventListener('click', function () { move(1); });
    $('#demoTourPlay').addEventListener('click', function () { playing = !playing; updatePlayButton(); });
    [showcase, controls].forEach(function (element) {
      element.addEventListener('mouseenter', function () { paused = true; });
      element.addEventListener('mouseleave', function () { paused = false; });
      element.addEventListener('focusin', function () { paused = true; });
      element.addEventListener('focusout', function () { paused = false; });
    });
    if ('IntersectionObserver' in window) new IntersectionObserver(function (entries) { inView = entries[0].isIntersecting; }, { threshold: 0.2 }).observe(showcase);
    else inView = true;
    window.setInterval(function () {
      if (!playing || paused || !inView || document.hidden || showcase.classList.contains('is-fullscreen')) return;
      move(1);
    }, 8000);
    var reduce = function () { playing = !reduceMotion.matches; updatePlayButton(); };
    if (reduceMotion.addEventListener) reduceMotion.addEventListener('change', reduce);
    else reduceMotion.addListener(reduce);
    updatePlayButton();
    $$('.template-tabs [data-template-tab]', showcase).forEach(function (tab) { tab.addEventListener('click', function () { status(tab.getAttribute('data-template-tab')); }); });
    status($('[data-template-tab][aria-selected="true"]', showcase).getAttribute('data-template-tab'));
  }

  function reorderPage() {
    var cursor = $('.hero');
    [document.getElementById('start'), document.getElementById('templates'), library].forEach(function (element) { if (element) cursor = after(cursor, element); });
    ['basic', 'form', 'layout', 'spatial', 'glass', 'motion', 'data', 'feedback', 'blocks'].forEach(function (id) { var section = document.getElementById(id); if (section) { section.hidden = true; cursor = after(cursor, section); } });
    ['palette', 'tokens', 'guide'].forEach(function (id) { var section = document.getElementById(id); if (section) cursor = after(cursor, section); });
    var context = $('.robotics-context');
    if (context) {
      context.classList.add('robotics-context--standalone');
      var guide = document.getElementById('guide');
      if (guide) guide.parentNode.insertBefore(context, guide);
    }
    ['motionPrelude', 'elements', 'featured'].forEach(hideLegacySection);
    var strip = $('.release-strip');
    if (strip) $('.hero').insertAdjacentElement('afterend', strip);
  }

  reorderPage();
  buildItems();
  buildCatalog();
  buildDemoTour();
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

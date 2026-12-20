(function () {
  'use strict';

  // 原创微交互运行时：只借鉴物理动效范式，不复制任何第三方组件源码。
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var main = document.querySelector('.page');
  if (!main) return;

  var definitions = [
    { slug: 'merge-drops', title: 'Merge Drops 融合水滴', meta: '粘滞融合 · 分离 · 可暂停', group: 'feedback' },
    { slug: 'tide-progress', title: 'Tide Progress 潮汐进度', meta: '双层液面 · 实时进度', group: 'feedback' },
    { slug: 'dot-revolve', title: 'Dot Revolve 圆点公转', meta: '轨道运动 · 连续反馈', group: 'feedback' },
    { slug: 'blocks-scale', title: 'Blocks Scale 方块呼吸', meta: '错峰缩放 · 节奏重播', group: 'feedback' },
    { slug: 'download-ring', title: 'Download Ring 下载进度环', meta: '进度收缩 · 完成确认', group: 'feedback' },
    { slug: 'squash-play', title: 'Squash Play 挤压播放', meta: '挤压拉伸 · 播放状态', group: 'general' },
    { slug: 'ripple-pad', title: 'Ripple Pad 涟漪面板', meta: '指针定位 · 同心扩散', group: 'general' },
    { slug: 'bookmark-pop', title: 'Bookmark Pop 书签收藏', meta: '路径填充 · 弹性过冲', group: 'general' },
    { slug: 'swipe-confirm', title: 'Swipe Confirm 滑动确认', meta: '阈值确认 · 键盘可达', group: 'form' },
    { slug: 'jelly-button', title: 'Jelly Button 果冻按钮', meta: '弹簧形变 · 按压反馈', group: 'general' },
    { slug: 'rocker-switch', title: 'Rocker Switch 翘板开关', meta: '透视倾斜 · 二态切换', group: 'form' },
    { slug: 'stretch-toggle', title: 'Stretch Toggle 拉伸开关', meta: '移动拉伸 · 到位回弹', group: 'form' },
    { slug: 'checklist-flow', title: 'Checklist Flow 待办清单', meta: '依次勾选 · 完成计数', group: 'form' },
    { slug: 'elastic-string', title: 'Elastic String 弹性琴弦', meta: '阻尼振动 · 张力可调', group: 'form' },
    { slug: 'scrub-wave', title: 'Scrub Wave 波形拖动', meta: '分段点亮 · 精确寻址', group: 'form' },
    { slug: 'chart-crosshair', title: 'Chart Crosshair 图表十字线', meta: '最近点吸附 · 数据跟随', group: 'data' },
    { slug: 'gooey-tabs', title: 'Gooey Tabs 粘滞标签栏', meta: '胶囊拉伸 · 选项切换', group: 'layout' },
    { slug: 'radial-menu', title: 'Radial Menu 径向菜单', meta: '弧线展开 · 动作归位', group: 'layout' },
    { slug: 'worm-dots', title: 'Worm Dots 蠕虫指示点', meta: '位置插值 · 形变跟随', group: 'layout' },
    { slug: 'contents-follow', title: 'Contents Follow 目录跟随', meta: '滚动定位 · 章节同步', group: 'layout' },
    { slug: 'magnet-grid', title: 'Magnet Grid 磁力点阵', meta: '距离场 · 方向键控制', group: 'motion' },
    { slug: 'depth-stack', title: 'Depth Stack 景深堆叠', meta: '景深层级 · 连续轮换', group: 'motion' },
    { slug: 'snap-grid', title: 'Snap Grid 网格吸附', meta: 'FLIP 换位 · 弹簧归位', group: 'motion' },
    { slug: 'rank-change', title: 'Rank Change 排名变动', meta: '分数更新 · 连续换位', group: 'data' },
    { slug: 'donut-drilldown', title: 'Donut Drill-down 环图下钻', meta: '扇区聚焦 · 中心读数', group: 'data' },
    { slug: 'contribution-map', title: 'Contribution Map 贡献热力', meta: '密度色阶 · 单日定位', group: 'data' },
    { slug: 'funnel-flow', title: 'Funnel Flow 转化漏斗', meta: '阶段聚焦 · 留存读数', group: 'data' },
    { slug: 'fare-calendar', title: 'Fare Calendar 低价日历', meta: '价格对比 · 日期选择', group: 'data' },
    { slug: 'karaoke-lines', title: 'Karaoke Lines 逐字歌词', meta: '逐字点亮 · 连续播放', group: 'motion' },
    { slug: 'transcript-sync', title: 'Transcript Sync 字幕同步', meta: '逐词高亮 · 播放寻址', group: 'motion' }
  ];

  function status(root, message) {
    var node = root.querySelector('[data-kinetic-status]');
    if (node) node.textContent = message;
  }

  function replay(root, className) {
    var name = className || 'is-replaying';
    root.classList.remove(name);
    void root.offsetWidth;
    root.classList.add(name);
  }

  function rangeValue(input, value) {
    input.value = String(value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }

  function flip(container, mutate) {
    var children = Array.prototype.slice.call(container.children);
    var before = children.map(function (node) { return node.getBoundingClientRect(); });
    mutate();
    if (reduceMotion.matches) return;
    children.forEach(function (node, index) {
      var first = before[index];
      var last = node.getBoundingClientRect();
      var x = first.left - last.left;
      var y = first.top - last.top;
      if (!x && !y) return;
      node.animate([
        { transform: 'translate(' + x + 'px,' + y + 'px)' },
        { transform: 'translate(0,0)' }
      ], { duration: 480, easing: 'cubic-bezier(.16,1,.3,1)' });
    });
  }

  function makeButton(label, className) {
    return '<button class="kinetic-action ' + (className || '') + '" type="button">' + label + '</button>';
  }

  function markup(slug) {
    var html = '';
    if (slug === 'merge-drops') {
      html = '<svg class="kinetic-goo" viewBox="0 0 320 150" role="img" aria-label="两颗水滴融合并分离"><defs><filter id="kinetic-goo-filter"><feGaussianBlur in="SourceGraphic" stdDeviation="8" result="blur"/><feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 22 -10" result="goo"/><feComposite in="SourceGraphic" in2="goo" operator="atop"/></filter></defs><g filter="url(#kinetic-goo-filter)"><circle class="kinetic-goo__a" cx="120" cy="75" r="27"/><circle class="kinetic-goo__b" cx="200" cy="75" r="27"/></g></svg>' + makeButton('暂停融合', 'kinetic-merge__toggle');
    } else if (slug === 'tide-progress') {
      html = '<div class="kinetic-tide" style="--kinetic-value:64%"><div class="kinetic-tide__water"><i></i><i></i></div><output>64%</output></div><label class="kinetic-range"><span class="sr-only">潮汐进度</span><input type="range" min="8" max="100" value="64" aria-label="潮汐进度百分比"></label>';
    } else if (slug === 'dot-revolve') {
      html = '<div class="kinetic-revolve" aria-hidden="true"><span></span><i></i><b></b></div>' + makeButton('暂停公转', 'kinetic-revolve__toggle');
    } else if (slug === 'blocks-scale') {
      html = '<div class="kinetic-blocks" aria-hidden="true"><i></i><i></i><i></i><i></i></div>' + makeButton('重播节奏', 'kinetic-blocks__replay');
    } else if (slug === 'download-ring') {
      html = '<button class="kinetic-download" type="button" aria-label="开始下载" style="--kinetic-progress:0"><span class="kinetic-download__ring" aria-hidden="true"><i></i></span><strong>获取组件</strong><output>0%</output></button>';
    } else if (slug === 'squash-play') {
      html = '<button class="kinetic-play" type="button" aria-pressed="true" aria-label="暂停波形"><span class="kinetic-play__icon" aria-hidden="true"><i></i><i></i></span><span class="kinetic-play__wave" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span></button>';
    } else if (slug === 'ripple-pad') {
      html = '<button class="kinetic-ripple-pad" type="button"><span>触摸，泛起涟漪</span></button>';
    } else if (slug === 'bookmark-pop') {
      html = '<button class="kinetic-bookmark" type="button" aria-pressed="false" aria-label="收藏当前作品"><svg viewBox="0 0 64 72" aria-hidden="true"><path d="M14 8h36v52L32 46 14 60Z"/></svg><span>收藏作品</span><i aria-hidden="true"></i></button>';
    } else if (slug === 'swipe-confirm') {
      html = '<div class="kinetic-swipe" data-confirmed="false"><div class="kinetic-swipe__track" aria-hidden="true"><i></i><span>滑动以确认</span></div><input type="range" min="0" max="100" value="0" aria-label="滑动到末端确认发布"><output aria-live="polite">等待确认</output></div>';
    } else if (slug === 'jelly-button') {
      html = '<button class="kinetic-jelly" type="button"><strong>按一下</strong><span>感受回弹</span></button><output class="kinetic-jelly__count" aria-live="polite">0 次触发</output>';
    } else if (slug === 'rocker-switch') {
      html = '<button class="kinetic-rocker" type="button" role="switch" aria-checked="false" aria-label="边缘计算电源"><span class="kinetic-rocker__body" aria-hidden="true"><i>I</i><i>O</i></span><strong>边缘计算</strong><output>已关闭</output></button>';
    } else if (slug === 'stretch-toggle') {
      html = '<button class="kinetic-stretch" type="button" role="switch" aria-checked="true" aria-label="实时渲染"><span aria-hidden="true"><i></i></span><strong>实时渲染</strong><output>已开启</output></button>';
    } else if (slug === 'checklist-flow') {
      html = '<div class="kinetic-checklist"><label><input type="checkbox" checked><span>设计令牌已对齐</span><i aria-hidden="true">✓</i></label><label><input type="checkbox"><span>组件状态已覆盖</span><i aria-hidden="true">✓</i></label><label><input type="checkbox"><span>作品验收已完成</span><i aria-hidden="true">✓</i></label><output aria-live="polite">1 / 3 已完成</output></div>';
    } else if (slug === 'elastic-string') {
      html = '<svg class="kinetic-string" viewBox="0 0 320 140" role="img" aria-label="可拨动的弹性琴弦"><path d="M20 70 Q160 118 300 70"/><circle cx="20" cy="70" r="5"/><circle cx="300" cy="70" r="5"/></svg><label class="kinetic-range"><span class="sr-only">琴弦张力</span><input type="range" min="0" max="100" value="48" aria-label="琴弦张力"></label>';
    } else if (slug === 'scrub-wave') {
      var bars = '';
      for (var bar = 0; bar < 30; bar += 1) bars += '<i style="--bar:' + ((bar * 37) % 70 + 24) + '%"></i>';
      html = '<div class="kinetic-waveform" aria-hidden="true">' + bars + '</div><label class="kinetic-range"><span class="sr-only">波形播放位置</span><input type="range" min="0" max="30" value="12" aria-label="波形播放位置"></label><output class="kinetic-waveform__time" aria-live="polite">00:12 / 00:30</output>';
    } else if (slug === 'chart-crosshair') {
      html = '<div class="kinetic-chart"><svg viewBox="0 0 340 170" role="img" aria-label="一周推理延迟趋势"><path class="kinetic-chart__grid" d="M30 30H310M30 75H310M30 120H310"/><path class="kinetic-chart__line" d="M30 110L80 84L130 96L180 52L230 66L280 32L330 44"/><line class="kinetic-chart__cross" x1="30" y1="20" x2="30" y2="130"/><circle class="kinetic-chart__point" cx="30" cy="110" r="6"/></svg><output aria-live="polite">周一 · 32 ms</output></div><label class="kinetic-range"><span class="sr-only">选择数据日期</span><input type="range" min="0" max="6" value="0" aria-label="选择数据日期"></label>';
    } else if (slug === 'gooey-tabs' || slug === 'worm-dots') {
      html = '<div class="kinetic-tabs" data-active="0" role="tablist" aria-label="数据视图"><span class="kinetic-tabs__indicator" aria-hidden="true"></span><button id="kinetic-' + slug + '-tab-0" type="button" role="tab" aria-selected="true" aria-controls="kinetic-' + slug + '-panel">概览</button><button id="kinetic-' + slug + '-tab-1" type="button" role="tab" aria-selected="false" aria-controls="kinetic-' + slug + '-panel" tabindex="-1">训练</button><button id="kinetic-' + slug + '-tab-2" type="button" role="tab" aria-selected="false" aria-controls="kinetic-' + slug + '-panel" tabindex="-1">部署</button></div><div class="kinetic-tabs__panel" id="kinetic-' + slug + '-panel" role="tabpanel" aria-labelledby="kinetic-' + slug + '-tab-0"><strong>32</strong><span>节点在线</span></div>';
    } else if (slug === 'radial-menu') {
      html = '<div class="kinetic-radial"><button class="kinetic-radial__action kinetic-radial__action--one" type="button" tabindex="-1">新建</button><button class="kinetic-radial__action kinetic-radial__action--two" type="button" tabindex="-1">上传</button><button class="kinetic-radial__action kinetic-radial__action--three" type="button" tabindex="-1">分享</button><button class="kinetic-radial__toggle" type="button" aria-expanded="false" aria-label="打开创作菜单"><span aria-hidden="true">＋</span></button></div><output class="kinetic-radial__status" aria-live="polite">创作菜单</output>';
    } else if (slug === 'contents-follow') {
      html = '<div class="kinetic-contents"><nav aria-label="作品章节"><button type="button" aria-current="true">构想</button><button type="button" aria-current="false">塑造</button><button type="button" aria-current="false">交付</button></nav><div class="kinetic-contents__article" tabindex="0" aria-label="可滚动章节"><section><span>01</span><strong>构想</strong><p>从系统出发，定义清晰的界面秩序。</p></section><section><span>02</span><strong>塑造</strong><p>让材质、排版与运动形成同一语言。</p></section><section><span>03</span><strong>交付</strong><p>把每一个细节落实到真实产品。</p></section></div></div>';
    } else if (slug === 'magnet-grid') {
      var dots = '';
      for (var dot = 0; dot < 49; dot += 1) dots += '<i style="--dot:' + dot + '" aria-hidden="true"></i>';
      html = '<button class="kinetic-magnet" type="button" aria-label="磁力点阵，指针移动或使用方向键改变吸引点">' + dots + '</button><span class="kinetic-magnet__hint">指针 / 方向键</span>';
    } else if (slug === 'depth-stack') {
      html = '<div class="kinetic-depth" aria-hidden="true"><article data-depth="0"><span>01</span><strong>数据就绪</strong></article><article data-depth="1"><span>02</span><strong>训练收敛</strong></article><article data-depth="2"><span>03</span><strong>边缘部署</strong></article></div>' + makeButton('切换层级', 'kinetic-depth__next');
    } else if (slug === 'snap-grid') {
      html = '<div class="kinetic-snap" aria-label="九宫格排序"><i>1</i><i>2</i><i>3</i><i>4</i><i>5</i><i>6</i><i>7</i><i>8</i><i>9</i></div>' + makeButton('重新排列', 'kinetic-snap__shuffle');
    } else if (slug === 'rank-change') {
      html = '<div class="kinetic-rank"><article data-name="Atlas"><span>01</span><strong>Atlas</strong><output>82</output></article><article data-name="Beacon"><span>02</span><strong>Beacon</strong><output>76</output></article><article data-name="Cipher"><span>03</span><strong>Cipher</strong><output>71</output></article></div>' + makeButton('刷新排名', 'kinetic-rank__next');
    } else if (slug === 'donut-drilldown') {
      html = '<div class="kinetic-donut"><svg viewBox="0 0 180 180" role="img" aria-label="算力资源分配环图"><circle class="kinetic-donut__track" cx="90" cy="90" r="62"/><circle data-segment="0" pathLength="100" cx="90" cy="90" r="62" stroke-dasharray="42 58" stroke-dashoffset="0"/><circle data-segment="1" pathLength="100" cx="90" cy="90" r="62" stroke-dasharray="34 66" stroke-dashoffset="-42"/><circle data-segment="2" pathLength="100" cx="90" cy="90" r="62" stroke-dasharray="24 76" stroke-dashoffset="-76"/></svg><div><strong>42%</strong><span>训练</span></div></div><div class="kinetic-donut__legend" role="group" aria-label="环图分项"><button type="button" aria-pressed="true" data-value="42">训练</button><button type="button" aria-pressed="false" data-value="34">推理</button><button type="button" aria-pressed="false" data-value="24">存储</button></div>';
    } else if (slug === 'contribution-map') {
      html = '<div class="kinetic-heatmap" role="img" aria-label="五周贡献热力图"></div><label class="kinetic-range"><span class="sr-only">选择贡献日期</span><input type="range" min="0" max="34" value="18" aria-label="选择贡献日期"></label><output class="kinetic-heatmap__value" aria-live="polite"></output>';
    } else if (slug === 'funnel-flow') {
      html = '<div class="kinetic-funnel"><button type="button" style="--funnel-width:100%" aria-pressed="true"><span>访问</span><strong>12,480</strong></button><button type="button" style="--funnel-width:74%" aria-pressed="false"><span>试用</span><strong>7,986</strong></button><button type="button" style="--funnel-width:48%" aria-pressed="false"><span>部署</span><strong>3,842</strong></button></div><output class="kinetic-funnel__value" aria-live="polite">访问 · 100% 基准</output>';
    } else if (slug === 'fare-calendar') {
      var fares = [['周一', '¥480'], ['周二', '¥420'], ['周三', '¥560'], ['周四', '¥390'], ['周五', '¥620'], ['周六', '¥450'], ['周日', '¥510']];
      html = '<div class="kinetic-fares">' + fares.map(function (fare, index) { return '<button type="button" aria-pressed="' + (index === 3) + '" class="' + (index === 3 ? 'is-lowest' : '') + '" data-fare="' + fare[1] + '"><span>' + fare[0] + '</span><strong>' + fare[1] + '</strong></button>'; }).join('') + '</div><output class="kinetic-fares__value" aria-live="polite">周四 · ¥390 · 本周最低</output>';
    } else if (slug === 'karaoke-lines') {
      var lines = ['让复杂归于秩序', '让交互回应直觉', '让作品自然发生'];
      html = '<div class="kinetic-karaoke" aria-label="逐字歌词">' + lines.map(function (line, lineIndex) { return '<p style="--line:' + lineIndex + '">' + Array.prototype.map.call(line, function (char, index) { return '<span style="--char:' + index + '">' + char + '</span>'; }).join('') + '</p>'; }).join('') + '</div>' + makeButton('暂停歌词', 'kinetic-karaoke__toggle');
    } else if (slug === 'transcript-sync') {
      var words = 'Design is how it works'.split(' ');
      html = '<div class="kinetic-transcript" aria-label="同步字幕">' + words.map(function (word, index) { return '<span data-word="' + index + '">' + word + '</span>'; }).join('') + '</div><div class="kinetic-transcript__controls">' + makeButton('暂停', 'kinetic-transcript__toggle') + '<label class="kinetic-range"><span class="sr-only">字幕位置</span><input type="range" min="0" max="5" value="0" aria-label="字幕位置"></label></div>';
    }
    return '<div class="kinetic-stage kinetic-stage--' + slug + '">' + html + '</div><span class="sr-only" data-kinetic-status aria-live="polite"></span>';
  }

  function setup(root, slug) {
    var stage = root.querySelector('.kinetic-stage');
    var button;
    var input;
    if (slug === 'merge-drops' || slug === 'dot-revolve') {
      button = stage.querySelector('.kinetic-action');
      button.setAttribute('aria-pressed', 'true');
      button.addEventListener('click', function () {
        var paused = stage.classList.toggle('is-paused');
        button.setAttribute('aria-pressed', String(!paused));
        button.textContent = paused ? (slug === 'merge-drops' ? '继续融合' : '继续公转') : (slug === 'merge-drops' ? '暂停融合' : '暂停公转');
        status(root, paused ? '动效已暂停' : '动效继续播放');
      });
    } else if (slug === 'tide-progress') {
      input = stage.querySelector('input');
      input.addEventListener('input', function () {
        stage.querySelector('.kinetic-tide').style.setProperty('--kinetic-value', input.value + '%');
        stage.querySelector('output').textContent = input.value + '%';
      });
    } else if (slug === 'blocks-scale') {
      button = stage.querySelector('button');
      button.addEventListener('click', function () { replay(stage); status(root, '方块节奏已重播'); });
    } else if (slug === 'download-ring') {
      button = stage.querySelector('button');
      button.addEventListener('click', function () {
        if (button.dataset.running === 'true') return;
        button.dataset.running = 'true';
        var progress = 0;
        button.classList.remove('is-complete');
        function tick() {
          progress = Math.min(100, progress + 5);
          button.style.setProperty('--kinetic-progress', String(progress));
          button.querySelector('output').textContent = progress + '%';
          if (progress < 100) {
            window.setTimeout(tick, reduceMotion.matches ? 1 : 45);
            return;
          }
          button.dataset.running = 'false';
          button.classList.add('is-complete');
          button.querySelector('strong').textContent = '已就绪';
          button.setAttribute('aria-label', '重新下载');
          status(root, '组件包已就绪');
        }
        button.querySelector('strong').textContent = '获取中';
        tick();
      });
    } else if (slug === 'squash-play') {
      button = stage.querySelector('button');
      button.addEventListener('click', function () {
        var playing = button.getAttribute('aria-pressed') !== 'true';
        button.setAttribute('aria-pressed', String(playing));
        button.setAttribute('aria-label', playing ? '暂停波形' : '播放波形');
        stage.classList.toggle('is-paused', !playing);
        status(root, playing ? '波形播放中' : '波形已暂停');
      });
    } else if (slug === 'ripple-pad') {
      button = stage.querySelector('button');
      button.addEventListener('click', function (event) {
        var rect = button.getBoundingClientRect();
        var ripple = document.createElement('i');
        ripple.className = 'kinetic-ripple';
        ripple.style.left = (event.clientX ? event.clientX - rect.left : rect.width / 2) + 'px';
        ripple.style.top = (event.clientY ? event.clientY - rect.top : rect.height / 2) + 'px';
        button.appendChild(ripple);
        window.setTimeout(function () { ripple.remove(); }, reduceMotion.matches ? 20 : 800);
        status(root, '涟漪已扩散');
      });
    } else if (slug === 'bookmark-pop') {
      button = stage.querySelector('button');
      button.addEventListener('click', function () {
        var active = button.getAttribute('aria-pressed') !== 'true';
        button.setAttribute('aria-pressed', String(active));
        button.setAttribute('aria-label', active ? '取消收藏当前作品' : '收藏当前作品');
        button.querySelector('span').textContent = active ? '已收藏' : '收藏作品';
        replay(button, 'is-popping');
        status(root, active ? '作品已收藏' : '已取消收藏');
      });
    } else if (slug === 'swipe-confirm') {
      var swipe = stage.querySelector('.kinetic-swipe');
      input = stage.querySelector('input');
      input.addEventListener('input', function () {
        swipe.style.setProperty('--kinetic-value', input.value + '%');
        if (swipe.dataset.confirmed === 'true') {
          swipe.dataset.confirmed = 'false';
          swipe.querySelector('output').textContent = '等待确认';
        }
      });
      input.addEventListener('change', function () {
        var confirmed = Number(input.value) >= 95;
        rangeValue(input, confirmed ? 100 : 0);
        swipe.dataset.confirmed = String(confirmed);
        swipe.querySelector('.kinetic-swipe__track span').textContent = confirmed ? '发布已确认' : '滑动以确认';
        swipe.querySelector('output').textContent = confirmed ? '确认完成' : '等待确认';
        status(root, confirmed ? '发布已确认' : '未到确认阈值，滑块已归位');
      });
    } else if (slug === 'jelly-button') {
      button = stage.querySelector('button');
      var jellyCount = 0;
      button.addEventListener('click', function () {
        jellyCount += 1;
        replay(button, 'is-jellying');
        stage.querySelector('output').textContent = jellyCount + ' 次触发';
      });
    } else if (slug === 'rocker-switch' || slug === 'stretch-toggle') {
      button = stage.querySelector('button');
      button.addEventListener('click', function () {
        var checked = button.getAttribute('aria-checked') !== 'true';
        button.setAttribute('aria-checked', String(checked));
        button.querySelector('output').textContent = checked ? '已开启' : '已关闭';
        status(root, button.querySelector('strong').textContent + (checked ? '已开启' : '已关闭'));
      });
    } else if (slug === 'checklist-flow') {
      var checks = Array.prototype.slice.call(stage.querySelectorAll('input'));
      checks.forEach(function (check) {
        check.addEventListener('change', function () {
          var complete = checks.filter(function (item) { return item.checked; }).length;
          stage.querySelector('output').textContent = complete + ' / 3 已完成';
          status(root, complete === 3 ? '全部事项已完成' : '仍有 ' + (3 - complete) + ' 项待完成');
        });
      });
    } else if (slug === 'elastic-string') {
      input = stage.querySelector('input');
      var path = stage.querySelector('path');
      input.addEventListener('input', function () {
        path.setAttribute('d', 'M20 70 Q160 ' + (70 + Number(input.value)) + ' 300 70');
      });
      input.addEventListener('change', function () {
        if (reduceMotion.matches) return;
        var started = performance.now();
        var tension = Number(input.value);
        function vibrate(now) {
          var time = Math.min(1, (now - started) / 650);
          var control = 70 + tension * Math.exp(-5 * time) * Math.cos(time * 20);
          path.setAttribute('d', 'M20 70 Q160 ' + control.toFixed(2) + ' 300 70');
          if (time < 1) requestAnimationFrame(vibrate);
        }
        requestAnimationFrame(vibrate);
      });
    } else if (slug === 'scrub-wave') {
      input = stage.querySelector('input');
      var waveBars = Array.prototype.slice.call(stage.querySelectorAll('.kinetic-waveform i'));
      input.addEventListener('input', function () {
        var value = Number(input.value);
        waveBars.forEach(function (barNode, index) { barNode.classList.toggle('is-active', index < value); });
        stage.querySelector('output').textContent = '00:' + String(value).padStart(2, '0') + ' / 00:30';
      });
      rangeValue(input, 12);
    } else if (slug === 'chart-crosshair') {
      input = stage.querySelector('input');
      var chartValues = [32, 45, 38, 64, 58, 82, 76];
      var chartY = [110, 84, 96, 52, 66, 32, 44];
      var days = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
      input.addEventListener('input', function () {
        var index = Number(input.value);
        var x = 30 + index * 50;
        var cross = stage.querySelector('.kinetic-chart__cross');
        cross.setAttribute('x1', x); cross.setAttribute('x2', x);
        var point = stage.querySelector('.kinetic-chart__point');
        point.setAttribute('cx', x); point.setAttribute('cy', chartY[index]);
        stage.querySelector('output').textContent = days[index] + ' · ' + chartValues[index] + ' ms';
      });
      stage.querySelector('svg').addEventListener('pointermove', function (event) {
        var rect = event.currentTarget.getBoundingClientRect();
        rangeValue(input, Math.max(0, Math.min(6, Math.round((event.clientX - rect.left) / rect.width * 6))));
      });
    } else if (slug === 'gooey-tabs' || slug === 'worm-dots') {
      var tabs = Array.prototype.slice.call(stage.querySelectorAll('[role="tab"]'));
      var panels = [['32', '节点在线'], ['0.872', '最新 mAP'], ['99.99%', '服务可用性']];
      function selectTab(index, focus) {
        stage.querySelector('.kinetic-tabs').dataset.active = String(index);
        tabs.forEach(function (tab, tabIndex) {
          tab.setAttribute('aria-selected', String(index === tabIndex));
          tab.tabIndex = index === tabIndex ? 0 : -1;
        });
        stage.querySelector('.kinetic-tabs__panel strong').textContent = panels[index][0];
        stage.querySelector('.kinetic-tabs__panel span').textContent = panels[index][1];
        stage.querySelector('.kinetic-tabs__panel').setAttribute('aria-labelledby', tabs[index].id);
        if (focus) tabs[index].focus();
      }
      tabs.forEach(function (tab, index) {
        tab.addEventListener('click', function () { selectTab(index, false); });
        tab.addEventListener('keydown', function (event) {
          if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
          event.preventDefault();
          var next = event.key === 'Home' ? 0 : event.key === 'End' ? 2 : (index + (event.key === 'ArrowRight' ? 1 : -1) + 3) % 3;
          selectTab(next, true);
        });
      });
    } else if (slug === 'radial-menu') {
      var radialToggle = stage.querySelector('.kinetic-radial__toggle');
      var radialActions = Array.prototype.slice.call(stage.querySelectorAll('.kinetic-radial__action'));
      function setRadial(open) {
        stage.querySelector('.kinetic-radial').classList.toggle('is-open', open);
        radialToggle.setAttribute('aria-expanded', String(open));
        radialToggle.setAttribute('aria-label', open ? '关闭创作菜单' : '打开创作菜单');
        radialActions.forEach(function (action) { action.tabIndex = open ? 0 : -1; });
      }
      radialToggle.addEventListener('click', function () { setRadial(radialToggle.getAttribute('aria-expanded') !== 'true'); });
      radialActions.forEach(function (action) {
        action.addEventListener('click', function () {
          stage.querySelector('output').textContent = action.textContent + '已就绪';
          status(root, action.textContent + '操作已选择');
          setRadial(false);
          radialToggle.focus();
        });
      });
      stage.addEventListener('keydown', function (event) { if (event.key === 'Escape') { setRadial(false); radialToggle.focus(); } });
    } else if (slug === 'contents-follow') {
      var contents = stage.querySelector('.kinetic-contents__article');
      var sections = Array.prototype.slice.call(contents.querySelectorAll('section'));
      var contentsButtons = Array.prototype.slice.call(stage.querySelectorAll('nav button'));
      function setContent(index, scroll) {
        contentsButtons.forEach(function (navButton, buttonIndex) { navButton.setAttribute('aria-current', String(index === buttonIndex)); });
        if (scroll) contents.scrollTo({ top: sections[index].offsetTop - contents.offsetTop, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
      }
      contentsButtons.forEach(function (navButton, index) { navButton.addEventListener('click', function () { setContent(index, true); }); });
      contents.addEventListener('scroll', function () {
        var index = Math.max(0, Math.min(2, Math.round(contents.scrollTop / 150)));
        setContent(index, false);
      }, { passive: true });
    } else if (slug === 'magnet-grid') {
      var magnet = stage.querySelector('.kinetic-magnet');
      var magnetDots = Array.prototype.slice.call(magnet.querySelectorAll('i'));
      var point = { x: .5, y: .5 };
      function drawMagnet() {
        var rect = magnet.getBoundingClientRect();
        magnetDots.forEach(function (dotNode, index) {
          var column = index % 7;
          var row = Math.floor(index / 7);
          var x = (column + .5) / 7;
          var y = (row + .5) / 7;
          var dx = point.x - x;
          var dy = point.y - y;
          var distance = Math.sqrt(dx * dx + dy * dy);
          var force = Math.max(0, 1 - distance / .38);
          dotNode.style.transform = 'translate(' + (dx * force * 34) + 'px,' + (dy * force * 34) + 'px) scale(' + (1 + force * 1.8) + ')';
          dotNode.style.opacity = String(.25 + force * .75);
        });
        magnet.style.setProperty('--magnet-x', point.x * rect.width + 'px');
        magnet.style.setProperty('--magnet-y', point.y * rect.height + 'px');
      }
      magnet.addEventListener('pointermove', function (event) {
        var rect = magnet.getBoundingClientRect();
        point = { x: (event.clientX - rect.left) / rect.width, y: (event.clientY - rect.top) / rect.height };
        drawMagnet();
      });
      magnet.addEventListener('keydown', function (event) {
        if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
        event.preventDefault();
        point.x = Math.max(0, Math.min(1, point.x + (event.key === 'ArrowRight' ? .12 : event.key === 'ArrowLeft' ? -.12 : 0)));
        point.y = Math.max(0, Math.min(1, point.y + (event.key === 'ArrowDown' ? .12 : event.key === 'ArrowUp' ? -.12 : 0)));
        drawMagnet();
      });
      document.addEventListener('digua:componentchange', function (event) { if (event.detail.slug === slug) requestAnimationFrame(drawMagnet); });
    } else if (slug === 'depth-stack') {
      button = stage.querySelector('.kinetic-depth__next');
      var depthCards = Array.prototype.slice.call(stage.querySelectorAll('.kinetic-depth article'));
      var depthNames = ['数据就绪', '训练收敛', '边缘部署'];
      var depthIndex = 0;
      button.addEventListener('click', function () {
        depthIndex = (depthIndex + 1) % 3;
        depthCards.forEach(function (card, index) {
          var depth = (index - depthIndex + 3) % 3;
          card.dataset.depth = String(depth);
          card.style.zIndex = String(3 - depth);
        });
        status(root, depthNames[depthIndex] + '已置于最前');
      });
    } else if (slug === 'snap-grid') {
      button = stage.querySelector('.kinetic-snap__shuffle');
      var snap = stage.querySelector('.kinetic-snap');
      button.addEventListener('click', function () {
        flip(snap, function () {
          Array.prototype.slice.call(snap.children).sort(function () { return Math.random() - .5; }).forEach(function (tile) { snap.appendChild(tile); });
        });
        status(root, '九宫格已重新排列');
      });
    } else if (slug === 'rank-change') {
      button = stage.querySelector('.kinetic-rank__next');
      var rank = stage.querySelector('.kinetic-rank');
      var rankStep = 0;
      var scoreSets = [[82, 76, 71], [79, 88, 83], [90, 83, 86], [82, 76, 71]];
      button.addEventListener('click', function () {
        rankStep = (rankStep + 1) % scoreSets.length;
        var scores = scoreSets[rankStep];
        Array.prototype.slice.call(rank.children).forEach(function (row, index) {
          row.dataset.score = String(scores[index]);
          row.querySelector('output').textContent = scores[index];
        });
        flip(rank, function () {
          Array.prototype.slice.call(rank.children).sort(function (a, b) { return Number(b.dataset.score) - Number(a.dataset.score); }).forEach(function (row, index) {
            row.querySelector('span').textContent = String(index + 1).padStart(2, '0');
            rank.appendChild(row);
          });
        });
        status(root, rank.firstElementChild.dataset.name + ' 升至第一');
      });
    } else if (slug === 'donut-drilldown') {
      var donutButtons = Array.prototype.slice.call(stage.querySelectorAll('.kinetic-donut__legend button'));
      var donutSegments = Array.prototype.slice.call(stage.querySelectorAll('[data-segment]'));
      donutButtons.forEach(function (donutButton, index) {
        donutButton.addEventListener('click', function () {
          donutButtons.forEach(function (item, itemIndex) { item.setAttribute('aria-pressed', String(itemIndex === index)); });
          donutSegments.forEach(function (segment, segmentIndex) { segment.classList.toggle('is-active', segmentIndex === index); });
          stage.querySelector('.kinetic-donut strong').textContent = donutButton.dataset.value + '%';
          stage.querySelector('.kinetic-donut span').textContent = donutButton.textContent;
          replay(stage.querySelector('.kinetic-donut'), 'is-focused');
          status(root, '已聚焦' + donutButton.textContent + '分项');
        });
      });
    } else if (slug === 'contribution-map') {
      input = stage.querySelector('input');
      var heatmap = stage.querySelector('.kinetic-heatmap');
      var heatValues = [];
      for (var heat = 0; heat < 35; heat += 1) {
        var level = (heat * 7 + heat % 5 * 3) % 5;
        heatValues.push(level * 3 + heat % 4);
        var cell = document.createElement('i');
        cell.dataset.level = String(level);
        cell.setAttribute('aria-hidden', 'true');
        heatmap.appendChild(cell);
      }
      input.addEventListener('input', function () {
        var index = Number(input.value);
        Array.prototype.forEach.call(heatmap.children, function (cellNode, cellIndex) { cellNode.classList.toggle('is-active', cellIndex === index); });
        stage.querySelector('output').textContent = '12 月 ' + String(index % 31 + 1).padStart(2, '0') + ' 日 · ' + heatValues[index] + ' 次提交';
      });
      rangeValue(input, 18);
    } else if (slug === 'funnel-flow') {
      var funnelButtons = Array.prototype.slice.call(stage.querySelectorAll('.kinetic-funnel button'));
      var funnelValues = ['访问 · 100% 基准', '试用 · 64% 留存', '部署 · 31% 转化'];
      funnelButtons.forEach(function (funnelButton, index) {
        funnelButton.addEventListener('click', function () {
          funnelButtons.forEach(function (item, itemIndex) { item.setAttribute('aria-pressed', String(itemIndex === index)); });
          stage.querySelector('output').textContent = funnelValues[index];
          replay(funnelButton, 'is-flowing');
        });
      });
    } else if (slug === 'fare-calendar') {
      var fareButtons = Array.prototype.slice.call(stage.querySelectorAll('.kinetic-fares button'));
      fareButtons.forEach(function (fareButton) {
        fareButton.addEventListener('click', function () {
          fareButtons.forEach(function (item) { item.setAttribute('aria-pressed', String(item === fareButton)); });
          stage.querySelector('output').textContent = fareButton.querySelector('span').textContent + ' · ' + fareButton.dataset.fare + (fareButton.classList.contains('is-lowest') ? ' · 本周最低' : ' · 已选择');
          status(root, '已选择' + fareButton.querySelector('span').textContent + fareButton.dataset.fare);
        });
      });
    } else if (slug === 'karaoke-lines') {
      button = stage.querySelector('button');
      button.setAttribute('aria-pressed', 'true');
      button.addEventListener('click', function () {
        var paused = stage.classList.toggle('is-paused');
        button.setAttribute('aria-pressed', String(!paused));
        button.textContent = paused ? '继续歌词' : '暂停歌词';
        status(root, paused ? '歌词已暂停' : '歌词继续播放');
      });
    } else if (slug === 'transcript-sync') {
      button = stage.querySelector('.kinetic-transcript__toggle');
      input = stage.querySelector('input');
      var transcriptTimer = 0;
      var transcriptWords = Array.prototype.slice.call(stage.querySelectorAll('[data-word]'));
      function paintTranscript() {
        transcriptWords.forEach(function (word, index) { word.classList.toggle('is-active', index === Number(input.value)); });
      }
      function stopTranscript() {
        window.clearInterval(transcriptTimer);
        transcriptTimer = 0;
        button.textContent = '播放';
        button.setAttribute('aria-pressed', 'false');
      }
      button.setAttribute('aria-pressed', 'true');
      button.textContent = '暂停';
      transcriptTimer = window.setInterval(function () {
        rangeValue(input, (Number(input.value) + 1) % 6);
      }, 850);
      button.addEventListener('click', function () {
        if (transcriptTimer) stopTranscript();
        else {
          button.textContent = '暂停';
          button.setAttribute('aria-pressed', 'true');
          transcriptTimer = window.setInterval(function () { rangeValue(input, (Number(input.value) + 1) % 6); }, 850);
        }
      });
      input.addEventListener('input', paintTranscript);
      paintTranscript();
      document.addEventListener('digua:componentchange', function (event) { if (event.detail.slug !== slug && transcriptTimer) stopTranscript(); });
    }
  }

  var source = document.createElement('section');
  source.id = 'kineticSource';
  source.hidden = true;
  source.setAttribute('aria-label', '原创动效组件源');
  main.appendChild(source);

  definitions.forEach(function (definition) {
    var article = document.createElement('article');
    article.className = 'component-block kinetic-component';
    article.dataset.kinetic = definition.slug;
    article.innerHTML = '<div class="component-block__head"><h3 class="component-block__title">' + definition.title + '</h3><span class="component-block__api">' + definition.meta + '</span></div><div class="component-block__body kinetic-component__body">' + markup(definition.slug) + '</div>';
    source.appendChild(article);
    definition.node = article;
    setup(article, definition.slug);
  });

  window.DiguaKinetics = { items: definitions };
})();

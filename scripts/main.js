/* Digua UI · 展示站交互
   无依赖原生 JS：主题切换 / 复制 / 下拉 / 选项卡 / 排序 / 反馈层 */
(function () {
  'use strict';

  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  function safeViewTransition(update) {
    var transition = document.startViewTransition(update);
    /* ready / finished 被 skip 中止属于用户连续操作；更新回调自身异常仍由 updateCallbackDone 抛出。 */
    transition.ready.catch(function () {});
    transition.finished.catch(function () {});
    return transition;
  }

  /* ---------- 主题切换（记忆用户选择，默认跟随系统） ---------- */
  var root = document.documentElement;
  var saved = null;
  try { saved = localStorage.getItem('digua-theme'); } catch (e) {}
  var initial = saved || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  root.setAttribute('data-theme', initial);
  var themeTransition = null;
  $('#themeToggle').addEventListener('click', function (event) {
    var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    function applyTheme() {
      root.setAttribute('data-theme', next);
      try { localStorage.setItem('digua-theme', next); } catch (e) {}
    }
    if (document.startViewTransition && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      var rect = event.currentTarget.getBoundingClientRect();
      root.style.setProperty('--dg-theme-x', (rect.left + rect.width / 2) + 'px');
      root.style.setProperty('--dg-theme-y', (rect.top + rect.height / 2) + 'px');
      if (themeTransition) themeTransition.skip();
      var transition = safeViewTransition(applyTheme);
      themeTransition = transition;
      /* 快速连续切换会中止旧动画；中止是预期状态，不作为未捕获异常抛出。 */
      transition.finished.catch(function () {}).finally(function () { if (themeTransition === transition) themeTransition = null; });
    } else {
      applyTheme();
    }
  });

  /* ---------- 入场编排：IntersectionObserver，只动 opacity/translateY ---------- */
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
    });
  }, { threshold: 0.12 });
  $$('section').forEach(function (sec) {
    $$('.component-block.reveal', sec).forEach(function (el, index) { el.style.setProperty('--stagger', String(index % 4)); });
  });
  $$('.reveal').forEach(function (el) { io.observe(el); });

  /* ---------- Toast ---------- */
  var toastMeta = {
    success: { icon: 'i-check-c', color: 'var(--dg-success-6)', text: '操作成功：任务已提交到训练队列。' },
    warning: { icon: 'i-warn', color: 'var(--dg-amber-6)', text: '注意：集群剩余显存不足 20%。' },
    error: { icon: 'i-x-c', color: 'var(--dg-error-6)', text: '提交失败：数据集校验未通过。' },
    copied: { icon: 'i-check-c', color: 'var(--dg-success-6)', text: '' }
  };
  function toast(type, customText) {
    var meta = toastMeta[type] || toastMeta.success;
    var stack = $('#toastStack');
    var el = document.createElement('div');
    el.className = 'dg-toast';
    el.innerHTML = '<svg width="16" height="16" style="color:' + meta.color + '"><use href="#' + meta.icon + '"/></svg><span></span>';
    el.querySelector('span').textContent = customText || meta.text;
    stack.appendChild(el);
    setTimeout(function () {
      el.classList.add('dg-toast--leaving');
      setTimeout(function () { el.remove(); }, 340);
    }, 2400);
  }
  $$('[data-toast]').forEach(function (btn) {
    btn.addEventListener('click', function () { toast(btn.getAttribute('data-toast')); });
  });

  /* ---------- 复制 ---------- */
  function copyText(text, done) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { legacyCopy(text, done); });
    } else { legacyCopy(text, done); }
  }
  function legacyCopy(text, done) {
    var ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    ta.remove(); done();
  }

  /* ---------- 色板渲染（数据与 tokens.css 一一对应） ---------- */
  var palettes = [
    { el: '#swatchesOrange', name: 'orange', colors: ['#FFF2EC','#FFE2D5','#FFC4AD','#FFA184','#FF7857','#FF5125','#D93812','#B32A0C','#8C200A','#661706'], primary: 6 },
    { el: '#swatchesAmber', name: 'amber', colors: ['#FFF7E8','#FFEACB','#FFD69E','#FFBE6B','#FE9F37','#FE7D03','#D95F00','#B34500','#8C2F00','#661F00'], primary: 6 },
    { el: '#swatchesSand', name: 'sand', colors: ['#FFFFFF','#FAF8F6','#F4F0EC','#EAE3DD','#D9CFC7','#B4A79D','#8D8078','#6B5F58','#4A4039','#2C2521'], primary: 0 }
  ];
  var sandLabels = ['0','50','100','200','300','400','500','600','700','800'];
  palettes.forEach(function (p) {
    var box = $(p.el);
    p.colors.forEach(function (hex, i) {
      var level = p.name === 'sand' ? sandLabels[i] : String(i + 1);
      var btn = document.createElement('button');
      btn.className = 'swatch' + (i + 1 === p.primary ? ' swatch--primary' : '');
      btn.setAttribute('aria-label', '复制 ' + p.name + '-' + level + ' ' + hex);
      btn.innerHTML = '<div class="swatch__color" style="background:' + hex + '"></div>' +
        '<div class="swatch__meta"><b>' + p.name + '-' + level + '</b>' + hex + '</div>';
      btn.addEventListener('click', function () {
        copyText(hex, function () { toast('copied', '已复制 ' + hex + '（--dg-' + p.name + '-' + level + '）'); });
      });
      box.appendChild(btn);
    });
  });

  /* ---------- 语义色 ---------- */
  var semantics = [
    { n: 'Success 成功', h: '#16A34A', bg: 'var(--dg-success-1)', fg: 'var(--dg-success-6)' },
    { n: 'Warning 警告', h: '#FE7D03', bg: 'var(--dg-amber-1)', fg: 'var(--dg-amber-6)' },
    { n: 'Error 错误', h: '#E5484D', bg: 'var(--dg-error-1)', fg: 'var(--dg-error-6)' },
    { n: 'Info 信息', h: '#3B82F6', bg: 'var(--dg-info-1)', fg: 'var(--dg-info-6)' }
  ];
  var sg = $('#semanticGrid');
  semantics.forEach(function (s) {
    var card = document.createElement('div');
    card.className = 'semantic-card';
    card.innerHTML = '<i style="background:' + s.fg + '"></i><div><div class="n">' + s.n + '</div><div class="h">' + s.h + '</div></div>';
    sg.appendChild(card);
  });

  /* ---------- Select ---------- */
  $$('.dg-select').forEach(function (select) {
    var trigger = $('.dg-select__trigger', select);
    var value = $('.dg-select__value', select);
    trigger.addEventListener('click', function (e) {
      e.stopPropagation();
      var open = select.classList.toggle('dg-select--open');
      trigger.setAttribute('aria-expanded', String(open));
    });
    select.addEventListener('click', function (e) {
      var opt = e.target.closest('.dg-select__option');
      if (!opt || !select.contains(opt)) return;
      $$('.dg-select__option', select).forEach(function (o) { o.setAttribute('aria-selected', 'false'); });
      opt.setAttribute('aria-selected', 'true');
      value.textContent = opt.textContent;
      select.classList.remove('dg-select--open');
      trigger.setAttribute('aria-expanded', 'false');
      select.dispatchEvent(new CustomEvent('dg:change', { detail: { value: opt.textContent } }));
    });
    document.addEventListener('click', function (e) {
      if (!select.contains(e.target)) {
        select.classList.remove('dg-select--open');
        trigger.setAttribute('aria-expanded', 'false');
      }
    });
  });

  /* ---------- Switch ---------- */
  $$('.dg-switch').forEach(function (sw) {
    sw.addEventListener('click', function () {
      if (sw.disabled) return;
      sw.setAttribute('aria-checked', sw.getAttribute('aria-checked') === 'true' ? 'false' : 'true');
    });
  });

  /* ---------- Tabs ---------- */
  var tabTexts = [
    '128 个在训任务，集群利用率 87.4%，今日新增数据集 46 个。',
    'lr 2e-4 · batch 64 · epoch 100 · warmup 3 · cosine 衰减 · EMA 开启。',
    'mAP 0.872 · mAP50 0.941 · 召回 0.86 · 评估集 keypoint-v2（12,480 张）。'
  ];
  var tabs = $$('#demoTabs .dg-tabs__item');
  tabs.forEach(function (tab) {
    tab.addEventListener('click', function () {
      tabs.forEach(function (t) { t.setAttribute('aria-selected', 'false'); });
      tab.setAttribute('aria-selected', 'true');
      $('#tabPanel').textContent = tabTexts[Number(tab.getAttribute('data-tab'))];
    });
  });

  /* ---------- Slider → Progress 联动 ---------- */
  var slider = $('#demoSlider');
  var ringLen = 289.03;
  slider.addEventListener('input', function () {
    var v = Number(slider.value);
    $('#sliderValue').textContent = v + ' / 100';
    $('#progressBar').style.width = v + '%';
    $('#progressText').textContent = v + '%';
    $('#progressRing').style.strokeDashoffset = String(ringLen * (1 - v / 100));
    $('#progressRingText').textContent = v + '%';
  });

  /* ---------- Pagination ---------- */
  var pager = $('#demoPagination');
  var current = 1, maxPage = 5;
  function renderPage() {
    $$('.dg-pagination__item', pager).forEach(function (b) {
      var p = b.getAttribute('data-page');
      b.removeAttribute('aria-current');
      if (p === String(current)) b.setAttribute('aria-current', 'page');
      if (p === 'prev') b.disabled = current === 1;
      if (p === 'next') b.disabled = current === maxPage;
    });
  }
  pager.addEventListener('click', function (e) {
    var btn = e.target.closest('.dg-pagination__item');
    if (!btn) return;
    var p = btn.getAttribute('data-page');
    if (p === 'prev') current = Math.max(1, current - 1);
    else if (p === 'next') current = Math.min(maxPage, current + 1);
    else current = Number(p);
    renderPage();
  });
  renderPage();

  /* ---------- Segmented ---------- */
  $$('#demoSegmented .dg-segmented__item').forEach(function (item) {
    item.addEventListener('click', function () {
      $$('#demoSegmented .dg-segmented__item').forEach(function (i) { i.setAttribute('aria-pressed', 'false'); });
      item.setAttribute('aria-pressed', 'true');
    });
  });

  /* ---------- Table 排序 ---------- */
  var sortAsc = false;
  function sortUsageTable() {
    var tbody = $('#demoTable tbody');
    var rows = $$('tr', tbody);
    var firstRects = new Map(rows.map(function (row) { return [row, row.getBoundingClientRect()]; }));
    rows.sort(function (a, b) {
      var va = Number($('[data-usage]', a).getAttribute('data-usage'));
      var vb = Number($('[data-usage]', b).getAttribute('data-usage'));
      return sortAsc ? va - vb : vb - va;
    });
    sortAsc = !sortAsc;
    rows.forEach(function (r) { tbody.appendChild(r); });
    $('#sortUsage').textContent = sortAsc ? '利用率 ↓' : '利用率 ↑';
    /* FLIP：保留对象连续性，让排序后的行从旧位置平滑移动到新位置。 */
    if (!reduceMotion) {
      rows.forEach(function (row) {
        var delta = firstRects.get(row).top - row.getBoundingClientRect().top;
        if (Math.abs(delta) < 1 || !row.animate) return;
        row.classList.add('dg-flip-row');
        var animation = row.animate([
          { transform: 'translateY(' + delta + 'px)' },
          { transform: 'translateY(0)' }
        ], { duration: 360, easing: 'cubic-bezier(.16,1,.3,1)' });
        animation.onfinish = function () { row.classList.remove('dg-flip-row'); };
      });
    }
  }
  $('#sortUsage').addEventListener('click', sortUsageTable);
  $('#sortUsage').addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); sortUsageTable(); } });

  /* ---------- Skeleton ---------- */
  var skeletonHTML = $('#skeletonDemo').innerHTML;
  var loaded = false;
  $('#skeletonToggle').addEventListener('click', function () {
    loaded = !loaded;
    $('#skeletonDemo').innerHTML = loaded
      ? '<p style="font-size:var(--dg-text-md);margin:0"><strong style="font-size:var(--dg-text-lg)">keypoint-v2 数据集</strong><br><span style="color:var(--dg-color-muted)">12,480 张标注图片 · 46 个关键点类别 · 更新于今天 14:32，已通过完整性校验。</span></p>'
      : skeletonHTML;
    $('#skeletonToggle').textContent = loaded ? '切回加载态' : '切换加载态';
  });

  /* ---------- Loading 按钮 ---------- */
  var loadingBtn = $('#loadingDemo');
  loadingBtn.addEventListener('click', function () {
    if (loadingBtn.disabled) return;
    var old = loadingBtn.innerHTML;
    loadingBtn.disabled = true;
    loadingBtn.innerHTML = '<span class="dg-spin"></span>提交中…';
    setTimeout(function () {
      loadingBtn.disabled = false;
      loadingBtn.innerHTML = old;
      toast('success', '任务提交成功，已进入调度队列。');
    }, 1400);
  });

  /* ---------- Modal / Drawer ---------- */
  function openOverlay(id) { $(id).classList.add('dg-overlay--open'); }
  function closeOverlay(id) { $(id).classList.remove('dg-overlay--open'); }
  $('#openModal').addEventListener('click', function () { openOverlay('#modalOverlay'); });
  $('#openDrawer').addEventListener('click', function () { openOverlay('#drawerOverlay'); });
  $$('[data-close]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      closeOverlay(btn.getAttribute('data-close') === 'modal' ? '#modalOverlay' : '#drawerOverlay');
    });
  });
  $$('.dg-overlay').forEach(function (ov) {
    ov.addEventListener('click', function (e) { if (e.target === ov) ov.classList.remove('dg-overlay--open'); });
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') $$('.dg-overlay').forEach(function (ov) { ov.classList.remove('dg-overlay--open'); });
  });
  $('#confirmModal').addEventListener('click', function () {
    closeOverlay('#modalOverlay');
    toast('success', '已发布：128 epoch 训练任务进入调度。');
  });

  /* ---------- 代码 / 命令 / AI 提示词复制 ---------- */
  var copySources = { css: '#codeCss', tsx: '#codeTsx', npm: '#codeNpm', quickNpm: '#codeQuickNpm', quickTsx: '#codeQuickTsx', quickVerify: '#codeQuickVerify', download: '#codeDownload', ai: '#codeAi' };
  $$('.copy-btn').forEach(function (btn) {
    btn.setAttribute('aria-live', 'polite');
    btn.addEventListener('click', function () {
      var pre = $(copySources[btn.getAttribute('data-copy')] || '#codeCss');
      if (!btn._diguaCopyOriginal) btn._diguaCopyOriginal = btn.innerHTML;
      if (btn._diguaCopyTimer) window.clearTimeout(btn._diguaCopyTimer);
      copyText(pre.innerText, function () {
        btn.classList.add('is-copied');
        btn.innerHTML = '<svg width="13" height="13" aria-hidden="true"><use href="#i-check"/></svg><span>已复制</span>';
        btn._diguaCopyTimer = window.setTimeout(function () {
          btn.classList.remove('is-copied'); btn.innerHTML = btn._diguaCopyOriginal; btn._diguaCopyTimer = null;
        }, 1800);
        toast('copied', btn.getAttribute('data-copy') === 'download' ? '下载命令已复制。' : btn.getAttribute('data-copy') === 'ai' ? 'AI 接入提示词已复制。' : '代码已复制到剪贴板。');
      });
    });
  });

  /* ---------- 完整工程 ZIP（构建时内嵌 Base64，无额外请求） ---------- */
  var packageBtn = $('#downloadPackage');
  if (packageBtn) {
    packageBtn.addEventListener('click', function () {
      var data = ($('#diguaPackage') || {}).textContent || '';
      if (!data || data.indexOf('__DIGUA_PACKAGE_BASE64__') === 0) {
        toast('warning', '当前为源码预览，完整 ZIP 请使用发布页或随附构建产物。');
        return;
      }
      try {
        var binary = atob(data.replace(/\s/g, ''));
        var bytes = new Uint8Array(binary.length);
        for (var i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        var url = URL.createObjectURL(new Blob([bytes], { type: 'application/zip' }));
        var link = document.createElement('a');
        link.href = url; link.download = 'digua-ui-v1.8.0.zip';
        document.body.appendChild(link); link.click(); link.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
        $('#packageStatus').textContent = '完整工程 ZIP 已开始下载。';
        toast('success', '完整工程 ZIP 已开始下载。');
      } catch (e) { toast('error', 'ZIP 解码失败，请重新下载发布页后再试。'); }
    });
  }

  /* ---------- 低码组件：复制 template 自包含代码 ---------- */
  $$('[data-code]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var tpl = document.getElementById(btn.getAttribute('data-code'));
      if (!tpl) return;
      copyText(tpl.innerHTML.trim(), function () {
        toast('copied', '组件代码已复制，保存为 .html 即可运行。');
      });
    });
  });

  /* ---------- 企业级表单：校验 / 数字 / 密码 / OTP ---------- */
  var demoForm = $('#demoForm');
  if (demoForm) {
    function validateFormField(input, error, valid) {
      var ok = valid(input.value.trim());
      input.setAttribute('aria-invalid', String(!ok));
      error.hidden = ok;
      input.closest('.dg-form__item').classList.toggle('dg-form__item--error', !ok);
      return ok;
    }
    demoForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var nameOk = validateFormField($('#formName'), $('#formNameErr'), function (v) { return /^[a-z0-9][a-z0-9-]{2,}$/.test(v); });
      var mailOk = validateFormField($('#formMail'), $('#formMailErr'), function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v); });
      if (nameOk && mailOk) toast('success', '表单校验通过，任务 ' + $('#formName').value.trim() + ' 已提交。');
      else (nameOk ? $('#formMail') : $('#formName')).focus();
    });
    demoForm.addEventListener('reset', function () {
      setTimeout(function () {
        $$('.dg-form__item', demoForm).forEach(function (item) { item.classList.remove('dg-form__item--error'); });
        $$('.dg-field__hint--error', demoForm).forEach(function (err) { err.hidden = true; });
        $$('input', demoForm).forEach(function (input) { input.removeAttribute('aria-invalid'); });
        $('#formEpoch').value = '100';
      }, 0);
    });
  }
  $$('.dg-number__btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var input = btn.parentNode.querySelector('input');
      input.value = Math.max(1, Math.min(1000, Number(input.value || 0) + Number(btn.getAttribute('data-step'))));
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
  });
  var pwdEye = $('#pwdEye');
  if (pwdEye) pwdEye.addEventListener('click', function () {
    var show = $('#demoPwd').type === 'password';
    $('#demoPwd').type = show ? 'text' : 'password';
    pwdEye.setAttribute('aria-label', show ? '隐藏密码' : '显示密码');
  });
  var otp = $('#demoOtp');
  if (otp) {
    var otpInputs = $$('input', otp);
    otpInputs.forEach(function (input, index) {
      input.addEventListener('input', function () {
        input.value = input.value.replace(/\D/g, '').slice(-1);
        if (input.value && otpInputs[index + 1]) otpInputs[index + 1].focus();
        if (otpInputs.every(function (i) { return i.value; })) toast('success', '6 位验证码已填写完整。');
      });
      input.addEventListener('keydown', function (e) {
        if (e.key === 'Backspace' && !input.value && otpInputs[index - 1]) otpInputs[index - 1].focus();
        if (e.key === 'ArrowLeft' && otpInputs[index - 1]) otpInputs[index - 1].focus();
        if (e.key === 'ArrowRight' && otpInputs[index + 1]) otpInputs[index + 1].focus();
      });
      input.addEventListener('paste', function (e) {
        var text = (e.clipboardData || window.clipboardData).getData('text').replace(/\D/g, '').slice(0, 6);
        if (!text) return;
        e.preventDefault();
        text.split('').forEach(function (ch, i) { if (otpInputs[i]) otpInputs[i].value = ch; });
        otpInputs[Math.min(text.length, 6) - 1].focus();
      });
    });
  }

  /* ---------- AutoComplete / Cascader ---------- */
  var autoInput = $('#autoInput');
  if (autoInput) {
    var datasets = ['keypoint-v2 · 12,480 张', 'keypoint-v3 · 18,204 张', 'occupancy-v4 · 8,920 帧', 'yolo-world · 26,400 张', 'vslam-euRoC · 11 序列'];
    function renderAuto() {
      var q = autoInput.value.trim().toLowerCase();
      var matches = datasets.filter(function (item) { return item.toLowerCase().indexOf(q) !== -1; });
      $('#autoMenu').innerHTML = '';
      matches.forEach(function (item) {
        var option = document.createElement('button');
        option.type = 'button'; option.className = 'dg-auto__item'; option.textContent = item;
        option.style.cssText = 'display:block;width:100%;text-align:left;border:0;background:none;color:inherit';
        option.addEventListener('click', function () { autoInput.value = item.split(' · ')[0]; $('#demoAuto').classList.remove('dg-auto--open'); });
        $('#autoMenu').appendChild(option);
      });
      if (!matches.length) $('#autoMenu').innerHTML = '<div class="dg-auto__empty">没有匹配的数据集</div>';
      $('#demoAuto').classList.add('dg-auto--open');
    }
    autoInput.addEventListener('input', renderAuto);
    autoInput.addEventListener('focus', renderAuto);
    document.addEventListener('click', function (e) { if (!$('#demoAuto').contains(e.target)) $('#demoAuto').classList.remove('dg-auto--open'); });
  }
  var cascCluster = $('#cascCluster');
  if (cascCluster) cascCluster.addEventListener('dg:change', function (e) {
    var prefix = e.detail.value.indexOf('S100') === 0 ? 'a' : e.detail.value.indexOf('X5') === 0 ? 'b' : 'c';
    $('#cascNodeMenu').innerHTML = '<li class="dg-select__option" role="option" aria-selected="true">node-' + prefix + '01</li><li class="dg-select__option" role="option" aria-selected="false">node-' + prefix + '02</li>';
    $('#cascNode .dg-select__value').textContent = 'node-' + prefix + '01';
  });

  /* ---------- DatePicker / Upload / Rate ---------- */
  var dateInput = $('#dateInput');
  if (dateInput) {
    var grid = $('#dateGrid');
    var offset = (new Date(2026, 11, 1).getDay() + 6) % 7;
    for (var blank = 0; blank < offset; blank++) { var empty = document.createElement('span'); grid.appendChild(empty); }
    for (var day = 1; day <= 31; day++) {
      var dayBtn = document.createElement('button');
      dayBtn.type = 'button'; dayBtn.className = 'dg-date__day'; dayBtn.textContent = String(day);
      dayBtn.setAttribute('aria-label', '2026-12-' + (day < 10 ? '0' + day : day));
      dayBtn.setAttribute('aria-selected', String(day === 18));
      dayBtn.addEventListener('click', function () {
        $$('.dg-date__day', grid).forEach(function (d) { d.setAttribute('aria-selected', 'false'); });
        this.setAttribute('aria-selected', 'true');
        dateInput.value = '2026-12-' + (Number(this.textContent) < 10 ? '0' : '') + this.textContent;
        $('#demoDate').classList.remove('dg-date--open');
      });
      grid.appendChild(dayBtn);
    }
    dateInput.addEventListener('click', function (e) { e.stopPropagation(); $('#demoDate').classList.toggle('dg-date--open'); });
    document.addEventListener('click', function (e) { if (!$('#demoDate').contains(e.target)) $('#demoDate').classList.remove('dg-date--open'); });
  }
  var upload = $('#demoUpload');
  if (upload) {
    function showUpload(files) {
      if (!files || !files.length) return;
      var strong = $('strong', upload); strong.textContent = files[0].name;
      upload.classList.add('dg-upload--drag');
      toast('success', '已选择 ' + files[0].name + '，等待上传。');
    }
    $('#uploadInput').addEventListener('change', function () { showUpload(this.files); });
    ['dragenter', 'dragover'].forEach(function (name) { upload.addEventListener(name, function (e) { e.preventDefault(); upload.classList.add('dg-upload--drag'); }); });
    ['dragleave', 'drop'].forEach(function (name) { upload.addEventListener(name, function (e) { e.preventDefault(); if (name === 'drop') showUpload(e.dataTransfer.files); else upload.classList.remove('dg-upload--drag'); }); });
  }
  var rate = $('#demoRate');
  if (rate) {
    function setRate(value) {
      $$('.dg-rate__star', rate).forEach(function (star, i) {
        star.setAttribute('data-on', String(i < value)); star.setAttribute('aria-checked', String(i + 1 === value));
      });
      $('#rateValue').textContent = value + ' / 5';
    }
    for (var r = 1; r <= 5; r++) {
      var star = document.createElement('button');
      star.type = 'button'; star.className = 'dg-rate__star'; star.textContent = '★';
      star.style.fontSize = '25px'; star.setAttribute('role', 'radio'); star.setAttribute('aria-label', r + ' 星');
      star.addEventListener('click', function () { setRate(Number(this.getAttribute('aria-label').split(' ')[0])); });
      rate.appendChild(star);
    }
    rate.setAttribute('role', 'radiogroup'); rate.setAttribute('aria-label', '模型效果评分'); setRate(4);
  }

  /* ---------- Dropdown / BackTop / Sidebar / Steps ---------- */
  var dropdown = $('#demoDropdown');
  if (dropdown) {
    $('#dropdownTrigger').addEventListener('click', function (e) { e.stopPropagation(); dropdown.classList.toggle('dg-dropdown--open'); });
    $$('.dg-dropdown__item', dropdown).forEach(function (item) { item.addEventListener('click', function () { dropdown.classList.remove('dg-dropdown--open'); toast('copied', item.getAttribute('data-act') + '：操作已触发。'); }); });
    document.addEventListener('click', function (e) { if (!dropdown.contains(e.target)) dropdown.classList.remove('dg-dropdown--open'); });
  }
  var backTop = $('#backTop');
  if (backTop) {
    window.addEventListener('scroll', function () { backTop.classList.toggle('dg-backtop--show', window.scrollY > 400); }, { passive: true });
    backTop.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); });
  }
  var sidebar = $('#demoSidebar');
  if (sidebar) {
    $('#sidebarToggle').addEventListener('click', function () {
      var collapsed = sidebar.classList.toggle('dg-sidebar--collapsed');
      $('#sidebarToggle').textContent = collapsed ? '»' : '折叠';
      $('#sidebarToggle').setAttribute('aria-label', collapsed ? '展开侧边栏' : '折叠侧边栏');
    });
    $$('.dg-sidebar__item', sidebar).forEach(function (item) { item.addEventListener('click', function () {
      $$('.dg-sidebar__item', sidebar).forEach(function (i) { i.removeAttribute('aria-current'); });
      item.setAttribute('aria-current', 'page');
      $('.dg-pageheader__title', sidebar.parentNode).textContent = $('.dg-sidebar__text', item).textContent;
    }); });
  }
  var steps = $$('#demoSteps .dg-steps__item');
  steps.forEach(function (step, index) { step.addEventListener('click', function () {
    steps.forEach(function (item, i) {
      item.setAttribute('data-state', i < index ? 'done' : i === index ? 'current' : 'wait');
      $('.dg-steps__num', item).textContent = i < index ? '✓' : String(i + 1);
    });
  }); });

  /* ---------- DataGrid：过滤 / 选择 / 排序 / 导出 ---------- */
  var demoGrid = $('#demoGrid');
  if (demoGrid) {
    var gridChecks = $$('.grid-check', demoGrid);
    function updateGridSelection() {
      var visibleChecks = gridChecks.filter(function (c) { return !c.closest('tr').hidden; });
      var selected = visibleChecks.filter(function (c) { return c.checked; });
      $('#gridSelection').textContent = '已选择 ' + selected.length + ' 项';
      $('#gridCheckAll').checked = visibleChecks.length > 0 && selected.length === visibleChecks.length;
      $('#gridCheckAll').indeterminate = selected.length > 0 && selected.length < visibleChecks.length;
    }
    $('#gridSearch').addEventListener('input', function () {
      var q = this.value.trim().toLowerCase(), visible = 0;
      $$('#gridBody tr').forEach(function (row) {
        row.hidden = !!q && row.getAttribute('data-search').toLowerCase().indexOf(q) === -1;
        if (!row.hidden) visible++;
      });
      $('#gridEmpty').hidden = visible !== 0;
      $('#gridCheckAll').checked = false; $('#gridCheckAll').indeterminate = false;
      gridChecks.forEach(function (c) { c.checked = false; }); updateGridSelection();
    });
    gridChecks.forEach(function (check) { check.addEventListener('change', updateGridSelection); });
    $('#gridCheckAll').addEventListener('change', function () {
      gridChecks.forEach(function (c) { if (!c.closest('tr').hidden) c.checked = $('#gridCheckAll').checked; }); updateGridSelection();
    });
    var gridAsc = false;
    $('#gridSort').addEventListener('click', function () {
      var body = $('#gridBody'), rows = $$('tr', body);
      rows.sort(function (a, b) { var delta = Number(a.getAttribute('data-usage')) - Number(b.getAttribute('data-usage')); return gridAsc ? delta : -delta; });
      rows.forEach(function (row) { body.appendChild(row); });
      gridAsc = !gridAsc; this.textContent = gridAsc ? '利用率 ↓' : '利用率 ↑';
    });
    $('#gridExport').addEventListener('click', function () {
      var selected = gridChecks.filter(function (c) { return c.checked; }).map(function (c) { return c.closest('tr').getAttribute('data-search').split(' ')[0]; });
      toast(selected.length ? 'success' : 'warning', selected.length ? '已导出 ' + selected.join('、') + ' 的节点数据。' : '请先选择要导出的节点。');
    });
  }

  /* ---------- Popconfirm / Notification / Login ---------- */
  var pop = $('#demoPopconfirm');
  if (pop) {
    $('#popTrigger').addEventListener('click', function () { pop.classList.toggle('dg-popconfirm--open'); });
    $('#popCancel').addEventListener('click', function () { pop.classList.remove('dg-popconfirm--open'); });
    $('#popConfirm').addEventListener('click', function () { pop.classList.remove('dg-popconfirm--open'); toast('error', '任务已终止，节点正在释放。'); });
    document.addEventListener('click', function (e) { if (!pop.contains(e.target)) pop.classList.remove('dg-popconfirm--open'); });
  }
  var notifyBtn = $('#notifyDemo');
  if (notifyBtn) notifyBtn.addEventListener('click', function () {
    var note = document.createElement('div'); note.className = 'dg-notify'; note.setAttribute('role', 'status');
    note.innerHTML = '<div class="dg-notify__title"><svg width="17" height="17" style="color:var(--dg-success-6)"><use href="#i-check-c"/></svg>训练任务已完成</div><div class="dg-notify__body">yolo-world-finetune 已达到目标 mAP 0.872，模型产物已保存。</div>';
    $('#notifyStack').appendChild(note);
    setTimeout(function () { note.style.opacity = '0'; note.style.transform = 'translateX(20px)'; setTimeout(function () { note.remove(); }, 320); }, 4200);
  });
  var login = $('#demoLogin');
  if (login) login.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test($('#loginMail').value) || !$('#loginPwd').value) { toast('error', '请填写合法邮箱与密码。'); return; }
    var btn = $('#loginSubmit'); btn.disabled = true; btn.innerHTML = '<span class="dg-spin"></span>安全登录中…';
    setTimeout(function () { btn.disabled = false; btn.textContent = '进入控制台'; toast('success', '登录示例完成，未发送真实账号信息。'); }, 1100);
  });

  /* ---------- 空间交互与毛玻璃：环境判定 ---------- */
  var canHover = window.matchMedia('(hover: hover)').matches;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Shared Element：同一表面在摘要与详情之间连续过渡 ---------- */
  var sharedTrigger = $('#sharedTrigger'), sharedDetail = $('#sharedDetail');
  function setShared(open) {
    function update() {
      sharedTrigger.hidden = open;
      sharedDetail.hidden = !open;
      sharedTrigger.setAttribute('aria-expanded', String(open));
      if (open) $('#sharedClose').focus({ preventScroll: true });
      else sharedTrigger.focus({ preventScroll: true });
    }
    if (document.startViewTransition && !reduceMotion) safeViewTransition(update);
    else update();
  }
  if (sharedTrigger && sharedDetail) {
    sharedTrigger.addEventListener('click', function () { setShared(true); });
    $('#sharedClose').addEventListener('click', function () { setShared(false); });
    sharedDetail.addEventListener('keydown', function (e) { if (e.key === 'Escape') setShared(false); });
  }

  /* ---------- Dynamic Island：紧凑状态 ↔ 完整状态 ---------- */
  var island = $('#dynamicIsland'), islandTrigger = $('#islandTrigger'), islandDetail = $('#islandDetail');
  function setIsland(open) {
    function update() {
      island.classList.toggle('is-open', open);
      islandDetail.hidden = !open;
      islandTrigger.setAttribute('aria-expanded', String(open));
      $('#islandStatus').textContent = open ? '任务实时状态' : '训练进行中';
    }
    if (document.startViewTransition && !reduceMotion) safeViewTransition(update);
    else update();
  }
  if (island && islandTrigger) {
    islandTrigger.addEventListener('click', function () { setIsland(islandTrigger.getAttribute('aria-expanded') !== 'true'); });
    $('#islandComplete').addEventListener('click', function () { toast('copied', '已打开实验详情示例，未离开当前页面。'); });
    island.addEventListener('keydown', function (e) { if (e.key === 'Escape') { setIsland(false); islandTrigger.focus(); } });
  }

  /* ---------- Scene Lens：原生 Range + 圆形取景器 + 1.35× 局部放大 ---------- */
  var lensRange = $('#lensRange');
  if (lensRange) {
    var lensViewport = $('#lensViewport'), lensCircle = $('#lensCircle'), lensZoom = $('#lensZoom');
    var lensZones = [
      { name: '01 · DATA CLUSTER', spoken: '数据集群', caption: '镜头对准数据集群，查看训练任务、BPU 利用率与实时吞吐。' },
      { name: '02 · COMPUTE CORE', spoken: '算力核心', caption: '镜头对准算力核心，查看 RDK S100、80+ TOPS 与精密计算单元。' },
      { name: '03 · EDGE NETWORK', spoken: '边缘部署', caption: '镜头对准边缘网络，查看节点拓扑、设备可用率与在线状态。' }
    ];
    function renderLens(rawValue) {
      var value = Math.max(0, Math.min(100, Math.round(Number(rawValue))));
      var zoneIndex = value < 34 ? 0 : value < 67 ? 1 : 2;
      var zone = lensZones[zoneIndex];
      // 内部取样必须使用未受祖先进入动画缩放的布局尺寸；getBoundingClientRect 会把视觉变换再次写回布局。
      var viewportWidth = lensViewport.clientWidth, viewportHeight = lensViewport.clientHeight;
      var zoomScale = 1.35, lensSize = lensCircle.offsetWidth;
      var lensX = lensSize / 2 + (value / 100) * Math.max(0, viewportWidth - lensSize);
      lensRange.value = String(value);
      lensViewport.style.setProperty('--lens-position', lensX + 'px');
      $('#lensValue').value = String(value);
      $('#lensSceneIndex').textContent = 'SCENE 0' + (zoneIndex + 1) + ' / 03';
      $('#lensZone').textContent = zone.name;
      $('#lensCaption').textContent = zone.caption;
      lensRange.setAttribute('aria-valuetext', value + '%，' + zone.spoken);
      $$('[data-lens-set]', $('#sceneLens')).forEach(function (btn, i) { btn.classList.toggle('is-active', i === zoneIndex); });
      // 放大场景与外层共用同一 SVG，以下偏移保证镜头内外取样点一致。
      lensZoom.style.width = (viewportWidth * zoomScale) + 'px';
      lensZoom.style.height = (viewportHeight * zoomScale) + 'px';
      lensZoom.style.left = (-(lensX * zoomScale - lensSize / 2)) + 'px';
      lensZoom.style.top = (-(viewportHeight * zoomScale / 2 - lensSize / 2)) + 'px';
    }
    lensRange.addEventListener('input', function () { renderLens(this.value); });
    lensRange.addEventListener('pointerdown', function () { lensViewport.classList.add('dg-lens--dragging'); });
    window.addEventListener('pointerup', function () { lensViewport.classList.remove('dg-lens--dragging'); });
    window.addEventListener('pointercancel', function () { lensViewport.classList.remove('dg-lens--dragging'); });
    $$('[data-lens-set]', $('#sceneLens')).forEach(function (btn) {
      btn.addEventListener('click', function () { renderLens(btn.getAttribute('data-lens-set')); });
    });
    if (window.ResizeObserver) new ResizeObserver(function () { renderLens(lensRange.value); }).observe(lensViewport);
    else window.addEventListener('resize', function () { renderLens(lensRange.value); });
    renderLens(lensRange.value);
  }

  /* ---------- Glass Metrics：色彩跟随指尖 ---------- */
  $$('[data-glass]').forEach(function (g) {
    g.addEventListener('mousemove', function (e) {
      var r = g.getBoundingClientRect();
      g.style.setProperty('--fx', ((e.clientX - r.left) / r.width * 100) + '%');
      g.style.setProperty('--fy', ((e.clientY - r.top) / r.height * 100) + '%');
    });
  });

  /* ---------- Expandable Search：连续展开、真实过滤、Escape 收回 ---------- */
  var expandSearch = $('#expandSearch'), searchExpand = $('#searchExpand'), searchInput = $('#searchInput'), searchResults = $('#searchResults');
  function setSearch(open) {
    expandSearch.classList.toggle('is-open', open);
    searchExpand.setAttribute('aria-expanded', String(open));
    searchExpand.setAttribute('aria-label', open ? '收起全局搜索' : '展开全局搜索');
    searchInput.tabIndex = open ? 0 : -1;
    searchResults.hidden = !open;
    if (open) searchInput.focus({ preventScroll: true });
    else { searchInput.value = ''; filterSearch(); searchExpand.focus({ preventScroll: true }); }
  }
  function filterSearch() {
    if (!searchInput) return;
    var query = searchInput.value.trim().toLowerCase(), visible = 0;
    $$('[data-search-item]', searchResults).forEach(function (item) {
      var match = !query || item.getAttribute('data-search-item').toLowerCase().indexOf(query) !== -1 || item.textContent.toLowerCase().indexOf(query) !== -1;
      item.hidden = !match; if (match) visible++;
    });
    $('#searchEmpty').hidden = visible !== 0;
  }
  if (expandSearch && searchInput) {
    searchExpand.addEventListener('click', function () { setSearch(searchExpand.getAttribute('aria-expanded') !== 'true'); });
    searchInput.addEventListener('input', filterSearch);
    expandSearch.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.stopPropagation(); setSearch(false); } });
    searchResults.addEventListener('keydown', function (e) { if (e.key === 'Escape') setSearch(false); });
    $$('[data-search-item]', searchResults).forEach(function (item) { item.addEventListener('click', function () { toast('copied', '已选择：' + item.querySelector('strong').textContent); }); });
  }

  /* ---------- Scroll Story：仅监听内部滚动容器，rAF 合并帧 ---------- */
  var storyScroll = $('#storyScroll');
  if (storyScroll) {
    var storyButtons = $$('[data-story-jump]', $('#scrollStory')), storyRaf = null;
    function renderStory() {
      var max = Math.max(1, storyScroll.scrollHeight - storyScroll.clientHeight);
      var progress = Math.max(0, Math.min(1, storyScroll.scrollTop / max));
      var index = Math.max(0, Math.min(2, Math.round(progress * 2)));
      storyButtons.forEach(function (btn, i) {
        btn.classList.toggle('is-active', i === index);
        if (i === index) btn.setAttribute('aria-current', 'step'); else btn.removeAttribute('aria-current');
      });
      var bar = $('#storyProgress');
      if (window.innerWidth <= 960) bar.style.transform = 'scaleX(' + progress + ')';
      else bar.style.transform = 'scaleY(' + progress + ')';
      storyRaf = null;
    }
    storyScroll.addEventListener('scroll', function () { if (!storyRaf) storyRaf = requestAnimationFrame(renderStory); }, { passive: true });
    storyButtons.forEach(function (btn) { btn.addEventListener('click', function () {
      var panel = $('[data-story-panel="' + btn.getAttribute('data-story-jump') + '"]', storyScroll);
      storyScroll.scrollTo({ top: panel.offsetTop - storyScroll.offsetTop, behavior: reduceMotion ? 'auto' : 'smooth' });
    }); });
    window.addEventListener('resize', renderStory);
    renderStory();
  }

  /* ---------- Glass Dock：macOS magnification + 运行指示 ---------- */
  var dock = $('#demoDock');
  if (dock) {
    if (canHover) {
      dock.addEventListener('mousemove', function (e) {
        $$('.dg-dock__item', dock).forEach(function (b) {
          var r = b.getBoundingClientRect();
          var d = Math.abs(e.clientX - (r.left + r.width / 2));
          var s = Math.max(1, 1.65 - d / 130);
          b.style.transform = 'scale(' + s.toFixed(3) + ') translateY(' + (-(s - 1) * 14).toFixed(2) + 'px)';
          b.style.margin = '0 ' + ((s - 1) * 10).toFixed(2) + 'px';
        });
      });
      dock.addEventListener('mouseleave', function () {
        $$('.dg-dock__item', dock).forEach(function (b) { b.style.transform = ''; b.style.margin = ''; });
      });
    }
    $$('.dg-dock__item', dock).forEach(function (b) {
      b.addEventListener('click', function () {
        var running = b.getAttribute('data-running') === 'true';
        b.setAttribute('data-running', running ? 'false' : 'true');
        toast('copied', b.getAttribute('aria-label') + (running ? '：已退出' : '：已启动'));
      });
    });
  }

  /* ---------- Glass Sheet ---------- */
  var sheetDemo = $('#sheetDemo');
  $('#sheetToggle').addEventListener('click', function () {
    var open = sheetDemo.classList.toggle('dg-sheet-demo--open');
    $('#sheetToggle').textContent = open ? '关闭 Sheet' : '打开 Sheet';
  });
  $('#sheetConfirm').addEventListener('click', function () {
    sheetDemo.classList.remove('dg-sheet-demo--open');
    $('#sheetToggle').textContent = '打开 Sheet';
    toast('success', '已发布：玻璃 Sheet 确认回调。');
  });

  /* ---------- 组件分类切换：9 类 + 可分享 URL 状态 ---------- */
  var catSections = $$('section[data-cat]');
  var catCounts = { all: '71 个组件', basic: '9 个组件', form: '16 个组件', layout: '8 个组件', spatial: '3 个组件', glass: '3 个组件', motion: '10 个组件', data: '12 个组件', feedback: '7 个组件', blocks: '3 个组件' };
  var validCategories = Object.keys(catCounts);
  function applyCategory(rawCat, share) {
    var cat = validCategories.indexOf(rawCat) !== -1 ? rawCat : 'all';
    if (window.DiguaCatalog) return cat;
    $$('.catbar__item').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-cat') === cat)); });
    catSections.forEach(function (sec) {
      var show = cat === 'all' || sec.getAttribute('data-cat') === cat;
      sec.hidden = !show;
      sec.classList.remove('dg-cat-enter');
      if (show) {
        $$('.reveal', sec).forEach(function (el) { el.classList.add('in'); });
        if (!reduceMotion) { void sec.offsetWidth; sec.classList.add('dg-cat-enter'); }
      }
    });
    $('#catCount').textContent = catCounts[cat];
    document.dispatchEvent(new CustomEvent('digua:categorychange', { detail: { category: cat } }));
    if (share && window.history && window.history.replaceState) {
      try {
        var url = new URL(window.location.href);
        if (cat === 'all') url.searchParams.delete('cat'); else url.searchParams.set('cat', cat);
        window.history.replaceState({ diguaCategory: cat }, '', url.href);
      } catch (error) { /* file:// 等受限环境仍保留页面内筛选。 */ }
    }
    return cat;
  }
  $$('.catbar__item').forEach(function (btn) {
    btn.addEventListener('click', function () { applyCategory(btn.getAttribute('data-cat'), true); });
  });
  function categoryFromUrl() {
    try { return new URLSearchParams(window.location.search).get('cat') || 'all'; }
    catch (error) { return 'all'; }
  }
  applyCategory(categoryFromUrl(), false);
  window.addEventListener('popstate', function () { applyCategory(categoryFromUrl(), false); });

  /* ---------- Portal：共享元素过渡 + 方向感知卡片重排 ---------- */
  var portal = $('#demoPortal');
  if (portal) {
    var portalData = [
      { title: '训练，从数据到模型', desc: '统一任务编排、分布式训练与实验追踪，让每个模型迭代都有据可查。' },
      { title: '调度，让每份算力就位', desc: '从节点监控到弹性队列，在一个视图里掌握集群健康、配额与资源效率。' },
      { title: '算法，从仓库到机器人', desc: '检索、部署并持续评估机器人算法，让成熟能力快速进入真实业务场景。' }
    ];
    var portalCards = $$('.dg-portal-card', portal), portalDots = $$('.dg-portal__dots button', portal);
    var portalActive = 0;
    function renderPortal(next) {
      portalActive = (next + portalData.length) % portalData.length;
      $('#portalTitle').textContent = portalData[portalActive].title;
      $('#portalDesc').textContent = portalData[portalActive].desc;
      $('#portalIndex').textContent = '0' + (portalActive + 1) + ' / 03';
      portalCards.forEach(function (card, i) {
        card.classList.remove('is-active', 'is-before', 'is-after');
        card.classList.add(i === portalActive ? 'is-active' : i === (portalActive + 1) % 3 ? 'is-after' : 'is-before');
        card.setAttribute('aria-hidden', String(i !== portalActive));
        var link = $('.dg-portal-card__link', card); if (link) link.tabIndex = i === portalActive ? 0 : -1;
      });
      portalDots.forEach(function (dot, i) {
        dot.classList.toggle('is-active', i === portalActive); dot.setAttribute('aria-selected', String(i === portalActive));
      });
    }
    function goPortal(next) {
      if (document.startViewTransition && !reduceMotion) safeViewTransition(function () { renderPortal(next); });
      else renderPortal(next);
    }
    $('#portalPrev').addEventListener('click', function () { goPortal(portalActive - 1); });
    $('#portalNext').addEventListener('click', function () { goPortal(portalActive + 1); });
    $$('[data-portal-jump]', portal).forEach(function (btn) { btn.addEventListener('click', function () { goPortal(Number(btn.getAttribute('data-portal-jump'))); }); });
    portal.setAttribute('tabindex', '0');
    portal.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { e.preventDefault(); goPortal(portalActive + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); goPortal(portalActive - 1); }
    });
    renderPortal(0);
  }

  /* ---------- Spotlight 聚光卡 ---------- */
  $$('[data-spotlight]').forEach(function (el) {
    el.addEventListener('mousemove', function (e) {
      var r = el.getBoundingClientRect();
      el.style.setProperty('--sx', (e.clientX - r.left) + 'px');
      el.style.setProperty('--sy', (e.clientY - r.top) + 'px');
    });
  });

  /* ---------- Magnetic 磁吸按钮 ---------- */
  if (canHover && !reduceMotion) {
    $$('[data-magnetic]').forEach(function (btn) {
      btn.addEventListener('mousemove', function (e) {
        var r = btn.getBoundingClientRect();
        btn.style.transform = 'translate(' + (e.clientX - r.left - r.width / 2) * 0.18 + 'px,' + (e.clientY - r.top - r.height / 2) * 0.18 + 'px)';
      });
      btn.addEventListener('mouseleave', function () { btn.style.transform = ''; });
    });
  }

  /* ---------- Text Scramble / Typewriter：只播放一次，可手动重播 ---------- */
  var scrambleEl = $('#scrambleText'), scrambleTimer = null;
  function playScramble() {
    if (!scrambleEl) return;
    if (scrambleTimer) cancelAnimationFrame(scrambleTimer);
    var target = '机器智能，有序进化。';
    if (reduceMotion) { scrambleEl.textContent = target; return; }
    var glyphs = 'DIGUA01<>/+', start = performance.now(), duration = 760;
    function frame(now) {
      var progress = Math.min(1, (now - start) / duration);
      var settled = Math.floor(progress * target.length);
      scrambleEl.textContent = Array.prototype.map.call(target, function (char, i) {
        if (i < settled || /[，。]/.test(char)) return char;
        return glyphs[Math.floor(Math.random() * glyphs.length)];
      }).join('');
      if (progress < 1) scrambleTimer = requestAnimationFrame(frame);
      else { scrambleEl.textContent = target; scrambleTimer = null; }
    }
    scrambleTimer = requestAnimationFrame(frame);
  }
  if (scrambleEl) $('#scrambleReplay').addEventListener('click', playScramble);

  var typewriterEl = $('#typewriterText'), typewriterTimer = null;
  function playTypewriter() {
    if (!typewriterEl) return;
    if (typewriterTimer) clearInterval(typewriterTimer);
    var target = '模型已部署，机器人开始理解真实世界。';
    if (reduceMotion) { typewriterEl.textContent = target; return; }
    typewriterEl.textContent = '';
    var index = 0;
    typewriterTimer = setInterval(function () {
      typewriterEl.textContent = target.slice(0, ++index);
      if (index >= target.length) { clearInterval(typewriterTimer); typewriterTimer = null; }
    }, 62);
  }
  if (typewriterEl) {
    $('#typewriterReplay').addEventListener('click', playTypewriter);
    var typeIO = new IntersectionObserver(function (entries) {
      if (!entries[0].isIntersecting) return;
      typeIO.disconnect(); playTypewriter();
    }, { threshold: .4 });
    typeIO.observe(typewriterEl);
  }

  /* ---------- Split Text 逐字入场（保留 BR / 内联元素结构） ---------- */
  function splitText(el) {
    if (el.getAttribute('data-split-done')) {
      // 重播：重置 char 动画
      $$('.char', el).forEach(function (c) {
        c.style.animation = 'none'; void c.offsetWidth; c.style.animation = '';
      });
      return;
    }
    el.setAttribute('data-split-done', '1');
    var charIndex = 0;
    function process(node) {
      if (node.nodeType === 3) {
        var inAccent = node.parentNode && node.parentNode.closest && !!node.parentNode.closest('.accent');
        var frag = document.createDocumentFragment();
        Array.prototype.forEach.call(node.textContent, function (ch) {
          var s = document.createElement('span');
          s.className = 'char'; s.textContent = ch;
          if (inAccent) s.classList.add('accent-char');
          s.style.setProperty('--char-delay', (charIndex++ * 42) + 'ms');
          frag.appendChild(s);
        });
        node.parentNode.replaceChild(frag, node);
      } else if (node.nodeType === 1 && node.tagName !== 'BR') {
        Array.prototype.slice.call(node.childNodes).forEach(process);
      }
    }
    Array.prototype.slice.call(el.childNodes).forEach(process);
  }
  $$('.dg-split').forEach(splitText);
  $('#splitReplay').addEventListener('click', function () { splitText($('#splitDemo')); });

  /* ---------- Number Ticker 数字滚动（easeOutCubic，进入视口触发） ---------- */
  var tickerIO = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (!en.isIntersecting) return;
      tickerIO.unobserve(en.target);
      var el = en.target;
      var target = parseFloat(el.getAttribute('data-ticker'));
      var decimals = Number(el.getAttribute('data-decimals') || 0);
      if (reduceMotion) {
        el.textContent = decimals ? target.toFixed(decimals) : target.toLocaleString('en-US');
        return;
      }
      var dur = 1000, t0 = performance.now();
      (function tick(t) {
        var p = Math.min((t - t0) / dur, 1);
        var e = 1 - Math.pow(1 - p, 3);
        var v = target * e;
        el.textContent = decimals ? v.toFixed(decimals) : Math.round(v).toLocaleString('en-US');
        if (p < 1) requestAnimationFrame(tick);
      })(t0);
    });
  }, { threshold: 0.4 });
  $$('[data-ticker]').forEach(function (el) { tickerIO.observe(el); });
})();

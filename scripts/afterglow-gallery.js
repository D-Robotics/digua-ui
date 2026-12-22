/* Digua UI × Afterglow：仅负责组件联动，绘制与降级由 afterglow.js 提供。 */
(function () {
  'use strict';
  if (!window.Afterglow) return;

  var $ = function (selector, root) { return (root || document).querySelector(selector); };
  var $$ = function (selector, root) { return Array.prototype.slice.call((root || document).querySelectorAll(selector)); };
  var stage = $('#afterglowStage');
  var player = $('#afterglowPlayer');
  var motifs = $('#afterglowMotifs');
  var ratio = $('#afterglowRatio');
  var exporter = $('#afterglowExport');
  var brightness = $('#afterglowBrightness');
  var clock = $('#afterglowClock');
  var status = $('#afterglowStatus');
  var motionButton = $('#afterglowMotion');

  function announce(message) {
    if (status) status.textContent = message;
  }

  function motifName(value) {
    var index = Math.max(0, window.Afterglow.motifs.indexOf(value));
    return window.Afterglow.motifNames[index];
  }

  function refreshVisibleStages() {
    window.requestAnimationFrame(function () {
      window.requestAnimationFrame(function () {
        $$('ag-stage').forEach(function (item) {
          if (item.getClientRects().length && item.refresh) item.refresh();
        });
      });
    });
  }

  if (stage && player && motifs) {
    motifs.addEventListener('change', function () {
      if (player.value !== motifs.value) player.value = motifs.value;
      announce('已切换为「' + motifName(motifs.value) + '」，播放器与导出壁纸同步更新。');
    });
    player.addEventListener('change', function () {
      if (motifs.value !== player.value) motifs.value = player.value;
      announce('播放器已切换为「' + motifName(player.value) + '」，图案选择保持同步。');
    });
    player.addEventListener('play', function () {
      announce('正在播放「' + motifName(player.value) + '」的本地合成短曲，无外部音频请求。');
    });
    player.addEventListener('pause', function () {
      announce('播放已暂停，当前图案与进度保留。');
    });
    player.addEventListener('audioerror', function () {
      announce('当前浏览器无法启动音频。图案与导出功能仍可使用，请检查浏览器自动播放设置。');
    });
  }

  if (exporter && stage && player && ratio) {
    exporter.action = function () {
      return window.Afterglow.wallpaper(stage.palette, player.value, ratio.value, player.artT);
    };
    exporter.addEventListener('export', function () {
      announce('PNG 壁纸已生成：' + motifName(player.value) + ' · 地瓜橙 · ' + ratio.value + '。');
    });
    exporter.addEventListener('exporterror', function () {
      announce('壁纸生成失败，请重试。浏览器需要支持 Canvas 与 PNG 下载。');
    });
    ratio.addEventListener('change', function () {
      announce('壁纸画幅已切换为 ' + ratio.value + '，点击导出即可生成 PNG。');
    });
  }

  if (brightness && stage) {
    var updateBrightness = function () {
      stage.brightness = brightness.value;
      var output = $('#afterglowBrightnessValue');
      if (output) output.textContent = brightness.value + '%';
    };
    brightness.addEventListener('input', updateBrightness);
    brightness.addEventListener('change', updateBrightness);
    updateBrightness();
  }

  if (motionButton && stage) {
    var renderMotion = function () {
      motionButton.setAttribute('aria-pressed', String(stage.motion));
      motionButton.textContent = stage.motion ? '暂停流动光效' : '开启动态光效';
    };
    motionButton.addEventListener('click', function () {
      stage.motion = !stage.motion;
      renderMotion();
      announce(stage.motion ? '流动光效已开启。' : '流动光效已暂停，所有控件仍可操作。');
      refreshVisibleStages();
    });
    stage.addEventListener('motionpreference', renderMotion);
    renderMotion();
  }

  if (clock && stage) {
    $$('[data-afterglow-city]', stage).forEach(function (button) {
      button.addEventListener('click', function () {
        var zone = button.getAttribute('data-zone');
        var city = button.getAttribute('data-afterglow-city');
        clock.setAttribute('label', city);
        clock.value = zone;
        clock.removeAttribute('datetime');
        $$('[data-afterglow-city]', stage).forEach(function (item) {
          item.setAttribute('aria-pressed', String(item === button));
        });
        announce('世界时钟已切换至' + city + ' · ' + zone + '，日月与山景随当地时刻变化。');
        refreshVisibleStages();
      });
    });
  }

  function updateUnitStatus(item, message) {
    var card = item.closest('.afterglow-component-card');
    var note = card ? $('.afterglow-component-card__status', card) : null;
    if (note) note.textContent = message;
  }

  $$('.afterglow-component-card ag-player').forEach(function (item) {
    item.addEventListener('audioerror', function () {
      updateUnitStatus(item, '音频未能启动；请直接点击播放键，或检查浏览器自动播放设置。');
    });
    item.addEventListener('play', function () {
      updateUnitStatus(item, '正在播放「' + motifName(item.value) + '」的本地合成短曲，未请求任何外部音频文件。');
    });
    item.addEventListener('pause', function () {
      updateUnitStatus(item, '播放已暂停，当前进度保留。');
    });
    item.addEventListener('change', function () {
      updateUnitStatus(item, '已切换为「' + motifName(item.value) + '」，点击播放键聆听本地合成短曲。');
    });
  });

  $$('.afterglow-component-card ag-motifs').forEach(function (item) {
    item.addEventListener('change', function () {
      updateUnitStatus(item, '当前为「' + motifName(item.value) + '」，方向键可继续切换。');
    });
  });

  $$('.afterglow-component-card ag-export').forEach(function (item) {
    item.addEventListener('export', function () {
      updateUnitStatus(item, 'PNG 壁纸已生成：绽放 · 地瓜橙 · 3:4。');
    });
    item.addEventListener('exporterror', function () {
      updateUnitStatus(item, '壁纸生成失败，请重试。浏览器需要支持 Canvas 与 PNG 下载。');
    });
  });

  document.addEventListener('digua:componentchange', function (event) {
    if (event.detail && event.detail.slug && event.detail.slug.indexOf('afterglow-') === 0) refreshVisibleStages();
  });
  $$('[data-template-tab="afterglow"]').forEach(function (tab) {
    tab.addEventListener('click', refreshVisibleStages);
  });
  window.addEventListener('resize', refreshVisibleStages, { passive: true });
  refreshVisibleStages();
})();

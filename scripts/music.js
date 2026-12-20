/* Digua UI · 《知我》背景音乐控制：主动打开、延迟加载、关闭即停止。 */
(() => {
  const dock = document.getElementById("musicDock");
  if (!dock) return;

  const toggle = document.getElementById("musicToggle");
  const toggleState = document.getElementById("musicToggleState");
  const panel = document.getElementById("musicPanel");
  const closeButton = document.getElementById("musicClose");
  const frame = document.getElementById("musicFrame");
  const errorBox = document.getElementById("musicError");
  const retryButton = document.getElementById("musicRetry");
  const status = document.getElementById("musicStatus");
  const sourceUrl = frame.dataset.src;
  let isOpen = false;
  let isLoaded = false;
  let loadTimer = 0;

  function setState(state, message) {
    dock.dataset.state = state;
    toggleState.textContent = message;
  }

  function stopPlayer() {
    window.clearTimeout(loadTimer);
    isLoaded = false;
    // 卸载跨域播放器可可靠停止声音，不依赖跨域脚本或媒体接口。
    frame.src = "about:blank";
    frame.removeAttribute("src");
  }

  function showError() {
    if (!isOpen || isLoaded) return;
    window.clearTimeout(loadTimer);
    errorBox.hidden = false;
    setState("error", "加载失败，可重试");
    status.textContent = "《知我》公开嵌入播放器暂未加载完成，可以重试或打开哔哩哔哩视频页。";
  }

  function loadPlayer() {
    window.clearTimeout(loadTimer);
    isLoaded = false;
    errorBox.hidden = true;
    setState("loading", "正在加载");
    status.textContent = "正在加载《知我》公开嵌入播放器，并在加载后尝试播放。";
    frame.src = sourceUrl;
    loadTimer = window.setTimeout(showError, 15000);
  }

  function openPlayer({ moveFocus = true } = {}) {
    if (isOpen) return;
    isOpen = true;
    panel.hidden = false;
    dock.dataset.open = "true";
    toggle.setAttribute("aria-expanded", "true");
    toggle.setAttribute("aria-label", "关闭并停止背景音乐《知我》");
    loadPlayer();
    if (moveFocus) closeButton.focus({ preventScroll: true });
  }

  function closePlayer({ returnFocus = true } = {}) {
    if (!isOpen) return;
    isOpen = false;
    stopPlayer();
    panel.hidden = true;
    errorBox.hidden = true;
    dock.dataset.open = "false";
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-label", "打开背景音乐《知我》");
    setState("idle", "点击开启");
    status.textContent = "背景音乐已停止，播放器已关闭。";
    if (returnFocus) toggle.focus({ preventScroll: true });
  }

  frame.addEventListener("load", () => {
    if (!isOpen || !frame.getAttribute("src")) return;
    window.clearTimeout(loadTimer);
    isLoaded = true;
    errorBox.hidden = true;
    setState("ready", "播放器已打开");
    // load 只代表跨域文档已加载，不代表音频流已开始；真实播放由独立媒体验收覆盖。
    status.textContent = "《知我》公开嵌入播放器已加载，正在尝试播放；也可使用播放器控制条。";
  });
  frame.addEventListener("error", () => {
    isLoaded = false;
    showError();
  });
  toggle.addEventListener("click", () => (isOpen ? closePlayer() : openPlayer()));
  closeButton.addEventListener("click", () => closePlayer());
  retryButton.addEventListener("click", loadPlayer);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && isOpen && dock.contains(document.activeElement)) {
      event.preventDefault();
      closePlayer();
    }
  });
})();

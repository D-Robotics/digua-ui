#!/usr/bin/env python3
"""Digua UI 发布物浏览器验收；需 Python Playwright 与本地静态服务。

门户按三层组织：快速开始 → DEMO 巡览 → 组件目录工作台。
组件交互用例先打开对应目录条目（window.DiguaCatalog.select），再操作真实演示。
"""
from __future__ import annotations

import os
from pathlib import Path
import tarfile
import tempfile
import zipfile

from playwright.sync_api import Page, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
BASE_URL = os.environ.get("DIGUA_TEST_URL", "http://127.0.0.1:8931/dist/digua-ui.html")
ARTIFACTS = ROOT / "dist"
VERSION = "1.5.3"
CATALOG_ITEMS = 77
results: list[tuple[str, bool, str]] = []


def record(name: str, ok: bool = True, detail: str = "") -> None:
    results.append((name, ok, detail))
    print(f"{'PASS' if ok else 'FAIL'} {name}" + (f" · {detail}" if detail else ""))


def run(name: str, action) -> None:
    try:
        action()
        record(name)
    except Exception as exc:  # 继续收集完整失败清单
        detail = str(exc).splitlines()[0][:240] if str(exc) else exc.__class__.__name__
        record(name, False, detail)


class Portal:
    def __init__(self, page: Page) -> None:
        self.page = page

    def open_item(self, slug: str) -> None:
        """在目录工作台中打开一个条目，并把预览区滚入视口。"""
        self.page.evaluate(
            "slug => window.DiguaCatalog.select(slug, {scroll: false, share: false, focusDetail: false})", slug
        )
        self.page.locator("#catalogPreview").scroll_into_view_if_needed()
        self.page.wait_for_timeout(60)

    def current(self) -> str:
        return self.page.locator('.catalog__item[aria-current="true"]').get_attribute("data-slug") or ""

    def pause_tour(self) -> None:
        """关闭 DEMO 自动巡览，避免 8 秒自动切换干扰模板用例。"""
        button = self.page.locator("#demoTourPlay")
        if button.get_attribute("aria-pressed") == "true":
            button.click()

    def load(self, suffix: str = "") -> None:
        self.page.goto(BASE_URL + suffix, wait_until="domcontentloaded", timeout=60000)
        self.page.wait_for_function("document.documentElement.getAttribute('data-catalog-ready') === 'true'")
        self.page.wait_for_timeout(400)


def main() -> None:
    with sync_playwright() as p:
        launch_options = {"headless": True}
        if os.environ.get("DIGUA_CHROMIUM_EXECUTABLE"):
            launch_options["executable_path"] = os.environ["DIGUA_CHROMIUM_EXECUTABLE"]
        browser = p.chromium.launch(**launch_options)
        context = browser.new_context(
            viewport={"width": 1440, "height": 1000},
            accept_downloads=True,
            permissions=["clipboard-read", "clipboard-write"],
        )
        page = context.new_page()
        portal = Portal(page)
        console_errors: list[str] = []
        page_errors: list[str] = []
        page.on("console", lambda msg: console_errors.append(msg.text) if msg.type == "error" else None)

        def capture_page_error(exc) -> None:
            detail = str(getattr(exc, "stack", None) or repr(exc))
            page_errors.append(detail)
            print("PAGE_ERROR_EVENT", detail)

        page.on("pageerror", capture_page_error)
        # 验收不依赖第三方字体网络；正式页面仍按原机制加载 Google Fonts。
        page.route("https://fonts.googleapis.com/**", lambda route: route.fulfill(status=200, content_type="text/css", body=""))
        portal.load()
        page.wait_for_timeout(1400)

        def version_test() -> None:
            assert page.locator("head > title").evaluate("el => el.textContent.includes('Digua UI')")
            assert page.locator(".version-pill").inner_text() == f"v{VERSION}"
            assert f"digua-ui / v{VERSION}" in page.locator(".release-strip").inner_text().lower()
        run(f"页面标题与 v{VERSION} 版本", version_test)
        run("正式 React 包安装命令与 Provider 示例", lambda: (
            "npm install digua-ui antd react react-dom" in page.locator("#codeNpm").inner_text() and
            page.locator('a[href="https://github.com/D-Robotics/digua-ui"]').count() >= 2 and
            "DiguaProvider" in page.locator("#codeTsx").inner_text() and
            "digua-ui/styles.css" in page.locator("#codeTsx").inner_text()
        ) or (_ for _ in ()).throw(AssertionError("正式包接入信息不完整")))

        def order_test() -> None:
            order = page.evaluate("""['start','templates','library','palette','tokens','guide'].map(id => {
                const el = document.getElementById(id);
                return el ? Math.round(el.getBoundingClientRect().top + scrollY) : null;
            })""")
            assert all(order) and order == sorted(order), f"章节顺序不符：{order}"
            assert order[0] < 1800, f"快速开始出现过晚：{order[0]}px"
            assert page.locator("#motionPrelude, #elements, #featured").evaluate_all("els => els.every(el => getComputedStyle(el).display === 'none')")
            nav = page.locator(".topbar__nav a").evaluate_all("els => els.map(el => el.getAttribute('href'))")
            assert nav == ["#start", "#templates", "#library", "#palette", "#guide"], nav
        run("三层阅读顺序与导航：快速开始 → DEMO 巡览 → 组件库", order_test)

        def catalog_test() -> None:
            assert page.locator("section[data-cat]").count() == 9
            assert page.locator(".catalog__group").count() == 8
            assert page.locator(".catalog__item").count() == CATALOG_ITEMS
            assert page.locator("#catalogCount").inner_text() == f"{CATALOG_ITEMS} 个目录条目"
            assert page.locator(".hero__metric [data-ticker='77']").count() == 1
            groups = page.locator(".catalog__group").evaluate_all("els => els.map(el => [el.dataset.group, el.querySelectorAll('.catalog__item').length])")
            assert sum(count for _, count in groups) == CATALOG_ITEMS and all(count for _, count in groups), groups
            assert page.locator("#catalogPreview .component-block").count() == 1 and portal.current() == "button"
            # 目录条目标题统一为“组件名 + 中文用途”，不保留纯文案式标题。
            titles = page.locator(".catalog__item span").evaluate_all("els => els.map(el => el.textContent)")
            assert titles[0] == "Button 按钮", titles[:3]
            assert any(title.startswith("按钮体系 Button") for title in titles) and any(title.startswith("Micro Tiles") for title in titles), titles
        run("77 个目录条目 / 八组分类 / 默认打开 Button", catalog_test)

        def share_test() -> None:
            page.locator('.catalog__item[data-slug="data-grid"]').click()
            assert portal.current() == "data-grid" and page.locator("#catalogPreview #demoGrid").is_visible()
            assert "component=data-grid" in page.url
            page.reload(wait_until="domcontentloaded", timeout=60000)
            page.wait_for_function("document.documentElement.getAttribute('data-catalog-ready') === 'true'")
            page.wait_for_timeout(300)
            assert portal.current() == "data-grid" and page.locator("#catalogPreview #demoGrid").is_visible()
            portal.load("?cat=form")
            assert portal.current() == "input" and page.locator("#catalogPreview #demoTask").is_visible(), "旧分类链接未映射到表单组首项"
            portal.load("?component=modal")
            assert portal.current() == "modal" and page.locator("#catalogPreview #openModal").is_visible()
            page.locator('.catalog__item[data-slug="toast"]').click()
            page.go_back()
            page.wait_for_function("document.querySelector('.catalog__item[aria-current=\"true\"]').dataset.slug === 'modal'")
            assert page.locator("#catalogPreview #openModal").is_visible()
            page.go_forward()
            page.wait_for_function("document.querySelector('.catalog__item[aria-current=\"true\"]').dataset.slug === 'toast'")
            assert "component=toast" in page.url
            portal.load()
            page.wait_for_timeout(1000)
        run("目录切换 / URL 分享 / 刷新恢复 / 旧链接兼容 / 前进后退", share_test)

        def split_test() -> None:
            preview = page.locator("#catalogPreview")
            portal.open_item("input")
            assert preview.locator(".dg-field:visible").count() == 3 and preview.locator("#demoTask").is_visible()
            portal.open_item("select")
            assert preview.locator(".dg-field:visible").count() == 1 and preview.locator("#demoSelect").is_visible() and not preview.locator("#demoTask").is_visible()
            portal.open_item("textarea")
            assert preview.locator("#demoArea").is_visible() and not preview.locator("#demoSelect").is_visible()
            portal.open_item("switch")
            assert preview.locator(".demo-row:visible").count() == 1 and preview.locator(".demo-row:visible .demo-label").text_content().strip() == "switch"
            portal.open_item("modal")
            assert preview.locator(".demo-row > .dg-btn:visible").count() == 1 and preview.locator("#openModal").is_visible()
            portal.open_item("notification")
            assert preview.locator("#notifyDemo").is_visible() and not preview.locator("#openModal").is_visible()
            portal.open_item("tooltip")
            assert preview.locator(".dg-tooltip").is_visible() and not preview.locator("#demoSegmented").is_visible()
            portal.open_item("tag")
            assert preview.locator(".demo-row:visible").count() == 1 and preview.locator(".demo-row:visible .dg-label, .demo-row:visible .demo-label").count() >= 1, "拆分后未恢复同块内的其他控件"
            assert preview.locator(".component-block, .element-card, .micro-launch__grid").count() == 1
        run("混合演示按条目拆分（Input/Select/Textarea/Switch/Overlay/Tooltip）", split_test)

        def search_keyboard_test() -> None:
            search = page.locator("#catalogSearch")
            search.fill("表格")
            shown = page.locator(".catalog__item:visible").count()
            assert shown >= 2 and page.locator("#catalogCount").inner_text() == f"{shown} / {CATALOG_ITEMS} 个条目"
            assert page.locator(".catalog__group:visible").evaluate_all("els => els.every(el => el.querySelector('.catalog__item:not([hidden])'))")
            search.fill("zzz-not-found")
            assert page.locator(".catalog__item:visible").count() == 0 and page.locator(".catalog__empty").is_visible()
            search.fill("")
            assert page.locator(".catalog__item:visible").count() == CATALOG_ITEMS
            search.press("ArrowDown")
            assert page.evaluate("document.activeElement.dataset.slug") == "button"
            page.keyboard.press("ArrowDown")
            assert page.evaluate("document.activeElement.dataset.slug") == "tag"
            page.keyboard.press("End")
            assert page.evaluate("document.activeElement.dataset.slug") == "portal-cards"
            page.keyboard.press("Enter")
            assert portal.current() == page.evaluate("document.activeElement.dataset.slug")
            page.locator("#catalogNext").click()
            assert page.locator("#catalogPosition").inner_text().startswith("01 /")
        run("目录搜索 / 空态 / 方向键与首尾键导航", search_keyboard_test)

        def panel_test() -> None:
            portal.open_item("data-grid")
            page.locator("#catalogCodeTab").click()
            assert page.locator("#catalogCode").is_visible() and not page.locator("#catalogPreview").is_visible()
            code = page.locator("#catalogCodeText").inner_text()
            assert len(code) > 500 and 'id="demoGrid"' in code, len(code)
            page.locator("#catalogCodeTab").press("ArrowRight")
            assert page.locator("#catalogApi").is_visible() and page.locator("#catalogApiTab").get_attribute("aria-selected") == "true"
            assert "DataGrid" in page.locator("#catalogApiTitle").inner_text()
            page.locator("#catalogCopy").click()
            page.wait_for_function("document.querySelector('#catalogCopy').textContent === '已复制'")
            page.wait_for_function("document.querySelector('#catalogCopy').textContent !== '已复制'", timeout=4000)
            page.locator("#catalogPreviewTab").click()
            assert page.locator("#catalogPreview #demoGrid").is_visible()
        run("代码 / 说明面板 / 键盘切换标签 / 复制演示代码", panel_test)

        def tour_test() -> None:
            page.locator("#templates").scroll_into_view_if_needed()
            page.wait_for_timeout(200)
            portal.pause_tour()
            assert page.locator("#demoTourPlay").get_attribute("aria-pressed") == "false"
            assert page.locator("#demoTourPlay").inner_text() == "播放巡览"
            assert page.locator("[data-template-tab]").count() == 4
            assert page.locator("#templateOverview").is_hidden() and page.locator("[data-template-card]:visible").count() == 0
            page.locator('[data-template-tab="portal"]').click()
            assert page.locator("#demoTourStatus").inner_text() == "机器智能门户 · 01 / 04"
            page.locator("#demoTourNext").click()
            assert page.locator("#demoTourStatus").inner_text() == "算力控制台 · 02 / 04"
            assert page.locator('#templateShowcase [data-template-page="console"]').is_visible()
            page.locator("#demoTourPrevious").click()
            page.locator("#demoTourPrevious").click()
            assert page.locator("#demoTourStatus").inner_text() == "模型产品平台 · 04 / 04"
            page.locator("#demoTourNext").click()
            assert page.locator("#demoTourStatus").inner_text() == "机器智能门户 · 01 / 04"
            assert page.locator("#demoTourTags button").count() == 3
            page.locator("#demoTourTags button").first.click()
            page.wait_for_timeout(500)
            assert portal.current() == "button" and "component=button" in page.url
            assert page.locator("#catalogItemTitle").evaluate("el => document.activeElement === el")
        run("DEMO 巡览：暂停 / 前后循环 / 组件回链直达目录", tour_test)

        def theme_test() -> None:
            before = page.locator("html").get_attribute("data-theme")
            page.locator("#themeToggle").click()
            page.wait_for_function("before => document.documentElement.getAttribute('data-theme') !== before", arg=before)
            assert page.locator("html").evaluate("el => el.style.getPropertyValue('--dg-theme-x')") != ""
            dark = page.locator(".catalog__sidebar").evaluate("el => getComputedStyle(el).backgroundColor")
            page.locator("#themeToggle").click()
            page.wait_for_function("before => document.documentElement.getAttribute('data-theme') === before", arg=before)
            light = page.locator(".catalog__sidebar").evaluate("el => getComputedStyle(el).backgroundColor")
            assert dark != light, "目录侧栏未随主题切换"
        run("明暗主题切换（含目录工作台）", theme_test)

        def premium_interaction_test() -> None:
            assert page.locator("#scrollProgress").count() == 1
            page.evaluate("window.scrollTo(0, document.documentElement.scrollHeight / 2)")
            page.wait_for_timeout(160)
            transform = page.locator("#scrollProgress").evaluate("el => getComputedStyle(el).transform")
            assert transform != "none" and transform != "matrix(0, 0, 0, 0, 0, 0)"
            ambient_scroll = page.locator("html").evaluate("el => el.style.getPropertyValue('--dg-ambient-scroll')")
            assert ambient_scroll.endswith("px") and float(ambient_scroll[:-2]) < 0
            page.evaluate("window.scrollTo(0,0)")
            page.mouse.move(180, 220)
            page.wait_for_timeout(100)
            pointer_transform = page.locator(".ambient-scene__pointer").evaluate("el => getComputedStyle(el).transform")
            assert pointer_transform != "none" and page.locator("html").evaluate("el => el.style.getPropertyValue('--dg-pointer-x')").endswith("px")
            page.locator("#installCopy").click()
            page.wait_for_function("document.querySelector('#installCopy').textContent.includes('已复制')")
            assert "已复制" in page.locator("#installCopy").inner_text()
            page.wait_for_function("document.querySelector('#terraGlobeCanvas')?.dataset.ready === 'true'")
            initial = page.evaluate("window.DiguaTerra.getState()")
            assert initial["renderer"] == "layered-webgl" and initial["textureSamples"] >= 500000
            assert initial["landTexels"] > 100000 and 20000 < initial["cloudTexels"] < 200000
            assert initial["surfacePixels"] > 50000
            assert all(initial[key] for key in ("terrainNormalMap", "independentClouds", "cloudShadows", "atmosphericRim"))
            palette = page.evaluate("""() => {
                const c = document.querySelector('#terraGlobeCanvas');
                const gl = c.getContext('webgl');
                const data = new Uint8Array(c.width * c.height * 4);
                gl.readPixels(0, 0, c.width, c.height, gl.RGBA, gl.UNSIGNED_BYTE, data);
                let opaque = 0, bright = 0, orange = 0, sand = 0, dark = 0, sum = 0, sum2 = 0;
                const bins = new Set();
                for (let p = 0; p < data.length; p += 4) {
                    const r = data[p], g = data[p + 1], b = data[p + 2], a = data[p + 3];
                    if (a <= 220) continue;
                    opaque += 1;
                    const luma = .2126 * r + .7152 * g + .0722 * b;
                    sum += luma; sum2 += luma * luma;
                    if (r > 235 && g > 205 && b > 165) bright += 1;
                    if (r > g * 1.15 && g > b * 1.12 && r > 105) orange += 1;
                    if (r > 175 && g > 125 && b > 85 && r > g && g >= b) sand += 1;
                    if (r < 70 && g < 55 && b < 48) dark += 1;
                    bins.add(`${r >> 4},${g >> 4},${b >> 4}`);
                }
                const mean = sum / Math.max(1, opaque);
                return {opaque, bright, orange, sand, dark, colorBins: bins.size,
                    lumaStd: Math.sqrt(Math.max(0, sum2 / Math.max(1, opaque) - mean * mean)),
                    glError: gl.getError()};
            }""")
            assert palette["opaque"] > 50000 and palette["bright"] > 1000, f"云与地表高光不足：{palette}"
            assert palette["orange"] > 30000 and palette["sand"] > 40000, f"暖色地表层次不足：{palette}"
            assert palette["colorBins"] > 120 and palette["lumaStd"] > 24, f"材质色彩或明暗过于平坦：{palette}"
            assert palette["dark"] / palette["opaque"] < 0.04, f"星球暗部退回近黑材质：{palette}"
            assert palette["glError"] == 0, f"WebGL 读取或绘制错误：{palette}"
            page.wait_for_timeout(350)
            rotating = page.evaluate("window.DiguaTerra.getState()")
            assert rotating["rotation"] != initial["rotation"], "星球未自动旋转"
            page.locator("#terraGlobeToggle").click()
            page.wait_for_timeout(200)
            paused = page.evaluate("window.DiguaTerra.getState()")
            assert paused["paused"] is True and page.locator("#terraGlobeToggle").get_attribute("aria-pressed") == "true"
            page.wait_for_timeout(250)
            stable = page.evaluate("window.DiguaTerra.getState()")
            assert stable["frames"] == paused["frames"] and stable["rotation"] == paused["rotation"], "暂停后仍在绘制或旋转"
            page.locator("#terraGlobe").scroll_into_view_if_needed()
            page.wait_for_timeout(100)
            box = page.locator("#terraGlobeCanvas").bounding_box()
            assert box
            x, y = box["x"] + box["width"] * 0.55, box["y"] + box["height"] * 0.48
            page.mouse.move(x, y)
            page.mouse.down()
            page.mouse.move(x + 100, y + 22, steps=8)
            page.mouse.up()
            dragged = page.evaluate("window.DiguaTerra.getState()")
            assert abs(dragged["rotation"] - stable["rotation"]) > 0.5 and dragged["tilt"] != stable["tilt"], "拖拽未改变星球角度"
            canvas = page.locator("#terraGlobeCanvas")
            canvas.focus()
            page.keyboard.press("Home")
            home = page.evaluate("window.DiguaTerra.getState()")
            assert abs(home["rotation"] + 0.44) < 0.001 and abs(home["tilt"] - 0.27) < 0.001
            page.keyboard.press("ArrowRight")
            page.keyboard.press("ArrowUp")
            keyboard = page.evaluate("window.DiguaTerra.getState()")
            assert keyboard["rotation"] > home["rotation"] and keyboard["tilt"] < home["tilt"]
            page.keyboard.press("Space")
            assert page.evaluate("window.DiguaTerra.getState()")["paused"] is False
        run("阅读进度 / 安装复制 / 分层地形云与大气星球、自转、暂停、拖拽与键盘", premium_interaction_test)

        def tactile_copy_test() -> None:
            button = page.locator('[data-copy="quickNpm"]')
            button.scroll_into_view_if_needed()
            box = button.bounding_box()
            assert box
            page.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
            page.mouse.down()
            assert button.evaluate("el => getComputedStyle(el).transform") != "none"
            page.mouse.up()
            page.wait_for_function("document.querySelector('[data-copy=quickNpm]').classList.contains('is-copied')")
            assert button.locator("use").get_attribute("href") == "#i-check"
            assert "已复制" in button.inner_text()
            page.wait_for_function("!document.querySelector('[data-copy=quickNpm]').classList.contains('is-copied')", timeout=4000)
            assert "复制安装命令" in button.inner_text()
        run("按钮按压位移 / 复制成功图标 / 状态恢复", tactile_copy_test)

        def micro_status_test() -> None:
            portal.open_item("micro-status")
            preview = page.locator("#catalogPreview")
            assert preview.locator(".micro-tile").count() == 6 and preview.locator(".micro-tile:visible").count() == 6
            page.wait_for_function("document.querySelector('#catalogPreview [data-ticker]').textContent === '128'")
            assert preview.locator(".micro-pulse > i").first.evaluate("el => getComputedStyle(el).animationName") != "none"
            switch = page.locator("#microAutoScale")
            switch.click()
            assert switch.get_attribute("aria-checked") == "false"
            assert "已暂停" in page.locator("#microAutoScaleStatus").inner_text()
            switch.click()
            assert switch.get_attribute("aria-checked") == "true"
            page.locator("#microDeploy").click()
            assert page.locator("#microDeploy").get_attribute("data-state") == "loading"
            page.wait_for_function("document.querySelector('#microDeploy').getAttribute('data-state') === 'success'")
            assert "部署完成" in page.locator("#microDeployLabel").inner_text()
            assert page.locator("#microDeploy").get_attribute("aria-disabled") is None
            page.locator("#microDeploy").click()
            assert page.locator("#microDeploy").get_attribute("data-state") == "idle"
        run("Micro Tiles 六组状态微动效 / Ticker / 开关 / 部署状态机", micro_status_test)

        def interface_elements_test() -> None:
            preview = page.locator("#catalogPreview")
            slugs = ["button-lab", "precision-slider", "segmented-control", "node-stepper", "choice-chips", "skeleton",
                     "toast-card", "pagination-compact", "status-badge", "glass-player", "tooltip-copy", "orbit-replay"]
            for slug in slugs:
                portal.open_item(slug)
                assert preview.locator(".element-card").count() == 1 and preview.locator(".element-card").is_visible(), slug
            portal.open_item("button-lab")
            page.locator("#elementAction").click()
            page.wait_for_function("document.querySelector('#elementAction').dataset.state === 'success'")
            assert page.locator("#elementActionLabel").inner_text() == "运行成功"
            portal.open_item("precision-slider")
            page.locator("#elementRange").evaluate("el => { el.value = 72; el.dispatchEvent(new Event('input', {bubbles:true})); }")
            assert page.locator("#elementRangeValue").inner_text() == "72"
            assert "72%" in page.locator("#elementRange").get_attribute("aria-valuetext")
            portal.open_item("segmented-control")
            page.locator('[data-element-segment="训练"]').click()
            assert page.locator("#elementSegmentValue").inner_text() == "训练视图"
            portal.open_item("node-stepper")
            page.locator("#elementStepUp").click()
            assert page.locator("#elementStepValue").inner_text() == "33"
            page.locator("#elementStepDown").click()
            assert page.locator("#elementStepValue").inner_text() == "32"
            portal.open_item("choice-chips")
            page.locator('[data-element-choice]').nth(1).click()
            assert "3 项" in page.locator("#elementChoiceCount").inner_text()
            portal.open_item("skeleton")
            page.locator("#elementSkeletonToggle").click()
            assert page.locator("#elementSkeleton").get_attribute("aria-busy") == "true"
            page.locator("#elementSkeletonToggle").click()
            assert page.locator("#elementSkeleton").get_attribute("aria-busy") == "false"
            portal.open_item("toast-card")
            page.locator("#elementToastClose").click()
            assert "is-visible" not in page.locator("#elementToast").get_attribute("class")
            page.locator("#elementToastReplay").click()
            assert "is-visible" in page.locator("#elementToast").get_attribute("class")
            portal.open_item("pagination-compact")
            page.locator('[data-element-page="2"]').click()
            assert "第 2 页" in page.locator("#elementPageLabel").inner_text()
            page.locator("#elementPageNext").click()
            assert page.locator("#elementPageNext").is_disabled()
            portal.open_item("status-badge")
            page.locator("#elementStatusRun").click()
            page.wait_for_function("document.querySelector('#elementHealthBadge').dataset.state === 'success'")
            assert page.locator("#elementHealthBadge").inner_text() == "运行正常"
            portal.open_item("glass-player")
            page.locator("#elementPlay").click()
            assert page.locator("#elementGlassCard").get_attribute("data-playing") == "false"
            assert "已暂停" in page.locator("#elementPlayStatus").inner_text()
            page.locator("#elementPlay").click()
            portal.open_item("tooltip-copy")
            page.locator("#elementCopy").click()
            page.wait_for_function("document.querySelector('#elementCopy').classList.contains('is-copied')")
            assert "已复制" in page.locator("#elementCopyStatus").inner_text()
            portal.open_item("orbit-replay")
            page.locator("#elementOrbitReplay").click()
            assert "重播" in page.locator("#elementOrbitStatus").inner_text()
        run("12 组界面元素逐个打开 / 滑动 / 选择 / 加载 / 玻璃 / 反馈", interface_elements_test)

        def template_integrity_test() -> None:
            portal.pause_tour()
            assert page.locator(".template-overview__scale").count() == 4
            assert page.locator(".template-overview__scale[inert][aria-hidden='true']").count() == 4
            assert page.locator(".template-overview__scale [id]").count() == 0
            assert page.locator("#templateOverview [data-template-page='console']").count() == 1
            ids = page.evaluate("[...document.querySelectorAll('[id]')].map(e => e.id)")
            assert len(ids) == len(set(ids)), "页面存在重复 ID"
        run("模板只读克隆去 ID / 全页无重复 ID", template_integrity_test)

        def template_showcase_test() -> None:
            page.locator('[data-template-tab="console"]').click()
            assert page.locator('#templateShowcase [data-template-page="console"]').is_visible()
            page.locator('#templateShowcase [data-console-nav="训练任务"]').click()
            assert page.locator("#consoleTemplateTitle").inner_text() == "训练任务"
            page.locator('[data-template-tab="profile"]').click()
            assert page.locator('#templateShowcase [data-template-page="profile"]').is_visible()
            profile = page.locator('#templateShowcase [data-template-page="profile"]')
            assert profile.locator(".profile-card h3").inner_text() == "地瓜"
            assert "digua@d-robotics.cc" in profile.inner_text()
            assert profile.locator('input[aria-label="显示名称"]').input_value() == "地瓜"
            assert "王伟东" not in page.locator("#templateShowcase").inner_text()
            assert "wangweidong" not in page.locator("#templateShowcase").inner_text().lower()
            profile_switch = page.locator('#templateShowcase [data-template-page="profile"] .dg-switch').first
            checked = profile_switch.get_attribute("aria-checked")
            profile_switch.click()
            assert profile_switch.get_attribute("aria-checked") != checked
            page.locator('[data-template-tab="platform"]').click()
            page.locator('#templateShowcase [data-platform-filter="control"]').click()
            assert page.locator("#templateShowcase [data-algorithm]:visible").count() == 1
            page.locator("#platformSearch").fill("not-found")
            assert page.locator("#platformEmpty").is_visible()
            page.locator("#platformSearch").fill("")
            page.locator('#templateShowcase [data-platform-filter="all"]').click()
            page.locator('[data-viewport-set="mobile"]').click()
            assert page.locator("#templateShowcase").get_attribute("data-viewport") == "mobile"
            for name in ("portal", "console", "profile", "platform"):
                page.locator(f'[data-template-tab="{name}"]').click()
                page.wait_for_timeout(120)
                metrics = page.locator("#templateCanvas").evaluate("el => ({client: el.clientWidth, scroll: el.scrollWidth})")
                assert metrics["scroll"] <= metrics["client"] + 1, f"{name} 移动模板横向溢出：{metrics}"
            page.locator("#templateFullscreen").click()
            assert page.locator("#templateShowcase").evaluate("el => el.classList.contains('is-fullscreen')")
            page.keyboard.press("Escape")
            assert not page.locator("#templateShowcase").evaluate("el => el.classList.contains('is-fullscreen')")
            page.locator('[data-viewport-set="desktop"]').click()
            page.locator('[data-template-tab="portal"]').click()
        run("四套模板 / 移动视口 / 全屏 / 过滤", template_showcase_test)

        def command_palette_test() -> None:
            page.locator("#componentSearchButton").click()
            assert page.locator("#componentPalette").is_visible()
            assert f"{CATALOG_ITEMS + 4} 个可检索示例" in page.locator("#commandResultCount").inner_text()
            page.locator("#componentSearchInput").fill("DataGrid")
            assert page.locator("#componentResults .command-result").count() > 0
            page.locator("#componentSearchInput").press("Enter")
            page.wait_for_timeout(200)
            assert not page.locator("#componentPalette").is_visible()
            assert portal.current() == "data-grid" and page.locator("#catalogPreview #demoGrid").is_visible()
            assert "component=data-grid" in page.url
            assert page.locator("#catalogItemTitle").evaluate("el => document.activeElement === el")
            page.keyboard.press("Control+k")
            page.locator("#componentSearchInput").fill("个人中心")
            page.locator("#componentSearchInput").press("Enter")
            page.wait_for_timeout(120)
            assert page.locator('#templateShowcase [data-template-page="profile"]').is_visible()
            page.locator("#componentSearchButton").click()
            page.locator("#componentSearchInput").fill("节点步进器")
            page.locator("#componentSearchInput").press("Enter")
            page.wait_for_timeout(200)
            assert portal.current() == "node-stepper"
            assert page.locator("#catalogPreview .element-card").count() == 1 and page.locator("#elementStepUp").is_visible()
            page.locator("#componentSearchButton").click()
            page.locator("#componentSearchInput").fill("毛玻璃配方")
            page.locator("#componentSearchInput").press("Enter")
            page.wait_for_timeout(200)
            assert portal.current() == "glass-token" and page.locator("#catalogPreview .dg-glass-token").is_visible()
        run("全局搜索直达目录条目 / 键盘定位 / 模板检索", command_palette_test)

        def accessibility_test() -> None:
            page.add_script_tag(path=str(ROOT / "node_modules/axe-core/axe.min.js"))

            def assert_axe(context: str) -> None:
                result = page.evaluate("""async (selector) => await axe.run(document.querySelector(selector), {
                    runOnly: {type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa']}
                })""", context)
                blocking = [v for v in result["violations"] if v["impact"] in ("serious", "critical")]
                details = [{
                    "id": violation["id"],
                    "nodes": [{
                        "target": node["target"],
                        "html": node["html"],
                        "failure": node["failureSummary"],
                    } for node in violation["nodes"]],
                } for violation in blocking]
                assert not blocking, f"{context} axe 违规：{details}"

            page.emulate_media(reduced_motion="reduce")
            try:
                page.evaluate("window.scrollTo(0,0)")
                page.wait_for_timeout(700)
                assert_axe(".hero")
                page.locator("#start").scroll_into_view_if_needed()
                page.wait_for_timeout(300)
                assert_axe("#start")
                page.locator("#templates").scroll_into_view_if_needed()
                page.wait_for_timeout(300)
                assert_axe("#templates")
                for slug in ("button", "form", "data-grid", "modal", "micro-status", "node-stepper", "glass-dock", "login"):
                    portal.open_item(slug)
                    page.wait_for_timeout(150)
                    assert_axe("#library")
                page.locator("#templateShowcase").scroll_into_view_if_needed()
                page.wait_for_timeout(700)
                for template_name in ("portal", "console", "profile", "platform"):
                    page.locator(f'[data-template-tab="{template_name}"]').click()
                    page.wait_for_timeout(500)
                    assert_axe("#templateShowcase")
            finally:
                page.emulate_media(reduced_motion="no-preference")
            page.mouse.move(5, 5)
        run("首屏 / 快速开始 / DEMO 巡览 / 目录工作台（8 个条目）与四套模板 axe 审计", accessibility_test)

        def table_flip_test() -> None:
            portal.open_item("table")
            page.locator("#sortUsage").click()
            assert page.locator("#demoTable tbody tr").first.locator("td").first.inner_text() == "node-a01"
            assert page.locator("#demoTable tbody tr.dg-flip-row").count() > 0
            page.wait_for_timeout(420)
        run("表格排序 FLIP 连续重排", table_flip_test)

        def form_test() -> None:
            portal.open_item("form")
            page.locator("#demoForm button[type=submit]").click()
            assert page.locator("#formNameErr").is_visible()
            page.locator("#formName").fill("yolo-world-v4")
            page.locator("#formMail").fill("digua@d-robotics.cc")
            page.locator("#demoForm button[type=submit]").click()
            assert not page.locator("#formNameErr").is_visible()
            page.locator('.dg-number__btn[data-step="1"]').click()
            assert page.locator("#formEpoch").input_value() == "101"
        run("Form 校验与 InputNumber", form_test)

        def password_otp_test() -> None:
            portal.open_item("password")
            page.locator("#pwdEye").click()
            assert page.locator("#demoPwd").get_attribute("type") == "text"
            portal.open_item("otp")
            inputs = page.locator("#demoOtp input")
            for i in range(6):
                inputs.nth(i).fill(str(i + 1))
            assert [inputs.nth(i).input_value() for i in range(6)] == ["1", "2", "3", "4", "5", "6"]
        run("Password 与 OTP", password_otp_test)

        def select_test() -> None:
            portal.open_item("select")
            page.locator("#demoSelect .dg-select__trigger").click()
            page.locator("#demoSelect .dg-select__option").filter(has_text="RDK S100").click()
            assert "RDK S100" in page.locator("#demoSelect .dg-select__value").inner_text()
            portal.open_item("cascader")
            page.locator("#cascCluster .dg-select__trigger").click()
            page.locator("#cascCluster .dg-select__option").filter(has_text="X5").click()
            assert page.locator("#cascNode .dg-select__value").inner_text() == "node-b01"
            page.locator("#cascNode .dg-select__trigger").click()
            page.locator("#cascNode .dg-select__option").filter(has_text="node-b02").click()
            assert page.locator("#cascNode .dg-select__value").inner_text() == "node-b02"
        run("Select 与动态 Cascader", select_test)

        def auto_date_rate_test() -> None:
            portal.open_item("autocomplete")
            page.locator("#autoInput").fill("keypoint")
            assert page.locator("#autoMenu .dg-auto__item").count() == 2
            page.locator("#autoMenu .dg-auto__item").first.click()
            assert page.locator("#autoInput").input_value() == "keypoint-v2"
            portal.open_item("date-picker")
            page.locator("#dateInput").click()
            page.locator('.dg-date__day[aria-label="2026-12-20"]').click()
            assert page.locator("#dateInput").input_value() == "2026-12-20"
            portal.open_item("rate")
            page.locator('.dg-rate__star[aria-label="5 星"]').click()
            assert page.locator("#rateValue").inner_text() == "5 / 5"
        run("AutoComplete / DatePicker / Rate", auto_date_rate_test)

        def upload_test() -> None:
            portal.open_item("upload")
            with tempfile.NamedTemporaryFile(suffix=".zip") as tmp:
                tmp.write(b"digua")
                tmp.flush()
                page.locator("#uploadInput").set_input_files(tmp.name)
                assert Path(tmp.name).name in page.locator("#demoUpload strong").inner_text()
        run("Upload 文件反馈", upload_test)

        def navigation_test() -> None:
            portal.open_item("dropdown")
            page.locator("#dropdownTrigger").click()
            page.locator(".dg-dropdown__item").filter(has_text="克隆任务").click()
            assert not page.locator("#demoDropdown").evaluate("el => el.classList.contains('dg-dropdown--open')")
            portal.open_item("sidebar")
            page.locator("#sidebarToggle").click()
            assert page.locator("#demoSidebar").evaluate("el => el.classList.contains('dg-sidebar--collapsed')")
            portal.open_item("steps")
            page.locator("#demoSteps .dg-steps__item").nth(3).click()
            assert page.locator("#demoSteps .dg-steps__item").nth(3).get_attribute("data-state") == "current"
        run("Dropdown / Sidebar / Steps", navigation_test)

        def grid_test() -> None:
            portal.open_item("data-grid")
            page.locator("#gridSearch").fill("no-such-node")
            assert page.locator("#gridEmpty").is_visible()
            page.locator("#gridSearch").fill("")
            assert not page.locator("#gridEmpty").is_visible()
            page.locator("#gridCheckAll").evaluate("el => el.click()")
            assert "已选择 4 项" in page.locator("#gridSelection").inner_text()
            page.locator("#gridExport").click()
            page.locator("#gridSort").click()
            assert page.locator("#gridBody tr").first.get_attribute("data-usage") == "92"
        run("DataGrid 过滤 / 选择 / 排序 / 导出", grid_test)

        def feedback_test() -> None:
            portal.open_item("popconfirm")
            page.locator("#popTrigger").click()
            assert page.locator(".dg-popconfirm__panel").is_visible()
            page.locator("#popCancel").click()
            portal.open_item("notification")
            page.locator("#notifyDemo").click()
            assert page.locator("#notifyStack .dg-notify").count() == 1
            portal.open_item("modal")
            page.locator("#openModal").click()
            assert page.locator("#modalOverlay").evaluate("el => el.classList.contains('dg-overlay--open')")
            page.keyboard.press("Escape")
            portal.open_item("drawer")
            page.locator("#openDrawer").click()
            assert page.locator("#drawerOverlay").evaluate("el => el.classList.contains('dg-overlay--open')")
            page.keyboard.press("Escape")
            portal.open_item("alert")
            assert page.locator("#catalogPreview .dg-alert:visible").count() >= 3
        run("Popconfirm / Notification / Modal / Drawer / Alert", feedback_test)

        def portal_cards_test() -> None:
            portal.open_item("portal-cards")
            page.locator("#portalNext").click()
            page.wait_for_timeout(700)
            assert page.locator("#portalTitle").inner_text() == "调度，让每份算力就位"
            assert page.locator(".dg-portal-card.is-active").get_attribute("data-portal") == "1"
            page.locator("#demoPortal").focus()
            page.keyboard.press("ArrowRight")
            page.wait_for_timeout(700)
            assert page.locator(".dg-portal-card.is-active").get_attribute("data-portal") == "2"
        run("Portal Cards 按钮与键盘切换", portal_cards_test)

        def shared_test() -> None:
            portal.open_item("shared-element")
            page.locator("#sharedTrigger").click()
            page.locator("#sharedDetail").wait_for(state="visible", timeout=3000)
            page.locator("#sharedTrigger").wait_for(state="hidden", timeout=3000)
            assert page.locator("#sharedTrigger").get_attribute("aria-expanded") == "true"
            page.keyboard.press("Escape")
            page.locator("#sharedTrigger").wait_for(state="visible", timeout=3000)
        run("Shared Element 展开与 Escape 返回", shared_test)

        def island_test() -> None:
            portal.open_item("dynamic-island")
            page.locator("#islandTrigger").click()
            page.wait_for_function("document.querySelector('#dynamicIsland').classList.contains('is-open')", timeout=3000)
            page.locator("#islandDetail").wait_for(state="visible", timeout=3000)
            page.keyboard.press("Escape")
            page.locator("#islandDetail").wait_for(state="hidden", timeout=3000)
        run("Dynamic Island 形变与状态切换", island_test)

        def story_test() -> None:
            portal.open_item("scroll-story")
            page.locator('[data-story-jump="1"]').click()
            page.wait_for_timeout(700)
            assert page.locator('[data-story-jump="1"]').get_attribute("aria-current") == "step"
            page.locator('[data-story-jump="2"]').click()
            page.wait_for_timeout(700)
            assert page.locator('[data-story-jump="2"]').get_attribute("aria-current") == "step"
            progress = page.locator("#storyProgress").evaluate("el => el.style.transform")
            assert "1" in progress
        run("Scroll Story 章节与进度同步", story_test)

        def search_test() -> None:
            portal.open_item("expandable-search")
            page.locator("#searchExpand").click()
            assert page.locator("#searchInput").evaluate("el => document.activeElement === el")
            page.locator("#searchInput").fill("RDK")
            assert page.locator("[data-search-item]:visible").count() == 1
            page.locator("#searchInput").fill("not-found")
            assert page.locator("#searchEmpty").is_visible()
            page.keyboard.press("Escape")
            assert not page.locator("#searchResults").is_visible()
            assert page.locator("#searchInput").input_value() == ""
        run("Expandable Search 展开 / 过滤 / 收回", search_test)

        def text_motion_test() -> None:
            portal.open_item("text-scramble")
            page.locator("#scrambleReplay").click()
            page.wait_for_timeout(900)
            assert page.locator("#scrambleText").inner_text() == "机器智能，有序进化。"
            portal.open_item("typewriter")
            page.locator("#typewriterReplay").click()
            page.wait_for_timeout(1600)
            assert page.locator("#typewriterText").inner_text() == "模型已部署，机器人开始理解真实世界。"
        run("Text Scramble 与 Typewriter 收敛", text_motion_test)

        def lens_test() -> None:
            portal.open_item("scene-lens")
            assert page.locator(".dg-lens-brand use").get_attribute("href") == "#dg-brand-mark"
            assert page.locator("#dg-compute-lab").count() == 1
            assert page.locator("#dg-robot-lab").count() == 0
            assert "地瓜机器人" in page.locator(".dg-lens-brand").inner_text()
            page.locator("#lensRange").evaluate("el => { el.value='50'; el.dispatchEvent(new Event('input',{bubbles:true})); }")
            assert page.locator("#lensValue").inner_text() == "50"
            assert page.locator("#lensZone").inner_text().startswith("02")
            zoom_width = page.locator("#lensZoom").evaluate("el => el.getBoundingClientRect().width")
            viewport_width = page.locator("#lensViewport").evaluate("el => el.getBoundingClientRect().width")
            assert abs(zoom_width - viewport_width * 1.35) < 1
            page.locator('[data-lens-set="100"]').click()
            assert page.locator("#lensValue").inner_text() == "100"
            assert page.locator("#lensZone").inner_text().startswith("03")
            assert page.locator("#lensSceneIndex").inner_text() == "SCENE 03 / 03"
            circle_right = page.locator("#lensCircle").evaluate("el => el.getBoundingClientRect().right")
            viewport_right = page.locator("#lensViewport").evaluate("el => el.getBoundingClientRect().right")
            assert circle_right <= viewport_right + 1
            page.locator("#lensRange").focus()
            page.keyboard.press("Home")
            circle_left = page.locator("#lensCircle").evaluate("el => el.getBoundingClientRect().left")
            viewport_left = page.locator("#lensViewport").evaluate("el => el.getBoundingClientRect().left")
            assert circle_left >= viewport_left - 1
            page.keyboard.press("ArrowRight")
            assert page.locator("#lensValue").inner_text() == "1"
            box = page.locator("#lensRange").bounding_box()
            assert box
            page.mouse.move(box["x"] + box["width"] * .5, box["y"] + box["height"] / 2)
            page.mouse.down()
            page.mouse.move(box["x"] + box["width"] * .78, box["y"] + box["height"] / 2, steps=8)
            page.mouse.up()
            assert int(page.locator("#lensValue").inner_text()) > 65
            page.locator('[data-lens-set="50"]').click()
        run("Scene Lens 拖动 / 键盘 / 放大对齐", lens_test)

        def glass_layout_test() -> None:
            for width in (1440, 375):
                page.set_viewport_size({"width": width, "height": 900})
                portal.open_item("glass-token")
                card = page.locator("#catalogPreview .dg-glass-token")
                metrics = card.evaluate("el => ({client: el.clientHeight, scroll: el.scrollHeight, cw: el.clientWidth, sw: el.scrollWidth})")
                assert metrics["scroll"] <= metrics["client"] + 1 and metrics["sw"] <= metrics["cw"] + 1, f"{width}px Glass Token 内容溢出：{metrics}"
                card_box = card.bounding_box()
                last_bottom = card.locator(".type-row").last.evaluate("el => el.getBoundingClientRect().bottom")
                assert last_bottom <= card_box["y"] + card_box["height"] - 20, f"{width}px 最后一行越出卡片 padding"
            page.set_viewport_size({"width": 1440, "height": 1000})
        run("Glass Token 在目录预览内桌面 / 移动端无内容溢出", glass_layout_test)

        def download_test() -> None:
            with page.expect_download() as info:
                page.locator("#downloadPackage").click()
            download = info.value
            target = Path(tempfile.gettempdir()) / "digua-ui-e2e.zip"
            download.save_as(target)
            with zipfile.ZipFile(target) as bundle:
                assert bundle.testzip() is None
                assert "digua-ui/theme/diguaTheme.ts" in bundle.namelist()
                assert "digua-ui/tokens/tokens.json" in bundle.namelist()
                assert "digua-ui/package.json" in bundle.namelist()
                assert "digua-ui/src/index.ts" in bundle.namelist()
                assert "digua-ui/tests/accessibility.test.tsx" in bundle.namelist()
                assert "digua-ui/docs/components.md" in bundle.namelist()
                assert "digua-ui/.github/workflows/ci.yml" in bundle.namelist()
                assert "digua-ui/scripts/catalog.js" in bundle.namelist()
                assert "digua-ui/styles/catalog.css" in bundle.namelist()
                assert "digua-ui/scripts/globe.js" in bundle.namelist()
                assert "digua-ui/styles/globe.css" in bundle.namelist()
                assert f"digua-ui/release/digua-ui-{VERSION}.tgz" in bundle.namelist()
                with bundle.open(f"digua-ui/release/digua-ui-{VERSION}.tgz") as tarball:
                    with tarfile.open(fileobj=tarball, mode="r:gz") as npm_bundle:
                        npm_files = npm_bundle.getnames()
                        assert "package/lib/index.js" in npm_files
                        assert "package/lib/index.cjs" in npm_files
                        assert "package/lib/index.d.ts" in npm_files
                        assert "package/lib/index.css" in npm_files
        run("页面内完整工程 ZIP 下载", download_test)

        # 关键视觉截图：首屏、快速开始、DEMO 巡览、目录工作台（多个条目）与移动端。
        if page.locator("html").get_attribute("data-theme") == "dark":
            page.locator("#themeToggle").click()
        portal.pause_tour()
        page.evaluate("document.getElementById('toastStack').innerHTML='';document.getElementById('notifyStack').innerHTML='';window.scrollTo(0,0)")
        page.wait_for_timeout(400)
        page.screenshot(path=str(ARTIFACTS / "qa-desktop.png"), full_page=False)
        page.locator("#start").scroll_into_view_if_needed()
        page.wait_for_timeout(300)
        page.locator("#start").screenshot(path=str(ARTIFACTS / "qa-start.png"))
        page.locator("#templates").scroll_into_view_if_needed()
        page.locator('[data-template-tab="console"]').click()
        page.wait_for_timeout(350)
        page.locator("#templates").screenshot(path=str(ARTIFACTS / "qa-demo-tour.png"))
        for slug, name in (("button", "button"), ("form", "form"), ("data-grid", "data"), ("modal", "overlay"), ("micro-status", "micro"),
                           ("shared-element", "shared"), ("glass-token", "glass"), ("node-stepper", "stepper"), ("login", "login"), ("portal-cards", "portal")):
            portal.open_item(slug)
            page.wait_for_timeout(250)
            page.locator("#library").screenshot(path=str(ARTIFACTS / f"qa-catalog-{name}.png"))
        for template_name in ("portal", "console", "profile", "platform"):
            page.locator(f'[data-template-tab="{template_name}"]').click()
            page.locator("#templateShowcase").scroll_into_view_if_needed()
            page.wait_for_timeout(350)
            page.locator("#templateShowcase").screenshot(path=str(ARTIFACTS / f"qa-template-{template_name}.png"))
        page.locator("#themeToggle").click()
        page.evaluate("window.scrollTo(0,0)")
        page.wait_for_timeout(350)
        page.screenshot(path=str(ARTIFACTS / "qa-dark.png"), full_page=False)
        portal.open_item("data-grid")
        page.locator("#library").screenshot(path=str(ARTIFACTS / "qa-dark-catalog.png"))
        page.locator("#themeToggle").click()

        def responsive_test() -> None:
            for width in (1024, 768, 390, 375):
                page.set_viewport_size({"width": width, "height": 900})
                page.evaluate("window.scrollTo(0,0)")
                page.wait_for_timeout(250)
                overflow = page.evaluate("document.documentElement.scrollWidth > window.innerWidth + 1")
                assert not overflow, f"{width}px 横向溢出"
                rows = page.evaluate("new Set([...document.querySelectorAll('#heroTitle .char, #heroTitle .accent-char')].map(e => Math.round(e.getBoundingClientRect().top))).size")
                assert rows == 2, f"{width}px 首屏标题未保持两行"
                assert page.locator("#terraGlobeCanvas").evaluate("el => el.width > 0 && el.height > 0 && el.clientWidth > 0 && el.clientHeight > 0")
                if width == 390:
                    assert page.locator("#terraGlobeToggle").evaluate("el => el.getBoundingClientRect().height >= 44")
                    context_block = page.locator(".robotics-context")
                    assert context_block.evaluate("el => getComputedStyle(el).gridTemplateColumns.split(' ').length === 2")
                    fits = context_block.evaluate("el => { const outer=el.getBoundingClientRect(), mission=el.querySelector('.robotics-context__mission').getBoundingClientRect(); return Math.abs(mission.width-outer.width)<=2.1 && [...el.querySelectorAll(':scope > a')].every(a=>a.getBoundingClientRect().right<=outer.right+1); }")
                    assert fits, "390px 品牌使命或产品入口溢出"
            page.set_viewport_size({"width": 1440, "height": 1000})
        run("1024 / 768 / 390 / 375px 无页面横向溢出且首屏标题两行", responsive_test)

        def mobile_catalog_test() -> None:
            page.set_viewport_size({"width": 390, "height": 844})
            page.evaluate("document.querySelector('#library').scrollIntoView()")
            page.wait_for_timeout(250)
            assert page.locator("#catalogSidebar").is_hidden()
            toggle = page.locator("#catalogMobileToggle")
            assert toggle.inner_text() == "选择组件"
            toggle.click()
            assert page.locator("#catalogSidebar").is_visible() and toggle.get_attribute("aria-expanded") == "true"
            assert toggle.inner_text() == "收起目录"
            assert page.evaluate("Math.abs(document.querySelector('.catalog__item[aria-current=\"true\"]').getBoundingClientRect().top - document.querySelector('#catalogSidebar nav').getBoundingClientRect().top) < 220")
            page.screenshot(path=str(ARTIFACTS / "qa-catalog-mobile-open.png"))
            page.locator('.catalog__item[data-slug="drawer"]').click()
            page.wait_for_timeout(200)
            assert page.locator("#catalogSidebar").is_hidden() and toggle.get_attribute("aria-expanded") == "false"
            assert page.locator("#catalogPreview #openDrawer").is_visible() and "component=drawer" in page.url
            page.locator("#library").screenshot(path=str(ARTIFACTS / "qa-catalog-mobile.png"))
            page.locator("#catalogMobileToggle").click()
            page.locator("#catalogMobileClose").click()
            assert page.locator("#catalogSidebar").is_hidden()
            page.evaluate("window.scrollTo(0,0)")
            page.wait_for_timeout(250)
            page.screenshot(path=str(ARTIFACTS / "qa-mobile.png"), full_page=False)
            page.locator(".robotics-context").scroll_into_view_if_needed()
            page.wait_for_timeout(250)
            page.locator(".robotics-context").screenshot(path=str(ARTIFACTS / "qa-robotics-mobile.png"))
            page.set_viewport_size({"width": 1440, "height": 1000})
        run("390px 目录默认收起 / 展开定位当前项 / 选择后自动收起", mobile_catalog_test)

        def reduced_motion_test() -> None:
            page.emulate_media(reduced_motion="reduce")
            portal.load("?component=micro-status")
            page.wait_for_timeout(500)
            assert page.locator("#demoTourPlay").get_attribute("aria-pressed") == "false", "减少动态偏好下不应自动巡览"
            page.wait_for_function("document.querySelector('#terraGlobeCanvas')?.dataset.ready === 'true'")
            page.wait_for_timeout(250)
            terra_initial = page.evaluate("window.DiguaTerra.getState()")
            assert terra_initial["paused"] is True, "减少动态偏好下星球不应自动旋转"
            page.wait_for_timeout(300)
            terra_stable = page.evaluate("window.DiguaTerra.getState()")
            assert terra_stable["frames"] == terra_initial["frames"] and terra_stable["rotation"] == terra_initial["rotation"]
            page.locator("#terraGlobeCanvas").focus()
            page.keyboard.press("ArrowRight")
            assert page.evaluate("window.DiguaTerra.getState()")["rotation"] != terra_initial["rotation"], "减少动态偏好下仍应允许手动旋转"
            assert page.locator(".dg-island__pulse i").evaluate("el => getComputedStyle(el).animationName") == "none"
            assert page.locator(".dg-lens__circle").evaluate("el => getComputedStyle(el,'::before').animationName") == "none"
            assert page.locator(".micro-pulse > i").first.evaluate("el => getComputedStyle(el).animationName") == "none"
            assert page.locator(".micro-wave > i").first.evaluate("el => getComputedStyle(el).animationName") == "none"
            assert page.locator(".micro-progress__value").evaluate("el => getComputedStyle(el).animationName") == "none"
            assert page.locator(".reveal").first.evaluate("el => getComputedStyle(el).opacity") == "1"
            page.locator("#microDeploy").click()
            page.wait_for_function("document.querySelector('#microDeploy').getAttribute('data-state') === 'success'")
            portal.open_item("orbit-replay")
            assert page.locator(".element-player__wave i").first.evaluate("el => getComputedStyle(el).animationName") == "none"
            assert page.locator(".element-orbit > i").evaluate("el => getComputedStyle(el).animationName") == "none"
            page.locator("#elementOrbitReplay").click()
            assert "静态帧" in page.locator("#elementOrbitStatus").inner_text()
            portal.open_item("text-scramble")
            page.locator("#scrambleReplay").click()
            assert page.locator("#scrambleText").inner_text() == "机器智能，有序进化。"
            portal.open_item("typewriter")
            page.locator("#typewriterReplay").click()
            assert page.locator("#typewriterText").inner_text() == "模型已部署，机器人开始理解真实世界。"
            page.emulate_media(reduced_motion="no-preference")
        run("reduced-motion 动效降级（含巡览与星球默认手动）", reduced_motion_test)

        run("无未捕获 JavaScript 异常", lambda: not page_errors or (_ for _ in ()).throw(AssertionError("; ".join(page_errors[:3]))))
        # 外部字体/CDN 网络错误单独列出，不与代码异常混淆。
        relevant_console = [x for x in console_errors if "Failed to load resource" not in x]
        run("无应用控制台错误", lambda: not relevant_console or (_ for _ in ()).throw(AssertionError("; ".join(relevant_console[:3]))))
        if console_errors:
            record("外部资源控制台信息", True, f"{len(console_errors)} 条资源加载信息已隔离")
        browser.close()

    failed = [x for x in results if not x[1]]
    print(f"\nRESULT: {len(results) - len(failed)}/{len(results)} PASS")
    if failed:
        for name, _, detail in failed:
            print(f"  FAILED {name} · {detail}")
        raise SystemExit(1)


if __name__ == "__main__":
    main()

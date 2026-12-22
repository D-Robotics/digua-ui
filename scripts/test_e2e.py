#!/usr/bin/env python3
"""Digua UI 发布物浏览器验收；需 Python Playwright 与本地静态服务。

门户按三层组织：快速开始 → 完整作品 → 组件目录工作台。
组件交互用例先打开对应目录条目（window.DiguaCatalog.select），再操作真实示例。
"""
from __future__ import annotations

import os
from pathlib import Path
import tarfile
import tempfile
import zipfile

from PIL import Image
from playwright.sync_api import Page, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
BASE_URL = os.environ.get("DIGUA_TEST_URL", "http://127.0.0.1:8931/dist/digua-ui.html")
ARTIFACTS = ROOT / "dist"
VERSION = "1.9.0"
CATALOG_ITEMS = 115
KINETIC_ITEMS = 30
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
            "npm install digua-ui antd react react-dom" in page.locator("#codeQuickNpm").inner_text() and
            page.locator('a[href="https://github.com/D-Robotics/digua-ui"]').count() >= 2 and
            "DiguaProvider" in page.locator("#codeQuickTsx").inner_text() and
            "digua-ui/styles.css" in page.locator("#codeQuickTsx").inner_text()
        ) or (_ for _ in ()).throw(AssertionError("正式包接入信息不完整")))

        def order_test() -> None:
            order = page.evaluate("""['start','templates','library','palette','tokens'].map(id => {
                const el = document.getElementById(id);
                return el ? Math.round(el.getBoundingClientRect().top + scrollY) : null;
            })""")
            assert all(order) and order == sorted(order), f"章节顺序不符：{order}"
            assert order[0] < 1800, f"快速开始出现过晚：{order[0]}px"
            assert page.locator("#motionPrelude, #elements, #featured").evaluate_all("els => els.every(el => getComputedStyle(el).display === 'none')")
            nav = page.locator(".topbar__nav a").evaluate_all("els => els.map(el => el.getAttribute('href'))")
            assert nav == ["#start", "#templates", "#library", "#palette", "https://github.com/D-Robotics/digua-ui"], nav
        run("三层阅读顺序与导航：快速开始 → 完整作品 → 组件库", order_test)

        def removed_features_test() -> None:
            assert page.locator("#musicDock, #musicToggle, #musicPanel, #musicFrame, #guide, #downloadPackage, #diguaPackage").count() == 0
            assert page.locator("audio, video, iframe").count() == 0
            assert "知我" not in page.locator("body").inner_text()
            assert "BV1T5MXzAEkr" not in page.content()
            guide = page.locator('.topbar__nav a[href="https://github.com/D-Robotics/digua-ui"]')
            assert guide.count() == 1 and guide.get_attribute("target") == "_blank"
            assert "noreferrer" in (guide.get_attribute("rel") or "")
            assert page.locator('a[href="#guide"]').count() == 0
        run("旧《知我》与页内详细指南完整移除 / GitHub 指南直达", removed_features_test)

        def catalog_test() -> None:
            assert page.locator("section[data-cat]").count() == 9
            assert page.locator(".catalog__group").count() == 8
            assert page.locator(".catalog__item").count() == CATALOG_ITEMS
            assert page.locator("#catalogCount").inner_text() == f"{CATALOG_ITEMS} 个目录条目"
            groups = page.locator(".catalog__group").evaluate_all("els => els.map(el => [el.dataset.group, el.querySelectorAll('.catalog__item').length])")
            assert sum(count for _, count in groups) == CATALOG_ITEMS and all(count for _, count in groups), groups
            assert page.locator("#catalogPreview .component-block").count() == 1 and portal.current() == "button"
            liquid_move = page.evaluate("""() => {
                const lens = document.querySelector('#catalogSidebar .dg-liquid-selection');
                const selected = document.querySelector('.catalog__item[aria-current="true"]');
                const before = lens.style.getPropertyValue('--dg-liquid-y');
                const initialBox = lens.getBoundingClientRect();
                const selectedBox = selected.getBoundingClientRect();
                const initialAligned = Math.abs(initialBox.left - selectedBox.left) < 1 && Math.abs(initialBox.top - selectedBox.top) < 1;
                document.querySelector('.catalog__item[data-slug="tag"]').click();
                return {
                    initialAligned,
                    before,
                    after: lens.style.getPropertyValue('--dg-liquid-y'),
                    animations: lens.getAnimations().length,
                    current: document.querySelector('.catalog__item[aria-current="true"]').dataset.slug,
                    backdrop: getComputedStyle(lens).backdropFilter
                };
            }""")
            assert liquid_move["initialAligned"], f"目录液态透镜未对齐当前项：{liquid_move}"
            assert liquid_move["before"] != liquid_move["after"] and liquid_move["current"] == "tag", liquid_move
            assert liquid_move["animations"] > 0 and liquid_move["backdrop"] != "none", liquid_move
            # 目录条目标题统一为“组件名 + 中文用途”，不保留纯文案式标题。
            titles = page.locator(".catalog__item span").evaluate_all("els => els.map(el => el.textContent)")
            assert titles[0] == "Button 按钮", titles[:3]
            assert any(title.startswith("按钮体系 Button") for title in titles) and any(title.startswith("Micro Tiles") for title in titles), titles
            kinetic_slugs = page.evaluate("window.DiguaKinetics.items.map(item => item.slug)")
            assert len(kinetic_slugs) == KINETIC_ITEMS and len(set(kinetic_slugs)) == KINETIC_ITEMS
            assert all(page.locator(f'.catalog__item[data-slug="{slug}"]').count() == 1 for slug in kinetic_slugs)
            assert page.locator("#kineticSource .kinetic-component").count() == KINETIC_ITEMS
            assert page.locator("#catalogPreview .kinetic-component").count() == 0
        run(f"{CATALOG_ITEMS} 个目录条目 / 八组分类 / 30 个原创新交互 / 默认打开 Button", catalog_test)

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
        run("混合示例按条目拆分（Input/Select/Textarea/Switch/Overlay/Tooltip）", split_test)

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
            assert page.locator("#catalogCodeText").evaluate("el => el.tagName === 'CODE' && el.parentElement.tagName === 'PRE'")
            page.locator("#catalogCodeTab").press("ArrowRight")
            assert page.locator("#catalogApi").is_visible() and page.locator("#catalogApiTab").get_attribute("aria-selected") == "true"
            assert "DataGrid" in page.locator("#catalogApiTitle").inner_text()

            portal.open_item("ripple-pad")
            page.locator("#catalogCodeTab").click()
            ripple_code = page.locator("#catalogCodeText").inner_text()
            assert len(ripple_code.splitlines()) >= 10 and "\n  <" in ripple_code, ripple_code
            assert 'class="kinetic-ripple-pad"' in ripple_code and 'type="button"' in ripple_code
            assert page.locator("#catalogCodeText .catalog-code__tag").count() >= 4
            assert page.locator("#catalogCodeText .catalog-code__attr").count() >= 2
            assert page.locator("#catalogCodeText .catalog-code__value").count() >= 2
            assert page.locator("#catalogCode pre").evaluate("el => getComputedStyle(el).whiteSpace === 'pre' && el.scrollWidth >= el.clientWidth")
            page.locator("#catalogCopy").click()
            page.wait_for_function("document.querySelector('#catalogCopy').textContent === '已复制'")
            copied = page.evaluate("navigator.clipboard.readText()")
            assert copied == ripple_code and 'catalog-code__tag' not in copied

            portal.open_item("button")
            page.locator("#catalogCodeTab").click()
            page.evaluate("""() => {
                const block = document.querySelector('#catalogPreview .component-block');
                const fixture = document.createElement('div');
                fixture.id = 'codeFormatFixture';
                fixture.innerHTML = '<!--format-check--><span data-note="R&amp;D">A &amp; B</span><input type="checkbox" checked disabled>';
                block.appendChild(fixture);
                document.querySelector('#catalogCodeTab').click();
            }""")
            fixture_code = page.locator("#catalogCodeText").inner_text()
            assert "<!--format-check-->" in fixture_code
            assert 'data-note="R&amp;D"' in fixture_code and "A &amp; B" in fixture_code
            assert "&amp;amp;" not in fixture_code
            assert 'checked=""' in fixture_code and 'disabled=""' in fixture_code
            assert page.locator("#catalogCodeText .catalog-code__comment").count() == 1
            page.locator("#catalogCopy").click()
            page.wait_for_function("document.querySelector('#catalogCopy').textContent === '已复制'")
            assert page.evaluate("navigator.clipboard.readText()") == fixture_code
            page.evaluate("""() => {
                document.querySelector('#codeFormatFixture').remove();
                document.querySelector('#catalogCodeTab').click();
            }""")
            page.locator("#catalogPreviewTab").click()
            assert page.locator("#catalogPreview #loadingDemo").is_visible()
        run("多行代码 / 高亮 / 注释 / 布尔属性 / 实体 / 干净复制 / 键盘标签", panel_test)

        def showcase_launch_test() -> None:
            page.locator("#templates").scroll_into_view_if_needed()
            page.wait_for_timeout(200)
            visible_text = page.locator("body").inner_text()
            assert "DEMO" not in visible_text.upper() and "演示" not in visible_text
            assert page.locator('#start [data-copy="quickNpm"]').count() == 1
            assert page.locator("#start .quick-launch__steps .copy-btn").count() == 1
            assert page.locator("#copyAiPrimary").count() == 1, "AI 接入区应保留独立主复制动作"
            assert page.locator("#demoTourPlay, #demoTourNext, #demoTourPrevious, #demoTourTags, #demoTourStatus").count() == 0
            assert page.locator("[data-template-tab]").count() == 6
            assert page.locator("#templateOverview").is_hidden() and page.locator("[data-template-card]:visible").count() == 0
            assert page.locator("#templates .section__title").inner_text() == "六种产品形态，一套设计语言。"
            assert page.locator("#templateCaption").inner_text().startswith("01 / DISCOVER")
            template_lens = page.locator("#templateShowcase .template-tabs .dg-liquid-selection")
            assert template_lens.count() == 1 and "is-ready" in template_lens.get_attribute("class")
            template_lens_before = template_lens.evaluate("el => el.style.getPropertyValue('--dg-liquid-x')")
            page.locator('[data-template-tab="console"]').click()
            console = page.locator('#templateShowcase [data-template-page="console"]')
            assert console.is_visible() and page.locator("#templateCaption").inner_text().startswith("02 / OPERATE")
            assert console.evaluate("el => el.getAnimations().length > 0"), "作品切换缺少连续进入过渡"
            page.wait_for_timeout(700)
            template_liquid = page.evaluate("""() => {
                const lens = document.querySelector('#templateShowcase .template-tabs .dg-liquid-selection');
                const tab = document.querySelector('[data-template-tab="console"]');
                const a = lens.getBoundingClientRect(), b = tab.getBoundingClientRect();
                return {x:lens.style.getPropertyValue('--dg-liquid-x'), aligned:Math.abs(a.left-b.left)<1 && Math.abs(a.top-b.top)<1};
            }""")
            assert template_liquid["x"] != template_lens_before and template_liquid["aligned"], f"作品液态透镜未跟随选择：{template_liquid}"
            tabs = page.locator("[data-template-tab]")
            assert tabs.evaluate_all("""els => els.every(el => {
                const panel = document.getElementById(el.getAttribute('aria-controls'));
                return el.id && panel && panel.getAttribute('aria-labelledby') === el.id &&
                    el.tabIndex === (el.getAttribute('aria-selected') === 'true' ? 0 : -1);
            })""")
            page.locator('[data-template-tab="console"]').focus()
            page.keyboard.press("End")
            assert page.locator('#templateShowcase [data-template-page="afterglow"]').is_visible()
            assert page.evaluate("document.activeElement.dataset.templateTab") == "afterglow"
            page.keyboard.press("Home")
            assert page.locator('#templateShowcase [data-template-page="portal"]').is_visible()
            page.keyboard.press("ArrowLeft")
            assert page.locator('#templateShowcase [data-template-page="afterglow"]').is_visible()
            page.keyboard.press("ArrowRight")
            assert page.locator('#templateShowcase [data-template-page="portal"]').is_visible()
            page.wait_for_timeout(8500)
            assert page.locator("#templateShowcase").get_attribute("data-active-template") == "portal", "作品区仍在自动切换"
        run("完整作品：无自动巡览 / 六套选项卡 / 键盘与 ARIA / 连续过渡 / 发布会文案", showcase_launch_test)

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
            portal.load()
            hero = page.locator(".hero")
            assert hero.locator(":scope > h1").count() == 1 and hero.locator(":scope > *").count() == 1
            assert page.locator(".hero__copy, .hero__preview, .hero__sub, .hero__actions, .hero__metrics, .hero__scroll, .terra-globe").count() == 0
            assert page.locator(".hero canvas").count() == 0 and page.evaluate("typeof window.DiguaTerra") == "undefined"
            chars = page.locator("#heroTitle .char")
            assert chars.count() == 13 and page.locator("#heroTitle .accent-char").count() == 4
            assert page.locator("#heroTitle").get_attribute("aria-label") == "一套组件，从安装到完整作品"
            delays = chars.evaluate_all("els => els.map(el => el.style.getPropertyValue('--char-delay'))")
            assert delays == [f"{index * 42}ms" for index in range(13)], delays
            assert chars.first.evaluate("el => getComputedStyle(el).animationName") == "dg-hero-char-in"
            page.wait_for_timeout(1700)
            assert chars.evaluate_all("""els => els.every(el => {
                const style = getComputedStyle(el);
                return style.opacity === '1' && (style.transform === 'none' || style.transform === 'matrix(1, 0, 0, 1, 0, 0)');
            })"""), "逐字动画结束后仍有字符未稳定"
            rows = chars.evaluate_all("els => new Set(els.map(el => Math.round(el.getBoundingClientRect().top))).size")
            assert rows == 1, f"桌面首屏标题未保持单行：{rows} 行"
        run("阅读进度 / 安装复制 / 全宽单行逐字跳入与回弹首屏", premium_interaction_test)

        def tactile_copy_test() -> None:
            button = page.locator('[data-copy="quickNpm"]')
            button.scroll_into_view_if_needed()
            box = button.bounding_box()
            assert box
            page.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
            page.mouse.down()
            page.wait_for_function("""() => {
                const button = document.querySelector('[data-copy="quickNpm"]');
                return button.matches(':active') && getComputedStyle(button).transform !== 'none';
            }""", timeout=1000)
            press_state = button.evaluate("el => ({active: el.matches(':active'), transform: getComputedStyle(el).transform})")
            assert press_state["active"] and press_state["transform"] != "none", f"按压态未生效：{press_state}"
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

        def open_kinetic(slug: str):
            portal.open_item(slug)
            stage = page.locator(f"#catalogPreview [data-kinetic='{slug}'] .kinetic-stage")
            assert stage.count() == 1 and stage.is_visible(), f"{slug} 未进入真实目录预览"
            return stage

        def kinetic_feedback_general_test() -> None:
            stage = open_kinetic("merge-drops")
            toggle = stage.locator(".kinetic-action")
            toggle.click()
            assert toggle.get_attribute("aria-pressed") == "false" and "is-paused" in stage.get_attribute("class")
            assert "继续融合" in toggle.inner_text()
            toggle.click()
            assert toggle.get_attribute("aria-pressed") == "true"

            stage = open_kinetic("tide-progress")
            stage.locator("input").evaluate("el => { el.value='82'; el.dispatchEvent(new Event('input',{bubbles:true})); }")
            assert stage.locator(".kinetic-tide output").inner_text() == "82%"
            assert stage.locator(".kinetic-tide").evaluate("el => el.style.getPropertyValue('--kinetic-value')") == "82%"

            stage = open_kinetic("dot-revolve")
            toggle = stage.locator(".kinetic-action")
            toggle.click()
            assert toggle.get_attribute("aria-pressed") == "false" and "is-paused" in stage.get_attribute("class")

            stage = open_kinetic("blocks-scale")
            stage.locator(".kinetic-action").click()
            assert "is-replaying" in stage.get_attribute("class")
            assert "已重播" in page.locator("#catalogPreview [data-kinetic-status]").text_content()

            stage = open_kinetic("download-ring")
            download = stage.locator(".kinetic-download")
            download.click()
            page.wait_for_function("document.querySelector('#catalogPreview .kinetic-download').classList.contains('is-complete')")
            assert download.locator("output").inner_text() == "100%" and download.locator("strong").inner_text() == "已就绪"
            assert download.get_attribute("aria-label") == "重新下载"

            stage = open_kinetic("squash-play")
            play = stage.locator(".kinetic-play")
            play.click()
            assert play.get_attribute("aria-pressed") == "false" and play.get_attribute("aria-label") == "播放波形"
            assert "is-paused" in stage.get_attribute("class")

            stage = open_kinetic("ripple-pad")
            stage.locator(".kinetic-ripple-pad").click()
            assert stage.locator(".kinetic-ripple").count() == 1
            assert "涟漪已扩散" in page.locator("#catalogPreview [data-kinetic-status]").text_content()

            stage = open_kinetic("bookmark-pop")
            bookmark = stage.locator(".kinetic-bookmark")
            bookmark.click()
            assert bookmark.get_attribute("aria-pressed") == "true" and bookmark.locator("span").inner_text() == "已收藏"
            assert bookmark.get_attribute("aria-label") == "取消收藏当前作品"

            stage = open_kinetic("jelly-button")
            jelly = stage.locator(".kinetic-jelly")
            jelly.click()
            jelly.click()
            assert stage.locator(".kinetic-jelly__count").inner_text() == "2 次触发"
        run("新增交互 1/3：9 个反馈与通用组件的真实状态和指针操作", kinetic_feedback_general_test)

        def kinetic_form_test() -> None:
            stage = open_kinetic("swipe-confirm")
            slider = stage.locator("input[type=range]")
            slider.focus()
            page.keyboard.press("End")
            assert stage.locator(".kinetic-swipe").get_attribute("data-confirmed") == "true"
            assert stage.locator("output").inner_text() == "确认完成" and slider.input_value() == "100"

            stage = open_kinetic("rocker-switch")
            rocker = stage.locator(".kinetic-rocker")
            rocker.click()
            assert rocker.get_attribute("aria-checked") == "true" and rocker.locator("output").inner_text() == "已开启"

            stage = open_kinetic("stretch-toggle")
            stretch = stage.locator(".kinetic-stretch")
            stretch.click()
            assert stretch.get_attribute("aria-checked") == "false" and stretch.locator("output").inner_text() == "已关闭"

            stage = open_kinetic("checklist-flow")
            checks = stage.locator("input[type=checkbox]")
            for index in range(checks.count()):
                if not checks.nth(index).is_checked():
                    checks.nth(index).check()
            assert stage.locator("output").inner_text() == "3 / 3 已完成"
            assert "全部事项已完成" in page.locator("#catalogPreview [data-kinetic-status]").text_content()

            stage = open_kinetic("elastic-string")
            stage.locator("input").evaluate("el => { el.value='80'; el.dispatchEvent(new Event('input',{bubbles:true})); }")
            assert stage.locator("path").get_attribute("d") == "M20 70 Q160 150 300 70"

            stage = open_kinetic("scrub-wave")
            stage.locator("input").evaluate("el => { el.value='20'; el.dispatchEvent(new Event('input',{bubbles:true})); }")
            assert stage.locator(".kinetic-waveform i.is-active").count() == 20
            assert stage.locator("output").inner_text() == "00:20 / 00:30"
        run("新增交互 2/3：6 个表单组件的键盘、阈值、开关与计数", kinetic_form_test)

        def kinetic_data_motion_test() -> None:
            stage = open_kinetic("chart-crosshair")
            stage.locator("input").evaluate("el => { el.value='5'; el.dispatchEvent(new Event('input',{bubbles:true})); }")
            assert stage.locator("output").inner_text() == "周六 · 82 ms"
            assert stage.locator(".kinetic-chart__point").get_attribute("cx") == "280"

            for slug in ("gooey-tabs", "worm-dots"):
                stage = open_kinetic(slug)
                tabs = stage.locator("[role=tab]")
                assert tabs.count() == 3 and stage.locator("[role=tabpanel]").count() == 1
                tabs.first.focus()
                page.keyboard.press("ArrowRight")
                assert tabs.nth(1).get_attribute("aria-selected") == "true" and tabs.nth(1).get_attribute("tabindex") == "0"
                assert stage.locator(".kinetic-tabs__panel strong").inner_text() == "0.872"
                assert stage.locator("[role=tabpanel]").get_attribute("aria-labelledby") == tabs.nth(1).get_attribute("id")
                page.keyboard.press("End")
                assert tabs.nth(2).get_attribute("aria-selected") == "true"

            stage = open_kinetic("radial-menu")
            toggle = stage.locator(".kinetic-radial__toggle")
            assert stage.locator(".kinetic-radial__action").first.evaluate("el => getComputedStyle(el).visibility") == "hidden"
            toggle.click()
            assert toggle.get_attribute("aria-expanded") == "true"
            stage.locator(".kinetic-radial__action").first.click()
            assert stage.locator("output").inner_text() == "新建已就绪" and toggle.get_attribute("aria-expanded") == "false"
            assert toggle.evaluate("el => document.activeElement === el")

            stage = open_kinetic("contents-follow")
            stage.locator("nav button").nth(2).click()
            page.wait_for_timeout(650)
            assert stage.locator("nav button").nth(2).get_attribute("aria-current") == "true"

            stage = open_kinetic("magnet-grid")
            magnet = stage.locator(".kinetic-magnet")
            center_dot = magnet.locator("i").nth(24)
            before = center_dot.evaluate("el => el.style.transform")
            magnet.focus()
            page.keyboard.press("ArrowRight")
            after = center_dot.evaluate("el => el.style.transform")
            assert after and after != before and "translate" in after

            stage = open_kinetic("depth-stack")
            stage.locator(".kinetic-depth__next").click()
            assert stage.locator(".kinetic-depth article").nth(1).get_attribute("data-depth") == "0"
            assert "训练收敛已置于最前" in page.locator("#catalogPreview [data-kinetic-status]").text_content()

            stage = open_kinetic("snap-grid")
            stage.locator(".kinetic-snap__shuffle").click()
            assert stage.locator(".kinetic-snap i").count() == 9
            assert "九宫格已重新排列" in page.locator("#catalogPreview [data-kinetic-status]").text_content()

            stage = open_kinetic("rank-change")
            stage.locator(".kinetic-rank__next").click()
            first = stage.locator(".kinetic-rank article").first
            assert first.get_attribute("data-name") == "Beacon" and first.locator("output").inner_text() == "88"
            assert first.locator("span").inner_text() == "01"

            stage = open_kinetic("donut-drilldown")
            stage.locator(".kinetic-donut__legend button").nth(1).click()
            assert stage.locator(".kinetic-donut strong").inner_text() == "34%" and stage.locator(".kinetic-donut span").inner_text() == "推理"
            assert stage.locator("[data-segment='1']").evaluate("el => el.classList.contains('is-active')")

            stage = open_kinetic("contribution-map")
            assert stage.locator(".kinetic-heatmap i").count() == 35
            stage.locator("input").evaluate("el => { el.value='34'; el.dispatchEvent(new Event('input',{bubbles:true})); }")
            assert stage.locator(".kinetic-heatmap i.is-active").count() == 1
            assert stage.locator("output").inner_text() == "12 月 04 日 · 2 次提交"

            stage = open_kinetic("funnel-flow")
            stage.locator(".kinetic-funnel button").nth(2).click()
            assert stage.locator("output").inner_text() == "部署 · 31% 转化"
            assert stage.locator(".kinetic-funnel button[aria-pressed=true]").count() == 1

            stage = open_kinetic("fare-calendar")
            stage.locator(".kinetic-fares button").nth(1).click()
            assert stage.locator("output").inner_text() == "周二 · ¥420 · 已选择"
            assert stage.locator(".kinetic-fares button[aria-pressed=true]").count() == 1

            stage = open_kinetic("karaoke-lines")
            karaoke = stage.locator(".kinetic-karaoke__toggle")
            karaoke.click()
            assert karaoke.get_attribute("aria-pressed") == "false" and "is-paused" in stage.get_attribute("class")

            stage = open_kinetic("transcript-sync")
            transcript_toggle = stage.locator(".kinetic-transcript__toggle")
            if transcript_toggle.get_attribute("aria-pressed") == "true":
                transcript_toggle.click()
            assert transcript_toggle.get_attribute("aria-pressed") == "false"
            stage.locator(".kinetic-transcript__controls input").evaluate("el => { el.value='3'; el.dispatchEvent(new Event('input',{bubbles:true})); }")
            assert stage.locator("[data-word='3']").evaluate("el => el.classList.contains('is-active')")
            transcript_toggle.click()
            assert transcript_toggle.get_attribute("aria-pressed") == "true"
            transcript_toggle.click()
            assert transcript_toggle.get_attribute("aria-pressed") == "false"

            slugs = page.evaluate("window.DiguaKinetics.items.map(item => item.slug)")
            assert len(slugs) == KINETIC_ITEMS
            page.set_viewport_size({"width": 390, "height": 844})
            for slug in slugs:
                stage = open_kinetic(slug)
                small = stage.locator("button, input[type=range]").evaluate_all("""els => els.filter(el => {
                    const style = getComputedStyle(el), rect = el.getBoundingClientRect();
                    return style.display !== 'none' && style.visibility !== 'hidden' && rect.width > 0 && rect.height > 0 &&
                        (rect.width < 43.5 || rect.height < 43.5);
                }).map(el => ({className:el.className,width:el.getBoundingClientRect().width,height:el.getBoundingClientRect().height}))""")
                assert not small, f"{slug} 存在小于 44px 的触控目标：{small}"
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), f"{slug} 在 390px 造成横向溢出"
                if slug == "checklist-flow":
                    assert stage.locator("label").evaluate_all("els => els.every(el => el.getBoundingClientRect().height >= 43.5)")
            page.set_viewport_size({"width": 1440, "height": 1000})
        run("新增交互 3/3：15 个数据与动效组件 / 30 个组件移动触控与溢出", kinetic_data_motion_test)

        def template_integrity_test() -> None:
            assert page.locator(".template-overview__scale").count() == 6
            assert page.locator(".template-overview__scale[inert][aria-hidden='true']").count() == 6
            assert page.locator(".template-overview__scale [id]").count() == 0
            assert page.locator("#templateOverview [data-template-page='console']").count() == 1
            ids = page.evaluate("[...document.querySelectorAll('[id]')].map(e => e.id)")
            assert len(ids) == len(set(ids)), "页面存在重复 ID"
            expected_controls = {"portal": 0, "console": 6, "profile": 5, "platform": 4, "glass": 15}
            for name, count in expected_controls.items():
                template = page.locator(f'#templateShowcase [data-template-page="{name}"]')
                assert template.locator("button").count() == count, f"{name} 模板仍含占位操作"
        run("模板只读克隆去 ID / 全页无重复 ID / 占位按钮已移除", template_integrity_test)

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
            for name in ("portal", "console", "profile", "platform", "glass", "afterglow"):
                page.locator(f'[data-template-tab="{name}"]').click()
                page.wait_for_timeout(120)
                metrics = page.locator("#templateCanvas").evaluate("el => ({client: el.clientWidth, scroll: el.scrollWidth})")
                assert metrics["scroll"] <= metrics["client"] + 1, f"{name} 移动模板横向溢出：{metrics}"
                if name == "glass":
                    assert page.locator("#glassEffects").is_hidden()
                if name == "afterglow":
                    assert page.locator("#afterglowComponents").is_hidden()
                    assert page.locator("#afterglowStage").evaluate("el => el.palette === 'digua'")
            page.locator("#templateFullscreen").click()
            assert page.locator("#templateShowcase").evaluate("el => el.classList.contains('is-fullscreen')")
            page.keyboard.press("Escape")
            assert not page.locator("#templateShowcase").evaluate("el => el.classList.contains('is-fullscreen')")
            page.locator('[data-viewport-set="desktop"]').click()
            page.locator('[data-template-tab="portal"]').click()
            assert page.locator("#glassEffects").is_hidden()
        run("六套模板 / 移动视口 / 全屏 / 过滤 / 玻璃与浮光组件源节点始终隐藏", template_showcase_test)

        def glass_platform_test() -> None:
            page.locator('[data-template-tab="glass"]').click()
            glass = page.locator('#templateShowcase [data-template-page="glass"]')
            assert glass.is_visible() and page.locator("#glassEffects").is_hidden()
            assert page.locator("#templateShowcase").get_attribute("data-active-template") == "glass"
            nav = glass.locator("[data-glass-nav]")
            assert nav.count() == 11
            expected = {
                "accounts": "资产账户", "transactions": "交易记录", "payments": "付款管理",
                "direct-debits": "自动扣款", "recurring": "周期付款", "requests": "付款申请",
                "splits": "账单分账", "recipients": "收款人", "insights": "数据洞察", "settings": "平台设置",
            }
            for name, title in expected.items():
                glass.locator(f'[data-glass-nav="{name}"]').click()
                assert page.locator("#glassPageTitle").inner_text() == title
                assert glass.locator(f'[data-glass-nav="{name}"]').get_attribute("aria-current") == "page"
                assert glass.locator("[data-glass-nav][aria-current='page']").count() == 1
                assert page.locator("#glassDashboard").is_hidden() and page.locator("#glassModuleView").is_visible()
                assert page.locator("#glassModuleMetrics > div").count() == 3
                assert page.locator("#glassModuleRows [data-glass-module-row]").count() == 3
                assert page.locator("#templateUrl").inner_text().endswith(name)
            glass.locator('[data-glass-nav="recipients"]').click()
            page.locator("#glassSearch").fill("林一")
            assert page.locator("#glassModuleRows [data-glass-module-row]:visible").count() == 1
            page.locator("#glassSearch").fill("not-found")
            assert page.locator("#glassModuleRows [data-glass-module-row]:visible").count() == 0
            assert page.locator("#glassModuleEmpty").is_visible()
            glass.locator('[data-glass-nav="overview"]').click()
            assert page.locator("#glassDashboard").is_visible() and page.locator("#glassModuleView").is_hidden()
            page.locator("#glassSearch").fill("山屿")
            assert page.locator("#glassTransactionBody [data-glass-transaction]:visible").count() == 1
            page.locator("#glassSearch").fill("not-found")
            assert page.locator("#glassTransactionBody [data-glass-transaction]:visible").count() == 0
            assert page.locator("#glassSearchEmpty").is_visible()
            page.locator("#glassSearch").fill("")
            assert page.locator("#glassTransactionBody [data-glass-transaction]:visible").count() == 4
        run("玻璃资产平台：11 个模块 / 导航状态 / 双视图搜索与空态", glass_platform_test)

        def glass_overview_interaction_test() -> None:
            page.locator('[data-template-tab="glass"]').click()
            glass = page.locator('#templateShowcase [data-template-page="glass"]')
            privacy = page.locator("#glassPrivacy")
            privacy.click()
            assert privacy.get_attribute("aria-pressed") == "true" and privacy.inner_text() == "显示金额"
            assert glass.locator("[data-glass-money]").evaluate_all("els => els.every(el => el.textContent === '••••••')")
            privacy.click()
            assert privacy.get_attribute("aria-pressed") == "false"
            assert "¥248,680.42" in glass.locator(".glass-metric--primary [data-glass-money]").inner_text()
            original_path = page.locator("#glassChartLine").get_attribute("d")
            page.locator('#templateShowcase [data-glass-range="7D"]').click()
            assert page.locator('#templateShowcase [data-glass-range="7D"]').get_attribute("aria-pressed") == "true"
            assert page.locator("#glassChartChange").inner_text() == "近 7 天 +¥6,420.18"
            assert page.locator("#glassChartLine").get_attribute("d") != original_path
            assert page.locator("#glassChartAxis").inner_text().split() == ["12/14", "12/16", "12/18", "12/20"]
            page.locator('#templateShowcase [data-glass-range="1Y"]').click()
            assert "2026 Q4" in page.locator("#glassChartAxis").inner_text()
            assert "近 1 年" in page.locator("#templateShowcase .glass-chart").get_attribute("aria-label")
            page.locator('#templateShowcase [data-glass-range="30D"]').click()
            assert glass.locator("button").count() == 15
            assert glass.locator("#glassNoticeButton, #glassNotice, #glassNoticeRead, #glassTransferToggle, #glassTransferForm, [data-glass-open]").count() == 0
            assert glass.locator(".glass-topbar__actions > *").count() == 1
            assert glass.locator(".glass-heading__actions > button").count() == 1
            assert "资产趋势已切换为30D" in page.locator("#glassLiveStatus").inner_text()

            def themed_glass(theme: str) -> dict:
                if page.locator("html").get_attribute("data-theme") != theme:
                    page.locator("#themeToggle").click()
                    page.wait_for_function(
                        "theme => document.documentElement.getAttribute('data-theme') === theme", arg=theme
                    )
                return page.evaluate("""theme => {
                    const glass = document.querySelector('#templateShowcase [data-template-page="glass"]');
                    const panel = glass.querySelector('.glass-panel');
                    const resolve = value => {
                        const probe = document.createElement('span');
                        probe.style.color = value;
                        probe.style.position = 'absolute';
                        probe.style.visibility = 'hidden';
                        document.body.appendChild(probe);
                        const resolved = getComputedStyle(probe).color;
                        probe.remove();
                        return resolved;
                    };
                    return {
                        theme,
                        scheme: getComputedStyle(glass).colorScheme,
                        background: getComputedStyle(glass).backgroundColor,
                        expectedBackground: resolve('var(--dg-color-bg)'),
                        text: getComputedStyle(glass.querySelector('.glass-heading h3')).color,
                        expectedText: resolve('var(--dg-color-text-strong)'),
                        accent: getComputedStyle(glass.querySelector('.glass-chart__line')).stroke,
                        chartFill: getComputedStyle(glass.querySelector('.glass-chart__fill-start')).stopColor,
                        expectedPrimary: resolve('var(--dg-color-primary)'),
                        panelBackground: getComputedStyle(panel).backgroundImage,
                        panelFilter: getComputedStyle(panel).backdropFilter,
                    };
                }""", theme)

            original_theme = page.locator("html").get_attribute("data-theme")
            try:
                light = themed_glass("light")
                dark = themed_glass("dark")
                for snapshot, scheme in ((light, "light"), (dark, "dark")):
                    assert snapshot["theme"] == snapshot["scheme"] == scheme
                    assert snapshot["background"] == snapshot["expectedBackground"]
                    assert snapshot["text"] == snapshot["expectedText"]
                    assert snapshot["accent"] == snapshot["chartFill"] == snapshot["expectedPrimary"]
                    assert "blur" in snapshot["panelFilter"]
                assert light["background"] != dark["background"], "玻璃背景未随明暗主题变化"
                assert light["text"] != dark["text"], "玻璃文字未随明暗主题变化"
                assert light["panelBackground"] != dark["panelBackground"], "玻璃面板未随明暗主题变化"
            finally:
                if page.locator("html").get_attribute("data-theme") != original_theme:
                    page.locator("#themeToggle").click()
                    page.wait_for_function(
                        "theme => document.documentElement.getAttribute('data-theme') === theme", arg=original_theme
                    )
        run("玻璃总览：金额隐私 / 趋势 / 明暗主题 / 精简操作层级", glass_overview_interaction_test)

        def glass_material_timer_test() -> None:
            portal.open_item("glass-material-lab")
            assert page.locator("#catalogPreview > #glassMaterialLab").is_visible()
            assert page.locator("#glassEffects").is_hidden()
            for selector, value in (("#glassBlurRange", "30"), ("#glassOpacityRange", "72"), ("#glassLightRange", "81")):
                page.locator(selector).evaluate("(el, value) => { el.value = value; el.dispatchEvent(new Event('input', {bubbles:true})); }", value)
            assert page.locator("#glassBlurValue").inner_text() == "30 px"
            assert page.locator("#glassOpacityValue").inner_text() == "72%"
            assert page.locator("#glassLightValue").inner_text() == "81%"
            sample = page.locator("#glassMaterialSample")
            assert sample.evaluate("el => el.style.getPropertyValue('--glass-lab-blur')") == "30px"
            assert sample.evaluate("el => el.style.getPropertyValue('--glass-lab-alpha')") == "0.72"
            assert "30px" in sample.evaluate("el => getComputedStyle(el).backdropFilter")
            page.locator('[data-glass-tone="smoke"]').click()
            assert page.locator("#glassMaterialLab").get_attribute("data-tone") == "smoke"
            assert page.locator('[data-glass-tone="smoke"]').get_attribute("aria-pressed") == "true"
            assert "烟灰玻璃" in page.locator("#glassMaterialStatus").inner_text()
            portal.open_item("glass-focus-timer")
            assert page.locator("#catalogPreview > #glassFocusTimer").is_visible()
            timer_toggle = page.locator("#glassTimerToggle")
            timer_toggle.click()
            page.wait_for_timeout(1150)
            assert page.locator("#glassTimerValue").inner_text() != "05:00"
            assert float(page.locator("#glassTimerRing").evaluate("el => el.style.strokeDashoffset")) > 0
            timer_toggle.click()
            paused = page.locator("#glassTimerValue").inner_text()
            page.wait_for_timeout(1100)
            assert page.locator("#glassTimerValue").inner_text() == paused
            assert timer_toggle.inner_text() == "继续专注" and timer_toggle.get_attribute("aria-pressed") == "false"
            page.locator("#glassTimerReset").click()
            assert page.locator("#glassTimerValue").inner_text() == "05:00"
            assert page.locator("#glassTimerRing").evaluate("el => el.style.strokeDashoffset") == "0"
            assert "已重置" in page.locator("#glassTimerStatus").inner_text()

            original_theme = page.locator("html").get_attribute("data-theme")
            themed_cards: dict[tuple[str, str], dict] = {}
            try:
                for theme in ("light", "dark"):
                    if page.locator("html").get_attribute("data-theme") != theme:
                        page.locator("#themeToggle").click()
                        page.wait_for_function("theme => document.documentElement.getAttribute('data-theme') === theme", arg=theme)
                    for slug in ("glass-material-lab", "glass-focus-timer", "glass-refraction-card", "glass-toast-stack"):
                        portal.open_item(slug)
                        card = page.locator("#catalogPreview > .glass-effect-card")
                        assert card.count() == 1 and card.is_visible()
                        snapshot = card.evaluate(r"""el => ({
                            scheme: getComputedStyle(el).colorScheme,
                            text: getComputedStyle(el).color,
                            material: getComputedStyle(el).getPropertyValue('--glass-material-rgb').trim().replace(/\s+/g, ' ')
                        })""")
                        expected_material = "255 255 255" if theme == "light" else "28 28 30"
                        assert snapshot["scheme"] == theme and snapshot["material"] == expected_material, (slug, theme, snapshot)
                        themed_cards[(theme, slug)] = snapshot
                for slug in ("glass-material-lab", "glass-focus-timer", "glass-refraction-card", "glass-toast-stack"):
                    assert themed_cards[("light", slug)]["text"] != themed_cards[("dark", slug)]["text"], slug
            finally:
                if page.locator("html").get_attribute("data-theme") != original_theme:
                    page.locator("#themeToggle").click()
                    page.wait_for_function("theme => document.documentElement.getAttribute('data-theme') === theme", arg=original_theme)
            portal.open_item("glass-material-lab")
            cdp = context.new_cdp_session(page)
            cdp.send("Emulation.setEmulatedMedia", {"features": [{"name": "prefers-reduced-transparency", "value": "reduce"}]})
            page.wait_for_timeout(100)
            assert page.locator('#templateShowcase .glass-panel').first.evaluate("el => getComputedStyle(el).backdropFilter") == "none"
            assert sample.evaluate("""el => {
                const probe = document.createElement('span');
                probe.style.backgroundColor = 'var(--dg-color-elevated)';
                probe.style.position = 'absolute';
                probe.style.visibility = 'hidden';
                document.body.appendChild(probe);
                const matches = getComputedStyle(el).backgroundColor === getComputedStyle(probe).backgroundColor;
                probe.remove();
                return matches;
            }"""), "减少透明度降级未使用当前主题的 elevated 表面"
            assert page.locator(".dg-liquid-selection").evaluate_all("els => els.length === 2 && els.every(el => getComputedStyle(el).backdropFilter === 'none' && getComputedStyle(el).backgroundColor !== 'rgba(0, 0, 0, 0)')"), "液态透镜未按减少透明度偏好回退为实色表面"
            cdp.send("Emulation.setEmulatedMedia", {"features": [{"name": "prefers-reduced-transparency", "value": "no-preference"}]})
        run("目录内材质与计时 / 四组玻璃明暗主题 / 减少透明度降级", glass_material_timer_test)

        def glass_tilt_toast_test() -> None:
            portal.open_item("glass-refraction-card")
            assert page.locator("#catalogPreview > #glassRefractionCard").is_visible()
            assert page.locator("#glassEffects").is_hidden()
            card = page.locator("#glassTiltCard")
            card.scroll_into_view_if_needed()
            card.focus()
            page.keyboard.press("Enter")
            assert card.get_attribute("aria-pressed") == "true" and "is-revealed" in card.get_attribute("class")
            assert "卡片背面" in page.locator("#glassTiltStatus").inner_text()
            page.keyboard.press("Enter")
            assert card.get_attribute("aria-pressed") == "false"
            box = card.bounding_box()
            assert box
            page.mouse.move(box["x"] + box["width"] * .78, box["y"] + box["height"] * .28)
            page.wait_for_timeout(100)
            assert card.evaluate("el => el.style.getPropertyValue('--tilt-y')") not in ("", "0.00deg", "0deg")
            page.mouse.move(5, 5)
            portal.open_item("glass-toast-stack")
            assert page.locator("#catalogPreview > #glassToastStack").is_visible()
            push = page.locator("#glassToastPush")
            for _ in range(4):
                push.click()
            items = page.locator("#glassToastStage .glass-toast-item")
            assert items.count() == 3 and page.locator("#glassToastEmpty").is_hidden()
            assert "当前有 3 条通知" in page.locator("#glassToastStatus").inner_text()
            items.first.locator("button").click()
            assert page.locator("#glassToastStage .glass-toast-item").count() == 2
            while page.locator("#glassToastStage .glass-toast-item").count():
                page.locator("#glassToastStage .glass-toast-item button").first.click()
            assert page.locator("#glassToastEmpty").is_visible()
            assert "当前没有通知" in page.locator("#glassToastStatus").inner_text()
        run("目录内折光卡片指针与 Enter 翻面 / 通知三条上限与逐条关闭", glass_tilt_toast_test)

        def command_palette_test() -> None:
            page.locator("#componentSearchButton").click()
            assert page.locator("#componentPalette").is_visible()
            assert f"{CATALOG_ITEMS + 6} 个可检索示例" in page.locator("#commandResultCount").inner_text()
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
            page.keyboard.press("Control+k")
            page.locator("#componentSearchInput").fill("玻璃资产平台")
            page.locator("#componentSearchInput").press("Enter")
            page.wait_for_timeout(150)
            assert page.locator('#templateShowcase [data-template-page="glass"]').is_visible()
            assert page.locator("#glassEffects").is_hidden()
            page.keyboard.press("Control+k")
            page.locator("#componentSearchInput").fill("浮光联动展台")
            page.locator("#componentSearchInput").press("Enter")
            page.wait_for_timeout(150)
            assert page.locator('#templateShowcase [data-template-page="afterglow"]').is_visible()
            assert page.locator("#afterglowComponents").is_hidden()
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
                for slug in ("button", "form", "data-grid", "modal", "micro-status", "node-stepper", "glass-dock", "login",
                             "glass-material-lab", "glass-focus-timer", "glass-refraction-card", "glass-toast-stack",
                             "afterglow-player", "afterglow-motifs", "afterglow-clock", "afterglow-export",
                             "merge-drops", "swipe-confirm", "gooey-tabs", "radial-menu", "magnet-grid", "donut-drilldown", "transcript-sync"):
                    portal.open_item(slug)
                    page.wait_for_timeout(150)
                    assert_axe("#library")
                page.locator("#templateShowcase").scroll_into_view_if_needed()
                page.wait_for_timeout(700)
                for template_name in ("portal", "console", "profile", "platform", "glass", "afterglow"):
                    page.locator(f'[data-template-tab="{template_name}"]').click()
                    page.wait_for_timeout(500)
                    assert_axe("#templateShowcase")
            finally:
                page.emulate_media(reduced_motion="no-preference")
            page.mouse.move(5, 5)
        run("首屏 / 快速开始 / 完整作品 / 目录工作台（23 个条目）与六套模板 axe 审计", accessibility_test)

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
            scramble_expected = "机器智能，有序进化。"
            page.wait_for_function(
                "expected => document.querySelector('#scrambleText').textContent.trim() === expected",
                arg=scramble_expected,
                timeout=6000,
            )
            assert page.locator("#scrambleText").inner_text() == scramble_expected
            portal.open_item("typewriter")
            page.locator("#typewriterReplay").click()
            typewriter_expected = "模型已部署，机器人开始理解真实世界。"
            page.wait_for_function(
                "expected => document.querySelector('#typewriterText').textContent.trim() === expected",
                arg=typewriter_expected,
                timeout=10000,
            )
            assert page.locator("#typewriterText").inner_text() == typewriter_expected
        run("Text Scramble 与 Typewriter 收敛", text_motion_test)

        def lens_test() -> None:
            portal.open_item("scene-lens")
            assert page.locator(".dg-lens-brand use").get_attribute("href") == "#dg-brand-mark", "Scene Lens 品牌图形引用错误"
            assert page.locator("#dg-compute-lab").count() == 1, "算力场景 SVG 数量错误"
            assert page.locator("#dg-robot-lab").count() == 0, "旧机器人场景仍然存在"
            assert "地瓜机器人" in page.locator(".dg-lens-brand").inner_text(), "Scene Lens 品牌文字缺失"
            page.locator("#lensRange").evaluate("el => { el.value='50'; el.dispatchEvent(new Event('input',{bubbles:true})); }")
            assert page.locator("#lensValue").inner_text() == "50", "Range 输入未同步到 50"
            assert page.locator("#lensZone").inner_text().startswith("02"), f"50% 场景分区错误：{page.locator('#lensZone').inner_text()}"
            zoom_width = page.locator("#lensZoom").evaluate("el => el.getBoundingClientRect().width")
            scene_width = page.locator("#lensViewport .dg-lens__scene").evaluate("el => el.getBoundingClientRect().width")
            assert abs(zoom_width - scene_width * 1.35) < 1, f"放大倍率错误：zoom={zoom_width}, scene={scene_width}, expected={scene_width * 1.35}"
            page.locator('[data-lens-set="100"]').click()
            assert page.locator("#lensValue").inner_text() == "100", "100% 快捷定位未同步数值"
            assert page.locator("#lensZone").inner_text().startswith("03"), f"100% 场景分区错误：{page.locator('#lensZone').inner_text()}"
            assert page.locator("#lensSceneIndex").inner_text() == "SCENE 03 / 03", f"场景序号错误：{page.locator('#lensSceneIndex').inner_text()}"
            circle_right = page.locator("#lensCircle").evaluate("el => el.getBoundingClientRect().right")
            viewport_right = page.locator("#lensViewport").evaluate("el => el.getBoundingClientRect().right")
            assert circle_right <= viewport_right + 1, f"100% 镜头越过右边界：circle={circle_right}, viewport={viewport_right}"
            page.locator("#lensRange").focus()
            page.keyboard.press("Home")
            circle_left = page.locator("#lensCircle").evaluate("el => el.getBoundingClientRect().left")
            viewport_left = page.locator("#lensViewport").evaluate("el => el.getBoundingClientRect().left")
            assert circle_left >= viewport_left - 1, f"Home 后镜头越过左边界：circle={circle_left}, viewport={viewport_left}, value={page.locator('#lensValue').inner_text()}"
            page.keyboard.press("ArrowRight")
            assert page.locator("#lensValue").inner_text() == "1", f"ArrowRight 后数值错误：{page.locator('#lensValue').inner_text()}"
            box = page.locator("#lensRange").bounding_box()
            assert box, "Range 没有可拖动区域"
            page.mouse.move(box["x"] + box["width"] * .5, box["y"] + box["height"] / 2)
            page.mouse.down()
            page.mouse.move(box["x"] + box["width"] * .78, box["y"] + box["height"] / 2, steps=8)
            page.mouse.up()
            dragged_value = int(page.locator("#lensValue").inner_text())
            assert dragged_value > 65, f"拖动后数值不足：{dragged_value}, range={box}"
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

        def afterglow_gallery_test() -> None:
            page.set_viewport_size({"width": 1440, "height": 1000})
            page.locator('[data-template-tab="afterglow"]').click()
            stage = page.locator("#afterglowStage")
            stage.scroll_into_view_if_needed()
            page.wait_for_function("document.querySelector('#afterglowStage').pool && document.querySelector('#afterglowStage').pool.items.size >= 6")
            assert stage.evaluate("el => el.palette === 'digua' && el.brightness === 72")
            assert stage.evaluate("el => getComputedStyle(el).getPropertyValue('--ag-accent').trim().toUpperCase()") == "#FF5125"
            player = page.locator("#afterglowPlayer")
            motifs = page.locator("#afterglowMotifs")
            assert player.evaluate("el => el.value") == "flower" and motifs.evaluate("el => el.value") == "flower"

            motifs.locator('button[aria-label="星环"]').click()
            page.wait_for_function("document.querySelector('#afterglowPlayer').value === 'orbit'")
            assert "播放器与导出壁纸同步更新" in page.locator("#afterglowStatus").inner_text()
            player.locator("button.forward").click()
            page.wait_for_function("document.querySelector('#afterglowMotifs').value === 'water'")
            assert player.evaluate("el => el.value") == "water"
            assert "播放器已切换为「潮汐」" in page.locator("#afterglowStatus").inner_text()

            page.locator("#afterglowBrightness input[type=range]").evaluate("el => { el.value='81'; el.dispatchEvent(new Event('input',{bubbles:true})); }")
            assert stage.evaluate("el => el.brightness") == 81
            assert page.locator("#afterglowBrightnessValue").inner_text() == "81%"
            page.locator('#afterglowRatio button[aria-label="16:9"]').click()
            assert page.locator("#afterglowRatio").evaluate("el => el.value") == "16:9"
            stage.locator('[data-afterglow-city="伦敦"]').click()
            assert page.locator("#afterglowClock").evaluate("el => el.value === 'Europe/London' && el.getAttribute('label') === '伦敦'")
            assert stage.locator('[data-afterglow-city="伦敦"]').get_attribute("aria-pressed") == "true"
            assert "Europe/London" in page.locator("#afterglowStatus").inner_text()

            page.evaluate("window.scrollTo(0,0)")
            page.wait_for_function("document.querySelector('#afterglowStage').pool.onscreen === false")
            stage.scroll_into_view_if_needed()
            page.wait_for_function("document.querySelector('#afterglowStage').pool.onscreen === true")
            page.evaluate("""() => {
                Object.defineProperty(document, 'hidden', {configurable:true, get:() => true});
                document.dispatchEvent(new Event('visibilitychange'));
            }""")
            page.wait_for_function("document.querySelector('#afterglowStage').pool.request === 0")
            page.evaluate("""() => {
                delete document.hidden;
                document.dispatchEvent(new Event('visibilitychange'));
            }""")
            page.wait_for_function("document.querySelector('#afterglowStage').pool.request !== 0")
        run("浮光展台：地瓜橙 / 图案与播放器双向联动 / 亮度 / 时钟 / 离屏与后台暂停", afterglow_gallery_test)

        def afterglow_components_test() -> None:
            external_media: list[str] = []
            def capture_media(request) -> None:
                if request.url.startswith("http") and request.resource_type == "media":
                    external_media.append(request.url)
            page.on("request", capture_media)
            try:
                portal.open_item("afterglow-player")
                card = page.locator("#catalogPreview > #afterglowPlayerCard")
                unit = page.locator("#afterglowPlayerUnit")
                assert card.is_visible() and unit.evaluate("el => el.palette === 'digua' && !el.running")
                assert unit.locator("xpath=..").evaluate("el => el.pool.items.size === 1")
                page.evaluate("window.__afterglowPlayerNode = document.querySelector('#afterglowPlayerUnit')")
                unit.locator("button.play").click()
                page.wait_for_function("""() => {
                    const el = document.querySelector('#afterglowPlayerUnit');
                    return el.running && el.media && !el.media.paused && el.media.readyState >= 2 && el.currentTime > .15;
                }""", timeout=60000)
                assert "正在播放" in card.locator(".afterglow-component-card__status").inner_text()
                assert unit.locator("button.play").get_attribute("aria-label") == "暂停"
                unit.locator("button.play").click()
                assert not unit.evaluate("el => el.running") and unit.evaluate("el => el.currentTime") > 0
                assert "播放已暂停" in card.locator(".afterglow-component-card__status").inner_text()

                portal.open_item("afterglow-motifs")
                assert page.locator("#afterglowComponents #afterglowPlayerCard").count() == 1
                assert page.evaluate("window.__afterglowPlayerNode.running === false")
                motif_unit = page.locator("#afterglowMotifsUnit")
                motif_unit.locator('button[aria-label="蝶翼"]').click()
                assert motif_unit.evaluate("el => el.value") == "butterfly"
                motif_card = page.locator("#catalogPreview > #afterglowMotifsCard")
                assert "当前为「蝶翼」" in motif_card.locator(".afterglow-component-card__status").inner_text()
                motif_unit.locator('button[aria-label="蝶翼"]').focus()
                page.keyboard.press("ArrowLeft")
                assert motif_unit.evaluate("el => el.value") == "water"

                portal.open_item("afterglow-clock")
                clock_unit = page.locator("#afterglowClockUnit")
                assert clock_unit.is_visible()
                assert clock_unit.evaluate("el => el.value === 'Asia/Shanghai' && el.formatter.resolvedOptions().timeZone === 'Asia/Shanghai'")
                assert clock_unit.locator(".clock-face").inner_text().strip()

                portal.open_item("afterglow-player")
                assert page.evaluate("window.__afterglowPlayerNode === document.querySelector('#afterglowPlayerUnit')")
                assert unit.locator("xpath=..").evaluate("el => el.pool.items.size === 1") and not unit.evaluate("el => el.running")
            finally:
                page.evaluate("() => { document.querySelector('#afterglowPlayerUnit')?.pause(); delete window.__afterglowPlayerNode; }")
                page.remove_listener("request", capture_media)
            assert not external_media, f"浮光播放器产生外部媒体请求：{external_media}"
        run("四个浮光目录源节点 / 本地音频真实进度 / 图案键盘 / 时钟 / 重连无残留", afterglow_components_test)

        def afterglow_export_test() -> None:
            def verify_download(download, expected_name: str, expected_size: tuple[int, int]) -> None:
                assert download.suggested_filename == expected_name, download.suggested_filename
                target = ARTIFACTS / expected_name
                download.save_as(str(target))
                with Image.open(target) as image:
                    assert image.format == "PNG" and image.size == expected_size, (image.format, image.size)
                    sample = image.convert("RGB").resize((96, 96))
                    orange = sum(1 for red, green, blue in sample.getdata() if red > 120 and red > green * 1.25 and green > blue * 1.05)
                    assert orange > 20, f"导出图缺少地瓜橙光丝：{orange} 个采样像素"

            page.locator('[data-template-tab="afterglow"]').click()
            page.locator('#afterglowMotifs button[aria-label="潮汐"]').click()
            page.locator('#afterglowRatio button[aria-label="16:9"]').click()
            with page.expect_download(timeout=60000) as main_download_info:
                page.locator("#afterglowExport button.save").click()
            verify_download(main_download_info.value, "Digua-Afterglow-Tidal-Glow-digua-3840x2160.png", (3840, 2160))
            page.wait_for_function("document.querySelector('#afterglowStatus').textContent.includes('PNG 壁纸已生成')")

            portal.open_item("afterglow-export")
            card = page.locator("#catalogPreview > #afterglowExportCard")
            assert card.is_visible()
            with page.expect_download(timeout=60000) as unit_download_info:
                page.locator("#afterglowExportUnit button.save").click()
            verify_download(unit_download_info.value, "Digua-Afterglow-Silk-Bloom-digua-2160x2880.png", (2160, 2880))
            page.wait_for_function("document.querySelector('#afterglowExportCard .afterglow-component-card__status').textContent.includes('PNG 壁纸已生成')")
        run("浮光壁纸：联动 16:9 与独立 3:4 PNG / 尺寸 / 文件名 / 地瓜橙像素", afterglow_export_test)

        def afterglow_resilience_test() -> None:
            fallback = None
            try:
                page.set_viewport_size({"width": 390, "height": 844})
                page.locator('[data-template-tab="afterglow"]').click()
                stage = page.locator("#afterglowStage")
                stage.scroll_into_view_if_needed()
                page.wait_for_timeout(150)
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")
                assert stage.evaluate("el => { const r=el.getBoundingClientRect(); return r.width>0 && r.left>=0 && r.right<=innerWidth+1; }")
                stage.locator(".afterglow-cities button, #afterglowMotion").evaluate_all("""els => els.forEach(el => {
                    const r=el.getBoundingClientRect();
                    if (r.width<43.5 || r.height<43.5) throw new Error('浮光展台存在小于 44px 的触控目标');
                })""")
                for slug in ("afterglow-player", "afterglow-motifs", "afterglow-clock", "afterglow-export"):
                    portal.open_item(slug)
                    card = page.locator("#catalogPreview > .afterglow-component-card")
                    assert card.count() == 1 and card.is_visible(), slug
                    # 共享 WebGL 画布会向视口两侧绘制光晕，并由卡片裁切；scrollWidth 会把这部分装饰面积计入。
                    # 布局验收应覆盖所有可见内容及其 Shadow DOM，而不是把不可见的画布延伸误判为内容溢出。
                    offenders = card.evaluate("""el => {
                        const outer = el.getBoundingClientRect(), found = [];
                        const visit = root => {
                            for (const child of root.querySelectorAll('*')) {
                                if (child.tagName === 'CANVAS') continue;
                                const r = child.getBoundingClientRect(), style = getComputedStyle(child);
                                if (r.width > 0 && r.height > 0 && style.visibility !== 'hidden' &&
                                    (r.left < outer.left - 1 || r.right > outer.right + 1)) {
                                    found.push({tag: child.tagName, left: r.left, right: r.right});
                                }
                                if (child.shadowRoot) visit(child.shadowRoot);
                            }
                        };
                        visit(el);
                        return found;
                    }""")
                    assert not offenders, f"{slug} 在 390px 存在可见内容越界：{offenders}"
                    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), slug

                page.emulate_media(reduced_motion="reduce")
                page.wait_for_function("document.querySelector('#afterglowStage').motion === false")
                assert stage.evaluate("el => el.hasAttribute('data-still') && getComputedStyle(el).getPropertyValue('--ag-drift').trim() === 'paused'")
                assert page.locator("#afterglowMotion").get_attribute("aria-pressed") == "false"

                fallback = browser.new_context(viewport={"width": 1440, "height": 1000}, reduced_motion="reduce")
                soft_page = fallback.new_page()
                soft_errors: list[str] = []
                soft_page.on("pageerror", lambda exc: soft_errors.append(str(exc)))
                soft_page.route("https://fonts.googleapis.com/**", lambda route: route.fulfill(status=200, content_type="text/css", body=""))
                soft_page.add_init_script("""(() => {
                    const original = HTMLCanvasElement.prototype.getContext;
                    HTMLCanvasElement.prototype.getContext = function(type) {
                        if (['webgl','webgl2','experimental-webgl'].includes(type)) return null;
                        return original.apply(this, arguments);
                    };
                })()""")
                soft_page.goto(BASE_URL, wait_until="domcontentloaded", timeout=60000)
                soft_page.wait_for_function("document.documentElement.getAttribute('data-catalog-ready') === 'true'")
                soft_page.locator('[data-template-tab="afterglow"]').click()
                soft_stage = soft_page.locator("#afterglowStage")
                soft_page.wait_for_function("document.querySelector('#afterglowStage').pool")
                assert soft_stage.get_attribute("data-soft") is not None
                assert soft_page.locator("#afterglowPlayer").get_attribute("data-soft") is not None
                assert soft_page.locator("#afterglowPlayer button.play").is_visible()
                assert not soft_errors, "; ".join(soft_errors[:3])
            finally:
                if fallback:
                    fallback.close()
                page.emulate_media(reduced_motion="no-preference")
                page.set_viewport_size({"width": 1440, "height": 1000})
        run("浮光 390px / 四个独立组件移动布局 / reduced-motion / WebGL 柔光降级", afterglow_resilience_test)

        def download_test() -> None:
            target = ARTIFACTS / f"digua-ui-v{VERSION}.zip"
            assert target.is_file(), f"发行 ZIP 不存在：{target}"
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
                assert "digua-ui/scripts/afterglow.js" in bundle.namelist()
                assert "digua-ui/scripts/afterglow-gallery.js" in bundle.namelist()
                assert "digua-ui/styles/afterglow.css" in bundle.namelist()
                assert "digua-ui/AFTERGLOW-LICENSE.txt" in bundle.namelist()
                license_text = bundle.read("digua-ui/AFTERGLOW-LICENSE.txt").decode("utf-8")
                assert "Copyright (c) 2026 夏夏的AI灵感" in license_text and "MIT License" in license_text
                assert "digua-ui/scripts/globe.js" not in bundle.namelist()
                assert "digua-ui/styles/globe.css" not in bundle.namelist()
                assert "digua-ui/scripts/music.js" not in bundle.namelist()
                assert "digua-ui/styles/music.css" not in bundle.namelist()
                assert "digua-ui/assets/zhiwo.m4a" not in bundle.namelist()
                assert f"digua-ui/release/digua-ui-{VERSION}.tgz" in bundle.namelist()
                with bundle.open(f"digua-ui/release/digua-ui-{VERSION}.tgz") as tarball:
                    with tarfile.open(fileobj=tarball, mode="r:gz") as npm_bundle:
                        npm_files = npm_bundle.getnames()
                        assert "package/lib/index.js" in npm_files
                        assert "package/lib/index.cjs" in npm_files
                        assert "package/lib/index.d.ts" in npm_files
                        assert "package/lib/index.css" in npm_files
                        assert "package/AFTERGLOW-LICENSE.txt" in npm_files
                        npm_license = npm_bundle.extractfile("package/AFTERGLOW-LICENSE.txt")
                        assert npm_license and "Copyright (c) 2026 夏夏的AI灵感" in npm_license.read().decode("utf-8")
        run("完整工程 ZIP 与 npm tarball 发行物（浮光运行时与 MIT 许可齐全，无旧音乐资产）", download_test)

        # 关键视觉截图：首屏、快速开始、完整作品、目录工作台（多个条目）与移动端。
        if page.locator("html").get_attribute("data-theme") == "dark":
            page.locator("#themeToggle").click()
        page.evaluate("document.getElementById('toastStack').innerHTML='';document.getElementById('notifyStack').innerHTML='';window.scrollTo(0,0)")
        page.wait_for_timeout(400)
        page.screenshot(path=str(ARTIFACTS / "qa-desktop.png"), full_page=False)
        page.locator("#start").scroll_into_view_if_needed()
        page.wait_for_timeout(300)
        page.locator("#start").screenshot(path=str(ARTIFACTS / "qa-start.png"))
        page.locator("#templates").scroll_into_view_if_needed()
        page.locator('[data-template-tab="console"]').click()
        page.wait_for_timeout(350)
        page.locator("#templates").screenshot(path=str(ARTIFACTS / "qa-showcase.png"))
        for slug, name in (("button", "button"), ("form", "form"), ("data-grid", "data"), ("modal", "overlay"), ("micro-status", "micro"),
                           ("shared-element", "shared"), ("glass-token", "glass"), ("node-stepper", "stepper"), ("login", "login"), ("portal-cards", "portal"),
                           ("magnet-grid", "kinetic"), ("gooey-tabs", "kinetic-tabs")):
            portal.open_item(slug)
            page.wait_for_timeout(250)
            page.locator("#library").screenshot(path=str(ARTIFACTS / f"qa-catalog-{name}.png"))
        for template_name in ("portal", "console", "profile", "platform", "glass", "afterglow"):
            page.locator(f'[data-template-tab="{template_name}"]').click()
            page.locator("#templateShowcase").scroll_into_view_if_needed()
            page.wait_for_timeout(350)
            page.locator("#templateShowcase").screenshot(path=str(ARTIFACTS / f"qa-template-{template_name}.png"))
            if template_name == "glass":
                for slug in ("glass-material-lab", "glass-focus-timer", "glass-refraction-card", "glass-toast-stack"):
                    portal.open_item(slug)
                    page.wait_for_timeout(250)
                    page.locator("#library").screenshot(path=str(ARTIFACTS / f"qa-catalog-{slug}.png"))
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
                rows = page.evaluate("new Set([...document.querySelectorAll('#heroTitle .char')].map(e => Math.round(e.getBoundingClientRect().top))).size")
                assert rows == 1, f"{width}px 首屏标题未保持单行"
                title_fits = page.locator("#heroTitle").evaluate("el => { const r=el.getBoundingClientRect(); return r.left>=0 && r.right<=innerWidth+1 && el.scrollWidth<=el.clientWidth+1; }")
                assert title_fits, f"{width}px 首屏标题溢出"
                assert page.locator(".hero canvas, .hero__preview").count() == 0
                if width == 390:
                    context_block = page.locator(".robotics-context")
                    assert context_block.evaluate("el => getComputedStyle(el).gridTemplateColumns.split(' ').length === 2")
                    fits = context_block.evaluate("el => { const outer=el.getBoundingClientRect(), mission=el.querySelector('.robotics-context__mission').getBoundingClientRect(); return Math.abs(mission.width-outer.width)<=2.1 && [...el.querySelectorAll(':scope > a')].every(a=>a.getBoundingClientRect().right<=outer.right+1); }")
                    assert fits, "390px 品牌使命或产品入口溢出"
                    page.locator('[data-template-tab="glass"]').click()
                    page.locator("#templateShowcase").scroll_into_view_if_needed()
                    page.wait_for_timeout(250)
                    assert page.locator('#templateShowcase [data-template-page="glass"]').is_visible()
                    mobile_buttons = page.locator('#templateShowcase [data-template-page="glass"] button:visible')
                    assert mobile_buttons.evaluate_all("els => els.every(el => { const r=el.getBoundingClientRect(); return r.width>=43.5 && r.height>=43.5; })"), "390px 玻璃平台存在小于 44px 的触控目标"
                    page.locator("#templateShowcase").screenshot(path=str(ARTIFACTS / "qa-glass-mobile.png"))
                    for slug in ("glass-material-lab", "glass-focus-timer", "glass-refraction-card", "glass-toast-stack"):
                        portal.open_item(slug)
                        card = page.locator("#catalogPreview > .glass-effect-card")
                        assert card.count() == 1 and card.is_visible(), slug
                        assert card.evaluate("el => el.scrollWidth <= el.clientWidth + 1"), f"{slug} 在 390px 横向溢出"
                        assert card.evaluate("el => { const outer=document.querySelector('#catalogPreview').getBoundingClientRect(),r=el.getBoundingClientRect(); return r.left>=outer.left-1 && r.right<=outer.right+1; }"), slug
                        targets = card.locator('button:visible, input[type=range]:visible, [role=button]:visible')
                        assert targets.evaluate_all("els => els.every(el => { const r=el.getBoundingClientRect(); return r.width>=43.5 && r.height>=43.5; })"), f"{slug} 存在小于 44px 的触控目标"
                        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), slug
                        page.locator("#library").screenshot(path=str(ARTIFACTS / f"qa-mobile-{slug}.png"))
                    assert page.locator("#glassEffects").is_hidden()
            page.set_viewport_size({"width": 1440, "height": 1000})
        run("1024 / 768 / 390 / 375px 无页面横向溢出、首屏单行与玻璃移动触控", responsive_test)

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
            mobile_liquid = page.evaluate("""() => {
                const lens=document.querySelector('#catalogSidebar .dg-liquid-selection');
                const active=document.querySelector('.catalog__item[aria-current="true"]');
                const a=lens.getBoundingClientRect(),b=active.getBoundingClientRect();
                return {ready:lens.classList.contains('is-ready'),aligned:Math.abs(a.left-b.left)<1&&Math.abs(a.top-b.top)<1&&Math.abs(a.width-b.width)<1&&Math.abs(a.height-b.height)<1,lens:{x:a.x,y:a.y,w:a.width,h:a.height},active:{x:b.x,y:b.y,w:b.width,h:b.height}};
            }""")
            assert mobile_liquid["ready"] and mobile_liquid["aligned"], f"390px 液态透镜未对齐当前项：{mobile_liquid}"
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
            assert page.locator("#demoTourPlay, #demoTourNext, #demoTourPrevious, #demoTourTags").count() == 0
            assert page.locator("#templateShowcase").get_attribute("data-active-template") == "portal", "减少动态偏好下作品区不应自动切换"
            assert page.locator(".dg-liquid-selection").evaluate_all("els => els.length === 2 && els.every(el => getComputedStyle(el).transitionDuration === '0s' && getComputedStyle(el).animationName === 'none')"), "液态玻璃未按减少动态偏好降级"
            hero_chars = page.locator("#heroTitle .char")
            assert hero_chars.count() == 13
            assert hero_chars.evaluate_all("""els => els.every(el => {
                const style = getComputedStyle(el);
                return style.animationName === 'none' && style.opacity === '1' &&
                    (style.transform === 'none' || style.transform === 'matrix(1, 0, 0, 1, 0, 0)');
            })"""), "减少动态偏好下首屏字符未直接稳定显示"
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
            kinetic_slugs = page.evaluate("window.DiguaKinetics.items.map(item => item.slug)")
            for slug in kinetic_slugs:
                stage = open_kinetic(slug)
                assert stage.locator("*").evaluate_all("els => els.every(el => getComputedStyle(el).animationName === 'none')"), f"{slug} 未关闭 CSS 动画"
                assert page.locator("#catalogPreview .kinetic-component").evaluate("el => el.getAnimations().length === 0"), f"{slug} 仍执行预览进入动画"
            page.locator('[data-template-tab="afterglow"]').click()
            assert page.locator('#templateShowcase [data-template-page="afterglow"]').evaluate("el => el.getAnimations().length === 0")
            assert page.locator("#afterglowStage").evaluate("el => el.motion === false && el.hasAttribute('data-still') && getComputedStyle(el).getPropertyValue('--ag-drift').trim() === 'paused'")
            assert page.locator("#afterglowMotion").get_attribute("aria-pressed") == "false"
            portal.open_item("glass-toast-stack")
            page.locator("#glassToastPush").click()
            assert page.locator("#glassEffects").is_hidden()
            assert page.locator("#glassToastStage .glass-toast-item").first.evaluate("el => getComputedStyle(el).animationName") == "none"
            portal.open_item("glass-refraction-card")
            assert page.locator("#glassTiltCard").evaluate("el => getComputedStyle(el).transform") == "none"
            assert page.locator("#glassTiltCard .glass-tilt-card__inner").evaluate("el => getComputedStyle(el).transitionDuration") == "0s"
            portal.open_item("glass-material-lab")
            assert page.locator(".glass-material-stage").evaluate("el => getComputedStyle(el, '::before').animationName") == "none"
            page.emulate_media(forced_colors="active")
            page.wait_for_timeout(80)
            assert page.locator(".dg-liquid-selection").evaluate_all("els => els.every(el => getComputedStyle(el).borderTopWidth === '1px' && getComputedStyle(el).pointerEvents === 'none')"), "强制颜色模式下液态透镜缺少系统边框或拦截了指针"
            page.emulate_media(forced_colors="none")
            page.emulate_media(reduced_motion="no-preference")
        run("reduced-motion 与 forced-colors 降级（含 30 个新增组件、作品切换、首屏与液态透镜）", reduced_motion_test)

        run("无未捕获 JavaScript 异常", lambda: not page_errors or (_ for _ in ()).throw(AssertionError("; ".join(page_errors[:3]))))
        # 外部字体网络错误单独列出，不掩盖门户代码异常。
        relevant_console = [x for x in console_errors if "Failed to load resource" not in x]
        run("无应用控制台错误", lambda: not relevant_console or (_ for _ in ()).throw(AssertionError("; ".join(relevant_console[:3]))))
        if console_errors:
            record("外部资源控制台信息", True, f"{len(console_errors)} 条第三方或资源加载信息已隔离")
        browser.close()

    failed = [x for x in results if not x[1]]
    print(f"\nRESULT: {len(results) - len(failed)}/{len(results)} PASS")
    if failed:
        for name, _, detail in failed:
            print(f"  FAILED {name} · {detail}")
        raise SystemExit(1)


if __name__ == "__main__":
    main()

#!/usr/bin/env python3
"""Digua UI 全页 100 项确定性审查；每项独立记录，不以截图替代断言。"""
from __future__ import annotations

import json
import os
from pathlib import Path
import tarfile
from typing import Callable
import zipfile

from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
BASE_URL = os.environ.get("DIGUA_TEST_URL", "http://127.0.0.1:8931/dist/digua-ui.html")
REPORT = ROOT / "dist" / "portal-review-100.json"
results: list[dict[str, object]] = []


def main() -> None:
    with sync_playwright() as p:
        launch_options = {"headless": True}
        if os.environ.get("DIGUA_CHROMIUM_EXECUTABLE"):
            launch_options["executable_path"] = os.environ["DIGUA_CHROMIUM_EXECUTABLE"]
        browser = p.chromium.launch(**launch_options)
        context = browser.new_context(
            viewport={"width": 1440, "height": 1000},
            reduced_motion="reduce",
            permissions=["clipboard-read", "clipboard-write"],
        )
        page = context.new_page()
        page.route("https://fonts.googleapis.com/**", lambda route: route.fulfill(status=200, content_type="text/css", body=""))
        page.goto(BASE_URL, wait_until="domcontentloaded", timeout=60000)
        page.wait_for_timeout(700)
        page.add_script_tag(path=str(ROOT / "node_modules/axe-core/axe.min.js"))

        def js(expression: str, arg=None):
            return page.evaluate(expression, arg)

        def check(group: str, name: str, assertion) -> None:
            number = len(results) + 1
            try:
                outcome = assertion() if callable(assertion) else assertion
                if not outcome:
                    raise AssertionError("条件未满足")
                results.append({"id": number, "group": group, "name": name, "passed": True})
                print(f"PASS {number:03d} [{group}] {name}")
            except Exception as exc:
                detail = str(exc).splitlines()[0][:300] if str(exc) else exc.__class__.__name__
                results.append({"id": number, "group": group, "name": name, "passed": False, "detail": detail})
                print(f"FAIL {number:03d} [{group}] {name} · {detail}")

        def text(selector: str) -> str:
            return page.locator(selector).inner_text()

        def axe_clean(selector: str) -> bool:
            result = js("""async selector => await axe.run(document.querySelector(selector), {
                runOnly: {type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa']}
            })""", selector)
            blocking = [v for v in result["violations"] if v["impact"] in ("serious", "critical")]
            assert not blocking, f"{selector}: {[(v['id'], len(v['nodes'])) for v in blocking]}"
            return True

        # 01—10 品牌与官方内容
        group = "品牌与内容"
        check(group, "页面标题明确地瓜机器人", "地瓜机器人" in page.title())
        check(group, "元描述包含 115 个真实交互条目与 AI 接入", "115 个真实交互条目" in js("document.querySelector('meta[name=description]').content") and "AI" in js("document.querySelector('meta[name=description]').content"))
        check(group, "左上角官方 Logo 加载成功", js("document.querySelector('.topbar .brand__official-logo').complete && document.querySelector('.topbar .brand__official-logo').naturalWidth > 0"))
        def transparent_logo_assets() -> bool:
            for name in ("d-robotics-official-transparent.png", "d-robotics-official-transparent-white.png", "d-robotics-mark-transparent.png", "d-robotics-mark-transparent-white.png"):
                image = Image.open(ROOT / "assets" / name).convert("RGBA")
                assert image.getchannel("A").getextrema() == (0, 255), f"{name} 透明通道不完整"
                assert image.getpixel((image.width - 1, image.height - 1))[3] == 0, f"{name} 仍有白底"
            embedded = js("document.querySelector('.topbar .brand__official-logo').getAttribute('src').startsWith('data:image/png')")
            transparent_css = js("[...document.querySelectorAll('.brand__official-logo,.official-mark,.official-logo')].every(e=>getComputedStyle(e).backgroundColor==='rgba(0, 0, 0, 0)')")
            return embedded and transparent_css
        check(group, "黑白 Logo 均为透明 PNG 且无白色底色", transparent_logo_assets)
        check(group, "首屏标题直接连接组件与完整作品", "一套组件" in text("#heroTitle") and "从安装到完整作品" in text("#heroTitle") and not text("#heroTitle").rstrip().endswith("。"))
        check(group, "首屏只有单行品牌主张且不含附属内容", page.locator(".hero > h1").count() == 1 and page.locator(".hero > *").count() == 1 and page.locator(".hero__sub, .hero__actions, .hero__metrics, .hero__preview, .hero__scroll").count() == 0)
        check(group, "品牌使命与官网一致", "加速机器智能进化" in text(".robotics-context__mission") and "促进人机和谐伴生" in text(".robotics-context__mission"))
        check(group, "产品语境覆盖芯片、套件与软件", all(term in text(".robotics-context") for term in ("旭日", "RDK®开发者套件", "RDK OS", "NodeHub", "RDK Studio")))
        check(group, "品牌信息链接到官方关于页", page.locator('a[href="https://d-robotics.cc/aboutDg"]').count() == 1)
        check(group, "页尾明确品牌权属、版权年份与许可边界", "不在 Digua UI 代码的 MIT 许可范围内" in text(".footer__legal") and "深圳地瓜机器人有限公司" in text(".footer__legal") and "2023–2026" in text(".footer__legal"))

        # 11—20 信息架构与阅读顺序
        group = "信息架构"
        check(group, "主导航第一项是快速开始", page.locator(".topbar__nav a").first.get_attribute("href") == "#start")
        check(group, "快速开始位于设计基础之前", js("document.querySelector('#start').compareDocumentPosition(document.querySelector('#palette')) === Node.DOCUMENT_POSITION_FOLLOWING"))
        check(group, "完整作品位于组件库之前且旧巡览控件已移除", js("document.querySelector('#templates').compareDocumentPosition(document.querySelector('#library')) === Node.DOCUMENT_POSITION_FOLLOWING") and page.locator("#demoTourPlay, #demoTourNext, #demoTourPrevious, #demoTourTags").count() == 0)
        check(group, "组件库位于设计基础之前且页内详细指南已移除", js("document.querySelector('#library').compareDocumentPosition(document.querySelector('#palette')) === Node.DOCUMENT_POSITION_FOLLOWING && document.querySelector('#library').compareDocumentPosition(document.querySelector('#tokens')) === Node.DOCUMENT_POSITION_FOLLOWING") and page.locator("#guide").count() == 0)
        check(group, "全页只有一个 h1", page.locator("h1").count() == 1)
        check(group, "五个主要使用章节均有可见 h2", js("['#startTitle','#templates .section__title','#catalogTitle','#palette .section__title','#tokens .section__title'].every(selector => { const el=document.querySelector(selector); return el && !!(el.offsetWidth || el.offsetHeight); })"))
        check(group, "所有页内锚点都有目标", js("[...document.querySelectorAll('a[href^=\"#\"]')].every(a => a.getAttribute('href') === '#' || document.querySelector(a.getAttribute('href')))"))
        check(group, "所有 DOM id 唯一", js("(() => {const ids=[...document.querySelectorAll('[id]')].map(e=>e.id);return new Set(ids).size===ids.length})()"))
        check(group, "快速开始标题直接说明三步接入", "三步" in text("#startTitle"))
        visible_copy = page.locator("body").inner_text()
        check(group, "发布会文案无 DEMO 或演示且两个接入区各保留一个主复制动作", "DEMO" not in visible_copy.upper() and "演示" not in visible_copy and page.locator("#start .quick-launch__steps .copy-btn").count() == 1 and page.locator("#copyAiPrimary").count() == 1)

        # 21—30 人工接入路径
        group = "人工接入"
        check(group, "快速安装命令完整", text("#codeQuickNpm").strip() == "npm install digua-ui antd react react-dom")
        def github_guide_link() -> bool:
            guide = page.locator('.topbar__nav a[href="https://github.com/D-Robotics/digua-ui"]')
            return (guide.count() == 1 and guide.get_attribute("target") == "_blank"
                    and "noreferrer" in (guide.get_attribute("rel") or "")
                    and page.locator('a[href="#guide"]').count() == 0)
        check(group, "顶部指南直接打开 GitHub 且无失效页内锚点", github_guide_link)
        check(group, "快速主题示例包含 Provider", "DiguaProvider" in text("#codeQuickTsx"))
        check(group, "快速示例包含正式样式入口", "digua-ui/styles.css" in text("#codeQuickTsx"))
        check(group, "验证命令包含类型与构建", "typecheck" in text("#codeQuickVerify") and "build" in text("#codeQuickVerify"))
        check(group, "快速区标明 React 版本", "React 18/19" in text(".quick-launch__steps"))
        check(group, "快速区标明 antd 版本", "antd 5.10+/6" in text(".quick-launch__steps"))
        check(group, "旧详细指南复制与 ZIP 下载入口全部移除", page.locator("#codeNpm, #codeTsx, #codeCss, #codeDownload, #downloadPackage, #packageStatus, #diguaPackage").count() == 0)
        check(group, "GitHub 正式仓库入口不少于两处", page.locator('a[href="https://github.com/D-Robotics/digua-ui"]').count() >= 2)
        check(group, "npm 正式包入口唯一且指向正式发布页", page.locator('a[href="https://www.npmjs.com/package/digua-ui"]').count() == 1)

        # 31—40 AI 原生接入
        group = "AI 接入"
        check(group, "AI 接入助手在快速开始区可见", page.locator("#ai").is_visible())
        check(group, "提供三种 AI 任务预设", page.locator("[data-ai-preset]").count() == 3)
        check(group, "默认指令包含实际安装命令", "npm install digua-ui antd react react-dom" in text("#codeAi"))
        check(group, "默认指令包含品牌资产边界", "官方 Logo" in text("#codeAi") and "MIT" in text("#codeAi"))
        page.locator('[data-ai-preset="generate"]').click()
        check(group, "生成任务包含正式数据组件", "DataGrid" in text("#codeAi") and "MetricCard" in text("#codeAi"))
        check(group, "生成任务要求标记示例数据", "示例数据" in text("#codeAi"))
        page.locator('[data-ai-preset="audit"]').click()
        check(group, "迁移任务覆盖三档响应式", "375/768/1440px" in text("#codeAi"))
        page.locator('[data-ai-preset="integrate"]').click()
        check(group, "可恢复默认接入任务", "请在当前项目中接入 Digua UI" in text("#codeAi"))
        check(group, "提供 llms.txt 机器上下文", page.locator('a[href$="llms.txt"]').count() == 1)
        check(group, "提供 ai-manifest.json 清单", page.locator('a[href$="ai-manifest.json"]').count() == 1)

        # 41—50 组件目录、搜索与复制
        group = "组件与搜索"
        check(group, "组件目录包含八组、115 个条目与 30 个原创新交互", page.locator(".catalog__group").count() == 8 and page.locator(".catalog__item").count() == 115 and text("#catalogCount") == "115 个目录条目" and js("window.DiguaKinetics.items.length === 30"))
        def liquid_catalog_default() -> bool:
            default_ok = page.locator("#catalogPreview > .component-block").count() == 1 and page.locator("#catalogPreview #loadingDemo").is_visible() and page.locator('.catalog__item[aria-current="true"]').get_attribute("data-slug") == "button"
            liquid = js("""() => {
                const lenses = [...document.querySelectorAll('.dg-liquid-selection')];
                const lens = document.querySelector('#catalogSidebar .dg-liquid-selection');
                const selected = document.querySelector('.catalog__item[aria-current="true"]');
                const a = lens.getBoundingClientRect(), b = selected.getBoundingClientRect();
                const displacement = document.querySelector('#dgLiquidGlassFilter feDisplacementMap');
                return {
                    count: lenses.length,
                    ready: lenses.every(el => el.classList.contains('is-ready')),
                    decorative: lenses.every(el => el.getAttribute('aria-hidden') === 'true' && getComputedStyle(el).pointerEvents === 'none'),
                    backdrop: lenses.every(el => getComputedStyle(el).backdropFilter !== 'none'),
                    refraction: displacement && displacement.getAttribute('scale') === '8',
                    aligned: Math.abs(a.left-b.left)<1 && Math.abs(a.top-b.top)<1 && Math.abs(a.width-b.width)<1 && Math.abs(a.height-b.height)<1,
                };
            }""")
            return default_ok and liquid["count"] == 2 and all(liquid[key] for key in ("ready", "decorative", "backdrop", "refraction", "aligned"))
        check(group, "默认 Button 与两枚液态透镜的几何、折射和无侵入语义", liquid_catalog_default)
        def split_entries() -> bool:
            page.evaluate("window.DiguaCatalog.select('input',{scroll:false,share:false,focusDetail:false})")
            input_ok = page.locator("#catalogPreview .dg-field:visible").count() == 3 and page.locator("#catalogPreview #demoTask").is_visible()
            page.evaluate("window.DiguaCatalog.select('select',{scroll:false,share:false,focusDetail:false})")
            select_ok = page.locator("#catalogPreview .dg-field:visible").count() == 1 and not page.locator("#catalogPreview #demoTask").is_visible()
            page.evaluate("window.DiguaCatalog.select('modal',{scroll:false,share:false,focusDetail:false})")
            return input_ok and select_ok and page.locator("#catalogPreview .demo-row > .dg-btn:visible").count() == 1 and page.locator("#catalogPreview #openModal").is_visible()
        check(group, "Input / Select / Overlay 混合示例按条目拆分", split_entries)
        def directory_keyboard() -> bool:
            search = page.locator("#catalogSearch")
            search.fill("表格")
            filtered = page.locator(".catalog__item:visible").count() == 2 and text("#catalogCount") == "2 / 115 个条目"
            search.fill("zzz-not-found")
            empty = page.locator(".catalog__item:visible").count() == 0 and page.locator(".catalog__empty").is_visible()
            search.fill("")
            search.press("ArrowDown")
            first = js("document.activeElement.dataset.slug === 'button'")
            page.keyboard.press("End")
            last = js("document.activeElement.dataset.slug === 'portal-cards'")
            page.keyboard.press("Enter")
            page.locator("#catalogNext").click()
            return filtered and empty and first and last and text("#catalogPosition").startswith("01 /")
        check(group, "目录搜索、空态、首尾键与分页顺序一致", directory_keyboard)
        def detail_panels() -> bool:
            page.evaluate("window.DiguaCatalog.select('ripple-pad',{scroll:false,share:false,focusDetail:false})")
            page.locator("#catalogCodeTab").click()
            code = text("#catalogCodeText")
            code_ok = (page.locator("#catalogCode").is_visible() and len(code.splitlines()) >= 10
                       and "\n  <" in code and 'class="kinetic-ripple-pad"' in code
                       and page.locator("#catalogCodeText").evaluate("el => el.tagName === 'CODE' && el.parentElement.tagName === 'PRE'"))
            highlighted = (page.locator("#catalogCodeText .catalog-code__tag").count() >= 4
                           and page.locator("#catalogCodeText .catalog-code__attr").count() >= 2
                           and page.locator("#catalogCodeText .catalog-code__value").count() >= 2)
            pre_ok = page.locator("#catalogCode pre").evaluate("el => getComputedStyle(el).whiteSpace === 'pre' && el.scrollWidth >= el.clientWidth")
            page.locator("#catalogCopy").click()
            page.wait_for_function("document.querySelector('#catalogCopy').textContent === '已复制'")
            copied = js("navigator.clipboard.readText()")
            clean_copy = copied == code and "catalog-code__tag" not in copied
            page.locator("#catalogCodeTab").press("ArrowRight")
            api_ok = page.locator("#catalogApi").is_visible() and "Ripple Pad" in text("#catalogApiTitle")
            page.locator("#catalogPreviewTab").click()
            return code_ok and highlighted and pre_ok and clean_copy and api_ok and page.locator("#catalogPreview .kinetic-ripple-pad").is_visible()
        check(group, "Ripple Pad 多行缩进、高亮、干净复制与键盘面板切换", detail_panels)
        page.locator("#componentSearchButton").click()
        check(group, "全局搜索覆盖 115 个目录条目与六套模板", page.locator("#componentPalette").is_visible() and "121 个可检索示例" in text("#commandResultCount"))
        page.locator("#componentSearchInput").fill("DataGrid")
        check(group, "DataGrid 有真实检索结果", page.locator("#componentResults .command-result").count() > 0)
        page.locator("#componentSearchInput").press("Enter")
        page.wait_for_timeout(150)
        check(group, "全局搜索直达目录详情并聚焦标题", not page.locator("#componentPalette").is_visible() and page.locator("#catalogPreview #demoGrid").is_visible() and js("document.activeElement.id === 'catalogItemTitle'"))
        page.keyboard.press("Control+k")
        page.locator("#componentSearchInput").fill("个人中心")
        page.locator("#componentSearchInput").press("Enter")
        page.wait_for_timeout(120)
        check(group, "模板可通过键盘检索定位", page.locator('#templateShowcase [data-template-page="profile"]').is_visible())
        def copy_feedbacks() -> bool:
            page.evaluate("window.scrollTo(0,0)")
            page.locator("#installCopy").click()
            page.wait_for_function("document.querySelector('#installCopy').textContent.includes('已复制')")
            install_ok = page.locator("#installCopy.is-copied use[href='#i-check']").count() == 1
            page.locator("#copyAiPrimary").click()
            page.wait_for_function("document.querySelector('#aiCopyStatus').textContent.includes('已复制')")
            return install_ok and "已复制" in text("#aiCopyStatus")
        check(group, "顶部安装与 AI 指令复制均有成功反馈", copy_feedbacks)

        # 51—60 完整作品与业务模板交互
        group = "完整作品"
        check(group, "六套模板进入同一作品区，旧巡览控件与总览不再占位", page.locator("[data-template-tab]").count() == 6 and page.locator("#demoTourPlay, #demoTourNext, #demoTourPrevious, #demoTourTags").count() == 0 and page.locator("#templateOverview").is_hidden() and page.locator("[data-template-card]:visible").count() == 0)
        def showcase_controls() -> bool:
            page.locator('[data-template-tab="portal"]').click()
            caption = text("#templateCaption").startswith("01 / DISCOVER")
            page.locator('[data-template-tab="portal"]').focus()
            page.keyboard.press("End")
            ended = page.locator('#templateShowcase [data-template-page="afterglow"]').is_visible() and js("document.activeElement.dataset.templateTab === 'afterglow'")
            page.keyboard.press("Home")
            home = page.locator('#templateShowcase [data-template-page="portal"]').is_visible()
            page.keyboard.press("ArrowRight")
            semantics = js("[...document.querySelectorAll('[data-template-tab]')].every(tab => { const panel=document.getElementById(tab.getAttribute('aria-controls')); return panel && panel.getAttribute('aria-labelledby')===tab.id && tab.tabIndex===(tab.getAttribute('aria-selected')==='true'?0:-1); })")
            liquid_aligned = js("""() => {
                const lens=document.querySelector('#templateShowcase .template-tabs .dg-liquid-selection');
                const tab=document.querySelector('#templateShowcase [data-template-tab][aria-selected="true"]');
                const a=lens.getBoundingClientRect(),b=tab.getBoundingClientRect();
                return lens.classList.contains('is-ready') && Math.abs(a.left-b.left)<1 && Math.abs(a.top-b.top)<1 && Math.abs(a.width-b.width)<1 && Math.abs(a.height-b.height)<1;
            }""")
            return caption and ended and home and semantics and liquid_aligned and page.locator('#templateShowcase [data-template-page="console"]').is_visible()
        check(group, "模板键盘、ARIA 与液态透镜选中对齐", showcase_controls)
        def console_controls() -> bool:
            page.locator('[data-template-tab="console"]').click()
            selected = page.locator('#templateShowcase [data-template-page="console"]').is_visible() and page.locator('[data-template-tab="console"]').get_attribute("aria-selected") == "true"
            page.locator('#templateShowcase [data-console-nav="训练任务"]').click()
            return selected and text("#consoleTemplateTitle") == "训练任务"
        check(group, "控制台完整作品、选项卡与侧栏页头同步", console_controls)
        page.locator('[data-template-tab="profile"]').click()
        switch = page.locator('#templateShowcase [data-template-page="profile"] .dg-switch').first
        checked = switch.get_attribute("aria-checked")
        switch.click()
        check(group, "个人中心开关状态可操作", switch.get_attribute("aria-checked") != checked)
        def platform_controls() -> bool:
            page.locator('[data-template-tab="platform"]').click()
            page.locator('#templateShowcase [data-platform-filter="control"]').click()
            filtered = page.locator("#templateShowcase [data-algorithm]:visible").count() == 1
            page.locator("#platformSearch").fill("not-found")
            empty = page.locator("#platformEmpty").is_visible()
            page.locator("#platformSearch").fill("")
            page.locator('#templateShowcase [data-platform-filter="all"]').click()
            return filtered and empty
        check(group, "算法分类过滤与无结果空态准确", platform_controls)
        def glass_modules() -> bool:
            page.locator('[data-template-tab="glass"]').click()
            glass = page.locator('#templateShowcase [data-template-page="glass"]')
            ready = (glass.is_visible() and glass.locator("[data-glass-nav]").count() == 11
                     and page.locator("#glassEffects").is_hidden()
                     and glass.locator(".glass-effect-card").count() == 0)
            glass.locator('[data-glass-nav="recipients"]').click()
            page.locator("#glassSearch").fill("林一")
            one = page.locator("#glassModuleRows [data-glass-module-row]:visible").count() == 1 and text("#glassPageTitle") == "收款人"
            page.locator("#glassSearch").fill("not-found")
            empty = page.locator("#glassModuleEmpty").is_visible()
            glass.locator('[data-glass-nav="overview"]').click()
            return ready and one and empty and page.locator("#glassDashboard").is_visible()
        check(group, "玻璃平台 11 个模块、导航状态、搜索与空态完整", glass_modules)
        def glass_overview_controls() -> bool:
            privacy = page.locator("#glassPrivacy")
            privacy.click()
            private = privacy.get_attribute("aria-pressed") == "true" and page.locator('#templateShowcase [data-glass-money]').evaluate_all("els => els.every(el => el.textContent === '••••••')")
            privacy.click()
            page.locator('#templateShowcase [data-glass-range="7D"]').click()
            trend = text("#glassChartChange") == "近 7 天 +¥6,420.18" and page.locator('#templateShowcase [data-glass-range="7D"]').get_attribute("aria-pressed") == "true"
            glass = page.locator('#templateShowcase [data-template-page="glass"]')
            minimal = glass.locator("button").count() == 15 and glass.locator("#glassNoticeButton, #glassNotice, #glassTransferToggle, #glassTransferForm, [data-glass-open]").count() == 0

            def theme_snapshot(theme: str) -> dict:
                if page.locator("html").get_attribute("data-theme") != theme:
                    page.locator("#themeToggle").click()
                    page.wait_for_function("theme => document.documentElement.getAttribute('data-theme') === theme", arg=theme)
                return js("""theme => {
                    const glass = document.querySelector('#templateShowcase [data-template-page="glass"]');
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
                        expectedPrimary: resolve('var(--dg-color-primary)'),
                        panel: getComputedStyle(glass.querySelector('.glass-panel')).backgroundImage,
                    };
                }""", theme)

            original = page.locator("html").get_attribute("data-theme")
            try:
                light = theme_snapshot("light")
                dark = theme_snapshot("dark")
                semantic = all(
                    item["theme"] == scheme
                    and item["scheme"] == scheme
                    and item["background"] == item["expectedBackground"]
                    and item["text"] == item["expectedText"]
                    and item["accent"] == item["expectedPrimary"]
                    for item, scheme in ((light, "light"), (dark, "dark"))
                )
                changed = light["background"] != dark["background"] and light["text"] != dark["text"] and light["panel"] != dark["panel"]
            finally:
                if page.locator("html").get_attribute("data-theme") != original:
                    page.locator("#themeToggle").click()
                    page.wait_for_function("theme => document.documentElement.getAttribute('data-theme') === theme", arg=original)
            return private and trend and minimal and semantic and changed and glass.locator(".glass-heading__actions > button").count() == 1
        check(group, "玻璃金额隐私、趋势、明暗主题语义与精简操作完整", glass_overview_controls)
        page.locator('[data-viewport-set="mobile"]').click()
        def mobile_templates_fit() -> bool:
            assert page.locator("#templateShowcase").get_attribute("data-viewport") == "mobile"
            for name in ("portal", "console", "profile", "platform", "glass", "afterglow"):
                page.locator(f'[data-template-tab="{name}"]').click()
                metrics = page.locator("#templateCanvas").evaluate("el => ({client:el.clientWidth,scroll:el.scrollWidth})")
                assert metrics["scroll"] <= metrics["client"] + 1, f"{name}: {metrics}"
            assert page.locator("#glassEffects").is_hidden()
            assert page.locator('#templateShowcase [data-template-page="glass"] .glass-effect-card').count() == 0
            assert page.locator("#afterglowComponents").is_hidden()
            assert page.locator("#afterglowStage").evaluate("el => el.palette === 'digua'")
            return True
        check(group, "六套模板窄屏无横向溢出且玻璃组件不依附作品区", mobile_templates_fit)
        def fullscreen_cycle() -> bool:
            page.locator("#templateFullscreen").click()
            opened = page.locator("#templateShowcase").evaluate("el => el.classList.contains('is-fullscreen')")
            page.keyboard.press("Escape")
            page.locator('[data-viewport-set="desktop"]').click()
            return opened and not page.locator("#templateShowcase").evaluate("el => el.classList.contains('is-fullscreen')")
        check(group, "模板全屏与 Escape 退出正常", fullscreen_cycle)
        def glass_effect_controls() -> bool:
            slugs = ("glass-material-lab", "glass-focus-timer", "glass-refraction-card", "glass-toast-stack")
            location = js("""slugs => slugs.every(slug => {
                const item = document.querySelector(`.catalog__item[data-slug="${slug}"]`);
                return item && item.closest('.catalog__group').dataset.group === 'spatial';
            })""", list(slugs)) and page.locator("#glassEffects").is_hidden()
            page.evaluate("window.DiguaCatalog.select('glass-material-lab',{scroll:false,share:false,focusDetail:false})")
            material_parent = page.locator("#catalogPreview > #glassMaterialLab").is_visible()
            page.locator("#glassBlurRange").evaluate("el => { el.value='30'; el.dispatchEvent(new Event('input',{bubbles:true})); }")
            material = text("#glassBlurValue") == "30 px" and page.locator("#glassMaterialSample").evaluate("el => el.style.getPropertyValue('--glass-lab-blur')") == "30px"
            page.locator('[data-glass-tone="smoke"]').click()
            tone = page.locator("#glassMaterialLab").get_attribute("data-tone") == "smoke"
            page.evaluate("window.DiguaCatalog.select('glass-focus-timer',{scroll:false,share:false,focusDetail:false})")
            timer_parent = page.locator("#catalogPreview > #glassFocusTimer").is_visible()
            page.locator("#glassTimerToggle").click()
            timer = page.locator("#glassTimerToggle").get_attribute("aria-pressed") == "true"
            page.locator("#glassTimerReset").click()
            page.evaluate("window.DiguaCatalog.select('glass-refraction-card',{scroll:false,share:false,focusDetail:false})")
            tilt_parent = page.locator("#catalogPreview > #glassRefractionCard").is_visible()
            page.locator("#glassTiltCard").focus()
            page.keyboard.press("Enter")
            tilt = page.locator("#glassTiltCard").get_attribute("aria-pressed") == "true"
            page.evaluate("window.DiguaCatalog.select('glass-toast-stack',{scroll:false,share:false,focusDetail:false})")
            toast_parent = page.locator("#catalogPreview > #glassToastStack").is_visible()
            for _ in range(4):
                page.locator("#glassToastPush").click()
            toasts = page.locator("#glassToastStage .glass-toast-item").count() == 3
            page.locator("#glassToastStage .glass-toast-item button").first.click()
            return (location and material_parent and timer_parent and tilt_parent and toast_parent
                    and material and tone and timer and tilt and toasts
                    and page.locator("#glassToastStage .glass-toast-item").count() == 2)
        check(group, "四组玻璃组件从空间目录打开且材质、计时、折光与通知可操作", glass_effect_controls)

        # 61—70 桌面布局
        group = "桌面布局"
        page.set_viewport_size({"width": 1440, "height": 1000})
        page.evaluate("window.scrollTo(0,0)")
        check(group, "1440px 页面无横向溢出", js("document.documentElement.scrollWidth <= innerWidth + 1"))
        check(group, "顶栏 Logo 完整位于视口内", js("(() => {const r=document.querySelector('.topbar .brand').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth})()"))
        check(group, "首屏桌面全宽单行且字符处于同一基线", js("(() => {const hero=document.querySelector('.hero').getBoundingClientRect(),title=document.querySelector('#heroTitle').getBoundingClientRect(),chars=[...document.querySelectorAll('#heroTitle .char')];return Math.abs(title.width-hero.width)<1&&parseFloat(getComputedStyle(document.querySelector('#heroTitle')).fontSize)>=80&&new Set(chars.map(e=>Math.round(e.getBoundingClientRect().top))).size===1&&title.left>=0&&title.right<=innerWidth+1})()"))
        def kinetic_hero() -> bool:
            ambient_ready = page.locator(".ambient-scene__orb").count() == 2 and page.locator(".ambient-scene__pointer").count() == 1
            glass_material = js("getComputedStyle(document.querySelector('.topbar')).backdropFilter.includes('blur')")
            only_text = page.locator(".hero > h1").count() == 1 and page.locator(".hero > *").count() == 1
            no_planet = page.locator(".hero canvas, .terra-globe, .hero__preview").count() == 0 and js("typeof window.DiguaTerra === 'undefined'")
            return only_text and no_planet and ambient_ready and glass_material
        check(group, "首屏保留整站玻璃光场且无任何星球或右侧占位", kinetic_hero)
        check(group, "三步接入桌面同排呈现", js("(() => {const r=[...document.querySelectorAll('.quick-launch__steps article')].map(e=>e.getBoundingClientRect().top);return new Set(r).size===1})()"))
        check(group, "AI 助手桌面双栏呈现", js("(() => {const a=document.querySelector('.ai-launch__intro').getBoundingClientRect(),b=document.querySelector('.ai-launch__console').getBoundingClientRect();return b.left>a.left})()"))
        check(group, "官方产品语境包含使命与四类产品", page.locator(".robotics-context > a").count() == 4 and page.locator(".robotics-context__mission").count() == 1)
        check(group, "章节标题与说明保持网格对齐", js("(() => {const h=document.querySelector('#palette .section__head'),t=h.querySelector('.section__title').getBoundingClientRect(),d=h.querySelector('.section__desc').getBoundingClientRect();return d.left>t.right})()"))
        check(group, "长代码不会撑破页面", js("[...document.querySelectorAll('pre,code')].every(e=>e.getBoundingClientRect().right<=innerWidth+1)"))
        check(group, "页尾桌面四栏信息分区", js("getComputedStyle(document.querySelector('.footer')).gridTemplateColumns.split(' ').length === 4"))

        # 71—80 平板与移动布局
        group = "响应式布局"
        page.set_viewport_size({"width": 768, "height": 900})
        check(group, "768px 页面无横向溢出", js("document.documentElement.scrollWidth <= innerWidth + 1"))
        check(group, "768px 首屏标题保持全宽单行", js("(() => {const title=document.querySelector('#heroTitle'),chars=[...title.querySelectorAll('.char')],r=title.getBoundingClientRect();return new Set(chars.map(e=>Math.round(e.getBoundingClientRect().top))).size===1&&r.left>=0&&r.right<=innerWidth+1&&title.scrollWidth<=title.clientWidth+1})()"))
        check(group, "768px AI 助手改为单栏", js("document.querySelector('.ai-launch__intro').getBoundingClientRect().bottom <= document.querySelector('.ai-launch__console').getBoundingClientRect().top + 1"))
        page.set_viewport_size({"width": 390, "height": 844})
        check(group, "390px 页面、顶栏、单行首屏与品牌 2×2 布局无横向溢出", js("document.documentElement.scrollWidth <= innerWidth + 1 && document.querySelector('.topbar__right').getBoundingClientRect().right<=innerWidth && getComputedStyle(document.querySelector('.robotics-context')).gridTemplateColumns.split(' ').length===2 && Math.abs(document.querySelector('.robotics-context__mission').getBoundingClientRect().width-document.querySelector('.robotics-context').getBoundingClientRect().width)<=2.1 && new Set([...document.querySelectorAll('#heroTitle .char')].map(e=>Math.round(e.getBoundingClientRect().top))).size === 1 && document.querySelector('#heroTitle').scrollWidth<=document.querySelector('#heroTitle').clientWidth+1"))
        def mobile_catalog_controls() -> bool:
            toggle = page.locator("#catalogMobileToggle")
            default_closed = page.locator("#catalogSidebar").is_hidden() and toggle.get_attribute("aria-expanded") == "false"
            toggle.click()
            opened = page.locator("#catalogSidebar").is_visible() and page.locator("#catalogMobileClose").is_visible()
            liquid_aligned = js("""() => {
                const lens=document.querySelector('#catalogSidebar .dg-liquid-selection');
                const active=document.querySelector('.catalog__item[aria-current="true"]');
                const a=lens.getBoundingClientRect(),b=active.getBoundingClientRect();
                return lens.classList.contains('is-ready') && Math.abs(a.left-b.left)<1 && Math.abs(a.top-b.top)<1 && Math.abs(a.width-b.width)<1 && Math.abs(a.height-b.height)<1;
            }""")
            page.locator("#catalogMobileClose").click()
            return default_closed and opened and liquid_aligned and page.locator("#catalogSidebar").is_hidden() and toggle.get_attribute("aria-expanded") == "false"
        check(group, "390px 目录收起、关闭与液态透镜重定位", mobile_catalog_controls)
        check(group, "390px 三步接入改为单列", js("getComputedStyle(document.querySelector('.quick-launch__steps')).gridTemplateColumns.split(' ').length === 1"))
        check(group, "移动端首屏仅含可见单行文字且保留充足留白", js("(() => {const hero=document.querySelector('.hero'),title=document.querySelector('#heroTitle'),r=title.getBoundingClientRect();return hero.children.length===1&&parseFloat(getComputedStyle(title).fontSize)>=18&&r.left>=0&&r.right<=innerWidth+1&&hero.getBoundingClientRect().height>r.height*4})()"))
        def mobile_ai_and_glass_targets() -> bool:
            page.evaluate("window.DiguaCatalog.select('glass-toast-stack',{scroll:false,share:false,focusDetail:false})")
            ai_ok = page.locator("[data-ai-preset]").first.evaluate("el => el.getBoundingClientRect().height >= 40")
            glass_ok = page.locator("#catalogPreview > #glassToastStack").evaluate("""el => {
                const outer = el.getBoundingClientRect();
                return outer.left >= 0 && outer.right <= innerWidth + 1 && el.scrollWidth <= el.clientWidth + 1 &&
                    [...el.querySelectorAll('button')].every(button => {
                        const r = button.getBoundingClientRect();
                        return r.width >= 43.5 && r.height >= 43.5;
                    });
            }""")
            return ai_ok and glass_ok
        check(group, "移动端 AI 预设与目录玻璃组件操作易于触控", mobile_ai_and_glass_targets)
        check(group, "移动端代码与指令不撑破页面", js("[...document.querySelectorAll('#start pre,#start code')].every(e=>e.getBoundingClientRect().right<=innerWidth+1)"))
        check(group, "移动端页尾改为单列", js("getComputedStyle(document.querySelector('.footer')).gridTemplateColumns.split(' ').length === 1"))

        # 81—90 可访问性与键盘
        group = "可访问性"
        check(group, "所有图片都有 alt 语义", js("[...document.images].every(img=>img.hasAttribute('alt'))"))
        page.set_viewport_size({"width": 1440, "height": 1000})
        page.evaluate("window.scrollTo(0,0)")
        def catalog_accessibility() -> bool:
            axe_clean(".hero")
            page.locator('[data-template-tab="afterglow"]').click()
            page.wait_for_function("document.querySelector('#afterglowStage').pool")
            axe_clean("#templates")
            slugs = js("[...document.querySelectorAll('.catalog__item')].map(el => el.dataset.slug)")
            for slug in slugs:
                page.evaluate("slug => window.DiguaCatalog.select(slug,{scroll:false,share:false,focusDetail:false})", slug)
                axe_clean("#library")
            return True
        check(group, "首屏、浮光完整作品与全部 115 个目录条目无严重或关键 axe 违规", catalog_accessibility)
        check(group, "快速开始与 AI 区无严重或关键 axe 违规", lambda: axe_clean("#start"))
        page.locator("#templateShowcase").scroll_into_view_if_needed()
        for name in ("portal", "console", "profile", "platform", "glass"):
            page.locator(f'[data-template-tab="{name}"]').click()
            check(group, f"{name} 模板无严重或关键 axe 违规", lambda name=name: axe_clean(f'#templateShowcase [data-template-page="{name}"]'))
        def search_escape_focus() -> bool:
            page.locator("#componentSearchButton").click()
            page.keyboard.press("Escape")
            focus_restored = not page.locator("#componentPalette").is_visible() and js("document.activeElement.id === 'componentSearchButton'")
            tabs_valid = js("[...document.querySelectorAll('[data-template-tab]')].every(t=>t.getAttribute('role')==='tab'&&t.hasAttribute('aria-selected'))")
            removed = (page.locator("#musicDock, #musicToggle, #musicPanel, #musicFrame, #guide, audio, video, iframe").count() == 0
                       and "知我" not in page.locator("body").inner_text()
                       and "BV1T5MXzAEkr" not in page.content()
                       and js("typeof window.DiguaMusic === 'undefined'")
                       and page.locator("#afterglowPlayer, #afterglowPlayerUnit").evaluate_all("els => els.every(el => !el.running)"))
            guide = page.locator('.topbar__nav a[href="https://github.com/D-Robotics/digua-ui"]')
            guide.focus()
            guide_keyboard = js("document.activeElement === document.querySelector('.topbar__nav a[href=\"https://github.com/D-Robotics/digua-ui\"]')")
            return focus_restored and tabs_valid and removed and guide_keyboard
        check(group, "搜索 Escape 恢复焦点、模板语义、GitHub 键盘焦点、旧媒体移除与浮光未自动播放", search_escape_focus)
        def reduced_motion_hero() -> bool:
            page.evaluate("window.scrollTo(0,0)")
            page.wait_for_timeout(250)
            page.evaluate("window.DiguaCatalog.select('micro-status',{scroll:false,share:false,focusDetail:false})")
            selectors = (
                ".dg-split .char", ".ambient-scene__orb--orange", ".ambient-scene__orb--neutral", ".ambient-scene__pointer",
                ".micro-pulse > i", ".micro-wave > i", ".micro-progress__value",
            )
            animations_off = js("selectors => selectors.every(selector => getComputedStyle(document.querySelector(selector)).animationName === 'none')", list(selectors))
            hero_static = js("""[...document.querySelectorAll('#heroTitle .char')].every(el => {
                const style = getComputedStyle(el);
                return style.animationName === 'none' && style.opacity === '1' && (style.transform === 'none' || style.transform === 'matrix(1, 0, 0, 1, 0, 0)');
            })""")
            content_visible = js("""[...document.querySelectorAll('.quick-launch__steps article,.ai-launch__intro,.ai-launch__console')].every(el => {
                const style = getComputedStyle(el);
                return style.opacity === '1' && (style.transform === 'none' || style.transform === 'matrix(1, 0, 0, 1, 0, 0)');
            })""")
            ambient_static = js("getComputedStyle(document.querySelector('.ambient-scene__orb--orange')).translate === 'none' && getComputedStyle(document.querySelector('.ambient-scene__orb--neutral')).translate === 'none'")
            no_planet = page.locator(".hero canvas, .terra-globe").count() == 0 and js("typeof window.DiguaTerra === 'undefined'")
            glass_static = js("getComputedStyle(document.querySelector('.glass-toast-item')).animationName === 'none' && getComputedStyle(document.querySelector('#glassTiltCard')).transform === 'none' && getComputedStyle(document.querySelector('#glassTiltCard .glass-tilt-card__inner')).transitionDuration === '0s'")
            liquid_static = js("[...document.querySelectorAll('.dg-liquid-selection')].length === 2 && [...document.querySelectorAll('.dg-liquid-selection')].every(el => getComputedStyle(el).transitionDuration === '0s' && getComputedStyle(el).animationName === 'none' && getComputedStyle(el).getPropertyValue('--dg-liquid-scale-x').trim() === '1' && getComputedStyle(el).getPropertyValue('--dg-liquid-scale-y').trim() === '1')")
            media_removed = page.locator("audio, video, iframe, #musicDock, .music-toggle").count() == 0
            afterglow_static = js("""(() => {
                const stage = document.querySelector('#afterglowStage');
                return stage.motion === false && stage.hasAttribute('data-still') &&
                    getComputedStyle(stage).getPropertyValue('--ag-drift').trim() === 'paused' &&
                    document.querySelector('#afterglowMotion').getAttribute('aria-pressed') === 'false';
            })()""")
            return animations_off and hero_static and no_planet and content_visible and ambient_static and glass_static and liquid_static and media_removed and afterglow_static
        check(group, "减少动态下首屏、全站、玻璃、浮光与液态透镜降级且无旧媒体运行时", reduced_motion_hero)

        # 91—100 发布物、数据口径与合规
        group = "发布与合规"
        def release_archives() -> bool:
            version = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))["version"]
            archive = ROOT / "dist" / f"digua-ui-v{version}.zip"
            npm_archive = ROOT / "dist" / f"digua-ui-{version}.tgz"
            assert archive.is_file() and archive.stat().st_size > 1000, archive
            assert npm_archive.is_file() and npm_archive.stat().st_size > 1000, npm_archive
            with zipfile.ZipFile(archive) as bundle:
                assert bundle.testzip() is None
                names = bundle.namelist()
                required = {
                    "digua-ui/scripts/afterglow.js",
                    "digua-ui/scripts/afterglow-gallery.js",
                    "digua-ui/styles/afterglow.css",
                    "digua-ui/AFTERGLOW-LICENSE.txt",
                }
                assert required.issubset(names), required.difference(names)
                license_text = bundle.read("digua-ui/AFTERGLOW-LICENSE.txt").decode("utf-8")
                assert "Copyright (c) 2026 夏夏的AI灵感" in license_text and "MIT License" in license_text
            with tarfile.open(npm_archive, mode="r:gz") as bundle:
                npm_license = bundle.extractfile("package/AFTERGLOW-LICENSE.txt")
                assert npm_license and "Copyright (c) 2026 夏夏的AI灵感" in npm_license.read().decode("utf-8")
            return (page.locator("#diguaPackage, #downloadPackage").count() == 0
                    and "__DIGUA_PACKAGE_BASE64__" not in page.content()
                    and js("window.Afterglow && window.Afterglow.palettes.includes('digua') && window.Afterglow.colorMap.digua.accent === '#FF5125'"))
        check(group, "发行 ZIP 与 npm tarball 包含浮光运行时和 MIT 许可且单文件不内嵌 ZIP", release_archives)
        check(group, "单文件内所有官方 Logo 均已内嵌", js("[...document.querySelectorAll('.official-mark,.official-logo,.brand__official-logo')].every(img=>img.src.startsWith('data:image/'))"))
        check(group, "发布页无未内嵌的本地资源链接", js("document.querySelectorAll('img[src^=\"./assets\"],script[src^=\"./scripts\"],link[href^=\"./styles\"],link[href^=\"./tokens\"]').length === 0"))
        check(group, "首屏不含图形、地理数据或虚构可用率", page.locator(".hero canvas, .hero img, .hero svg").count() == 0 and "99.98% AVAILABILITY" not in text(".hero"))
        check(group, "源码、构建清单与 AI 清单均无星球运行时代码", not (ROOT / "scripts/globe.js").exists() and not (ROOT / "styles/globe.css").exists() and "globe.js" not in (ROOT / "index.html").read_text(encoding="utf-8") and json.loads((ROOT / "ai-manifest.json").read_text(encoding="utf-8"))["portalHero"]["type"] == "kinetic-typography")
        def dark_logo_variants() -> bool:
            original = js("document.documentElement.getAttribute('data-theme')")
            initial_title_color = js("getComputedStyle(document.querySelector('#heroTitle')).color")
            if original != "dark":
                page.locator("#themeToggle").click()
                page.wait_for_function("document.documentElement.getAttribute('data-theme') === 'dark'")
            topbar_light_hidden = not page.locator(".topbar .logo-variant--light").is_visible()
            topbar_white_visible = page.locator(".topbar .logo-variant--dark").is_visible()
            dark_title_color = js("getComputedStyle(document.querySelector('#heroTitle')).color")
            title_visible = js("[...document.querySelectorAll('#heroTitle .char')].every(el=>getComputedStyle(el).opacity==='1') && getComputedStyle(document.querySelector('#heroTitle .accent-char')).color !== getComputedStyle(document.querySelector('#heroTitle')).color")
            hero_surface = page.locator(".hero").evaluate("el => getComputedStyle(el).backgroundColor === 'rgba(0, 0, 0, 0)' && getComputedStyle(el).borderTopWidth === '0px'")
            color_changed = original == "dark" or initial_title_color != dark_title_color
            neutral_white = Image.open(ROOT / "assets" / "d-robotics-official-transparent-white.png").convert("RGBA")
            rgba = neutral_white.tobytes()
            neutral_pixels = [rgba[offset:offset + 3] for offset in range(0, len(rgba), 4) if rgba[offset + 3] > 200 and max(rgba[offset:offset + 3]) - min(rgba[offset:offset + 3]) < 12]
            white_ink = bool(neutral_pixels) and all(min(pixel) >= 245 for pixel in neutral_pixels)
            if original != "dark":
                page.locator("#themeToggle").click()
                page.wait_for_function("theme => document.documentElement.getAttribute('data-theme') === theme", arg=original)
            return topbar_light_hidden and topbar_white_visible and title_visible and hero_surface and color_changed and white_ink
        check(group, "深色主题切换白色透明字标且单行标题保持清晰可见", dark_logo_variants)
        check(group, "声明禁止未经授权修改与再分发", "不得修改、再分发" in text(".footer__legal"))
        def legal_with_afterglow() -> bool:
            legal = text(".footer__legal")
            return ("品牌资产保留全部权利" in legal
                    and "浮光功能适配自 Afterglow" in legal
                    and "夏夏的AI灵感" in legal and "AFTERGLOW-LICENSE.txt" in legal
                    and all(term not in legal for term in ("《知我》", "哔哩哔哩", "BV1T5MXzAEkr", "不托管音频")))
        check(group, "明确 MIT 不覆盖品牌资产、旧音乐声明已移除且 Afterglow 权属完整", legal_with_afterglow)
        def machine_files() -> bool:
            manifest = json.loads((ROOT / "ai-manifest.json").read_text(encoding="utf-8"))
            llms = (ROOT / "llms.txt").read_text(encoding="utf-8")
            return (manifest["schemaVersion"] == "1.0" and manifest["portalExamples"] == 115
                    and manifest["searchableExamples"] == 121 and manifest["kineticComponents"] == 30
                    and manifest["catalogGroups"] == 8 and manifest["interfaceElements"] == 12
                    and manifest["microStatusTiles"] == 6 and len(manifest["businessTemplates"]) == 6
                    and manifest["businessTemplates"][-1] == "浮光联动展台"
                    and manifest["glassPlatformModules"] == 11 and manifest["glassEffectWidgets"] == 4
                    and manifest["glassEffectWidgetLocation"] == "spatial catalog group"
                    and manifest["showcase"]["automaticTour"] is False and manifest["showcase"]["templateTabs"] == 6
                    and manifest["liquidSelection"]["sharedLenses"] == 2
                    and manifest["liquidSelection"]["runtimeDependencies"] == []
                    and manifest["codeExamples"]["syntaxHighlighting"] is True
                    and manifest["codeExamples"]["copyUsesPlainSource"] is True
                    and manifest["integrationGuide"]["inPageSection"] is False
                    and manifest["integrationGuide"]["destination"] == "https://github.com/D-Robotics/digua-ui"
                    and "backgroundMusic" not in manifest
                    and manifest["afterglow"]["palette"] == "digua"
                    and manifest["afterglow"]["accent"] == "#FF5125"
                    and len(manifest["afterglow"]["catalogComponents"]) == 4
                    and manifest["afterglow"]["stableNpmApiAdded"] is False
                    and manifest["afterglow"]["licenseFile"] == "AFTERGLOW-LICENSE.txt"
                    and manifest["intellectualProperty"]["thirdPartyNotices"] == ["AFTERGLOW-LICENSE.txt"]
                    and manifest["verification"]["browserChecks"] == 53
                    and manifest["verification"]["deterministicBrowserChecks"] == 53
                    and manifest["verification"]["fullPageReviewChecks"] == 100
                    and "liveMediaChecks" not in manifest["verification"]
                    and "DiguaProvider" in llms and "115 个目录条目" in llms and "121 个可检索示例" in llms
                    and "液态玻璃" in llms and "不连接任何金融服务" in llms
                    and "不请求外部音频文件" in llms and "不恢复旧《知我》" in llms
                    and "Afterglow" in llms and "品牌与知识产权" in llms)
        check(group, "AI 清单与上下文文件真实有效", machine_files)
        def versions_match() -> bool:
            package = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))
            manifest = json.loads((ROOT / "ai-manifest.json").read_text(encoding="utf-8"))
            return package["version"] == manifest["version"] == text(".version-pill").removeprefix("v")
        check(group, "包、AI 清单与门户版本一致", versions_match)

        browser.close()

    passed = sum(1 for item in results if item["passed"])
    report = {
        "url": BASE_URL,
        "total": len(results),
        "passed": passed,
        "failed": len(results) - passed,
        "results": results,
    }
    REPORT.parent.mkdir(parents=True, exist_ok=True)
    REPORT.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"SUMMARY {passed}/{len(results)} · report={REPORT}")
    if len(results) != 100:
        raise AssertionError(f"审查项数量必须为 100，实际为 {len(results)}")
    if passed != 100:
        raise SystemExit(1)


if __name__ == "__main__":
    main()

#!/usr/bin/env python3
"""Digua UI 全页 100 项确定性审查；每项独立记录，不以截图替代断言。"""
from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Callable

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
        check(group, "元描述包含组件库与 AI 接入", "组件库" in js("document.querySelector('meta[name=description]').content") and "AI" in js("document.querySelector('meta[name=description]').content"))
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
        check(group, "首屏副文案优先说明安装、组件与四套模板", "复制一条命令开始使用" in text(".hero__sub") and "可交互组件" in text(".hero__sub") and "四套完整业务模板" in text(".hero__sub"))
        check(group, "品牌使命与官网一致", "加速机器智能进化" in text(".robotics-context__mission") and "促进人机和谐伴生" in text(".robotics-context__mission"))
        check(group, "产品语境覆盖芯片、套件与软件", all(term in text(".robotics-context") for term in ("旭日", "RDK®开发者套件", "RDK OS", "NodeHub", "RDK Studio")))
        check(group, "品牌信息链接到官方关于页", page.locator('a[href="https://d-robotics.cc/aboutDg"]').count() == 1)
        check(group, "页尾明确品牌权属、版权年份与许可边界", "不在 Digua UI 代码的 MIT 许可范围内" in text(".footer__legal") and "深圳地瓜机器人有限公司" in text(".footer__legal") and "2023–2026" in text(".footer__legal"))

        # 11—20 信息架构与阅读顺序
        group = "信息架构"
        check(group, "主导航第一项是快速开始", page.locator(".topbar__nav a").first.get_attribute("href") == "#start")
        check(group, "快速开始位于设计基础之前", js("document.querySelector('#start').compareDocumentPosition(document.querySelector('#palette')) === Node.DOCUMENT_POSITION_FOLLOWING"))
        check(group, "DEMO 巡览位于组件库之前", js("document.querySelector('#templates').compareDocumentPosition(document.querySelector('#library')) === Node.DOCUMENT_POSITION_FOLLOWING"))
        check(group, "组件库位于设计基础与详细指南之前", js("document.querySelector('#library').compareDocumentPosition(document.querySelector('#palette')) === Node.DOCUMENT_POSITION_FOLLOWING && document.querySelector('#library').compareDocumentPosition(document.querySelector('#guide')) === Node.DOCUMENT_POSITION_FOLLOWING"))
        check(group, "全页只有一个 h1", page.locator("h1").count() == 1)
        check(group, "六个主要使用章节均有可见 h2", js("['#startTitle','#templates .section__title','#catalogTitle','#palette .section__title','#tokens .section__title','#guide .section__title'].every(selector => { const el=document.querySelector(selector); return el && !!(el.offsetWidth || el.offsetHeight); })"))
        check(group, "所有页内锚点都有目标", js("[...document.querySelectorAll('a[href^=\"#\"]')].every(a => a.getAttribute('href') === '#' || document.querySelector(a.getAttribute('href')))"))
        check(group, "所有 DOM id 唯一", js("(() => {const ids=[...document.querySelectorAll('[id]')].map(e=>e.id);return new Set(ids).size===ids.length})()"))
        check(group, "快速开始标题直接说明三步接入", "三步" in text("#startTitle"))
        check(group, "页尾可返回快速开始与 AI 助手", page.locator('.footer__links a[href="#start"]').count() == 1 and page.locator('.footer__links a[href="#ai"]').count() == 1)

        # 21—30 人工接入路径
        group = "人工接入"
        check(group, "快速安装命令完整", text("#codeQuickNpm").strip() == "npm install digua-ui antd react react-dom")
        check(group, "详细指南安装命令一致", "npm install digua-ui antd react react-dom" in text("#codeNpm"))
        check(group, "快速主题示例包含 Provider", "DiguaProvider" in text("#codeQuickTsx"))
        check(group, "详细示例包含正式样式入口", "digua-ui/styles.css" in text("#codeTsx"))
        check(group, "验证命令包含类型与构建", "typecheck" in text("#codeQuickVerify") and "build" in text("#codeQuickVerify"))
        check(group, "快速区标明 React 版本", "React 18/19" in text(".quick-launch__steps"))
        check(group, "快速区标明 antd 版本", "antd 5.10+/6" in text(".quick-launch__steps"))
        download_command = text("#codeDownload")
        canonical_download = "https://digua-ai.d-robotics.cc/p/6prg4uhznd/raw" in download_command
        local_download = bool(os.environ.get("DIGUA_TEST_URL")) and BASE_URL.split("?")[0] in download_command
        check(group, "完整工程入口与当前单文件下载地址正确", page.locator("#downloadPackage").is_visible() and (canonical_download or local_download))
        check(group, "GitHub 正式仓库入口不少于两处", page.locator('a[href="https://github.com/D-Robotics/digua-ui"]').count() >= 2)
        check(group, "npm 正式包入口不少于两处", page.locator('a[href="https://www.npmjs.com/package/digua-ui"]').count() >= 2)

        # 31—40 AI 原生接入
        group = "AI 接入"
        check(group, "AI 接入助手在快速开始区可见", page.locator("#ai").is_visible())
        check(group, "提供三种 AI 任务预设", page.locator("[data-ai-preset]").count() == 3)
        check(group, "默认指令包含实际安装命令", "npm install digua-ui antd react react-dom" in text("#codeAi"))
        check(group, "默认指令包含品牌资产边界", "官方 Logo" in text("#codeAi") and "MIT" in text("#codeAi"))
        page.locator('[data-ai-preset="generate"]').click()
        check(group, "生成任务包含正式数据组件", "DataGrid" in text("#codeAi") and "MetricCard" in text("#codeAi"))
        check(group, "生成任务要求标记演示数据", "演示数据" in text("#codeAi"))
        page.locator('[data-ai-preset="audit"]').click()
        check(group, "迁移任务覆盖三档响应式", "375/768/1440px" in text("#codeAi"))
        page.locator('[data-ai-preset="integrate"]').click()
        check(group, "可恢复默认接入任务", "请在当前项目中接入 Digua UI" in text("#codeAi"))
        check(group, "提供 llms.txt 机器上下文", page.locator('a[href$="llms.txt"]').count() == 1)
        check(group, "提供 ai-manifest.json 清单", page.locator('a[href$="ai-manifest.json"]').count() == 1)

        # 41—50 组件目录、搜索与复制
        group = "组件与搜索"
        check(group, "组件目录包含八组与 77 个条目", page.locator(".catalog__group").count() == 8 and page.locator(".catalog__item").count() == 77 and text("#catalogCount") == "77 个目录条目")
        check(group, "默认只展示 Button 一个真实组件块", page.locator("#catalogPreview > .component-block").count() == 1 and page.locator("#catalogPreview #loadingDemo").is_visible() and page.locator('.catalog__item[aria-current="true"]').get_attribute("data-slug") == "button")
        def split_entries() -> bool:
            page.evaluate("window.DiguaCatalog.select('input',{scroll:false,share:false,focusDetail:false})")
            input_ok = page.locator("#catalogPreview .dg-field:visible").count() == 3 and page.locator("#catalogPreview #demoTask").is_visible()
            page.evaluate("window.DiguaCatalog.select('select',{scroll:false,share:false,focusDetail:false})")
            select_ok = page.locator("#catalogPreview .dg-field:visible").count() == 1 and not page.locator("#catalogPreview #demoTask").is_visible()
            page.evaluate("window.DiguaCatalog.select('modal',{scroll:false,share:false,focusDetail:false})")
            return input_ok and select_ok and page.locator("#catalogPreview .demo-row > .dg-btn:visible").count() == 1 and page.locator("#catalogPreview #openModal").is_visible()
        check(group, "Input / Select / Overlay 混合演示按条目拆分", split_entries)
        def directory_keyboard() -> bool:
            search = page.locator("#catalogSearch")
            search.fill("表格")
            filtered = page.locator(".catalog__item:visible").count() == 2 and text("#catalogCount") == "2 / 77 个条目"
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
            page.evaluate("window.DiguaCatalog.select('data-grid',{scroll:false,share:false,focusDetail:false})")
            page.locator("#catalogCodeTab").click()
            code_ok = page.locator("#catalogCode").is_visible() and 'id="demoGrid"' in text("#catalogCodeText")
            page.locator("#catalogCodeTab").press("ArrowRight")
            api_ok = page.locator("#catalogApi").is_visible() and "DataGrid" in text("#catalogApiTitle")
            page.locator("#catalogPreviewTab").click()
            return code_ok and api_ok and page.locator("#catalogPreview #demoGrid").is_visible()
        check(group, "预览、代码与说明面板支持键盘切换", detail_panels)
        page.locator("#componentSearchButton").click()
        check(group, "全局搜索覆盖 77 个目录条目与四套模板", page.locator("#componentPalette").is_visible() and "81 个可检索示例" in text("#commandResultCount"))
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
            page.locator("#heroInstallCopy").click()
            page.wait_for_function("document.querySelector('#heroInstallCopy').textContent.includes('已复制')")
            install_ok = page.locator("#installCopy.is-copied use[href='#i-check']").count() == 1 and page.locator("#heroInstallCopy.is-copied use[href='#i-check']").count() == 1
            page.locator("#copyAiPrimary").click()
            page.wait_for_function("document.querySelector('#aiCopyStatus').textContent.includes('已复制')")
            return install_ok and "已复制" in text("#aiCopyStatus")
        check(group, "顶部、首屏与 AI 指令复制均有成功反馈", copy_feedbacks)

        # 51—60 DEMO 巡览与业务模板交互
        group = "DEMO 巡览"
        check(group, "四套模板进入同一巡览，旧总览不再占位", page.locator("[data-template-tab]").count() == 4 and page.locator("#demoTourNext").is_visible() and page.locator("#templateOverview").is_hidden() and page.locator("[data-template-card]:visible").count() == 0)
        def tour_controls() -> bool:
            page.locator('[data-template-tab="portal"]').click()
            manual = page.locator("#demoTourPlay").get_attribute("aria-pressed") == "false"
            page.locator("#demoTourNext").click()
            next_ok = text("#demoTourStatus") == "算力控制台 · 02 / 04" and page.locator('#templateShowcase [data-template-page="console"]').is_visible()
            page.locator("#demoTourPrevious").click()
            return manual and next_ok and text("#demoTourStatus") == "机器智能门户 · 01 / 04"
        check(group, "减少动态偏好下手动巡览，前后切换与状态同步", tour_controls)
        page.locator('[data-template-tab="console"]').click()
        check(group, "巡览选项卡进入控制台完整作品", page.locator('#templateShowcase [data-template-page="console"]').is_visible() and page.locator('[data-template-tab="console"]').get_attribute("aria-selected") == "true")
        page.locator('#templateShowcase [data-console-nav="训练任务"]').click()
        check(group, "控制台侧栏与页头同步", text("#consoleTemplateTitle") == "训练任务")
        page.locator('[data-template-tab="profile"]').click()
        switch = page.locator('#templateShowcase [data-template-page="profile"] .dg-switch').first
        checked = switch.get_attribute("aria-checked")
        switch.click()
        check(group, "个人中心开关状态可操作", switch.get_attribute("aria-checked") != checked)
        page.locator('[data-template-tab="platform"]').click()
        page.locator('#templateShowcase [data-platform-filter="control"]').click()
        check(group, "算法分类过滤结果准确", page.locator("#templateShowcase [data-algorithm]:visible").count() == 1)
        page.locator("#platformSearch").fill("not-found")
        check(group, "算法无结果时显示空态", page.locator("#platformEmpty").is_visible())
        page.locator("#platformSearch").fill("")
        page.locator('#templateShowcase [data-platform-filter="all"]').click()
        page.locator('[data-viewport-set="mobile"]').click()
        check(group, "模板移动视口状态生效", page.locator("#templateShowcase").get_attribute("data-viewport") == "mobile")
        def mobile_templates_fit() -> bool:
            for name in ("portal", "console", "profile", "platform"):
                page.locator(f'[data-template-tab="{name}"]').click()
                metrics = page.locator("#templateCanvas").evaluate("el => ({client:el.clientWidth,scroll:el.scrollWidth})")
                assert metrics["scroll"] <= metrics["client"] + 1, f"{name}: {metrics}"
            return True
        check(group, "四套模板窄屏均无横向溢出", mobile_templates_fit)
        def fullscreen_cycle() -> bool:
            page.locator("#templateFullscreen").click()
            opened = page.locator("#templateShowcase").evaluate("el => el.classList.contains('is-fullscreen')")
            page.keyboard.press("Escape")
            return opened and not page.locator("#templateShowcase").evaluate("el => el.classList.contains('is-fullscreen')")
        check(group, "模板全屏与 Escape 退出正常", fullscreen_cycle)
        page.locator('[data-viewport-set="desktop"]').click()
        page.locator('[data-template-tab="portal"]').click()

        # 61—70 桌面布局
        group = "桌面布局"
        page.set_viewport_size({"width": 1440, "height": 1000})
        page.evaluate("window.scrollTo(0,0)")
        check(group, "1440px 页面无横向溢出", js("document.documentElement.scrollWidth <= innerWidth + 1"))
        check(group, "顶栏 Logo 完整位于视口内", js("(() => {const r=document.querySelector('.topbar .brand').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth})()"))
        check(group, "首屏桌面双栏且宣言两行均无孤字", js("(() => {const a=document.querySelector('.hero__copy').getBoundingClientRect(),b=document.querySelector('.hero__preview').getBoundingClientRect(),first=[...document.querySelectorAll('#heroTitle > .char')],accent=[...document.querySelectorAll('#heroTitle .accent-char')];return b.left>a.left&&Math.abs(a.top-b.top)<160&&new Set(first.map(e=>Math.round(e.getBoundingClientRect().top))).size===1&&new Set(accent.map(e=>Math.round(e.getBoundingClientRect().top))).size===1})()"))
        def orange_planet_hero() -> bool:
            ambient_ready = page.locator(".ambient-scene__orb").count() == 2 and page.locator(".ambient-scene__pointer").count() == 1
            glass_material = js("getComputedStyle(document.querySelector('.topbar')).backdropFilter.includes('blur')")
            terra_ready = js("document.querySelector('#terraGlobeCanvas').dataset.ready === 'true' && window.DiguaTerra.getState().renderer === 'layered-webgl' && window.DiguaTerra.getState().textureSamples >= 500000 && window.DiguaTerra.getState().landTexels > 100000 && window.DiguaTerra.getState().cloudTexels > 20000 && window.DiguaTerra.getState().surfacePixels > 50000 && window.DiguaTerra.getState().terrainNormalMap && window.DiguaTerra.getState().independentClouds && window.DiguaTerra.getState().cloudShadows && window.DiguaTerra.getState().atmosphericRim")
            canvas_size = js("(() => {const c=document.querySelector('#terraGlobeCanvas');return c.width>0&&c.height>0&&c.clientWidth>0&&c.clientHeight>0})()")
            return page.locator("#heroInstallCopy").is_visible() and page.locator('.hero__scroll[href="#start"]').is_visible() and ambient_ready and glass_material and terra_ready and canvas_size
        check(group, "首屏提供一键复制、玻璃光场与可交互分层暖色类地行星", orange_planet_hero)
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
        check(group, "768px 首屏改为单栏", js("document.querySelector('.hero__copy').getBoundingClientRect().bottom < document.querySelector('.hero__preview').getBoundingClientRect().top"))
        check(group, "768px AI 助手改为单栏", js("document.querySelector('.ai-launch__intro').getBoundingClientRect().bottom <= document.querySelector('.ai-launch__console').getBoundingClientRect().top + 1"))
        page.set_viewport_size({"width": 390, "height": 844})
        check(group, "390px 页面、顶栏与品牌 2×2 布局无横向溢出", js("document.documentElement.scrollWidth <= innerWidth + 1 && document.querySelector('.topbar__right').getBoundingClientRect().right<=innerWidth && getComputedStyle(document.querySelector('.robotics-context')).gridTemplateColumns.split(' ').length===2 && Math.abs(document.querySelector('.robotics-context__mission').getBoundingClientRect().width-document.querySelector('.robotics-context').getBoundingClientRect().width)<=2.1 && new Set([...document.querySelectorAll('#heroTitle .accent-char')].map(e=>Math.round(e.getBoundingClientRect().top))).size === 1"))
        def mobile_catalog_controls() -> bool:
            toggle = page.locator("#catalogMobileToggle")
            default_closed = page.locator("#catalogSidebar").is_hidden() and toggle.get_attribute("aria-expanded") == "false"
            toggle.click()
            opened = page.locator("#catalogSidebar").is_visible() and page.locator("#catalogMobileClose").is_visible()
            page.locator("#catalogMobileClose").click()
            return default_closed and opened and page.locator("#catalogSidebar").is_hidden() and toggle.get_attribute("aria-expanded") == "false"
        check(group, "390px 目录默认收起，展开后可从可见按钮关闭", mobile_catalog_controls)
        check(group, "390px 三步接入改为单列", js("getComputedStyle(document.querySelector('.quick-launch__steps')).gridTemplateColumns.split(' ').length === 1"))
        check(group, "移动端首屏主按钮与星球暂停按钮至少 44px 高", page.locator(".hero__actions .dg-btn--lg").evaluate("el => el.getBoundingClientRect().height >= 44") and page.locator("#terraGlobeToggle").evaluate("el => el.getBoundingClientRect().height >= 44"))
        check(group, "移动端 AI 预设按钮易于触控", page.locator("[data-ai-preset]").first.evaluate("el => el.getBoundingClientRect().height >= 40"))
        check(group, "移动端代码与指令不撑破页面", js("[...document.querySelectorAll('#start pre,#start code')].every(e=>e.getBoundingClientRect().right<=innerWidth+1)"))
        check(group, "移动端页尾改为单列", js("getComputedStyle(document.querySelector('.footer')).gridTemplateColumns.split(' ').length === 1"))

        # 81—90 可访问性与键盘
        group = "可访问性"
        check(group, "所有图片都有 alt 语义", js("[...document.images].every(img=>img.hasAttribute('alt'))"))
        page.set_viewport_size({"width": 1440, "height": 1000})
        page.evaluate("window.scrollTo(0,0)")
        def catalog_accessibility() -> bool:
            axe_clean(".hero")
            axe_clean("#templates")
            slugs = js("[...document.querySelectorAll('.catalog__item')].map(el => el.dataset.slug)")
            for slug in slugs:
                page.evaluate("slug => window.DiguaCatalog.select(slug,{scroll:false,share:false,focusDetail:false})", slug)
                axe_clean("#library")
            return True
        check(group, "首屏、DEMO 巡览与全部 77 个目录条目无严重或关键 axe 违规", catalog_accessibility)
        check(group, "快速开始与 AI 区无严重或关键 axe 违规", lambda: axe_clean("#start"))
        page.locator("#templateShowcase").scroll_into_view_if_needed()
        for index, name in enumerate(("portal", "console", "profile", "platform"), start=84):
            page.locator(f'[data-template-tab="{name}"]').click()
            check(group, f"{name} 模板无严重或关键 axe 违规", lambda name=name: axe_clean(f'#templateShowcase [data-template-page="{name}"]'))
        def search_escape_focus() -> bool:
            page.locator("#componentSearchButton").click()
            page.keyboard.press("Escape")
            return not page.locator("#componentPalette").is_visible() and js("document.activeElement.id === 'componentSearchButton'")
        check(group, "搜索 Escape 关闭并恢复焦点", search_escape_focus)
        check(group, "模板选项卡角色与选中状态完整", js("[...document.querySelectorAll('[data-template-tab]')].every(t=>t.getAttribute('role')==='tab'&&t.hasAttribute('aria-selected'))"))
        def reduced_motion_hero() -> bool:
            page.evaluate("window.scrollTo(0,0)")
            page.wait_for_timeout(250)
            terra_initial = js("window.DiguaTerra.getState()")
            page.wait_for_timeout(300)
            terra_stable = js("window.DiguaTerra.getState()")
            terra_static = terra_initial["paused"] and terra_stable["paused"] and terra_stable["rotation"] == terra_initial["rotation"] and terra_stable["frames"] == terra_initial["frames"]
            page.locator("#terraGlobeCanvas").focus()
            page.keyboard.press("ArrowRight")
            terra_manual = js("window.DiguaTerra.getState().rotation") != terra_initial["rotation"]
            page.evaluate("window.DiguaCatalog.select('micro-status',{scroll:false,share:false,focusDetail:false})")
            selectors = (
                ".dg-split .char", ".terra-globe", ".hero__scroll-track i",
                ".ambient-scene__orb--orange", ".ambient-scene__orb--neutral", ".ambient-scene__pointer",
                ".micro-pulse > i", ".micro-wave > i", ".micro-progress__value",
            )
            animations_off = js("selectors => selectors.every(selector => getComputedStyle(document.querySelector(selector)).animationName === 'none')", list(selectors))
            content_visible = js("""[...document.querySelectorAll('.quick-launch__steps article,.ai-launch__intro,.ai-launch__console')].every(el => {
                const style = getComputedStyle(el);
                return style.opacity === '1' && (style.transform === 'none' || style.transform === 'matrix(1, 0, 0, 1, 0, 0)');
            })""")
            ambient_static = js("getComputedStyle(document.querySelector('.ambient-scene__orb--orange')).translate === 'none' && getComputedStyle(document.querySelector('.ambient-scene__orb--neutral')).translate === 'none'")
            return animations_off and terra_static and terra_manual and content_visible and ambient_static
        check(group, "减少动态偏好下首屏、星球与滚动动效全部降级且保留手动旋转", reduced_motion_hero)

        # 91—100 发布物、数据口径与合规
        group = "发布与合规"
        check(group, "完整工程 ZIP 已内嵌且非占位符", js("document.querySelector('#diguaPackage').textContent.length > 1000 && !document.querySelector('#diguaPackage').textContent.includes('__DIGUA_PACKAGE_BASE64__')"))
        check(group, "单文件内所有官方 Logo 均已内嵌", js("[...document.querySelectorAll('.official-mark,.official-logo,.brand__official-logo')].every(img=>img.src.startsWith('data:image/'))"))
        check(group, "发布页无未内嵌的本地资源链接", js("document.querySelectorAll('img[src^=\"./assets\"],script[src^=\"./scripts\"],link[href^=\"./styles\"],link[href^=\"./tokens\"]').length === 0"))
        check(group, "首屏明确标记程序地形与非地图数据", "程序地形" in text(".hero__preview-caption") and "非地图数据" in text(".hero__preview-caption") and "不表示真实地理边界" in page.locator("#terraGlobeCanvas").get_attribute("aria-label"))
        check(group, "星球使用分层程序纹理、不含地理数据或真实可用率", js("window.DiguaTerra.getState().renderer === 'layered-webgl' && window.DiguaTerra.getState().textureSamples >= 500000 && window.DiguaTerra.getState().terrainNormalMap && window.DiguaTerra.getState().independentClouds && window.DiguaTerra.getState().atmosphericRim && !document.querySelector('#terraGlobeCanvas').src") and "99.98% AVAILABILITY" not in text(".hero"))
        def dark_logo_variants() -> bool:
            original = js("document.documentElement.getAttribute('data-theme')")
            if original != "dark":
                page.locator("#themeToggle").click()
                page.wait_for_function("document.documentElement.getAttribute('data-theme') === 'dark'")
            topbar_light_hidden = not page.locator(".topbar .logo-variant--light").is_visible()
            topbar_white_visible = page.locator(".topbar .logo-variant--dark").is_visible()
            terra_surface = page.locator("#terraGlobe").evaluate("el => getComputedStyle(el).backgroundColor === 'rgba(0, 0, 0, 0)' && getComputedStyle(el).borderTopWidth === '0px'")
            fixed_dark_surface = terra_surface
            neutral_white = Image.open(ROOT / "assets" / "d-robotics-official-transparent-white.png").convert("RGBA")
            rgba = neutral_white.tobytes()
            neutral_pixels = [rgba[offset:offset + 3] for offset in range(0, len(rgba), 4) if rgba[offset + 3] > 200 and max(rgba[offset:offset + 3]) - min(rgba[offset:offset + 3]) < 12]
            white_ink = bool(neutral_pixels) and all(min(pixel) >= 245 for pixel in neutral_pixels)
            if original != "dark":
                page.locator("#themeToggle").click()
                page.wait_for_function("theme => document.documentElement.getAttribute('data-theme') === theme", arg=original)
            return topbar_light_hidden and topbar_white_visible and fixed_dark_surface and white_ink
        check(group, "深色主题切换白色透明字标且星球画布保持无边框透明背景", dark_logo_variants)
        check(group, "声明禁止未经授权修改与再分发", "不得修改、再分发" in text(".footer__legal"))
        check(group, "明确 MIT 不覆盖品牌资产", "品牌资产保留全部权利" in text(".footer__legal"))
        def machine_files() -> bool:
            manifest = json.loads((ROOT / "ai-manifest.json").read_text(encoding="utf-8"))
            llms = (ROOT / "llms.txt").read_text(encoding="utf-8")
            return (manifest["schemaVersion"] == "1.0" and manifest["portalExamples"] == 77
                    and manifest["catalogGroups"] == 8 and manifest["interfaceElements"] == 12
                    and manifest["microStatusTiles"] == 6 and manifest["verification"]["browserChecks"] == 41
                    and "DiguaProvider" in llms and "77 个目录条目" in llms and "品牌与知识产权" in llms)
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

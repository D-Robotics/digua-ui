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
        check(group, "作品集宣言围绕机器智能且无孤立句号", "让机器的复杂" in text("#heroTitle") and "落成指尖的清澈" in text("#heroTitle") and not text("#heroTitle").rstrip().endswith("。"))
        check(group, "文学化副文案保留作品集与 RDK 产品语境", "以组件为字" in text(".hero__sub") and "界面作品集" in text(".hero__sub") and "旭日" in text(".hero__sub") and "RDK" in text(".hero__sub"))
        check(group, "品牌使命与官网一致", "加速机器智能进化" in text(".robotics-context__mission") and "促进人机和谐伴生" in text(".robotics-context__mission"))
        check(group, "产品语境覆盖芯片、套件与软件", all(term in text(".robotics-context") for term in ("旭日", "RDK®开发者套件", "RDK OS", "NodeHub", "RDK Studio")))
        check(group, "品牌信息链接到官方关于页", page.locator('a[href="https://d-robotics.cc/aboutDg"]').count() == 1)
        check(group, "页尾明确品牌权属、版权年份与许可边界", "不在 Digua UI 代码的 MIT 许可范围内" in text(".footer__legal") and "深圳地瓜机器人有限公司" in text(".footer__legal") and "2023–2026" in text(".footer__legal"))

        # 11—20 信息架构与阅读顺序
        group = "信息架构"
        check(group, "主导航第一项是快速开始", page.locator(".topbar__nav a").first.get_attribute("href") == "#start")
        check(group, "快速开始位于设计基础之前", js("document.querySelector('#start').compareDocumentPosition(document.querySelector('#palette')) === Node.DOCUMENT_POSITION_FOLLOWING"))
        check(group, "组件库位于业务模板之前", js("document.querySelector('#library').compareDocumentPosition(document.querySelector('#templates')) === Node.DOCUMENT_POSITION_FOLLOWING"))
        check(group, "业务模板位于详细指南之前", js("document.querySelector('#templates').compareDocumentPosition(document.querySelector('#guide')) === Node.DOCUMENT_POSITION_FOLLOWING"))
        check(group, "全页只有一个 h1", page.locator("h1").count() == 1)
        check(group, "主要章节均有明确 h2", page.locator("main section.section > .section__head > h2").count() == 13)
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

        # 41—50 组件、搜索与复制
        group = "组件与搜索"
        check(group, "保留组件分类、精选入口、动态序曲与十二组界面元素", page.locator("section[data-cat]").count() == 9 and page.locator("[data-gallery-target]").count() == 6 and page.locator("#motionPrelude .micro-tile").count() == 6 and page.locator("#elements .element-card").count() == 12)
        check(group, "组件示例总数为 71", text("#catCount") == "71 个组件")
        check(group, "分类工具栏包含全部与九类", page.locator(".catbar__item").count() == 10)
        def category_filter() -> bool:
            page.evaluate("window.scrollTo({top:document.querySelector('#library').offsetTop-140,behavior:'instant'})")
            page.locator('[data-cat="form"].catbar__item').click()
            visible = page.locator("#form").is_visible() and not page.locator("#basic").is_visible() and "cat=form" in page.url
            page.locator('[data-cat="all"].catbar__item').click()
            restored = visible and page.locator("#basic").is_visible() and "cat=" not in page.url
            page.locator('[data-gallery-target="sceneLens"]').click()
            gallery_opened = page.locator("#spatial").is_visible() and not page.locator("#motion").is_visible() and "cat=spatial" in page.url
            page.locator('[data-cat="all"].catbar__item').click()
            return restored and gallery_opened and page.locator("#basic").is_visible()
        check(group, "分类筛选 / URL 分享与精选画廊定位正常", category_filter)
        page.locator("#componentSearchButton").click()
        check(group, "组件搜索对话框可打开", page.locator("#componentPalette").is_visible())
        page.locator("#componentSearchInput").fill("DataGrid")
        check(group, "DataGrid 有真实检索结果", page.locator("#componentResults .command-result").count() > 0)
        page.locator("#componentSearchInput").press("Enter")
        page.wait_for_timeout(100)
        check(group, "搜索定位后关闭并高亮目标", not page.locator("#componentPalette").is_visible() and page.locator(".component-block.is-command-target").count() == 1)
        page.keyboard.press("Control+k")
        page.locator("#componentSearchInput").fill("个人中心")
        page.locator("#componentSearchInput").press("Enter")
        page.wait_for_timeout(100)
        check(group, "模板可通过键盘检索定位", page.locator('#templateShowcase [data-template-page="profile"]').is_visible())
        page.evaluate("window.scrollTo(0,0)")
        page.locator("#installCopy").click()
        page.wait_for_function("document.querySelector('#installCopy').textContent.includes('已复制')")
        page.locator("#heroInstallCopy").click()
        page.wait_for_function("document.querySelector('#heroInstallCopy').textContent.includes('已复制')")
        check(group, "顶部与首屏安装复制均有文字、图标与成功态反馈", "已复制" in text("#installCopy") and "已复制" in text("#heroInstallCopy") and page.locator("#installCopy.is-copied use[href='#i-check']").count() == 1 and page.locator("#heroInstallCopy.is-copied use[href='#i-check']").count() == 1)
        page.locator("#copyAiPrimary").click()
        page.wait_for_function("document.querySelector('#aiCopyStatus').textContent.includes('已复制')")
        check(group, "AI 指令一键复制有明确反馈", "已复制" in text("#aiCopyStatus"))

        # 51—60 业务模板交互
        group = "业务模板"
        check(group, "提供四套模板选项卡与四个总览入口", page.locator("[data-template-tab]").count() == 4 and page.locator("[data-template-open]").count() == 4)
        check(group, "四个完整模板生成无重复 ID 的只读总览", page.locator("[data-template-page]").count() == 8 and page.locator(".template-overview__scale[inert][aria-hidden='true']").count() == 4 and page.locator(".template-overview__scale [id]").count() == 0)
        page.locator('[data-template-open="console"]').click()
        check(group, "总览进入控制台完整作品并恢复选项卡焦点", page.locator('#templateShowcase [data-template-page="console"]').is_visible() and page.locator('[data-template-tab="console"]').evaluate("el => document.activeElement === el"))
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
        def apple_glass_hero() -> bool:
            ambient_ready = page.locator(".ambient-scene__orb").count() == 2 and page.locator(".ambient-scene__pointer").count() == 1
            glass_material = js("getComputedStyle(document.querySelector('.topbar')).backdropFilter.includes('blur') && getComputedStyle(document.querySelector('.preview-card')).backdropFilter.includes('blur')")
            return page.locator("#heroInstallCopy").is_visible() and page.locator('.hero__scroll[href="#start"]').is_visible() and ambient_ready and glass_material
        check(group, "首屏提供一键复制、下滑接入与苹果玻璃光场", apple_glass_hero)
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
        check(group, "390px 页面、画廊、模板总览与品牌 2×2 布局无横向溢出", js("document.documentElement.scrollWidth <= innerWidth + 1 && [...document.querySelectorAll('.feature-card,.template-overview-card')].every(e=>e.getBoundingClientRect().right<=innerWidth+1) && getComputedStyle(document.querySelector('.robotics-context')).gridTemplateColumns.split(' ').length===2 && Math.abs(document.querySelector('.robotics-context__mission').getBoundingClientRect().width-document.querySelector('.robotics-context').getBoundingClientRect().width)<=2.1 && new Set([...document.querySelectorAll('#heroTitle .accent-char')].map(e=>Math.round(e.getBoundingClientRect().top))).size === 1"))
        check(group, "390px 顶栏品牌与工具均不溢出", js("(() => {const r=document.querySelector('.topbar').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&document.querySelector('.topbar__right').getBoundingClientRect().right<=innerWidth})()"))
        check(group, "390px 三步接入改为单列", js("getComputedStyle(document.querySelector('.quick-launch__steps')).gridTemplateColumns.split(' ').length === 1"))
        check(group, "移动端首屏主按钮至少 44px 高", page.locator(".hero__actions .dg-btn--lg").evaluate("el => el.getBoundingClientRect().height >= 44"))
        check(group, "移动端 AI 预设按钮易于触控", page.locator("[data-ai-preset]").first.evaluate("el => el.getBoundingClientRect().height >= 40"))
        check(group, "移动端代码与指令不撑破页面", js("[...document.querySelectorAll('#start pre,#start code')].every(e=>e.getBoundingClientRect().right<=innerWidth+1)"))
        check(group, "移动端页尾改为单列", js("getComputedStyle(document.querySelector('.footer')).gridTemplateColumns.split(' ').length === 1"))

        # 81—90 可访问性与键盘
        group = "可访问性"
        check(group, "所有图片都有 alt 语义", js("[...document.images].every(img=>img.hasAttribute('alt'))"))
        page.set_viewport_size({"width": 1440, "height": 1000})
        page.evaluate("window.scrollTo(0,0)")
        check(group, "首屏、动态序曲、界面元素、精选画廊与模板总览无严重或关键 axe 违规", lambda: axe_clean(".hero") and axe_clean("#motionPrelude") and axe_clean("#elements") and axe_clean("#featured") and axe_clean("#templateOverview"))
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
            selectors = (
                ".dg-split .char", ".hero__preview .preview-card", ".hero__preview .chart-line",
                ".hero__preview .chart-area", ".workbench__live i", ".hero__scroll-track i",
                ".ambient-scene__orb--orange", ".ambient-scene__orb--neutral", ".ambient-scene__pointer",
                ".micro-pulse > i", ".micro-wave > i", ".micro-progress__value",
            )
            animations_off = js("selectors => selectors.every(selector => getComputedStyle(document.querySelector(selector)).animationName === 'none')", list(selectors))
            scan_off = js("getComputedStyle(document.querySelector('.workbench__chart'), '::after').animationName === 'none'")
            content_visible = js("""[...document.querySelectorAll('.quick-launch__steps article,.ai-launch__intro,.ai-launch__console')].every(el => {
                const style = getComputedStyle(el);
                return style.opacity === '1' && (style.transform === 'none' || style.transform === 'matrix(1, 0, 0, 1, 0, 0)');
            })""")
            ambient_static = js("getComputedStyle(document.querySelector('.ambient-scene__orb--orange')).translate === 'none' && getComputedStyle(document.querySelector('.ambient-scene__orb--neutral')).translate === 'none'")
            return animations_off and scan_off and content_visible and ambient_static
        check(group, "减少动态偏好下首屏与滚动动效全部降级", reduced_motion_hero)

        # 91—100 发布物、数据口径与合规
        group = "发布与合规"
        check(group, "完整工程 ZIP 已内嵌且非占位符", js("document.querySelector('#diguaPackage').textContent.length > 1000 && !document.querySelector('#diguaPackage').textContent.includes('__DIGUA_PACKAGE_BASE64__')"))
        check(group, "单文件内所有官方 Logo 均已内嵌", js("[...document.querySelectorAll('.official-mark,.official-logo,.brand__official-logo')].every(img=>img.src.startsWith('data:image/'))"))
        check(group, "发布页无未内嵌的本地资源链接", js("document.querySelectorAll('img[src^=\"./assets\"],script[src^=\"./scripts\"],link[href^=\"./styles\"],link[href^=\"./tokens\"]').length === 0"))
        check(group, "首屏明确标记示意数据", "示意数据" in text(".hero__preview-caption") and "非真实集群" in text(".hero__preview-caption"))
        check(group, "首屏不再宣称真实可用率", "99.98% AVAILABILITY" not in text(".hero"))
        def dark_logo_variants() -> bool:
            original = js("document.documentElement.getAttribute('data-theme')")
            if original != "dark":
                page.locator("#themeToggle").click()
                page.wait_for_function("document.documentElement.getAttribute('data-theme') === 'dark'")
            topbar_light_hidden = not page.locator(".topbar .logo-variant--light").is_visible()
            topbar_white_visible = page.locator(".topbar .logo-variant--dark").is_visible()
            fixed_dark_mark = page.locator(".workbench__product .official-mark--on-dark").is_visible()
            neutral_white = Image.open(ROOT / "assets" / "d-robotics-official-transparent-white.png").convert("RGBA")
            rgba = neutral_white.tobytes()
            neutral_pixels = [rgba[offset:offset + 3] for offset in range(0, len(rgba), 4) if rgba[offset + 3] > 200 and max(rgba[offset:offset + 3]) - min(rgba[offset:offset + 3]) < 12]
            white_ink = bool(neutral_pixels) and all(min(pixel) >= 245 for pixel in neutral_pixels)
            if original != "dark":
                page.locator("#themeToggle").click()
                page.wait_for_function("theme => document.documentElement.getAttribute('data-theme') === theme", arg=original)
            return topbar_light_hidden and topbar_white_visible and fixed_dark_mark and white_ink
        check(group, "深色主题切换白色透明字标且固定深色区保持一致", dark_logo_variants)
        check(group, "声明禁止未经授权修改与再分发", "不得修改、再分发" in text(".footer__legal"))
        check(group, "明确 MIT 不覆盖品牌资产", "品牌资产保留全部权利" in text(".footer__legal"))
        def machine_files() -> bool:
            manifest = json.loads((ROOT / "ai-manifest.json").read_text(encoding="utf-8"))
            llms = (ROOT / "llms.txt").read_text(encoding="utf-8")
            return manifest["schemaVersion"] == "1.0" and "DiguaProvider" in llms and "品牌与知识产权" in llms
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

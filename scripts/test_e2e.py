#!/usr/bin/env python3
"""Digua UI 发布物浏览器验收；需 Python Playwright 与本地静态服务。"""
from __future__ import annotations

import os
from pathlib import Path
import tarfile
import tempfile
import zipfile

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
BASE_URL = os.environ.get("DIGUA_TEST_URL", "http://127.0.0.1:8931/dist/digua-ui.html")
ARTIFACTS = ROOT / "dist"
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


def main() -> None:
    with sync_playwright() as p:
        launch_options = {"headless": True}
        if os.environ.get("DIGUA_CHROMIUM_EXECUTABLE"):
            launch_options["executable_path"] = os.environ["DIGUA_CHROMIUM_EXECUTABLE"]
        browser = p.chromium.launch(**launch_options)
        context = browser.new_context(viewport={"width": 1440, "height": 1000}, accept_downloads=True)
        page = context.new_page()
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
        page.goto(BASE_URL, wait_until="domcontentloaded", timeout=60000)
        page.wait_for_timeout(1800)

        run("页面标题与 v1.3.0 版本", lambda: (
            page.locator("head > title").evaluate("el => el.textContent.includes('Digua UI')") and
            page.locator(".version-pill").inner_text() == "v1.3.0"
        ) or (_ for _ in ()).throw(AssertionError("标题或版本不符")))
        run("正式 React 包安装命令与 Provider 示例", lambda: (
            "npm install digua-ui antd react react-dom" in page.locator("#codeNpm").inner_text() and
            page.locator('a[href="https://github.com/D-Robotics/digua-ui"]').count() >= 2 and
            "DiguaProvider" in page.locator("#codeTsx").inner_text() and
            "digua-ui/styles.css" in page.locator("#codeTsx").inner_text()
        ) or (_ for _ in ()).throw(AssertionError("正式包接入信息不完整")))

        run("9 个组件分类与 71 计数", lambda: (
            page.locator("section[data-cat]").count() == 9 and
            page.locator("#catCount").inner_text() == "71 个组件"
        ) or (_ for _ in ()).throw(AssertionError("分类或计数不符")))

        def category_test() -> None:
            page.evaluate("window.scrollTo({top: document.querySelector('#library').offsetTop - 140, behavior: 'instant'})")
            page.wait_for_timeout(150)
            page.locator('.catbar__item[data-cat="form"]').click()
            assert page.locator("#form").is_visible() and not page.locator("#basic").is_visible()
            assert page.locator("#catCount").inner_text() == "16 个组件"
            assert "cat=form" in page.url
            page.reload(wait_until="domcontentloaded", timeout=60000)
            page.wait_for_timeout(300)
            assert page.locator("#form").is_visible() and not page.locator("#basic").is_visible()
            assert page.locator('.catbar__item[data-cat="form"]').get_attribute("aria-pressed") == "true"
            page.locator('.catbar__item[data-cat="all"]').click()
            assert page.locator("#basic").is_visible() and page.locator("#blocks").is_visible()
            assert "cat=" not in page.url
        run("分类切换 / URL 分享 / 刷新恢复", category_test)

        def featured_gallery_test() -> None:
            assert page.locator("[data-gallery-target]").count() == 6
            page.locator('[data-gallery-target="sceneLens"]').click()
            assert page.locator("#spatial").is_visible() and not page.locator("#motion").is_visible()
            assert "cat=spatial" in page.url
            assert page.locator("#sceneLens").evaluate("el => (el.closest('.component-block') || el).classList.contains('is-command-target')")
            page.locator('[data-gallery-target="expandSearch"]').click()
            assert page.locator("#motion").is_visible() and not page.locator("#spatial").is_visible()
            assert "cat=motion" in page.url
            page.locator('.catbar__item[data-cat="all"]').click()
        run("六组精选画廊跳转真实示例", featured_gallery_test)

        def theme_test() -> None:
            before = page.locator("html").get_attribute("data-theme")
            page.locator("#themeToggle").click()
            page.wait_for_function("before => document.documentElement.getAttribute('data-theme') !== before", arg=before)
            assert page.locator("html").evaluate("el => el.style.getPropertyValue('--dg-theme-x')") != ""
            page.locator("#themeToggle").click()
            page.wait_for_function("before => document.documentElement.getAttribute('data-theme') === before", arg=before)
        run("明暗主题切换与圆形过渡", theme_test)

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
            page.locator('[data-hero-view="jobs"]').click()
            assert page.locator("#heroMetricALabel").inner_text() == "任务完成率"
            assert "96.2" in page.locator("#heroMetricA").inner_text()
            assert page.locator("#heroChartTitle").inner_text() == "任务吞吐趋势"
            page.locator('[data-hero-view="nodes"]').click()
            assert page.locator("#heroMetricCLabel").inner_text() == "未恢复告警"
            page.locator('[data-hero-view="overview"]').click()
        run("阅读进度 / 安装复制 / 首屏实时视图", premium_interaction_test)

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

        def motion_prelude_test() -> None:
            assert page.locator("#motionPrelude .micro-tile").count() == 6
            page.locator("#motionPrelude").scroll_into_view_if_needed()
            page.wait_for_function("document.querySelector('#motionPrelude [data-ticker]').textContent === '128'")
            assert page.locator(".micro-pulse > i").first.evaluate("el => getComputedStyle(el).animationName") != "none"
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
        run("六组动态组件 / Ticker / 开关 / 部署状态机", motion_prelude_test)

        def interface_elements_test() -> None:
            assert page.locator("#elements .element-card").count() == 12
            assert page.locator('.hero__metric [data-ticker="83"]').count() == 1
            page.locator("#elements").scroll_into_view_if_needed()
            page.locator("#elementAction").click()
            page.wait_for_function("document.querySelector('#elementAction').dataset.state === 'success'")
            assert page.locator("#elementActionLabel").inner_text() == "运行成功"
            page.locator("#elementRange").evaluate("el => { el.value = 72; el.dispatchEvent(new Event('input', {bubbles:true})); }")
            assert page.locator("#elementRangeValue").inner_text() == "72"
            assert "72%" in page.locator("#elementRange").get_attribute("aria-valuetext")
            page.locator('[data-element-segment="训练"]').click()
            assert page.locator("#elementSegmentValue").inner_text() == "训练视图"
            page.locator("#elementStepUp").click()
            assert page.locator("#elementStepValue").inner_text() == "33"
            page.locator("#elementStepDown").click()
            assert page.locator("#elementStepValue").inner_text() == "32"
            page.locator('[data-element-choice]').nth(1).click()
            assert "3 项" in page.locator("#elementChoiceCount").inner_text()
            page.locator("#elementSkeletonToggle").click()
            assert page.locator("#elementSkeleton").get_attribute("aria-busy") == "true"
            page.locator("#elementSkeletonToggle").click()
            assert page.locator("#elementSkeleton").get_attribute("aria-busy") == "false"
            page.locator("#elementToastClose").click()
            assert "is-visible" not in page.locator("#elementToast").get_attribute("class")
            page.locator("#elementToastReplay").click()
            assert "is-visible" in page.locator("#elementToast").get_attribute("class")
            page.locator('[data-element-page="2"]').click()
            assert "第 2 页" in page.locator("#elementPageLabel").inner_text()
            page.locator("#elementPageNext").click()
            assert page.locator("#elementPageNext").is_disabled()
            page.locator("#elementStatusRun").click()
            page.wait_for_function("document.querySelector('#elementHealthBadge').dataset.state === 'success'")
            assert page.locator("#elementHealthBadge").inner_text() == "运行正常"
            page.locator("#elementPlay").click()
            assert page.locator("#elementGlassCard").get_attribute("data-playing") == "false"
            assert "已暂停" in page.locator("#elementPlayStatus").inner_text()
            page.locator("#elementPlay").click()
            page.locator("#elementCopy").click()
            page.wait_for_function("document.querySelector('#elementCopy').classList.contains('is-copied')")
            assert "已复制" in page.locator("#elementCopyStatus").inner_text()
            page.locator("#elementOrbitReplay").click()
            assert "重播" in page.locator("#elementOrbitStatus").inner_text()
        run("12 组界面元素 / 滑动 / 选择 / 加载 / 玻璃 / 反馈", interface_elements_test)

        def template_overview_test() -> None:
            assert page.locator("[data-template-card]").count() == 4
            assert page.locator(".template-overview__scale").count() == 4
            assert page.locator(".template-overview__scale[inert][aria-hidden='true']").count() == 4
            assert page.locator(".template-overview__scale [id]").count() == 0
            assert page.locator("#templateOverview [data-template-page='console']").count() == 1
            page.locator('[data-template-open="console"]').click()
            assert page.locator('#templateShowcase [data-template-page="console"]').is_visible()
            assert page.locator('[data-template-tab="console"]').get_attribute("aria-selected") == "true"
            assert page.locator('[data-template-tab="console"]').evaluate("el => document.activeElement === el")
        run("四套真实模板总览 / 去 ID / 只读 / 进入完整作品", template_overview_test)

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
            page.locator("#componentSearchInput").fill("DataGrid")
            assert page.locator("#componentResults .command-result").count() > 0
            page.locator("#componentSearchInput").press("Enter")
            page.wait_for_timeout(120)
            assert not page.locator("#componentPalette").is_visible()
            assert page.locator(".component-block.is-command-target").count() == 1
            page.keyboard.press("Control+k")
            page.locator("#componentSearchInput").fill("个人中心")
            page.locator("#componentSearchInput").press("Enter")
            page.wait_for_timeout(120)
            assert page.locator('#templateShowcase [data-template-page="profile"]').is_visible()
            page.locator("#componentSearchButton").click()
            page.locator("#componentSearchInput").fill("节点步进器")
            page.locator("#componentSearchInput").press("Enter")
            page.wait_for_timeout(120)
            assert page.locator(".element-card.is-command-target").count() == 1
        run("组件搜索 / 键盘定位 / 模板检索", command_palette_test)

        def template_accessibility_test() -> None:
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
                page.locator("#elements").scroll_into_view_if_needed()
                page.wait_for_timeout(300)
                assert_axe("#elements")
                page.locator("#templateShowcase").scroll_into_view_if_needed()
                page.wait_for_timeout(700)
                for template_name in ("portal", "console", "profile", "platform"):
                    page.locator(f'[data-template-tab="{template_name}"]').click()
                    page.wait_for_timeout(500)
                    assert_axe("#templateShowcase")
            finally:
                page.emulate_media(reduced_motion="no-preference")
        run("首屏与四套模板稳定帧 axe 审计", template_accessibility_test)

        def table_flip_test() -> None:
            page.locator("#sortUsage").click()
            assert page.locator("#demoTable tbody tr").first.locator("td").first.inner_text() == "node-a01"
            assert page.locator("#demoTable tbody tr.dg-flip-row").count() > 0
            page.wait_for_timeout(420)
        run("表格排序 FLIP 连续重排", table_flip_test)

        def form_test() -> None:
            page.locator("#demoForm button[type=submit]").click()
            assert page.locator("#formNameErr").is_visible()
            page.locator("#formName").fill("yolo-world-v4")
            page.locator("#formMail").fill("hanks@d-robotics.cc")
            page.locator("#demoForm button[type=submit]").click()
            assert not page.locator("#formNameErr").is_visible()
            page.locator('.dg-number__btn[data-step="1"]').click()
            assert page.locator("#formEpoch").input_value() == "101"
        run("Form 校验与 InputNumber", form_test)

        def password_otp_test() -> None:
            page.locator("#pwdEye").click()
            assert page.locator("#demoPwd").get_attribute("type") == "text"
            inputs = page.locator("#demoOtp input")
            for i in range(6):
                inputs.nth(i).fill(str(i + 1))
            assert [inputs.nth(i).input_value() for i in range(6)] == ["1", "2", "3", "4", "5", "6"]
        run("Password 与 OTP", password_otp_test)

        def select_test() -> None:
            page.locator("#demoSelect .dg-select__trigger").click()
            page.locator("#demoSelect .dg-select__option").filter(has_text="RDK S100").click()
            assert "RDK S100" in page.locator("#demoSelect .dg-select__value").inner_text()
            page.locator("#cascCluster .dg-select__trigger").click()
            page.locator("#cascCluster .dg-select__option").filter(has_text="X5").click()
            assert page.locator("#cascNode .dg-select__value").inner_text() == "node-b01"
            page.locator("#cascNode .dg-select__trigger").click()
            page.locator("#cascNode .dg-select__option").filter(has_text="node-b02").click()
            assert page.locator("#cascNode .dg-select__value").inner_text() == "node-b02"
        run("Select 与动态 Cascader", select_test)

        def auto_date_rate_test() -> None:
            page.locator("#autoInput").fill("keypoint")
            assert page.locator("#autoMenu .dg-auto__item").count() == 2
            page.locator("#autoMenu .dg-auto__item").first.click()
            assert page.locator("#autoInput").input_value() == "keypoint-v2"
            page.locator("#dateInput").click()
            page.locator('.dg-date__day[aria-label="2026-12-20"]').click()
            assert page.locator("#dateInput").input_value() == "2026-12-20"
            page.locator('.dg-rate__star[aria-label="5 星"]').click()
            assert page.locator("#rateValue").inner_text() == "5 / 5"
        run("AutoComplete / DatePicker / Rate", auto_date_rate_test)

        def upload_test() -> None:
            with tempfile.NamedTemporaryFile(suffix=".zip") as tmp:
                tmp.write(b"digua")
                tmp.flush()
                page.locator("#uploadInput").set_input_files(tmp.name)
                assert Path(tmp.name).name in page.locator("#demoUpload strong").inner_text()
        run("Upload 文件反馈", upload_test)

        def navigation_test() -> None:
            page.locator("#dropdownTrigger").click()
            page.locator(".dg-dropdown__item").filter(has_text="克隆任务").click()
            assert not page.locator("#demoDropdown").evaluate("el => el.classList.contains('dg-dropdown--open')")
            page.locator("#sidebarToggle").click()
            assert page.locator("#demoSidebar").evaluate("el => el.classList.contains('dg-sidebar--collapsed')")
            page.locator("#demoSteps .dg-steps__item").nth(3).click()
            assert page.locator("#demoSteps .dg-steps__item").nth(3).get_attribute("data-state") == "current"
        run("Dropdown / Sidebar / Steps", navigation_test)

        def grid_test() -> None:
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
            page.locator("#popTrigger").click()
            assert page.locator(".dg-popconfirm__panel").is_visible()
            page.locator("#popCancel").click()
            page.locator("#notifyDemo").click()
            assert page.locator("#notifyStack .dg-notify").count() == 1
            page.locator("#openModal").click()
            assert page.locator("#modalOverlay").evaluate("el => el.classList.contains('dg-overlay--open')")
            page.keyboard.press("Escape")
            page.locator("#openDrawer").click()
            assert page.locator("#drawerOverlay").evaluate("el => el.classList.contains('dg-overlay--open')")
            page.keyboard.press("Escape")
        run("Popconfirm / Notification / Modal / Drawer", feedback_test)

        def portal_test() -> None:
            page.locator("#portalNext").click()
            page.wait_for_timeout(700)
            assert page.locator("#portalTitle").inner_text() == "调度，让每份算力就位"
            assert page.locator(".dg-portal-card.is-active").get_attribute("data-portal") == "1"
            page.locator("#demoPortal").focus()
            page.keyboard.press("ArrowRight")
            page.wait_for_timeout(700)
            assert page.locator(".dg-portal-card.is-active").get_attribute("data-portal") == "2"
        run("Portal 按钮与键盘切换", portal_test)

        def shared_test() -> None:
            page.locator("#sharedTrigger").click()
            page.locator("#sharedDetail").wait_for(state="visible", timeout=3000)
            page.locator("#sharedTrigger").wait_for(state="hidden", timeout=3000)
            assert page.locator("#sharedTrigger").get_attribute("aria-expanded") == "true"
            page.keyboard.press("Escape")
            page.locator("#sharedTrigger").wait_for(state="visible", timeout=3000)
        run("Shared Element 展开与 Escape 返回", shared_test)

        def island_test() -> None:
            page.locator("#islandTrigger").click()
            page.wait_for_function("document.querySelector('#dynamicIsland').classList.contains('is-open')", timeout=3000)
            page.locator("#islandDetail").wait_for(state="visible", timeout=3000)
            page.keyboard.press("Escape")
            page.locator("#islandDetail").wait_for(state="hidden", timeout=3000)
        run("Dynamic Island 形变与状态切换", island_test)

        def story_test() -> None:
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
            page.locator("#scrambleReplay").click()
            page.wait_for_timeout(900)
            assert page.locator("#scrambleText").inner_text() == "机器智能，有序进化。"
            page.locator("#typewriterReplay").click()
            page.wait_for_timeout(1600)
            assert page.locator("#typewriterText").inner_text() == "模型已部署，机器人开始理解真实世界。"
        run("Text Scramble 与 Typewriter 收敛", text_motion_test)

        def lens_test() -> None:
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
            page.mouse.move(box["x"] + box["width"] * .5, box["y"] + box["height"] * .5)
            page.mouse.down()
            page.mouse.move(box["x"] + box["width"] * .78, box["y"] + box["height"] * .5, steps=8)
            page.mouse.up()
            assert int(page.locator("#lensValue").inner_text()) > 65
            page.locator('[data-lens-set="50"]').click()
        run("Scene Lens 拖动 / 键盘 / 放大对齐", lens_test)

        def glass_layout_test() -> None:
            for width in (1440, 375):
                page.set_viewport_size({"width": width, "height": 900})
                card = page.locator(".dg-glass-token")
                card.scroll_into_view_if_needed()
                page.wait_for_timeout(150)
                metrics = card.evaluate("el => ({client: el.clientHeight, scroll: el.scrollHeight})")
                assert metrics["scroll"] <= metrics["client"] + 1, f"{width}px Glass Token 内容溢出：{metrics}"
                card_bottom = card.evaluate("el => el.getBoundingClientRect().bottom")
                last_bottom = card.locator(".type-row").last.evaluate("el => el.getBoundingClientRect().bottom")
                assert last_bottom <= card_bottom - 20, f"{width}px 最后一行越出卡片 padding"
            page.set_viewport_size({"width": 1440, "height": 1000})
        run("Glass Token 桌面 / 移动端无内容溢出", glass_layout_test)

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
                assert "digua-ui/release/digua-ui-1.3.0.tgz" in bundle.namelist()
                with bundle.open("digua-ui/release/digua-ui-1.3.0.tgz") as tarball:
                    with tarfile.open(fileobj=tarball, mode="r:gz") as npm_bundle:
                        npm_files = npm_bundle.getnames()
                        assert "package/lib/index.js" in npm_files
                        assert "package/lib/index.cjs" in npm_files
                        assert "package/lib/index.d.ts" in npm_files
                        assert "package/lib/index.css" in npm_files
        run("页面内完整工程 ZIP 下载", download_test)

        # 关键视觉截图：首屏、数据区、空间交互、滚动叙事、门户、接入区与移动端首屏。
        page.locator("#themeToggle").click() if page.locator("html").get_attribute("data-theme") == "dark" else None
        page.evaluate("document.getElementById('toastStack').innerHTML='';document.getElementById('notifyStack').innerHTML='';document.getElementById('packageStatus').textContent='ZIP 内不含 node_modules；正式包需安装 peer dependencies。';window.scrollTo(0,0)")
        if page.locator("#gridCheckAll").is_checked():
            page.locator("#gridCheckAll").evaluate("el => el.click()")
        page.screenshot(path=str(ARTIFACTS / "qa-desktop.png"), full_page=False)
        page.locator("#islandTrigger").click()
        page.locator("#searchExpand").click()
        page.wait_for_timeout(400)
        for selector, name in (("#basic", "qa-basic"), ("#demoTable", "qa-table"), ("#demoGrid", "qa-data"), ("#sharedDemo", "qa-shared"), (".dg-island-stage", "qa-island"), ("#scrollStory", "qa-story"), (".dg-search-stage", "qa-search"), ("#sceneLens", "qa-lens"), (".quick-launch__steps", "qa-copy-buttons"), ("#motionPrelude", "qa-motion-prelude"), ("#elements", "qa-elements"), ("#featured", "qa-featured-gallery"), ("#templateOverview", "qa-template-overview"), (".dg-quickstart >> nth=0", "qa-guide")):
            page.locator(selector).scroll_into_view_if_needed()
            page.wait_for_timeout(400)
            page.locator(selector).screenshot(path=str(ARTIFACTS / f"{name}.png"))
        page.locator("#searchInput").press("Escape")
        page.locator("#islandTrigger").click()
        page.locator("#demoPortal").scroll_into_view_if_needed()
        page.wait_for_timeout(500)
        page.locator("#demoPortal").screenshot(path=str(ARTIFACTS / "qa-portal.png"))
        for template_name in ("portal", "console", "profile", "platform"):
            page.locator(f'[data-template-tab="{template_name}"]').click()
            page.locator("#templateShowcase").scroll_into_view_if_needed()
            page.wait_for_timeout(350)
            page.locator("#templateShowcase").screenshot(path=str(ARTIFACTS / f"qa-template-{template_name}.png"))
        page.locator('[data-template-tab="portal"]').click()
        page.locator("#themeToggle").click()
        page.evaluate("window.scrollTo(0,0)")
        page.wait_for_timeout(350)
        page.screenshot(path=str(ARTIFACTS / "qa-dark.png"), full_page=False)
        page.locator("#themeToggle").click()

        def responsive_test() -> None:
            for width in (768, 390, 375):
                page.set_viewport_size({"width": width, "height": 900})
                page.evaluate("window.scrollTo(0,0)")
                page.wait_for_timeout(250)
                overflow = page.evaluate("document.documentElement.scrollWidth > window.innerWidth + 1")
                assert not overflow, f"{width}px 横向溢出"
                if width == 390:
                    context = page.locator(".robotics-context")
                    assert context.evaluate("el => getComputedStyle(el).gridTemplateColumns.split(' ').length === 2")
                    fits = context.evaluate("el => { const outer=el.getBoundingClientRect(), mission=el.querySelector('.robotics-context__mission').getBoundingClientRect(); return Math.abs(mission.width-outer.width)<=2.1 && [...el.querySelectorAll(':scope > a')].every(a=>a.getBoundingClientRect().right<=outer.right+1); }")
                    assert fits, "390px 品牌使命或产品入口溢出"
        run("768 / 390 / 375px 无页面横向溢出", responsive_test)
        page.screenshot(path=str(ARTIFACTS / "qa-mobile.png"), full_page=False)
        page.locator(".robotics-context").scroll_into_view_if_needed()
        page.wait_for_timeout(250)
        page.locator(".robotics-context").screenshot(path=str(ARTIFACTS / "qa-robotics-mobile.png"))
        page.locator("#motionPrelude").scroll_into_view_if_needed()
        page.wait_for_timeout(250)
        page.locator("#motionPrelude").screenshot(path=str(ARTIFACTS / "qa-motion-prelude-mobile.png"))
        page.locator("#elements").scroll_into_view_if_needed()
        page.wait_for_timeout(250)
        page.locator("#elements").screenshot(path=str(ARTIFACTS / "qa-elements-mobile.png"))
        page.locator(".feature-card--lens").scroll_into_view_if_needed()
        page.wait_for_timeout(250)
        page.locator(".feature-card--lens").screenshot(path=str(ARTIFACTS / "qa-featured-mobile.png"))
        page.locator("#templateOverview").scroll_into_view_if_needed()
        page.wait_for_timeout(250)
        page.locator('[data-template-card="console"]').screenshot(path=str(ARTIFACTS / "qa-overview-mobile.png"))
        page.locator("#sceneLens").scroll_into_view_if_needed()
        page.wait_for_timeout(300)
        page.locator("#sceneLens").screenshot(path=str(ARTIFACTS / "qa-lens-mobile.png"))
        page.locator("#scrollStory").scroll_into_view_if_needed()
        page.wait_for_timeout(250)
        page.locator("#scrollStory").screenshot(path=str(ARTIFACTS / "qa-story-mobile.png"))
        page.locator(".dg-search-stage").scroll_into_view_if_needed()
        page.locator("#searchExpand").click()
        page.wait_for_timeout(350)
        page.locator(".dg-search-stage").screenshot(path=str(ARTIFACTS / "qa-search-mobile.png"))
        page.locator("#searchInput").press("Escape")

        def reduced_motion_test() -> None:
            page.emulate_media(reduced_motion="reduce")
            page.reload(wait_until="domcontentloaded", timeout=60000)
            page.wait_for_timeout(500)
            assert page.locator(".dg-island__pulse i").evaluate("el => getComputedStyle(el).animationName") == "none"
            assert page.locator(".dg-lens__circle").evaluate("el => getComputedStyle(el,'::before').animationName") == "none"
            assert page.locator(".micro-pulse > i").first.evaluate("el => getComputedStyle(el).animationName") == "none"
            assert page.locator(".micro-wave > i").first.evaluate("el => getComputedStyle(el).animationName") == "none"
            assert page.locator(".micro-progress__value").evaluate("el => getComputedStyle(el).animationName") == "none"
            assert page.locator(".element-player__wave i").first.evaluate("el => getComputedStyle(el).animationName") == "none"
            assert page.locator(".element-orbit > i").evaluate("el => getComputedStyle(el).animationName") == "none"
            assert page.locator(".reveal").first.evaluate("el => getComputedStyle(el).opacity") == "1"
            page.locator("#elementOrbitReplay").click()
            assert "静态帧" in page.locator("#elementOrbitStatus").inner_text()
            page.locator("#microDeploy").click()
            page.wait_for_function("document.querySelector('#microDeploy').getAttribute('data-state') === 'success'")
            page.locator("#scrambleReplay").click()
            assert page.locator("#scrambleText").inner_text() == "机器智能，有序进化。"
            page.locator("#typewriterReplay").click()
            assert page.locator("#typewriterText").inner_text() == "模型已部署，机器人开始理解真实世界。"
        run("reduced-motion 动效降级", reduced_motion_test)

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
        raise SystemExit(1)


if __name__ == "__main__":
    main()

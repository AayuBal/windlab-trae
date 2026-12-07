# Phase 6 · 移动端竖屏响应式适配（< 768px，iPhone 390×844 基准）

> 目标：让同学在微信内置浏览器与手机端顺畅完成「欢迎卡 → 3D 交互 → 故障闯关提交工单 → 前测/后测导出」全流程。
> 严格约束：**桌面端（≥ 1024px）保持像素级不变**，所有改造均通过 `max-md:` 响应式断点或 `useIsMobile()` 条件渲染隔离，未触碰任何已有业务逻辑、物理模型、三环境、AI 引擎与前测/后测核心逻辑。

## 0. 基建与兜底

- **新增** `src/lib/useMediaQuery.ts`：提供 `useMediaQuery(query)` 与 `useIsMobile()`（`(max-width: 767px)`），客户端安全、SSR 友好。
- `index.html`：viewport 增加 `viewport-fit=cover`，适配刘海/灵动岛安全区。
- `src/index.css`：
  - `html, body, #root` 增加 `overflow-x: hidden`，杜绝任何分辨率下的意外水平滚动条。
  - 新增 `.no-scrollbar` 工具类（隐藏滚动条但保留滚动能力），用于移动端横向滑动条与抽屉内部。
  - 新增 `@media (max-width: 767px) { button { min-height: 36px; min-width: 36px; } }`，所有可点击按钮触控热区 ≥ 36×36px（仅作用于移动端，桌面端不受影响）。

## 1. 顶部导航栏（TopNav.tsx）

- 移动端改为**两行网格**：第一行左「风语 WindLab」紧凑 Logo、右「? 帮助 + 齿轮设置」；第二行全宽居中 3 个单行胶囊 Tab。通过 `max-md:grid max-md:grid-cols-2` 实现，`md:` 及以上仍为原 `flex justify-between` 单行布局，像素级不变。
- 所有导航 Tab 文案添加 `whitespace-nowrap shrink-0`，禁止汉字竖排折行；移动端 Tab `flex-1` 等分、`justify-center`，高度紧凑不遮挡下方内容，彻底消除水平溢出。

## 2. 右侧监测抽屉 → 移动端底部 Sheet（MonitorDrawer.tsx）

- 抽取 `DrawerBody` 共享组件（头部 + KPI + 双曲线 + 分段切换区），桌面侧抽屉与移动端底部 Sheet 共用同一内容体，避免逻辑分叉。
- 移动端（`useIsMobile()`）：
  - **默认收起**（`App.tsx` 中 `drawerOpen` 初始值取反 `!isMobile`），确保 3D 风机主体完整露出、可直接单指旋转 / 双指缩放。
  - 收起态：屏幕底部居中悬浮拉起按钮「实时数据 & AI 导师」。
  - 展开态：从底部滑出半屏面板 `w-full max-h-[75dvh]`，内部 `flex flex-col`，顶部圆角 + 拉起把手 + 关闭按钮，主体区域 `overflow-y-auto`；附带半透明遮罩，点击遮罩或把手即收起。
  - 闯关模式下通过 `pullUpBottomClass`  prop 将拉起按钮上移至 `bottom-[96px]`，避开底部全宽导引条。
- `App.tsx`：根容器移动端改用 `max-md:h-[100dvh]`，消除 iOS Safari 100vh 底部被工具栏遮挡的问题；左上悬浮列移动端下移至 `max-md:top-[108px]`，避开两行导航。

## 3. 底部控制 Dock 与 S0–S4 切换（Viewport3D.tsx）

- 抽取 `ScenarioBar` 组件（S0–S4 情景切换，含 `layoutId` 弹簧滑块）。
- 移动端：
  - 控制岛全宽铺开（`max-md:left-3 max-md:right-3 max-md:w-auto`）。
  - S0–S4 收进 Dock 底部作为独立一行，`overflow-x-auto no-scrollbar` 横向滑动可触达，与「机舱透视 / 环境 / 风速」互不重叠、不溢出 390px。
  - 桌面端原底部居中情景条保留，加 `hidden md:flex` 仅在 ≥768px 显示。
- 相机居中微平衡（`setDrawerInset`）仅在**非移动端**应用，移动端风机主体完整居中。
- 闯关进行中（`challengeRunning` prop，由 `App.tsx` 下传）移动端 Dock 上移至 `bottom-[148px]`，为底部导引条与 Sheet 拉起按钮让位；实验室移动端 Dock 位于 `bottom-[52px]`，位于底部拉起按钮上方。

## 4. 故障闯关导引条 & 诊断工单弹窗（重点）

**ChallengeGuideBar.tsx**
- 移动端改为**纵向紧凑卡片**：顶部行（故障图标 + 提示文案 `line-clamp-2` 两行截断 + 计时器），底部全宽醒目 CTA「填写诊断工单 (x/3)」；分隔线移动端隐藏。桌面端保持原单行胶囊布局不变。

**ChallengeView.tsx**
- 导引条定位移动端 `bottom-3 left-3 right-3` 全宽贴底，桌面端恢复 `md:bottom-4 md:left-[272px] md:right-[388px]/md:right-4`，绝不裁切出右侧屏幕。

**DiagnosisModal.tsx**
- 容器：`max-md:max-h-[90dvh] max-md:w-[calc(100vw-24px)]`，整体 `flex flex-col overflow-hidden`；桌面端保持 `w-[580px]`。
- 头部（标题 + 计时 + 关闭 ×）`shrink-0` 吸顶；中间 3 个选择区 + 遥测速览包进独立滚动容器 `flex-1 min-h-0 max-md:overflow-y-auto max-md:overscroll-contain`；底部「进度 x/3 + 提交诊断并评分」+ 提示 `shrink-0` 吸底。
- 选项卡片移动端**单列**（`grid-cols-1 md:grid-cols-4/5`）并**取消固定高度**（`min-h-[64px] md:h-[84px]`），彻底解决长文案被截断问题。

## 5. 前测 / 后测对比页（AssessmentView.tsx）

- 顶部 3 步进度条：移动端容器紧凑（`max-md:px-3 max-md:py-2 max-md:gap-1`），步骤标签移动端精简为短标签（前测 / 实训 / 后测，`md:hidden`），桌面端显示完整「① 前测 · 体验前」等；完整显示在 390px 内不向右裁切。
- 报告卡 4 列核心指标：移动端 `grid-cols-2 gap-3`，桌面端 `md:grid-cols-4 md:gap-2` 保持不变，留足呼吸感。
- 「复制 Markdown」「导出 JSON」按钮移动端 `flex-1 justify-center` 撑满、易于点击；内容区顶部 `max-md:pt-[108px]` 避开两行导航。

## 6. 防横向滚动兜底

见第 0 节：根节点 `overflow-x: hidden` + 移动端全局按钮触控热区 ≥ 36px。

## QuickGuide 移动端行为（App.tsx）

- 「快速上手 · 3 步体验」卡移动端在切换到 `故障闯关` / `前测对比` 时**自动隐藏**（`showGuide` 仅在实验室常驻，或桌面端闯关展示），绝不遮挡标题或按钮；实验室移动端保留窄卡（212px，未超屏）。

## 验证

- 执行 `npm run build`（`tsc -b && vite build`）：**TypeScript strict 与 Vite 打包零报错**，产物 `dist/assets/index-*.js 1586.99 kB / gzip 450.38 kB`、CSS `49.68 kB / gzip 8.73 kB`。
- 全程未改动：物理模型、三环境切换、AI 诊断引擎与回退逻辑、前测/后测题库与评分规则、闯关评分逻辑、3D 核心模型。
- 桌面端（≥ 1024px）所有新增类均以 `max-md:` 或 `md:` 隔离，`useIsMobile()` 分支在桌面端走原有渲染路径，保持像素级不变。

## 改动文件清单

| 类型 | 文件 |
| --- | --- |
| 新增 | `src/lib/useMediaQuery.ts` |
| 修改 | `index.html`、`src/index.css`、`src/App.tsx` |
| 修改 | `src/components/layout/TopNav.tsx`、`src/components/layout/MonitorDrawer.tsx` |
| 修改 | `src/components/viewport/Viewport3D.tsx` |
| 修改 | `src/components/challenge/ChallengeView.tsx`、`src/components/challenge/ChallengeGuideBar.tsx`、`src/components/challenge/DiagnosisModal.tsx` |
| 修改 | `src/components/assessment/AssessmentView.tsx` |
| 新增文档 | `docs/phase6.md` |

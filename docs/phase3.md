# Phase 3 开发与验证报告（风语 WindLab）

> 阶段目标：精准修复 Phase 2 验收发现的 5 个问题、补全「前测与后测」学习效果验证闭环、完成生产构建零报错验证。
> 日期：2026-12-07
> 约束基线：严格遵守根目录 [AI_RULES.md](../AI_RULES.md)——只动该动的代码、不破坏 Phase 1/2 已交付能力、不做登录注册、不做后端数据库，持久化仅用浏览器 `localStorage`。

---

## 一、改动总览

| 类别 | 文件 | 说明 |
| --- | --- | --- |
| 新增 | `AI_RULES.md` | 仓库开发铁律（改动边界 / 禁止项 / 验证约定） |
| 新增 | `src/lib/assessment.ts` | 前后测题库、评分、Markdown 与 localStorage 读写 |
| 新增 | `src/components/assessment/AssessmentView.tsx` | 前测 → 引导 → 后测 → 报告卡 3 步闭环视图 |
| 新增 | `docs/phase3.md` | 本报告 |
| 修改 | `src/components/layout/TopNav.tsx` | A1：AI 设置弹窗改 React Portal |
| 修改 | `src/lib/aiEngine.ts` | A2：诊断卡新增 `clue` 字段（苏格拉底线索） |
| 修改 | `src/components/ai/AiTutorPanel.tsx` | A2：闯关隐身模式下的苏格拉底引导态 |
| 修改 | `src/components/viewport/WindTurbineScene.ts` | A3：主轴透明碰撞热区 + 默认机位拉远 |
| 修改 | `src/components/scada/ChartPanel.tsx` | A4：标题栏图例插槽 + `LegendItem` |
| 修改 | `src/components/scada/PowerChart.tsx` | A4：实际/理论功率彩色图例 |
| 修改 | `src/components/scada/TempVibrationChart.tsx` | A4：油温/振动/阈值线彩色图例 |
| 修改 | `src/components/scada/KpiCards.tsx` | A4：数值 `whitespace-nowrap` + 自适应字号 |
| 修改 | `src/App.tsx` | 接入 `AssessmentView` 替换占位页 |
| 删除 | `src/components/layout/PlaceholderViews.tsx` | 占位页已被真实实现取代，移除死代码 |

未改动 `physics.ts` 的物理量级与阈值，未改动闯关评分 / 工单 / 远程引擎回退等 Phase 1/2 既有逻辑。

---

## 二、任务 A：Phase 2 验收问题精准修复

### A1. AI 引擎设置弹窗顶部裁切 → React Portal 居中

- 文件：[TopNav.tsx](../src/components/layout/TopNav.tsx)
- 改动：弹窗由原先渲染在 `<header>` 内部，改为 `createPortal(node, document.body)` 直接挂载到 `body`，遮罩使用 `fixed inset-0 z-50 flex items-center justify-center` 实现视口级水平 + 垂直居中。
- 增强：弹窗本体加 `max-h-[90vh] overflow-y-auto max-w-full`，小分辨率下可内部滚动而不被裁切；新增点击遮罩空白处关闭（内容区 `stopPropagation` 防误触）。
- 结果：任何分辨率下弹窗完整居中，不再受 header 层叠上下文或视口顶边影响。

### A2. 闯关防泄题 · 苏格拉底引导态

- 文件：[aiEngine.ts](../src/lib/aiEngine.ts)、[AiTutorPanel.tsx](../src/components/ai/AiTutorPanel.tsx)
- 判定来源：复用 `ChallengeContext` 的 `stealth`（`phase==='running' && viewMode==='challenge'`），不新增状态。
- 引擎侧：`AiDiagnosisCard` 新增可选 `clue` 字段，本地引擎在知识库里已有的 `clue`（科普/工程师双视角排查线索）基础上直接透出；远程引擎未返回线索时使用不含故障名称的通用苏格拉底四步引导兜底。
- 面板侧（`stealth===true` 时）：
  - 保留「① 异常证据链（实时值 vs 正常基线）」与「引导式排查线索」；
  - 顶部加琥珀色锁定提示条，底部用虚线锁定占位说明「② 根因排序 · ③ 物理解释 · ④ 处置步骤已锁定，提交评分后解锁」；
  - **不渲染**高置信度根因排名、物理解释正文与处置工单，彻底杜绝泄题。
- 自由仿真实验室 `stealth===false`，诊断卡维持四段式完整输出，行为不变。
- 提交评分后 `phase` 变为 `submitted`，`stealth` 自动转 false，完整根因与 `ResultModal` 标准工单随即解锁。

### A3. 3D 主轴难点击 & 叶尖微触顶

- 文件：[WindTurbineScene.ts](../src/components/viewport/WindTurbineScene.ts)
- 碰撞热区：在视觉主轴（半径 0.5、长 9）下挂载一个不可见圆柱（半径 1.15、长 10），材质 `MeshBasicMaterial { transparent:true, opacity:0, depthWrite:false }`。
  - `opacity:0` 物体仍可被 `Raycaster` 拾取，因此机舱透视模式下也能轻松点中主轴；
  - 该材质不是 `MeshStandardMaterial`，`registerPart` 不会把它收入故障/选中染色集合，视觉零影响；命中后经 `userData.partId` 冒泡仍正确解析为 `shaft`。
- 相机拉远：默认机位由 `(42, 56, 78)` 调整为 `(45.8, 56.4, 85)`，相对目标 `(0,52,0)` 的距离由约 88.68 拉远到约 96.65（经计算 **+8.99%**，落在要求的 8%~10% 区间）；抽为 `DEFAULT_CAMERA_POS` / `CAMERA_TARGET` 常量，构造函数与 `resetCamera()` 共用，保证「视角重置」回到同一机位。叶尖转到 12 点钟方向顶部留白充足、不再触顶。

### A4. 曲线彩色图例 & KPI 数字防折行

- 文件：[ChartPanel.tsx](../src/components/scada/ChartPanel.tsx)、[PowerChart.tsx](../src/components/scada/PowerChart.tsx)、[TempVibrationChart.tsx](../src/components/scada/TempVibrationChart.tsx)、[KpiCards.tsx](../src/components/scada/KpiCards.tsx)
- 图例：`ChartPanel` 标题栏新增 `legend` 插槽与紧凑 `LegendItem`（色块 + 文案，支持实线/虚线）。
  - 功率卡：实际功率（绿实线）/ 理论功率（青虚线）；
  - 油温振动卡：油温（橙实线）/ 振动（青实线）/ 告警阈值线（红虚线）；
  - 图例右对齐、`flex-wrap` 自适应，不挤占标题与单位标签。
- KPI：数值区加 `whitespace-nowrap tabular-nums`，并新增 `valueSizeClass()` 按字符串长度自适应字号（≥14 字符 12px、≥10 字符 15px、其余 18px）。右侧展开 AI 面板导致列宽变窄时，「实际 / 理论功率」等长数值不再折成两行。

---

## 三、任务 B：前测与后测学习效果验证闭环

### 3.1 数据与逻辑层 `src/lib/assessment.ts`

- 题库：`PRE_QUESTIONS` 与 `POST_QUESTIONS` 各 4 题，**同考点变式**，完整覆盖四类 SCADA 特征识别——
  S1 齿轮箱过热、S2 叶片结冰、S3 偏航偏差、S4 变流器 IGBT 异常；每题含题干、4 个选项、正确下标与考点解析。
- 评分：每题 25 分，输出得分、正确率、逐题对错；前测提交后只记录分数与用时，**不返回/不展示答案**，解析仅出现在后测报告中。
- 持久化（纯前端，无后端/数据库）：
  - `windlab.assessment.session`：进行中的会话（步骤、两组答案、起止时间、反馈、记录 id），切走 Tab 再回来可续做；
  - `windlab.assessment.records`：历史实测记录，最多保留 20 条。
- 导出：`buildAssessmentMarkdown()` 生成含总分/正确率/用时对比表、增益结论与体验反馈的 Markdown；记录对象可一键导出 JSON 文件。

### 3.2 视图层 `src/components/assessment/AssessmentView.tsx`

三步引导（顶部 `Stepper` 实时高亮当前步骤）：

1. **Step 1 前测（体验前）**：4 道单选题 + 1Hz 实时计时器；未答完禁用提交，提交即记录得分与用时并进入引导步，全程不剧透答案。
2. **Step 2 引导卡片**：展示已暂存的前测分数与三条实训要点，提供「前往 3D 实验室实训 5 分钟」「前往闯关台实训 5 分钟」两个一键跳转按钮（接 `setViewMode`），以及「我已完成实训，进入后测」。
3. **Step 3 后测 + 报告卡**：4 道变式题提交后立即生成高颜值「学习增益对比报告卡」——
   - Recharts 柱状图对比前测 vs 后测得分（0–100 固定域、柱顶数值标签）；
   - 4 个统计块：前测得分、后测得分、正确率提升百分点（pp）、耗时变化（含“加快/增加 N 秒”）；
   - “一句真实体验反馈”输入框（最多 140 字，随报告一并保存/复制/导出）；
   - 「复制 Markdown 实测结果」「导出 JSON」按钮；
   - 报告下方附后测逐题考点解析（提交后才解锁，含你的选择 vs 正确答案）；
   - 「重新测试」清空会话并回到 Step 1。

---

## 四、任务 C：生产构建验证

### 4.1 TypeScript + Vite 构建

执行 `npm run build`（`tsc -b && vite build`）：

```
✓ 2838 modules transformed.
dist/index.html                     0.55 kB │ gzip:   0.38 kB
dist/assets/index-CEPasqVi.css     38.27 kB │ gzip:   7.11 kB
dist/assets/index-8vKPtpdi.js   1,392.64 kB │ gzip: 387.49 kB
✓ built in 425ms
```

结果：**TypeScript 类型检查与 Vite 生产打包零报错、零阻断**。期间修复 1 处自引入问题：抽出 `EvidenceSection` 后补回 `AiEvidenceItem` 类型导入。

### 4.2 静态检查

`npm run lint`（oxlint）：**0 error，10 warning**。全部 10 个 warning 均为 Phase 1/2 既有写法（`set-state-in-effect`、渲染期 `Date.now()`、ref 渲染期赋值、Context 与组件同文件导出等），按 AI_RULES「不重构无关既有实现」未改动，本阶段新增代码未引入新告警。

### 4.3 浏览器实测（dev server http://localhost:5173）

| 验证项 | 结果 | 关键证据 |
| --- | --- | --- |
| 前后测 3 步闭环 | PASS | 前测 4 题 + 计时器 → 引导卡双跳转按钮 → 后测 4 题 → 报告卡（柱状图/4 统计块/反馈框/Markdown/JSON 按钮） |
| 曲线彩色图例 | PASS | 功率卡 2 项图例、油温振动卡 3 项图例，色块实线/虚线样式正确 |
| Portal 弹窗居中防裁切 | PASS | `fixed inset-0 z-50 flex` 居中，标题完整可见，点遮罩可关闭 |
| KPI 数值不折行 | PASS | 4 张卡数值均 `whiteSpace:nowrap`，单行渲染 |
| 闯关苏格拉底防泄题 | PASS | 未提交时仅显示证据链 + 排查线索 + 锁定占位，无 ②③④ 完整内容 |

---

## 五、Phase 1/2 基线回归确认

以下能力经代码审查与浏览器实测确认**未被破坏、行为不回退**：

- 3D：程序化风机、机舱透视、部件点击（含新增主轴热区）、故障脉冲、偏航偏转、风流粒子、OrbitControls、WebGL 失败降级 SVG；
- SCADA：1Hz 滚动遥测、KPI、双曲线与阈值参考线、告警流、部件详情；
- 闯关：随机静默注入、隐身模式、三步工单、提交评分、Markdown 工单、复盘弹窗、重开/退出；
- AI 导师：本地机理引擎 + 可选远程大模型、失败平滑回退、双视角、快捷动作与自由提问（实验室模式完整输出不变）。

## 六、合规声明

- 未新增任何登录/注册/账号/权限功能；未引入后端服务或数据库；
- 新增持久化仅使用浏览器 `localStorage`（AI 配置、测评会话、测评记录）；
- 未引入新依赖，沿用 React 19 + TS + Vite + Tailwind v4 + Three.js + Recharts；
- 全部数据为公开机理合成的实训数据，不含真实企业数据。

---

## 七、追加：UI 重构 Step 1（曜石视觉体系 + 全屏居中悬浮布局 + Framer Motion 动效）

> 依据《风语 WindLab 设计师级 UI & 3D 沉浸式重构 PRD》执行第一步：只重构视觉体系、空间布局与微交互动效，**100% 保留物理引擎、5 机状态、闯关评分与防泄题、双引擎 AI 导师、前后测与导出逻辑**。3D 写实建模与镜头飞入留待 Step 2。

### 7.1 改动总览

| 类别 | 文件 | 说明 |
| --- | --- | --- |
| 新增 | `src/components/layout/MonitorDrawer.tsx` | 右侧 360px 可折叠悬浮监测抽屉（2×2 KPI + 2 张 AreaChart + 分段 Tab） |
| 新增 | `src/components/layout/OnboardingHint.tsx` | 首次进入 3 步极简引导气泡（localStorage 记录关闭状态） |
| 依赖 | `package.json` | 新增 `framer-motion`（PRD 明确要求的动效库，非重型框架） |
| 修改 | `src/index.css` | 曜石主题 token、`.island` 毛玻璃岛、`.stage-atmosphere` 大气渐变、极简滚动条/滑块/Recharts 覆盖 |
| 修改 | `src/App.tsx` | 全屏 3D 舞台铺底 + 四周悬浮岛；抽屉折叠状态提升至 App |
| 修改 | `src/components/layout/TopNav.tsx` | 悬浮胶囊导航（layoutId 弹簧滑块）+ 图标设置按钮 + Portal 动效弹窗 |
| 修改 | `src/components/layout/TurbineOverview.tsx` | 顶部通栏改为左上角可折叠 5 机位悬浮列表 |
| 修改 | `src/components/viewport/Viewport3D.tsx` | 去掉边框改为全屏舞台；左下 3D 控制微浮岛（透视/重置/运行暂停/风速）+ 底部居中情景胶囊（闯关为隐身任务条 + 计时） |
| 修改 | `src/components/scada/KpiCards.tsx` | 2×2 网格、`tabular-nums`、功率主行千分位 + 副行「理论 kW · 效率」、错峰入场动效 |
| 修改 | `src/components/scada/ChartPanel.tsx` / `PowerChart.tsx` / `TempVibrationChart.tsx` | 去边框容器 + AreaChart 极淡渐变填充 + 1.5px 曲线 + 极浅虚线网格 |
| 修改 | `src/components/scada/PartDetailCard.tsx` / `AlarmLog.tsx` | 曜石极简卡片，语义色仅用于状态点与越限数值 |
| 修改 | `src/components/ai/AiTutorPanel.tsx` | 去除独立外框与自带折叠，改为抽屉内嵌；视角切换改 layoutId 滑块 |
| 修改 | `src/components/challenge/ChallengeView.tsx` / `DiagnosisForm.tsx` / `ResultModal.tsx` | 开始卡、诊断工单、评分弹窗统一曜石风格 + 入场动效 |
| 修改 | `src/components/assessment/AssessmentView.tsx` | 统一曜石卡片；作答页只显示中性编号「SCADA 诊断题 n/4」，考点仅在提交后的报告揭示 |

### 7.2 关键设计落点

- **去 AI 味**：全局底色 `#09090B`；面板统一 `rgba(18,18,22,0.72)` + `backdrop-filter: blur(20px)` + 1px `rgba(255,255,255,0.08)` 描边；**移除全部青色/紫色外发光**，语义色仅保留正常 `#34D399`、预警 `#FBBF24`、故障 `#F87171`、强调纯白。
- **空间减负**：去掉顶部整行 5 机状态通栏与三栏硬切；3D 视口 `100%` 铺底，UI 收敛为顶部胶囊、左上机位列表、左下 3D 控制岛、底部情景条、右侧可折叠抽屉五个悬浮岛。
- **排版秩序**：实时数字全部 `tabular-nums`；三级字号 `32px 核心指标 → 13px 标签 → 11px 静音辅助`。
- **物理动效**：顶部 Tab、底部情景胶囊、抽屉分段 Tab、AI 视角切换均使用 `layoutId` + `type:"spring", stiffness:380, damping:32`；抽屉/弹窗/入场使用 `ease:[0.22,1,0.36,1]`；核心按钮 `whileTap={{scale:0.97}}`。
- **防透题**：前测/后测作答页不再出现任何故障分类标签，考点 `topicLabel` 仅在后测提交后的报告卡揭示（原有防泄题逻辑不变）。

### 7.3 验证结论

- `npm run build`（`tsc -b && vite build`）：**零报错**，产物 `index.css 36.11 kB / index.js 1,545.66 kB`。
- `npm run lint`（oxlint）：**0 error / 10 warning**，与重构前基线一致（均为既有写法的 warning，本阶段未新增）。
- **Playwright 实测（1440×900，权威数据）**：
  - 3D 画布 `0,0 → 1440×900` 全屏铺底；右侧抽屉 `1064→1424`（宽 360px，`top 64 / bottom 884`），抽屉主体 `scrollHeight 774 = clientHeight 774`（**无需滚动即可看到 2×2 KPI + 双 AreaChart + 三段 Tab + Tab 内容**）；
  - 5 个情景胶囊（S0 正常 / S1 齿轮箱过热 / S2 叶片结冰 / S3 偏航偏差 / S4 变流器异常）全部完整可见，最右 `913px < 抽屉左边界 1064px`，无裁剪无遮挡；<1280px 时自动切换为紧凑 `S0~S4` 标签避免挤压；
  - 抽屉收起后 `aside` 卸载、出现圆形展开按钮，情景条在舞台可用区内重新居中；再点击可恢复；
  - KPI 四个 32px 数值（`9.0 / 2,458 / 63.2 / 1.93`）`scrollWidth == clientWidth`，**零截断**；
  - 闯关模式：开始卡 → 全屏舞台，抽屉分段切换为「诊断工单 / AI 诊断导师」，底部为隐身任务条 + 计时，情景胶囊数量为 0（不泄题）；
  - 前测页：4 道题仅显示 `SCADA 诊断题 1/4 ~ 4/4`，精确匹配的故障名称徽章数量为 **0**；
  - 控制台 **0 error**。
- 已知待办（Step 2 范围）：风机默认机位需按右侧抽屉做居中微平衡、叶片 12 点钟方向顶部留白 ≥12%、写实级 6MW 建模（含浅灰白烤漆与三点布光，避免深色背景下发黑）与点击部件镜头飞入特写。

---

## 八、追加：UI 重构 Step 2（写实级 6MW 海上风机建模 + 电影级光影 + 镜头丝滑飞入）

> 依据 PRD 第二步执行：**只改动 3D 渲染与场景模块**（`WindTurbineScene.ts` 及其挂载组件 `Viewport3D.tsx`），不破坏 Step 1 已重构好的 HUD 布局与全部业务逻辑。

### 8.1 改动总览

| 类别 | 文件 | 说明 |
| --- | --- | --- |
| 重写 | `src/components/viewport/WindTurbineScene.ts` | 写实建模、三点布光、渐变穹顶、海面、风迹丝带、相机居中微平衡与飞入特写 |
| 修改 | `src/components/viewport/Viewport3D.tsx` | 下传抽屉占位宽度（相机居中微平衡）、点击部件触发飞入、情景胶囊中文名微调 |

### 8.2 写实建模落点

- **主体质感**：塔筒 / 机舱 / 叶片 / 轮毂罩统一浅灰白烤漆（`#F1F3F5` 系，粗糙度 0.38~0.45、低金属度），配合 **冷白主方向光 + 暖灰轮廓背光 + 柔和半球环境光** 与 ACES 色调映射，深色背景下**不再发黑**。
- **海上基座**：塔筒底部明黄色过渡段（Transition Piece）+ 检修平台与栏杆 + 塔筒分段法兰 + 塔顶过渡法兰。
- **翼型叶片（3 支）**：自定义变截面几何——根部圆截面 → 中段 NACA 四位数翼型（带 14°→0° 展向扭转）→ 叶尖收细；**叶尖外侧 15% 涂装 5 段红白航空警示条纹**（Canvas 纹理，边界锐利）；S2 结冰时切换冷霜纹理并拉高粗糙度、归零金属度，呈现冰蓝冷霜质感。
- **机舱与轮毂**：带倒角的流线机舱外壳（`RoundedBoxGeometry`）+ `LatheGeometry` 抛物线子弹头轮毂罩；尾部上方加装**红色闪烁航空障碍灯**与**迷你风速风向仪**（三杯旋转 + 风向标）。
- **机舱透视**：外壳材质透明度平滑过渡到 `0.16` 淡冰灰玻璃 + `EdgesGeometry` 极细白线轮廓；内部露出：带法兰联轴节的金属主轴（保留加粗透明点击热区）、带散热肋片与法兰接口的多级齿轮箱、带铜色绕组环的发电机、后置变流器机柜、塔顶带齿圈的偏航轴承与偏航电机。
- **风流**：由点状粒子升级为 96 条顺风飘动的纤细半透明流线丝带，长度与速度随风速变化；S3 偏航时机舱歪斜而风迹保持来流方向，直观呈现对风夹角。
- **大气**：深空暮色渐变穹顶（`#111827` → `#09090B`）+ `FogExp2` 微弱雾效 + 深色海面、细腻网格与缓慢扩散的涟漪环。

### 8.3 相机与交互

- **居中微平衡**：通过 `camera.setViewOffset` 将光学中心平移到「右侧 360px 抽屉左侧可用区」正中（抽屉占位 376px），风机不会被抽屉遮挡；抽屉收起时自动回到全屏居中。
- **顶部留白**：默认机位 `(88.1, 89.7, 165.7)`、注视点 `(0, 60, 0)`、FOV 40°，经投影计算校准后叶尖 12 点钟方向顶部留白 **13.2%**（≥12%）。
- **镜头飞入**：点击任意部件（叶片/轮毂、主轴、齿轮箱、发电机/变流器、偏航系统）→ 相机 `lerp` 平滑推近至该部件特写（0.95s 缓出）；`pointerdown` / `wheel` / `touchstart` 立即终止自动插值交还控制权；「视角重置」平滑拉回居中全景。
- **部件染色修复**：`registerPart` 改为按材质分别记录基色，避免多材质部件（铜绕组、肋片等）在故障/选中染色时被统一覆盖。

### 8.4 验证结论

- `npm run build`：**零报错**（`index.css 36.32 kB / index.js 1,531.70 kB`）；`npm run lint`：**0 error / 10 warning**（与基线一致）。
- **Playwright 实测（1440×900，生产包）**：
  - 满风速转满一圈采样 16 帧，顶部最亮像素距顶 **最小 14.0%**（投影计算值 13.2%），**绝不触顶**；
  - 点击齿轮箱 → 选中「齿轮箱 Gearbox」，画面亮像素由 5,848 增至 36,410（**相机确实推近特写**）；点击轮毂 → 选中「叶片 Blades」并推近；
  - 「视角重置」后亮像素回到 6,352（**平滑回到全景**）；
  - 飞入过程中滚轮打断后画面与完整特写明显不同（**控制权立即交还用户**）；
  - 抽屉展开时叶轮中心位于 x=583px（可用区中心 532px），**不被右侧抽屉遮挡**；
  - 情景胶囊在 1024px 宽度下显示「正常 / 齿轮箱过热 / 叶片结冰 / 偏航偏差 / 变流器异常」，`scrollWidth == clientWidth`（**无裁剪**）且不与抽屉重叠；
  - S2 结冰、S3 偏航、S1 齿轮箱脉冲等故障视觉正常，控制台 **0 error**。




# 风语 WindLab · 6MW 3D 风力发电机交互实验与 AI 故障诊断实训平台

[![React](https://img.shields.io/badge/React-19-18181B?logo=react&logoColor=61DAFB)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-7.0-18181B?logo=typescript&logoColor=3178C6)](https://www.typescriptlang.org/)
[![Three.js](https://img.shields.io/badge/Three.js-0.187-18181B?logo=threedotjs&logoColor=white)](https://threejs.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-18181B?logo=tailwindcss&logoColor=06B6D4)](https://tailwindcss.com/)
[![Vite](https://img.shields.io/badge/Vite-8.4-18181B?logo=vite&logoColor=646CFF)](https://vite.dev/)

> **TRAE AI 全国大学生创造力大赛（赛道一：学习科研）参赛作品**  
> 纯前端、免登录、免配置 API Key——打开浏览器即可上手的 6MW 级海上/陆上风力发电机数字孪生实验与苏格拉底式 AI 故障诊断实训台。

- **在线体验（桌面端 & 移动端自适应）**：https://37o4v46z6lbgglj1kcp.traesite.cn/
- **3 分钟实测引导通道（前测 → 实训 → 后测）**：https://37o4v46z6lbgglj1kcp.traesite.cn/?study=1
- **1080p 产品演示视频（B 站）**：https://www.bilibili.com/video/BV1nGkozSEND/
- **TRAE 官方社区参赛帖**：https://forum.trae.cn/t/topic/610102/1

---

## 为什么做 WindLab？

学习能源动力、电气工程与工业运维时，对着几十页静态手册和密密麻麻的 SCADA 曲线，新手很难建立起“叶片结冰、齿轮箱过热、偏航偏差、变流器 IGBT 热失控”在三维空间与物理指标上的直观关联。

**风语 WindLab** 将 6MW 级风机结构、物理机理故障仿真、SCADA 实时波形、苏格拉底 AI 导师与前/后测学习效果验证闭环放进浏览器，让复杂工业故障变得**可视化、可交互、可量化验证**。

---

## 核心特性

### 1. 写实级 3D 数字孪生与三风场切换（Three.js）
- **程序化 6MW 风机建模**：包含 NACA 扭转翼型叶片、红白航空警示叶尖、流线型机舱、明黄海上过渡段与检修栏杆、96 条动态风流丝带及 WebGL → 2D SVG 降级兜底。
- **三大真实风场环境无缝插值**：支持 **海上（Offshore）**、**戈壁（Desert）**、**高原草原（Grassland）** 一键切换，动态联动天空穹顶、雾效、地形与环境微粒。
- **沉浸式观察体验**：支持 **机舱透视**、**一键聚焦机舱**、**10 秒自动导览**，以及透视模式下的实时 3D 悬浮部件数值标注（Callout Pins）。

### 2. S0–S4 物理机理故障仿真与 SCADA 实时联动
- **5 种典型工况**：正常发电（S0）、齿轮箱过热（S1，热浪粒子与红光脉冲）、叶片结冰（S2，细雪与功率骤降）、偏航偏差（S3，20° 风向扇区夹角弧线）、变流器异常（S4，IGBT 电弧脉冲）。
- **双向空间联动**：右侧抽屉实时绘制功率对比曲线、油温/振动双轴趋势图与告警日志；点击任意告警条可自动开启机舱透视并飞入对应部件特写，并支持 **「模拟执行处置」3 秒平滑恢复并网**。

### 3. 防泄题「故障闯关」+ 苏格拉底 AI 导师
- **盲测闯关**：随机静默注入隐藏故障并隐藏情景标签，通过居中宽敞的三步诊断工单弹窗完成部件定位、根因归因与处置选择，生成 **100 分制标准风电运维复盘卡**（支持一键复制 Markdown）。
- **双引擎苏格拉底引导**：默认内置免 Key 本地结构化机理推理引擎（并支持配置外部 API），支持 **新手科普 / 工程师视角** 切换；闯关交卷前处于**苏格拉底引导态**，仅呈现异常证据链与排查线索，绝不剧透答案。

### 4. 移动端竖屏适配与前测/后测闭环
- **移动端通透体验（`< 768px`）**：采用折叠机位胶囊、两行紧凑底部浮岛、75dvh 底部抽屉与单行渐进式上手引导，手机微信内即可顺畅单指旋转与提交工单。
- **前测 → 实训 → 后测学习增益闭环**：内置不剧透前测/后测题库与 `?study=1` 实测引导条，支持生成学习增益对比报告卡与微信一键复制实测回执。

---

## 技术栈与目录结构

- **前端框架**：React 19 + TypeScript + Vite 8 + Tailwind CSS v4
- **3D 与动效**：Three.js + Framer Motion
- **数据可视化与图标**：Recharts + Lucide React

```text
src/
├── App.tsx                       # 全局布局、欢迎卡/新手引导与实测模式编排
├── types.ts                      # 风机状态、故障情景与诊断类型定义
├── components/
│   ├── viewport/                 # 3D 场景 (WindTurbineScene.ts)、透视悬浮标注、自动导览、SVG 降级
│   ├── scada/                    # KPI 卡片、功率/油温振动实时曲线、告警日志、部件详情卡
│   ├── ai/                       # 双引擎苏格拉底 AI 诊断导师面板
│   ├── challenge/                # 故障闯关导引、居中诊断工单弹窗与标准复盘卡
│   ├── assessment/               # 前测/后测对比视图与 ?study=1 实测引导横幅
│   └── layout/                   # 顶部导航、监测抽屉、欢迎概念卡与快速上手卡
├── lib/                          # 物理机理模型 (physics.ts)、AI 推理、评分、前后测与媒体查询
└── state/                        # 仿真、闯关与导览 Context
```

---

## 本地运行

```bash
# 安装依赖
npm install

# 启动本地开发服务器
npm run dev

# 代码检查
npm run lint

# 类型检查与生产构建
npm run build
```

---

## 开发规范与阶段文档

本项目全程在 **TRAE** 中按阶段迭代完成，相关边界约束与详细开发验证报告见：
- 开发边界铁律：[AI_RULES.md](./AI_RULES.md)
- 阶段开发报告：[phase3.md](./docs/phase3.md) · [phase4.md](./docs/phase4.md) · [phase5.md](./docs/phase5.md) · [phase6.md](./docs/phase6.md)

---

> **数据声明**：本平台所有风速-功率曲线、SCADA 遥测数值与故障波形均基于公开风电物理机理通过前端代码实时合成，仅用于教学科研与交互实训演示，不涉及任何真实风场或企业敏感数据。

// ===== 风语 WindLab · 双引擎 AI 诊断导师 =====
// 本地引擎：纯遥测驱动的结构化机理推理（免 Key、离线可用），不读取注入答案，避免闯关泄题。
// 远程引擎：OpenAI 兼容 /chat/completions，任意异常自动平滑回退本地，绝不抛出中断。

import { THRESHOLDS } from './physics'
import type { ScenarioId } from '../types'
import {
  takeEvidence,
  type EvidenceSnapshot,
} from './diagnosis'
import type { ScadaPoint } from '../types'
import { isRemoteReady, type AiConfig } from './aiConfig'

export type AiView = 'beginner' | 'engineer'
export type AiQuickAction = 'analyze' | 'hint' | 'mechanism'
export type AiActionKind = AiQuickAction | 'ask'
export type AiEngineKind = 'local' | 'remote'
export type AiMetricStatus = 'ok' | 'warn' | 'fault'

export interface AiEvidenceItem {
  label: string
  value: string
  baseline: string
  status: AiMetricStatus
}

export interface AiSuspect {
  scenario: ScenarioId
  label: string
  confidence: number // 0..1
  reason: string
}

export interface AiDiagnosisCard {
  engine: AiEngineKind
  title: string
  intro: string
  evidence: AiEvidenceItem[]
  suspects: AiSuspect[]
  mechanism: string
  actions: string[]
  /** 苏格拉底引导态使用的排查线索（不直接给出故障名称与置信度排名） */
  clue?: string
}

export interface AiChatMessage {
  id: string
  role: 'user' | 'assistant'
  ts: number
  text?: string
  card?: AiDiagnosisCard
  fellBack?: boolean
  fallbackReason?: string
}

// ---------- 机理知识库（双视角文案） ----------
interface ScenarioKnowledge {
  id: ScenarioId
  label: string
  reason: string
  mechanism: Record<AiView, string>
  clue: Record<AiView, string>
  actions: Record<AiView, string[]>
}

const KNOWLEDGE: Record<ScenarioId, ScenarioKnowledge> = {
  S0: {
    id: 'S0',
    label: '正常运行',
    reason: '各监测量均落在正常基线包络内，无阈值越限与效率衰减。',
    mechanism: {
      beginner:
        '现在风机的“体温、脉搏、血压”都很平稳：温度不高、振动轻微、正对风向、发电效率接近理论值。没有发现异常征兆，保持例行巡检即可。',
      engineer:
        '各监测量处于健康基线包络内：油温 55–68°C、振动 RMS 1.2–2.2 mm/s、偏航误差 <3°、效率 >92%，无越限事件，机组运行在设计工况点附近。',
    },
    clue: {
      beginner: '先别急着下故障结论——所有灯都是绿色，继续盯紧曲线有没有突然抬头。',
      engineer: '排查首步确认无越限量；若怀疑隐性故障，建议拉长时间窗观察趋势而非单点值。',
    },
    actions: {
      beginner: ['按巡检表定时记录各仪表读数', '留意功率曲线是否与理论线贴合', '听到异常异响再上报复检'],
      engineer: ['维持当前控制策略，持续采集 1Hz 遥测', '关注趋势漂移与告警边沿事件', '保存正常基线快照供后续对标'],
    },
  },
  S1: {
    id: 'S1',
    label: '齿轮箱轴承过热',
    reason: '齿轮箱油温显著越限并伴随传动链振动抬升，是润滑/轴承类故障的典型组合特征。',
    mechanism: {
      beginner:
        '齿轮箱就像风机的“变速箱”，把叶片慢悠悠的转动变快，再带动发电机。里面的轴承全靠润滑油降温减磨。现在油温一个劲往上冲、机身还发抖，多半是润滑油变质或不足、轴承磨损，金属越磨越热，形成“发热→油变稀→润滑更差→更热”的恶性循环。',
      engineer:
        '轴承润滑膜破裂后进入边界润滑状态，摩擦功耗转化为热能使油温阶跃上升；滚动体/滚道点蚀激发轴承特征频率（BPFO/BPFI），传动链振动 RMS 同步升高。温升又降低润滑油粘度、削弱油膜强度，构成热—磨损正反馈，长期运行将导致保持架失效与断齿风险。',
    },
    clue: {
      beginner: '重点盯“齿轮箱油温”是不是持续爬坡，再看振动是不是跟着一起变大——两个一起异常，基本就锁定齿轮箱了。',
      engineer: '排查顺序：先核对油温趋势与油位/油质，再做振动频谱看轴承特征频率，最后内窥镜检查齿面与保持架。',
    },
    actions: {
      beginner: [
        '先降低出力或停机，别让齿轮箱继续“发烧”',
        '检查润滑油油位、颜色，必要时取样化验',
        '用测温枪核对轴承座温度，听有无异音',
        '记录曲线并上报，安排换油与轴承复检',
      ],
      engineer: [
        '执行降载/停机指令，阻断热—磨损正反馈',
        '检测润滑油粘度、金属磨粒与含水率',
        '采集振动频谱，匹配 BPFO/BPFI 特征频率',
        '内窥镜检查齿面点蚀与保持架，按 SLA 2h 内闭环',
      ],
    },
  },
  S2: {
    id: 'S2',
    label: '叶片结冰降效',
    reason: '实际功率相对理论曲线大幅劈叉，同时气动不平衡引起振动上升，而油温/IGBT 正常。',
    mechanism: {
      beginner:
        '叶片就像飞机翅膀，靠曲面形状“抓”住风。结冰后表面变得疙疙瘩瘩，抓风能力大减，所以同样的风发出的电明显变少；三片叶子结冰还不均匀，转起来一沉一轻就开始晃。',
      engineer:
        '冰层改变翼型弯度与表面粗糙度，升阻比恶化、风能利用系数 Cp 下降，实际功率相对理论曲线劈叉 30%+；冰层分布不均引入质量与气动不平衡，产生 1P 周期激振，使传动链振动 RMS 抬升。该工况下若继续运行还存在冰屑抛射风险。',
    },
    clue: {
      beginner: '看“效率”是不是掉到七成左右、振动变大，但温度都正常——这种“只偷懒不发烧”的表现往往是叶片结冰。',
      engineer: '关键判别：效率大幅下降而齿轮箱/IGBT 温度不越限；结合环境温湿度与叶片视觉/结冰传感器确认。',
    },
    actions: {
      beginner: [
        '暂停并网，启动叶片除冰加热程序',
        '远离叶轮下方，防止冰块甩出伤人',
        '等冰融化、振动回到正常后再重启',
        '记录功率恢复情况并填写除冰工单',
      ],
      engineer: [
        '停机并投运电加热/气热除冰系统',
        '设置冰屑抛射警戒区，禁止人员靠近',
        '复并网前确认振动 RMS 与效率回归基线',
        '留存结冰前后功率曲线，4h 内完成复检闭环',
      ],
    },
  },
  S3: {
    id: 'S3',
    label: '偏航对风偏差',
    reason: '偏航误差持续大幅越限、机舱视觉歪斜，功率随 cos³ 规律波浪式下降。',
    mechanism: {
      beginner:
        '机舱顶上有个“风向标”，控制机头始终正对着风。现在它指偏了，风是斜着吹到叶轮上的，“正对受风面”变小，发电就一阵强一阵弱，机舱看着也是歪的。',
      engineer:
        '偏航失准使来流偏角 θ 持续存在，叶轮捕获功率按 cos³θ 衰减（θ=20° 时约损失 24%）；偏航误差表现为持续直流分量并叠加波浪式功率脉动，同时偏航轴承承受非对称侧向载荷，长期将加剧偏航齿圈与制动卡钳磨损。',
    },
    clue: {
      beginner: '直接看“偏航误差”角度是不是长期十几度以上，再看机舱是不是歪的、功率上下波浪起伏。',
      engineer: '排查要点：偏航误差呈持续直流偏置而非瞬时波动；校核风向标零位与编码器计数，检查偏航制动是否打滑。',
    },
    actions: {
      beginner: [
        '切换到自动对风，让机舱重新转正',
        '检查机舱顶上的风向标有没有卡住或结冰',
        '转正后观察偏航误差是否回到 3° 以内',
        '若反复跑偏，上报校准偏航编码器',
      ],
      engineer: [
        '执行自动偏航复位，复核对风收敛过程',
        '校验风向标零位与偏航编码器计数精度',
        '检查偏航制动卡钳间隙与齿圈润滑',
        '当日消缺并持续观察偏航误差标准差',
      ],
    },
  },
  S4: {
    id: 'S4',
    label: '变流器 IGBT 模块异常',
    reason: 'IGBT 温度飙升同时输出功率出现高频毛刺与周期性骤降，是功率器件热失控的强特征。',
    mechanism: {
      beginner:
        '发电机发的电要靠变流器“整理”成合格的电网电，IGBT 就是里面最核心的高速开关，工作时发热特别大。现在它的温度爆表、开关时通时断，所以功率曲线全是毛刺还突然“掉坑”。',
      engineer:
        'IGBT 结温越限多源于水冷流量不足、硅脂老化或驱动板异常；过温触发降额保护与开关时序紊乱，直流母线功率呈现高频纹波与周期性骤降，功率波动率显著抬升。若不及时限功率，可能造成模块击穿与直流母线过压。',
    },
    clue: {
      beginner: '盯住“IGBT 温度”是不是冲过 95°C，同时功率曲线长满毛刺、反复掉坑——这是变流器在报警。',
      engineer: '判别要点：IGBT 越限 + 功率高波动率同时出现，而传动链振动/油温基本正常，故障域收敛到变流器侧。',
    },
    actions: {
      beginner: [
        '立刻限制出力，给变流器“降温减负”',
        '检查冷却风扇/水冷泵有没有停转或漏水',
        '查看变流器柜内有无焦糊味、告警代码',
        '通知电气专业人员携带备件到场',
      ],
      engineer: [
        '执行限功率/降额运行，抑制 IGBT 结温',
        '检查水冷流量、进出水温差与过滤器压差',
        '调取驱动板故障字与直流母线电压录波',
        '必要时更换功率模块，30min 内完成应急响应',
      ],
    },
  },
}

const SCENARIO_LABEL: Record<ScenarioId, string> = {
  S0: '正常运行',
  S1: '齿轮箱轴承过热',
  S2: '叶片结冰降效',
  S3: '偏航对风偏差',
  S4: '变流器模块异常',
}

// ---------- 工具 ----------
const clamp01 = (v: number) => Math.max(0, Math.min(1, v))

function statusOf(value: number, warn: number, fault: number): AiMetricStatus {
  if (value > fault) return 'fault'
  if (value > warn) return 'warn'
  return 'ok'
}

// ---------- 证据链 ----------
function buildEvidence(ev: EvidenceSnapshot): AiEvidenceItem[] {
  return [
    {
      label: '齿轮箱油温',
      value: `${ev.gearboxTemp.toFixed(1)} °C`,
      baseline: '正常 55–68°C · 预警 80 / 故障 88',
      status: statusOf(ev.gearboxTemp, THRESHOLDS.gearboxTempWarn, THRESHOLDS.gearboxTempFault),
    },
    {
      label: '主轴振动',
      value: `${ev.vibration.toFixed(2)} mm/s`,
      baseline: '正常 1.2–2.2 · 预警 3.5 / 故障 5.0',
      status: statusOf(ev.vibration, THRESHOLDS.vibWarn, THRESHOLDS.vibFault),
    },
    {
      label: '偏航误差',
      value: `${ev.yawError.toFixed(1)}°`,
      baseline: '正常 <3° · 预警 12 / 故障 18',
      status: statusOf(ev.yawError, THRESHOLDS.yawWarn, THRESHOLDS.yawFault),
    },
    {
      label: 'IGBT 温度',
      value: `${ev.igbtTemp.toFixed(0)} °C`,
      baseline: '正常 48–60°C · 预警 85 / 故障 95',
      status: statusOf(ev.igbtTemp, THRESHOLDS.igbtWarn, THRESHOLDS.igbtFault),
    },
    {
      label: '功率效率',
      value: `${(ev.efficiency * 100).toFixed(1)}%`,
      baseline: '正常 >92% · 预警 82 / 故障 72',
      status:
        ev.efficiency < THRESHOLDS.efficiencyFault
          ? 'fault'
          : ev.efficiency < THRESHOLDS.efficiencyWarn
            ? 'warn'
            : 'ok',
    },
    {
      label: '功率波动率',
      value: `${(ev.powerVolatility * 100).toFixed(1)}%`,
      baseline: '正常 <8% · 预警 18%',
      status: ev.powerVolatility > 0.18 ? 'fault' : ev.powerVolatility > 0.08 ? 'warn' : 'ok',
    },
    {
      label: '当前风速',
      value: `${ev.windSpeed.toFixed(1)} m/s`,
      baseline: '切入 3 / 额定 12 / 切出 22',
      status: 'ok',
    },
  ]
}

// ---------- 疑似根因打分（仅依赖遥测，不读注入答案） ----------
function scoreSuspects(ev: EvidenceSnapshot): AiSuspect[] {
  const effGap = clamp01((0.92 - ev.efficiency) / 0.35)
  const tempGap = clamp01((ev.gearboxTemp - 68) / 24)
  const vibGap = clamp01((ev.vibration - 2.2) / 3.2)
  const yawGap = clamp01((ev.yawError - 3) / 20)
  const igbtGap = clamp01((ev.igbtTemp - 60) / 45)
  const volGap = clamp01((ev.powerVolatility - 0.08) / 0.25)

  const raw: Record<Exclude<ScenarioId, 'S0'>, number> = {
    S1: tempGap * 0.55 + vibGap * 0.3 + effGap * 0.1,
    S2: effGap * 0.45 + vibGap * 0.3 + (1 - tempGap) * 0.05,
    S3: yawGap * 0.62 + effGap * 0.18 + volGap * 0.12,
    S4: igbtGap * 0.58 + volGap * 0.34 + effGap * 0.06,
  }
  const anomaly = Math.max(raw.S1, raw.S2, raw.S3, raw.S4)
  const normalRaw = anomaly < 0.15 ? 0.85 : Math.max(0, 0.12 - anomaly)

  const entries: { id: ScenarioId; score: number }[] = [
    { id: 'S0', score: normalRaw },
    { id: 'S1', score: raw.S1 },
    { id: 'S2', score: raw.S2 },
    { id: 'S3', score: raw.S3 },
    { id: 'S4', score: raw.S4 },
  ]
  const K = 5
  const exps = entries.map((e) => Math.exp(e.score * K))
  const sum = exps.reduce((a, b) => a + b, 0)
  return entries
    .map((e, i) => ({
      scenario: e.id,
      label: SCENARIO_LABEL[e.id],
      confidence: Math.max(0.01, Math.round((exps[i] / sum) * 100) / 100),
      reason: KNOWLEDGE[e.id].reason,
    }))
    .sort((a, b) => b.confidence - a.confidence)
}

// ---------- 自由输入关键词 → 关注主题 ----------
const TOPIC_KEYWORDS: { id: ScenarioId; words: string[] }[] = [
  { id: 'S1', words: ['齿轮箱', '油温', '轴承', '过热', '润滑', '温度', '发烧'] },
  { id: 'S2', words: ['叶片', '结冰', '覆冰', '除冰', '气动', '冰'] },
  { id: 'S3', words: ['偏航', '对风', '风向标', '歪斜', '编码器', '歪'] },
  { id: 'S4', words: ['变流器', 'igbt', 'IGBT', '模块', '毛刺', '锯齿', '变流', '功率模块'] },
]

function detectTopic(query: string): ScenarioId | null {
  const q = query.toLowerCase()
  for (const t of TOPIC_KEYWORDS) {
    if (t.words.some((w) => q.includes(w.toLowerCase()))) return t.id
  }
  return null
}

// ---------- 本地推理主入口 ----------
export function buildLocalCard(
  ev: EvidenceSnapshot,
  view: AiView,
  action: AiActionKind,
  query: string,
  turbineId: string,
): AiDiagnosisCard {
  const evidence = buildEvidence(ev)
  const suspects = scoreSuspects(ev)
  const top = suspects[0]
  const topic = action === 'ask' ? detectTopic(query) : null
  const focusId = topic ?? top.scenario
  const kn = KNOWLEDGE[focusId]

  const anomalyCount = evidence.filter((e) => e.status !== 'ok').length
  const introMap: Record<AiActionKind, string> = {
    analyze:
      anomalyCount === 0
        ? `${turbineId} 当前未发现越限指标，各系统运行平稳。`
        : `${turbineId} 实时遥测发现 ${anomalyCount} 项异常指标，请先依据证据链自主收敛故障域。`,
    hint: `排查思路：先锁定越限监测量 → 定位异常部件 → 匹配故障机理 → 再决定处置动作，切忌未定位就盲目停机。`,
    mechanism: `下面用${view === 'beginner' ? '大白话' : '专业术语'}拆解当前最可能故障的物理机理。`,
    ask: query
      ? `针对你的提问「${query}」，结合 ${turbineId} 当前遥测快照分析如下。`
      : `${turbineId} 遥测分析如下。`,
  }

  return {
    engine: 'local',
    title: view === 'beginner' ? 'AI 诊断导师 · 科普视角' : 'AI 诊断导师 · 工程师视角',
    intro: introMap[action],
    evidence,
    suspects,
    mechanism: action === 'hint' ? kn.clue[view] : kn.mechanism[view],
    actions: kn.actions[view],
    clue: kn.clue[view],
  }
}

function buildNoDataCard(view: AiView): AiDiagnosisCard {
  return {
    engine: 'local',
    title: view === 'beginner' ? 'AI 诊断导师 · 科普视角' : 'AI 诊断导师 · 工程师视角',
    intro: '遥测数据尚未采集完成，请稍候几秒再发起分析。',
    evidence: [],
    suspects: [],
    mechanism: '仿真系统正在以 1Hz 频率采集 SCADA 数据，待首个采样点生成后即可进行机理推理。',
    actions: ['确认仿真处于“运行”状态', '等待 2–3 秒后重新点击分析按钮'],
  }
}

// ---------- 远程大模型（OpenAI 兼容） ----------
function systemPrompt(view: AiView): string {
  const tone =
    view === 'beginner'
      ? '使用面向新手的大白话，多用比喻、避免堆术语，必要术语要随手解释。'
      : '使用面向风电工程师的专业术语，可引用 Cp、cos³θ、RMS、结温、特征频率等概念。'
  return `你是风语 WindLab 的风电故障诊断导师。${tone}
仅依据用户给出的实时遥测快照推理，不得臆造数据。必须只输出一个 JSON 对象（不要 markdown 代码块、不要多余文字），结构严格如下：
{
  "title": string,
  "intro": string,
  "evidence": [{ "label": string, "value": string, "baseline": string, "status": "ok"|"warn"|"fault" }],
  "suspects": [{ "scenario": "S0"|"S1"|"S2"|"S3"|"S4", "label": string, "confidence": number(0到1), "reason": string }],
  "mechanism": string,
  "actions": string[]
}
其中 suspects 按 confidence 降序，至少给出 3 项；evidence 须覆盖油温、振动、偏航、IGBT、效率。`
}

function extractJson(text: string): unknown {
  const cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim()
  try {
    return JSON.parse(cleaned)
  } catch {
    const start = cleaned.indexOf('{')
    const end = cleaned.lastIndexOf('}')
    if (start >= 0 && end > start) return JSON.parse(cleaned.slice(start, end + 1))
    throw new Error('远程返回内容不是有效 JSON')
  }
}

function normalizeRemoteCard(raw: unknown, view: AiView): AiDiagnosisCard {
  if (typeof raw !== 'object' || raw === null) throw new Error('远程返回结构缺失')
  const o = raw as Record<string, unknown>
  const evidence = Array.isArray(o.evidence)
    ? (o.evidence as Record<string, unknown>[]).map((e) => ({
        label: String(e.label ?? ''),
        value: String(e.value ?? ''),
        baseline: String(e.baseline ?? ''),
        status: (['ok', 'warn', 'fault'].includes(String(e.status))
          ? String(e.status)
          : 'ok') as AiMetricStatus,
      }))
    : []
  const suspects = Array.isArray(o.suspects)
    ? (o.suspects as Record<string, unknown>[])
        .map((s) => ({
          scenario: (['S0', 'S1', 'S2', 'S3', 'S4'].includes(String(s.scenario))
            ? String(s.scenario)
            : 'S0') as ScenarioId,
          label: String(s.label ?? ''),
          confidence: clamp01(Number(s.confidence) || 0),
          reason: String(s.reason ?? ''),
        }))
        .sort((a, b) => b.confidence - a.confidence)
    : []
  const actions = Array.isArray(o.actions) ? (o.actions as unknown[]).map(String) : []
  if (evidence.length === 0 || suspects.length === 0 || actions.length === 0) {
    throw new Error('远程返回缺少必要诊断板块')
  }
  return {
    engine: 'remote',
    title: typeof o.title === 'string' ? o.title : `AI 诊断导师 · ${view === 'beginner' ? '科普视角' : '工程师视角'}`,
    intro: typeof o.intro === 'string' ? o.intro : '',
    evidence,
    suspects,
    mechanism: typeof o.mechanism === 'string' ? o.mechanism : '',
    actions,
  }
}

async function callRemote(
  cfg: AiConfig,
  ev: EvidenceSnapshot,
  view: AiView,
  action: AiActionKind,
  query: string,
  turbineId: string,
): Promise<AiDiagnosisCard> {
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), 15000)
  try {
    const url = cfg.baseUrl.replace(/\/+$/, '') + '/chat/completions'
    const snapshot = {
      turbine: turbineId,
      windSpeed_mps: Number(ev.windSpeed.toFixed(1)),
      actualPower_kw: Math.round(ev.actualPower),
      theoreticalPower_kw: Math.round(ev.theoreticalPower),
      efficiency: Number((ev.efficiency * 100).toFixed(1)) + '%',
      gearboxTemp_c: Number(ev.gearboxTemp.toFixed(1)),
      vibration_mm_s: Number(ev.vibration.toFixed(2)),
      yawError_deg: Number(ev.yawError.toFixed(1)),
      igbtTemp_c: Number(ev.igbtTemp.toFixed(0)),
      powerVolatility: Number((ev.powerVolatility * 100).toFixed(1)) + '%',
    }
    const task =
      action === 'analyze'
        ? '帮我分析异常指标'
        : action === 'hint'
          ? '给我排查提示'
          : action === 'mechanism'
            ? '解释物理机理'
            : `自由提问：${query || '（无具体问题，请综合分析）'}`
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cfg.apiKey.trim()}`,
      },
      body: JSON.stringify({
        model: cfg.model.trim(),
        temperature: 0.4,
        messages: [
          { role: 'system', content: systemPrompt(view) },
          {
            role: 'user',
            content: `机组实时遥测快照：${JSON.stringify(snapshot)}\n任务：${task}`,
          },
        ],
      }),
      signal: controller.signal,
    })
    if (!res.ok) throw new Error(`远程服务响应异常（HTTP ${res.status}）`)
    const data = (await res.json()) as {
      choices?: { message?: { content?: string } }[]
    }
    const content = data.choices?.[0]?.message?.content ?? ''
    if (!content) throw new Error('远程返回内容为空')
    return normalizeRemoteCard(extractJson(content), view)
  } finally {
    window.clearTimeout(timer)
  }
}

// ---------- 编排：远程优先，失败自动回退本地 ----------
export interface AiRunInput {
  turbineId: string
  latest: ScadaPoint | null
  history: ScadaPoint[]
  view: AiView
  action: AiActionKind
  query: string
  config: AiConfig
}

export interface AiRunOutput {
  card: AiDiagnosisCard
  engine: AiEngineKind
  fellBack: boolean
  fallbackReason?: string
}

export async function runDiagnosis(input: AiRunInput): Promise<AiRunOutput> {
  const ev = takeEvidence(input.latest, input.history)
  if (!ev) {
    return { card: buildNoDataCard(input.view), engine: 'local', fellBack: false }
  }
  const localCard = () => buildLocalCard(ev, input.view, input.action, input.query, input.turbineId)

  if (isRemoteReady(input.config)) {
    try {
      const card = await callRemote(
        input.config,
        ev,
        input.view,
        input.action,
        input.query,
        input.turbineId,
      )
      return { card, engine: 'remote', fellBack: false }
    } catch (err) {
      return {
        card: localCard(),
        engine: 'local',
        fellBack: true,
        fallbackReason: err instanceof Error ? err.message : '远程调用失败',
      }
    }
  }
  return { card: localCard(), engine: 'local', fellBack: false }
}

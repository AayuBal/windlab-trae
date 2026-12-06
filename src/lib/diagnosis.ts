// ===== 风语 WindLab · 闯关诊断题库 / 评分 / 工单生成 =====
// 题库与公开机理物理引擎一一对应（S1–S4），含干扰项，答案键仅在提交后解锁。

import type { PartId, ScadaPoint, ScenarioId } from '../types'
import { getScenario, THRESHOLDS } from './physics'

/** 可注入的隐藏故障（闯关池，不含 S0） */
export type FaultScenarioId = Exclude<ScenarioId, 'S0'>
export const FAULT_POOL: FaultScenarioId[] = ['S1', 'S2', 'S3', 'S4']

// ---------- 第一步：异常核心部件（5 选 1） ----------
export interface PartOption {
  id: PartId
  label: string
  desc: string
}

export const PART_OPTIONS: PartOption[] = [
  { id: 'blades', label: '叶片系统', desc: '三支叶片 / 轮毂 / 气动外形' },
  { id: 'shaft', label: '主轴系统', desc: '主轴 / 联轴器 / 主轴承' },
  { id: 'gearbox', label: '齿轮箱', desc: '增速齿轮副 / 轴承 / 润滑系统' },
  { id: 'generator', label: '发电机 & 变流器', desc: '发电机 / IGBT 模块 / 冷却回路' },
  { id: 'yaw', label: '偏航系统', desc: '偏航环 / 驱动电机 / 对风编码器' },
]

// ---------- 第二步：故障根因类型（5 选 1，含 1 个干扰项） ----------
export type RootCauseId = 'R1' | 'R2' | 'R3' | 'R4' | 'R5'

export interface RootCauseOption {
  id: RootCauseId
  label: string
  desc: string
}

export const ROOT_CAUSE_OPTIONS: RootCauseOption[] = [
  { id: 'R1', label: '齿轮箱轴承润滑失效 / 过热磨损', desc: '油质劣化或润滑不足，轴承摩擦升温并诱发振动' },
  { id: 'R2', label: '叶片表面覆冰，气动外形失衡', desc: '低温高湿环境叶片结冰，升阻比恶化、转子不平衡' },
  { id: 'R3', label: '偏航对风偏差 / 编码器失准', desc: '机舱轴线偏离来流风向，风能捕获效率持续下降' },
  { id: 'R4', label: '变流器 IGBT 模块热失控', desc: '功率器件散热异常，结温飙升并引发输出功率震荡' },
  { id: 'R5', label: '塔筒基础连接螺栓松动', desc: '基础法兰疲劳松动（干扰项：通常表现为塔架低频摆动）' },
]

// ---------- 第三步：首要处置措施（4 选 1） ----------
export type MeasureId = 'M1' | 'M2' | 'M3' | 'M4'

export interface MeasureOption {
  id: MeasureId
  label: string
  desc: string
}

export const MEASURE_OPTIONS: MeasureOption[] = [
  { id: 'M1', label: '降载停机，检查齿轮箱润滑与轴承', desc: '核查油位油质、轴承温度曲线，必要时换油并安排内窥镜检查' },
  { id: 'M2', label: '启动叶片除冰程序并暂停并网', desc: '投运电加热/气热除冰，待冰层脱落、振动复常后再并网' },
  { id: 'M3', label: '校准偏航编码器，执行自动对风复位', desc: '复核风向标零位，重新对风并持续观察偏航误差收敛' },
  { id: 'M4', label: '限功率运行，排查变流器冷却与 IGBT', desc: '降低出力抑制结温，检查水冷流量、模块驱动板与电容组' },
]

// ---------- 标准答案键 ----------
export interface AnswerKey {
  part: PartId
  root: RootCauseId
  measure: MeasureId
  /** 故障定级 */
  severity: string
  /** 标准处置时限 */
  responseSla: string
}

export const ANSWER_KEY: Record<FaultScenarioId, AnswerKey> = {
  S1: { part: 'gearbox', root: 'R1', measure: 'M1', severity: '二级 · 严重', responseSla: '2 小时内停机处置' },
  S2: { part: 'blades', root: 'R2', measure: 'M2', severity: '三级 · 预警', responseSla: '4 小时内除冰复检' },
  S3: { part: 'yaw', root: 'R3', measure: 'M3', severity: '三级 · 预警', responseSla: '当日消缺校准' },
  S4: { part: 'generator', root: 'R4', measure: 'M4', severity: '一级 · 紧急', responseSla: '30 分钟内限功率' },
}

// ---------- 学员作答与评分 ----------
export interface ChallengeAnswers {
  part: PartId | null
  root: RootCauseId | null
  measure: MeasureId | null
}

export interface ChallengeResult {
  total: number
  partScore: number
  rootScore: number
  measureScore: number
  partCorrect: boolean
  rootCorrect: boolean
  measureCorrect: boolean
}

export const SCORE_WEIGHTS = { part: 30, root: 40, measure: 30 }

export function scoreChallenge(
  scenario: FaultScenarioId,
  answers: ChallengeAnswers,
): ChallengeResult {
  const key = ANSWER_KEY[scenario]
  const partCorrect = answers.part === key.part
  const rootCorrect = answers.root === key.root
  const measureCorrect = answers.measure === key.measure
  const partScore = partCorrect ? SCORE_WEIGHTS.part : 0
  const rootScore = rootCorrect ? SCORE_WEIGHTS.root : 0
  const measureScore = measureCorrect ? SCORE_WEIGHTS.measure : 0
  return {
    total: partScore + rootScore + measureScore,
    partScore,
    rootScore,
    measureScore,
    partCorrect,
    rootCorrect,
    measureCorrect,
  }
}

/** 成绩等级文案 */
export function gradeOf(total: number): { label: string; color: string; comment: string } {
  if (total >= 90)
    return { label: '诊断专家', color: '#10B981', comment: '定位、归因、处置全链路精准，具备独立值班能力。' }
  if (total >= 70)
    return { label: '高级运维员', color: '#06B6D4', comment: '整体判断可靠，注意薄弱环节的证据链复盘。' }
  if (total >= 40)
    return { label: '进阶学员', color: '#F59E0B', comment: '已掌握部分特征，建议结合 AI 导师重走机理推演。' }
  return { label: '新手巡检员', color: '#EF4444', comment: '先观察阈值越限与曲线劈叉，再从部件到根因逐层收敛。' }
}

// ---------- 随机抽题 ----------
export interface ChallengeCase {
  turbineId: string
  scenario: FaultScenarioId
}

export function drawChallengeCase(turbineIds: string[]): ChallengeCase {
  const turbineId = turbineIds[Math.floor(Math.random() * turbineIds.length)]
  const scenario = FAULT_POOL[Math.floor(Math.random() * FAULT_POOL.length)]
  return { turbineId, scenario }
}

// ---------- 工单编号 ----------
export function makeOrderNo(now: number = Date.now()): string {
  const d = new Date(now)
  const pad = (n: number) => String(n).padStart(2, '0')
  const stamp = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`
  const rand = Math.floor(1000 + Math.random() * 9000)
  return `WO-${stamp}-${rand}`
}

// ---------- 遥测证据摘要 ----------
export interface EvidenceSnapshot {
  windSpeed: number
  actualPower: number
  theoreticalPower: number
  efficiency: number
  gearboxTemp: number
  vibration: number
  yawError: number
  igbtTemp: number
  /** 近窗口功率波动率（标准差/均值） */
  powerVolatility: number
}

export function takeEvidence(p: ScadaPoint | null, history: ScadaPoint[]): EvidenceSnapshot | null {
  if (!p) return null
  const efficiency = p.theoreticalPower > 0 ? p.actualPower / p.theoreticalPower : 1
  const recent = history.slice(-12).filter((h) => h.theoreticalPower > 0)
  let powerVolatility = 0
  if (recent.length >= 4) {
    const mean = recent.reduce((s, h) => s + h.actualPower, 0) / recent.length
    if (mean > 0) {
      const variance =
        recent.reduce((s, h) => s + (h.actualPower - mean) ** 2, 0) / recent.length
      powerVolatility = Math.sqrt(variance) / mean
    }
  }
  return {
    windSpeed: p.windSpeed,
    actualPower: p.actualPower,
    theoreticalPower: p.theoreticalPower,
    efficiency,
    gearboxTemp: p.gearboxTemp,
    vibration: p.vibration,
    yawError: Math.abs(p.yawError),
    igbtTemp: p.igbtTemp,
    powerVolatility,
  }
}

export const PART_LABEL: Record<PartId, string> = {
  blades: '叶片系统',
  shaft: '主轴系统',
  gearbox: '齿轮箱',
  generator: '发电机 & 变流器',
  yaw: '偏航系统',
}

export function rootLabel(id: RootCauseId | null): string {
  return ROOT_CAUSE_OPTIONS.find((r) => r.id === id)?.label ?? '未作答'
}

export function measureLabel(id: MeasureId | null): string {
  return MEASURE_OPTIONS.find((m) => m.id === id)?.label ?? '未作答'
}

// ---------- Markdown 运维工单 & 诊断复盘卡 ----------
export interface WorkOrderInput {
  orderNo: string
  turbineId: string
  scenario: FaultScenarioId
  startedAt: number
  submittedAt: number
  elapsedSec: number
  answers: ChallengeAnswers
  result: ChallengeResult
  evidence: EvidenceSnapshot | null
}

function fmtDateTime(t: number): string {
  const d = new Date(t)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

function mark(ok: boolean): string {
  return ok ? '✅ 正确' : '❌ 错误'
}

export function buildMarkdownWorkOrder(input: WorkOrderInput): string {
  const { turbineId, scenario, answers, result, evidence } = input
  const meta = getScenario(scenario)
  const key = ANSWER_KEY[scenario]
  const grade = gradeOf(result.total)
  const ev = evidence

  const lines: string[] = []
  lines.push(`# 风电运维工单 & 诊断复盘卡`)
  lines.push('')
  lines.push(`> 风语 WindLab 故障诊断闯关 · 自动生成于 ${fmtDateTime(input.submittedAt)}`)
  lines.push('')
  lines.push(`| 工单字段 | 内容 |`)
  lines.push(`| --- | --- |`)
  lines.push(`| 工单编号 | ${input.orderNo} |`)
  lines.push(`| 机组编号 | ${turbineId} |`)
  lines.push(`| 故障定级 | **${key.severity}** |`)
  lines.push(`| 标准处置时限 | ${key.responseSla} |`)
  lines.push(`| 闯关用时 | ${input.elapsedSec} 秒 |`)
  lines.push(`| 诊断得分 | **${result.total} / 100（${grade.label}）** |`)
  lines.push('')
  lines.push(`## 一、标准诊断结论`)
  lines.push('')
  lines.push(`- **异常核心部件**：${PART_LABEL[key.part]}`)
  lines.push(`- **故障根因类型**：${rootLabel(key.root)}`)
  lines.push(`- **故障现象**：${meta.label}`)
  lines.push(`- **机理概述**：${meta.desc}`)
  lines.push('')
  lines.push(`## 二、遥测证据链（提交时刻快照）`)
  lines.push('')
  if (ev) {
    lines.push(`| 监测量 | 实时值 | 正常基线 / 阈值 |`)
    lines.push(`| --- | --- | --- |`)
    lines.push(`| 风速 | ${ev.windSpeed.toFixed(1)} m/s | 3–22 m/s |`)
    lines.push(
      `| 实际 / 理论功率 | ${Math.round(ev.actualPower)} / ${Math.round(ev.theoreticalPower)} kW | 效率 ≥ ${(THRESHOLDS.efficiencyWarn * 100).toFixed(0)}% |`,
    )
    lines.push(`| 功率效率 | ${(ev.efficiency * 100).toFixed(1)}% | 预警 ${THRESHOLDS.efficiencyWarn * 100}% / 故障 ${THRESHOLDS.efficiencyFault * 100}% |`)
    lines.push(`| 齿轮箱油温 | ${ev.gearboxTemp.toFixed(1)} °C | 预警 ${THRESHOLDS.gearboxTempWarn}°C / 故障 ${THRESHOLDS.gearboxTempFault}°C |`)
    lines.push(`| 主轴振动 | ${ev.vibration.toFixed(2)} mm/s | 预警 ${THRESHOLDS.vibWarn} / 故障 ${THRESHOLDS.vibFault} mm/s |`)
    lines.push(`| 偏航误差 | ${ev.yawError.toFixed(1)}° | 预警 ${THRESHOLDS.yawWarn}° / 故障 ${THRESHOLDS.yawFault}° |`)
    lines.push(`| IGBT 温度 | ${ev.igbtTemp.toFixed(0)} °C | 预警 ${THRESHOLDS.igbtWarn}°C / 故障 ${THRESHOLDS.igbtFault}° |`)
    lines.push(`| 功率波动率 | ${(ev.powerVolatility * 100).toFixed(1)}% | 正常 < 8% |`)
  } else {
    lines.push(`_提交时遥测快照不可用_`)
  }
  lines.push('')
  lines.push(`## 三、逐项评分对比`)
  lines.push('')
  lines.push(`| 评分项 | 分值 | 你的判断 | 标准答案 | 结果 |`)
  lines.push(`| --- | --- | --- | --- | --- |`)
  lines.push(
    `| 异常部件定位 | 30 | ${answers.part ? PART_LABEL[answers.part] : '未作答'} | ${PART_LABEL[key.part]} | ${mark(result.partCorrect)}（+${result.partScore}） |`,
  )
  lines.push(
    `| 故障根因归因 | 40 | ${rootLabel(answers.root)} | ${rootLabel(key.root)} | ${mark(result.rootCorrect)}（+${result.rootScore}） |`,
  )
  lines.push(
    `| 首要处置措施 | 30 | ${measureLabel(answers.measure)} | ${measureLabel(key.measure)} | ${mark(result.measureCorrect)}（+${result.measureScore}） |`,
  )
  lines.push('')
  lines.push(`## 四、标准处置工单`)
  lines.push('')
  lines.push(`1. **首要措施**：${measureLabel(key.measure)}`)
  lines.push(`2. **处置时限**：${key.responseSla}`)
  lines.push(`3. **复检标准**：相关监测量回落至正常基线并稳定 ≥ 10 分钟，告警全部复归。`)
  lines.push(`4. **闭环要求**：填写检修记录、留存曲线截图，提交值班工程师审核归档。`)
  lines.push('')
  lines.push(`## 五、复盘小结`)
  lines.push('')
  lines.push(`> ${grade.comment}`)
  lines.push('')
  lines.push(`---`)
  lines.push(`_工单编号 ${input.orderNo} · 风语 WindLab 实训系统 · 数据为公开机理合成，非真实企业数据_`)
  return lines.join('\n')
}

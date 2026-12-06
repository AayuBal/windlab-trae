// ===== 风语 WindLab · 前测 / 后测题库、评分与 localStorage 持久化 =====
// 纯前端实现：无后端、无数据库，会话与历史记录仅存浏览器 localStorage。
// 前测与后测各 4 题，覆盖 S1–S4 同考点变式场景；前测提交后不剧透答案。

export type AssessmentTopic = 'S1' | 'S2' | 'S3' | 'S4'

export interface AssessmentQuestion {
  id: string
  topic: AssessmentTopic
  topicLabel: string
  /** 题干（SCADA 场景描述） */
  scenario: string
  options: string[]
  /** 正确选项下标 */
  answer: number
  /** 考点解析（仅在后测完成后的报告中展示） */
  explain: string
}

// ---------- 前测题库（体验前 · SCADA 特征识别） ----------
export const PRE_QUESTIONS: AssessmentQuestion[] = [
  {
    id: 'pre-S1',
    topic: 'S1',
    topicLabel: '齿轮箱过热',
    scenario:
      '值班台 SCADA 显示：某机组齿轮箱油温在 20 分钟内由 62°C 持续爬坡至 92°C（故障线 88°C），同期主轴振动 RMS 由 1.8 升至 6.1 mm/s，实际功率仅小幅下降约 7%，IGBT 温度与偏航误差均正常。最可能的故障是？',
    options: [
      '齿轮箱轴承润滑失效 / 过热磨损',
      '叶片表面覆冰导致气动失衡',
      '偏航对风偏差 / 编码器失准',
      '变流器 IGBT 模块热失控',
    ],
    answer: 0,
    explain:
      '油温持续越故障线且振动同步抬升、功率仅小幅下降，是齿轮箱润滑/轴承类故障的典型组合特征；结冰与偏航以功率劈叉为主，IGBT 故障则伴随结温飙升与功率毛刺。',
  },
  {
    id: 'pre-S2',
    topic: 'S2',
    topicLabel: '叶片结冰',
    scenario:
      '低温高湿天气后，某机组在相同风速下实际功率较理论曲线低约 35%，传动链振动升至 4.6 mm/s，但齿轮箱油温 63°C、IGBT 温度 55°C 均未越限。最可能的故障是？',
    options: [
      '齿轮箱轴承过热',
      '叶片表面覆冰，气动外形失衡',
      '变流器 IGBT 热失控',
      '塔筒基础连接螺栓松动',
    ],
    answer: 1,
    explain:
      '效率大幅劈叉叠加振动抬升、而温度类指标全部正常，即“只偷懒不发烧”，指向叶片结冰破坏翼型并引入气动不平衡。',
  },
  {
    id: 'pre-S3',
    topic: 'S3',
    topicLabel: '偏航偏差',
    scenario:
      '某机组偏航误差连续 30 分钟保持在 19°~22° 的直流偏置（非瞬时波动），机舱视觉明显歪斜，功率较理论值波浪式下降约 20%，油温与 IGBT 温度正常。最可能的故障是？',
    options: [
      '叶片结冰降效',
      '齿轮箱润滑失效',
      '偏航对风偏差 / 编码器失准',
      '变流器冷却异常',
    ],
    answer: 2,
    explain:
      '偏航误差持续直流偏置、机舱歪斜、功率按 cos³θ 波浪衰减是偏航对风偏差的标志；其余三类故障均不会产生持续大偏航角。',
  },
  {
    id: 'pre-S4',
    topic: 'S4',
    topicLabel: '变流器异常',
    scenario:
      '某机组 IGBT 温度由 52°C 飙升至 106°C（故障线 95°C），实际功率曲线出现高频锯齿毛刺并每约 2 秒周期性骤降，齿轮箱油温和主轴振动基本正常。最可能的故障是？',
    options: [
      '偏航编码器失准',
      '叶片覆冰',
      '齿轮箱轴承磨损',
      '变流器 IGBT 模块热失控',
    ],
    answer: 3,
    explain:
      'IGBT 结温越限叠加功率高频纹波与周期性骤降、而传动链温度/振动正常，故障域收敛到变流器功率器件侧。',
  },
]

// ---------- 后测题库（体验后 · 同考点变式场景） ----------
export const POST_QUESTIONS: AssessmentQuestion[] = [
  {
    id: 'post-S1',
    topic: 'S1',
    topicLabel: '齿轮箱过热 · 变式',
    scenario:
      '巡检发现某机组齿轮箱油位显示正常，但油温 89°C 已越故障线，振动频谱出现明显 BPFO 轴承外圈特征频率，发电效率较平日下降约 8%。下列判断最贴切的是？',
    options: [
      '齿轮箱轴承点蚀 / 润滑膜失效引发过热',
      '叶片结冰造成的气动不平衡',
      '偏航制动卡钳打滑',
      'IGBT 驱动板开关时序紊乱',
    ],
    answer: 0,
    explain:
      '油位正常但油温越限并出现轴承特征频率，说明问题在轴承本体与润滑膜，而非缺油或其他系统。',
  },
  {
    id: 'post-S2',
    topic: 'S2',
    topicLabel: '叶片结冰 · 变式',
    scenario:
      '寒潮过后机组重启，功率效率仅 68%，振动频谱出现显著 1P 周期分量，三支叶片结冰传感器读数不均，而油温、IGBT、偏航误差均在正常范围。应判定为？',
    options: [
      '齿轮箱过热',
      '偏航对风偏差',
      '叶片不均匀覆冰，质量与气动失衡',
      '变流器直流母线过压',
    ],
    answer: 2,
    explain:
      '1P 周期振动 + 效率骤降 + 结冰传感器不均，且无温度/偏航越限，是不均匀覆冰的典型表现。',
  },
  {
    id: 'post-S3',
    topic: 'S3',
    topicLabel: '偏航偏差 · 变式',
    scenario:
      '复盘数据显示某机组偏航误差标准差很小（风向稳定），但均值长期为 +22°，风向标零位校核发现固定偏差，功率损失与 cos³(22°) 理论值吻合。最可能的根因是？',
    options: [
      '齿轮箱轴承磨损',
      '风向标零位 / 偏航编码器失准，持续对风偏差',
      '叶片气动外形结冰',
      'IGBT 水冷流量不足',
    ],
    answer: 1,
    explain:
      '误差标准差小但均值恒定偏置，说明不是阵风扰动而是测量零位问题，cos³ 损失吻合进一步锁定偏航链路。',
  },
  {
    id: 'post-S4',
    topic: 'S4',
    topicLabel: '变流器异常 · 变式',
    scenario:
      '某机组变流器水冷流量较额定偏低 30%，IGBT 结温升至 98°C，直流母线功率纹波明显、波动率达 22%，传动链振动与油温无异常。首要故障域与处置方向是？',
    options: [
      '齿轮箱换油与内窥镜检查',
      '启动叶片除冰程序',
      '校准偏航编码器零位',
      '限功率运行并排查变流器水冷 / IGBT',
    ],
    answer: 3,
    explain:
      '水冷流量不足 + IGBT 越限 + 高功率波动率且传动链正常，锁定变流器热失控，应先限功率降温再查冷却回路。',
  },
]

// ---------- 类型 ----------
/** 题目 id -> 所选选项下标 */
export type AnswersMap = Record<string, number>

export type AssessmentStep = 'pre' | 'guide' | 'post' | 'report'

export interface QuizScore {
  correct: number
  /** 0–100，每题 25 分 */
  score: number
  /** 0–100 正确率百分比 */
  accuracyPct: number
  perQuestion: { id: string; chosen: number; correct: boolean }[]
}

export interface QuizResultSnapshot {
  score: number
  correct: number
  accuracyPct: number
  elapsedSec: number
  answers: AnswersMap
}

export interface AssessmentSession {
  step: AssessmentStep
  preAnswers: AnswersMap
  preStartedAt: number
  preElapsedSec: number
  postAnswers: AnswersMap
  postStartedAt: number
  postElapsedSec: number
  feedback: string
  recordId: string | null
}

export interface AssessmentRecord {
  id: string
  completedAt: number
  pre: QuizResultSnapshot
  post: QuizResultSnapshot
  /** 正确率提升（百分点） */
  gainPctPoints: number
  /** 后测用时 - 前测用时（秒，负值表示更快） */
  deltaElapsedSec: number
  feedback: string
}

// ---------- localStorage 键与读写 ----------
const SESSION_KEY = 'windlab.assessment.session'
const RECORDS_KEY = 'windlab.assessment.records'
const MAX_RECORDS = 20
const QUESTION_SCORE = 25

function uid(): string {
  return `asmt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

export function createDefaultSession(): AssessmentSession {
  return {
    step: 'pre',
    preAnswers: {},
    preStartedAt: Date.now(),
    preElapsedSec: 0,
    postAnswers: {},
    postStartedAt: 0,
    postElapsedSec: 0,
    feedback: '',
    recordId: null,
  }
}

export function loadSession(): AssessmentSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<AssessmentSession>
    return { ...createDefaultSession(), ...parsed }
  } catch {
    return null
  }
}

export function saveSession(session: AssessmentSession): void {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session))
  } catch {
    /* ignore */
  }
}

export function clearSession(): void {
  try {
    localStorage.removeItem(SESSION_KEY)
  } catch {
    /* ignore */
  }
}

export function loadRecords(): AssessmentRecord[] {
  try {
    const raw = localStorage.getItem(RECORDS_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as AssessmentRecord[]) : []
  } catch {
    return []
  }
}

export function appendRecord(record: AssessmentRecord): void {
  try {
    const next = [record, ...loadRecords()].slice(0, MAX_RECORDS)
    localStorage.setItem(RECORDS_KEY, JSON.stringify(next))
  } catch {
    /* ignore */
  }
}

// ---------- 评分 ----------
export function scoreQuiz(questions: AssessmentQuestion[], answers: AnswersMap): QuizScore {
  const perQuestion = questions.map((q) => {
    const chosen = answers[q.id]
    return { id: q.id, chosen: chosen ?? -1, correct: chosen === q.answer }
  })
  const correct = perQuestion.filter((q) => q.correct).length
  return {
    correct,
    score: correct * QUESTION_SCORE,
    accuracyPct: Math.round((correct / questions.length) * 100),
    perQuestion,
  }
}

export function isQuizComplete(
  questions: AssessmentQuestion[],
  answers: AnswersMap,
): boolean {
  return questions.every((q) => typeof answers[q.id] === 'number')
}

/** 由会话快照组装一条完整实测记录 */
export function buildRecordFromSession(session: AssessmentSession): AssessmentRecord {
  const pre = scoreQuiz(PRE_QUESTIONS, session.preAnswers)
  const post = scoreQuiz(POST_QUESTIONS, session.postAnswers)
  return {
    id: session.recordId ?? uid(),
    completedAt: Date.now(),
    pre: {
      score: pre.score,
      correct: pre.correct,
      accuracyPct: pre.accuracyPct,
      elapsedSec: session.preElapsedSec,
      answers: session.preAnswers,
    },
    post: {
      score: post.score,
      correct: post.correct,
      accuracyPct: post.accuracyPct,
      elapsedSec: session.postElapsedSec,
      answers: session.postAnswers,
    },
    gainPctPoints: post.accuracyPct - pre.accuracyPct,
    deltaElapsedSec: session.postElapsedSec - session.preElapsedSec,
    feedback: session.feedback.trim(),
  }
}

// ---------- Markdown 实测结果 ----------
function fmtDateTime(t: number): string {
  const d = new Date(t)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

export function buildAssessmentMarkdown(rec: AssessmentRecord): string {
  const faster = rec.deltaElapsedSec <= 0
  const lines: string[] = []
  lines.push('# 风语 WindLab 学习增益实测报告')
  lines.push('')
  lines.push(`> 完成时间：${fmtDateTime(rec.completedAt)} · 记录编号：${rec.id}`)
  lines.push('')
  lines.push('## 一、总分与正确率对比')
  lines.push('')
  lines.push('| 指标 | 前测（体验前） | 后测（体验后） | 变化 |')
  lines.push('| --- | --- | --- | --- |')
  lines.push(
    `| 得分（满分 100） | ${rec.pre.score} | ${rec.post.score} | ${rec.post.score - rec.pre.score >= 0 ? '+' : ''}${rec.post.score - rec.pre.score} |`,
  )
  lines.push(
    `| 正确率 | ${rec.pre.accuracyPct}% | ${rec.post.accuracyPct}% | ${rec.gainPctPoints >= 0 ? '+' : ''}${rec.gainPctPoints} 个百分点 |`,
  )
  lines.push(
    `| 答对题数（共 4 题） | ${rec.pre.correct} / 4 | ${rec.post.correct} / 4 | ${rec.post.correct - rec.pre.correct >= 0 ? '+' : ''}${rec.post.correct - rec.pre.correct} |`,
  )
  lines.push(
    `| 答题用时 | ${rec.pre.elapsedSec} 秒 | ${rec.post.elapsedSec} 秒 | ${faster ? '加快' : '增加'} ${Math.abs(rec.deltaElapsedSec)} 秒 |`,
  )
  lines.push('')
  lines.push('## 二、学习增益结论')
  lines.push('')
  lines.push(
    `- 正确率提升 **${rec.gainPctPoints >= 0 ? '+' : ''}${rec.gainPctPoints} 个百分点**，得分由 ${rec.pre.score} 提升至 ${rec.post.score}。`,
  )
  lines.push(
    `- 答题节奏${faster ? '加快' : '放慢'} ${Math.abs(rec.deltaElapsedSec)} 秒，体现实训后对 SCADA 故障特征的熟悉度变化。`,
  )
  lines.push('')
  lines.push('## 三、一句真实体验反馈')
  lines.push('')
  lines.push(rec.feedback ? `> ${rec.feedback}` : '> （未填写）')
  lines.push('')
  lines.push('---')
  lines.push('_数据为公开机理合成的实训数据，存储于浏览器本地 localStorage，不含真实企业数据。_')
  return lines.join('\n')
}

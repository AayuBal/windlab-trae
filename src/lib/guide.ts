// ===== 风语 WindLab · 新手引导状态（纯前端 localStorage） =====

const GUIDE_KEY = 'windlab.guide.dismissed'
const WELCOME_KEY = 'windlab.welcome.seen'

/** 是否已完成或跳过引导 */
export function isGuideDismissed(): boolean {
  try {
    return localStorage.getItem(GUIDE_KEY) === '1'
  } catch {
    return false
  }
}

/** 标记为已完成 / 已跳过 */
export function markGuideDismissed(): void {
  try {
    localStorage.setItem(GUIDE_KEY, '1')
  } catch {
    /* ignore */
  }
}

/** 清除标记（供「?」按钮随时重新唤起指引） */
export function clearGuideDismissed(): void {
  try {
    localStorage.removeItem(GUIDE_KEY)
  } catch {
    /* ignore */
  }
}

/** 是否已阅读首次进入的欢迎概念卡 */
export function isWelcomeSeen(): boolean {
  try {
    return localStorage.getItem(WELCOME_KEY) === '1'
  } catch {
    return false
  }
}

/** 标记欢迎概念卡已阅读（首次访问不再自动弹出，仍可用「?」手动唤起） */
export function markWelcomeSeen(): void {
  try {
    localStorage.setItem(WELCOME_KEY, '1')
  } catch {
    /* ignore */
  }
}

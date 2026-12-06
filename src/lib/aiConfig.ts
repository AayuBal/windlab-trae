// ===== 风语 WindLab · AI 引擎配置（localStorage 持久化） =====

export interface AiConfig {
  baseUrl: string
  apiKey: string
  model: string
  enabled: boolean
}

export const AI_CONFIG_KEY = 'windlab.aiConfig'

export const DEFAULT_AI_CONFIG: AiConfig = {
  baseUrl: '',
  apiKey: '',
  model: '',
  enabled: false,
}

export function loadAiConfig(): AiConfig {
  try {
    const raw = localStorage.getItem(AI_CONFIG_KEY)
    if (raw) return { ...DEFAULT_AI_CONFIG, ...(JSON.parse(raw) as Partial<AiConfig>) }
  } catch {
    /* ignore */
  }
  return { ...DEFAULT_AI_CONFIG }
}

export function saveAiConfig(cfg: AiConfig): void {
  try {
    localStorage.setItem(AI_CONFIG_KEY, JSON.stringify(cfg))
  } catch {
    /* ignore */
  }
}

/** 是否具备调用远程大模型的最小条件 */
export function isRemoteReady(cfg: AiConfig): boolean {
  return Boolean(cfg.enabled && cfg.baseUrl.trim() && cfg.apiKey.trim() && cfg.model.trim())
}

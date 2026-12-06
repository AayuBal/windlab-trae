// ===== 时间/数值格式化工具 =====

export function fmtClock(t: number): string {
  const d = new Date(t)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

export function fmtShort(t: number): string {
  return fmtClock(t).slice(3) // MM:SS
}

export function fmtNum(v: number, digits = 0): string {
  return v.toFixed(digits)
}

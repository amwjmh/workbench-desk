/**
 * rem 自适应适配
 *
 * 规则：1rem = 16px（以 1920px 设计稿为基准），根元素 font-size 随视口宽度等比缩放，
 * 页面内所有 rem 尺寸随之自动适配，无需修改任何样式。
 */

/** 设计稿基准宽度 */
const DESIGN_WIDTH = 1920
/** 设计稿基准根字体大小：1rem = 16px（与构建工具 rootValue 保持一致） */
const DESIGN_BASE_FONT_SIZE = 16
/** 根字体下限，避免小屏（移动端）下文字过小难以阅读 */
const MIN_FONT_SIZE = 12
/** 根字体上限，避免超大屏下元素被过度放大 */
const MAX_FONT_SIZE = 22
/** resize/orientationchange 防抖延迟（毫秒） */
const RESIZE_DEBOUNCE_DELAY = 150

/** 根据视口宽度计算并设置 html 根元素 font-size */
function setRootFontSize(): void {
  const viewportWidth = document.documentElement.clientWidth
  const fontSize = (viewportWidth / DESIGN_WIDTH) * DESIGN_BASE_FONT_SIZE
  const clamped = Math.min(Math.max(fontSize, MIN_FONT_SIZE), MAX_FONT_SIZE)
  document.documentElement.style.fontSize = `${clamped.toFixed(2)}px`
}

/** 防抖：事件停止触发 delay 毫秒后才真正执行，避免频繁重绘 */
function debounce<T extends (...args: never[]) => void>(fn: T, delay: number) {
  let timer: ReturnType<typeof setTimeout> | undefined
  return (...args: Parameters<T>) => {
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => fn(...args), delay)
  }
}

const handleViewportChange = debounce(setRootFontSize, RESIZE_DEBOUNCE_DELAY)

/** 初始化 rem 适配：页面初始加载立即执行一次，并监听窗口变化 */
export function initRemAdapter(): void {
  setRootFontSize()
  window.addEventListener('resize', handleViewportChange)
  window.addEventListener('orientationchange', handleViewportChange)
  // 部分浏览器 orientationchange 后 clientWidth 尚未更新，在 load 后再校准一次
  window.addEventListener('load', setRootFontSize, { once: true })
}

/**
 * 浮层定位（兼容 html{zoom} 整体缩放）。
 *
 * 关键：getBoundingClientRect() 与 window.innerWidth/innerHeight 都是「视觉坐标」，
 * 而 fixed 元素的 left/top 是 CSS 坐标，视觉位置 = CSS 值 × zoom。
 * 因此全程用视觉坐标计算，最后统一除以 zoom 转回 CSS 坐标。
 * 空间不足时向右/下展开，否则向左/上翻转，始终留在视口内。
 */
export function placePopover(
  anchor: DOMRect | null,
  width: number,
  height: number,
): { left: number; top: number } {
  const z = Number.parseFloat(getComputedStyle(document.documentElement).zoom) || 1
  const vw = window.innerWidth
  const vh = window.innerHeight
  const w = width * z
  const h = height * z
  const margin = 12

  if (!anchor) {
    return {
      left: Math.max(margin, Math.round((vw - w) / 2 / z)),
      top: Math.max(margin, Math.round((vh - h) / 2 / z)),
    }
  }

  let vx = anchor.left
  if (vx + w > vw - margin) vx = anchor.right - w
  let vy = anchor.bottom + 8
  if (vy + h > vh - margin) vy = anchor.top - h - 8

  return {
    left: Math.max(margin, Math.round(vx / z)),
    top: Math.max(margin, Math.round(vy / z)),
  }
}

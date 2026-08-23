export const CHAT_SCROLL_BOTTOM_THRESHOLD_PX = 64

export function isChatScrollNearBottom(
  scrollTop: number,
  clientHeight: number,
  scrollHeight: number,
  thresholdPx = CHAT_SCROLL_BOTTOM_THRESHOLD_PX
): boolean {
  return scrollHeight - scrollTop - clientHeight <= thresholdPx
}

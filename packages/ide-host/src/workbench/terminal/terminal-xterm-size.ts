/** xterm FitAddon / PTY treat sub-2 as unusable. */
export function containerHasUsableSize(width: number, height: number): boolean {
  return width >= 2 && height >= 2
}

/**
 * SIGWINCH while restored history is on screen (gate already open) lets the
 * shell clear the buffer. While the gate is still closed, the PTY must learn
 * the fitted size so COLUMNS matches the pane — especially a full-width group
 * sitting beside a 2-way split.
 */
export function shouldNotifyPtyResize(protectRestored: boolean, gateOpen: boolean): boolean {
  return !(protectRestored && gateOpen)
}

/** Map a viewport point to a textarea caret index (for hover hit-testing). */
export function getTextareaCaretIndexFromPoint(
  element: HTMLTextAreaElement,
  clientX: number,
  clientY: number
): number {
  const value = element.value
  const rect = element.getBoundingClientRect()
  if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) {
    return -1
  }

  const computed = window.getComputedStyle(element)
  const mirror = document.createElement('div')
  mirror.style.position = 'absolute'
  mirror.style.visibility = 'hidden'
  mirror.style.whiteSpace = 'pre-wrap'
  mirror.style.wordWrap = 'break-word'
  mirror.style.overflow = 'hidden'
  mirror.style.top = '0'
  mirror.style.left = '-9999px'
  mirror.style.width = `${element.clientWidth}px`
  mirror.style.font = computed.font
  mirror.style.lineHeight = computed.lineHeight
  mirror.style.letterSpacing = computed.letterSpacing
  mirror.style.wordSpacing = computed.wordSpacing
  mirror.style.padding = computed.padding
  mirror.style.border = computed.border
  mirror.style.boxSizing = computed.boxSizing

  document.body.appendChild(mirror)

  const offsetX = clientX - rect.left - element.clientLeft + element.scrollLeft
  const offsetY = clientY - rect.top - element.clientTop + element.scrollTop

  let index = value.length
  for (let i = 0; i <= value.length; i++) {
    mirror.textContent = value.slice(0, i)
    const marker = document.createElement('span')
    marker.textContent = value[i] ?? '\u200b'
    mirror.appendChild(marker)
    const top = marker.offsetTop
    const left = marker.offsetLeft
    const height = marker.offsetHeight || parseFloat(computed.lineHeight) || 16
    mirror.removeChild(marker)

    if (offsetY < top || (offsetY <= top + height && offsetX <= left)) {
      index = i
      break
    }
  }

  mirror.remove()
  return index
}

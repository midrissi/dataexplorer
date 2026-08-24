/** Matches `minmax(7.25rem, 1fr)` icon tiles. */
export const TRUSTED_FOLDER_ICON_COL_MIN_PX = 116
export const TRUSTED_FOLDER_ICON_GAP_PX = 10
export const TRUSTED_FOLDER_ICON_PAD_PX = 12
/** Fixed thumb height so wide columns cannot grow past the virtual row. */
export const TRUSTED_FOLDER_ICON_THUMB_PX = 88
/** Thumb + two-line name + size/type row + tile padding. */
export const TRUSTED_FOLDER_ICON_ROW_PX = 160

export function trustedFolderIconColumnCount(viewportWidth: number): number {
  const inner = Math.max(
    TRUSTED_FOLDER_ICON_COL_MIN_PX,
    viewportWidth - TRUSTED_FOLDER_ICON_PAD_PX * 2
  )
  return Math.max(
    1,
    Math.floor(
      (inner + TRUSTED_FOLDER_ICON_GAP_PX) /
        (TRUSTED_FOLDER_ICON_COL_MIN_PX + TRUSTED_FOLDER_ICON_GAP_PX)
    )
  )
}

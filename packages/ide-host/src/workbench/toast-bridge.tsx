import { useToast } from '@4d/ui'
import { useEffect } from 'react'
import { useWorkbenchStore } from './workbench-store'

export function WorkbenchToastBridge() {
  const toast = useWorkbenchStore((s) => s.toast)
  const setToast = useWorkbenchStore((s) => s.setToast)
  const showToast = useToast()

  useEffect(() => {
    if (!toast) return
    if (toast.type === 'error') {
      showToast.error(toast.message)
    } else {
      showToast.info(toast.message)
    }
    setToast(null)
  }, [toast, showToast, setToast])

  return null
}

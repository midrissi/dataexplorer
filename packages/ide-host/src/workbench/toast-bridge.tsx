import { useToast } from '@4d/ui'
import { useEffect } from 'react'
import { useWorkbenchStore } from './workbench-store'

export function WorkbenchToastBridge() {
  const toast = useWorkbenchStore((s) => s.toast)
  const setToast = useWorkbenchStore((s) => s.setToast)
  const toastDismissId = useWorkbenchStore((s) => s.toastDismissId)
  const showToast = useToast()

  useEffect(() => {
    if (!toastDismissId) return
    showToast.dismiss(toastDismissId)
    useWorkbenchStore.setState({ toastDismissId: null })
  }, [toastDismissId, showToast])

  useEffect(() => {
    if (!toast) return
    const id = toast.id
    const options = {
      id,
      duration: toast.duration,
      action: toast.action
        ? {
            label: toast.action.label,
            icon: toast.action.icon,
            onClick: () => {
              toast.action?.onClick()
            },
          }
        : undefined,
    }
    if (toast.type === 'error') {
      showToast.error(toast.message, options)
    } else {
      showToast.info(toast.message, options)
    }
    setToast(null)
  }, [toast, showToast, setToast])

  return null
}

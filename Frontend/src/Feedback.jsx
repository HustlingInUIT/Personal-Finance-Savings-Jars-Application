import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

const FeedbackContext = createContext(null)

export function FeedbackProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const [dialog, setDialog] = useState(null)
  const nextId = useRef(1)

  const dismissToast = useCallback((id) => {
    setToasts((current) => current.filter((item) => item.id !== id))
  }, [])

  const pushToast = useCallback((message, tone = 'success', options = {}) => {
    const id = nextId.current++
    const action = options?.action || null
    const duration = options?.duration || (action ? 6000 : 3400)
    setToasts((current) => [...current.slice(-3), { id, message, tone, action }])
    setTimeout(() => {
      setToasts((current) => current.filter((item) => item.id !== id))
    }, duration)
  }, [])

  const confirmDialog = useCallback((options) => {
    return new Promise((resolve) => {
      setDialog({
        title: options?.title || 'Xác nhận thao tác',
        message: options?.message || '',
        confirmLabel: options?.confirmLabel || 'Xác nhận',
        cancelLabel: options?.cancelLabel || 'Hủy',
        tone: options?.tone || 'danger',
        resolve
      })
    })
  }, [])

  const closeDialog = useCallback((accepted) => {
    setDialog((current) => {
      if (current?.resolve) current.resolve(Boolean(accepted))
      return null
    })
  }, [])

  useEffect(() => {
    if (!dialog) return undefined
    const onKeyDown = (event) => {
      if (event.key === 'Escape') closeDialog(false)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [dialog, closeDialog])

  const value = {
    toast: {
      success: (msg, options) => pushToast(msg, 'success', options),
      error: (msg, options) => pushToast(msg, 'error', options),
      info: (msg, options) => pushToast(msg, 'info', options)
    },
    confirmDialog
  }

  return (
    <FeedbackContext.Provider value={value}>
      {children}

      {typeof document !== 'undefined' && createPortal(
        <>
          {/* Vùng hiển thị Toast */}
          {toasts.length > 0 && (
            <div
              aria-live="polite"
              className="pointer-events-none fixed top-4 right-4 z-[1100] flex w-[min(360px,calc(100vw-2rem))] flex-col gap-2"
            >
              {toasts.map((item) => {
                const badge = item.tone === 'error' ? '⚠️' : item.tone === 'info' ? 'ℹ️' : '✓'
                const accent =
                  item.tone === 'error'
                    ? 'border-alert/30 bg-white dark:bg-gray-900 text-alert'
                    : 'border-sage/30 bg-white dark:bg-gray-900 text-ink dark:text-gray-100'
                const iconBg =
                  item.tone === 'error'
                    ? 'bg-alert/15 text-alert'
                    : 'bg-sage/15 text-sage'

                return (
                  <div
                    key={item.id}
                    role="status"
                    className={`pointer-events-auto flex items-center gap-2.5 rounded-2xl border px-3.5 py-3 shadow-xl animate-modalPop ${accent}`}
                  >
                    <span
                      aria-hidden="true"
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${iconBg}`}
                    >
                      {badge}
                    </span>
                    <p className="min-w-0 flex-1 text-xs sm:text-sm font-semibold leading-snug text-ink dark:text-gray-100">
                      {item.message}
                    </p>
                    {item.action?.label && (
                      <button
                        type="button"
                        onClick={() => {
                          item.action.onClick?.()
                          dismissToast(item.id)
                        }}
                        className="shrink-0 rounded-lg bg-sage/15 hover:bg-sage/25 px-2.5 py-1 text-xs font-extrabold text-sage transition-colors cursor-pointer"
                      >
                        {item.action.label}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => dismissToast(item.id)}
                      aria-label="Đóng thông báo"
                      className="shrink-0 rounded-lg p-1 text-xs text-gray-400 hover:bg-mist dark:hover:bg-gray-800 hover:text-ink cursor-pointer"
                    >
                      ✕
                    </button>
                  </div>
                )
              })}
            </div>
          )}

          {/* Hộp thoại Xác nhận (thay thế window.confirm) */}
          {dialog && (
            <div
              className="fixed inset-0 z-[1050] flex items-center justify-center bg-black/55 backdrop-blur-sm p-4 animate-fadeIn"
              onClick={() => closeDialog(false)}
            >
              <div
                role="alertdialog"
                aria-modal="true"
                aria-labelledby="confirm-dialog-title"
                aria-describedby="confirm-dialog-desc"
                onClick={(event) => event.stopPropagation()}
                className="w-full max-w-sm rounded-2xl border border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 p-5 text-ink dark:text-gray-100 shadow-2xl animate-modalPop"
              >
                <h3 id="confirm-dialog-title" className="text-base font-bold text-ink">
                  {dialog.title}
                </h3>
                <p id="confirm-dialog-desc" className="mt-2 text-xs sm:text-sm leading-relaxed text-gray-500 dark:text-gray-400">
                  {dialog.message}
                </p>
                <div className="mt-5 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => closeDialog(false)}
                    className="rounded-xl bg-mist dark:bg-gray-800 px-4 py-2 text-xs font-bold text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors cursor-pointer"
                  >
                    {dialog.cancelLabel}
                  </button>
                  <button
                    type="button"
                    autoFocus
                    onClick={() => closeDialog(true)}
                    className={`rounded-xl px-4 py-2 text-xs font-bold text-white transition-all shadow-sm cursor-pointer ${
                      dialog.tone === 'danger'
                        ? 'bg-alert hover:opacity-90'
                        : 'bg-sage hover:bg-sage/90'
                    }`}
                  >
                    {dialog.confirmLabel}
                  </button>
                </div>
              </div>
            </div>
          )}
        </>,
        document.body
      )}
    </FeedbackContext.Provider>
  )
}

export function useFeedback() {
  const ctx = useContext(FeedbackContext)
  if (!ctx) {
    return {
      toast: { success: () => {}, error: () => {}, info: () => {} },
      confirmDialog: async () => true
    }
  }
  return ctx
}

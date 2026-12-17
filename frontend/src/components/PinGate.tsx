import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { clearPin, hasPin, isUnlocked, lockPin, setPin, unlockPin, validPinFormat, verifyPin } from '../lib/pin'
import { FaLock, FaLockOpen } from 'react-icons/fa'

type ManageMode = 'set' | 'change' | 'remove'

/**
 * Route wrapper protecting Journal + Safety Plan with an optional device PIN.
 * Locked: full-screen PIN prompt (content not rendered). Unlocked: children
 * plus a small management bar (set/change/remove/lock now). Hiding the tab
 * (phone locked / app switch) re-locks automatically when a PIN exists.
 */
export function PinGate({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  const [pinExists, setPinExists] = useState<boolean>(() => hasPin())
  const [unlocked, setUnlocked] = useState<boolean>(() => !hasPin() || isUnlocked())
  const [showManage, setShowManage] = useState(false)
  const [mode, setMode] = useState<ManageMode>('set')
  const [unlockInput, setUnlockInput] = useState('')
  const [currentPin, setCurrentPin] = useState('')
  const [newPin, setNewPin] = useState('')
  const [confirmPin, setConfirmPin] = useState('')
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const unlockRef = useRef<HTMLInputElement>(null)

  // Auto-lock when the tab/app is hidden (phone locked, app switch).
  useEffect(() => {
    function onVisibility() {
      if (document.hidden && hasPin()) {
        lockPin()
        setUnlocked(false)
      }
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])

  useEffect(() => {
    if (!unlocked && pinExists) unlockRef.current?.focus()
  }, [unlocked, pinExists])

  function resetManage() {
    setCurrentPin('')
    setNewPin('')
    setConfirmPin('')
    setMessage(null)
  }

  async function onUnlock(event: FormEvent) {
    event.preventDefault()
    if (await verifyPin(unlockInput)) {
      unlockPin()
      setUnlocked(true)
      setUnlockInput('')
      setMessage(null)
    } else {
      setMessage({ ok: false, text: t('pin.wrongPin') })
    }
  }

  async function onSaveManage(event: FormEvent) {
    event.preventDefault()
    setMessage(null)
    if (mode === 'remove') {
      if (!(await verifyPin(currentPin))) {
        setMessage({ ok: false, text: t('pin.wrongPin') })
        return
      }
      clearPin()
      setPinExists(false)
      setUnlocked(true)
      setShowManage(false)
      setMessage({ ok: true, text: t('pin.pinRemoved') })
      return
    }
    if (mode === 'change' && !(await verifyPin(currentPin))) {
      setMessage({ ok: false, text: t('pin.wrongPin') })
      return
    }
    if (!validPinFormat(newPin)) {
      setMessage({ ok: false, text: t('pin.pinTooShort') })
      return
    }
    if (newPin !== confirmPin) {
      setMessage({ ok: false, text: t('pin.pinMismatch') })
      return
    }
    await setPin(newPin)
    unlockPin()
    setPinExists(true)
    setUnlocked(true)
    setShowManage(false)
    resetManage()
    setMessage({ ok: true, text: t('pin.pinSaved') })
  }

  if (pinExists && !unlocked) {
    return (
      <div className="mx-auto max-w-md rounded-2xl bg-white p-6 shadow">
        <h1 className="text-2xl font-extrabold"><FaLock aria-hidden="true" /> {t('pin.lockedTitle')}</h1>
        <p className="mt-2 text-lg">{t('pin.lockedText')}</p>
        <form onSubmit={(e) => void onUnlock(e)} className="mt-4 space-y-3">
          <label className="block">
            <span className="font-bold">{t('pin.pinLabel')}</span>
            <input
              ref={unlockRef}
              type="password"
              inputMode="numeric"
              autoComplete="off"
              value={unlockInput}
              onChange={(e) => setUnlockInput(e.target.value)}
              className="mt-1 w-full rounded-xl border-2 border-stone-400 px-3 py-3 text-2xl tracking-widest"
            />
          </label>
          {message && !message.ok && (
            <p className="rounded-xl bg-red-100 p-3 font-bold text-red-900" role="alert">
              {message.text}
            </p>
          )}
          <button
            type="submit"
            className="touch-target w-full rounded-2xl bg-teal-800 px-6 py-3 text-lg font-extrabold text-white hover:bg-teal-900"
          >
            <FaLockOpen aria-hidden="true" /> {t('pin.unlock')}
          </button>
        </form>
        <p className="mt-4 text-sm text-stone-600">{t('pin.forgotHint')}</p>
      </div>
    )
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2 rounded-2xl bg-white p-3 shadow">
        <span className="font-bold">
          <FaLock aria-hidden="true" /> {pinExists ? t('pin.pinOn') : t('pin.pinOff')}
        </span>
        {pinExists ? (
          <>
            <button
              type="button"
              onClick={() => {
                lockPin()
                setUnlocked(false)
              }}
              className="touch-target rounded-xl bg-stone-200 px-4 py-2 font-bold hover:bg-stone-300"
            >
              {t('pin.lockNow')}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('change')
                resetManage()
                setShowManage((v) => !v)
              }}
              className="touch-target rounded-xl bg-white px-4 py-2 font-bold ring-2 ring-stone-400 hover:bg-stone-100"
            >
              {t('pin.changePin')}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('remove')
                resetManage()
                setShowManage((v) => !v)
              }}
              className="touch-target rounded-xl bg-white px-4 py-2 font-bold text-red-800 ring-2 ring-red-700 hover:bg-red-50"
            >
              {t('pin.removePin')}
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => {
              setMode('set')
              resetManage()
              setShowManage((v) => !v)
            }}
            className="touch-target rounded-xl bg-teal-800 px-4 py-2 font-bold text-white hover:bg-teal-900"
          >
            {t('pin.setPin')}
          </button>
        )}
        {message && (
          <span
            role="status"
            className={`font-bold ${message.ok ? 'text-teal-900' : 'text-red-800'}`}
          >
            {message.text}
          </span>
        )}
      </div>

      {showManage && (
        <form
          onSubmit={(e) => void onSaveManage(e)}
          className="mb-4 grid gap-3 rounded-2xl bg-white p-4 shadow sm:grid-cols-3"
        >
          {(mode === 'change' || mode === 'remove') && (
            <label className="block">
              <span className="font-bold">{t('pin.currentPin')}</span>
              <input
                type="password"
                inputMode="numeric"
                autoComplete="off"
                value={currentPin}
                onChange={(e) => setCurrentPin(e.target.value)}
                className="mt-1 w-full rounded-xl border-2 border-stone-400 px-3 py-2 text-lg"
              />
            </label>
          )}
          {mode !== 'remove' && (
            <>
              <label className="block">
                <span className="font-bold">{mode === 'set' ? t('pin.newPin') : t('pin.newPin')}</span>
                <input
                  type="password"
                  inputMode="numeric"
                  autoComplete="off"
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value)}
                  className="mt-1 w-full rounded-xl border-2 border-stone-400 px-3 py-2 text-lg"
                />
              </label>
              <label className="block">
                <span className="font-bold">{t('pin.confirmPin')}</span>
                <input
                  type="password"
                  inputMode="numeric"
                  autoComplete="off"
                  value={confirmPin}
                  onChange={(e) => setConfirmPin(e.target.value)}
                  className="mt-1 w-full rounded-xl border-2 border-stone-400 px-3 py-2 text-lg"
                />
              </label>
            </>
          )}
          <div className="flex items-end gap-2">
            <button
              type="submit"
              className="touch-target rounded-xl bg-teal-800 px-5 py-2 font-extrabold text-white hover:bg-teal-900"
            >
              {mode === 'remove' ? t('pin.removePin') : t('pin.savePin')}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowManage(false)
                resetManage()
              }}
              className="touch-target rounded-xl bg-white px-5 py-2 font-bold ring-2 ring-stone-400 hover:bg-stone-100"
            >
              {t('supportFlow.back')}
            </button>
          </div>
        </form>
      )}

      {children}
    </>
  )
}

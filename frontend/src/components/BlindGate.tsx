import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { setGuideEnabled } from '../accessibility/spokenGuide'
import { type AnswerLanguage } from '../lib/api'
import { useApp } from '../state'

/** First-arrival gate: ask whether she is blind/visually impaired and wants
 *  voice mode, in her own language (Burmese or English). Asked once per
 *  device (localStorage); voice mode stays toggleable in the header. */
export function BlindGate() {
  const { t, i18n } = useTranslation()
  const { setBlindMode } = useApp()
  const [asked, setAsked] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('hershield.blindAsked') === '1'
    } catch {
      return false
    }
  })
  const [lang, setLang] = useState<AnswerLanguage>(i18n.language === 'en' ? 'en' : 'my')
  const yesRef = useRef<HTMLButtonElement>(null)
  const dialogRef = useRef<HTMLDivElement>(null)
  const prevFocusRef = useRef<HTMLElement | null>(null)

  // Remember where focus was so closing the gate returns there.
  useEffect(() => {
    prevFocusRef.current = document.activeElement as HTMLElement | null
  }, [])

  useEffect(() => {
    if (!asked) yesRef.current?.focus()
  }, [asked])

  function finish(blind: boolean) {
    try {
      window.localStorage.setItem('hershield.blindAsked', '1')
    } catch {
      // gate will ask again next visit
    }
    setAsked(true)
    if (blind) {
      void i18n.changeLanguage(lang)
      try {
        window.localStorage.setItem('hershield.language', lang)
      } catch {
        // applies this visit only
      }
      setBlindMode(true, lang)
      // Guidance default is read before the gate is answered (and cached), so
      // turning blind/voice mode on must explicitly enable spoken guidance.
      setGuideEnabled(true)
    }
    prevFocusRef.current?.focus?.()
  }

  useEffect(() => {
    if (asked) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        finish(false)
        return
      }
      // Simple focus trap: keep Tab cycling inside the dialog.
      if (event.key === 'Tab' && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), input:not([disabled]), select, a[href], [tabindex]:not([tabindex="-1"])',
          ),
        ).filter((el) => el.offsetParent !== null)
        if (focusables.length === 0) return
        const first = focusables[0]
        const last = focusables[focusables.length - 1]
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault()
          last.focus()
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault()
          first.focus()
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
    // finish is stable enough for this one-shot gate
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asked, lang])

  if (asked) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="blind-gate-title"
        className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl"
      >
        <h2 id="blind-gate-title" className="text-2xl font-extrabold">
          🎧 {t('blind.gateTitle')}
        </h2>
        <p className="mt-3 text-lg">{t('blind.gateText')}</p>

        <fieldset className="mt-4">
          <legend className="font-bold">{t('blind.chooseVoiceLang')}</legend>
          <div className="mt-2 flex gap-3">
            <label className="touch-target flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-2xl px-4 py-3 text-lg font-bold ring-2 ring-stone-300 has-checked:bg-teal-800 has-checked:text-white has-checked:ring-teal-800">
              <input
                type="radio"
                name="blind-lang"
                value="my"
                checked={lang === 'my'}
                onChange={() => setLang('my')}
                className="h-5 w-5"
              />
              မြန်မာ
            </label>
            <label className="touch-target flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-2xl px-4 py-3 text-lg font-bold ring-2 ring-stone-300 has-checked:bg-teal-800 has-checked:text-white has-checked:ring-teal-800">
              <input
                type="radio"
                name="blind-lang"
                value="en"
                checked={lang === 'en'}
                onChange={() => setLang('en')}
                className="h-5 w-5"
              />
              English
            </label>
          </div>
        </fieldset>

        <div className="mt-5 grid gap-2">
          <button
            ref={yesRef}
            type="button"
            onClick={() => finish(true)}
            className="touch-target rounded-2xl bg-rose-700 px-6 py-4 text-lg font-extrabold text-white hover:bg-rose-800"
          >
            {t('blind.gateYes')}
          </button>
          <button
            type="button"
            onClick={() => finish(false)}
            className="touch-target rounded-2xl bg-white px-6 py-3 text-lg font-bold ring-2 ring-stone-400 hover:bg-stone-100"
          >
            {t('blind.gateNo')}
          </button>
        </div>
      </div>
    </div>
  )
}

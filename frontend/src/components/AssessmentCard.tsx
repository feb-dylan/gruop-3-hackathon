import { useTranslation } from 'react-i18next'

import type { Assessment } from '../lib/api'

/**
 * Structured AI assessment card: possible categories, the behaviors that
 * matched each one, a plain explanation, and explicitly what is still
 * uncertain. Never a diagnosis, a legal decision, or a danger score.
 */
export function AssessmentCard({ assessment }: { assessment: Assessment }) {
  const { t } = useTranslation()
  const { categories, other_possible_categories: other } = assessment

  return (
    <section
      aria-label={t('assessment.title')}
      className="mt-3 rounded-2xl bg-white p-4 shadow ring-1 ring-stone-200"
    >
      <h3 className="text-lg font-extrabold">🔍 {t('assessment.title')}</h3>
      {categories.length > 0 ? (
        <ul className="mt-2 space-y-3">
          {categories.map((cat) => (
            <li key={cat.type} className="rounded-xl bg-stone-50 p-3">
              <p className="font-extrabold text-teal-900">
                {t(`indicators.${cat.type}`, { defaultValue: cat.type })}
              </p>
              <p className="mt-1 text-base">{cat.explanation}</p>
              {cat.indicators.length > 0 && (
                <>
                  <p className="mt-1 text-sm font-bold">{t('assessment.whatMatched')}</p>
                  <ul className="list-disc ps-6 text-base">
                    {cat.indicators.map((indicator) => (
                      <li key={indicator}>{indicator}</li>
                    ))}
                  </ul>
                </>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-base">{t('assessment.nothingMatched')}</p>
      )}

      {other.length > 0 && (
        <p className="mt-2 rounded-xl bg-amber-50 p-3 text-base font-bold text-amber-950">
          {t('assessment.otherPossible')}:{' '}
          {other.map((code) => t(`indicators.${code}`, { defaultValue: code })).join(' · ')}
        </p>
      )}

      <p className="mt-2 text-sm text-stone-600">{t('assessment.notDiagnosis')}</p>
    </section>
  )
}

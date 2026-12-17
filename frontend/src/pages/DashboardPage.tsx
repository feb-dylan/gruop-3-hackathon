import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

const CARDS = [
  { to: '/support', titleKey: 'dashboard.supportTitle', textKey: 'dashboard.supportText' },
  { to: '/safety-plan', titleKey: 'dashboard.safetyTitle', textKey: 'dashboard.safetyText' },
  { to: '/digital-safety', titleKey: 'dashboard.digitalTitle', textKey: 'dashboard.digitalText' },
  { to: '/rights', titleKey: 'dashboard.rightsTitle', textKey: 'dashboard.rightsText' },
  { to: '/help', titleKey: 'dashboard.helpTitle', textKey: 'dashboard.helpText' },
  { to: '/journal', titleKey: 'dashboard.journalTitle', textKey: 'dashboard.journalText' },
] as const

export function DashboardPage() {
  const { t } = useTranslation()
  return (
    <div>
      <h1 className="text-3xl font-extrabold">{t('dashboard.title')}</h1>
      <p className="mt-2 text-lg">{t('dashboard.subtitle')}</p>
      <ul className="mt-6 grid gap-4 sm:grid-cols-2">
        {CARDS.map((card) => (
          <li key={card.to}>
            <Link
              to={card.to}
              className="block h-full rounded-2xl bg-white p-5 shadow transition hover:shadow-lg"
            >
              <h2 className="mt-2 text-xl font-bold text-teal-900">{t(card.titleKey)}</h2>
              <p className="mt-1 text-lg">{t(card.textKey)}</p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

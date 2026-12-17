/** Per-abuse submission form fields (v3 case flow).
 *  Common core for every category + type-specific fields. All optional
 *  except the summary + helper consent in the form itself. Labels live in
 *  i18n `cases.fields.*` (Burmese draft — native review needed). */
export type CaseFieldType = 'text' | 'textarea' | 'checkbox' | 'select'

export interface CaseField {
  key: string
  labelKey: string
  type: CaseFieldType
  options?: { value: string; labelKey: string }[]
}

const text = (key: string, labelKey: string): CaseField => ({ key, labelKey, type: 'text' })
const area = (key: string, labelKey: string): CaseField => ({ key, labelKey, type: 'textarea' })
const check = (key: string, labelKey: string): CaseField => ({ key, labelKey, type: 'checkbox' })

export const COMMON_CASE_FIELDS: CaseField[] = [
  text('when_where', 'cases.fields.whenWhere'),
  check('children_involved', 'cases.fields.childrenInvolved'),
]

export const CATEGORY_CASE_FIELDS: Record<string, CaseField[]> = {
  physical: [
    area('injuries', 'cases.fields.injuries'),
    {
      key: 'medical_care',
      labelKey: 'cases.fields.medicalCare',
      type: 'select',
      options: [
        { value: 'none', labelKey: 'cases.opt.medNone' },
        { value: 'treated', labelKey: 'cases.opt.medTreated' },
        { value: 'needed', labelKey: 'cases.opt.medNeeded' },
      ],
    },
    text('witnesses', 'cases.fields.witnesses'),
    check('weapon_mentioned', 'cases.fields.weaponMentioned'),
    check('during_pregnancy', 'cases.fields.duringPregnancy'),
    check('ev_photos_injuries', 'cases.fields.evPhotosInjuries'),
    check('ev_medical_record', 'cases.fields.evMedicalRecord'),
  ],
  sexual: [
    check('urgent_medical', 'cases.fields.urgentMedical'),
    area('evidence_preserved', 'cases.fields.evidencePreserved'),
    area('concerns_for_doctor', 'cases.fields.concernsForDoctor'),
    check('ev_messages', 'cases.fields.evMessages'),
    check('ev_clothing', 'cases.fields.evClothing'),
  ],
  emotional: [
    text('pattern_started', 'cases.fields.patternStarted'),
    area('threat_examples', 'cases.fields.threatExamples'),
    text('isolation_from', 'cases.fields.isolationFrom'),
    check('ev_messages', 'cases.fields.evMessages'),
    check('ev_recordings', 'cases.fields.evRecordings'),
  ],
  economic: [
    area('money_controlled', 'cases.fields.moneyControlled'),
    check('debt_in_name', 'cases.fields.debtInName'),
    text('work_blocked', 'cases.fields.workBlocked'),
    text('essentials_denied', 'cases.fields.essentialsDenied'),
    check('ev_bank_records', 'cases.fields.evBankRecords'),
    check('ev_debt_docs', 'cases.fields.evDebtDocs'),
  ],
  digital: [
    text('accounts_involved', 'cases.fields.accountsInvolved'),
    check('screenshots_saved', 'cases.fields.screenshotsSaved'),
    {
      key: 'location_shared',
      labelKey: 'cases.fields.locationShared',
      type: 'select',
      options: [
        { value: 'no', labelKey: 'cases.opt.locNo' },
        { value: 'yes', labelKey: 'cases.opt.locYes' },
        { value: 'stopped', labelKey: 'cases.opt.locStopped' },
      ],
    },
    check('image_threats', 'cases.fields.imageThreats'),
    check('safe_device', 'cases.fields.safeDevice'),
    check('ev_chats', 'cases.fields.evChats'),
  ],
  coercive_control: [
    area('permission_rules', 'cases.fields.permissionRules'),
    text('isolated_from', 'cases.fields.isolationFrom'),
    area('threats_for_compliance', 'cases.fields.threatsForCompliance'),
    check('ev_messages', 'cases.fields.evMessages'),
  ],
  general: [],
}

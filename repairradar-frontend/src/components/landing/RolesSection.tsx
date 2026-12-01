import { IS_ADMIN_APP } from '@/config/appTarget';

const FIELD_ROLES = [
  {
    name: 'SUPERVISOR',
    summary:
      'Creates fault reports, reviews NLP suggestions, confirms priority, and assigns internal technicians.',
    points: [
      'Capture floor faults with up to 3 photos',
      'Edit & confirm extracted fields before conversion',
      'Assign technicians & close resolved work orders',
    ],
  },
  {
    name: 'TECHNICIAN',
    summary:
      'Views assigned work orders, logs diagnostic notes, and records resolution details until completion.',
    points: [
      'Focused queue of assigned tickets only',
      'Update status: Assigned → In Progress → Resolved',
      'Inspect evidence gallery & reference checklists',
    ],
  },
];

const ADMIN_ROLES = [
  {
    name: 'COMPANY ADMIN',
    summary:
      'Registers the company workspace, provisions Supervisors and Technicians, and monitors all company operations.',
    points: [
      'Company-first onboarding & workspace settings',
      'Create Supervisor & Technician staff accounts',
      'Audit supervisor activity & company-wide analytics',
    ],
  },
  ...FIELD_ROLES,
];

export function RolesSection() {
  const roles = IS_ADMIN_APP ? ADMIN_ROLES : FIELD_ROLES;

  return (
    <section id="roles" className="border-t border-[#E5E7E2] bg-[#F8F8F6] py-16 sm:py-24">
      <div className="container">
        <div
          className={
            roles.length === 2
              ? 'grid gap-10 md:grid-cols-2 md:gap-8'
              : 'grid gap-10 md:grid-cols-3 md:gap-8'
          }
        >
          {roles.map((role) => (
            <div key={role.name} className="space-y-3 border-t border-[#D1D5CE] pt-5">
              <h3 className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#1C5D43]">
                {role.name}
              </h3>
              <p className="text-sm leading-relaxed text-[#111613]">{role.summary}</p>
              <ul className="space-y-1.5 pt-1 text-xs text-[#646B66]">
                {role.points.map((pt) => (
                  <li key={pt} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-[1px] bg-[#1C5D43]" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

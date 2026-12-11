import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { FAQ } from '@/constants/site'

export function FaqSection() {
  const [open, setOpen] = useState<number | null>(0)
  return (
    <section id="faq" className="mx-auto max-w-3xl scroll-mt-24 px-4 py-16">
      <h2 className="text-center text-3xl sm:text-5xl">Questions, answered</h2>
      <div className="mt-8 space-y-3">
        {FAQ.map((f, i) => (
          <div key={f.q} className="rounded-3xl bg-white shadow-soft">
            <button className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left font-display text-lg font-semibold" aria-expanded={open === i} aria-controls={`faq-${i}`} onClick={() => setOpen(open === i ? null : i)}>
              {f.q}
              <ChevronDown className={`shrink-0 transition-transform ${open === i ? 'rotate-180' : ''}`} />
            </button>
            {open === i && <p id={`faq-${i}`} className="px-5 pb-5 font-semibold text-plum/75">{f.a}</p>}
          </div>
        ))}
      </div>
    </section>
  )
}

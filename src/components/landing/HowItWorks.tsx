import { motion } from 'framer-motion'
import { STEPS } from '@/constants/site'

export function HowItWorks() {
  return (
    <section id="how-it-works" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-16">
      <h2 className="text-center text-3xl sm:text-5xl">How Secret Santa works</h2>
      <ol className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map((s, i) => (
          <motion.li key={s.title} initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.08 }} className="rounded-[2rem] bg-white p-6 shadow-soft">
            <span className={`grid h-16 w-16 place-items-center rounded-2xl text-3xl ${s.color}`} aria-hidden="true">{s.emoji}</span>
            <h3 className="mt-4 text-xl">{i + 1}. {s.title}</h3>
            <p className="mt-1 font-semibold text-plum/70">{s.text}</p>
          </motion.li>
        ))}
      </ol>
    </section>
  )
}

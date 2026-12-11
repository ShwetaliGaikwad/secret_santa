import { useId } from 'react'
import { CandyCane, Gift, House, Reindeer, SleighSanta, Snowman, Sparkle, Tree } from './scene/parts'

/**
 * Layered SVG scene drawn for this project (no third-party assets). Each layer animates on its own:
 * clouds drift, the sky twinkles, the village lights flicker, the team bobs as one while every
 * reindeer gallops on a slightly different beat, Rudolph's nose pulses and Santa waves.
 */
export default function SantaScene() {
  const id = useId()
  return (
    <svg viewBox="0 0 720 540" role="img" aria-label="Santa Claus waving from his flying sleigh, pulled by five reindeer led by Rudolph with the glowing red nose, above a snowy village with Christmas trees and presents" className="h-auto w-full overflow-hidden">
      <defs>
        <radialGradient id="ss-nose-glow"><stop offset="0" stopColor="#FF4B4B" stopOpacity=".95" /><stop offset=".45" stopColor="#FF4B4B" stopOpacity=".4" /><stop offset="1" stopColor="#FF4B4B" stopOpacity="0" /></radialGradient>
        <linearGradient id="ss-sleigh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FF6A72" /><stop offset="1" stopColor="#C92E42" /></linearGradient>
        <radialGradient id={`${id}-moon`}><stop offset="0" stopColor="#fff" stopOpacity=".95" /><stop offset=".55" stopColor="#FFE9F3" stopOpacity=".55" /><stop offset="1" stopColor="#FFE9F3" stopOpacity="0" /></radialGradient>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1A2A8C" /><stop offset=".55" stopColor="#6A3FCB" /><stop offset="1" stopColor="#FF8DB8" /></linearGradient>
        <linearGradient id={`${id}-hill`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" /><stop offset="1" stopColor="#B7D4FF" /></linearGradient>
        <clipPath id={`${id}-clip`}><rect width="720" height="540" rx="40" /></clipPath>
      </defs>

      <g clipPath={`url(#${id}-clip)`}>
        <rect width="720" height="540" fill={`url(#${id}-sky)`} />
        <circle cx="560" cy="120" r="150" fill={`url(#${id}-moon)`} className="ss-glow" />

        {/* sky: twinkling stars and slow clouds */}
        <Sparkle x={70} y={60} delay={0} /><Sparkle x={210} y={34} s={0.7} delay={0.6} /><Sparkle x={640} y={46} s={0.8} delay={1.1} fill="#fff" />
        <Sparkle x={400} y={70} s={0.6} delay={0.3} fill="#fff" /><Sparkle x={690} y={210} s={0.7} delay={0.9} /><Sparkle x={40} y={230} s={0.8} delay={1.4} fill="#fff" />
        <g className="ss-cloud-a" opacity=".9"><ellipse cx="120" cy="150" rx="52" ry="16" fill="#fff" /><ellipse cx="150" cy="138" rx="34" ry="16" fill="#fff" /><ellipse cx="96" cy="140" rx="26" ry="12" fill="#fff" /></g>
        <g className="ss-cloud-b" opacity=".75"><ellipse cx="600" cy="260" rx="58" ry="15" fill="#fff" /><ellipse cx="628" cy="249" rx="32" ry="15" fill="#fff" /></g>

        {/* back hills */}
        <path d="M-20 400 Q120 330 260 390 Q380 340 520 385 Q640 345 760 390 V560 H-20 Z" fill="#E9F3FF" />
        <path d="M-20 430 Q150 380 300 425 Q450 385 600 428 Q690 405 760 425 V560 H-20 Z" fill={`url(#${id}-hill)`} />

        {/* village */}
        <House x={40} y={452} w={92} h={62} wall="#FF9EC4" roof="#A88BFF" delay={0} />
        <House x={170} y={462} w={76} h={52} wall="#FFD777" roof="#F45D62" delay={0.5} />
        <House x={500} y={455} w={98} h={66} wall="#9ADFC6" roof="#F45D62" delay={0.9} />
        <House x={620} y={470} w={70} h={48} wall="#B7A4FF" roof="#FF75A9" delay={0.3} />
        <Tree x={285} y={470} s={1.0} delay={0.2} /><Tree x={340} y={482} s={0.78} delay={0.7} />
        <Tree x={455} y={476} s={0.86} delay={0.4} /><Tree x={14} y={480} s={0.8} delay={1} />

        {/* foreground snow, presents, candy */}
        <path d="M-20 490 Q120 462 260 488 Q420 458 560 490 Q660 472 760 490 V560 H-20 Z" fill="#fff" />
        <Snowman x={395} y={508} s={0.9} />
        <Gift x={100} y={516} s={1.1} body="#FF75A9" ribbon="#FFE066" /><Gift x={140} y={524} s={0.85} body="#70CFFF" ribbon="#fff" />
        <Gift x={235} y={522} s={1} body="#A88BFF" ribbon="#FFCE58" /><Gift x={555} y={520} s={1.15} body="#69D8B2" ribbon="#F45D62" /><Gift x={600} y={528} s={0.8} body="#FFCE58" ribbon="#A88BFF" />
        <CandyCane x={190} y={528} s={0.9} /><CandyCane x={525} y={532} s={0.8} />

        {/* flying team: enters from the right, then bobs as one */}
        <g className="ss-enter">
          <g className="ss-bob">
            {/* sparkle trail behind the sleigh */}
            {[0, 1, 2, 3, 4].map((i) => <circle key={i} cx={690 + i * 14} cy={300 + (i % 2) * 14} r={3.4 - i * 0.4} fill="#FFF3A8" className="ss-trail" style={{ animationDelay: `${i * 0.25}s` }} />)}
            {/* reins */}
            <path d="M470 252 Q330 214 240 188 Q150 158 78 128 M470 258 Q360 244 280 212 M470 262 Q400 252 330 236" fill="none" stroke="#FFCE58" strokeWidth="2.4" strokeLinecap="round" opacity=".9" />
            <Reindeer x={92} y={150} s={0.82} rudolph delay={0} />
            <Reindeer x={186} y={176} s={0.8} delay={0.18} />
            <Reindeer x={276} y={200} s={0.8} delay={0.36} />
            <Reindeer x={364} y={224} s={0.8} delay={0.12} />
            <Reindeer x={450} y={246} s={0.78} delay={0.3} />
            <SleighSanta x={580} y={290} s={1} />
            {/* presents drifting down from the sack */}
            {[0, 1, 2].map((i) => (
              <g key={i} transform={`translate(${620 + i * 22} 270)`}>
                <g className="ss-drop" style={{ animationDelay: `${i * 1.7}s` }}>
                  <Gift x={0} y={0} s={0.5} body={['#FF75A9', '#69D8B2', '#FFCE58'][i]} ribbon="#fff" />
                </g>
              </g>
            ))}
          </g>
        </g>
      </g>
    </svg>
  )
}

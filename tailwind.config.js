/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bubblegum: '#FF4F94',
        mint: '#2FCB98',
        lavender: '#8B66FF',
        sunshine: '#FFBE1F',
        ice: '#3DB6FF',
        coral: '#E83B49',
        cream: '#FFF1D6',
        plum: '#4A2A5E',
        christmas: '#C8102E',
        emerald: '#0E8A5F',
        midnight: '#16124A',
        orange: '#FF8A1F',
      },
      fontFamily: {
        display: ['Fredoka', 'system-ui', 'sans-serif'],
        body: ['Nunito', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        candy: '0 8px 0 0 rgba(89,61,105,0.18), 0 14px 28px -8px rgba(89,61,105,0.25)',
        soft: '0 10px 30px -10px rgba(89,61,105,0.3)',
        'glow-pink': '0 6px 0 0 rgba(200,50,110,0.35), 0 14px 28px -6px rgba(255,117,169,0.6)',
        'glow-pink-hover': '0 9px 0 0 rgba(200,50,110,0.35), 0 22px 42px -6px rgba(255,117,169,0.85)',
        'glow-mint': '0 6px 0 0 rgba(40,150,110,0.3), 0 14px 28px -6px rgba(105,216,178,0.6)',
        'glow-mint-hover': '0 9px 0 0 rgba(40,150,110,0.3), 0 22px 42px -6px rgba(105,216,178,0.85)',
      },
      keyframes: {
        fall: { '0%': { transform: 'translateY(-10vh) translateX(0)' }, '100%': { transform: 'translateY(110vh) translateX(40px)' } },
        float: { '0%,100%': { transform: 'translateY(0) rotate(-4deg)' }, '50%': { transform: 'translateY(-16px) rotate(4deg)' } },
        twinkle: { '0%,100%': { opacity: '1', transform: 'scale(1)' }, '50%': { opacity: '.35', transform: 'scale(.8)' } },
      },
      animation: {
        float: 'float 5s ease-in-out infinite',
        twinkle: 'twinkle 1.6s ease-in-out infinite',
      },
    },
  },
  plugins: [],
}

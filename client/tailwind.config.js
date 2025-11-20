/** @type {import('tailwindcss').Config} */
export default {
    content: [
        "./index.html",
        "./src/**/*.{js,ts,jsx,tsx}",
    ],
    theme: {
        extend: {
            fontFamily: {
                display: ['Syne', 'sans-serif'],
                mono: ['Space Mono', 'monospace'],
            },
            colors: {
                bg: '#050505',
                text: '#e0e0e0',
                'text-muted': '#666666',
                primary: '#00f0ff',
                secondary: '#ff4d00',
                accent: '#ff3333',
            },
            animation: {
                'spin-slow': 'spin 10s linear infinite',
            },
        },
    },
    plugins: [],
}

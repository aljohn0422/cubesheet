import { fontFamily } from "tailwindcss/defaultTheme";
import type { Config } from "tailwindcss";
import tailwindcssAnimate from "tailwindcss-animate";
import plugin from "tailwindcss/plugin";

const config: Config = {
	content: ["./src/**/*.{html,js,svelte,ts}"],
	future: { hoverOnlyWhenSupported: true },
	theme: {
		extend: {
			colors: {
				fg: { DEFAULT: "#3c3c43", 2: "#67676c", 3: "#929295" },
				divider: "#e2e2e3",
				line: "#c2c2c4",
				soft: "#f6f6f7",
				mute: "#ebebef",
				brand: {
					DEFAULT: "#facc15",
					hover: "#eab308",
					text: "#a16207",
					deep: "#854d0e",
					soft: "#fef6d2",
				},
				errata: "#c4301a",
			},
			fontFamily: {
				sans: ["Inter", '"Noto Sans TC"', "PingFang TC", ...fontFamily.sans],
				mono: ['"JetBrains Mono"', "ui-monospace", "SFMono-Regular", '"SF Mono"', "Menlo", "Monaco", "Consolas", '"Liberation Mono"', '"Courier New"', "monospace"],
			},
			fontSize: {
				xs: ["0.75rem", { lineHeight: "1rem" }],
				sm: ["0.875rem", { lineHeight: "1.5rem" }],
				base: ["1rem", { lineHeight: "1.75rem" }],
				alg: ["0.9375rem", { lineHeight: "1.5rem" }],
			},
			boxShadow: {
				float: "0 12px 32px rgba(0, 0, 0, 0.1), 0 2px 6px rgba(0, 0, 0, 0.08)",
			},
			width: { aside: "14rem" },
			spacing: { nav: "4rem" },
		},
	},
	plugins: [tailwindcssAnimate, plugin(({ addVariant }) => addVariant("roomy", "@container (min-width: 52rem)"))],
};

export default config;

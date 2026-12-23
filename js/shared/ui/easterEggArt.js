// The drawings for the easter eggs (improvements E1; js/shared/ui/easterEggs.js shows them). Our own inline SVG, so
// they need no image file and the parts can move: .egg-wave is the arm that waves, .egg-laces the ball's spin.
const INK = '#0b2a22', GREEN = '#22b573', SHADE = '#14875a', PALE = '#a7e8c4';

// An arm: the ink outline, the arm on top, and suckers along its underside.
const arm = (d, w, color = GREEN) => `<path d="${d}" stroke="${INK}" stroke-width="${w + 4}"/><path d="${d}" stroke="${color}" stroke-width="${w}"/>`;
const suckers = (...at) => at.map(([x, y, r = 2.2]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${PALE}" stroke="${INK}" stroke-width="1.2"/>`).join('');

// The champion, in place of the coach once you've won a league: crown, trophy and a ring on the arm that waves.
const PURPLE = '#8b5cf6', PLUM = '#6d3fd1', NIGHT = '#1e1140', GOLD = '#fbbf24', AMBER = '#d48806';
const parm = (d, w, color = PURPLE) => `<path d="${d}" stroke="${NIGHT}" stroke-width="${w + 4}"/><path d="${d}" stroke="${color}" stroke-width="${w}"/>`;
const confetti = [['M74 14 l4 6', PURPLE], ['M62 34 l5 -3', GOLD], ['M150 12 l-3 6', GOLD], ['M160 34 l5 4', PURPLE], ['M176 22 l-4 5', '#f472b6'], ['M184 48 l5 -2', GOLD], ['M-4 36 l5 4', '#f472b6'], ['M54 10 l3 -5', '#f472b6'], ['M142 34 l3 -4', '#34d399'], ['M-2 98 l4 -4', '#34d399']]
    .map(([d, c]) => `<path d="${d}" stroke="${c}" stroke-width="3.4"/>`).join('');
export const CHAMPION = `<svg class="egg-octopus" aria-hidden="true" viewBox="-10 0 208 150" width="208" height="150" fill="none" stroke-linecap="round" stroke-linejoin="round">
${confetti}
<g class="egg-wave">${parm('M128 116 C150 122 162 106 166 88 C168 78 176 74 182 80', 13)}<path d="M158 97 L173 102" stroke="${NIGHT}" stroke-width="10"/><path d="M158 97 L173 102" stroke="${GOLD}" stroke-width="6"/><circle cx="172" cy="101" r="5" fill="#e0f2fe" stroke="${NIGHT}" stroke-width="2"/></g>
${parm('M76 114 C62 124 44 120 32 122 C18 124 10 114 14 104', 13)}
${parm('M126 124 C144 142 158 126 174 126 C186 126 192 138 184 144', 12, PLUM)}${parm('M78 124 C64 142 50 132 38 140 C32 146 34 152 38 154', 12, PLUM)}
${parm('M88 122 C86 138 76 146 66 158', 14, PLUM)}${parm('M116 122 C118 138 128 146 138 158', 14, PLUM)}
${parm('M96 122 C96 138 92 148 90 160', 14)}${parm('M108 122 C108 138 112 148 114 160', 14)}
<path d="M72 96 C68 112 72 128 102 130 C132 128 136 112 132 96 Z" fill="${PURPLE}"/>
<g transform="translate(26 84) rotate(-8)" stroke="${NIGHT}" stroke-width="2.4"><path d="M-17 -22 C-30 -24 -28 -4 -12 -4 M17 -22 C30 -24 28 -4 12 -4" stroke-width="7"/><path d="M-17 -22 C-30 -24 -28 -4 -12 -4 M17 -22 C30 -24 28 -4 12 -4" stroke="${GOLD}" stroke-width="3"/><path d="M-5 2 H5 L8 24 H-8 Z" fill="${AMBER}"/><rect x="-16" y="24" width="32" height="13" rx="2" fill="#7c4a21"/><rect x="-7" y="28" width="14" height="5" rx="1" fill="${GOLD}" stroke-width="1.2"/><path d="M-22 -8 C-18 -34 8 -44 22 -34 C24 -14 4 8 -16 4 C-22 2 -23 -3 -22 -8 Z" fill="${GOLD}"/><path d="M-9 -8 L9 -24 M-8 -14 L-3 -8 M-3 -18.5 L2 -12.5 M2 -23 L7 -17" stroke="#fff7db" stroke-width="2.4"/></g>
<path d="M14 108 C8 102 14 94 24 97" stroke="${NIGHT}" stroke-width="14"/><path d="M14 108 C8 102 14 94 24 97" stroke="${PURPLE}" stroke-width="10"/>
<path d="M60 64 C58 32 78 20 102 20 C126 20 146 32 144 64 C143 88 128 106 102 108 C76 106 61 88 60 64 Z" fill="${PURPLE}" stroke="${NIGHT}" stroke-width="2.6"/>
<path d="M143.5 56 C146 88 128 106 102 107 C126 99 139 80 143.5 56 Z" fill="${PLUM}" opacity=".55"/><path d="M69 48 C71 42 74 38 78 35" stroke="#d6c4ff" stroke-width="4.5" opacity=".85"/>
<path d="M76 30 L70 7 L87 16 L102 3 L117 16 L134 7 L128 30 C112 24 92 24 76 30 Z" fill="${GOLD}" stroke="${NIGHT}" stroke-width="2.6"/><path d="M102 12 L107 18 L102 24 L97 18 Z" fill="${PLUM}" stroke="${NIGHT}" stroke-width="1.6"/>
<path d="M75 72 Q83 61 91 72 M113 72 Q121 61 129 72" stroke="${NIGHT}" stroke-width="3.2"/><circle cx="74" cy="83" r="5" fill="#f9a8d4" opacity=".75"/><circle cx="130" cy="83" r="5" fill="#f9a8d4" opacity=".75"/>
<path d="M91 81 Q102 84 113 81 C112 94 107 97 102 97 C97 97 92 94 91 81 Z" fill="${NIGHT}" stroke="${NIGHT}" stroke-width="2"/><path d="M96.5 93 Q102 88 107.5 93 Q102 98 96.5 93 Z" fill="#f472b6"/>
</svg>`;

// The coach: headset, visor, whistle, a play on the clipboard and a pencil. Eight arms: one holds the clipboard, one
// waves the pencil, two curl at the sides, four go down past the box's edge.
export const OCTOPUS = `<svg class="egg-octopus" aria-hidden="true" viewBox="-10 0 208 150" width="208" height="150" fill="none" stroke-linecap="round" stroke-linejoin="round">
<g class="egg-wave">${arm('M128 116 C150 122 160 108 165 94 C167 88 170 86 174 86', 13)}${suckers([156, 113])}
<g transform="translate(178 80) rotate(20)"><path d="M-4 22 V-16 L0 -26 L4 -16 V22 Z" fill="#f5b942" stroke="${INK}" stroke-width="2"/><path d="M-4 -16 L0 -26 L4 -16 Z" fill="#f3d9b1" stroke="${INK}" stroke-width="1.6"/><path d="M-1.4 -22.5 L0 -26 L1.4 -22.5 Z" fill="${INK}" stroke="${INK}"/><path d="M0 -14 V15" stroke="#c98a1b" stroke-width="1.6"/><path d="M-4 17 H4 V23 Q4 26 0 26 Q-4 26 -4 23 Z" fill="#f19cae" stroke="${INK}" stroke-width="2"/></g>
<path d="M167 92 C169 84 178 82 183 87" stroke="${INK}" stroke-width="13"/><path d="M167 92 C169 84 178 82 183 87" stroke="${GREEN}" stroke-width="9"/></g>
${arm('M76 114 C62 124 44 120 28 124 C16 127 8 118 10 108', 13)}
${arm('M126 124 C144 142 158 126 174 126 C186 126 192 138 184 144', 12, SHADE)}${arm('M78 124 C64 142 50 132 38 140 C32 146 34 152 38 154', 12, SHADE)}
${arm('M88 122 C86 138 76 146 66 158', 14, SHADE)}${arm('M116 122 C118 138 128 146 138 158', 14, SHADE)}
${arm('M96 122 C96 138 92 148 90 160', 14)}${arm('M108 122 C108 138 112 148 114 160', 14)}
<path d="M72 96 C68 112 72 128 102 130 C132 128 136 112 132 96 Z" fill="${GREEN}"/>
<g transform="translate(-10 2) rotate(-11 36 88)"><rect x="14" y="60" width="44" height="54" rx="4" fill="#a9713f" stroke="${INK}" stroke-width="2.4"/><rect x="18.5" y="66" width="35" height="43.5" rx="1.5" fill="#f8fafc"/><path d="M27 62 V58 H32 A4.5 4.5 0 0 1 40 58 H45 V64 H27 Z" fill="#aab4c0" stroke="${INK}" stroke-width="2"/>
<g stroke="${INK}" stroke-width="1.7"><path d="M23 72 l5 5 M28 72 l-5 5 M43 71 l5 5 M48 71 l-5 5 M23 97 l5 5 M28 97 l-5 5"/><circle cx="30" cy="86" r="2.3"/><circle cx="36" cy="86" r="2.3"/><circle cx="42" cy="86" r="2.3"/><circle cx="36" cy="94" r="2.3"/><circle cx="36" cy="102" r="2.3"/><path d="M44.5 99 C50 94 50 88 47 81 M44.3 84 L47 81 L49.6 83.6"/></g></g>
<path d="M10 114 C4 106 10 98 19 100" stroke="${INK}" stroke-width="14"/><path d="M10 114 C4 106 10 98 19 100" stroke="${GREEN}" stroke-width="10"/>
<path d="M80 101 C88 112 96 114 102 116 C108 114 116 112 124 101" stroke="${INK}" stroke-width="2"/>
<path d="M60 60 C58 26 78 12 102 12 C126 12 146 26 144 60 C143 86 128 106 102 108 C76 106 61 86 60 60 Z" fill="${GREEN}" stroke="${INK}" stroke-width="2.6"/>
<path d="M143.5 56 C146 88 128 106 102 107 C126 99 139 80 143.5 56 Z" fill="${SHADE}" opacity=".45"/>
<path d="M76 24 C82 19 90 16.5 98 16.5" stroke="${PALE}" stroke-width="4" opacity=".8"/>
<path d="M62 47 C66 30 82 26 102 26 C124 26 139 34 143 50 L143 58 C126 44 84 40 62 53 Z" fill="#3b4654" stroke="${INK}" stroke-width="2.4"/>
<path d="M52 56 C66 41 104 38 128 54 C134 59 124 65 114 62 C96 56 72 48 52 56 Z" fill="#4d5968" stroke="${INK}" stroke-width="2.4"/>
<path d="M55 66 C46 -8 158 -8 149 66" stroke="${INK}" stroke-width="10"/><path d="M55 66 C46 -8 158 -8 149 66" stroke="#6b7686" stroke-width="5.5"/>
<rect x="45" y="58" width="17" height="33" rx="8" fill="#566273" stroke="${INK}" stroke-width="2.4"/><rect x="141" y="56" width="20" height="36" rx="9.5" fill="#6b7686" stroke="${INK}" stroke-width="2.4"/><path d="M150 65 Q147 74 150 83" stroke="${INK}" stroke-width="2"/>
<path d="M152 91 C150 101 140 103 129 102" stroke="${INK}" stroke-width="6"/><path d="M152 91 C150 101 140 103 129 102" stroke="#6b7686" stroke-width="2.6"/><rect x="114" y="96.5" width="16" height="10" rx="5" fill="#2b3440" stroke="${INK}" stroke-width="2"/>
<circle cx="83" cy="75" r="8.5" fill="#fff"/><circle cx="121" cy="75" r="8.5" fill="#fff"/><circle cx="84.5" cy="75.5" r="5.2" fill="${INK}"/><circle cx="119.5" cy="75.5" r="5.2" fill="${INK}"/><circle cx="86.5" cy="73.3" r="1.7" fill="#fff"/><circle cx="121.5" cy="73.3" r="1.7" fill="#fff"/>
<path d="M95 87 Q102 94 109 87" stroke="${INK}" stroke-width="2.8"/>
<g transform="rotate(12 101 124)"><path d="M92 119 H108 A7 7 0 1 1 101 129 L92 127 Z" fill="#cbd5e1" stroke="${INK}" stroke-width="2"/><circle cx="107" cy="126" r="2.2" fill="${INK}"/></g>
</svg>`;

// The ball flies nose first; its laces cross it top to bottom, over and over, so it looks like a spiral.
export const FOOTBALL = `<svg aria-hidden="true" viewBox="-32 -22 64 44" fill="none" stroke-linecap="round">
<defs><clipPath id="eggBall"><path d="M-30 0 C-17 -22 17 -22 30 0 C17 22 -17 22 -30 0 Z"/></clipPath></defs>
<path d="M-30 0 C-17 -22 17 -22 30 0 C17 22 -17 22 -30 0 Z" fill="#9a4a16"/>
<g clip-path="url(#eggBall)" stroke="#fff"><path d="M-19 -13 Q-15 0 -19 13 M19 -13 Q15 0 19 13" stroke-width="2.6"/>
<path class="egg-laces" d="M-9 0 H9 M-6 -4 V4 M0 -4 V4 M6 -4 V4" stroke-width="2.4"/></g></svg>`;

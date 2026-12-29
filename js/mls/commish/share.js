// The rookie draft order as text to copy and as an image (improvements S71). Teams go by their names, yours too: it's for the
// league. The image is drawn when its sheet opens, then shared inside the tap, as Share roster's is (render/rosterShare.js).
import { escapeHtml } from '../../shared/html.js';
import { exportFileName } from '../../shared/exportName.js';
import { canShareFiles, saveImage } from '../../shared/ui/exportImage.js';
import { flashButton } from '../../shared/ui/flashButton.js';
import { openSheet } from '../../shared/ui/sheet.js';
import { SHARE_DATA, SHARE_ICON } from '../../shared/ui/share.js';
import { CHECK_ICON, SHARE_BRAND, drawShareCard } from '../render/rosterShare.js';

// An open slot's teams, with who has each one's pick: "Fern (pick to Moss) or Ivy".
export function candidateText(candidates, name) {
    const teams = candidates.map(c => (c.holder === c.team ? name(c.team) : `${name(c.team)} (pick to ${name(c.holder)})`));
    return teams.length < 2 ? teams.join('') : `${teams.slice(0, -1).join(', ')} or ${teams[teams.length - 1]}`;
}

// view: { league (name), season, rule (label), edited, provisional, rounds (rookieRounds), name(id) }
const notes = (v) => `${v.rule}${v.edited ? ', with commissioner edits' : ''}${v.provisional ? '. Provisional' : ''}`;
const detail = (p, name) => (p.open ? candidateText(p.candidates, name) : p.extra ? 'extra pick' : p.holder !== p.team ? `from ${name(p.team)}` : '');
const who = (p, name) => p.open || name(p.holder);

export function orderText(v) {
    const lines = [`${v.league}: ${v.season} rookie draft order`, notes(v)];
    v.rounds.forEach(({ round, picks }) => {
        lines.push('', `Round ${round}`);
        picks.forEach(p => { const d = detail(p, v.name); lines.push(`${p.label} ${who(p, v.name)}${d ? (p.open ? `: ${d}` : ` (${d})`) : ''}`); });
    });
    lines.push('', `Shared from My Lineup Strategist: ${SHARE_DATA.mls.url}`);
    return lines.join('\n');
}

export function orderImageHTML(v) {
    const row = (p) => {
        const d = detail(p, v.name);
        return `<div class="mls-roster-share-row mls-commish-share-row"><span class="mls-commish-pick">${p.label}</span><span class="mls-commish-share-who">${escapeHtml(who(p, v.name))}${d ? `<span class="mls-commish-from">${escapeHtml(d)}</span>` : ''}</span></div>`;
    };
    return `
        <div class="mls-roster-share-title"><span>${escapeHtml(v.league)}<span class="mls-roster-share-format">${v.season} rookie draft order &middot; ${escapeHtml(notes(v))}</span></span></div>
        ${v.rounds.map(r => `<div class="mls-roster-share-group"><span class="mls-roster-share-rule"></span><span>Round ${r.round}</span><span class="mls-roster-share-rule"></span></div>${r.picks.map(row).join('')}`).join('')}
        ${SHARE_BRAND}`;
}

export async function copyOrder(v, btn) {
    // Still saying Copied!: flashing again would keep that as the button's own words.
    if (btn.dataset.flashing) return;
    btn.dataset.flashing = '1';
    setTimeout(() => { delete btn.dataset.flashing; }, 2600);
    try {
        await navigator.clipboard.writeText(orderText(v));
        flashButton(btn, `${CHECK_ICON}<span>Copied!</span>`);
    } catch {
        flashButton(btn, "<span>Couldn't copy</span>", true);
    }
}

export async function openOrderShare(v, btn) {
    const files = canShareFiles();
    let open = true;
    openSheet({
        title: 'Share the draft order', opener: btn, className: 'mls-commish-share-sheet',
        body: `<div class="mls-roster-share-actions"><button type="button" class="btn btn-primary" disabled>${SHARE_ICON}<span>${files ? 'Share image' : 'Save image'}</span></button></div>
            <div class="mls-roster-share-preview" aria-live="polite"><p class="mls-roster-share-wait">Drawing the draft order…</p></div>`,
    }).then(() => { open = false; });
    // The sheet sits outside the containers delegate() watches.
    const root = document.querySelector('.mls-commish-share-sheet');
    const share = root.querySelector('.mls-roster-share-actions .btn');
    const preview = root.querySelector('.mls-roster-share-preview');
    try {
        const canvas = await drawShareCard(orderImageHTML(v));
        const blob = await new Promise(res => canvas.toBlob(res, 'image/png'));
        if (!open) return;
        const img = document.createElement('img');
        img.src = canvas.toDataURL('image/png');
        img.alt = `${v.league}'s ${v.season} rookie draft order as an image`;
        img.className = 'mls-roster-share-img';
        preview.replaceChildren(img);
        share.disabled = false;
        const file = exportFileName({ name: v.league, thing: `${v.season} Draft Order`, app: 'MLS' });
        share.addEventListener('click', async () => {
            if (canShareFiles()) {
                try {
                    await navigator.share({ files: [new File([blob], file, { type: 'image/png' })], title: `${v.league}: ${v.season} rookie draft order` });
                    return;
                } catch (err) {
                    if (err && err.name === 'AbortError') return; // anything else: save it instead
                }
            }
            saveImage(canvas, file);
        });
    } catch (err) {
        if (!open) return;
        console.warn('Draft order image failed:', err);
        preview.innerHTML = '<p class="mls-roster-share-wait">Couldn\'t draw the image. Check your connection, or copy the text instead.</p>';
    }
}

// Moved from js/mls/legacy.js (lineup/mls.js before 3A) in refactor chunk 3D: TEXT EXPORT
// (DISCORD/GROUP CHAT) and SCREENSHOT EXPORT (copyLineupAsText, exportLineup).
import { escapeHtml } from '../../shared/html.js';
import { State } from '../state.js';
import { slotDisplayName } from '../constants.js';
import { getActiveLeague } from '../helpers.js';
import { showToast } from '../../shared/ui/toast.js';
import { exportFileName } from '../../shared/exportName.js';
import { flashButton } from '../../shared/ui/flashButton.js';
import { toggleMenu } from '../../shared/ui/menu.js';
import { ensureHtml2Canvas } from '../../shared/ui/scriptLoader.js';
import { useProportionalDigits, drawImage, surfaceColor, fitClonedPseudoElements, fontsReady, opensShareSheet, shareOrSaveImage } from '../../shared/ui/exportImage.js';

// The FLEX, SFLEX, W/T and W/R slot badges draw a blended border with two background layers: the dark fill
// clipped to the padding box over the gradient clipped to the border box (css/mls.css, --*-blend in
// css/base.css). html2canvas 1.4.1 paints the fill over the whole badge, so the border all but disappeared
// from the image (improvements F5). In the export's clone only, the gradient stays on the badge and the fill
// moves to an inner span that covers the padding box: two plain backgrounds, which html2canvas draws as the
// page does. The page's badges are never touched.
const BLENDED_SLOT_BADGES = '.slot-badge.slot-FLEX, .slot-badge.slot-SFLEX, .slot-badge.slot-WRTE, .slot-badge.slot-WRRB';
const GRADIENT_LAYER = /(?:repeating-)?(?:linear|radial|conic)-gradient\((?:[^()]|\([^()]*\))*\)/g;

function splitBlendedBorders(root) {
    const view = root.ownerDocument.defaultView;
    root.querySelectorAll(BLENDED_SLOT_BADGES).forEach(badge => {
        const style = view.getComputedStyle(badge);
        const [fill, border] = style.backgroundImage.match(GRADIENT_LAYER) || [];
        if (!fill || !border) return;
        const inner = root.ownerDocument.createElement('span');
        inner.append(...badge.childNodes);
        const pad = ['Top', 'Right', 'Bottom', 'Left'].map(side => style['padding' + side]);
        inner.style.cssText = `display:block; background-image:${fill}; padding:${pad.join(' ')};` +
            ` margin:${pad.map(p => '-' + p).join(' ')}; border-radius:${Math.max(parseFloat(style.borderTopLeftRadius) - parseFloat(style.borderTopWidth), 0)}px`;
        badge.style.backgroundImage = border;
        badge.style.backgroundClip = 'border-box';
        badge.style.backgroundOrigin = 'border-box'; // or html2canvas repeats it from the padding box's edge
        badge.appendChild(inner);
    });
}

// --- THE LINEUP CARD'S SHARE BUTTON (improvements M9) ---
// Its two choices, the image and the text, both report on it ("Capturing…", "Copied!"), so its own look is kept from
// before the first of them.
let shareHTML = null;
const resetShareButton = (btn) => {
    shareHTML ??= btn.innerHTML;
    clearTimeout(btn.flashTimeout);
    btn.style.backgroundColor = btn.style.color = '';
    btn.innerHTML = shareHTML;
};

export function openLineupShare(btn) {
    // Phones hand the image to the share sheet; computers save it (shareOrSaveImage).
    document.getElementById('exportBtnLabel').textContent = opensShareSheet() ? 'Share image' : 'Save image';
    toggleMenu(btn);
}

    // --- TEXT EXPORT (DISCORD/GROUP CHAT) ---
    export const copyLineupAsText = function(btn) {
        if (!State.activeLeagueId) return;
        
        let league = getActiveLeague();
        let starters = State.manualStartersMap[State.activeLeagueId] || [];
        
        if (starters.length === 0 || !starters.some(s => s.player)) {
            showToast("No players in lineup to copy.", { isError: true });
            return;
        }

        let textLines = [];
        let leagueName = league && league.name && !league.name.includes("Manual") ? league.name : "Optimal";
        
        textLines.push(`${leagueName} Lineup\n`);
        
        starters.forEach(s => {
            let cleanSlotType = slotDisplayName(s.slot.replace(/[0-9]/g, ''));
            
            if (s.player) {
                textLines.push(`${cleanSlotType}: ${s.player.name} (${s.player.team})`);
            } else {
                textLines.push(`${cleanSlotType}: [ Empty ]`);
            }
        });

        const finalString = textLines.join('\n');
        
        navigator.clipboard.writeText(finalString).then(() => {
            // A check, and "Copied!" where the label shows (phones show the icon only: S41 round 5).
            if (btn && btn.getAttribute('aria-busy') !== 'true') {
                resetShareButton(btn);
                flashButton(btn, `<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg> <span class="lineup-action-label">Copied!</span>`);
            }
            showToast("Lineup copied to clipboard!");
        }).catch(err => {
            console.error("Copy failed:", err);
            showToast("Failed to copy. Your browser may not support this.", { isError: true });
        });
    };

    // --- SCREENSHOT EXPORT ---
    export const exportLineup = async function() {
    // Fetched on first use rather than on every page load -- see loadScriptOnce in js/shared/ui/scriptLoader.js.
    // The old message here ("loading, try again in a moment") was a symptom of the eager
    // <script defer> tag: the only thing the user could do was wait and re-press. Now the
    // press itself starts the download and the export continues once it lands.
    if (!(await ensureHtml2Canvas())) {
        showToast("Couldn't load the screenshot library. Check your connection and try again.", { isError: true });
        return;
    }

    const container = document.getElementById('optimalLineupContainer');
    const exportBtn = document.getElementById('shareLineupBtn');
    if (!container || !exportBtn) return;
    // A second tap while one is being made would save "Capturing…" as the label to put back (F60).
    if (exportBtn.getAttribute('aria-busy') === 'true') return;

    // The icon stays and the label (hidden on phones, where the button is an icon: S41 round 5) says what's happening.
    // "Copied!" may still be showing on the same button: it ends here, or it would be the label put back.
    resetShareButton(exportBtn);
    const label = exportBtn.querySelector('.lineup-action-label');
    if (label) label.textContent = 'Capturing…';
    exportBtn.setAttribute('aria-busy', 'true');
    
    const buttons = container.querySelectorAll('.swap-btn, .lock-btn');
    buttons.forEach(b => b.style.display = 'none');
    // The on-screen projected/final points and opponent aren't part of the exported image, nor who your auto-subs are (S65).
    const screenOnly = container.querySelectorAll('.mls-pts, .mls-pts-btn, .mls-opp, .mls-past-sub');
    screenOnly.forEach(e => e.style.display = 'none');

    try {
        const canvas = await drawImage(container, { 
            backgroundColor: surfaceColor('surface-main'), 
            onclone: (clonedDoc) => {
                const clonedContainer = clonedDoc.getElementById('optimalLineupContainer');
                if (clonedContainer) {
                    useProportionalDigits(clonedContainer); // no gaps after numbers in the image (S19, round 12)
                    fitClonedPseudoElements(clonedContainer); // the rows' dividers span the image, not a phone's row (M17)
                    // Headshots stay out of the exported image: Sleeper's CDN doesn't allow
                    // cross-origin canvas reads, so html2canvas would leave them blank anyway,
                    // and keeping third-party photos out of a PNG that gets passed around
                    // league chats is the safer default. The initials circles stay, so the
                    // rows keep the same shape as on screen.
                    clonedContainer.querySelectorAll('.mls-headshot-img').forEach(img => img.remove());
                    // The box above the lineup ("This lineup needs you": injured and IR-slot starters, swaps,
                    // the Sleeper differences; improvements S9 round 7, S11 round 4) is a to-do list for you, not
                    // for the league chat this image gets posted in (owner's decision). The rows' badges stay.
                    clonedContainer.querySelectorAll('.lineup-needs-box, .mls-lineup-source, .one-tip').forEach(el => el.remove());
                    // The same for the "Next lock" countdown (old by the time it's read) and the "Bench in Sleeper"
                    // badges (F60, owner's choice).
                    clonedContainer.querySelectorAll('.lineup-lock-countdown, .lineup-lock-countdown-collapsible, .mls-sleeper-lineup-badge').forEach(el => el.remove());
                    // A swap in progress is a state of the page, not of the lineup: no amber row in the image (S32 round 7).
                    clonedContainer.querySelectorAll('.lineup-slot.swapping').forEach(el => el.classList.remove('swapping'));
                    splitBlendedBorders(clonedContainer);
                    clonedContainer.style.width = '480px';
                    clonedContainer.style.maxWidth = 'none';
                    clonedContainer.style.margin = '0 auto';
                    clonedContainer.style.padding = '1rem';
                    clonedContainer.style.borderRadius = 'var(--corner-m)';
                    clonedContainer.style.background = surfaceColor('surface-main');
                    clonedContainer.style.boxSizing = 'border-box';
                }
            }
        });

        shareOrSaveImage(canvas, exportFileName({ name: (getActiveLeague() || {}).name && !getActiveLeague().name.includes('Manual') ? getActiveLeague().name : '', week: State.currentNflWeek, thing: 'Lineup', app: 'MLS' }));
    } catch (err) {
        console.error("Export failed:", err); 
        showToast("Export failed. Please try again.", { isError: true });
    } finally {
        buttons.forEach(b => b.style.display = 'inline-block');
        screenOnly.forEach(e => e.style.display = '');
        resetShareButton(exportBtn);
        exportBtn.removeAttribute('aria-busy');
    }
};

// --- TRADE EXPORT (improvements S14) ---
// The Trade Analyzer's trade as a PNG for a league chat, the way Export Lineup saves the lineup (owner's
// choices, round 4): a header with the league, each asset you'd get and give with its value by your rankings
// (and the market, when loaded), the value verdict, and the "Power Rankings after the trade" section only when
// "Include Power Rankings" is on (State.tradeSettings.exportPower, off by default: a team's power ranks aren't
// usually part of a trade talk). runScout hands over the assets (setTradeExport); the verdict and the section
// are copied from the page. The image is drawn from html2canvas's clone of #tradeOutput, whose content is
// swapped for the image's, so the page doesn't change.
let _tradeExport = null; // { league, get: [row], give: [row], market } from runScout; row: buildCard's exportRow
export function setTradeExport(data) { _tradeExport = data; }

const fmtValue = (v, isPick = false) => (v == null ? `<span class="mls-trade-export-ur">${isPick ? '&ndash;' : 'UR'}</span>` : v.toLocaleString('en-US'));

function tradeExportHTML(data, verdictHTML, powerHTML) {
    const rows = (list) => list.map(r => `
        <div class="mls-trade-export-asset">
            <span class="badge pos-badge ${escapeHtml(r.badge)} mls-pos-badge-sizing">${escapeHtml(r.pos)}</span>
            <span class="mls-trade-export-name">${escapeHtml(r.name)}</span>
            <span class="mls-trade-export-val">${fmtValue(r.value, r.pos === 'Pick')}</span>
            ${data.dual ? `<span class="mls-trade-export-val mls-trade-export-mkt">${fmtValue(r.now, r.pos === 'Pick')}</span>` : ''}
            ${data.market ? `<span class="mls-trade-export-val mls-trade-export-mkt">${r.market == null ? '&ndash;' : r.market.toLocaleString('en-US')}</span>` : ''}
        </div>`).join('');
    const side = (title, cls, list) => `
        <div class="mls-trade-export-sidebox">
            <div class="mls-trade-export-sidehead ${cls}">
                <span>${title}</span><span class="mls-trade-export-val">${data.dual ? 'Dyn' : 'Value'}</span>${data.dual ? '<span class="mls-trade-export-val mls-trade-export-mkt">Now</span>' : ''}${data.market ? '<span class="mls-trade-export-val mls-trade-export-mkt">Mkt</span>' : ''}
            </div>
            ${rows(list)}
        </div>`;
    const marketPick = data.get.concat(data.give).some(r => r.valueFromMarket);
    return `
        <div class="mls-trade-export-title">Trade${data.league ? ` &middot; ${escapeHtml(data.league)}` : ''}</div>
        ${side('You get', 'mls-trade-export-get', data.get)}
        ${side('You give', 'mls-trade-export-give', data.give)}
        <div class="mls-trade-export-foot">${data.dual ? 'Dyn: estimated from my dynasty rankings, Now: from my In-Season rankings (0-10,000).' : 'Value: estimated from my ROS rankings (0-10,000).'}${data.market ? ' Mkt: market consensus.' : ''}${marketPick ? ' Draft picks: market value.' : ''} UR: unranked.${data.get.concat(data.give).some(r => r.pos === 'Pick' && r.value == null) ? ' &ndash;: no market value loaded for the pick.' : ''}</div>
        ${data.market && State.marketFormat ? '<div class="mls-trade-export-credit">Market values: FantasyCalc</div>' : ''}
        ${verdictHTML}
        ${powerHTML}`;
}

export const exportTrade = async function() {
    const out = document.getElementById('tradeOutput');
    const btn = document.getElementById('exportTradeBtn');
    if (!out || !btn || !_tradeExport) return;
    if (!(await ensureHtml2Canvas())) {
        showToast("Couldn't load the screenshot library. Check your connection and try again.", { isError: true });
        return;
    }
    const pick = (sel) => [...out.querySelectorAll(sel)].map(el => el.outerHTML).join('');
    // In a dynasty league with an In-Season set (improvements S24) the image shows both of your verdicts' tiles and the
    // market's strip, as on screen.
    const verdictHTML = pick(':scope > .mls-trade-tiles, :scope > .mls-trade-tile-notes, :scope > .mls-trade-market-strip, :scope > .trade-verdict-banner, :scope > .trade-verdict-note, :scope > .trade-verdict-pair > *');
    const powerHTML = State.tradeSettings.exportPower ? pick(':scope > [data-trade-impact]') : '';
    const imageHTML = tradeExportHTML(_tradeExport, verdictHTML, powerHTML);

    if (btn.getAttribute('aria-busy') === 'true') return; // a second tap, as in exportLineup
    btn.setAttribute('aria-busy', 'true');
    const label = btn.lastChild;
    const origText = label.textContent;
    label.textContent = ' Capturing…';
    try {
        const canvas = await drawImage(out, {
            backgroundColor: surfaceColor('surface-main'),
            swapped: true,
            onclone: async (clonedDoc) => {
                const clone = clonedDoc.getElementById('tradeOutput');
                if (!clone) return;
                useProportionalDigits(clone); // no gaps after numbers in the image (S19, round 12)
                clone.innerHTML = imageHTML;
                clone.classList.add('mls-trade-export-image');
                clone.querySelectorAll('details').forEach(el => el.setAttribute('open', ''));
                // html2canvas draws a <summary> as a numbered list item ("1. Their team"): a plain heading instead.
                clone.querySelectorAll('summary').forEach(el => {
                    const title = clonedDoc.createElement('div');
                    title.className = 'mls-trade-impact-partner-title';
                    title.textContent = el.textContent;
                    el.replaceWith(title);
                });
                // On-screen only: tooltips, "i" icons, dotted underlines, and the notes written for you rather
                // than the league (.mls-trade-impact-help: injuries left out, typos, ...).
                clone.querySelectorAll('.tooltip-text, .tooltip-icon').forEach(el => el.remove());
                clone.querySelectorAll('.mls-finder-link').forEach(el => el.replaceWith(el.textContent)); // words, not a link (U5)
                clone.querySelectorAll('.mls-dotted-underline').forEach(el => el.classList.remove('mls-dotted-underline'));
                clone.querySelectorAll('.mls-trade-impact-about').forEach(el => el.remove());
                // The note about your own rankings' format (S24, round 11) is for you, not the league chat; the notes
                // explaining the totals stay. A box left empty goes too.
                clone.querySelectorAll('[data-sf-qb-note]').forEach(el => el.remove());
                clone.querySelectorAll('.mls-trade-tile-notes').forEach(el => { if (!el.children.length) el.remove(); });
                // A card's mark (round 17) goes with the last note carrying it.
                const marksLeft = [...clone.querySelectorAll('.mls-trade-tile-notes .mls-note-mark')].map(m => m.textContent).join('');
                clone.querySelectorAll('[data-card-mark]').forEach(m => { if (!marksLeft.includes(m.textContent)) m.remove(); });
                clone.querySelectorAll('li .mls-trade-impact-help').forEach(el => el.closest('li').remove());
                clone.querySelectorAll('.mls-trade-impact-notes').forEach(ul => { if (!ul.children.length) ul.remove(); });
                clone.classList.add('main-card'); // its blocks and lines step up with it, as on a tab's main card (M14)
                clone.style.width = '480px';
                clone.style.maxWidth = 'none';
                clone.style.margin = '0';
                clone.style.padding = '1rem';
                clone.style.borderRadius = 'var(--corner-m)';
                clone.style.background = surfaceColor('surface-main');
                clone.style.boxSizing = 'border-box';
                await fontsReady(clonedDoc);
            }
        });
        shareOrSaveImage(canvas, exportFileName({ name: _tradeExport.league, week: State.currentNflWeek, thing: 'Trade', app: 'MLS' }));
    } catch (err) {
        console.error('Export failed:', err);
        showToast('Export failed. Please try again.', { isError: true });
    } finally {
        label.textContent = origText;
        btn.removeAttribute('aria-busy');
    }
};

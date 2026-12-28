// --- A BUTTON'S MENU (improvements M9) ---
// Material 3's menu: a short list of choices under the button that opens it (the Lineup card's Share). Markup:
//
//     <div class="m3-menu-wrap">
//         <button aria-haspopup="menu" aria-expanded="false" aria-controls="xMenu" data-action="…">Share</button>
//         <div id="xMenu" class="m3-menu" role="menu" aria-label="Share" hidden>
//             <button type="button" role="menuitem" tabindex="-1" data-action="…">…</button>
//
// The button's action calls toggleMenu(button). Arrow keys, Home and End move between the choices; Escape or a choice puts
// focus back on the button; Tab, or a tap anywhere else, just closes it. A choice's own data-action does its work.
let openButton = null;

const menuOf = (btn) => document.getElementById(btn.getAttribute('aria-controls'));

export function closeMenu({ refocus = false } = {}) {
    if (!openButton) return;
    const btn = openButton, menu = menuOf(btn);
    openButton = null; // first: hiding the focused choice fires focusout
    document.removeEventListener('pointerdown', onPointerDown, true);
    btn.setAttribute('aria-expanded', 'false');
    if (menu) {
        menu.removeEventListener('keydown', onKeydown);
        menu.removeEventListener('focusout', onFocusout);
        menu.removeEventListener('click', onChoice);
        menu.hidden = true;
    }
    if (refocus) btn.focus();
}

export function toggleMenu(btn) {
    const wasOpen = openButton === btn;
    closeMenu({ refocus: wasOpen });
    const menu = menuOf(btn);
    if (wasOpen || !menu) return;
    openButton = btn;
    btn.setAttribute('aria-expanded', 'true');
    menu.hidden = false;
    menu.addEventListener('keydown', onKeydown);
    menu.addEventListener('focusout', onFocusout);
    menu.addEventListener('click', onChoice);
    document.addEventListener('pointerdown', onPointerDown, true);
    menu.querySelector('[role="menuitem"]')?.focus();
}

function onPointerDown(e) {
    // The button itself: its click closes the menu.
    if (!menuOf(openButton)?.contains(e.target) && !openButton.contains(e.target)) closeMenu();
}
function onFocusout(e) {
    if (openButton && e.relatedTarget && !e.currentTarget.contains(e.relatedTarget) && e.relatedTarget !== openButton) closeMenu();
}
function onChoice(e) {
    if (e.target.closest('[role="menuitem"]')) closeMenu({ refocus: true });
}
function onKeydown(e) {
    const items = [...e.currentTarget.querySelectorAll('[role="menuitem"]')];
    const at = items.indexOf(document.activeElement);
    const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: -1 }[e.key];
    if (to !== undefined) items.at(to % items.length).focus();
    else if (e.key === 'Escape') closeMenu({ refocus: true });
    else if (e.key === 'Tab') { closeMenu({ refocus: true }); return; } // the browser then moves on from the button
    else return;
    e.preventDefault();
    e.stopPropagation();
}

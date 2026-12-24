// Moved verbatim from js/utils.js in refactor chunk 1A. Has load-time side effects, so js/shared/globals.js
// imports it on every page (in the old utils.js order); code that uses its exports imports it too.

// --- TOOLTIPS ---
// Shared by MDS, MLS and T-Score. Before this, tooltips only opened on mouse hover: their
// triggers were plain <div>/<span>s that couldn't take keyboard focus, and only MLS had a tap
// handler -- bound per icon at page load, so tooltips rendered later never got one.
// Two kinds of trigger:
//   1. An "i" icon (.tooltip-icon) whose tooltip is the next sibling.
//   2. A .tooltip-container with no icon, where the container itself is the trigger and the
//      tooltip is its direct child: League Command Center status icons and badges, Power
//      Rankings cells, the T-Score badge on Draft Tracker cards.
// Both behave the same:
//   Keyboard: Tab to it to show the tooltip (CSS, :focus-visible); Enter/Space toggles it;
//             Escape hides it.
//   Touch/mouse: tap to toggle; tap anywhere else to close. Taps inside an open tooltip
//             leave it open (Power Rankings tooltips are long enough to scroll or read).
// On screen: each tooltip opens leftward from its trigger (css/base.css), so near the left edge of a phone it ran off
// the screen. Whenever one is about to show (tap, hover, keyboard focus), place() measures it and slides it sideways
// to keep an 8px margin inside the window (improvements S19, round 7: found by the owner, site-wide); its width is
// capped at the window's in CSS.
// Everything is delegated from document, and a MutationObserver enhances triggers rendered
// after load. Triggers stay <div>/<span>s rather than becoming <button>s on purpose: several
// icons sit inside a <label>, where a button would become the label's control (tapping the
// label text would open the tooltip), and a <button> can't hold the block-level tooltip
// content the Power Rankings cells use.
(function initTooltips() {
  let tipSeq = 0;
  const TRIGGER = '.tooltip-icon, .tooltip-container[data-tt-self]';
  // T-Score's column headers (.table-header-tooltip: a sort button, and its tooltip beside it). A mouse's hover and the
  // keyboard's focus show it; a tap or click sorts and puts it away (improvements T4: the tap opened it before, F16), so
  // phones read it in the page's "How it's projected" and "What the columns mean" sheets instead.
  const HEADER = '.table-header-tooltip';
  const noop = () => {};

  const textFor = trigger => {
    if (trigger.classList.contains('tooltip-icon')) {
      const next = trigger.nextElementSibling;
      return next && next.classList.contains('tooltip-text') ? next : null;
    }
    return trigger.querySelector(':scope > .tooltip-text');
  };

  // The trigger's own visible text, not counting its (hidden) tooltip.
  const ownText = el => {
    let t = '';
    el.childNodes.forEach(n => {
      if (n.nodeType === 3) t += n.textContent;
      else if (n.nodeType === 1 && !n.classList.contains('tooltip-text')) t += n.textContent;
    });
    return t.replace(/\s+/g, ' ').trim();
  };

  function enhance(trigger) {
    trigger.setAttribute('data-tt', '');
    trigger.setAttribute('tabindex', '0');
    trigger.setAttribute('role', 'button');
    // iOS Safari only delivers a tap to a document-level listener when the tapped element
    // (or an ancestor below <body>) has a click listener of its own.
    trigger.addEventListener('click', noop);
    const text = textFor(trigger);
    if (!text) return;
    if (!text.id) text.id = `mds-tip-${++tipSeq}`;
    text.setAttribute('role', 'tooltip');
    if (trigger.classList.contains('tooltip-icon')) {
      if (!trigger.hasAttribute('aria-label')) trigger.setAttribute('aria-label', 'More info');
      trigger.setAttribute('aria-describedby', text.id);
    } else if (ownText(trigger)) {
      // A badge or cell with its own visible text ("EARLY", "BB", a rank): that text names
      // it, and the tooltip describes it.
      trigger.setAttribute('aria-describedby', text.id);
    } else if (!trigger.hasAttribute('aria-label')) {
      // Icon-only status markers (a check mark, a warning triangle): the tooltip IS the
      // status, so it becomes the name ("Weekly Rankings Fresh").
      trigger.setAttribute('aria-label', text.textContent.replace(/\s+/g, ' ').trim());
    }
  }

  // Idempotent: data-tt marks triggers already done.
  function enhanceAll() {
    document.querySelectorAll('.tooltip-container:not([data-tt-self]):not([data-tt-skip])').forEach(c => {
      if (!c.querySelector('.tooltip-icon') && c.querySelector(':scope > .tooltip-text')) c.setAttribute('data-tt-self', '');
      else c.setAttribute('data-tt-skip', '');
    });
    document.querySelectorAll(`.tooltip-icon:not([data-tt]), .tooltip-container[data-tt-self]:not([data-tt])`).forEach(enhance);
    document.querySelectorAll(`${HEADER}:not([data-tt])`).forEach(head => {
      head.setAttribute('data-tt', '');
      const text = textFor(head), button = head.querySelector('button');
      if (!text || !button) return;
      if (!text.id) text.id = `mds-tip-${++tipSeq}`;
      text.setAttribute('role', 'tooltip');
      button.setAttribute('aria-describedby', text.id);
    });
  }

  // Slides a tooltip back inside the window. Measured with any earlier shift undone, once it's open: a closed tooltip
  // is display: none (improvements F16, so it takes no room on the page) and has no box. It's measured in the same task
  // that opens it, so it never paints unplaced. CSS applies --tt-dx with `translate`, which doesn't touch the fade's
  // `transform`.
  // A long one (improvements S27 round 2, the owner: the Scoreboard's header tip, ~900px tall at 260px wide, ran past the
  // bottom of the page) opens wider, up to 480px or the window's width, so it's shorter; if it still doesn't fit
  // between its top and the window's bottom, it scrolls inside (and takes taps and the wheel while it's open).
  const MARGIN = 8;
  const TALL = 280;
  function place(text) {
    if (!text) return;
    text.style.removeProperty('--tt-dx');
    text.style.removeProperty('--tt-maxh');
    text.classList.remove('tt-wide', 'tt-scroll');
    let r = text.getBoundingClientRect();
    if (!r.width) return;
    const vw = document.documentElement.clientWidth;
    const vh = document.documentElement.clientHeight;
    if (r.height > TALL) { text.classList.add('tt-wide'); r = text.getBoundingClientRect(); }
    const room = Math.floor(vh - Math.max(r.top, 0) - MARGIN);
    if (r.height > room && room > 0) {
      text.style.setProperty('--tt-maxh', `${Math.max(room, 160)}px`);
      text.classList.add('tt-scroll');
    }
    // Inside the window, and inside a box that scrolls sideways around it (T-Score's tables, improvements F16 round 4),
    // which would otherwise cut off a tooltip near its visible edge.
    let minX = MARGIN, maxX = vw - MARGIN;
    for (let el = text.parentElement; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
      const ox = getComputedStyle(el).overflowX;
      if (ox === 'visible') continue;
      const c = el.getBoundingClientRect();
      minX = Math.max(minX, c.left + 4);
      maxX = Math.min(maxX, c.right - 4);
      break;
    }
    let dx = 0;
    if (r.left < minX) dx = minX - r.left;
    else if (r.right > maxX) dx = Math.max(maxX - r.right, minX - r.left);
    if (dx) text.style.setProperty('--tt-dx', `${Math.round(dx)}px`);
  }
  const tipsOf = (el) => {
    const container = el.closest && el.closest('.tooltip-container, .tooltip, .table-header-tooltip');
    return container ? container.querySelectorAll(':scope > .tooltip-text, :scope > .tooltip-icon + .tooltip-text') : [];
  };

  // Material 3 (improvements F16, round 2): a tooltip the mouse opened stays 1.5s after the pointer leaves its trigger,
  // so it can be read while the mouse moves on; opening another, a tap or click, or Escape ends it at once. Mouse only:
  // phones open tooltips with a tap and close them with the next one. T-Score's column headers linger too.
  const LINGER_MS = 1500;
  const HOVER_HOST = '.tooltip-container, .tooltip, .table-header-tooltip';
  const lingerTimers = new WeakMap();
  function endLinger(except) {
    document.querySelectorAll('.tooltip-text.tt-linger').forEach(t => {
      if (except && except.contains(t)) return;
      clearTimeout(lingerTimers.get(t));
      t.classList.remove('tt-linger');
    });
  }
  document.addEventListener('pointerout', e => {
    if (e.pointerType !== 'mouse' || !e.target.closest) return;
    const host = e.target.closest(HOVER_HOST);
    if (!host || (e.relatedTarget && host.contains(e.relatedTarget))) return;
    host.querySelectorAll(':scope > .tooltip-text, :scope > .tooltip-icon + .tooltip-text').forEach(t => {
      if (host.matches(HEADER) && t.classList.contains('tt-dismissed')) { // put away by a click: the next hover shows it
        if (!host.querySelector(':focus-visible')) t.classList.remove('tt-dismissed');
        return;
      }
      if (t.classList.contains('mobile-visible') || t.classList.contains('tt-dismissed')) return;
      if (getComputedStyle(t).visibility !== 'visible') return; // it wasn't showing (e.g. hidden by a narrow rule)
      clearTimeout(lingerTimers.get(t));
      t.classList.add('tt-linger');
      lingerTimers.set(t, setTimeout(() => t.classList.remove('tt-linger'), LINGER_MS));
    });
  }, true);

  function closeAll(except) {
    endLinger(null);
    document.querySelectorAll('.tooltip-text.mobile-visible').forEach(t => {
      if (t !== except) t.classList.remove('mobile-visible');
    });
  }

  function toggle(trigger) {
    const text = textFor(trigger);
    if (!text) return;
    closeAll(text);
    // Open = tapped/pressed open, or keyboard-focused and not dismissed. Hover is deliberately
    // left out: phones keep :hover "stuck" after a tap, which would make every tap read as
    // "already open" and close it instead.
    const open = text.classList.contains('mobile-visible') ||
      (trigger.matches(':focus-visible') && !text.classList.contains('tt-dismissed'));
    text.classList.toggle('mobile-visible', !open);
    text.classList.toggle('tt-dismissed', open);
    // Placed once it's open: a closed tooltip is display: none (improvements F16), so it has no box to measure before.
    if (!open) place(text);
  }

  document.addEventListener('click', e => {
    if (!e.target.closest) return;
    // A tap inside a tooltip that's open is someone reading it, not closing it.
    const insideText = e.target.closest('.tooltip-text');
    // A player's name in it opens his card (js/shared/ui/playerCard.js), so the tooltip gets out of the way. With a pointer
    // only: a table of these tooltips would put hundreds of names in the Tab order.
    if (insideText && e.target.closest('.player-name-btn')) {
      closeAll(null);
      insideText.classList.add('tt-dismissed');
      return;
    }
    if (insideText && insideText.classList.contains('mobile-visible')) return;
    const head = e.target.closest(HEADER);
    if (head) { // it sorts (js/tscore/main.js); its tooltip would cover the first rows
      closeAll(null);
      textFor(head).classList.add('tt-dismissed');
      return;
    }
    const trigger = e.target.closest(TRIGGER);
    if (trigger) {
      e.stopPropagation(); // e.g. an icon inside a clickable card header shouldn't also toggle it
      toggle(trigger);
    } else {
      closeAll(null);
    }
  }, true);

  document.addEventListener('keydown', e => {
    const trigger = e.target.closest && e.target.closest(TRIGGER);
    const onTrigger = trigger && e.target === trigger;
    if (onTrigger && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      e.stopPropagation();
      toggle(trigger);
    } else if (e.key === 'Escape') {
      // Focus is on a "More in the Guide" link inside a kept-open tooltip: close it and go back to its (i) (improvements F19).
      const kept = e.target.closest && e.target.closest('.tooltip-text.tt-keep');
      if (kept) {
        const back = kept.previousElementSibling && kept.previousElementSibling.matches(TRIGGER) ? kept.previousElementSibling : kept.parentElement.closest(TRIGGER);
        kept.classList.remove('tt-keep');
        kept.classList.add('tt-dismissed');
        if (back) back.focus();
        e.stopPropagation();
        return;
      }
      const lingering = document.querySelector('.tooltip-text.tt-linger');
      endLinger(null);
      const open = document.querySelectorAll('.tooltip-text.mobile-visible');
      const head = e.target.closest && e.target.closest(HEADER);
      const focusedText = onTrigger ? textFor(trigger) : head ? textFor(head) : null;
      if (open.length === 0 && !(focusedText && !focusedText.classList.contains('tt-dismissed'))) {
        if (lingering) e.stopPropagation();
        return;
      }
      closeAll(null);
      if (focusedText) focusedText.classList.add('tt-dismissed');
      // Only this Escape: keep it from also closing a menu or dialog behind the tooltip.
      e.stopPropagation();
    }
  }, true);

  // Hover (a mouse) and keyboard focus show a tooltip through CSS; place it as that starts.
  // A tooltip starting to show ends any other's linger, so only one is open at a time.
  document.addEventListener('mouseover', e => {
    const host = e.target.closest && e.target.closest(HOVER_HOST);
    if (host) endLinger(host);
    tipsOf(e.target).forEach(place);
  }, true);
  document.addEventListener('focusin', e => {
    const head = e.target.closest && e.target.closest(HEADER);
    if (head) { endLinger(null); place(textFor(head)); return; }
    if (e.target.matches && e.target.matches(TRIGGER)) {
      endLinger(null);
      const text = textFor(e.target);
      place(text);
      // A tooltip with a link (improvements F19): moving focus from the (i) into the link would hide the tooltip in the
      // instant between the two, and the link couldn't take focus. tt-keep holds it open until focus leaves both.
      if (text && text.querySelector('.tt-more') && e.target.matches(':focus-visible')) text.classList.add('tt-keep');
    }
  }, true);

  // Leaving a trigger resets it, so the next visit (focus or tap) starts from "closed".
  document.addEventListener('focusout', e => {
    const kept = e.target.closest && e.target.closest('.tooltip-text.tt-keep');
    if (kept) { // leaving the link: kept open only while focus goes back to the (i)
      const to = e.relatedTarget;
      if (!to || (!kept.contains(to) && to !== kept.previousElementSibling && !(kept.parentElement && to === kept.parentElement.closest(TRIGGER)))) kept.classList.remove('tt-keep');
      return;
    }
    const head = e.target.closest && e.target.closest(HEADER);
    if (!head && (!e.target.matches || !e.target.matches(TRIGGER))) return;
    const text = textFor(head || e.target);
    if (!text) return;
    if (e.relatedTarget && text.classList.contains('tt-keep') && text.contains(e.relatedTarget)) return; // into its link
    text.classList.remove('tt-dismissed', 'mobile-visible', 'tt-keep');
  });

  const start = () => {
    enhanceAll();
    // Catch triggers rendered after load (verdict banners, the league table, Power Rankings,
    // re-rendered cards). Batched to one pass per frame, and the pass only touches triggers
    // not already enhanced.
    let queued = false;
    new MutationObserver(() => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => { queued = false; enhanceAll(); });
    }).observe(document.body, { childList: true, subtree: true });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();

// The line on a traded pick's cell on the Board: who has the pick (improvements F65). Its own file so the Guide's legend
// (legend.js), which loads no app state, draws the same markup.
import { escapeHtml } from '../shared/html.js';

const ARROW = '<svg aria-hidden="true" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"></line><polyline points="12 5 19 12 12 19"></polyline></svg>';

export const pickOwnerHTML = (name, { isYou = false } = {}) => `<div class="draft-cell-owner${isYou ? ' is-you' : ''}" title="Traded to ${escapeHtml(name)}">${ARROW}<span class="sr-only">Traded to </span><span class="draft-cell-owner-name">${escapeHtml(name)}</span></div>`;

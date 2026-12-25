// What an auction's Board adds to a column's header and to a player's cell (improvements F67). Its own file so the Guide's
// legend (legend.js), which loads no app state, draws the same markup.

/** name: escaped. max: "Max $37", "Full", or '' for no line. */
export const auctionHeaderHTML = (name, money, max) => `<div class="draft-col-name" title="${name}">${name}</div><div class="draft-col-money">${money}</div>${max ? `<div class="draft-col-max"${max === 'Full' ? '' : ' title="The most this team can bid and keep $1 for each other open spot"'}>${max}</div>` : ''}`;

export const priceHTML = (price) => (price === null ? '' : `<div class="draft-cell-price">$${price}</div>`);

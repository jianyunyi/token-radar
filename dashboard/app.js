/* TOKEN RADAR — local snapshot intelligence. No modules, fetches or external dependencies. */
(function () {
  'use strict';

  var DATA, model, rows, ranked, pretoken, rowBySlug;
  var state = {
    view: 'board', selected: null, query: '', category: '', chain: '',
    minimum: 0, grade: '', sort: 'rank', direction: 1
  };
  var boardScroll = 0;
  var returnIndex = null;
  var sortKeys = ['rank', 'name', 'chains', 'tvl', 'change', 'value', 'multiple', 'grade'];
  var integer = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
  var dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

  function $(id) { return document.getElementById(id); }
  function finite(value) { return typeof value === 'number' && Number.isFinite(value); }
  function number(value, fallback) { return finite(value) ? value : fallback; }
  function clamp(value, low, high) { return Math.min(high, Math.max(low, value)); }
  function escapeHTML(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (character) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character];
    });
  }
  function setText(id, value) { $(id).textContent = value; }
  function money(value, exact) {
    if (!finite(value)) return 'Unknown';
    if (exact) return dollars.format(value);
    var magnitude = Math.abs(value);
    if (magnitude >= 1e12) return '$' + (value / 1e12).toFixed(2) + 'T';
    if (magnitude >= 1e9) return '$' + (value / 1e9).toFixed(2) + 'B';
    if (magnitude >= 1e6) return '$' + (value / 1e6).toFixed(2) + 'M';
    if (magnitude >= 1e3) return '$' + (value / 1e3).toFixed(1) + 'K';
    return dollars.format(value);
  }
  function percent(value) {
    return finite(value) ? (value > 0 ? '+' : '') + value.toFixed(2) + '%' : 'Unknown';
  }
  function multiple(value, digits) {
    return finite(value) ? value.toFixed(digits == null ? 3 : digits) + '×' : 'Unknown';
  }
  function median(values) {
    var sorted = values.filter(finite).sort(function (a, b) { return a - b; });
    var middle = Math.floor(sorted.length / 2);
    return sorted.length ? (sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2) : null;
  }
  function category(row) { return row.category || 'Uncategorized'; }
  function covered(row) { return row.rankable === false || (row.model || {}).valuation_status === 'coverage-only'; }
  function age(row) { return finite(row.age_days) && row.age_days >= 0 ? row.age_days : null; }
  function chains(row) {
    return Array.from(new Set((Array.isArray(row.chains) ? row.chains : [])
      .filter(function (chain) { return typeof chain === 'string' && chain.trim(); })
      .map(function (chain) { return chain.trim(); })));
  }
  function grade(row) {
    if (['A', 'B', 'C'].indexOf(row.confidence) !== -1) return row.confidence;
    if (covered(row)) return 'C';
    var complete = [Boolean(row.category), chains(row).length > 0, finite(row.change_7d), age(row) !== null]
      .filter(Boolean).length;
    if (complete === 4 && row.tvl_usd >= 5e7 && age(row) >= 365) return 'A';
    if (complete >= 3 && row.tvl_usd >= 1e7 && age(row) !== null && age(row) >= 90) return 'B';
    return 'C';
  }
  function factors(row) {
    var own = row.model || {};
    var key = (row.category || '').trim().toLowerCase();
    var benchmark = (model.category_benchmarks || {})[key] || {};
    var growth = clamp(number(row.change_7d, 0), model.growth_floor, model.growth_cap);
    var listedAge = age(row) === null ? model.unknown_age_days : age(row);
    return {
      base: number(own.base_multiple, number(row.base_multiple, number(benchmark.multiple, model.base_multiple))),
      growth: number(own.growth_multiplier, number(row.growth_multiplier,
        clamp(1 + growth / 100 * model.growth_weight, 0.75, 1.25))),
      maturity: number(own.maturity_multiplier, number(row.maturity_multiplier,
        clamp(model.maturity_floor + clamp(listedAge / model.maturity_days, 0, 1) * model.maturity_range, 0.01, 2))),
      breadth: number(own.breadth_multiplier, number(row.breadth_multiplier,
        1 + Math.min(model.breadth_cap, Math.max(0, chains(row).length - 1) * model.breadth_per_chain))),
      source: own.benchmark_source || benchmark.source || (model.global_peer_count > 0 ? 'global' : 'fallback'),
      peers: number(own.benchmark_peer_count, number(benchmark.peer_count, null)),
      globalPeers: number(own.global_peer_count, number(model.global_peer_count, null)),
      missingGrowth: own.growth_missing === true || !finite(row.change_7d),
      imputedAge: own.age_imputed === true || age(row) === null
    };
  }
  function gradeChip(row) {
    var letter = grade(row);
    return '<span class="grade-chip grade-' + letter.toLowerCase() + '" title="Grade ' + letter +
      ': input confidence, not expected returns" aria-label="Confidence grade ' + letter + '">' + letter + '</span>';
  }
  function changeMarkup(value) {
    var tone = !finite(value) || value === 0 ? 'neutral' : value > 0 ? 'positive' : 'negative';
    return '<span class="num ' + tone + '">' + (finite(value) && value !== 0 ?
      '<span aria-hidden="true">' + (value > 0 ? '↗ ' : '↘ ') + '</span>' : '') + percent(value) + '</span>';
  }

  function configureModel() {
    var input = DATA.model || {};
    model = Object.assign({}, input, {
      base_multiple: clamp(number(input.base_multiple, 0.25), 0.05, 60),
      growth_weight: number(input.growth_weight, 0.5),
      growth_floor: clamp(number(input.growth_floor, -50), -50, 50),
      maturity_floor: number(input.maturity_floor, 0.65),
      maturity_range: number(input.maturity_range, 0.4),
      maturity_days: Math.max(1, number(input.maturity_days, 365)),
      unknown_age_days: Math.max(0, number(input.unknown_age_days, 90)),
      breadth_per_chain: clamp(number(input.breadth_per_chain, 0.02), 0, 0.1),
      breadth_cap: clamp(number(input.breadth_cap, 0.1), 0, 0.1)
    });
    model.growth_cap = clamp(number(input.growth_cap, 50), model.growth_floor, 50);
  }
  function populateSelect(id, values) {
    var fragment = document.createDocumentFragment();
    values.forEach(function (value) {
      var option = document.createElement('option');
      option.value = value;
      option.textContent = value;
      fragment.appendChild(option);
    });
    $(id).appendChild(fragment);
  }
  function renderOverview() {
    var live = Array.isArray(DATA.live) ? DATA.live : [];
    var unique = new Set(rows.concat(live).map(function (row) { return row.slug; }));
    setText('tracked-count', integer.format(unique.size));
    setText('pretoken-count', integer.format(pretoken.length));
    setText('ranked-count', integer.format(ranked.length));
    var date = new Date(String(DATA.as_of) + 'T00:00:00Z');
    setText('snapshot-date', Number.isNaN(date.getTime()) ? String(DATA.as_of || 'Unknown') :
      new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(date).toUpperCase());
    if (!Number.isNaN(date.getTime())) $('snapshot-date').dateTime = date.toISOString().slice(0, 10);
    var totalTVL = pretoken.reduce(function (sum, row) { return sum + number(row.tvl_usd, 0); }, 0);
    setText('stat-tvl', money(totalTVL));
    $('stat-tvl').title = money(totalTVL, true);
    setText('stat-tvl-note', integer.format(pretoken.length) + ' pre-token snapshot entries');
    setText('stat-median', money(median(ranked.map(function (row) { return row.implied_value_usd; }))));
    var categories = new Map();
    var rankedTVL = ranked.reduce(function (sum, row) {
      categories.set(category(row), (categories.get(category(row)) || 0) + number(row.tvl_usd, 0));
      return sum + number(row.tvl_usd, 0);
    }, 0);
    var top = Array.from(categories).sort(function (a, b) { return b[1] - a[1] || a[0].localeCompare(b[0]); })[0];
    setText('stat-category', top ? top[0] : 'No ranked data');
    setText('stat-category-note', top && rankedTVL > 0 ? (top[1] / rankedTVL * 100).toFixed(1) + '% of ranked TVL' : 'No category TVL available');
    var countA = ranked.filter(function (row) { return grade(row) === 'A'; }).length;
    setText('stat-grade-a', String(countA).padStart(2, '0'));
    setText('stat-grade-note', 'Of ' + integer.format(ranked.length) + ' ranked protocols · evidence, not returns');
    setText('model-tag', String(DATA.model_version || 'SNAPSHOT') + ' / MODEL');
    setText('coverage-note', (rows.length - ranked.length) + ' coverage-only entries · excluded from valuations');
    setText('footer-snapshot', String(DATA.as_of || 'UNKNOWN DATE') + ' / LOCAL SNAPSHOT');
    populateSelect('category-filter', Array.from(new Set(rows.map(category))).sort());
    populateSelect('chain-filter', Array.from(new Set(rows.flatMap(chains))).sort());
    renderRadar();
    renderMethod();
  }
  function renderRadar() {
    var sample = ranked.slice().sort(function (a, b) { return b.implied_value_usd - a.implied_value_usd; }).slice(0, 100);
    var maxTVL = Math.max(1, ...sample.map(function (row) { return number(row.tvl_usd, 0); }));
    var maxValue = Math.max(1, ...sample.map(function (row) { return number(row.implied_value_usd, 0); }));
    var grid = '';
    [34, 67, 100].forEach(function (radius) {
      grid += '<circle class="radar-grid" cx="250" cy="121" r="' + radius + '"/>';
    });
    var points = sample.map(function (row, index) {
      // A polar map: clockwise angle encodes log TVL; radius encodes log implied value.
      var angle = -Math.PI / 2 + Math.log10(1 + number(row.tvl_usd, 0)) / Math.max(1, Math.log10(1 + maxTVL)) * Math.PI * 1.75;
      var radius = 18 + Math.log10(1 + number(row.implied_value_usd, 0)) / Math.max(1, Math.log10(1 + maxValue)) * 80;
      var x = (250 + Math.cos(angle) * radius).toFixed(2);
      var y = (121 + Math.sin(angle) * radius).toFixed(2);
      return '<circle class="radar-dot' + (index < 5 ? ' radar-dot-major' : '') + '" cx="' + x + '" cy="' + y +
        '" r="' + (index < 5 ? 3.5 : 1.8) + '" opacity="' + (index < 5 ? '1' : '.46') + '"><title>' +
        escapeHTML(row.name) + ': ' + money(row.tvl_usd) + ' TVL / ' + money(row.implied_value_usd) + ' implied</title></circle>';
    }).join('');
    $('radar-visual').innerHTML = '<svg viewBox="0 0 500 242" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
      '<defs><radialGradient id="radar-glow"><stop offset="0" stop-color="#3DFF9C" stop-opacity=".06"/><stop offset="1" stop-color="#3DFF9C" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="radar-beam" x1="0" y1="1" x2="1" y2="0"><stop stop-color="#3DFF9C" stop-opacity="0"/><stop offset="1" stop-color="#3DFF9C" stop-opacity=".15"/></linearGradient></defs>' +
      '<circle cx="250" cy="121" r="116" fill="url(#radar-glow)"/>' + grid +
      '<path class="radar-axis" d="M125 121h250M250 4v234M167 38l166 166M167 204 333 38"/>' +
      '<path class="radar-sweep" d="M250 121V21a100 100 0 0 1 86.6 50Z" fill="url(#radar-beam)"/>' +
      '<path class="radar-axis" d="m250 121 86.6-50" style="stroke:#3DFF9C;stroke-opacity:.45"/>' +
      '<circle cx="250" cy="121" r="3" fill="#3DFF9C"/>' + points +
      '<text class="radar-text" x="20" y="57">PRE-TOKEN</text><text class="radar-tick" x="20" y="73">OPPORTUNITY SCAN</text>' +
      '<path class="radar-leader" d="M20 86h88l47 35"/><text class="radar-text" x="373" y="180">TOP ' + sample.length + '</text>' +
      '<text class="radar-tick" x="373" y="196">RANKED SIGNALS</text><path class="radar-leader" d="M357 168h-34l-22-22"/>' +
      '<text class="radar-tick" x="365" y="36">N / 00</text><text class="radar-tick" x="365" y="220">STATIC SNAPSHOT</text></svg>';
    setText('radar-hud', sample.length + ' SIGNALS MAPPED');
    $('radar-visual').setAttribute('aria-label', sample.length + ' highest-ranked snapshot candidates. Clockwise angle shows log TVL; distance from the center shows log implied value. This is not a time series.');
  }

  function filteredRows() {
    var query = state.query.trim().toLocaleLowerCase();
    return rows.filter(function (row) {
      return (!query || row.name.toLocaleLowerCase().indexOf(query) !== -1 || row.slug.toLocaleLowerCase().indexOf(query) !== -1) &&
        (!state.category || category(row) === state.category) &&
        (!state.chain || chains(row).indexOf(state.chain) !== -1) &&
        number(row.tvl_usd, 0) >= state.minimum && (!state.grade || grade(row) === state.grade);
    });
  }
  function sortValue(row) {
    switch (state.sort) {
      case 'name': return row.name.toLocaleLowerCase();
      case 'chains': return chains(row).slice().sort().join(', ').toLocaleLowerCase() || null;
      case 'tvl': return finite(row.tvl_usd) ? row.tvl_usd : null;
      case 'change': return finite(row.change_7d) ? row.change_7d : null;
      case 'value': return covered(row) ? null : number(row.implied_value_usd, null);
      case 'multiple': return covered(row) ? null : factors(row).base;
      case 'grade': return grade(row);
      default: return covered(row) ? null : number(row.rank, null);
    }
  }
  function sortedRows(list) {
    return list.slice().sort(function (a, b) {
      var first = sortValue(a), second = sortValue(b);
      // Missing observations and unscored valuations stay last in either direction.
      if (first === null && second !== null) return 1;
      if (second === null && first !== null) return -1;
      var comparison = typeof first === 'string' ? first.localeCompare(second) : first < second ? -1 : first > second ? 1 : 0;
      return comparison * state.direction || a.slug.localeCompare(b.slug);
    });
  }
  function rowMarkup(row, index, maxValue) {
    var isCoverage = covered(row);
    var chainList = chains(row);
    var chainMarkup = chainList.slice(0, 2).map(function (chain) {
      return '<span class="chain-chip">' + escapeHTML(chain) + '</span>';
    }).join('');
    if (chainList.length > 2) chainMarkup += '<span class="chain-chip chain-more" title="' + escapeHTML(chainList.slice(2).join(', ')) + '">+' + (chainList.length - 2) + '</span>';
    var initials = row.name.split(/\s+/).slice(0, 2).map(function (word) { return Array.from(word)[0] || ''; }).join('').toUpperCase();
    var color = Array.from(row.slug).reduce(function (sum, character) { return sum + character.charCodeAt(0); }, 0) % 6;
    var width = maxValue > 0 ? clamp(number(row.implied_value_usd, 0) / maxValue * 100, 0, 100).toFixed(2) : '0';
    return '<tr class="protocol-row" data-coverage="' + isCoverage + '">' +
      '<td class="rank-cell num' + (!isCoverage && row.rank <= 3 ? ' top-rank' : '') + '">' + (isCoverage ? '—' : escapeHTML(String(row.rank).padStart(2, '0'))) + '</td>' +
      '<td class="protocol-cell"><div class="protocol-avatar avatar-' + color + '" aria-hidden="true">' + escapeHTML(initials) + '</div>' +
      '<div class="protocol-identity"><button type="button" class="protocol-name" data-plan="' + index + '">' + escapeHTML(row.name) + '</button>' +
      '<span class="protocol-category">' + escapeHTML(category(row)) + (isCoverage ? ' · Coverage only' : '') + '</span></div></td>' +
      '<td><div class="chain-list" title="' + escapeHTML(chainList.join(', ') || 'No chains recorded') + '">' + (chainMarkup || '<span class="neutral">Unknown</span>') + '</div></td>' +
      '<td class="numeric num" title="' + escapeHTML(money(row.tvl_usd, true)) + '">' + money(row.tvl_usd) + '</td>' +
      '<td class="numeric">' + changeMarkup(row.change_7d) + '</td>' +
      '<td class="numeric value-cell">' + (isCoverage ? '<span class="coverage-label" title="' + escapeHTML(row.exclusion_reason || 'Excluded from the launch model') + '">Coverage only</span>' :
        '<span class="value-number num" title="' + escapeHTML(money(row.implied_value_usd, true)) + '">' + money(row.implied_value_usd) +
        '</span><span class="value-track" aria-hidden="true"><i style="width:' + width + '%"></i></span>') + '</td>' +
      '<td class="numeric num multiple-cell">' + (isCoverage ? '—' : multiple(factors(row).base, 2)) + '</td>' +
      '<td class="grade-column">' + gradeChip(row) + '</td>' +
      '<td class="action-column"><button type="button" class="farm-button" data-plan="' + index + '" aria-label="' +
        escapeHTML((isCoverage ? 'View coverage plan for ' : 'Open farm plan for ') + row.name) + '">Farm plan <span class="arrow" aria-hidden="true">↗</span></button></td></tr>';
  }
  function renderBoard() {
    var list = sortedRows(filteredRows());
    var maxValue = Math.max(0, ...ranked.map(function (row) { return number(row.implied_value_usd, 0); }));
    $('protocol-rows').innerHTML = list.map(function (row) { return rowMarkup(row, row._index, maxValue); }).join('');
    setText('row-count', 'Showing ' + integer.format(list.length) + ' of ' + integer.format(rows.length));
    $('empty-state').hidden = list.length > 0;
    var active = [state.query.trim() ? 'Search: “' + state.query.trim() + '”' : '', state.category, state.chain,
      state.minimum ? money(state.minimum) + '+ TVL' : '', state.grade ? 'Grade ' + state.grade : ''].filter(Boolean);
    $('filter-status').hidden = active.length === 0;
    setText('filter-description', active.join(' / '));
    document.querySelectorAll('[data-sort]').forEach(function (button) {
      var selected = button.dataset.sort === state.sort;
      button.closest('th').setAttribute('aria-sort', selected ? (state.direction === 1 ? 'ascending' : 'descending') : 'none');
      button.querySelector('.sort-mark').textContent = selected ? (state.direction === 1 ? '↑' : '↓') : '↕';
      button.classList.toggle('is-sorted', selected);
    });
  }
  function syncControls() {
    $('search-input').value = state.query;
    $('category-filter').value = state.category;
    $('chain-filter').value = state.chain;
    $('tvl-filter').value = String(state.minimum);
    $('grade-filter').value = state.grade;
  }
  function clearFilters() {
    state.query = ''; state.category = ''; state.chain = ''; state.minimum = 0; state.grade = '';
    syncControls(); renderBoard(); writeRoute(true);
    $('search-input').focus({ preventScroll: true });
  }

  function benchmarkSentence(row, factor) {
    var name = category(row);
    if (factor.source === 'category') {
      return 'The ' + name + ' benchmark is ' + multiple(factor.base) + ', using the median market-cap/TVL ratio of ' +
        (factor.peers === null ? 'the measurable tokenized peers' : factor.peers + ' measurable tokenized snapshot entries') +
        '. Each peer ratio is bounded to 0.05–60× before the median is taken.';
    }
    if (factor.source === 'global') {
      return name + ' has ' + (factor.peers === null ? 'too few recorded' : factor.peers + ' measurable') +
        ' category peers, below the three-peer minimum. The model uses the global median of ' + multiple(factor.base) +
        (factor.globalPeers === null ? '.' : ' across ' + factor.globalPeers + ' measurable tokenized snapshot entries.');
    }
    return 'No measurable peer calibration is available. The estimate uses the explicit fallback multiple of ' +
      multiple(factor.base) + '; it is not a measured category valuation.';
  }
  function factorMarkup(index, heading, sentence, value) {
    return '<div class="factor-item"><span class="factor-index">' + String(index).padStart(2, '0') +
      '</span><div class="factor-copy"><h3>' + escapeHTML(heading) + '</h3><p>' + escapeHTML(sentence) +
      '</p></div><span class="factor-value num">' + escapeHTML(value) + '</span></div>';
  }
  function comparisonMarkup(row) {
    var peers = ranked.filter(function (candidate) { return category(candidate) === category(row) && finite(candidate.tvl_usd); });
    var middle = median(peers.map(function (peer) { return peer.tvl_usd; }));
    if (middle === null || peers.length < 2) {
      return '<p class="comparison-footnote">A category comparison needs at least two ranked candidates with recorded TVL. This snapshot does not provide enough observations.</p>';
    }
    var maximum = Math.max(number(row.tvl_usd, 0), middle, 1);
    var firstWidth = (number(row.tvl_usd, 0) / maximum * 328).toFixed(2);
    var medianWidth = (middle / maximum * 328).toFixed(2);
    var ratio = middle > 0 ? (row.tvl_usd / middle).toFixed(2) + '×' : 'not comparable';
    return '<svg class="comparison-chart" viewBox="0 0 330 142" role="img" aria-label="' +
      escapeHTML(row.name + ' TVL ' + money(row.tvl_usd, true) + ', category median ' + money(middle, true)) + '">' +
      '<text class="comparison-label" x="0" y="18">PROTOCOL TVL</text><text class="comparison-value" x="328" y="18" text-anchor="end">' + money(row.tvl_usd) + '</text>' +
      '<path class="comparison-baseline" d="M0 46h328M0 112h328"/><rect class="comparison-bar" x="0" y="32" width="' + firstWidth + '" height="15"/>' +
      '<text class="comparison-label" x="0" y="84">CATEGORY MEDIAN</text><text class="comparison-value" x="328" y="84" text-anchor="end">' + money(middle) + '</text>' +
      '<rect class="comparison-bar median-bar" x="0" y="98" width="' + medianWidth + '" height="15" fill="#FFB454"/>' +
      '<text class="comparison-label" x="0" y="136">$0</text><text class="comparison-label" x="328" y="136" text-anchor="end">' + money(maximum) + '</text></svg>' +
      '<p class="comparison-footnote"><strong class="num">' + ratio + '</strong> the category median TVL. Based on ' + peers.length +
      ' ranked ' + escapeHTML(category(row)) + ' candidates, including this protocol. Linear scale from zero; this is a snapshot comparison, not a trend.</p>';
  }
  function parseStep(step) {
    if (step && typeof step === 'object') return { action: String(step.text || ''), cost: String(step.cost || ''), time: String(step.time || '') };
    var text = String(step);
    var costAt = text.indexOf(' Cost: ');
    var timeAt = text.lastIndexOf(' Time: ');
    return {
      action: costAt >= 0 ? text.slice(0, costAt) : timeAt >= 0 ? text.slice(0, timeAt) : text,
      cost: costAt >= 0 ? text.slice(costAt + 7, timeAt > costAt ? timeAt : text.length) : '',
      time: timeAt >= 0 ? text.slice(timeAt + 7) : ''
    };
  }
  function riskNotes(row) {
    var type = category(row).toLowerCase();
    var notes = ['Smart-contract, approval and custody failures can put the full pilot at risk. Check the official application and spender before signing.',
      'A token launch or allocation may never happen. Keep fees and capital within a budget that can be lost.'];
    if (/bridge/.test(type)) notes.unshift('Bridge routes can introduce wrapped-asset, finality and exit-delay risk. Verify both ends and keep gas available.');
    else if (/lend|cdp|derivative|perp|stablecoin/.test(type)) notes.unshift('Debt, margin and unstable collateral can trigger liquidation or depeg losses. Follow the row’s conditional risk checks.');
    else if (/dex|yield|farm|liquidity/.test(type)) notes.unshift('Liquidity positions can lose value through price divergence, illiquid exits, strategy leverage or withdrawal queues.');
    else if (/cex|rwa|cedefi/.test(type)) notes.unshift('Access rules, custodians, counterparties and redemption limits can restrict recovery of deposited assets.');
    if (covered(row)) notes.unshift('This entry is excluded from the launch ranking. Its stored $1 value is a schema sentinel, not an implied valuation.');
    return notes;
  }
  function renderDetail(row) {
    var factor = factors(row), isCoverage = covered(row), listedAge = age(row);
    var impact = function (value) { return Math.abs((value - 1) * 100).toFixed(1) + '% ' + (value < 1 ? 'reduction' : 'increase'); };
    var growthSentence = factor.missingGrowth ? 'Seven-day growth is missing. The model uses a neutral momentum factor instead of inventing a trend.' :
      'Recorded seven-day TVL change is ' + percent(row.change_7d) + '. After the model’s growth limits and weighting, this produces ' +
      multiple(factor.growth) + ', a ' + impact(factor.growth) + ' relative to the unadjusted estimate.';
    var maturitySentence = factor.imputedAge ? 'Listed age is missing or invalid. The model uses its default of ' + model.unknown_age_days +
      ' days, producing a ' + multiple(factor.maturity) + ' maturity factor.' :
      'This protocol has been listed for ' + integer.format(listedAge) + ' days. Its maturity factor is ' + multiple(factor.maturity) +
      '. Listed age is an index observation, not the protocol’s founding date.';
    var reasons = Array.isArray(row.confidence_reasons) ? row.confidence_reasons : [
      'The grade follows the snapshot’s input completeness, TVL and listed-age thresholds. It does not change implied value.'
    ];
    var steps = Array.isArray(row.farm_steps) ? row.farm_steps : [];
    var title = isCoverage ? 'Observation plan' : 'Farm plan';
    var chainList = chains(row);
    var stats = [
      ['TOTAL VALUE LOCKED', money(row.tvl_usd), money(row.tvl_usd, true)],
      ['7D TVL CHANGE', percent(row.change_7d), 'Snapshot change, not token performance'],
      ['IMPLIED VALUE', isCoverage ? 'Not scored' : money(row.implied_value_usd), isCoverage ? 'Coverage-only entry' : 'Model estimate · not a prediction'],
      ['CATEGORY MULTIPLE', isCoverage ? 'Not applied' : multiple(factor.base), factor.source + ' benchmark'],
      ['LISTED AGE', listedAge === null ? 'Unknown' : integer.format(listedAge) + ' days', factor.imputedAge ? model.unknown_age_days + ' days used by model' : 'Time listed in the source index'],
      ['RECORDED CHAINS', String(chainList.length).padStart(2, '0'), chainList.length ? 'See recorded deployments below' : 'No chain data supplied']
    ];
    var why = isCoverage ? '<p class="coverage-explanation">' + escapeHTML(row.exclusion_reason || 'This watchlist entry does not satisfy the model’s eligibility rules.') +
      ' It is retained for coverage only. Its stored $1 is a positive schema sentinel and must not be interpreted as a launch value or rank.</p>' :
      '<div class="factor-list">' +
      factorMarkup(1, 'Start with capital in the protocol.', money(row.tvl_usd, true) + ' of recorded TVL anchors the estimate. At this snapshot, the model places ' + row.name + ' at rank ' + row.rank + ' of ' + ranked.length + ' eligible candidates.', money(row.tvl_usd)) +
      factorMarkup(2, 'Use the right comparison set.', benchmarkSentence(row, factor), multiple(factor.base)) +
      factorMarkup(3, 'Keep momentum in proportion.', growthSentence, multiple(factor.growth)) +
      factorMarkup(4, 'Account for the listed history.', maturitySentence, multiple(factor.maturity)) +
      factorMarkup(5, 'Give breadth a modest weight.', chainList.length + ' distinct recorded chains produce a ' + multiple(factor.breadth) +
        ' breadth factor. More deployments are a limited distribution proxy, not proof of users or revenue.', multiple(factor.breadth)) + '</div>' +
      '<div class="model-equation"><span class="equation-label">THE ROW, REPRODUCED</span><p class="num">' + money(row.tvl_usd) + ' × ' + multiple(factor.base) +
      ' × ' + multiple(factor.growth) + ' × ' + multiple(factor.maturity) + ' × ' + multiple(factor.breadth) +
      '</p><strong class="equation-result num">= ' + money(row.implied_value_usd, true) + '</strong><p>Displayed factors are rounded. The snapshot estimate uses their full precision.</p></div>';
    $('detail-content').innerHTML =
      '<button class="back-button" type="button" data-back><span aria-hidden="true">←</span> Back to the board</button>' +
      '<header class="detail-heading"><div><div class="eyebrow detail-eyebrow">02 / PROTOCOL INTELLIGENCE · ' + (isCoverage ? 'COVERAGE ONLY' : 'RANK #' + escapeHTML(row.rank)) +
      '</div><h1 class="detail-title" id="detail-title" tabindex="-1">' + escapeHTML(row.name) + '<span class="heading-dot">.</span></h1><p class="detail-subtitle">' +
      escapeHTML(category(row)) + ' / Snapshot ' + escapeHTML(DATA.as_of) + '</p></div><div class="detail-badges"><span class="status-chip">' +
      (isCoverage ? 'OBSERVATION ONLY' : 'PRE-TOKEN CANDIDATE') + '</span>' + gradeChip(row) + '</div></header>' +
      '<section class="detail-stats" aria-label="Protocol key numbers">' + stats.map(function (stat, index) {
        return '<div class="detail-stat"><label>' + stat[0] + '</label><strong class="num' +
          (index === 1 && finite(row.change_7d) ? row.change_7d > 0 ? ' positive' : row.change_7d < 0 ? ' negative' : '' : '') + '">' +
          escapeHTML(stat[1]) + '</strong><small>' + escapeHTML(stat[2]) + '</small></div>';
      }).join('') + '</section><div class="chain-detail"><span class="eyebrow muted">RECORDED DEPLOYMENTS</span><div class="chain-list">' +
      (chainList.map(function (chain) { return '<span class="chain-chip">' + escapeHTML(chain) + '</span>'; }).join('') || '<span class="neutral">No chains recorded</span>') + '</div></div>' +
      '<div class="detail-grid"><article class="model-panel"><div class="panel-kicker">THE VALUATION CASE</div><h2 class="panel-heading">Why this rank<span class="heading-dot">?</span></h2>' + why +
      '</article><aside class="comparison-panel"><div class="panel-kicker">CATEGORY CONTEXT</div><h2 class="panel-heading">Size up the signal.</h2>' + comparisonMarkup(row) +
      '<div class="detail-confidence"><div class="panel-kicker">INPUT CONFIDENCE</div><h3>' + gradeChip(row) + ' Grade ' + grade(row) + ' evidence</h3><ul class="confidence-reasons">' +
      reasons.map(function (reason) { return '<li>' + escapeHTML(reason) + '</li>'; }).join('') +
      '</ul><p>Confidence describes the evidence available, not returns, safety or reward probability.</p></div></aside></div>' +
      '<section class="farm-section" aria-labelledby="farm-title"><div class="farm-heading"><div><div class="eyebrow">YOUR NEXT MOVE / A CONDITIONAL WORKFLOW</div><h2 id="farm-title">' + title +
      '<span class="heading-dot">.</span></h2></div><span class="model-tag">' + steps.length + ' STEPS / SNAPSHOT PLAN</span></div><div class="farm-layout">' +
      (steps.length ? '<ol class="farm-steps">' + steps.map(function (raw, index) {
        var step = parseStep(raw);
        return '<li class="farm-step"><span class="step-number" aria-hidden="true">' + String(index + 1).padStart(2, '0') +
          '</span><div class="step-body"><h3>Step ' + (index + 1) + '</h3><p>' + escapeHTML(step.action) + '</p><div class="step-meta">' +
          (step.cost ? '<span class="step-cost"><b>COST</b> ' + escapeHTML(step.cost) + '</span>' : '') +
          (step.time ? '<span class="step-time"><b>TIME</b> ' + escapeHTML(step.time) + '</span>' : '') + '</div></div></li>';
      }).join('') + '</ol>' : '<div class="empty-state"><h3>No plan supplied in this snapshot.</h3><p>Use the protocol’s official documentation to research access, supported actions and risks. This page does not invent transaction steps.</p></div>') +
      '<aside class="farm-sidebar"><div class="effort-card"><div class="panel-kicker">THE COMMITMENT</div><h3>Effort & capital</h3><p>' +
      escapeHTML(row.effort_note || 'The snapshot does not provide an effort or capital budget for this protocol. Check fees and exit requirements before choosing a pilot size.') +
      '</p></div><div class="risk-card"><div class="panel-kicker">READ BEFORE ACTING</div><h3>Know the exposure.</h3><ul class="risk-list">' +
      riskNotes(row).map(function (note) { return '<li>' + escapeHTML(note) + '</li>'; }).join('') +
      '</ul></div></aside></div></section>';
  }

  function renderMethod() {
    var coverage = rows.length - ranked.length;
    setText('method-coverage', 'This snapshot includes ' + ranked.length + ' ranked candidates and ' + coverage +
      ' coverage-only watchlist entries. Eligible protocols above the ' + money(DATA.floor_usd) + ' TVL floor are included, with ' +
      number(DATA.early_size, 0) + ' early entries below it. Excluded watchlist products stay visible for coverage; their stored $1 is a schema sentinel, never a valuation.');
    setText('method-benchmark', (model.global_peer_count === 0 ? 'No measurable tokenized peers are available. The explicit fallback is ' : 'The current global benchmark is ') + multiple(model.base_multiple, 4) +
      (model.global_peer_count === 0 ? '.' : finite(model.global_peer_count) ? ', calibrated from ' + model.global_peer_count + ' measurable tokenized snapshot entries.' : '; the snapshot does not disclose the measurable peer count.') +
      ' The live-token reference sample shown in the data is not necessarily the full calibration universe.');
    setText('method-momentum', 'Momentum limits the seven-day TVL change to ' + percent(model.growth_floor) + ' through ' +
      percent(model.growth_cap) + ', then multiplies that percentage change by ' + model.growth_weight +
      ' and adds one. The resulting factor is bounded to 0.75–1.25×, so one week can adjust the estimate by at most 25% in either direction.');
    setText('method-maturity', 'Maturity starts at ' + multiple(clamp(model.maturity_floor, 0.01, 2)) + ' and rises to ' +
      multiple(clamp(model.maturity_floor + model.maturity_range, 0.01, 2)) + ' over ' + model.maturity_days +
      ' listed days. Unknown age uses ' + model.unknown_age_days + ' days. The factor is bounded between 0.01× and 2×.');
    setText('method-breadth', 'Chain breadth adds ' + (model.breadth_per_chain * 100).toFixed(0) +
      '% for each extra distinct recorded chain, capped at ' + (model.breadth_cap * 100).toFixed(0) +
      '%. Missing chains earn no bonus.');
    setText('method-source', String(DATA.source || 'The snapshot does not specify a source.') + ' Snapshot date: ' + String(DATA.as_of || 'unknown') + '.');
    setText('method-model', 'Model version: ' + String(DATA.model_version || 'not supplied') +
      '. Rankings use the serialized implied value, descending, with slug as the tie-breaker. This page reads local files and makes no live data requests.');
  }

  function routeHash() {
    var params = new URLSearchParams();
    if (state.query) params.set('q', state.query);
    if (state.category) params.set('category', state.category);
    if (state.chain) params.set('chain', state.chain);
    if (state.minimum) params.set('min', String(state.minimum));
    if (state.grade) params.set('grade', state.grade);
    if (state.sort !== 'rank' || state.direction !== 1) { params.set('sort', state.sort); params.set('dir', String(state.direction)); }
    var route = state.view === 'detail' && state.selected ? 'plan/' + encodeURIComponent(state.selected) : state.view;
    return '#' + route + (params.toString() ? '?' + params.toString() : '');
  }
  function writeRoute(replace) {
    var hash = routeHash();
    if (window.location.hash === hash) return;
    try { window.history[replace ? 'replaceState' : 'pushState'](null, '', hash); }
    catch (error) { window.location.hash = hash; }
  }
  function readRoute() {
    var raw = window.location.hash.slice(1), separator = raw.indexOf('?');
    var route = separator < 0 ? raw : raw.slice(0, separator);
    var params = new URLSearchParams(separator < 0 ? '' : raw.slice(separator + 1));
    state.query = params.get('q') || '';
    state.category = params.get('category') || '';
    state.chain = params.get('chain') || '';
    state.minimum = Number(params.get('min')) || 0;
    if (![0, 1e6, 1e7, 5e7, 1e8, 1e9].includes(state.minimum)) state.minimum = 0;
    state.grade = ['A', 'B', 'C'].includes(params.get('grade')) ? params.get('grade') : '';
    state.sort = sortKeys.includes(params.get('sort')) ? params.get('sort') : 'rank';
    state.direction = params.get('dir') === '-1' ? -1 : 1;
    if (!Array.from($('category-filter').options).some(function (option) { return option.value === state.category; })) state.category = '';
    if (!Array.from($('chain-filter').options).some(function (option) { return option.value === state.chain; })) state.chain = '';
    state.view = route === 'method' ? 'method' : 'board';
    if (route.indexOf('plan/') === 0) {
      try {
        var slug = decodeURIComponent(route.slice(5));
        if (rowBySlug.has(slug)) { state.selected = slug; state.view = 'detail'; }
      } catch (error) { state.view = 'board'; }
    }
    syncControls(); renderBoard();
    if (state.view === 'detail') renderDetail(rowBySlug.get(state.selected));
    updateViews();
  }
  function updateViews() {
    ['board', 'detail', 'method'].forEach(function (view) {
      $(view + '-view').hidden = state.view !== view;
      var tab = $('tab-' + view), active = state.view === view;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
    });
    $('tab-detail').disabled = !state.selected;
    document.title = (state.view === 'detail' ? rowBySlug.get(state.selected).name + ' — ' : state.view === 'method' ? 'The method — ' : '') + 'TOKEN RADAR';
  }
  function navigate(view) {
    if (view === 'detail' && !state.selected) return;
    if (state.view === 'board') boardScroll = window.scrollY;
    state.view = view;
    if (view === 'detail') renderDetail(rowBySlug.get(state.selected));
    updateViews(); writeRoute(false);
    if (view === 'board') {
      window.scrollTo(0, boardScroll);
      if (returnIndex !== null) {
        var button = $('protocol-rows').querySelector('.farm-button[data-plan="' + returnIndex + '"]');
        if (button) button.focus({ preventScroll: true });
      }
    } else {
      window.scrollTo(0, 0);
      var target = view === 'detail' ? $('detail-title') : $('method-view').querySelector('h1');
      target.setAttribute('tabindex', '-1');
      target.focus({ preventScroll: true });
    }
  }
  function bindEvents() {
    $('filters-form').addEventListener('submit', function (event) { event.preventDefault(); });
    $('search-input').addEventListener('input', function (event) {
      state.query = event.target.value; renderBoard(); writeRoute(true);
    });
    [['category-filter', 'category'], ['chain-filter', 'chain'], ['tvl-filter', 'minimum'], ['grade-filter', 'grade']].forEach(function (pair) {
      $(pair[0]).addEventListener('change', function (event) {
        state[pair[1]] = pair[1] === 'minimum' ? Number(event.target.value) : event.target.value;
        renderBoard(); writeRoute(true);
      });
    });
    $('clear-filters').addEventListener('click', clearFilters);
    $('empty-reset').addEventListener('click', clearFilters);
    document.querySelectorAll('[data-sort]').forEach(function (button) {
      button.addEventListener('click', function () {
        var key = button.dataset.sort;
        state.direction = state.sort === key ? -state.direction : ['tvl', 'change', 'value', 'multiple'].includes(key) ? -1 : 1;
        state.sort = key; renderBoard(); writeRoute(true);
      });
    });
    $('protocol-rows').addEventListener('click', function (event) {
      var button = event.target.closest('[data-plan]');
      if (!button) return;
      var row = rows[Number(button.dataset.plan)];
      if (row) { state.selected = row.slug; returnIndex = row._index; navigate('detail'); }
    });
    document.addEventListener('click', function (event) {
      var tab = event.target.closest('[data-view]');
      if (tab && !tab.disabled) navigate(tab.dataset.view);
      if (event.target.closest('[data-back]')) navigate('board');
    });
    document.querySelector('.brand').addEventListener('click', function (event) { event.preventDefault(); navigate('board'); });
    document.querySelector('.nav-tabs').addEventListener('keydown', function (event) {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      var tabs = Array.from(document.querySelectorAll('.nav-tab')).filter(function (tab) { return !tab.disabled; });
      var index = tabs.indexOf(document.activeElement);
      var next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 :
        (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
      tabs[next].click(); tabs[next].focus();
    });
    document.addEventListener('keydown', function (event) {
      var editing = /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName) || document.activeElement.isContentEditable;
      if (event.key === '/' && !editing && !event.ctrlKey && !event.metaKey && !event.altKey) {
        event.preventDefault(); if (state.view !== 'board') navigate('board'); $('search-input').focus();
      }
      if (event.key === 'Escape' && state.view === 'detail') navigate('board');
    });
    window.addEventListener('popstate', readRoute);
    window.addEventListener('hashchange', readRoute);
  }
  function init() {
    DATA = window.RADAR;
    if (!DATA || !Array.isArray(DATA.rows)) { showError(); return; }
    configureModel();
    rows = DATA.rows.filter(function (row) { return row && typeof row.slug === 'string' && typeof row.name === 'string'; })
      .map(function (row, index) { return Object.assign({}, row, { _index: index }); });
    ranked = rows.filter(function (row) { return !covered(row); });
    pretoken = rows.filter(function (row) {
      return row.mcap_usd == null && !row.symbol && !row.gecko_id &&
        !/^Token identifier or market cap/i.test(row.exclusion_reason || '');
    });
    rowBySlug = new Map(rows.map(function (row) { return [row.slug, row]; }));
    renderOverview(); bindEvents(); readRoute();
    $('main-content').setAttribute('aria-busy', 'false');
  }
  function showError() {
    $('data-error').hidden = false;
    setText('data-error', 'Snapshot unavailable. Keep the generated data.js beside this page or in its parent folder, then reopen the dashboard. No snapshot data is requested from the internet.');
    setText('row-count', 'Snapshot unavailable');
    $('board-view').hidden = true;
  }

  // The requested sibling script is loaded in index.html. main.ts currently emits data.js one
  // directory above dashboard/, so support that packaging too, using another classic local script.
  if (window.RADAR) init();
  else {
    var localData = document.createElement('script');
    localData.src = '../data.js';
    localData.onload = init;
    localData.onerror = showError;
    document.head.appendChild(localData);
  }
})();

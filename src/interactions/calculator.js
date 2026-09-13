// ─────────────────────────────────────────────────────────────────────────────
// Volume & Cost Calculator — American Stone and Soil
//
// Self contained: no imports, no GSAP, no library utilities. The whole function
// can be pasted into a <script> in site settings and called on DOMContentLoaded.
//
// ROLES — data-calculator="{role}"
//   wrap .................. component root
//   form .................. Webflow form wrapper; product options live on it
//   length / width / depth  number inputs
//   compaction-percent .... select, percent added to raw volume
//   area-unit-feet ........ radio, length & width entered in feet
//   area-unit-inches ...... radio, length & width entered in inches
//   depth-unit-feet ....... radio, depth entered in feet
//   depth-unit-inches ..... radio, depth entered in inches
//   price-by-bag .......... radio, quote the job in bags
//   price-by-bulk ......... radio, quote the job in bulk units
//   total-volume .......... output, e.g. "1.78 yd³"
//   quantity | bags ....... output, "you'll need" — "28 bags" or "2 Cubic Yards"
//   bag-size .............. output, "2 cu ft bags" — hidden when quoting bulk
//   cost .................. output, e.g. "$362.60"
//   bag-option ............ wrapper hidden when the product has no bag pricing
//   bulk-option ........... wrapper hidden when the product has no bulk pricing
//   pricing ............... wrapper hidden when the product has no pricing at all
//
// PRODUCT OPTIONS — on [data-calculator="form"] (falls back to the wrap)
//   data-calculator-bag-price ....... $ per bag
//   data-calculator-bag-size ........ cubic feet per bag; accepts fractions ("3/4", "1 1/2")
//   data-calculator-bulk-price ...... $ per full bulk unit
//   data-calculator-half-bulk-price . $ per half bulk unit — enables 0.5 increments
//   data-calculator-bulk-unit ....... label for the bulk unit (default 'Cubic Yard')
//   data-calculator-compaction ...... fallback percent when there is no select
//   data-calculator-mode ............ 'bags' | 'bulk' — used when no Price By radio
//   data-calculator-unit-label-feet . suffix appended to labels in feet (default 'Ft')
//   data-calculator-unit-label-inches suffix appended to labels in inches (default 'In')
//   data-calculator-empty-text ...... shown when inputs are incomplete (default '—')
//   data-calculator-hidden-class .... class toggled instead of display:none
//
// With no bag price and no bulk price the component degrades to a volume-only
// calculator: quantity and cost stay empty and every pricing wrapper is hidden.
// ─────────────────────────────────────────────────────────────────────────────

export const calculator = function () {
  const ANIMATION_ID = 'calculator';

  const WRAP = '[data-calculator="wrap"]';
  const FORM = '[data-calculator="form"]';

  const CUBIC_FEET_PER_YARD = 27;
  const INCHES_PER_FOOT = 12;

  // ─── Local helpers ──────────────────────────────────────────────────────────
  // Copies of the library utilities so the file stays portable.
  const attr = function (defaultVal, attrVal) {
    const defaultValType = typeof defaultVal;
    if (typeof attrVal !== 'string' || attrVal.trim() === '') return defaultVal;
    if (attrVal.toLowerCase() === 'true' && defaultValType === 'boolean') return true;
    if (attrVal.toLowerCase() === 'false' && defaultValType === 'boolean') return false;
    if (isNaN(attrVal) && defaultValType === 'string') return attrVal;
    if (!isNaN(attrVal) && defaultValType === 'number') return +attrVal;
    return defaultVal;
  };

  const getAttrConfig = function (element, prefix, defaults) {
    const config = {};
    for (const [key, defaultVal] of Object.entries(defaults)) {
      const kebabKey = key.replace(/([A-Z])/g, '-$1').toLowerCase();
      config[key] = attr(defaultVal, element.getAttribute(`data-${prefix}-${kebabKey}`));
    }
    return config;
  };

  const money = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  const decimal = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });

  // Bag sizes are authored the way the yard sells them — "3/4", "1/2", "1 1/2",
  // "2" — so they need fraction parsing rather than plain number coercion.
  const parseAmount = function (value, defaultVal) {
    if (typeof value !== 'string' || value.trim() === '') return defaultVal;
    const match = value.trim().match(/^(?:(\d+(?:\.\d+)?)\s+)?(\d+(?:\.\d+)?)(?:\s*\/\s*(\d+(?:\.\d+)?))?$/);
    if (!match) return defaultVal;
    const whole = match[1] ? parseFloat(match[1]) : 0;
    const numerator = parseFloat(match[2]);
    const denominator = match[3] ? parseFloat(match[3]) : 1;
    if (denominator === 0) return defaultVal;
    const total = whole + numerator / denominator;
    return isNaN(total) ? defaultVal : total;
  };

  // Compaction multiplies into values like 110.00000000000001, and a plain
  // Math.ceil there bills an extra bag or half yard the customer does not need.
  // Treat anything within a float-error whisker of an exact increment as exact.
  const ceilUnits = function (value, increment) {
    const units = value / increment;
    const nearest = Math.round(units);
    return Math.abs(units - nearest) < 1e-9 ? nearest : Math.ceil(units);
  };

  const wraps = [...document.querySelectorAll(WRAP)];
  if (wraps.length === 0) return;

  wraps.forEach((wrap) => {
    // Guard: per-instance opt-out via data-calculator-run="false"
    if (attr(true, wrap.getAttribute(`data-${ANIMATION_ID}-run`)) === false) return;

    // The Webflow form wrapper carries the product options; the real <form> is inside it.
    const optionsHost = wrap.querySelector(FORM) || wrap;
    const formElement = wrap.querySelector('form');

    const config = getAttrConfig(optionsHost, ANIMATION_ID, {
      bagPrice: 0,
      bulkPrice: 0,
      halfBulkPrice: 0,
      bulkUnit: 'Cubic Yard',
      compaction: 0,
      mode: 'bags',
      unitLabelFeet: 'Ft',
      unitLabelInches: 'In',
      emptyText: '—',
      hiddenClass: '',
    });

    // Authored as a fraction, so it is read raw and reused verbatim in the caption.
    const bagSizeAttr = optionsHost.getAttribute(`data-${ANIMATION_ID}-bag-size`);
    config.bagSize = parseAmount(bagSizeAttr, 0);
    const bagSizeLabel = (bagSizeAttr || '').trim() || decimal.format(config.bagSize);

    const getRole = (role) => wrap.querySelector(`[data-${ANIMATION_ID}="${role}"]`);
    const getRoles = (role) => [...wrap.querySelectorAll(`[data-${ANIMATION_ID}="${role}"]`)];

    const lengthInput = getRole('length');
    const widthInput = getRole('width');
    const depthInput = getRole('depth');
    if (!lengthInput || !widthInput || !depthInput) return;

    const compactionSelect = getRole('compaction-percent');
    const areaInchesRadio = getRole('area-unit-inches');
    const depthInchesRadio = getRole('depth-unit-inches');
    const priceByBagRadio = getRole('price-by-bag');
    const priceByBulkRadio = getRole('price-by-bulk');

    // ─── Unit labels ──────────────────────────────────────────────────────────
    // Each label sits beside its input inside the same field wrapper, so the
    // suffix can track whichever unit radio is active.
    const FIELD_WRAP = '.form_main_field_wrap';
    const FIELD_LABEL = '.form_main_label';
    const UNIT_SUFFIX = /\s*\((?:ft|in|feet|inches)\.?\)\s*$/i;

    const getLabelTarget = (input) => {
      const label = input.closest(FIELD_WRAP)?.querySelector(FIELD_LABEL);
      if (!label) return null;
      return label.querySelector('span') || label;
    };

    const hasAreaUnit = !!(areaInchesRadio || getRole('area-unit-feet'));
    const hasDepthUnit = !!(depthInchesRadio || getRole('depth-unit-feet'));

    const unitLabels = [
      [lengthInput, false, hasAreaUnit],
      [widthInput, false, hasAreaUnit],
      [depthInput, true, hasDepthUnit],
    ]
      .filter(([, , enabled]) => enabled)
      .map(([input, isDepth]) => {
        const element = getLabelTarget(input);
        // The authored label already carries a suffix, so strip it before reuse.
        return element && { element, isDepth, base: element.textContent.replace(UNIT_SUFFIX, '') };
      })
      .filter(Boolean);

    const updateUnitLabels = () => {
      const areaSuffix = areaInchesRadio?.checked ? config.unitLabelInches : config.unitLabelFeet;
      const depthSuffix = depthInchesRadio?.checked ? config.unitLabelInches : config.unitLabelFeet;
      unitLabels.forEach(({ element, isDepth, base }) => {
        element.textContent = `${base} (${isDepth ? depthSuffix : areaSuffix})`;
      });
    };

    // ─── Pricing availability ─────────────────────────────────────────────────
    const bagsAvailable = config.bagPrice > 0 && config.bagSize > 0;
    const bulkAvailable = config.bulkPrice > 0;

    const setVisible = (element, visible) => {
      if (config.hiddenClass) {
        element.classList.toggle(config.hiddenClass, !visible);
      } else {
        element.style.display = visible ? '' : 'none';
      }
    };

    const setRoleVisible = (role, visible) => {
      getRoles(role).forEach((element) => setVisible(element, visible));
    };

    setRoleVisible('pricing', bagsAvailable || bulkAvailable);
    setRoleVisible('bag-option', bagsAvailable);
    setRoleVisible('bulk-option', bulkAvailable);

    // ─── Input reading ────────────────────────────────────────────────────────
    const readNumber = (input) => {
      const parsed = parseFloat(input.value);
      return isNaN(parsed) || parsed <= 0 ? null : parsed;
    };

    const readCompaction = () => {
      if (!compactionSelect) return config.compaction;
      const parsed = parseFloat(compactionSelect.value);
      return isNaN(parsed) ? config.compaction : parsed;
    };

    // Falls back to whichever pricing the product actually has, so a bag-only
    // product still quotes correctly if the bulk radio is somehow selected.
    const getMode = () => {
      let wanted = config.mode;
      if (priceByBagRadio?.checked) wanted = 'bags';
      if (priceByBulkRadio?.checked) wanted = 'bulk';
      if (wanted === 'bags' && bagsAvailable) return 'bags';
      if (wanted === 'bulk' && bulkAvailable) return 'bulk';
      if (bagsAvailable) return 'bags';
      if (bulkAvailable) return 'bulk';
      return null;
    };

    // ─── Volume ───────────────────────────────────────────────────────────────
    const getVolume = () => {
      const length = readNumber(lengthInput);
      const width = readNumber(widthInput);
      const depth = readNumber(depthInput);
      if (length === null || width === null || depth === null) return null;

      const areaDivisor = areaInchesRadio?.checked ? INCHES_PER_FOOT : 1;
      const depthDivisor = depthInchesRadio?.checked ? INCHES_PER_FOOT : 1;

      const cubicFeetRaw = (length / areaDivisor) * (width / areaDivisor) * (depth / depthDivisor);
      const cubicFeet = cubicFeetRaw * (1 + readCompaction() / 100);

      return { cubicFeet, cubicYards: cubicFeet / CUBIC_FEET_PER_YARD };
    };

    // ─── Quantity & cost ──────────────────────────────────────────────────────
    const getBagQuote = (cubicFeet) => {
      const quantity = ceilUnits(cubicFeet, config.bagSize);
      return {
        cost: quantity * config.bagPrice,
        label: `${quantity} ${quantity === 1 ? 'bag' : 'bags'}`,
      };
    };

    const getBulkQuote = (cubicYards) => {
      // Half units are only orderable when the product prices them.
      const increment = config.halfBulkPrice > 0 ? 0.5 : 1;
      const quantity = Math.max(ceilUnits(cubicYards, increment) * increment, increment);
      const fullUnits = Math.floor(quantity);
      const hasHalf = quantity - fullUnits > 0;
      return {
        cost: fullUnits * config.bulkPrice + (hasHalf ? config.halfBulkPrice : 0),
        label: `${decimal.format(quantity)} ${config.bulkUnit}${quantity === 1 ? '' : 's'}`,
      };
    };

    // ─── Render ───────────────────────────────────────────────────────────────
    const setText = (role, text) => {
      getRoles(role).forEach((element) => {
        element.textContent = text;
      });
    };

    // Sub-hundredth volumes otherwise render as a bare "0 yd³" next to a real
    // bag count and price.
    const formatYards = (cubicYards) => {
      const text = decimal.format(cubicYards);
      return `${text === '0' && cubicYards > 0 ? '< 0.01' : text} yd³`;
    };

    const render = () => {
      updateUnitLabels();
      const volume = getVolume();
      const mode = getMode();

      let quote = null;
      if (volume && mode === 'bags') quote = getBagQuote(volume.cubicFeet);
      if (volume && mode === 'bulk') quote = getBulkQuote(volume.cubicYards);

      setText('total-volume', volume ? formatYards(volume.cubicYards) : config.emptyText);
      setText('quantity', quote ? quote.label : config.emptyText);
      setText('bags', quote ? quote.label : config.emptyText);
      setText('cost', quote ? money.format(quote.cost) : config.emptyText);

      // The bag size caption only makes sense while the quote is in bags.
      setRoleVisible('bag-size', mode === 'bags');
      if (mode === 'bags') setText('bag-size', `${bagSizeLabel} cu ft bags`);
    };

    // ─── Events ───────────────────────────────────────────────────────────────
    // Delegated so the number-input stepper buttons, which dispatch bubbling
    // input events, update the results too.
    wrap.addEventListener('input', render);
    wrap.addEventListener('change', render);

    if (formElement) {
      formElement.addEventListener('submit', (event) => {
        event.preventDefault();
        render();
      });
    }

    render();
  });
};

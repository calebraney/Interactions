import { attr, checkRunProp, checkContainer, getIxConfig } from '../utilities';

export const download = function () {
  // ─── IDs & Selectors ────────────────────────────────────────────────────────
  const ANIMATION_ID = 'download';

  const WRAP = '[data-ix-download="wrap"]';
  const TRIGGER = '[data-ix-download="trigger"]'; // optional — falls back to wrap

  // Option attribute names
  const OPTION_SRC = 'data-ix-download-src'; // required — file URL (e.g. Webflow CDN image)
  const OPTION_FILENAME = 'data-ix-download-filename'; // optional — suggested filename

  // ─── Global Enable Gate ─────────────────────────────────────────────────────
  const ixEnabled = getIxConfig(ANIMATION_ID, true);
  if (ixEnabled === false) return;

  // ─── Per-Instance Setup ──────────────────────────────────────────────────────
  const wraps = [...document.querySelectorAll(WRAP)];
  if (wraps.length === 0) return;

  wraps.forEach((wrap) => {
    // Guard: allow per-instance opt-out via data-ix-download-run="false"
    const runProp = checkRunProp(wrap, ANIMATION_ID);
    if (runProp === false) return;

    const src = attr('', wrap.getAttribute(OPTION_SRC));
    const filename = attr('', wrap.getAttribute(OPTION_FILENAME));

    if (!src) return;

    const trigger = wrap.querySelector(TRIGGER) || wrap;

    let isDisabled = false;
    // ─── Event Listener
    // Fetch as a blob rather than using an <a download> href directly —
    // the download attribute is ignored for cross-origin URLs like the Webflow CDN.
    trigger.addEventListener('click', async () => {
      if (isDisabled) return;
      try {
        const response = await fetch(src);
        const blob = await response.blob();
        const objectUrl = URL.createObjectURL(blob);

        const link = document.createElement('a');
        link.href = objectUrl;
        link.download = filename || src.split('/').pop().split('?')[0];
        document.body.appendChild(link);
        link.click();
        link.remove();

        URL.revokeObjectURL(objectUrl);
      } catch (err) {
        console.error(`[download] Failed to fetch ${src}`, err);
      }
    });

    const breakpoint = attr('none', wrap.getAttribute(`data-ix-${ANIMATION_ID}-breakpoint`));
    checkContainer(wrap, breakpoint, (match) => { isDisabled = match; });
  });
};

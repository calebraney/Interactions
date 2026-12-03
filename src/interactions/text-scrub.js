import { attr, checkRunProp, checkContainer, getIxConfig, getAttrConfig } from '../utilities';

/*
CSS
<style>
.line {
  position: relative;
}
.line-mask {
  position: absolute;
  top: 0;
  right: 0;
  margin: 0;
  padding: 0;
  background-color: var(--_theme---background--background-primary, #fff);
  opacity: 0.65;
  height: 100%;
  width: 100%;
  z-index: 2;
}
  .line:first-child > .line-mask {
  top: -0.1em;
  height: calc(100% + 0.1em);
}
.line:last-child > .line-mask {
  height: calc(100% + 0.25em);
}
.line:only-child > .line-mask {
  height: calc(100% + 0.35em);
}
.u-heading > [style*="inline-block"],
.u-text > [style*="inline-block"] {
  width: auto;
}
.u-heading > .word,
.u-text > .word {
  width: auto;
}
</style>
*/

export const textScrub = function (gsapContext) {
  //animation ID
  const ANIMATION_ID = 'textscrub';
  //elements
  const ITEM = '[data-ix-textscrub="item"]';
  //options
  const LINE_CLASS = 'line-mask';

  const ixEnabled = getIxConfig(ANIMATION_ID, true);
  if (ixEnabled === false) return;

  //element selector
  const items = gsap.utils.toArray(ITEM);
  items.forEach((item) => {
    if (!item) return;
    //check if the run prop is set to true
    let runProp = checkRunProp(item, ANIMATION_ID);
    if (runProp === false) return;
    const config = getAttrConfig(item, ANIMATION_ID, {
      start: 'top 70%',
      end: 'bottom 70%',
      ease: 'power1.out',
      scrub: 1.5,
    });
    let splitText;
    const lineMasks = [];
    const timelines = [];

    const animateLines = function (self) {
      //remove scroll triggers, timelines, and masks from the previous split
      timelines.forEach((tl) => {
        tl.scrollTrigger?.kill();
        tl.kill();
      });
      lineMasks.forEach((lineMask) => {
        lineMask.remove();
      });
      timelines.length = 0;
      lineMasks.length = 0;
      //for each line of text
      self.lines.forEach((line) => {
        // create a new div element
        const lineMask = document.createElement('div');
        lineMasks.push(lineMask);
        //give it a class
        lineMask.classList.add(LINE_CLASS);
        // add the new div to a parent
        line.appendChild(lineMask);

        let tl = gsap.timeline({
          scrollTrigger: {
            trigger: line,
            start: config.start,
            end: config.end,
            scrub: config.scrub,
          },
        });
        timelines.push(tl);
        tl.fromTo(
          lineMask,
          {
            width: '100%',
          },
          {
            width: '0%',
            ease: config.ease,
            duration: 1,
          }
        );
      });
    };

    //animation functoin
    function createAnimation() {
      //split the text
      const splitText = SplitText.create(item, {
        type: 'lines, words',
        linesClass: 'line',
        wordsClass: 'word',
        autoSplit: true,
        onSplit: (self) => {
          return animateLines(self);
        },
      });
      if (!splitText) return;

      return splitText;
    }
    const animation = function (match) {
      if (match) return;
      splitText = createAnimation();
    };

    const breakpoint = attr('none', item.getAttribute(`data-ix-${ANIMATION_ID}-breakpoint`));
    checkContainer(item, breakpoint, animation);
  });
};

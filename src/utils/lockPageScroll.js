let activeLocks = 0;
let restorePage = null;

export function lockPageScroll() {
  if (activeLocks === 0) {
    const body = document.body;
    const scrollY = window.scrollY;
    const scrollX = window.scrollX;
    const bodyStyles = {
      position: body.style.position,
      top: body.style.top,
      left: body.style.left,
      right: body.style.right,
      width: body.style.width,
      overflow: body.style.overflow
    };
    const htmlOverflow = document.documentElement.style.overflow;

    body.style.position = 'fixed';
    body.style.top = `-${scrollY}px`;
    body.style.left = '0';
    body.style.right = '0';
    body.style.width = '100%';
    body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    restorePage = () => {
      Object.assign(body.style, bodyStyles);
      document.documentElement.style.overflow = htmlOverflow;
      window.scrollTo({ left: scrollX, top: scrollY, behavior: 'instant' });
    };
  }

  activeLocks += 1;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    activeLocks -= 1;
    if (activeLocks === 0) {
      restorePage();
      restorePage = null;
    }
  };
}

/* Transition into the original RPG.
   Leaving: everything starts to vibrate and fades to white, then the RPG loads.
   Arriving: the RPG fades in from white while still vibrating, then a small blue
   portal opens above the character and drops them into the world.
   Any link with class "portal-link" triggers it. People who prefer reduced motion
   go straight there with no effect. */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canAnimate = !!Element.prototype.animate;
  const css = `
  .pfx-white{visibility:visible;position:fixed;inset:0;margin:0;padding:0;border:0;width:100vw;height:100vh;max-width:none;max-height:none;background:#fff;opacity:0;pointer-events:none;z-index:2147483000}
  .pfx-portal{visibility:visible;position:fixed;width:84px;height:84px;margin:-42px 0 0 -42px;border-radius:50%;pointer-events:none;z-index:2147482999;
    background:radial-gradient(circle,#e8f6ff 0 14%,#7fd0ff 30%,#2a7bff 55%,#1236a8 72%,rgba(18,54,168,0) 74%);
    box-shadow:0 0 28px 8px rgba(80,170,255,.75),0 0 70px 18px rgba(42,123,255,.35);transform:scale(0)}
  .pfx-portal::after{content:"";position:absolute;inset:8px;border-radius:50%;border:3px dashed rgba(232,246,255,.85);animation:pfx-spin 1.1s linear infinite}
  @keyframes pfx-spin{to{transform:rotate(360deg)}}`;
  const addStyle = () => {
    if (document.getElementById('pfx-css')) return;
    const s = document.createElement('style'); s.id = 'pfx-css'; s.textContent = css; document.head.appendChild(s);
  };
  // a white layer above everything, including any open modal panel
  const whiteLayer = start => {
    addStyle();
    const w = document.createElement('div'); w.className = 'pfx-white'; w.setAttribute('aria-hidden', 'true'); w.style.opacity = start;
    document.body.appendChild(w);
    if (w.showPopover) { w.setAttribute('popover', 'manual'); w.showPopover(); }
    return w;
  };
  // shake the page (and any open panel) with a strength that follows amp(t), t from 0 to 1
  const shake = (ms, amp) => new Promise(done => {
    const els = [document.body, ...document.querySelectorAll('dialog[open]')];
    const t0 = performance.now();
    const tick = now => {
      const t = Math.min(1, (now - t0) / ms), a = amp(t);
      const x = (Math.random() * 2 - 1) * a, y = (Math.random() * 2 - 1) * a, r = (Math.random() * 2 - 1) * a * 0.08;
      els.forEach(el => { el.style.transform = `translate(${x}px,${y}px) rotate(${r}deg)`; });
      if (t < 1) requestAnimationFrame(tick);
      else { els.forEach(el => { el.style.transform = ''; }); done(); }
    };
    requestAnimationFrame(tick);
  });

  // Leaving
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a.portal-link');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    try { sessionStorage.setItem('portal-arrive', '1'); } catch (_) {}
    if (reduce || !canAnimate) return; // plain navigation
    e.preventDefault();
    const ms = 1680, w = whiteLayer(0);
    w.animate([{ opacity: 0 }, { opacity: 0.15, offset: 0.45 }, { opacity: 1 }], { duration: ms, easing: 'ease-in', fill: 'forwards' });
    shake(ms, t => 1 + 11 * t * t).then(() => { location.href = a.href; });
  });

  // Arriving (called by the RPG page)
  window.PortalArrive = () => {
    let flag = null;
    try { flag = sessionStorage.getItem('portal-arrive'); sessionStorage.removeItem('portal-arrive'); } catch (_) {}
    const unhide = () => document.documentElement.classList.remove('portal-in');
    if (!flag || reduce || !canAnimate) return unhide();
    const pc = document.querySelector('.pc'), inner = document.querySelector('.pc-inner');
    if (inner) inner.style.opacity = '0';
    const w = whiteLayer(1);
    requestAnimationFrame(unhide);
    const ms = 1320;
    w.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, easing: 'ease-out', fill: 'forwards' }).finished.then(() => w.remove());
    shake(ms, t => 12 * (1 - t) * (1 - t)).then(() => {
      if (!pc || !inner) { if (inner) inner.style.opacity = ''; return; }
      const r = pc.getBoundingClientRect();
      const cx = r.left + r.width / 2, py = Math.max(60, r.top - 130);
      const portal = document.createElement('div'); portal.className = 'pfx-portal'; portal.setAttribute('aria-hidden', 'true');
      portal.style.left = cx + 'px'; portal.style.top = py + 'px';
      document.body.appendChild(portal);
      const unit = r.height / 90;                       // screen px per character unit
      const lift = ((r.top + r.height / 2) - py) / unit; // from the ground up to the portal
      portal.animate([{ transform: 'scale(0)' }, { transform: 'scale(1.15)', offset: 0.7 }, { transform: 'scale(1)' }],
        { duration: 380, easing: 'ease-out', fill: 'forwards' }).finished.then(() => {
        inner.style.opacity = '';
        inner.style.transformBox = 'fill-box'; inner.style.transformOrigin = '50% 100%';
        return inner.animate([
          { transform: `translateY(${-lift}px) scale(.35)`, opacity: 0 },
          { transform: `translateY(${-lift * 0.92}px) scale(.8)`, opacity: 1, offset: 0.12 },
          { transform: 'translateY(0) scale(1.08,.88)', offset: 0.78, easing: 'ease-out' },
          { transform: 'translateY(-6px) scale(.97,1.03)', offset: 0.9 },
          { transform: 'translateY(0) scale(1)' }
        ], { duration: 750, easing: 'cubic-bezier(.5,0,.9,.6)' }).finished;
      }).then(() => portal.animate([{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(0)', opacity: 0 }],
        { duration: 320, easing: 'ease-in', fill: 'forwards' }).finished)
        .then(() => portal.remove());
    });
  };
})();

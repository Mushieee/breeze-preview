/* =====================================================================
   Breeze Air Cooler Rental: page interactions. No libraries, no build step.
   Every feature is set up on its own (see the list at the bottom), so one
   failing feature never breaks the rest of the page.
   ===================================================================== */
(() => {
  'use strict';

  const root = document.documentElement;
  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const reduceMotion = () => motionQuery.matches;
  const hasIO = 'IntersectionObserver' in window;
  let heroPaused = false;

  /* ---------- Scroll reveal (runs first so content can never stay hidden) ---------- */
  function initReveal() {
    $$('[data-stagger]').forEach((group) => {
      $$('[data-reveal]', group).forEach((el, i) => {
        el.style.setProperty('--reveal-delay', `${Math.min(i, 6) * 90}ms`);
      });
    });
    const items = $$('[data-reveal]');
    if (!hasIO || reduceMotion()) {
      items.forEach((el) => el.classList.add('is-revealed'));
      return;
    }
    const observer = new IntersectionObserver((entries, obs) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-revealed');
        obs.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    items.forEach((el) => observer.observe(el));
  }

  /* ---------- Header shadow + reading progress bar ---------- */
  function initHeader() {
    const header = $('.site-header');
    const bar = $('.scroll-progress span');
    if (!header) return;
    let ticking = false;
    const update = () => {
      ticking = false;
      const y = window.scrollY;
      header.classList.toggle('is-scrolled', y > 8);
      if (bar) {
        const max = root.scrollHeight - window.innerHeight;
        bar.style.transform = `scaleX(${max > 0 ? Math.min(y / max, 1) : 0})`;
      }
    };
    const onScroll = () => {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    update();
  }

  /* ---------- Mobile menu ---------- */
  function initMenu() {
    const header = $('.site-header');
    const toggle = $('.nav-toggle');
    const menu = $('#mobile-menu');
    if (!toggle || !menu) return;
    const isOpen = () => toggle.getAttribute('aria-expanded') === 'true';
    const setOpen = (open) => {
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      menu.classList.toggle('is-open', open);
    };
    toggle.addEventListener('click', () => setOpen(!isOpen()));
    menu.addEventListener('click', (e) => { if (e.target.closest('a')) setOpen(false); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && isOpen()) { setOpen(false); toggle.focus(); }
    });
    document.addEventListener('click', (e) => {
      if (isOpen() && !header.contains(e.target)) setOpen(false);
    });
    window.matchMedia('(min-width: 1100px)').addEventListener('change', (e) => {
      if (e.matches) setOpen(false);
    });
  }

  /* ---------- Highlight the nav link of the section on screen ---------- */
  function initScrollSpy() {
    const links = $$('.nav__link');
    if (!hasIO || !links.length) return;
    const byId = new Map(links.map((a) => [a.getAttribute('href').slice(1), a]));
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        links.forEach((a) => { a.classList.remove('is-active'); a.removeAttribute('aria-current'); });
        const link = byId.get(entry.target.id);
        if (link) { link.classList.add('is-active'); link.setAttribute('aria-current', 'location'); }
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    $$('main section[id]').forEach((section) => spy.observe(section));
  }

  /* ---------- Pause hero animations when the hero is off screen ---------- */
  function initHeroPause() {
    const hero = $('.hero');
    if (!hero || !hasIO) return;
    new IntersectionObserver(([entry]) => {
      heroPaused = !entry.isIntersecting;
      hero.classList.toggle('is-paused', heroPaused);
    }).observe(hero);
  }

  /* ---------- Hero headline: rotating event word ---------- */
  function initRotator() {
    const rotator = $('.rotator');
    if (!rotator || reduceMotion()) return; // reduced motion keeps the static "event."
    const words = (rotator.dataset.words || '').split('|').filter(Boolean);
    if (words.length < 2) return;
    rotator.textContent = '';
    const spans = words.map((word) => {
      const span = document.createElement('span');
      span.className = 'rotator__word sticker';
      span.textContent = word;
      rotator.appendChild(span);
      return span;
    });
    let index = 0;
    spans[0].classList.add('is-active');
    window.setInterval(() => {
      if (document.hidden || heroPaused) return;
      const prev = spans[index];
      index = (index + 1) % spans.length;
      prev.classList.remove('is-active');
      prev.classList.add('is-leaving');
      spans[index].classList.remove('is-leaving');
      spans[index].classList.add('is-active');
      window.setTimeout(() => prev.classList.remove('is-leaving'), 700);
    }, 2600);
  }

  /* ---------- Events: accessible tabs (click, arrow keys, swipe) ---------- */
  function initEventTabs() {
    const tablist = $('.event-tabs');
    if (!tablist) return;
    const tabs = $$('[role="tab"]', tablist);
    const panels = tabs.map((tab) => document.getElementById(tab.getAttribute('aria-controls')));
    let current = Math.max(0, tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true'));

    const select = (index, { focus = false, animate = true } = {}) => {
      current = (index + tabs.length) % tabs.length;
      tabs.forEach((tab, i) => {
        const on = i === current;
        tab.setAttribute('aria-selected', String(on));
        tab.tabIndex = on ? 0 : -1;
        panels[i].hidden = !on;
        panels[i].classList.remove('is-entering');
      });
      const tab = tabs[current];
      const panel = panels[current];
      if (animate && !reduceMotion()) {
        void panel.offsetWidth; // restart the entrance animation
        panel.classList.add('is-entering');
      }
      if (focus) tab.focus({ preventScroll: true });
      // keep the active tab centred in the sideways-scrolling row (phones) without moving the page
      if (tablist.scrollWidth > tablist.clientWidth) {
        const left = tab.offsetLeft - (tablist.clientWidth - tab.offsetWidth) / 2;
        tablist.scrollTo({ left, behavior: reduceMotion() ? 'auto' : 'smooth' });
      }
    };

    tabs.forEach((tab, i) => {
      tab.addEventListener('click', () => select(i));
      tab.addEventListener('keydown', (e) => {
        const moves = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 };
        if (e.key in moves) {
          e.preventDefault();
          select(moves[e.key], { focus: true });
        }
      });
    });

    const area = $('.event-panels');
    if (area) {
      let startX = 0;
      let startY = 0;
      let tracking = false;
      area.addEventListener('touchstart', (e) => {
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
        tracking = true;
      }, { passive: true });
      area.addEventListener('touchend', (e) => {
        if (!tracking) return;
        tracking = false;
        const dx = e.changedTouches[0].clientX - startX;
        const dy = e.changedTouches[0].clientY - startY;
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) select(current + (dx < 0 ? 1 : -1));
      }, { passive: true });
    }

    select(current, { animate: false });
  }

  /* ---------- "Get a ... quote" buttons personalise the contact heading and email subject ---------- */
  function initQuoteLinks() {
    const label = $('[data-contact-event]');
    const mail = $('[data-mailto]');
    $$('[data-quote-event]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const eventName = btn.dataset.quoteEvent || 'event';
        if (label) {
          label.textContent = eventName;
          label.classList.remove('is-updated');
          void label.offsetWidth;
          label.classList.add('is-updated');
        }
        if (mail) {
          const subject = `Air cooler rental quote: ${eventName.charAt(0).toUpperCase()}${eventName.slice(1)}`;
          mail.href = `mailto:breezeaircoolerrental@gmail.com?subject=${encodeURIComponent(subject)}`;
        }
      });
    });
  }

  /* ---------- Gallery filter ---------- */
  function initGalleryFilter() {
    const chips = $$('.filter-chips .chip');
    const items = $$('.gallery__item');
    const status = $('#gallery-status');
    chips.forEach((chip) => {
      chip.addEventListener('click', () => {
        const filter = chip.dataset.filter;
        chips.forEach((c) => c.setAttribute('aria-pressed', String(c === chip)));
        let shown = 0;
        items.forEach((item) => {
          const match = filter === 'all' || (item.dataset.category || '').split(' ').includes(filter);
          item.classList.toggle('is-hidden', !match);
          item.classList.remove('is-showing');
          if (match) {
            shown += 1;
            if (!reduceMotion()) { void item.offsetWidth; item.classList.add('is-showing'); }
          }
        });
        if (status) status.textContent = `Showing ${shown} ${shown === 1 ? 'photo' : 'photos'}`;
      });
    });
  }

  /* ---------- Gallery lightbox (native <dialog>; without it, links simply open the image) ---------- */
  function initLightbox() {
    const dialog = $('.lightbox');
    if (!dialog || typeof dialog.showModal !== 'function') return;
    const img = $('.lightbox__img', dialog);
    const text = $('.lightbox__text', dialog);
    const count = $('.lightbox__count', dialog);
    let list = [];
    let index = 0;
    let opener = null;

    const show = (i) => {
      if (!list.length) return;
      index = (i + list.length) % list.length;
      const link = list[index];
      const thumb = $('img', link);
      img.src = link.getAttribute('href');
      img.alt = thumb ? thumb.alt : '';
      text.textContent = link.dataset.caption || img.alt;
      count.textContent = `${index + 1} / ${list.length}`;
      if (!reduceMotion()) {
        img.classList.remove('is-in');
        void img.offsetWidth;
        img.classList.add('is-in');
      }
    };

    document.addEventListener('click', (e) => {
      const link = e.target.closest('.gallery__link');
      if (!link || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; // let "open in new tab" work
      e.preventDefault();
      list = $$('.gallery__item:not(.is-hidden) .gallery__link');
      opener = link;
      show(Math.max(0, list.indexOf(link)));
      dialog.showModal();
      root.classList.add('is-locked');
    });

    $('.lightbox__close', dialog).addEventListener('click', () => dialog.close());
    $('.lightbox__nav--prev', dialog).addEventListener('click', () => show(index - 1));
    $('.lightbox__nav--next', dialog).addEventListener('click', () => show(index + 1));
    dialog.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') { e.preventDefault(); show(index - 1); }
      if (e.key === 'ArrowRight') { e.preventDefault(); show(index + 1); }
    });
    // click on the dark area around the photo closes it
    dialog.addEventListener('click', (e) => {
      const t = e.target;
      if (t === dialog || t.classList.contains('lightbox__inner') || t.classList.contains('lightbox__figure')) dialog.close();
    });
    dialog.addEventListener('close', () => {
      root.classList.remove('is-locked');
      if (opener) opener.focus({ preventScroll: true });
    });

    let sx = 0;
    let sy = 0;
    dialog.addEventListener('touchstart', (e) => {
      sx = e.touches[0].clientX;
      sy = e.touches[0].clientY;
    }, { passive: true });
    dialog.addEventListener('touchend', (e) => {
      const dx = e.changedTouches[0].clientX - sx;
      const dy = e.changedTouches[0].clientY - sy;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) show(index + (dx < 0 ? 1 : -1));
      else if (dy > 90 && dy > Math.abs(dx) * 1.5) dialog.close(); // swipe down to close
    }, { passive: true });
  }

  /* ---------- "Why Breeze" cards: soft light follows the pointer ---------- */
  function initSpotlight() {
    if (!window.matchMedia('(hover: hover)').matches) return;
    $$('.why-card').forEach((card) => {
      card.addEventListener('pointermove', (e) => {
        const r = card.getBoundingClientRect();
        card.style.setProperty('--mx', `${e.clientX - r.left}px`);
        card.style.setProperty('--my', `${e.clientY - r.top}px`);
      });
    });
  }

  /* ---------- Floating Call/Message buttons: shown after the hero, hidden near contact + footer ---------- */
  function initQuickContact() {
    const quick = $('.quick-contact');
    if (!quick || !hasIO) return;
    const watched = [$('.hero'), $('#contact'), $('.site-footer')].filter(Boolean);
    const onScreen = new Set();
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) onScreen.add(entry.target);
        else onScreen.delete(entry.target);
      });
      quick.classList.toggle('is-visible', onScreen.size === 0);
    });
    watched.forEach((el) => observer.observe(el));
  }

  /* ---------- Animated counters: ON HOLD. Runs only if [data-count] elements exist. ---------- */
  function initCounters() {
    const counters = $$('[data-count]');
    if (!counters.length) return;
    const run = (el) => {
      const target = Number(el.dataset.count);
      if (!Number.isFinite(target)) { el.textContent = el.dataset.count; return; } // placeholder stays visible
      if (reduceMotion()) { el.textContent = target.toLocaleString(); return; }
      const start = performance.now();
      const duration = 1600;
      const tick = (now) => {
        const p = Math.min((now - start) / duration, 1);
        el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3))).toLocaleString();
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    };
    if (!hasIO) { counters.forEach(run); return; }
    const observer = new IntersectionObserver((entries, obs) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        run(entry.target);
        obs.unobserve(entry.target);
      });
    }, { threshold: 0.6 });
    counters.forEach((el) => observer.observe(el));
  }

  /* ---------- Footer year ---------- */
  function initYear() {
    $$('[data-year]').forEach((el) => { el.textContent = String(new Date().getFullYear()); });
  }

  [
    initReveal, initHeader, initMenu, initScrollSpy, initHeroPause, initRotator,
    initEventTabs, initQuoteLinks, initGalleryFilter, initLightbox, initSpotlight,
    initQuickContact, initCounters, initYear,
  ].forEach((init) => {
    try { init(); } catch (err) { console.error(`[breeze] ${init.name} failed:`, err); }
  });
})();

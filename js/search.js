/* Small scripts for every page: the menu on phones, the Email button, and site search. */

/* Email button. On a computer a mailto: link looks dead to anyone who reads mail in the
 * browser, so it opens a few choices instead. Phones keep the plain mailto: link. */
(function () {
  'use strict';

  if (!window.HTMLDialogElement) return; // the plain mailto: link keeps working
  var links = document.querySelectorAll('.social a[href^="mailto:"], .connect a[href^="mailto:"]');
  if (!links.length) return;

  var address = links[0].getAttribute('href').slice(7);

  function el(tag, className, text) {
    var node = document.createElement(tag);
    node.className = className;
    node.textContent = text;
    return node;
  }

  var dialog = el('dialog', 'email-dialog', '');
  dialog.setAttribute('aria-labelledby', 'email-title');
  var title = el('p', 'email-title', 'Email me');
  title.id = 'email-title';
  var shown = el('p', 'email-address', address);
  var gmail = el('a', 'button', 'Write in Gmail');
  gmail.href = 'https://mail.google.com/mail/?view=cm&fs=1&to=' + encodeURIComponent(address);
  gmail.target = '_blank';
  gmail.rel = 'noopener noreferrer';
  var app = el('a', 'button button--secondary', 'Open mail app');
  app.href = 'mailto:' + address;
  var copy = el('button', 'button button--secondary', 'Copy address');
  copy.setAttribute('aria-live', 'polite');
  copy.type = 'button';
  var close = el('button', 'email-close', 'Close');
  close.type = 'button';
  [title, shown, gmail, app, copy, close].forEach(function (n) { dialog.appendChild(n); });
  document.body.appendChild(dialog);

  copy.addEventListener('click', function () {
    function select() { // clipboard not available: highlight the address instead
      var range = document.createRange();
      range.selectNodeContents(shown);
      var selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      copy.textContent = 'Press Ctrl+C to copy';
    }
    if (!navigator.clipboard) return select();
    navigator.clipboard.writeText(address).then(function () { copy.textContent = 'Copied'; }, select);
  });
  [gmail, app, close].forEach(function (n) {
    n.addEventListener('click', function () { dialog.close(); });
  });
  dialog.addEventListener('click', function (e) {
    if (e.target !== dialog) return;
    var r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
  });

  Array.prototype.forEach.call(links, function (link) {
    link.addEventListener('click', function (e) {
      if (window.matchMedia('(pointer: coarse)').matches || e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      copy.textContent = 'Copy address';
      dialog.showModal();
    });
  });
})();

/* Phone menu. The button only shows on narrow screens (see style.css). */
(function () {
  'use strict';

  var bar = document.querySelector('.site-header .bar');
  var nav = bar && bar.querySelector('.site-nav');
  if (!nav) return;

  var button = document.createElement('button');
  button.type = 'button';
  button.className = 'menu-toggle';
  button.setAttribute('aria-label', 'Menu');
  button.setAttribute('aria-expanded', 'false');
  if (!nav.id) nav.id = 'site-menu';
  button.setAttribute('aria-controls', nav.id);
  button.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M4 6h16M4 12h16M4 18h16"/></svg>';
  bar.insertBefore(button, bar.firstChild);
  bar.classList.add('has-menu');

  function set(open) {
    bar.classList.toggle('nav-open', open);
    button.setAttribute('aria-expanded', String(open));
  }

  button.addEventListener('click', function () { set(!bar.classList.contains('nav-open')); });
  nav.addEventListener('click', function (e) {
    if (e.target.closest('a')) set(false);
  });
  document.addEventListener('click', function (e) {
    if (!bar.contains(e.target) || e.target.closest('.search-open')) set(false);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && bar.classList.contains('nav-open')) { set(false); button.focus(); }
  });
  bar.addEventListener('focusout', function (event) {
    if (event.relatedTarget && !bar.contains(event.relatedTarget)) set(false);
  });
  window.addEventListener('pageshow', function () { set(false); }); // closed again after the Back button
})();

/* Site search: searches the text of this site's own pages.
 *
 * Nothing is sent anywhere. The first time the search box is opened, the browser
 * downloads the site's pages and searches them locally. There is no index to
 * maintain: whatever the pages say is what can be found.
 */
(function () {
  'use strict';

  var bar = document.querySelector('.site-header .bar');
  if (!bar || !window.HTMLDialogElement || !window.fetch) return; // no button if it cannot work

  // What counts as one search result on each page. "title" picks the bold first line.
  var PAGES = [
    { file: 'index.html', name: 'Home', items: '.home-main p, .facts > li', title: '.what' },
    { file: 'research.html', name: 'Research', items: '.entries > li', title: '.title' },
    { file: 'reading-list.html', name: 'Reading List', items: '.book', title: '.book-title' },
    { file: 'contact.html', name: 'Connect', items: '.connect > li, .panel', title: '.name, #meeting' },
    { file: 'cv.html', name: 'CV', items: '.page-head', title: 'h1' }
  ];
  var MAX_RESULTS = 30;

  function norm(s) {
    return s
      .normalize('NFKD')
      .replace(/[̀-ًͯ-ْ‌‍]/g, '') // Latin accents, Arabic vowel marks, joiners
      .toLowerCase()
      .replace(/[‘’']/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  // The plain text of a node, without hidden helper text. `skip` is an optional selector of parts to leave out too.
  function textOf(node, skip) {
    var copy = node.cloneNode(true);
    // the rating line and the "My comment" label are controls, not content; the comment text itself stays searchable
    copy.querySelectorAll('.visually-hidden, [aria-hidden="true"], .size, .book-rating, .book-comment > summary' + (skip ? ', ' + skip : '')).forEach(function (n) { n.remove(); });
    copy.querySelectorAll('img[alt]').forEach(function (n) {
      if (n.closest('.cover')) n.remove();
      else n.replaceWith(document.createTextNode(' ' + n.alt + ' '));
    });
    copy.querySelectorAll('br, p, div, li, span, h1, h2, h3, time').forEach(function (n) { n.after(document.createTextNode(' ')); });
    return copy.textContent.replace(/\s+/g, ' ').replace(/\s+([.,;:)])/g, '$1').trim();
  }

  function clip(s, n) {
    return s.length > n ? s.slice(0, n).replace(/\s+\S*$/, '') + '…' : s;
  }

  var index = null; // promise of [{page, n, title, text, key, titleKey}]

  function load() {
    if (index) return index;
    index = Promise.all(PAGES.map(function (page) {
      return fetch(page.file).then(function (r) {
        if (!r.ok) throw new Error(page.file + ': ' + r.status);
        return r.text();
      }).then(function (html) {
        var doc = new DOMParser().parseFromString(html, 'text/html');
        return Array.prototype.map.call(doc.querySelectorAll(page.items), function (el, n) {
          var text = textOf(el);
          var t = page.title && el.querySelector(page.title);
          var title = t ? textOf(t) : text;
          return { page: page, n: n, title: title, text: text, key: norm(page.name + ' ' + text), titleKey: t ? norm(title) : '' }; // untitled items (bio paragraphs) rank last
        });
      });
    })).then(function (lists) {
      return Array.prototype.concat.apply([], lists);
    });
    index.catch(function () { index = null; }); // let the next try download again
    return index;
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  var open = el('button', 'search-open');
  open.type = 'button';
  open.setAttribute('aria-label', 'Search this site');
  open.setAttribute('aria-haspopup', 'dialog');
  open.title = 'Search';
  open.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" focusable="false"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/></svg>';
  bar.appendChild(open);

  // Filter the books already on this page. Keep their DOM order and search result IDs stable.
  function setupBookFilter() {
    var box = document.querySelector('.book-filter');
    if (!box) return;
    var field = box.querySelector('input');
    var clear = box.querySelector('button');
    var message = document.querySelector('.book-status');
    var groups = Array.from(document.querySelectorAll('section[aria-labelledby^="read-"]'), function (section) {
      var id = section.getAttribute('aria-labelledby');
      var back = el('a', 'year-return', 'All years');
      back.href = '#top';
      section.querySelector('h2').after(back);
      var books = Array.from(section.querySelectorAll('.book'), function (card) {
        return { card: card, key: norm(textOf(card.querySelector('.meta'), '.book-comment')) }; // title and author only, not my comment
      });
      var link = document.querySelector('.year-jump a[href="#' + id + '"]');
      return {
        section: section, books: books, count: section.querySelector('.count'), id: id,
        link: link, label: link.querySelector('.year-count'), bar: link.querySelector('meter')
      };
    });
    box.hidden = false;

    function update() {
      var query = norm(field.value);
      var words = query.split(' ');
      var found = 0;
      clear.hidden = !field.value;
      groups.forEach(function (group) {
        var n = 0;
        group.books.forEach(function (book) {
          var match = words.every(function (word) { return book.key.includes(word); });
          book.card.hidden = !match;
          if (match) n++;
        });
        found += n;
        group.section.hidden = !n;
        group.count.textContent = n + (n === 1 ? ' book' : ' books');
        group.label.textContent = group.count.textContent;
        group.bar.value = n;
        if (n) {
          group.link.href = '#' + group.id;
          group.link.removeAttribute('aria-disabled');
        } else {
          group.link.removeAttribute('href');
          group.link.setAttribute('aria-disabled', 'true');
        }
      });
      // Show each reading period's share of the current results.
      groups.forEach(function (group) { group.bar.max = found || 1; });
      message.textContent = !query ? '' : !found ? 'No books match. Try another title or author.' :
        found === 1 ? '1 book found' : found + ' books found';
    }
    function reset() { field.value = ''; update(); }
    field.addEventListener('input', update);
    field.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && field.value) { event.preventDefault(); reset(); }
    });
    clear.addEventListener('click', function () { reset(); field.focus(); });
    window.addEventListener('pageshow', update);
    // A site search may point to a currently filtered-out item.
    return function (target) { if (target.closest('[hidden]')) reset(); };
  }
  var revealBook = setupBookFilter();


  var dialog = el('dialog', 'search-dialog');
  dialog.setAttribute('aria-label', 'Search this site');
  var top = el('div', 'search-bar');
  var input = el('input', 'search-input');
  input.type = 'search';
  input.placeholder = 'Search research, books, pages…';
  input.setAttribute('aria-label', 'Search this site');
  input.autocomplete = 'off';
  var close = el('button', 'search-close', 'Close');
  close.type = 'button';
  top.appendChild(input);
  top.appendChild(close);
  var status = el('p', 'search-status');
  status.setAttribute('role', 'status');
  var results = el('ul', 'search-results');
  dialog.appendChild(top);
  dialog.appendChild(status);
  dialog.appendChild(results);
  document.body.appendChild(dialog);

  var run = 0;

  function show() {
    var mine = ++run;
    var q = norm(input.value);
    results.textContent = '';
    if (!q) {
      status.textContent = 'Quick links';
      [
        ['Research', 'Publications', 'research.html#publications'],
        ['Reading List', 'Books by year', 'reading-list.html'],
        ['Connect', 'Schedule a meeting', 'contact.html#meeting'],
        ['CV', 'Curriculum vitae', 'cv.html']
      ].forEach(function (item) {
        var link = el('a');
        link.href = item[2];
        link.appendChild(el('span', 'where', item[0]));
        link.appendChild(el('span', 'what', item[1]));
        var li = el('li');
        li.appendChild(link);
        results.appendChild(li);
      });
      return;
    }
    status.textContent = 'Searching…';
    load().then(function (items) {
      if (mine !== run) return; // the query changed while the pages were loading
      var words = q.split(' ');
      var found = items.filter(function (it) {
        return words.every(function (w) { return it.key.indexOf(w) !== -1; });
      });
      found.forEach(function (it) {
        it.score = it.titleKey.indexOf(q) !== -1 ? 0 : words.every(function (w) { return it.titleKey.indexOf(w) !== -1; }) ? 1 : 2;
      });
      found.sort(function (a, b) { return a.score - b.score; });
      results.textContent = '';
      if (!found.length) { status.textContent = 'Nothing found for “' + input.value.trim() + '”.'; return; }
      status.textContent = found.length + (found.length === 1 ? ' result' : ' results') +
        (found.length > MAX_RESULTS ? ', showing the first ' + MAX_RESULTS : '');
      found.slice(0, MAX_RESULTS).forEach(function (it) {
        var a = el('a');
        a.href = it.page.file + '#find-' + it.n;
        a.appendChild(el('span', 'where', it.page.name));
        a.appendChild(el('span', 'what', clip(it.title, 140)));
        var rest = it.text === it.title ? '' : it.text.replace(it.title, ' ').replace(/\s+/g, ' ').trim();
        if (rest) a.appendChild(el('span', 'more', clip(rest, 140)));
        var li = el('li');
        li.appendChild(a);
        results.appendChild(li);
      });
    }, function () {
      if (mine !== run) return;
      status.textContent = 'Search could not load. Check your connection and try again.';
    });
  }

  open.addEventListener('click', function () {
    dialog.showModal();
    input.focus();
    input.select();
    show();
  });
  close.addEventListener('click', function () { dialog.close(); });
  input.addEventListener('input', show);
  dialog.addEventListener('click', function (e) {
    if (e.target === dialog) {
      var r = dialog.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
    } else if (e.target.closest('.search-results a')) {
      dialog.close();
      var link = e.target.closest('.search-results a');
      if (link.href === location.href) jump();
    }
  });
  dialog.addEventListener('keydown', function (e) {
    // a search field uses the first Escape to clear itself; close in one press instead
    if (e.key === 'Escape') { e.preventDefault(); dialog.close(); return; }
    if (e.key === 'Enter' && e.target === input && norm(input.value) && results.firstChild) {
      e.preventDefault();
      results.querySelector('a').click();
      return;
    }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    var links = Array.prototype.slice.call(results.querySelectorAll('a'));
    if (!links.length) return;
    var i = links.indexOf(document.activeElement) + (e.key === 'ArrowDown' ? 1 : -1);
    e.preventDefault();
    if (i < 0) input.focus();
    else links[Math.min(i, links.length - 1)].focus();
  });

  // Arriving from a result (page.html#find-12): scroll to that item and outline it.
  function jump() {
    var m = /^#find-(\d+)$/.exec(location.hash);
    if (!m) return;
    var file = location.pathname.split('/').pop() || 'index.html';
    if (file.indexOf('.') === -1) file += '.html';
    var page = PAGES.filter(function (p) { return p.file === file; })[0];
    var target = page && document.querySelectorAll(page.items)[Number(m[1])];
    if (!target) return;
    document.querySelectorAll('.search-hit').forEach(function (n) { n.classList.remove('search-hit'); });
    if (revealBook) revealBook(target);
    target.classList.add('search-hit');
    target.setAttribute('tabindex', '-1');
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: 'center' });
    setTimeout(function () { target.classList.remove('search-hit'); }, 4000);
  }
  window.addEventListener('hashchange', jump);
  if (document.readyState === 'complete') jump();
  else window.addEventListener('load', jump);
})();

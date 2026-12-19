/* Reading List: tap a book to read my comment and rating. The book's cover turns like a page and a page-turning
 * sound plays (it can be switched off in the box; the choice is remembered on this device).
 *
 * Every book with a comment carries it in the page as a <details> block, so it still reads without JavaScript.
 * This script swaps that block for a button and shows the comment in a dialog.
 */
(function () {
  'use strict';

  var cards = Array.prototype.slice.call(document.querySelectorAll('.book.has-comment'));
  if (!cards.length || !window.HTMLDialogElement || !window.WeakMap) return;

  var reduced = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  var comments = new WeakMap();

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }
  function add(parent, children) {
    children.forEach(function (child) { parent.appendChild(child); });
    return parent;
  }

  // 1. Swap each comment block for a button.
  cards.forEach(function (card) {
    var block = card.querySelector('.book-comment');
    var paragraph = block && block.querySelector('p');
    if (!paragraph) return;
    comments.set(card, paragraph.textContent);
    var button = el('button', 'comment-open', 'Read my comment');
    button.type = 'button';
    button.setAttribute('aria-haspopup', 'dialog');
    block.replaceWith(button);
  });

  // 2. The sound. Nothing is stored unless the visitor switches it off or on again.
  var audio = new Audio('audio/page-turn.mp3');
  audio.preload = 'auto';
  function soundOn() {
    try { return localStorage.getItem('page-sound') !== 'off'; } catch (e) { return true; }
  }
  function turnSound() {
    if (!soundOn()) return;
    try {
      audio.currentTime = 0;
      var played = audio.play();
      if (played && played.catch) played.catch(function () {}); // the browser may refuse; the page works without it
    } catch (e) { /* no sound */ }
  }

  // 3. The box: a page with the comment, and the cover lying on top of it until it turns away.
  var dialog = el('dialog', 'book-dialog');
  var stage = el('div', 'book-stage');
  var sheet = el('div', 'book-sheet');
  var thumb = el('div', 'sheet-cover');
  var meta = el('div', 'sheet-meta');
  var body = el('div', 'sheet-body');
  var text = el('p', 'sheet-comment');
  var sound = el('button', 'sound-toggle');
  sound.type = 'button';
  var close = el('button', 'sheet-close', 'Close');
  close.type = 'button';
  var leaf = el('div', 'leaf');
  leaf.setAttribute('aria-hidden', 'true');
  var front = el('div', 'leaf-face leaf-front');
  var back = el('div', 'leaf-face leaf-back');

  // a long comment scrolls inside the page on a small screen; this lets keyboard users reach it
  body.tabIndex = 0;
  body.setAttribute('role', 'region');
  body.setAttribute('aria-label', 'My comment');
  add(body, [el('p', 'sheet-label', 'My comment'), text]);
  add(sheet, [add(el('div', 'sheet-head'), [thumb, meta]), body, add(el('div', 'sheet-foot'), [sound, close])]);
  add(leaf, [front, back]);
  add(stage, [sheet, leaf]);
  dialog.appendChild(stage);
  document.body.appendChild(dialog);

  function paintSound() { sound.textContent = 'Page sound: ' + (soundOn() ? 'on' : 'off'); }
  paintSound();
  sound.addEventListener('click', function () {
    var on = !soundOn();
    try { localStorage.setItem('page-sound', on ? 'on' : 'off'); } catch (e) { /* not stored */ }
    paintSound();
    if (on) turnSound();
  });

  var state = 'closed'; // closed, opening, open, closing
  var origin = null;    // the button to return to
  var skip = null;      // finishes the animation that is running

  // Runs `next` when the named animation on `node` ends, or after a fallback delay. Returns a function that runs it now.
  function afterTurn(node, name, next) {
    var finished = false;
    var timer = setTimeout(finish, 1200);
    function finish() {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      node.removeEventListener('animationend', onEnd);
      next();
    }
    function onEnd(e) { if (e.target === node && e.animationName === name) finish(); }
    node.addEventListener('animationend', onEnd);
    return finish;
  }

  function copyImage(img, alt) {
    var copy = img.cloneNode();
    copy.removeAttribute('loading');
    copy.alt = alt;
    return copy;
  }

  function fill(card) {
    var source = card.querySelector('.meta');
    meta.textContent = '';
    ['.book-title', '.book-sub', '.book-en', '.book-author', '.book-year', '.book-rating'].forEach(function (selector) {
      var node = source.querySelector(selector);
      if (node) meta.appendChild(node.cloneNode(true));
    });
    var title = meta.querySelector('.book-title');
    title.id = 'sheet-title';
    dialog.setAttribute('aria-labelledby', 'sheet-title');
    var img = card.querySelector('.cover img');
    thumb.textContent = '';
    front.textContent = '';
    thumb.hidden = !img;
    if (img) {
      thumb.appendChild(copyImage(img, img.alt));
      front.appendChild(copyImage(img, ''));
    } else {
      front.appendChild(el('p', 'leaf-title', title.textContent));
    }
    text.textContent = comments.get(card);
    body.scrollTop = 0;
  }

  function opened() {
    state = 'open';
    skip = null;
    dialog.classList.remove('is-opening');
  }

  function open(card, trigger) {
    if (state !== 'closed') return;
    fill(card);
    origin = trigger;
    state = 'opening';
    var turns = !reduced.matches;
    dialog.classList.remove('is-closing');
    dialog.classList.toggle('is-opening', turns);
    dialog.showModal();
    close.focus({ preventScroll: true });
    turnSound();
    if (turns) skip = afterTurn(leaf, 'leaf-open', opened);
    else opened();
  }

  function shut() {
    if (state === 'closed' || state === 'closing') return;
    if (state === 'opening' && skip) skip();
    if (reduced.matches) { dialog.close(); return; }
    state = 'closing';
    dialog.classList.add('is-closing');
    turnSound();
    skip = afterTurn(leaf, 'leaf-close', function () { dialog.close(); });
  }

  dialog.addEventListener('cancel', function (e) { e.preventDefault(); shut(); }); // Escape
  dialog.addEventListener('close', function () {
    state = 'closed';
    skip = null;
    dialog.classList.remove('is-opening', 'is-closing');
    if (origin && document.contains(origin)) origin.focus({ preventScroll: true });
    origin = null;
  });
  close.addEventListener('click', shut);
  dialog.addEventListener('click', function (e) {
    if (e.target !== dialog) return;
    var r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) shut();
  });

  // Tapping anywhere on a book with a comment opens it (the button does the same for the keyboard).
  document.addEventListener('click', function (e) {
    var card = e.target.closest && e.target.closest('.book.has-comment');
    if (!card || !comments.has(card) || e.target.closest('a')) return;
    var button = card.querySelector('.comment-open');
    var selection = window.getSelection && window.getSelection();
    if (selection && selection.type === 'Range' && !(button && button.contains(e.target))) return; // selecting text, not tapping
    open(card, button);
  });
})();

/* Reading List: tap a book to read my comment and rating in a simple pop-up.
 *
 * Every book with a comment carries it in the page as a <details> block, so it still reads without JavaScript.
 * This script swaps that block for a button and shows the comment in a dialog.
 */
(function () {
  'use strict';

  var cards = Array.prototype.slice.call(document.querySelectorAll('.book.has-comment'));
  if (!cards.length || !window.HTMLDialogElement || !window.WeakMap) return;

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

  // 2. The pop-up: the book's details and my comment, one box that is filled in for whichever book is tapped.
  var dialog = el('dialog', 'book-dialog');
  var sheet = el('div', 'book-sheet');
  var thumb = el('div', 'sheet-cover');
  var meta = el('div', 'sheet-meta');
  var body = el('div', 'sheet-body');
  var text = el('p', 'sheet-comment');
  var close = el('button', 'sheet-close', 'Close');
  close.type = 'button';

  // a long comment scrolls inside the box on a small screen; this lets keyboard users reach it
  body.tabIndex = 0;
  body.setAttribute('role', 'region');
  body.setAttribute('aria-label', 'My comment');
  add(body, [el('p', 'sheet-label', 'My comment'), text]);
  add(sheet, [add(el('div', 'sheet-head'), [thumb, meta]), body, add(el('div', 'sheet-foot'), [close])]);
  dialog.appendChild(sheet);
  document.body.appendChild(dialog);

  var origin = null; // the button to return to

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
    thumb.hidden = !img;
    if (img) {
      var copy = img.cloneNode();
      copy.removeAttribute('loading');
      thumb.appendChild(copy);
    }
    text.textContent = comments.get(card);
    body.scrollTop = 0;
  }

  function open(card, trigger) {
    if (dialog.open) return;
    fill(card);
    origin = trigger;
    dialog.showModal();
    close.focus({ preventScroll: true });
  }

  // Escape closes the dialog by itself; Close and a tap outside the box do the same.
  dialog.addEventListener('close', function () {
    if (origin && document.contains(origin)) origin.focus({ preventScroll: true });
    origin = null;
  });
  close.addEventListener('click', function () { dialog.close(); });
  dialog.addEventListener('click', function (e) {
    if (e.target !== dialog) return;
    var r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
  });

  // Tapping the card opens the comment. The button also supports keyboard users.
  document.addEventListener('click', function (e) {
    var card = e.target.closest && e.target.closest('.book.has-comment');
    // Let readers select the Arabic title with a double click or long press.
    if (!card || !comments.has(card) || e.target.closest('a, .book-title [lang="ar"]')) return;
    var button = card.querySelector('.comment-open');
    var selection = window.getSelection && window.getSelection();
    if (selection && selection.type === 'Range' && !(button && button.contains(e.target))) return; // selecting text, not tapping
    open(card, button);
  });
})();

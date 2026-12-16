/* Booking widget for contact.html.
 *
 * Reads data-booking-url from #booking. If it is a real Google Calendar
 * appointment-schedule link, the fallback email link is replaced by an
 * "Open booking page" button and (for embeddable links) a button that loads
 * the booking calendar into the page on request. Nothing from Google is
 * loaded until the visitor asks for it.
 *
 * If the attribute still holds the placeholder text (or anything that is not
 * a Google Calendar booking link) the placeholder stays, so the page never
 * claims that booking works when it does not.
 */
(function () {
  'use strict';

  var box = document.getElementById('booking');
  var placeholder = document.getElementById('booking-placeholder');
  if (!box || !placeholder) return;

  var raw = (box.getAttribute('data-booking-url') || '').trim();
  var url;
  try {
    url = new URL(raw);
  } catch (e) {
    return; // still the placeholder text: keep the placeholder box
  }

  var embeddable =
    url.protocol === 'https:' &&
    url.hostname === 'calendar.google.com' &&
    url.pathname.indexOf('/calendar/appointments/') === 0;
  var shortLink = url.protocol === 'https:' && url.hostname === 'calendar.app.google';
  if (!embeddable && !shortLink) return; // not a Google Calendar booking link

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  var wrap = el('div');

  var row = el('div', 'button-row');
  var open = el('a', 'button', 'Open booking page');
  open.href = url.href;
  open.target = '_blank';
  open.rel = 'noopener noreferrer';
  row.appendChild(open);

  var frameBox = null;
  if (embeddable) {
    var toggle = el('button', 'button button--secondary', 'Show calendar');
    toggle.type = 'button';
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-controls', 'booking-frame');
    row.appendChild(toggle);

    frameBox = el('div', 'booking-frame');
    frameBox.id = 'booking-frame';
    frameBox.hidden = true;

    toggle.addEventListener('click', function () {
      var show = frameBox.hidden;
      if (show && !frameBox.firstChild) {
        var embedUrl = new URL(url.href);
        embedUrl.searchParams.set('gv', 'true');
        var frame = document.createElement('iframe');
        frame.src = embedUrl.href;
        frame.title = 'Book a meeting with Mohammed Rashiqe (Google Calendar booking page)';
        frame.loading = 'lazy';
        frame.referrerPolicy = 'strict-origin-when-cross-origin';
        frameBox.appendChild(frame);
      }
      frameBox.hidden = !show;
      if (show) frameBox.scrollIntoView({ block: 'nearest' });
      else toggle.scrollIntoView({ block: 'nearest' });
      toggle.setAttribute('aria-expanded', String(show));
      toggle.textContent = show ? 'Hide calendar' : 'Show calendar';
    });
  }

  wrap.appendChild(row);
  if (embeddable) {
    wrap.appendChild(
      el(
        'p',
        'note',
        'Opening the calendar loads content from Google, which may set cookies. This site sets none.'
      )
    );
    wrap.appendChild(frameBox);
  }

  placeholder.replaceWith(wrap);
})();

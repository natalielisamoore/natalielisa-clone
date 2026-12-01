/* ════════════════════════════════════════════════
   Capsule World — clickable prototype
   Works from the closet you already own: upload photos,
   tag each piece, get a capsule suggested from them.
   Plain JS, no dependencies. Nothing leaves the browser.
   ════════════════════════════════════════════════ */
(function () {
  'use strict';

  /* ── DATA ──────────────────────────────────────── */

  // category drives the outfit maths: tops x bottoms x (1 + layers)
  var CAP_LIMIT = { top: 4, bottom: 3, layer: 1 };   // the shape of a suggested capsule
  var CATS = ['top', 'bottom', 'layer'];
  var CAT_LABEL = { top: 'Top', bottom: 'Bottom', layer: 'Layer' };

  // a worked example: pieces cut from a real closet photo, as if uploaded and tagged
  var DEMO = [
    { img:'demo/white-shirt.jpg',   name:'White shirt',     cat:'top'    },
    { img:'demo/denim-shirt.jpg',   name:'Chambray shirt',  cat:'top'    },
    { img:'demo/pink-shirt.jpg',    name:'Pink shirt',      cat:'top'    },
    { img:'demo/red-shirt.jpg',     name:'Red overshirt',   cat:'top'    },
    { img:'demo/yellow-tee.jpg',    name:'Yellow tee',      cat:'top'    },
    { img:'demo/cream-fleece.jpg',  name:'Cream fleece',    cat:'layer'  },
    { img:'demo/black-jean.jpg',    name:'Black jean',      cat:'bottom' },
    { img:'demo/light-denim.jpg',   name:'Light-wash jean', cat:'bottom' },
    { img:'demo/cream-trouser.jpg', name:'Cream trouser',   cat:'bottom' },
    { img:'demo/sage-trouser.jpg',  name:'Sage trouser',    cat:'bottom' },
    { img:'demo/print-trouser.jpg', name:'Print trouser'                 }
  ];

  // a hypothetical winter closet, already made into a capsule
  var WINTER = [
    { name:'Cream cable knit',       cat:'top'    },
    { name:'Grey merino turtleneck', cat:'top'    },
    { name:'Black long-sleeve tee',  cat:'top'    },
    { name:'Striped Breton top',     cat:'top'    },
    { name:'Dark wool trouser',      cat:'bottom' },
    { name:'Black straight jean',    cat:'bottom' },
    { name:'Brown corduroy skirt',   cat:'bottom' },
    { name:'Camel wool coat',        cat:'layer'  },
    { name:'Charcoal cardigan',      cat:'layer'  }
  ];

  var LOOK_TITLES = ['Monday, early', 'Long lunch', 'Out after work', 'Saturday, slow'];

  /* ── STATE ─────────────────────────────────────── */

  var state = {
    screen: 'closet',
    detailId: null,
    closet: [],      // { id, name, cat|null, img|null }
    capsule: {},     // id -> true
    capTitle: null   // a named capsule, e.g. the winter example
  };

  var nextId = 1;
  var stack = [];      // real back history
  var lastScreen = null;

  /* ── HELPERS ───────────────────────────────────── */

  function byId(id) {
    for (var i = 0; i < state.closet.length; i++) if (state.closet[i].id === id) return state.closet[i];
    return null;
  }
  function capIds()    { return state.closet.filter(function (p) { return state.capsule[p.id]; }).map(function (p) { return p.id; }); }
  function inCap(id)   { return !!state.capsule[id]; }
  function tagged()    { return state.closet.filter(function (p) { return p.cat; }); }
  function untagged()  { return state.closet.filter(function (p) { return !p.cat; }); }
  function ofCat(list, cat) { return list.filter(function (p) { return p.cat === cat; }); }
  function esc(s)      { return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }

  // uploaded photos have no name, so call them "Top 2", "Bottom 1" and so on
  function nameOf(p) {
    if (p.name) return p.name;
    if (!p.cat) return 'New piece';
    var same = ofCat(state.closet, p.cat);
    return CAT_LABEL[p.cat] + ' ' + (same.indexOf(p) + 1);
  }

  // tops x bottoms x (1 + layers); zero if a whole half is missing
  function outfitsFor(ids) {
    var t = 0, b = 0, l = 0;
    ids.forEach(function (id) {
      var p = byId(id); if (!p || !p.cat) return;
      if (p.cat === 'top') t++; else if (p.cat === 'bottom') b++; else l++;
    });
    return t * b * (1 + l);
  }

  function canSuggest() {
    var t = tagged();
    return ofCat(t, 'top').length > 0 && ofCat(t, 'bottom').length > 0;
  }

  // the suggestion: up to four tops, three bottoms and one layer from the closet
  function suggest() {
    state.capsule = {};
    state.capTitle = null;
    var t = tagged();
    CATS.forEach(function (cat) {
      ofCat(t, cat).slice(0, CAP_LIMIT[cat]).forEach(function (p) { state.capsule[p.id] = true; });
    });
  }

  // which closet piece, added next, moves the outfit count most
  function nextBestAdd(ids) {
    var best = null;
    tagged().forEach(function (p) {
      if (ids.indexOf(p.id) !== -1) return;
      var n = outfitsFor(ids.concat([p.id]));
      if (!best || n > best.outfits) best = { cat: p.cat, outfits: n };
    });
    if (!best) return null;
    return { cat: best.cat, outfits: best.outfits, gain: best.outfits - outfitsFor(ids) };
  }

  function nudgeText() {
    var ids = capIds();
    if (!ids.length) return 'Nothing picked yet. A top and a bottom is all it takes to start.';
    var next = nextBestAdd(ids);
    if (!next) return 'Everything in your closet is in.';
    if (next.gain <= 0) return 'Every piece you add now works with what you already have.';
    var cur = outfitsFor(ids);
    var what = 'a ' + CAT_LABEL[next.cat].toLowerCase() + ' from your closet';
    if (cur === 0) return 'Add ' + what + ' and this starts working: ' + plural(next.outfits, 'outfit', 'outfits') + '.';
    return 'Add ' + what + ' and this jumps to ' + plural(next.outfits, 'outfit', 'outfits') + '.';
  }

  // simple looks from the capsule: walk tops and bottoms together, layer every other one
  function looks() {
    var ps = capIds().map(byId);
    var tops = ofCat(ps, 'top'), bottoms = ofCat(ps, 'bottom'), layers = ofCat(ps, 'layer');
    if (!tops.length || !bottoms.length) return [];
    var n = Math.min(LOOK_TITLES.length, outfitsFor(capIds()));
    var out = [];
    for (var i = 0; i < n; i++) {
      var set = [tops[i % tops.length], bottoms[i % bottoms.length]];
      if (layers.length && i % 2 === 0) set.push(layers[(i / 2) % layers.length]);
      out.push({ title: LOOK_TITLES[i], pieces: set });
    }
    return out;
  }

  /* ── REUSABLE COMPONENTS ───────────────────────── */

  var UPLOAD_ICO = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/><path d="M12 15V4"/><path d="M7.5 8.5 12 4l4.5 4.5"/></svg>';

  function Placeholder(piece, variant) {
    var cls = 'ph' + (variant ? ' ph--' + variant : '');
    if (piece.img) {
      return '<div class="' + cls + ' ph--photo"><img src="' + piece.img + '" alt=""></div>';
    }
    var art = {
      top:    '<svg viewBox="0 0 60 70" aria-hidden="true"><path d="M20 6 L8 14 L13 25 L17 22 L17 64 L43 64 L43 22 L47 25 L52 14 L40 6 L30 12 Z" fill="none" stroke="#000" stroke-width="2.5" stroke-linejoin="round"/></svg>',
      bottom: '<svg viewBox="0 0 60 70" aria-hidden="true"><path d="M15 6 L45 6 L47 64 L34 64 L30 30 L26 64 L13 64 Z" fill="none" stroke="#000" stroke-width="2.5" stroke-linejoin="round"/></svg>',
      layer:  '<svg viewBox="0 0 60 70" aria-hidden="true"><path d="M20 6 L7 15 L12 30 L16 27 L16 64 L44 64 L44 27 L48 30 L53 15 L40 6 Z M30 12 L24 64 M30 12 L36 64" fill="none" stroke="#000" stroke-width="2.5" stroke-linejoin="round"/></svg>'
    }[piece.cat] || '<svg viewBox="0 0 60 70" aria-hidden="true"><path d="M30 14 a5 5 0 1 1 5 -5 M30 14 v6 L6 44 h48 L30 20" fill="none" stroke="#000" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/></svg>';
    return '<div class="' + cls + ' ph--' + (piece.cat || 'none') + '">' +
             art +
             (variant === 'mini' ? '' : '<span class="ph-tag">Image</span>') +
           '</div>';
  }

  // card for the capsule screen and "works with"
  function PieceCard(piece) {
    return '<button class="piece" data-open="' + piece.id + '" aria-label="' + esc(nameOf(piece)) + ', open details">' +
             Placeholder(piece) +
             '<span class="piece-body">' +
               '<span class="piece-cat">' + (piece.cat || 'needs a tag') + '</span>' +
               '<span class="piece-name">' + esc(nameOf(piece)) + '</span>' +
             '</span>' +
           '</button>';
  }

  // tag buttons: the app cannot see the photo, so the person says what it is
  function CatPicker(piece) {
    return '<div class="cats" role="group" aria-label="What is ' + esc(nameOf(piece)) + '?">' +
      CATS.map(function (c) {
        var on = piece.cat === c;
        return '<button class="cat" data-cat="' + c + '" data-for="' + piece.id + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + CAT_LABEL[c] + '</button>';
      }).join('') + '</div>';
  }

  // closet card: photo, tag buttons, remove
  function ClosetCard(piece) {
    return '<div class="closet-card' + (piece.cat ? '' : ' closet-card--todo') + '">' +
             '<button class="thumb thumb--fill" data-open="' + piece.id + '" aria-label="' + esc(nameOf(piece)) + ', open details">' + Placeholder(piece) + '</button>' +
             '<div class="closet-body">' +
               '<span class="piece-name">' + esc(nameOf(piece)) + '</span>' +
               CatPicker(piece) +
             '</div>' +
           '</div>';
  }

  // thumbnail: lookbook strips and capsule rows
  function PieceThumb(piece) {
    return '<button class="thumb" data-open="' + piece.id + '" aria-label="' + esc(nameOf(piece)) + ', open details">' +
             Placeholder(piece, 'mini') +
           '</button>';
  }

  function UploadTile() {
    return '<button class="upload-tile" data-act="upload">' +
             UPLOAD_ICO +
             '<span class="upload-title">Add photos of your closet</span>' +
             '<span class="small muted">One piece per photo. Take them now or pick from your camera roll.</span>' +
           '</button>';
  }

  function PrimaryButton(label, action, kind, attrs) {
    return '<button class="btn btn--' + (kind || 'primary') + '" data-act="' + action + '"' + (attrs || '') + '>' + label + '</button>';
  }

  function OutfitBadge(count, quiet) {
    return '<span class="badge' + (quiet ? ' badge--quiet' : '') + '">' +
             '<span class="n">' + count + '</span> ' + (count === 1 ? 'outfit' : 'outfits') +
           '</span>';
  }

  function BottomNav() {
    var tabs = [
      { key:'closet',   label:'Closet',   ico: UPLOAD_ICO },
      { key:'capsule',  label:'Capsule',  ico:'<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="1.7" aria-hidden="true"><rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V5a4 4 0 0 1 8 0v2"/></svg>' },
      { key:'lookbook', label:'Lookbook', ico:'<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="1.7" aria-hidden="true"><path d="M4 4h7v16H4z"/><path d="M13 4h7v16h-7z"/></svg>' }
    ];
    var n = state.closet.length;
    return '<nav class="bottomnav" aria-label="Main">' + tabs.map(function (t) {
      var current = (state.screen === t.key) ||
                    (t.key === 'capsule' && state.screen === 'build') ||
                    (t.key === 'closet' && state.screen === 'detail');
      var count = t.key === 'closet' ? n : 0;
      return '<button data-nav="' + t.key + '"' + (current ? ' aria-current="page"' : '') + '>' +
               t.ico + t.label +
               (count ? '<span class="count" aria-label="' + count + ' pieces">' + count + '</span>' : '') +
             '</button>';
    }).join('') + '</nav>';
  }

  /* ── SCREENS ───────────────────────────────────── */

  function screenCloset() {
    var all = state.closet, todo = untagged();
    if (!all.length) {
      return '<div class="screen-pad">' +
        '<p class="eyebrow">Start with what you own</p>' +
        '<h2 class="h-screen">Your closet</h2>' +
        '<p class="small muted" style="margin-bottom:18px">Photograph the pieces you already have. We suggest a capsule from them, and show you every outfit it makes.</p>' +
        UploadTile() +
        '<div style="margin-top:18px">' + PrimaryButton('Try it with a sample closet', 'sample', 'ghost') + PrimaryButton('See a winter capsule', 'winter', 'ghost') + '</div>' +
        '</div>';
    }
    return '<div class="screen-pad">' +
      '<p class="eyebrow">Your closet</p>' +
      '<h2 class="h-screen">' + plural(all.length, 'piece', 'pieces') + '</h2>' +
      (todo.length
        ? '<p class="small" style="margin-bottom:14px"><b>Tag ' + plural(todo.length, 'piece', 'pieces') + '</b> as a top, bottom or layer so it can go in a capsule.</p>'
        : '<p class="small muted" style="margin-bottom:14px">Everything is tagged.</p>') +
      UploadTile() +
      '<div class="grid" style="margin:18px 0">' + all.map(ClosetCard).join('') + '</div>' +
      PrimaryButton('Suggest my capsule', 'suggest', 'primary', canSuggest() ? '' : ' disabled') +
      (canSuggest() ? '' : '<p class="small muted" style="margin-top:8px;text-align:center">Tag at least one top and one bottom to get a suggestion.</p>') +
      '</div>';
  }

  function screenCapsule() {
    var ids = capIds();
    if (!ids.length) {
      return '<div class="screen-pad"><p class="eyebrow">Capsule</p>' +
        '<div class="empty"><p class="h-sec">No capsule yet</p>' +
        '<p class="small muted">Add photos of your closet and tag each piece. Your capsule is suggested from those.</p>' +
        PrimaryButton(state.closet.length ? 'Back to your closet' : 'Add photos of your closet', state.closet.length ? 'go:closet' : 'upload', 'primary') +
        '</div></div>';
    }
    var ps = ids.map(byId), n = outfitsFor(ids);
    var t = ofCat(ps, 'top').length, b = ofCat(ps, 'bottom').length, l = ofCat(ps, 'layer').length;
    return '<div class="screen-pad">' +
      '<p class="eyebrow">' + (state.capTitle ? 'Example closet' : 'From your closet') + '</p>' +
      '<h2 class="h-screen">' + esc(state.capTitle || 'Your capsule') + '</h2>' +
      '<p>These ' + ids.length + ' pieces make <b>' + plural(n, 'outfit', 'outfits') + '</b>.</p>' +
      '<p style="margin-bottom:14px">' + OutfitBadge(n) + '</p>' +
      '<div class="grid" style="margin:22px 0">' + ps.map(PieceCard).join('') + '</div>' +
      PrimaryButton('See the lookbook', 'go:lookbook', 'primary') +
      PrimaryButton('Edit your capsule', 'go:build', 'secondary') +
      PrimaryButton('Add more photos', 'upload', 'ghost') +
      '<hr class="rule">' +
      '<div class="note"><b>How it works.</b> ' +
        plural(t, 'top', 'tops') + ', ' + plural(b, 'bottom', 'bottoms') +
        (l ? ' and ' + plural(l, 'layer', 'layers') : '') + '. ' +
        'Every top goes with every bottom' + (l ? ', with or without a layer' : '') +
        ', which is where the ' + n + ' comes from.</div>' +
      '</div>';
  }

  function screenLookbook() {
    var ls = looks();
    if (!ls.length) {
      return '<div class="screen-pad"><p class="eyebrow">Lookbook</p>' +
        '<div class="empty"><p class="h-sec">Nothing to style yet</p>' +
        '<p class="small muted">Your lookbook fills in once you have a capsule with at least one top and one bottom.</p>' +
        PrimaryButton('Go to your closet', 'go:closet', 'primary') + '</div></div>';
    }
    return '<div class="screen-pad">' +
      '<p class="eyebrow">Lookbook</p>' +
      '<h2 class="h-screen">' + plural(outfitsFor(capIds()), 'way', 'ways') + ' to wear it</h2>' +
      '<p class="small muted" style="margin-bottom:18px">' + (ls.length === 1 ? 'One' : ls.length === 2 ? 'Two' : ls.length === 3 ? 'Three' : 'Four') +
        ' of them, styled from your closet. Tap any piece to see it on its own.</p>' +
      ls.map(function (look) {
        return '<article class="look">' +
          '<h3>' + esc(look.title) + '</h3>' +
          '<div class="look-strip">' + look.pieces.map(PieceThumb).join('') + '</div>' +
          '<p class="small" style="margin:0">' + look.pieces.map(function (p) { return esc(nameOf(p)); }).join(' · ') + '</p>' +
        '</article>';
      }).join('') +
      PrimaryButton('Edit your capsule', 'go:build', 'secondary') +
      '</div>';
  }

  function screenBuild() {
    var ids = capIds();
    var pool = tagged();
    return '<div class="screen-pad" style="padding-bottom:12px">' +
        '<p class="eyebrow">Edit your capsule</p>' +
        '<h2 class="h-screen">What goes in</h2>' +
        '<p class="small muted" style="margin-bottom:6px">Everything here is from your closet. The outfit count updates as you go.</p>' +
        pool.map(function (p) {
          var on = inCap(p.id);
          return '<div class="toggle-row">' +
            PieceThumb(p) +
            '<div class="meta">' +
              '<div class="nm">' + esc(nameOf(p)) + '</div>' +
              '<div class="sub">' + p.cat + (on ? ' · <span style="font-weight:500">In capsule</span>' : '') + '</div>' +
            '</div>' +
            '<button class="toggle-btn" data-toggle="' + p.id + '" aria-pressed="' + (on ? 'true' : 'false') +
              '" aria-label="' + (on ? 'Take out ' : 'Put in ') + esc(nameOf(p)) + '">' +
              (on ? 'Take out &minus;' : 'Put in +') + '</button>' +
          '</div>';
        }).join('') +
        (untagged().length ? '<p class="small muted" style="margin-top:12px">' + plural(untagged().length, 'piece is', 'pieces are') +
          ' not tagged yet, so ' + (untagged().length === 1 ? 'it is' : 'they are') + ' not listed here.</p>' : '') +
      '</div>' +
      '<div class="stickybar">' +
        '<p class="nudge">' + nudgeText() + '</p>' +
        '<div class="line">' +
          '<div class="stat"><b>' + ids.length + ' of ' + pool.length + '</b>pieces in</div>' +
          '<div class="stat" style="text-align:right">' + OutfitBadge(outfitsFor(ids)) + '</div>' +
        '</div>' +
        PrimaryButton('See the lookbook', 'go:lookbook', 'primary', outfitsFor(ids) ? '' : ' disabled') +
      '</div>';
  }

  function screenDetail() {
    var p = byId(state.detailId);
    if (!p) return screenCloset();
    var on = inCap(p.id);
    var mates = capIds().map(byId).filter(function (x) { return x.cat && x.cat !== p.cat; }).slice(0, 2);
    return '<div class="screen-pad">' +
      Placeholder(p, 'lg') +
      '<p class="eyebrow" style="margin-top:18px">' + (p.cat || 'Needs a tag') + (on ? ' · in your capsule' : '') + '</p>' +
      '<h2 class="h-screen">' + esc(nameOf(p)) + '</h2>' +
      '<p class="h-sec">What is it?</p>' +
      CatPicker(p) +
      '<div style="margin-top:18px">' +
        (p.cat ? PrimaryButton(on ? 'Take out of capsule' : 'Put in capsule', 'capsule', on ? 'secondary' : 'primary') : '') +
        PrimaryButton('Remove from closet', 'remove', 'ghost') +
      '</div>' +
      (p.cat && mates.length ? '<hr class="rule"><p class="h-sec">Works with</p>' +
        '<div class="grid">' + mates.map(PieceCard).join('') + '</div>' : '') +
      '</div>';
  }

  /* ── SHELL + RENDER ────────────────────────────── */

  var TITLES = {
    closet:'Capsule World', capsule:'Capsule', lookbook:'Lookbook', build:'Edit', detail:'Capsule World'
  };

  // remember which control had focus so a re-render does not drop the user
  function focusSelector(el) {
    if (!el || el === document.body) return null;
    var keys = ['data-nav', 'data-toggle', 'data-open', 'data-cat', 'data-act'];
    for (var i = 0; i < keys.length; i++) {
      if (el.hasAttribute && el.hasAttribute(keys[i])) {
        var sel = '[' + keys[i] + '="' + el.getAttribute(keys[i]) + '"]';
        if (el.hasAttribute('data-for')) sel += '[data-for="' + el.getAttribute('data-for') + '"]';
        return sel;
      }
    }
    return null;
  }

  function announce(msg) {
    var live = document.getElementById('live');
    if (live) live.textContent = msg;
  }

  function render() {
    var prev = document.getElementById('screen');
    var sameScreen = (lastScreen === state.screen);
    var keepScroll = (prev && sameScreen) ? prev.scrollTop : 0;
    var refocus = sameScreen ? focusSelector(document.activeElement) : null;

    var body = {
      closet: screenCloset, capsule: screenCapsule, lookbook: screenLookbook,
      build:  screenBuild,  detail:  screenDetail
    }[state.screen]();

    document.getElementById('phone').innerHTML =
      '<header class="appbar">' +
        (stack.length ? '<button class="back" data-act="back">&larr; Back</button>' : '<span class="spacer"></span>') +
        '<span class="mark">' + esc(TITLES[state.screen] || 'Capsule World') + '</span>' +
        '<button class="icon-btn" data-act="upload" aria-label="Upload photos of your closet">' + UPLOAD_ICO + '</button>' +
      '</header>' +
      '<main class="screen" id="screen" tabindex="-1">' + body + '</main>' +
      BottomNav();

    document.getElementById('screen').scrollTop = keepScroll;

    if (refocus) {
      var el = document.querySelector(refocus);
      if (el) { try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); } }
    }

    // one persistent live region outside the phone, so changes are spoken
    if (state.screen === 'build') {
      var ids = capIds();
      announce(plural(ids.length, 'piece', 'pieces') + ' in the capsule, ' + plural(outfitsFor(ids), 'outfit', 'outfits') + '.');
    } else if (!sameScreen) {
      announce(TITLES[state.screen] + ' screen.');
    }

    lastScreen = state.screen;
  }

  function go(screen) {
    if (screen !== state.screen) stack.push(state.screen);
    state.screen = screen;
    render();
  }

  function back() {
    state.screen = stack.pop() || 'closet';
    render();
  }

  function openPiece(id) {
    state.detailId = id;
    go('detail');
  }

  function addPieces(list) {
    list.forEach(function (p) {
      state.closet.push({ id: 'p' + (nextId++), name: p.name || null, cat: p.cat || null, img: p.img || null });
    });
  }

  /* ── UPLOAD ────────────────────────────────────── */

  // the file input lives outside the phone so re-renders never wipe it
  var input = document.getElementById('upload');
  input.addEventListener('change', function () {
    var files = Array.prototype.slice.call(input.files || []).filter(function (f) { return /^image\//.test(f.type); });
    if (!files.length) return;
    addPieces(files.map(function (f) { return { img: URL.createObjectURL(f) }; }));
    input.value = '';
    announce(plural(files.length, 'photo', 'photos') + ' added. Tag each one as a top, bottom or layer.');
    if (state.screen !== 'closet') go('closet'); else render();
  });

  /* ── EVENTS ────────────────────────────────────── */

  document.addEventListener('click', function (e) {
    var el;

    if ((el = e.target.closest('[data-nav]')))  { go(el.dataset.nav); return; }
    if ((el = e.target.closest('[data-open]'))) { openPiece(el.dataset.open); return; }

    if ((el = e.target.closest('[data-cat]'))) {
      var p = byId(el.getAttribute('data-for'));
      if (p) {
        p.cat = el.dataset.cat;
        // a capsule piece that changes category stays in; the maths just follows
      }
      render();
      return;
    }

    if ((el = e.target.closest('[data-toggle]'))) {
      var tid = el.dataset.toggle;
      if (inCap(tid)) { delete state.capsule[tid]; } else { state.capsule[tid] = true; }
      render();
      return;
    }

    if (!(el = e.target.closest('[data-act]'))) return;
    var act = el.dataset.act;

    if (act === 'back') {
      back();
    } else if (act.indexOf('go:') === 0) {
      go(act.slice(3));
    } else if (act === 'upload') {
      input.click();
    } else if (act === 'sample') {
      addPieces(DEMO);
      render();
    } else if (act === 'winter') {
      loadWinter();
      go('capsule');
    } else if (act === 'suggest') {
      suggest();
      go('capsule');
    } else if (act === 'capsule') {
      if (inCap(state.detailId)) { delete state.capsule[state.detailId]; } else { state.capsule[state.detailId] = true; }
      render();
    } else if (act === 'remove') {
      var gone = byId(state.detailId);
      if (gone && gone.img) URL.revokeObjectURL(gone.img);
      state.closet = state.closet.filter(function (x) { return x.id !== state.detailId; });
      delete state.capsule[state.detailId];
      back();
    }
  });

  // the winter example: its own closet, every piece in the capsule
  function loadWinter() {
    state.closet = []; state.capsule = {};
    addPieces(WINTER);
    state.closet.forEach(function (p) { state.capsule[p.id] = true; });
    state.capTitle = 'Winter capsule';
  }
  if (/[?&]winter\b/.test(location.search)) { loadWinter(); state.screen = 'capsule'; }

  // ?demo opens the worked example: closet filled, one piece still to tag
  if (/[?&]demo\b/.test(location.search)) addPieces(DEMO);

  render();
})();

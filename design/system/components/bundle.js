/* @ds-bundle: {"format":4,"namespace":"HornLab","components":[{"name":"Logo"},{"name":"Button"},{"name":"PhaseTag"},{"name":"PhaseNav"},{"name":"LessonCard"},{"name":"FeelCue"},{"name":"PathProgress"},{"name":"AudienceCard"}]} */
(function () {
  var React = window.React;
  var h = React.createElement;

  function cx() { return Array.prototype.filter.call(arguments, Boolean).join(' '); }
  function omit(obj, keys) { var o = {}; for (var k in obj) { if (Object.prototype.hasOwnProperty.call(obj, k) && keys.indexOf(k) < 0) o[k] = obj[k]; } return o; }

  var GLASS = 'M50 8 H38 Q36 8 36 10.5 Q36 13 38.5 13 H41 V38 L16.5 83 Q14 89 20.5 89 H50 Z';
  var LIQUID = 'M50 66 H25.8 L16.5 83 Q14 89 20.5 89 H50 Z';
  var BELL = 'M50 8 H59 Q61 8 61 10.5 Q61 13 58.5 13 H57 V30 C57 58 64 74 84 84 Q87.5 85.8 86.8 88 Q86.3 89 84 89 H50 Z';

  var PHASES = {
    understand: { en: 'understand', de: 'verstehen' },
    explore: { en: 'explore', de: 'erkunden' },
    train: { en: 'train', de: 'trainieren' },
    apply: { en: 'apply', de: 'anwenden' }
  };
  var ORDER = ['understand', 'explore', 'train', 'apply'];

  function Icon(name) {
    var p = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.75, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true', className: 'hl-icon' };
    if (name === 'arrow') return h('svg', p, h('path', { d: 'M5 12h14' }), h('path', { d: 'M13 6l6 6-6 6' }));
    if (name === 'check') return h('svg', p, h('path', { d: 'M5 12.5l4.5 4.5L19 7.5' }));
    if (name === 'lock') return h('svg', p, h('rect', { x: 5, y: 11, width: 14, height: 9, rx: 2 }), h('path', { d: 'M8 11V8a4 4 0 0 1 8 0v3' }));
    if (name === 'play') return h('svg', p, h('path', { d: 'M8 5.5v13l10-6.5z', fill: 'currentColor' }));
    if (name === 'air') return h('svg', p, h('path', { d: 'M3 8.5h10.5a2.5 2.5 0 1 0-2.5-2.5' }), h('path', { d: 'M3 12.5h14.5a2.5 2.5 0 1 1-2.5 2.5' }), h('path', { d: 'M3 16.5h6' }));
    return null;
  }

  function Mark(props) {
    var size = props.size || 40;
    var labelled = !!props.title;
    return h('svg', { className: 'hl-mark', viewBox: '0 0 100 100', width: size, height: size, role: labelled ? 'img' : undefined, 'aria-label': labelled ? props.title : undefined, 'aria-hidden': labelled ? undefined : 'true' },
      h('path', { className: 'hl-mark-glass', d: GLASS }),
      h('path', { className: 'hl-mark-liquid', d: LIQUID }),
      h('path', { className: 'hl-mark-brass', d: BELL }));
  }

  function Logo(props) {
    var size = props.size || 40;
    var variant = props.variant || 'color';
    var showWord = props.wordmark !== false;
    var style = Object.assign({ '--hl-logo-size': size + 'px' }, props.style || {});
    return h('span', { className: cx('hl-logo', 'hl-logo--' + variant, props.className), style: style },
      h(Mark, { size: size, title: showWord ? undefined : 'hornlab' }),
      showWord ? h('span', { className: 'hl-logo-word' }, 'hornlab') : null);
  }

  function Button(props) {
    var variant = props.variant || 'primary';
    var size = props.size || 'm';
    var rest = omit(props, ['variant', 'size', 'className', 'children', 'icon', 'href']);
    var isLink = !!props.href;
    var p = Object.assign(rest, { className: cx('hl-btn', 'hl-btn--' + variant, 'hl-btn--' + size, props.className) });
    if (isLink) p.href = props.href; else if (!p.type) p.type = 'button';
    var icon = props.icon === 'arrow' || props.icon === 'play' ? h('span', { className: 'hl-btn-icon' }, Icon(props.icon)) : null;
    return h(isLink ? 'a' : 'button', p, h('span', null, props.children), icon);
  }

  function Glyph(props) { return h('span', { className: 'hl-glyph hl-glyph--' + props.phase, 'aria-hidden': 'true' }); }

  function PhaseTag(props) {
    var phase = PHASES[props.phase] ? props.phase : 'understand';
    var lang = props.lang || 'en';
    return h('span', { className: cx('hl-phase', 'hl-phase--' + phase, props.outline && 'hl-phase--outline', props.className) },
      h(Glyph, { phase: phase }), PHASES[phase][lang] || PHASES[phase].en);
  }

  function PhaseNav(props) {
    var current = props.current || 'understand';
    var done = props.done || [];
    var lang = props.lang || 'en';
    return h('ol', { className: cx('hl-phasenav', props.className), 'aria-label': props.label || 'Phasen dieser Lektion' },
      ORDER.map(function (id, i) {
        var isDone = done.indexOf(id) >= 0;
        return h('li', { key: id },
          h('button', {
            type: 'button', className: 'hl-phasenav-item', 'aria-current': id === current ? 'step' : undefined,
            onClick: props.onChange ? function () { props.onChange(id); } : undefined
          },
            h('span', { className: 'hl-phasenav-num' }, '0' + (i + 1), isDone ? h('span', { className: 'hl-phasenav-check' }, Icon('check')) : null, isDone ? h('span', { style: { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' } }, 'erledigt') : null),
            h('span', { className: 'hl-phasenav-label' }, h(Glyph, { phase: id }), PHASES[id][lang] || PHASES[id].en)));
      }));
  }

  var STATUS = { done: 'Erledigt', new: 'Neu', locked: 'Gesperrt' };

  function LessonCard(props) {
    var status = props.status || 'open';
    var locked = status === 'locked';
    var Tag = props.href && !locked ? 'a' : 'article';
    var outer = { className: cx('hl-card', locked && 'hl-card--locked', props.className) };
    if (Tag === 'a') outer.href = props.href;
    var statusIcon = status === 'done' ? Icon('check') : locked ? Icon('lock') : null;
    return h(Tag, outer,
      h('div', { className: 'hl-card-thumb' },
        props.image ? h('img', { src: props.image, alt: '' }) : null,
        !locked ? h('span', { className: 'hl-card-play', 'aria-hidden': 'true' }, Icon('play')) : null,
        h('span', { className: 'hl-card-num' }, props.number),
        props.duration ? h('span', { className: 'hl-card-duration' }, props.duration) : null),
      h('div', { className: 'hl-card-body' },
        h('div', { className: 'hl-card-meta' },
          props.phase ? h(PhaseTag, { phase: props.phase, lang: props.lang }) : h('span'),
          STATUS[status] ? h('span', { className: 'hl-card-status hl-card-status--' + status }, statusIcon, STATUS[status]) : null),
        h('h3', { className: 'hl-card-title' }, props.title),
        props.children ? h('p', { className: 'hl-card-text' }, props.children) : null,
        locked && props.lockedHint ? h('p', { className: 'hl-card-text' }, props.lockedHint) : null));
  }

  function FeelCue(props) {
    return h('aside', { className: cx('hl-feel', props.className) },
      h('span', { className: 'hl-feel-icon', 'aria-hidden': 'true' }, Icon('air')),
      h('span', { className: 'hl-feel-eyebrow' }, props.eyebrow || 'Spür-Moment'),
      h('p', { className: 'hl-feel-text' }, props.children),
      props.action ? h('div', { className: 'hl-feel-action' }, props.action) : null);
  }

  function PathProgress(props) {
    var steps = props.steps || [];
    return h('ol', { className: cx('hl-path', props.className), 'aria-label': props.label || 'Lernpfad' },
      steps.map(function (s, i) {
        var st = s.status || 'locked';
        var node = st === 'done' ? Icon('check') : st === 'locked' ? Icon('lock') : null;
        var sr = st === 'done' ? 'erledigt' : st === 'current' ? 'aktuell' : 'gesperrt';
        return h('li', { key: s.id || i, className: 'hl-path-step hl-path-step--' + st, 'aria-current': st === 'current' ? 'step' : undefined },
          h('span', { className: 'hl-path-node', 'aria-hidden': 'true' }, node),
          h('span', { className: 'hl-path-num' }, s.number || ('0' + i)),
          h('span', { className: 'hl-path-label' }, s.label, h('span', { style: { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' } }, ', ' + sr)));
      }));
  }

  function AudienceCard(props) {
    var tone = props.tone || 'clay';
    var Tag = props.href ? 'a' : 'div';
    var p = { className: cx('hl-audience', 'hl-audience--' + tone, props.className) };
    if (props.href) p.href = props.href;
    return h(Tag, p,
      h('span', { className: 'hl-audience-shape', 'aria-hidden': 'true' }),
      h('div', { className: 'hl-audience-head' },
        props.eyebrow ? h('div', { className: 'hl-audience-eyebrow' }, props.eyebrow) : null,
        h('h3', { className: 'hl-audience-title' }, props.title),
        props.children ? h('p', { className: 'hl-audience-text' }, props.children) : null),
      props.cta ? h('span', { className: 'hl-audience-cta' }, props.cta, Icon('arrow')) : null);
  }

  var api = { Logo: Logo, Button: Button, PhaseTag: PhaseTag, PhaseNav: PhaseNav, LessonCard: LessonCard, FeelCue: FeelCue, PathProgress: PathProgress, AudienceCard: AudienceCard };
  window.HornLab = Object.assign(window.HornLab || {}, api);
})();

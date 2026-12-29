import { dayName, goalFor } from '../play/lastStone.js';
import { bookLine } from './book.js';
import { LEVELS, OPPONENTS } from '../skip/opponents.js';

const LENGTHS = [
  { label: 'Quick: 2 ends', ends: 2, stonesPerTeam: 8 },
  { label: 'Short stones: 4 ends of 5', ends: 4, stonesPerTeam: 5 },
  { label: 'Evening: 4 ends', ends: 4, stonesPerTeam: 8 },
  { label: 'Bonspiel: 8 ends', ends: 8, stonesPerTeam: 8 },
];

/** Every panel over the ice. One is open at a time, and Escape always leads back out of it. */
export class Menus {
  constructor(root, { settings, actions }) {
    this.root = root;
    this.settings = settings;
    this.actions = actions;
    this.name = null;
  }

  get isOpen() { return this.name !== null; }

  open(name, details = {}) {
    this.name = name;
    this.root.className = `open ${name}`;
    this.root.replaceChildren(this[name](details));
    (this.root.querySelector('button.main') ?? this.root.querySelector('button'))?.focus();
  }

  close() {
    this.name = null;
    this.root.className = '';
    this.root.replaceChildren();
    document.activeElement?.blur();
  }

  // ---- Panels -------------------------------------------------------------------------------

  title() {
    const { actions } = this;
    return card(
      element('h1', { className: 'logo' }, 'KEEN'),
      element('p', { className: 'tagline' }, 'Curling on lake ice that remembers. Every stone and every sweep polishes a line, and the line stays until the end is over.'),
      element('div', { className: 'stack' },
        button('Play a match', () => this.open('setup'), 'main'),
        button(['Today\'s last stone', element('small', {}, bookLine(this.settings.book, dayName()))], actions.lastStone),
        button('Learn in four stones', actions.learn),
        button('Practice ice', actions.practice),
        button('Two players, one keyboard', () => actions.play({ players: 2 })),
        button('Settings and keys', () => this.open('options', { back: 'title' })),
      ),
    );
  }

  setup() {
    const { settings } = this;
    const chosen = LENGTHS.find((length) => length.ends === settings.ends && length.stonesPerTeam === settings.stonesPerTeam) ?? LENGTHS[2];
    return card(
      element('h2', {}, 'Who is across the ice?'),
      this.choice('skips', OPPONENTS, (skip) => skip.id === settings.opponent, (skip) => { settings.opponent = skip.id; },
        (skip) => [skip.name, element('small', {}, `${skip.trade}, ${skip.club}. ${skip.line}`)]),
      element('h3', {}, 'How well do they throw?'),
      this.choice('row', LEVELS, (level) => level.id === settings.level, (level) => { settings.level = level.id; }, (level) => [level.name]),
      element('h3', {}, 'How long?'),
      this.choice('row', LENGTHS, (length) => length === chosen, ({ ends, stonesPerTeam }) => Object.assign(settings, { ends, stonesPerTeam }), (length) => [length.label]),
      element('h3', {}, ''),
      element('div', { className: 'row' },
        button('To the hack', () => this.actions.play({ players: 1 }), 'main'),
        button('Back', () => this.open('title'))),
    );
  }

  pause({ match }) {
    const inMatch = match !== null;
    return card(
      element('h2', {}, 'The stones can wait'),
      element('div', { className: 'stack' },
        button('Back to the ice', this.actions.resume, 'main'),
        button('Settings and keys', () => this.open('options', { back: 'pause', match })),
        button('Start again', this.actions.restart),
        ...(inMatch ? [button('Shake hands and concede', this.actions.concede)] : []),
        button('Leave for the title', this.actions.leave)),
    );
  }

  options({ back, match = null }) {
    const { settings, actions } = this;
    this.backTo = back;
    this.pausedMatch = match;
    const volume = element('input', { type: 'range', min: 0, max: 1, step: 0.05, value: settings.volume });
    volume.addEventListener('input', () => { settings.volume = Number(volume.value); actions.settingsChanged(); });
    return card(
      element('h2', {}, 'Settings and keys'),
      element('label', { className: 'dial' }, 'Volume', volume),
      element('div', { className: 'row' },
        toggle('Sound', !settings.muted, (on) => { settings.muted = !on; actions.settingsChanged(); }),
        toggle('Show the read on the ice', settings.showRead, (on) => { settings.showRead = on; actions.settingsChanged(); }),
        toggle('Light drawing', settings.light, (on) => { settings.light = on; actions.settingsChanged(); })),
      element('h3', {}, 'Keys'),
      keyList([
        ['Mouse, or W and S', 'move the broom'],
        ['Wheel, A and D, 1 to 6', 'change the weight'],
        ['Right click, Q or E', 'change the turn'],
        ['Hold click or Space', 'slide out of the hack; let go on the green'],
        ['Hold again', 'sweep, while there is breath'],
        ['I', 'read the ice'],
        ['F', 'hold to hurry a stone along'],
        ['R', 'fresh ice, in practice'],
        ['Esc and M', 'pause, and mute'],
      ]),
      button('Done', () => this.goBack(), 'main'),
    );
  }

  result({ match, names, winner, conceded }) {
    const ends = match.endScores.map((_, i) => String(i + 1));
    const table = element('table', { className: 'line-score' },
      element('tr', {}, element('th', {}, 'End'), ...ends.map((end) => element('th', {}, end)), element('th', {}, 'Total')),
      ...[0, 1].map((team) => element('tr', {}, element('th', {}, names[team]),
        ...match.endScores.map((score) => element('td', {}, String(score[team]))),
        element('td', { className: 'total' }, String(match.total(team))))));
    return card(
      element('h2', {}, `${names[winner]} wins the evening`),
      element('p', {}, conceded ? 'A handshake before the last stone.' : 'Hands are shaken, and the lanterns stay lit a little longer.'),
      table,
      element('div', { className: 'row' },
        button('Play again', this.actions.restart, 'main'),
        button('Home', this.actions.leave)),
    );
  }

  /** After the day's stone: how it went, what the book says, and another go. */
  lastStone({ made, need, tie, book }) {
    const title = made ? (book.firstTry ? 'Made it, first try' : 'Made it') : tie ? 'A tie is not enough' : 'Not that one';
    const note = made
      ? 'A new stone lies ready tomorrow. Everybody gets the same one.'
      : `${goalFor(need)} The ice is put back just as it was.`;
    return card(
      element('h2', {}, title),
      element('p', { className: 'book' }, `${bookLine(book, book.day)}.`),
      element('p', {}, note),
      element('div', { className: 'row' },
        button(made ? 'Throw it again' : 'Try again', this.actions.restart, 'main'),
        button('Home', this.actions.leave)),
    );
  }

  goBack() {
    if (this.name === 'options') this.open(this.backTo, { match: this.pausedMatch });
    else if (this.name === 'setup') this.open('title');
    else if (this.name === 'pause') this.actions.resume();
    else if (this.name === 'result' || this.name === 'lastStone') this.actions.leave();
  }

  /** A row of buttons of which one is pressed. */
  choice(className, items, isChosen, choose, label) {
    const box = element('div', { className });
    for (const item of items) {
      const option = button('', () => {
        choose(item);
        for (const other of box.children) other.setAttribute('aria-pressed', String(other === option));
        this.actions.settingsChanged();
      });
      option.replaceChildren(...label(item));
      option.setAttribute('aria-pressed', String(isChosen(item)));
      box.append(option);
    }
    return box;
  }
}

function element(tag, properties = {}, ...children) {
  const node = Object.assign(document.createElement(tag), properties);
  node.append(...children);
  return node;
}

const card = (...children) => element('section', { className: 'card' }, ...children);

function button(label, action, className = '') {
  const node = element('button', { type: 'button', className }, label);
  if (Array.isArray(label)) node.replaceChildren(...label);
  node.addEventListener('click', () => action());
  return node;
}

function toggle(label, on, change) {
  const node = button(label, () => {
    const next = node.getAttribute('aria-pressed') !== 'true';
    node.setAttribute('aria-pressed', String(next));
    change(next);
  });
  node.setAttribute('aria-pressed', String(on));
  return node;
}

const keyList = (rows) => element('dl', { className: 'keys' },
  ...rows.flatMap(([keys, does]) => [element('dt', {}, keys), element('dd', {}, does)]));

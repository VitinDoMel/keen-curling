import { speedOf } from './physics/stone.js';
import { DrillFlow } from './play/drills.js';
import { dayName, LastStoneFlow } from './play/lastStone.js';
import { TurnFlow } from './play/turnFlow.js';
import { RinkSound } from './sound/rinkSound.js';
import { writeInBook } from './ui/book.js';
import { Commentary } from './ui/commentary.js';
import { Menus } from './ui/menus.js';
import { PlayerInput } from './ui/playerInput.js';
import { loadSettings, saveSettings } from './ui/settings.js';
import { GameView } from './view/gameView.js';
import { DETAILS, Pace } from './view/pace.js';

const LONGEST_FRAME = 0.05;

/** Opens the rink: one game on the ice at all times, and menus over it when they are needed. */
class Rink {
  constructor() {
    this.settings = loadSettings();
    this.view = new GameView(document.getElementById('ice'), document.getElementById('rink'));
    this.sound = new RinkSound(this.settings);
    this.commentary = new Commentary({ view: this.view, sound: this.sound, spoken: document.getElementById('spoken') });
    this.menus = new Menus(document.getElementById('menu'), { settings: this.settings, actions: this.menuActions() });
    this.input = new PlayerInput({
      view: this.view,
      currentGame: () => this.game,
      isPaused: () => this.menus.isOpen,
      commands: this.keyCommands(),
    });
    addEventListener('resize', () => this.view.resize());
    for (const gesture of ['pointerdown', 'keydown']) addEventListener(gesture, () => this.sound.wake());
    addEventListener('blur', () => this.pauseIfPlaying());
    this.pace = new Pace();
    this.chooseDetail();
    this.goHome();
    this.lastFrame = performance.now();
    this.frame = this.frame.bind(this);
    requestAnimationFrame(this.frame);
  }

  /** Behind the title two rinks play each other, so the ice is already telling its story. */
  goHome() {
    this.start({ players: 0, opponent: 'ines', level: 'club', ends: 4 });
    this.menus.open('title');
  }

  start(options) {
    const seed = options.seed ?? Math.floor(Math.random() * 1e9);
    this.playing = options;
    const Flow = options.day ? LastStoneFlow : options.lessons || options.practice ? DrillFlow : TurnFlow;
    const game = new Flow({ hammer: seed % 2, showRead: this.settings.showRead, ...options, seed },
      (kind, news) => { this.commentary.hear(game, kind, news); this.hear(game, kind, news); });
    this.game = game;
    return game.begin();
  }

  hear(game, kind, news) {
    if (game !== this.game) return;
    if (kind === 'learned') { this.settings.learned = true; saveSettings(this.settings); this.goHome(); }
    if (kind !== 'over') return;
    if (game.options.players === 0) { this.start(this.playing); return; }
    if (game.isChallenge && !news.conceded) {
      this.settings.book = writeInBook(this.settings.book, game.options.day, news.made);
      saveSettings(this.settings);
    }
    setTimeout(() => {
      if (this.game !== game) return;
      if (game.isChallenge && !news.conceded) this.menus.open('lastStone', { made: news.made, need: game.need, tie: game.match.lead(0) === 0, book: this.settings.book });
      else this.menus.open('result', { match: game.match, names: game.teamNames, ...news });
    }, game.isChallenge && !news.made ? 1200 : 3200);
  }

  play(options) {
    const { opponent, level, ends, stonesPerTeam } = this.settings;
    this.menus.close();
    this.start({ opponent, level, ends, stonesPerTeam, ...options });
  }

  menuActions() {
    return {
      play: (options) => this.play(options),
      learn: () => this.play({ lessons: true, level: 'friendly' }),
      lastStone: () => this.play({ day: dayName() }),
      practice: () => this.play({ practice: true }),
      resume: () => this.menus.close(),
      restart: () => { this.menus.close(); this.start({ ...this.playing, seed: undefined }); },
      concede: () => { this.menus.close(); this.game.concede(); },
      leave: () => this.goHome(),
      settingsChanged: () => {
        saveSettings(this.settings);
        this.sound.applyVolume();
        this.chooseDetail();
        this.game.options.showRead = this.settings.showRead;
      },
    };
  }

  keyCommands() {
    return {
      back: () => (this.menus.isOpen ? this.menus.goBack() : this.openPause()),
      toggleMute: () => { this.settings.muted = !this.settings.muted; saveSettings(this.settings); this.sound.applyVolume(); },
      toggleRead: () => { this.view.wantsRead = !this.view.wantsRead; },
      resetPractice: () => { if (this.playing.practice) this.game.setUp(); },
    };
  }

  openPause() {
    const isMatch = !this.playing.practice && !this.playing.lessons && !this.playing.day;
    this.menus.open('pause', { match: isMatch ? this.game.match : null });
  }

  pauseIfPlaying() {
    if (!this.menus.isOpen && this.game.options.players > 0 && this.game.phase !== 'over') this.openPause();
  }

  /** The first stones behind the title run as a time lapse, so there is soon something to see. */
  runAhead() {
    const until = performance.now() + 6;
    for (let i = 0; i < 9 && performance.now() < until && this.game.match.end === 1 && this.game.match.thrown < 7; i++) {
      this.game.update(1 / 60, { hurryUp: true });
    }
  }

  /** Full drawing, unless the player wants it light or the machine needs it. */
  chooseDetail() { this.view.setDetail(this.settings.light ? DETAILS.at(-1) : DETAILS[this.pace.step]); }

  frame(now) {
    if (this.pace.note(now - this.lastFrame)) this.chooseDetail();
    const seconds = Math.min(LONGEST_FRAME, (now - this.lastFrame) / 1000);
    this.lastFrame = now;
    this.tick(seconds);
    this.view.draw(this.game, now / 1000);
    requestAnimationFrame(this.frame);
  }

  tick(seconds) {
    const watching = this.game.options.players === 0;
    if (watching) this.runAhead();
    const paused = this.menus.isOpen && !watching;
    if (!paused) {
      this.input.update(seconds);
      this.game.update(seconds, watching ? {} : this.input.hands);
    }
    if (!paused || this.menus.name === 'result') this.view.update(this.game, seconds);
    const { game } = this;
    this.sound.follow({
      speed: game.phase === 'run' ? Math.max(...game.match.stones.map(speedOf)) : game.phase === 'slide' ? 1 : 0,
      sweeping: game.phase === 'run' ? game.crew.effort : 0,
      stroke: game.crew.stroke, excitement: this.view.lakeside.excitement, time: game.time, paused,
    });
  }
}

globalThis.keen = new Rink();

import { BOARD, LEFT_TAG, LONG } from '../view/layout.js';

const BROOM_SPEED = 1.3;
const WEIGHT_SPEED = 5;
const FINE = 0.3;

/** Turns mouse and keys into aiming, letting go and sweeping. Either hand can play the whole game. */
export class PlayerInput {
  constructor({ view, currentGame, isPaused, commands }) {
    this.view = view;
    this.currentGame = currentGame;
    this.isPaused = isPaused;
    this.commands = commands;
    this.held = new Set();
    this.mouseDown = false;
    addEventListener('keydown', (event) => this.keyDown(event));
    addEventListener('keyup', (event) => this.keyUp(event));
    addEventListener('blur', () => { this.held.clear(); this.mouseDown = false; });
    const rink = view.topCanvas;
    rink.addEventListener('mousemove', (event) => this.moveBroom(event));
    rink.addEventListener('mousedown', (event) => this.pressMouse(event));
    addEventListener('mouseup', (event) => { if (event.button === 0) this.releaseHand(() => { this.mouseDown = false; }); });
    rink.addEventListener('wheel', (event) => this.turnWheel(event), { passive: false });
    rink.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  get hands() {
    return { sweep: this.mouseDown || this.held.has('Space'), hurryUp: this.held.has('KeyF') };
  }

  canPlay() {
    const game = this.currentGame();
    return !this.isPaused() && game.isHumanTurn ? game : null;
  }

  moveBroom(event) {
    const { x, y } = this.view.toDesign(event.clientX, event.clientY);
    if (y < BOARD.y + BOARD.height || y > LONG.y - 12 || x < 0) return;
    this.canPlay()?.setBroom(this.view.camera.toIceY(y));
  }

  pressMouse(event) {
    const game = this.canPlay();
    if (event.button === 2) { game?.flipTurn(); return; }
    if (event.button !== 0) return;
    const { x, y } = this.view.toDesign(event.clientX, event.clientY);
    if (y > LEFT_TAG.y && x < LEFT_TAG.x + LEFT_TAG.width) { game?.flipTurn(); return; }
    this.mouseDown = true;
    if (game?.phase === 'aim') game.startSlide();
  }

  turnWheel(event) {
    event.preventDefault();
    const game = this.canPlay();
    const step = event.shiftKey ? 0.1 : 0.4;
    game?.changeReach(-Math.sign(event.deltaY || event.deltaX) * step * (1 + Math.max(0, game.aim.reach) * 0.12));
  }

  keyDown(event) {
    if (event.target instanceof HTMLElement && event.target.closest('#menu')) {
      if (event.code === 'Escape') this.commands.back();
      return;
    }
    if (event.code === 'Escape' || event.code === 'KeyP') { event.preventDefault(); if (!event.repeat) this.commands.back(); return; }
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(event.code)) event.preventDefault();
    if (event.repeat) return;
    this.held.add(event.code);
    if (event.code === 'KeyM') this.commands.toggleMute();
    if (event.code === 'KeyI' || event.code === 'Tab') this.commands.toggleRead();
    if (event.code === 'KeyR') this.commands.resetPractice();
    const game = this.canPlay();
    if (!game) return;
    if (event.code === 'KeyQ' || event.code === 'KeyE') game.flipTurn();
    if (/^Digit[1-6]$/.test(event.code)) game.callWeight(Number(event.code.at(-1)) - 1);
    if (event.code === 'Space' && game.phase === 'aim') game.startSlide();
  }

  keyUp(event) {
    if (event.code === 'Space') this.releaseHand(() => this.held.delete('Space'));
    else this.held.delete(event.code);
  }

  /** Letting go of the button or the space bar lets go of the stone. */
  releaseHand(clear) {
    const wasHolding = this.hands.sweep;
    clear();
    const game = this.canPlay();
    if (wasHolding && game?.phase === 'slide') game.letGo();
  }

  /** Keys held down move the broom and the weight smoothly. */
  update(seconds) {
    const game = this.canPlay();
    if (game?.phase !== 'aim') return;
    const slow = this.held.has('ShiftLeft') || this.held.has('ShiftRight') ? FINE : 1;
    const across = this.direction('ArrowDown', 'KeyS') - this.direction('ArrowUp', 'KeyW');
    const along = this.direction('ArrowRight', 'KeyD') - this.direction('ArrowLeft', 'KeyA');
    if (across !== 0) game.setBroom(game.aim.broom + across * BROOM_SPEED * slow * seconds);
    if (along !== 0) game.changeReach(along * WEIGHT_SPEED * slow * seconds * (1 + Math.max(0, game.aim.reach) * 0.08));
  }

  direction(...codes) { return codes.some((code) => this.held.has(code)) ? 1 : 0; }
}

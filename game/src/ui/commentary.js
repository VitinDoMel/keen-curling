import { speedOf } from '../physics/stone.js';
import { distanceToTee, isInHouse } from '../rules/sheet.js';

const COUNTS = ['nothing', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];
export const inWords = (points) => COUNTS[points] ?? String(points);

/** Listens to the game and answers with a ribbon, a sound and a stir in the crowd. */
export class Commentary {
  constructor({ view, sound, spoken }) {
    this.view = view;
    this.sound = sound;
    this.spoken = spoken;
  }

  hear(game, kind, news) {
    this[kind]?.(game, news);
  }

  say(title, note, seconds, team) {
    this.view.hud.say(title, note, seconds, team);
    this.spoken.textContent = `${title}. ${note ?? ''}`;
  }

  tick() { this.sound.tick(); }

  phase(game, { phase }) {
    if (phase === 'aim' && game.match.thrown < 2 && game.match.endScores.length === 0) return;
    if (phase === 'repebble') this.say('Fresh pebble', 'The keeper sprays the sheet, and the ice forgets', 2.4, null);
    if (phase === 'aim' && game.match.isLastStone) this.view.lakeside.cheer(0.5);
  }

  release(game, { clean }) {
    this.sound.letGo(clean);
    if (clean) this.say('Clean release', '', 1.1, null);
  }

  hit(game, { speed, x, y }) {
    this.sound.knock(speed);
    this.view.snow.puff(x, y, Math.round(6 + speed * 14), 0.6 + speed * 0.9);
    this.view.snow.knock(x, y, speed / 2);
    if (speed > 1) this.view.camera.shake = Math.min(1, speed / 2.6);
    this.view.lakeside.cheer(speed * 0.25);
    const { delivered, match } = game;
    const flying = match.stones.filter((stone) => stone.team !== delivered.team && speedOf(stone) > 0.35).length;
    if (flying === 2 && this.doubleOn !== delivered) {
      this.doubleOn = delivered;
      this.say('Two with one stone!', '', 1.6, delivered.team);
    }
  }

  settle(game, { ruling }) {
    if (ruling === 'guard-violation') {
      this.say('Guard zone!', 'Early guards may not be knocked out: the stones go back', 2.3, null);
      return;
    }
    const stone = game.delivered;
    const cleared = game.match.beforeDelivery.filter((was) => was.team !== stone.team && !game.match.stones.some((left) => left.id === was.id)).length;
    if (cleared >= 2) {
      this.say(cleared === 2 ? 'Double takeout' : cleared === 3 ? 'Triple takeout' : 'The house is cleared', '', 1.7, stone.team);
      this.view.lakeside.cheer(1.2);
      this.sound.applause(1);
    } else if (stone.lostTo === 'hog') this.say('Hogged', 'It never cleared the far hog line', 1.5, null);
    else if (!stone.out && isInHouse(stone) && distanceToTee(stone) < 0.3) {
      this.say('On the button', '', 1.4, stone.team);
      this.view.lakeside.cheer(0.9);
      this.sound.applause(0.5);
    }
  }

  count(game, { count }) {
    const names = game.teamNames;
    if (count.team === null) {
      this.say('Blank end', `${names[game.match.hammer]} ${names[game.match.hammer] === 'You' ? 'keep' : 'keeps'} the hammer`, 3.2, null);
      return;
    }
    const stolen = game.hammerBefore !== count.team;
    const verb = (stolen ? 'steal' : 'take') + (names[count.team] === 'You' ? '' : 's');
    this.say(`${names[count.team]} ${verb} ${inWords(count.points)}`, this.whatNext(game), 3.2, count.team);
    this.sound.bell(count.points);
    this.sound.applause(Math.min(1.5, count.points * 0.5));
    this.view.lakeside.cheer(0.5 + count.points * 0.4);
  }

  lesson(game, { passed, last }) {
    if (passed) {
      this.say(last ? 'You can skip a rink' : 'That is it', '', 1.7, null);
      this.sound.bell(1);
      this.view.lakeside.cheer(0.8);
    } else this.say('Once more', game.lesson.goal, 1.7, null);
  }

  whatNext({ match, teamNames, isChallenge, goal }) {
    if (isChallenge) return match.lead(0) > 0 ? 'and that wins the match' : goal;
    if (match.winner === null) return `The hammer goes to ${teamNames[match.hammer].replace(/^You$/, 'you')}`;
    return `and ${teamNames[match.winner] === 'You' ? 'win' : 'wins'} the match, ${match.total(match.winner)} to ${match.total(1 - match.winner)}`;
  }

  over(game, { winner, made }) {
    if (made === false) return;
    this.view.lakeside.cheer(1.4);
    this.sound.applause(1.6);
    this.spoken.textContent = `${game.teamNames[winner]} wins`;
  }
}

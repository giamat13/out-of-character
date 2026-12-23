# Out of Character

![Out of Character](cover.jpg)

A 3D puppet-theatre game for the browser. You are a small wooden puppet. The giant above you is a real neural network that learns your habits while you play, and his hand falls where he thinks you will be.

Whatever you do, don't be yourself.

**[Play it here](https://outofcharacter.giamat13.com/)**

<img src="screenshots/title.jpg" width="260" alt="Title screen"> <img src="screenshots/surprise.jpg" width="260" alt="A surprising move snaps his strings">

## How to play

- Tap one of the four lanes to hop there. On a keyboard, use `1` to `4`, `A S D F` or the left and right arrows.
- When the red thread reaches you, his hand strikes the lane he predicted. Be in another one.
- The less likely he thought your move was, the more strings snap. Snap them all to finish the act.
- Six buttons buy a peek: time stops and you see what his network is thinking. Use the eye button, or `Space`.
- There are three acts: a march, a waltz and a gallop.

## How it works

- **The rival** (`brain.js`) is a network with 665 weights, written from scratch in plain JavaScript. It was trained on simulated players, and it trains on you after every strike.
- **The stage** is built in code with three.js. There are no model or texture files.
- **The music and sounds** are synthesized in the browser with Web Audio.
- **Players.** He keeps a separate memory of each player, in your browser's local storage.
- **Accounts** (`account.js`) are optional. If you sign in, your players are also saved in Firebase, so you have them on every device. `firestore.rules` lets each account reach only its own players.
- **Analytics.** The site uses Google Analytics to count visits and button presses. It is never sent player names or emails.
- **Logs** (`log.js`). On the live site, moves, button presses and errors are saved in Firebase, without names or emails. Only the owner can read them.

There is nothing to install or build. The files are plain JavaScript modules, so the page needs a web server. To run it locally:

```
python3 -m http.server 8000
```

Then open http://localhost:8000. `node players.test.mjs` checks how players are saved and merged.

## Credits

- [three.js](https://threejs.org), MIT License
- [Karantina](https://github.com/ronykoch/Karantina) and [Frank Ruhl Libre](https://github.com/fontef/frankruhllibre), SIL Open Font License 1.1

The full license texts are in `licenses/`.

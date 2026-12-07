# 🎂 Birthday Arcade

> Four tiny games, one very special person.


<p align="center">
  <a href="https://github.com/Red1-Rahman/Birthday-Game"><strong>github.com/Red1-Rahman/Birthday-Game</strong></a>
</p>



| | Game | The idea | Win condition |
|---|---|---|---|
| 🍰 | **Cake Tower** | Catch falling birthday layers on a plate while tarantulas try to ruin the party | Catch **7 layers** |
| 🕷️ | **Tarantula vs Capybara** | A cozy tic-tac-toe showdown. Pick your fighter and outsmart the other one | Win **3 in a row** |
| ✈️ | **Flying Ace** | Snoopy flies a little plane through a sky full of Cinnamorolls and tarantula webs | Collect **8 Cinnamorolls** |
| 🏎️ | **Potato Grand Prix** | Snoopy driving a Lamborghini through three lanes, with an affogato addiction | Collect **8 affogatos** |


<p align="center">
  <img src="shots/02-hub.png" width="240" alt="The birthday hub with four game cards">
  <img src="shots/07-ttt-play.png" width="240" alt="Tarantula vs Capybara tic-tac-toe">
  <img src="shots/12-race-play.png" width="240" alt="Potato Grand Prix">
</p>
<p align="center">
  <img src="shots/04-cake-play.png" width="240" alt="Cake Tower gameplay">
  <img src="shots/10-fly-play.png" width="240" alt="Flying Ace gameplay">
  <img src="shots/14-finale.png" width="240" alt="The personalized birthday finale">
</p>
<p align="center">
  <img src="shots/16-congrats.png" width="240" alt="The all-stars congratulations popup with a kissing cat">
</p>

---

## 🎮 How to play

### 🍰 Cake Tower
Move the plate left and right. Catch cake layers; dodge tarantulas.
Bonus treats are worth extra points:

- ☕ **Affogato** — +25 and combo
- 🥔 **Potato** — +15 and combo
- 👗 **Silk jamawar dress** — +50 and combo
- 🏎️ **Lamborghini** — 7 seconds of cake magnet
- 💗 **Heart** — restores a life

Catch 7 cake layers to finish the cake.
The falling-item sequence never has more than two cake layers in a row.

### 🕷️ Tarantula vs Capybara
Choose the capybara (X) or the tarantula (O), then tap a square. The other fighter
answers automatically. The AI is playful — it usually plays well, but sometimes
gets distracted. Win three in a row for the star. A draw is just a truce; rematch
any time.

### ✈️ Flying Ace
Tap (or press **Space**) to flap. Fly through the gaps, collect 8 floating
Cinnamorolls, and avoid the tarantula webs. You have three hearts.

### 🏎️ Potato Grand Prix
Tap the left or right side of the screen to switch lanes. Collect 8 affogatos
while dodging tarantula roadblocks. Silk dresses, potatoes, and birthday cake are
bonus pickups; cake restores a heart.

### 🎉 Grand Finale
When the fourth star lands, a **congratulations popup** with `cat-kiss.gif` appears.
From there (or from the hub and every win screen), open the **Grand Finale**.
The finale greets you with **“Happy Birthday, `<your name>`!!”** and types out a
personal letter, complete with confetti and fireworks.

---

## ⌨️ Controls

| Action | Touch / mouse | Keyboard |
|---|---|---|
| Cake Tower | Move finger / pointer | `←` `→` or `A` `D` |
| Tic-tac-toe | Tap a cell | `Enter` to rematch |
| Flying Ace | Tap anywhere | `Space`, `↑`, or `W` to flap |
| Potato Grand Prix | Tap left / right half | `←` `→` or `A` `D` |
| Back to hub | On-screen buttons | `Esc` |
| Mute / unmute | Speaker icon on the hub | `M` |

The canvas scales to fit any screen, from a phone to a desktop window.

---

## 🚀 Run it locally

Because everything is plain HTML/CSS/JS, you can simply open `index.html`.
For the best experience (and to match GitHub Pages), serve the folder:

```bash
# Python 3
python -m http.server 8000

# or Node
npx serve .
```

Then open <http://localhost:8000>.

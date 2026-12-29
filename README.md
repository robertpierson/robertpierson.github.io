# robertpierson.github.io

My personal site, live at **https://robertpierson.github.io**. Plain HTML, CSS
and JavaScript with no dependencies and no build step. Pushing to `main`
deploys it.

```
index.html   all the content
styles.css   the design, with colors at the top as variables
evolve.js    the simulation: sixty neural networks learning to fly
main.js      draws the simulation, runs the race, labels the curriculum map
check.js     proves the networks still learn
img/         product shots and the MoonlightC demo video
og.png       1200x630 link preview card
```

## Run it

```bash
python -m http.server 4321
```

Then open http://localhost:4321. Opening `index.html` straight from disk won't
work, because browsers block JavaScript modules there.

After changing `evolve.js`, run the check. It trains twenty flocks from scratch
and fails if any of them can't learn the course:

```bash
node check.js
```

## The simulation

Each network has five inputs, eight hidden neurons and one output: flap or
don't. The twelve best flyers of a generation become the parents of the next
one, with small random changes. It is adapted from
[AICLubDemo](https://github.com/robertpierson/AICLubDemo), the version I made
for my school's AI & Machine Learning Club.

It pauses when it is off screen, has a pause button, and does not start by
itself for visitors who ask for reduced motion.

## Notes

- There is one theme, on purpose.
- `og.png` is a static picture. Redraw it if the name, the tagline or the colors
  change.

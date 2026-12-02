# Hero image: prompts to try

The meeting leaned toward an abstract, artistic image of atoms (an atomic beam, swirls) rather than a technical diagram, and toward "UT-ifying a physics image" with burnt orange (#BF5700), not putting physics on a UT image. The logos would sit in a corner instead of being part of the image.

The site already has hero graphics drawn in code: three animations (atomic beam + laser, swirling atoms, abstract orbits) and two stills (electric field lines, and the cesium three-photon Rydberg ladder used by the default view). Each view uses one of them; see the views table in the README. To try a generated image instead, upload it in the admin (Site & Home Page → Home banner image) and set that view's `hero` to `'image'` in `frontend/js/app.js`.

Every prompt below asks for **wide 16:9 or 21:9** framing and **open space on the left** so the headline text stays readable.

## 1. Atomic beam (closest to the lab's experiment)
> Abstract long-exposure art of a collimated beam of glowing atoms streaming left to right through darkness, crossed by a thin vertical laser sheet in burnt orange (#BF5700). Where atoms cross the laser they flare and spiral away in delicate luminous orbits. Deep charcoal background (#1A2126), fine particle trails, subtle bokeh, cinematic, minimal, no text, no equipment. Composition weighted to the right, with empty dark space on the left third. 21:9.

## 2. Swirling atoms
> Thousands of tiny glowing particles caught in swirling flow fields, like ink in water or wind currents, some particles white-blue and a few burnt orange (#BF5700) and brighter. Dark slate background, long-exposure light trails, elegant and calm, scientific-art feel, no text. Negative space on the left. 16:9.

## 3. Rydberg atom (abstract)
> An abstract artistic rendering of a single giant Rydberg atom: a tiny bright core with enormous, faint, tilted electron orbits drawn as thin glowing ellipses, with a few atoms drifting past. Burnt orange and soft white light on deep charcoal, generous empty space, minimal, editorial, no text, not a textbook diagram. 21:9.

## 4. Vapor cell glow
> Macro photograph-style art of a small glass vapor cell glowing from within with a warm orange fluorescence, a laser beam passing through it, surrounded by darkness and soft lens flare. Shallow depth of field, premium product-photography look, burnt orange (#BF5700) highlights, no text, no labels. Subject on the right, dark space on the left. 16:9.

## 5. Light and fields (texture, lighter)
> Soft abstract waves of electromagnetic field lines rendered as fine glowing threads, interfering and bending around a cluster of bright atoms. Off-white or very light warm-gray background with burnt orange and charcoal lines, airy and minimal, suitable behind dark headline text. No text. 21:9.

## Tips
- Generate 3–4 images per prompt and keep the ones that still look good when they're cropped.
- Ask for "no text, no letters, no logos". Image models often make fake lettering.
- If the colors drift, add "color palette: #BF5700 burnt orange, #333F48 charcoal, white".
- For the final pick, export at least 2400 px wide. Upload it in the admin editor (Site & Home Page → Home banner image), then set the view's hero to **Image**.

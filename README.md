# Theory Space

An atlas for self-study. The front page is a chart of scale, complexity and time. The plates list 116 subjects in
the order they lean on each other, and two of them, quantum field theory and geometry, can be read here already.

Live at https://context-space.vercel.app

The site is plain static files in `public/`: one page, hash routes, no build step and no server. `vercel.json` tells
Vercel to serve that folder, and every push to the production branch deploys.

To preview it, run `python3 -m http.server 5173 --bind 127.0.0.1 --directory public` and open
http://127.0.0.1:5173/.

These are finished files. The source for the previous version (its lessons, figures, build tools, tests and docs) is
in the git history at commit `f6fbed2`; it does not build this version.

Type and software notices are in `public/licenses.txt`. No licence has been chosen for the site's own code and text.

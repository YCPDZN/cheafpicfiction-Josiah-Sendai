/* Entry point for the offline bundle (skg.bundle.js). Exposes the game engine to index.html
   and starts the menu scene. Rebuild with: npm install && npm run build */
import * as Game from './game.js';
window.SKGGame = Game;
import './menu.js';

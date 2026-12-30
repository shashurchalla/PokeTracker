import { TopBar } from '../components/pieces';

export function CreditsPage() {
  return (
    <div className="page page-narrow">
      <TopBar title="Credits" back="/settings" />
      <main className="page-main">
        <section className="card">
          <h2>Pokémon</h2>
          <p>
            PokéTracker is made by a fan. It isn't made, sponsored or approved by Nintendo, Creatures, GAME FREAK or The Pokémon Company. Pokémon, its
            characters and its artwork belong to them.
          </p>
        </section>
        <section className="card">
          <h2>Game information</h2>
          <p>Names, types and evolutions come from PokéAPI. Most routes and gym levels come from Nuzlocke Tracker by domtronn.</p>
          <p>
            The Kaizo games are by SinisterHoodedFigure, with later versions by CreamElDudJafar and MrLuapmail. Their levels come from the files the makers
            share, and from the PKCalc damage calculator. PokéTracker has no part of any game in it, only the names of places and the levels of gym leaders.
          </p>
          <p>
            <a href="/credits.txt">Read their licenses</a>
          </p>
        </section>
        <section className="card">
          <h2>Typeface</h2>
          <p>Michroma and Jost, under the SIL Open Font License.</p>
        </section>
      </main>
    </div>
  );
}

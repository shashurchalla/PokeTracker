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
            <a href="/credits.txt">Read their licenses</a>
          </p>
        </section>
        <section className="card">
          <h2>Typeface</h2>
          <p>Poppins, under the SIL Open Font License.</p>
        </section>
      </main>
    </div>
  );
}

import { memo, useCallback, useState } from 'react';
import { Button } from '../components/Button';
import { Field } from '../components/Field';
import { Icon } from '../components/icons';
import { Avatar, Failed, onColor, PokemonPicture, TopBar, Waiting } from '../components/pieces';
import { SearchTags } from '../components/SearchTags';
import { store } from '../data/store';
import type { Profile } from '../data/store';
import { useAction } from '../data/useAction';
import { useLoad } from '../data/useLoad';
import { useMedia } from '../data/useMedia';
import { AVATAR_COLORS } from '../game/avatarColors';
import { nameOf, POKEMON, POKEMON_TAGS, searchPokemon } from '../game/pokemon';
import type { Pokemon } from '../game/pokemon';
import { navigate } from '../router';
import './PicturePage.css';

const REGIONS = ['Kanto', 'Johto', 'Hoenn', 'Sinnoh', 'Unova', 'Kalos', 'Alola', 'Galar'];
const WITH_PICTURES = POKEMON.filter((p) => p.hasPicture);
const GROUPS = REGIONS.map((name, i) => ({ name, all: WITH_PICTURES.filter((p) => p.generation === i + 1) }));

export function PicturePage() {
  const profile = useLoad(useCallback(() => store.getProfile(), []));
  return (
    <div className="page">
      <TopBar title="Your picture" back="/settings" />
      {profile.data ? (
        <Picker profile={profile.data} />
      ) : (
        <main className="page-main">
          {profile.status === 'failed' ? <Failed title="Your profile didn't load" message={profile.message} onRetry={profile.retry} /> : <Waiting what="your profile" />}
        </main>
      )}
    </div>
  );
}

const valueOf = (p: Pokemon) => `pokemon-${String(p.no).padStart(4, '0')}`;

function Picker({ profile }: { profile: Profile }) {
  const [avatar, setAvatar] = useState(profile.avatar);
  const [color, setColor] = useState(profile.avatar_color);
  const [search, setSearch] = useState('');
  const { busy, error, act } = useAction();
  const wide = useMedia('(min-width: 900px)');
  const typed = search.trim();
  const found = typed ? searchPokemon(typed).filter((p) => p.hasPicture) : [];
  const current = avatar ? POKEMON[Number(avatar.slice(8)) - 1] : undefined;
  const own = !AVATAR_COLORS.some((c) => c.value === color);

  const save = async () => {
    if (await act(() => store.updateProfile({ avatar, avatar_color: color }))) navigate('/settings');
  };
  return (
    <>
      <main className="page-main picture">
        <section className="card picture-preview">
          <Avatar profile={{ ...profile, avatar, avatar_color: color }} size={wide ? 208 : 164} />
          <div>
            <h2>{profile.display_name}</h2>
            <p className="muted" role="status">
              {current ? nameOf(current.id) : 'Your initial'}
            </p>
          </div>
          <div className="picture-colors" role="radiogroup" aria-label="Background">
            {AVATAR_COLORS.map((c) => (
              <label key={c.value}>
                <input type="radio" name="background" aria-label={c.name} checked={color === c.value} onChange={() => setColor(c.value)} />
                <span className="on-color" style={onColor(c.value)} />
              </label>
            ))}
            <label className={own ? 'picture-own picture-own-on' : 'picture-own'}>
              <input type="color" aria-label="Any other color" value={color.toLowerCase()} onChange={(e) => setColor(e.target.value.toUpperCase())} />
              <span className={own ? 'on-color' : undefined} style={own ? onColor(color) : undefined}>
                <Icon name="plus" size={24} />
              </span>
            </label>
          </div>
          <Button kind="quiet" small disabled={!avatar} onClick={() => setAvatar(null)}>
            Use my initial
          </Button>
        </section>
        <section className="picture-browse">
          <Field label="Search Pokémon" hideLabel type="search" placeholder="Search Pokémon" value={search} onValue={setSearch} />
          <SearchTags tags={POKEMON_TAGS} value={search} onValue={setSearch} />
          <div className="picture-all" style={onColor(color)}>
            {typed ? (
              <div className="picture-region">
                <h2>Matches</h2>
                {found.length === 0 ? <p className="muted">No Pokémon match.</p> : <Choices mons={found} avatar={avatar} onPick={setAvatar} />}
              </div>
            ) : (
              GROUPS.map((g) => (
                <div key={g.name} className="picture-region">
                  <h2>{g.name}</h2>
                  <Choices mons={g.all} avatar={avatar} onPick={setAvatar} />
                </div>
              ))
            )}
          </div>
        </section>
      </main>
      <div className="bottom-bar picture-bar">
        {error && (
          <p className="warning" role="alert">
            <Icon name="alert" /> {error}
          </p>
        )}
        <div className="button-row">
          <Button kind="outline" onClick={() => navigate('/settings')}>
            Cancel
          </Button>
          <Button disabled={busy} onClick={() => void save()}>
            Save
          </Button>
        </div>
      </div>
    </>
  );
}

/** Kept apart, so a new background doesn't draw hundreds of buttons again. */
const Choices = memo(function Choices({ mons, avatar, onPick }: { mons: Pokemon[]; avatar: string | null; onPick: (avatar: string) => void }) {
  return (
    <ul className="picture-grid">
      {mons.map((p) => (
        <li key={p.id}>
          <button type="button" className="on-color" aria-label={p.name} aria-pressed={avatar === valueOf(p)} onClick={() => onPick(valueOf(p))}>
            <PokemonPicture mon={p} size={96} />
          </button>
        </li>
      ))}
    </ul>
  );
});

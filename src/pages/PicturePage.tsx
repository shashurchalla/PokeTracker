import { useCallback, useState } from 'react';
import { Button } from '../components/Button';
import { Field } from '../components/Field';
import { Icon } from '../components/icons';
import { Avatar, Failed, PokemonPicture, TopBar, Waiting } from '../components/pieces';
import { SearchTags } from '../components/SearchTags';
import { store } from '../data/store';
import type { Profile } from '../data/store';
import { useAction } from '../data/useAction';
import { useLoad } from '../data/useLoad';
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
      <TopBar title="Profile picture" back="/settings" />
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

function Picker({ profile }: { profile: Profile }) {
  const [avatar, setAvatar] = useState(profile.avatar);
  const [color, setColor] = useState(profile.avatar_color);
  const [search, setSearch] = useState('');
  const [group, setGroup] = useState<(typeof GROUPS)[number] | null>(null);
  const page = matchMedia('(min-width: 900px)').matches ? 32 : 24;
  const [count, setCount] = useState(page);
  const { busy, error, act } = useAction();
  const typed = search.trim();
  const look = (v: string) => {
    setSearch(v);
    setCount(page);
  };
  const found: Pokemon[] = typed ? searchPokemon(typed).filter((p) => p.hasPicture) : (group?.all ?? []);
  const current = avatar ? POKEMON[Number(avatar.slice(8)) - 1] : undefined;
  const valueOf = (p: Pokemon) => `pokemon-${String(p.no).padStart(4, '0')}`;
  const own = !AVATAR_COLORS.some((c) => c.value === color);

  const save = async () => {
    if (await act(() => store.updateProfile({ avatar, avatar_color: color }))) navigate('/settings');
  };
  return (
    <main className="page-main picture">
      <section className="card picture-preview">
        <div className="picture-now">
          <Avatar profile={{ ...profile, avatar, avatar_color: color }} size={120} />
          <div>
            <h2>{profile.display_name}</h2>
            <p className="muted" role="status">
              {current ? nameOf(current.id) : 'Your initial'}
            </p>
          </div>
        </div>
        {avatar && (
          <Button kind="quiet" small onClick={() => setAvatar(null)}>
            Use my initial
          </Button>
        )}
        <h2>Background</h2>
        <div className="picture-colors" role="radiogroup" aria-label="Background">
          {AVATAR_COLORS.map((c) => (
            <label key={c.value}>
              <input type="radio" name="background" aria-label={c.name} checked={color === c.value} onChange={() => setColor(c.value)} />
              <span style={{ background: c.value }} />
            </label>
          ))}
          <label className={own ? 'picture-own picture-own-on' : 'picture-own'}>
            <input type="color" aria-label="Any other color" value={color.toLowerCase()} onChange={(e) => setColor(e.target.value.toUpperCase())} />
            <span style={own ? { background: color } : undefined}>
              <Icon name="plus" size={24} />
            </span>
          </label>
        </div>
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
      </section>
      <section className="picture-browse">
        <Field
          label="Search Pokémon"
          hideLabel
          type="search"
          placeholder="Search Pokémon"
          value={search}
          onValue={look}
        />
        <SearchTags tags={POKEMON_TAGS} value={search} onValue={look} />
        {!typed && !group && (
          <>
            <h2>Browse by region</h2>
            <ul className="picture-groups">
              {GROUPS.map((g) => (
                <li key={g.name}>
                  <button
                    type="button"
                    onClick={() => {
                      setGroup(g);
                      setCount(page);
                    }}
                  >
                    <strong>{g.name}</strong>
                    <span>{g.all.length}</span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        {(typed || group) && (
          <>
            <div className="picture-head">
              {!typed && (
                <Button kind="quiet" small onClick={() => setGroup(null)}>
                  <Icon name="back" size={18} /> Regions
                </Button>
              )}
              <h2>{typed ? 'Matches' : group!.name}</h2>
            </div>
            <ul className="picture-grid">
              {found.slice(0, count).map((p) => (
                <li key={p.id}>
                  <button type="button" aria-pressed={avatar === valueOf(p)} onClick={() => setAvatar(valueOf(p))}>
                    <PokemonPicture mon={p} size={72} />
                    <span>{p.name}</span>
                  </button>
                </li>
              ))}
            </ul>
            {found.length === 0 && <p className="muted">No Pokémon match.</p>}
            {found.length > count && (
              <Button kind="outline" onClick={() => setCount(count + page)}>
                Show more
              </Button>
            )}
          </>
        )}
      </section>
    </main>
  );
}

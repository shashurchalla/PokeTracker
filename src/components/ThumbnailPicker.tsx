import { useEffect, useState } from 'react';
import { store, StoreError } from '../data/store';
import { importPicture } from '../game/importPicture';
import { PlaceArt } from '../art/PlaceArt';
import { PICK_PLACES, placeOf } from '../game/looks';
import { Icon } from './icons';
import { capital, Thumbnail } from './pieces';
import './ThumbnailPicker.css';

/** A saved thumbnail, or a picture that's saved once the player confirms. */
export type PickedThumbnail = string | Blob;

export const saveThumbnail = (picked: PickedThumbnail) =>
  typeof picked === 'string' ? Promise.resolve(picked) : store.saveThumbnail(picked);

function NewPicture({ picture }: { picture: Blob }) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    const made = URL.createObjectURL(picture);
    setUrl(made);
    return () => URL.revokeObjectURL(made);
  }, [picture]);
  return <span className="thumbnail">{url && <img src={url} alt="" />}</span>;
}

export const PickedPicture = ({ picked, region }: { picked: PickedThumbnail; region?: string }) =>
  typeof picked === 'string' ? <Thumbnail thumbnail={picked} region={region} /> : <NewPicture picture={picked} />;

interface PickerProps {
  value: PickedThumbnail;
  onValue: (value: PickedThumbnail) => void;
  /** The run's region, for runs that still have a plain color. */
  region?: string;
}

export function ThumbnailPicker({ value, onValue, region }: PickerProps) {
  const [problem, setProblem] = useState<string | null>(null);
  const isPicture = typeof value !== 'string' || value.startsWith('image:');
  const shown = isPicture ? null : placeOf(value, region);

  const choose = async (file: File | undefined) => {
    if (!file) return;
    setProblem(null);
    try {
      onValue(await importPicture(file));
    } catch (error) {
      setProblem(error instanceof StoreError ? error.message : "That picture couldn't be used.");
    }
  };

  return (
    <div className="picker">
      <div className="picker-places" role="radiogroup" aria-label="Thumbnail">
        {PICK_PLACES.map((place) => (
          <label key={place} className="picker-place">
            <input type="radio" name="thumbnail" aria-label={capital(place)} checked={shown === place} onChange={() => onValue(`color:${place}`)} />
            <span className="tube">
              <PlaceArt place={place} tinted />
              {shown === place && (
                <span className="picker-check">
                  <Icon name="check" size={18} />
                </span>
              )}
            </span>
          </label>
        ))}
      </div>
      <label className="picker-import">
        <input
          type="file"
          accept="image/png,image/jpeg"
          onChange={(event) => {
            void choose(event.target.files?.[0]);
            event.target.value = '';
          }}
        />
        <span className="button">
          <Icon name="picture" /> {isPicture ? 'Pick another picture' : 'Import your own picture'}
        </span>
      </label>
      <p className="muted">PNG or JPEG, up to 10 MB. It’s cut to fit, around its middle.</p>
      {isPicture && <p className="muted">Your own picture is picked.</p>}
      {problem && (
        <p className="warning" role="alert">
          <Icon name="alert" /> {problem}
        </p>
      )}
    </div>
  );
}

import { CARTRIDGE_COLORS } from '../data/store';
import type { CartridgeColor, PlayStyle } from '../data/store';
import { shellOf } from './Cartridge';
import { Icon } from './icons';
import { capital } from './pieces';
import './CartridgeColors.css';

interface CartridgeColorsProps {
  value: CartridgeColor | null;
  onValue: (value: CartridgeColor | null) => void;
  style: PlayStyle;
}

export function CartridgeColors({ value, onValue, style }: CartridgeColorsProps) {
  return (
    <div className="shells" role="radiogroup" aria-label="Cartridge color">
      {[null, ...CARTRIDGE_COLORS].map((color) => (
        <label key={color ?? 'style'} className={color ? 'shell' : 'shell shell-style'}>
          <input type="radio" name="cartridge-color" checked={value === color} onChange={() => onValue(color)} />
          <span className={`cartridge ${shellOf(style, color)}`} aria-hidden="true">
            <span className="cartridge-grip" />
            {value === color && (
              <span className="shell-check">
                <Icon name="check" size={18} />
              </span>
            )}
            <span className="cartridge-pins" />
          </span>
          <span className="shell-name">{color ? capital(color) : 'Match the play style'}</span>
        </label>
      ))}
    </div>
  );
}

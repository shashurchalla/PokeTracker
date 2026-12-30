import { useState } from 'react';
import { newId } from '../data/ids';
import { LIMITS } from '../data/store';
import type { NewRun, PlayStyle } from '../data/store';
import { rulesFor } from '../game/rules';
import { Button } from './Button';
import { Field } from './Field';
import { Icon } from './icons';
import { Switch } from './Switch';
import './RuleSwitches.css';

export interface RuleChoice {
  rule_key: string;
  /** Only for the player's own rules. */
  label: string | null;
  enabled: boolean;
}

/** Every rule for a PlayStyle, with the given ones on. */
export const choicesFor = (on: readonly string[], style: PlayStyle): RuleChoice[] =>
  rulesFor(style).map((r) => ({ rule_key: r.key, label: null, enabled: on.includes(r.key) }));

export const toNewRules = (choices: RuleChoice[]): NewRun['rules'] => choices;

export function RuleSwitches({ style, choices, onChoices }: { style: PlayStyle; choices: RuleChoice[]; onChoices: (choices: RuleChoice[]) => void }) {
  const [own, setOwn] = useState('');
  const set = (key: string, enabled: boolean) => onChoices(choices.map((c) => (c.rule_key === key ? { ...c, enabled } : c)));
  const add = () => {
    if (!own.trim()) return;
    onChoices([...choices, { rule_key: `own_${newId().replaceAll('-', '').slice(0, 16)}`, label: own.trim(), enabled: true }]);
    setOwn('');
  };
  return (
    <div className="rule-switches">
      {rulesFor(style).map((rule) => (
        <div key={rule.key} className="rule-switch">
          <Switch
            label={rule.name}
            hint={rule.found && rule.key !== 'first' ? `${rule.text} Checked by the app.` : rule.text}
            checked={choices.find((c) => c.rule_key === rule.key)?.enabled ?? false}
            onChecked={(on) => set(rule.key, on)}
          />
        </div>
      ))}
      {choices
        .filter((c) => c.label !== null)
        .map((c) => (
          <div key={c.rule_key} className="rule-switch rule-switch-own">
            <Switch label={c.label!} hint="Your own rule." checked={c.enabled} onChecked={(on) => set(c.rule_key, on)} />
            <button
              type="button"
              className="icon-button"
              aria-label={`Remove ${c.label}`}
              onClick={() => onChoices(choices.filter((x) => x.rule_key !== c.rule_key))}
            >
              <Icon name="close" size={18} />
            </button>
          </div>
        ))}
      <form
        className="rule-own"
        onSubmit={(event) => {
          event.preventDefault();
          add();
        }}
      >
        <Field label="Add your own rule" placeholder="For example, no legendaries" maxLength={LIMITS.ruleLabel} value={own} onValue={setOwn} />
        <Button type="submit" kind="quiet" disabled={!own.trim()}>
          Add
        </Button>
      </form>
    </div>
  );
}

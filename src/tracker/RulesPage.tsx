import { useState } from 'react';
import { Button, ButtonLink } from '../components/Button';
import { Icon } from '../components/icons';
import type { IconName } from '../components/icons';
import { Lamp } from '../components/instruments';
import { choicesFor, RuleSwitches } from '../components/RuleSwitches';
import { ReportSheet } from '../components/Together';
import type { RuleChoice } from '../components/RuleSwitches';
import { store } from '../data/store';
import { rulesFor } from '../game/rules';
import type { RuleKind } from '../game/rules';
import { navigate } from '../router';
import { Layout } from './Layout';
import { BreakList } from './players';
import { useRun } from './RunContext';
import './RulesPage.css';

const KIND_NAMES: Record<RuleKind, string> = { Linking: 'Linking', Catching: 'Catching', Battling: 'Battling', Own: 'Your own' };

interface Tile {
  key: string;
  name: string;
  text: string;
  kind: RuleKind;
  icon: IconName;
  on: boolean;
}

export function RulesPage() {
  const { run, rules, isCreator, me, together, everyoneOpen, act } = useRun();
  const [reporting, setReporting] = useState(false);
  const broken = (key: string) => (together ? everyoneOpen.breaks.filter((b) => b.rule_key === key).length : 0);
  const [selected, setSelected] = useState('first');
  const enabled = new Set(rules.filter((r) => r.enabled).map((r) => r.rule_key));
  const tiles: Tile[] = [
    ...rulesFor(run.play_style).map((r) => ({ key: r.key, name: r.name, text: r.text, kind: r.kind, icon: r.icon, on: enabled.has(r.key) })),
    ...rules
      .filter((r) => r.label !== null)
      .map((r) => ({ key: r.rule_key, name: r.label!, text: 'Your own rule.', kind: 'Own' as const, icon: 'pencil' as const, on: r.enabled })),
  ];
  const shown = tiles.find((t) => t.key === selected) ?? tiles[0]!;
  const kinds = [...new Set(tiles.map((t) => t.kind))];
  return (
    <Layout
      title="Rules"
      section="rules"
      action={
        isCreator && (
          <ButtonLink to={`/run/${run.id}/rules/edit`} kind="outline" small>
            Edit<span className="hidden-text"> rules</span>
          </ButtonLink>
        )
      }
      asideFrom="page"
      aside={
        <section className="card rule-detail" aria-live="polite">
          <div>
            <span className="rule-icon" data-off={!shown.on || undefined}>
              <Icon name={shown.icon} size={34} />
            </span>
            <div>
              <h2>{shown.name}</h2>
            </div>
          </div>
          <p>{shown.text}</p>
          <p className="muted">{shown.on ? (shown.key === 'first' || shown.key === 'link' ? 'This rule is on, and the app carries it out.' : 'This rule is on. It’s a reminder, so the app never stops you.') : 'This rule is off for this run.'}</p>
          {together && shown.key !== 'link' && <BreakList ruleKey={shown.key} />}
          {together && me !== null && (
            <Button kind="outline" onClick={() => setReporting(true)}>
              Report a broken rule
            </Button>
          )}
        </section>
      }
    >
      <div className="card rule-groups">
        {kinds.map((k) => (
          <section key={k} className="rule-group">
            <h2>{KIND_NAMES[k]}</h2>
            <ul>
              {tiles
                .filter((t) => t.kind === k)
                .map((t) => (
                  <li key={t.key}>
                    <button type="button" className="rule-tile" data-off={!t.on || undefined} aria-pressed={t.key === shown.key} onClick={() => setSelected(t.key)}>
                      {broken(t.key) > 0 && (
                        <span className="rule-broken">
                          {broken(t.key)}
                          <span className="hidden-text"> broken</span>
                        </span>
                      )}
                      {!t.on && <span className="rule-off">Off</span>}
                      <Lamp on={!t.on ? 'off' : broken(t.key) > 0 ? 'broken' : 'on'} />
                      <Icon name={t.icon} size={34} />
                      <span className="rule-tile-name">{t.name}</span>
                    </button>
                  </li>
                ))}
            </ul>
          </section>
        ))}
      </div>
      {reporting && <ReportSheet run={run} ruleKey={shown.on ? shown.key : undefined} onClose={() => setReporting(false)} onDone={() => void act(async () => {})} />}
    </Layout>
  );
}

export function EditRulesPage() {
  const { run, rules, act } = useRun();
  const [choices, setChoices] = useState<RuleChoice[]>(() => [
    ...choicesFor(rules.filter((r) => r.enabled).map((r) => r.rule_key), run.play_style),
    ...rules.filter((r) => r.label !== null).map(({ rule_key, label, enabled }) => ({ rule_key, label, enabled })),
  ]);
  const [busy, setBusy] = useState(false);
  const back = `/run/${run.id}/rules`;
  const save = async () => {
    setBusy(true);
    const done = await act(async () => {
      for (const c of choices) {
        const was = rules.find((r) => r.rule_key === c.rule_key);
        if (was ? was.enabled !== c.enabled : c.enabled || c.label !== null) await store.setRule({ run_id: run.id, ...c });
      }
      for (const r of rules) {
        if (r.label !== null && !choices.some((c) => c.rule_key === r.rule_key)) await store.deleteRule(run.id, r.rule_key);
      }
    });
    setBusy(false);
    if (done) navigate(back, { replace: true });
  };
  return (
    <Layout
      title="Edit rules"
      section="rules"
      back={back}
      bar={
        <div className="button-row">
          <Button kind="outline" onClick={() => navigate(back)}>
            Cancel
          </Button>
          <Button disabled={busy} onClick={() => void save()}>
            Save rules
          </Button>
        </div>
      }
    >
      <RuleSwitches style={run.play_style} choices={choices} onChoices={setChoices} />
    </Layout>
  );
}

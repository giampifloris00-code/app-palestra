import { useLiveQuery } from 'dexie-react-hooks';
import { entriesOf } from '../../db/repositories';
import { sum } from '../../domain/nutrition';
import { formatWhole } from '../../domain/numbers';
import { remainingText } from '../nutrition/Summary';
import { useEnergy } from '../nutrition/useEnergy';

export function CaloriesCard({ today }: { today: string }) {
  const entries = useLiveQuery(() => entriesOf(today), [today]);
  const energy = useEnergy(today);
  if (!entries || energy === undefined) return null;
  const total = sum(entries.map((e) => e.nutrients));
  const eaten = `${formatWhole(total.kcal)} kcal mangiate`;

  let title = entries.length > 0 ? eaten : 'Registra cosa mangi';
  let detail = entries.length > 0 ? 'Apri il diario' : 'Diario, codici a barre e ricette';
  if (energy) {
    const { target } = energy;
    const [amount, words] = remainingText(total.kcal, target.kcal);
    const protein = Math.round(target.protein) - Math.round(total.protein);
    title = words === 'oltre' ? `${amount} kcal oltre` : `${amount} kcal rimaste`;
    detail = `${protein > 0 ? `Mancano ${formatWhole(protein)} g di proteine` : 'Proteine raggiunte'} · obiettivo stimato ${formatWhole(target.kcal)}`;
  }
  return (
    <a className="card today-link" href="#/nutrizione">
      <span><strong>{title}</strong><small>{detail}</small></span><b className="chevron" aria-hidden="true">›</b>
    </a>
  );
}

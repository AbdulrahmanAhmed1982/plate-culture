import { useI18n } from '../i18n';
import { VEHICLES, type VehicleType } from '../data/types';
import Icon from './Icon';

/** Car or motorcycle, at the top of the plate forms. */
export default function VehicleField({ value, onChange }: { value: VehicleType; onChange: (v: VehicleType) => void }) {
  const { u } = useI18n();
  return (
    <div className="veh-switch veh-field" role="group" aria-label={u.vehicle.label} data-testid="vehicle-field">
      {VEHICLES.map((v) => (
        <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)} data-value={v}><Icon name={v} /><b>{v === 'bike' ? u.vehicle.oneBike : u.vehicle.oneCar}</b></button>
      ))}
    </div>
  );
}

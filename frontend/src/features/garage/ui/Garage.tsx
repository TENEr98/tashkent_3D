import { useState } from 'react';
import { colourName, GARAGE, type Ride } from '../../../entities/car/index.ts';

/** Which car to sit down in, and of what colour. */
export function Garage({ ride, onDrive }: { ride: Ride; onDrive(ride: Ride): void }) {
  const [chosen, setChosen] = useState(ride);
  const car = GARAGE.find(c => c.model === chosen.model)!;
  return (
    <form className="garage" aria-label="Гараж" onSubmit={e => { e.preventDefault(); onDrive(chosen); }}>
      <fieldset className="cars">
        <legend>На чём поедем</legend>
        {GARAGE.map(({ model, name, colours }) => (
          <label key={model}>
            <input type="radio" name="car" checked={model === chosen.model} onChange={() => setChosen({ model, colour: colours[0] })} autoFocus={model === ride.model} />
            {name}
          </label>
        ))}
      </fieldset>
      <fieldset className="paints">
        <legend>Цвет: {colourName(chosen.colour)}</legend>
        {car.colours.map(css => (
          <label key={css} title={colourName(css)} style={{ background: css }}>
            <input type="radio" name="colour" aria-label={colourName(css)} checked={css === chosen.colour} onChange={() => setChosen({ ...chosen, colour: css })} />
          </label>
        ))}
      </fieldset>
      <p>{car.note ?? `До ${car.top} км/ч, до сотни за ${car.brisk.toLocaleString('ru')} с`}</p>
      <button>Поехать</button>
    </form>
  );
}

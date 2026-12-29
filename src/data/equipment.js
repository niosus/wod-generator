/**
 * Equipment catalog. Append-only: setup links store each item by its position
 */
const EQUIPMENT_CATALOG = [
  { id: 'bodyweight', name: 'Bodyweight / Floor' },
  { id: 'running_area', name: 'Running Area' },
  { id: 'pullup_bar', name: 'Pull-Up Bar' },
  { id: 'gym_rings', name: 'Gymnastic Rings' },
  { id: 'parallel_bars', name: 'Parallel / Dip Bars' },
  { id: 'kettlebell', name: 'Kettlebell' },
  { id: 'dumbbell', name: 'Dumbbells' },
  { id: 'barbell', name: 'Barbell & Plates' },
  { id: 'bike_erg', name: 'BikeErg / AirBike' },
  { id: 'row_erg', name: 'RowErg / Rower' },
  { id: 'ski_erg', name: 'SkiErg' },
  { id: 'jump_rope', name: 'Jump Rope' },
  { id: 'plyo_box', name: 'Plyo Box' },
  { id: 'wall_ball', name: 'Wall Ball & Target' },
  { id: 'bench', name: 'Bench' }
];

const nameById = new Map(EQUIPMENT_CATALOG.map((e) => [e.id, e.name]));

/** Everything a move needs: its main gear, then the second kind it `needs`, if any. */
export const gearOf = (mov) => (mov.needs ? [mov.equipment, mov.needs] : [mov.equipment]);

/** The names of everything a move needs, e.g. "Dumbbells + Bench". */
export const gearNames = (mov) =>
  gearOf(mov)
    .map((id) => nameById.get(id))
    .filter(Boolean)
    .join(' + ');

export { EQUIPMENT_CATALOG };

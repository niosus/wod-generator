/**
 * Equipment catalog. Append-only: setup links store each item by its position
 */
const EQUIPMENT_CATALOG = [
  { id: 'bodyweight', name: 'Bodyweight / Floor', icon: 'user-check' },
  { id: 'running_area', name: 'Running Area', icon: 'footprints' },
  { id: 'pullup_bar', name: 'Pull-Up Bar', icon: 'grip-horizontal' },
  { id: 'gym_rings', name: 'Gymnastic Rings', icon: 'circle-dot' },
  { id: 'parallel_bars', name: 'Parallel / Dip Bars', icon: 'grip-vertical' },
  { id: 'kettlebell', name: 'Kettlebell', icon: 'kettlebell' },
  { id: 'dumbbell', name: 'Dumbbells', icon: 'dumbbell' },
  { id: 'barbell', name: 'Barbell & Plates', icon: 'barbell' },
  { id: 'bike_erg', name: 'BikeErg / AirBike', icon: 'bike' },
  { id: 'row_erg', name: 'RowErg / Rower', icon: 'waves' },
  { id: 'ski_erg', name: 'SkiErg', icon: 'wind' },
  { id: 'jump_rope', name: 'Jump Rope', icon: 'activity' },
  { id: 'plyo_box', name: 'Plyo Box', icon: 'box' },
  { id: 'wall_ball', name: 'Wall Ball & Target', icon: 'target' },
  { id: 'bench', name: 'Bench', icon: 'bench' }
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

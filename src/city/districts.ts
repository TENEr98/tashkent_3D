/** The twelve districts of Tashkent: the Russian name, as sites.json has it, and the id used in data and addresses. */
export const DISTRICT_IDS: Record<string, string> = {
  Алмазарский: 'olmazor', Бектимирский: 'bektemir', Мирабадский: 'mirobod', 'Мирзо-Улугбекский': 'mirzo-ulugbek', Сергелийский: 'sergeli', Учтепинский: 'uchtepa',
  Чиланзарский: 'chilonzor', Шайхантахурский: 'shayxontohur', Юнусабадский: 'yunusobod', Яккасарайский: 'yakkasaroy', Яшнабадский: 'yashnobod', Янгихаётский: 'yangihayot',
};

/** One entry of public/city/districts.json: `p` are the outer rings in metres of the city. */
export interface District {
  id: string;
  name: string;
  uz: string;
  p: [x: number, z: number][][];
}

export function districtOf(districts: District[], x: number, z: number): District | null {
  return districts.find(({ p }) => {
    let hit = false;
    for (const ring of p) for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [ax, az] = ring[i];
      const [bx, bz] = ring[j];
      if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) hit = !hit;
    }
    return hit;
  }) ?? null;
}

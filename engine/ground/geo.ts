/** Between places on Earth and metres of a city: x east, z south of its middle. A plane is good enough for the size of a city. */
export function projection({ lat: lat0, lon: lon0 }: { lat: number; lon: number }) {
  const [mx, mz] = [111_320 * Math.cos((lat0 * Math.PI) / 180), 111_195];
  return {
    project: (lon: number, lat: number): [x: number, z: number] => [(lon - lon0) * mx, (lat0 - lat) * mz],
    unproject: (x: number, z: number): [lon: number, lat: number] => [lon0 + x / mx, lat0 - z / mz],
  };
}

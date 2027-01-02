export type TroubleKind = 'network' | 'graphics' | 'webgl';

/** What went wrong while the city was already being built: the machine gave up, or a file did not come. */
export const troubleOf = (error: unknown): TroubleKind =>
  error instanceof RangeError || /memory|allocation|webgl|context/i.test(String(error)) ? 'graphics' : 'network';

/** Addresses of pages, mail and every number but the answer of the server: the name of a file of the city is the square the visitor looks at. */
const anonymous = (text: string) =>
  text.replace(/\b[a-z]+:\/\/\S+/gi, '…').replace(/\S+@\S+/g, '…').replace(/#\S+/g, '…').replace(/(?<!HTTP )(?<!\d)-?\d+([._,]-?\d+)*/g, 'N').slice(0, 200);

export interface Seen { kind: TroubleKind; error: unknown; browser: string; screen: [width: number, height: number, ratio: number]; card: string; time: Date }

/** What a visitor may pass on to us. It is only shown and copied: nothing is sent by itself. */
export const report = ({ kind, error, browser, screen: [width, height, ratio], card, time }: Seen) =>
  [
    'Живой Ташкент: отчёт о сбое',
    `Случилось: ${{ network: 'файл не пришёл', graphics: 'память или видеокарта', webgl: '3D не включилось' }[kind]}`,
    `Подробность: ${anonymous(error instanceof Error ? `${error.name}: ${error.message}` : String(error))}`,
    `Браузер: ${browser}`,
    `Экран: ${width}×${height}, плотность ${ratio}`,
    `Видеокарта: ${card || 'неизвестна'}`,
    `Время: ${time.toISOString()}`,
  ].join('\n');

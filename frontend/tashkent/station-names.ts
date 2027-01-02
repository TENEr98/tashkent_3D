import type { Stop } from '../../engine/metro/line.ts';
import type { Place } from '../../engine/metro/signs.ts';

// How the stations are called: in Uzbek, in both of its alphabets, and in Russian. Keys are the names on the map, in transport.json.

export interface Names { /** Uzbek, as on the signs of today. */ uz: string; /** Uzbek in Cyrillic letters, as on many of the older walls. */ cyr: string; ru: string }

export const STATION_NAMES: Record<string, Names> = {
  // Chilonzor
  Чинара: { uz: 'Chinor', cyr: 'Чинор', ru: 'Чинор' },
  Янгихаёт: { uz: 'Yangihayot', cyr: 'Янгиҳаёт', ru: 'Янгихаёт' },
  Сергели: { uz: 'Sergeli', cyr: 'Сергели', ru: 'Сергели' },
  Узгариш: { uz: "O'zgarish", cyr: 'Ўзгариш', ru: 'Узгариш' },
  Чаштепа: { uz: 'Choshtepa', cyr: 'Чоштепа', ru: 'Чаштепа' },
  Алмазар: { uz: 'Olmazor', cyr: 'Олмазор', ru: 'Алмазар' },
  Чиланзар: { uz: 'Chilonzor', cyr: 'Чилонзор', ru: 'Чиланзар' },
  'Мирзо Улугбек': { uz: "Mirzo Ulug'bek", cyr: 'Мирзо Улуғбек', ru: 'Мирзо Улугбек' },
  Новза: { uz: 'Novza', cyr: 'Новза', ru: 'Новза' },
  'Миллий Бог': { uz: "Milliy bog'", cyr: 'Миллий боғ', ru: 'Миллий бог' },
  'Дружба Народов': { uz: "Xalqlar do'stligi", cyr: 'Халқлар дўстлиги', ru: 'Дружба народов' },
  Пахтакор: { uz: 'Paxtakor', cyr: 'Пахтакор', ru: 'Пахтакор' },
  'Мустакиллик майдони': { uz: 'Mustaqillik maydoni', cyr: 'Мустақиллик майдони', ru: 'Мустакиллик майдони' },
  'Сквер Амира Тимура': { uz: 'Amir Temur xiyoboni', cyr: 'Амир Темур хиёбони', ru: 'Сквер Амира Темура' },
  'Хамид Алимджан': { uz: 'Hamid Olimjon', cyr: 'Ҳамид Олимжон', ru: 'Хамид Алимджан' },
  Пушкин: { uz: 'Pushkin', cyr: 'Пушкин', ru: 'Пушкин' },
  'Буюк Ипак Йули': { uz: "Buyuk ipak yo'li", cyr: 'Буюк ипак йўли', ru: 'Буюк ипак йули' },
  // O'zbekiston
  Беруни: { uz: 'Beruniy', cyr: 'Беруний', ru: 'Беруни' },
  Тинчлик: { uz: 'Tinchlik', cyr: 'Тинчлик', ru: 'Тинчлик' },
  Чорсу: { uz: 'Chorsu', cyr: 'Чорсу', ru: 'Чорсу' },
  'Гафур Гулям': { uz: "G'afur G'ulom", cyr: 'Ғафур Ғулом', ru: 'Гафур Гулям' },
  'Алишер Навои': { uz: 'Alisher Navoiy', cyr: 'Алишер Навоий', ru: 'Алишер Навои' },
  Узбекистан: { uz: "O'zbekiston", cyr: 'Ўзбекистон', ru: 'Узбекистан' },
  Космонавтов: { uz: 'Kosmonavtlar', cyr: 'Космонавтлар', ru: 'Космонавтов' },
  Айбек: { uz: 'Oybek', cyr: 'Ойбек', ru: 'Айбек' },
  Ташкент: { uz: 'Toshkent', cyr: 'Тошкент', ru: 'Ташкент' },
  Машиносозлар: { uz: 'Mashinasozlar', cyr: 'Машинасозлар', ru: 'Машинасозлар' },
  Дустлик: { uz: "Do'stlik", cyr: 'Дўстлик', ru: 'Дустлик' },
  // Yunusobod
  Туркистан: { uz: 'Turkiston', cyr: 'Туркистон', ru: 'Туркистан' },
  Юнусабад: { uz: 'Yunusobod', cyr: 'Юнусобод', ru: 'Юнусабад' },
  Шахристан: { uz: 'Shahriston', cyr: 'Шаҳристон', ru: 'Шахристан' },
  Бадамзар: { uz: 'Bodomzor', cyr: 'Бодомзор', ru: 'Бадамзар' },
  Минор: { uz: 'Minor', cyr: 'Минор', ru: 'Минор' },
  'Абдулла Кадыри': { uz: 'Abdulla Qodiriy', cyr: 'Абдулла Қодирий', ru: 'Абдулла Кадыри' },
  // The y and c in the first word are Latin letters in the map itself.
  'Юнyc Раджаби': { uz: 'Yunus Rajabiy', cyr: 'Юнус Ражабий', ru: 'Юнус Раджаби' },
  'Минг Урик': { uz: "Ming O'rik", cyr: 'Минг Ўрик', ru: 'Минг Урик' },
  // The ring
  Технопарк: { uz: 'Texnopark', cyr: 'Технопарк', ru: 'Технопарк' },
  Яшнабад: { uz: 'Yashnobod', cyr: 'Яшнобод', ru: 'Яшнабад' },
  Тузель: { uz: 'Tuzel', cyr: 'Тузель', ru: 'Тузель' },
  Алмас: { uz: 'Olmos', cyr: 'Олмос', ru: 'Алмас' },
  Рахат: { uz: 'Rohat', cyr: 'Роҳат', ru: 'Рохат' },
  Янгиабад: { uz: 'Yangiobod', cyr: 'Янгиобод', ru: 'Янгиабад' },
  Куйлюк: { uz: "Qo'yliq", cyr: 'Қўйлиқ', ru: 'Куйлюк' },
  Матонат: { uz: 'Matonat', cyr: 'Матонат', ru: 'Матонат' },
  Киёт: { uz: 'Qiyot', cyr: 'Қиёт', ru: 'Киёт' },
  Таларык: { uz: 'Tolariq', cyr: 'Толариқ', ru: 'Таларык' },
  Ханабад: { uz: 'Xonobod', cyr: 'Хонобод', ru: 'Ханабад' },
  Курувчилар: { uz: 'Quruvchilar', cyr: 'Қурувчилар', ru: 'Курувчилар' },
  Туран: { uz: 'Turon', cyr: 'Турон', ru: 'Туран' },
  Кипчак: { uz: 'Qipchoq', cyr: 'Қипчоқ', ru: 'Кипчак' },
};

/** All three, or the name of the map where nobody has written them down. */
export const namesOf = (name: string): Names => STATION_NAMES[name] ?? { uz: name, cyr: name, ru: name };
/** What the signs of a station have to know. */
export const placeOf = (stop: Stop): Place => ({
  colour: stop.line.colour, here: stop.line.stops.indexOf(stop),
  stops: stop.line.stops.map(({ name, change }) => ({ ...namesOf(name), change: change.map(to => ({ uz: namesOf(to.name).uz, colour: to.line.colour })) })),
});

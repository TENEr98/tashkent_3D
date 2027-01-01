const LATIN: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p',
  р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 's', ч: 'ch', ш: 'sh', щ: 'sh', ъ: '', ы: 'i', ь: '', э: 'e', ю: 'yu', я: 'ya', ў: 'o', қ: 'q', ғ: 'g', ҳ: 'h',
  // The Latin letters of the reform that is still being argued about.
  ō: 'o', ḡ: 'g', ş: 'sh', ç: 'ch',
};

/** One spelling for Russian, Uzbek Latin and Uzbek Cyrillic, so "Чорсу" finds "Chorsu bozori". */
export const normalize = (text: string) =>
  text
    .toLowerCase()
    .replace(/[а-яёўқғҳōḡşç]/g, c => LATIN[c] ?? c)
    .replace(/['’‘ʻʼ`"«»]/g, '')
    .replace(/kh|x/g, 'h')
    .replace(/q/g, 'k');

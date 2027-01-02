/** One model in models/about.json. Names, authors and licences are written by hand, the rest by tools/checks/models-list.ts. */
export interface About { title: string; author: string; licence: string; url?: string; changes?: string; /** Why a file is heavier than usual. */ why?: string; bytes: number; triangles: number }

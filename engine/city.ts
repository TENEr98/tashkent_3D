import type { Landmark } from './ground/landmark.ts';
import type { Occasion } from './people/errands.ts';
import type { Fencing } from './ground/lots.ts';
import type { Greenery } from './ground/planting.ts';
import type { YardThing } from './ground/yard.ts';
import type { Livery } from './models/bus.ts';
import type { Species } from './models/models.ts';
import type { Entrance } from './metro/stationEntrances.ts';
import type { Car } from './traffic/cars.ts';

/**
 * All that the engine is told about a city. Houses, roads, trees and lines it finds in the data made from the map;
 * this is what no map knows. The first three are needed, the rest may be left out.
 */
export interface City {
  name: string;
  /** The middle, where x and z are 0, and hours ahead of Greenwich. Sun, moon, stars and weather are those of this place. */
  at: { lat: number; lon: number; zone: number };
  /** Gives a file of the city's data by name: index.json, overview.json, 0_-1.json. What lies in them: types.ts. */
  load<T>(file: string, signal?: AbortSignal): Promise<T>;

  /** Places built by hand or loaded from a model. The plain houses of the map make room for them. */
  landmarks?: Landmark[];
  /** Streets of private houses, which the engine finds by itself, are lined with such walls and gates; without this the houses stand open. */
  walls?: Fencing;
  /** Blocks of flats have benches, swings and washing lines in every city; this stands before a door here and there. */
  flowerbed?: YardThing & { /** On the ground, metres. */ room: [across: number, along: number] };
  /** Which trees grow where, and when they bloom and turn; without this all kinds grow everywhere. */
  trees?: Greenery;
  /** What is known about the stadiums of the map, by name. */
  stadiums?: Record<string, string>;
  /** What drives in the streets. */
  cars?: Car[];
  /** How its buses are painted. */
  buses?: Livery;
  /** Birds one meets here. */
  birds?: Species[];
  metro?: {
    /** How one goes in from the street; open stairs otherwise. */
    entrance?(station: string, line: string): Entrance;
    /** Seconds between trains, by line; five minutes otherwise. */
    intervals?: Record<string, number>;
    /** The words over the way out. */
    exit?: string;
    /** O'clock when the stations of a line open and shut, more than 24 when the night goes on into the next day; always open otherwise. */
    hours?(line: string, date?: string): [opens: number, shuts: number];
    /** What the plate on a shut gate says, and under it when it opens. */
    shut?: [text: string, opens: string];
    /** Stations of different lines joined by a passage. */
    changes?: [string, string][];
    /** In the cars: the number on the wall, two lines on the glass of the doors, and four pictures for the frames on the walls, drawn on paper of this size. */
    car?: { number: string; doors: [string, string]; poster?(paper: CanvasRenderingContext2D, width: number, height: number, n: number): void };
    /** What is said aloud, in every language it is said in: the doors shut and this station is next, this station is there, this is the last one. */
    says?(what: 'closing' | 'arrives' | 'last', station: string): { lang: string; text: string }[];
  };
  /** Feasts of that day in the places of the city, which call people together; asked once the city stands, and again when the date changes. */
  occasions?(date: string): Promise<Occasion[]>;
  /** Public holidays that keep their date, month and day: 03-21. */
  holidays?: string[];
  newYear?: {
    /** Where the main tree stands. */
    tree: { x: number; z: number };
    /** Squares from which the rockets rise at midnight. */
    rockets: [x: number, z: number][];
  };
  /** Months from and to in which the fountains play. */
  fountains?: [from: number, to: number];
  signs?: {
    posters?: [text: string, back: string, ink: string][];
    /** Two lines parted by a slash. */
    hospital?: string;
    police?: string;
    fire?: string;
    /** Over a car wash. */
    wash?: string;
  };
  /** What a ride in a taxi costs. */
  fare?: { money: string; start: number; metre: number; /** Taken off for a crash. */ crash: number; /** Rounded to this. */ step: number };
}

/** The city on the screen. shortcut: one city on a page, make it a field of CityScene when there have to be two. */
export let city: City = { name: '', at: { lat: 0, lon: 0, zone: 0 }, load: file => Promise.reject(new Error(`${file}: no city is open, call open(city) first`)) };
/** To be called once, before anything of the engine is used. */
export const open = (one: City) => { city = one; };

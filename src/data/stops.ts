import type { LatLon } from '../domain/types.js';

export interface SeedStop extends LatLon {
  id: string;
  name: string;
  nameBn?: string;
  city: string;
  district: string;
}

/**
 * Curated stops. Coordinates are the practical boarding point (terminal or
 * the main junction a bus actually stops at), not the district centroid.
 *
 * This is deliberately a small, hand-checked set: a wrong coordinate here would
 * silently skew every recommendation downstream.
 */
export const STOPS: SeedStop[] = [
  // ---- Dhaka ----
  { id: 'dhaka-mohakhali', name: 'Dhaka (Mohakhali)', nameBn: 'ঢাকা (মহাখালী)', city: 'Dhaka', district: 'Dhaka', lat: 23.7776, lon: 90.405 },
  { id: 'dhaka-gabtoli', name: 'Dhaka (Gabtoli)', nameBn: 'ঢাকা (গাবতলী)', city: 'Dhaka', district: 'Dhaka', lat: 23.79, lon: 90.34 },
  { id: 'dhaka-sayedabad', name: 'Dhaka (Sayedabad)', nameBn: 'ঢাকা (সায়েদাবাদ)', city: 'Dhaka', district: 'Dhaka', lat: 23.71, lon: 90.43 },

  // ---- Chattogram division ----
  { id: 'cumilla', name: 'Cumilla', nameBn: 'কুমিল্লা', city: 'Cumilla', district: 'Cumilla', lat: 23.4607, lon: 91.1809 },
  { id: 'feni', name: 'Feni', nameBn: 'ফেনী', city: 'Feni', district: 'Feni', lat: 23.0159, lon: 91.3976 },
  { id: 'chattogram-oxygen', name: 'Chattogram (Oxygen Mor)', nameBn: 'চট্টগ্রাম (অক্সিজেন মোড়)', city: 'Chattogram', district: 'Chattogram', lat: 22.39, lon: 91.79 },
  { id: 'chattogram-agrabad', name: 'Chattogram (Agrabad)', nameBn: 'চট্টগ্রাম (আগ্রাবাদ)', city: 'Chattogram', district: 'Chattogram', lat: 22.325, lon: 91.8 },
  { id: 'chakaria', name: "Chakaria", nameBn: 'চকরিয়া', city: 'Cox\'s Bazar', district: "Cox's Bazar", lat: 21.7833, lon: 92.0833 },
  { id: 'coxsbazar', name: "Cox's Bazar", nameBn: 'কক্সবাজার', city: "Cox's Bazar", district: "Cox's Bazar", lat: 21.4272, lon: 92.0058 },

  // ---- Sylhet division ----
  { id: 'narsingdi', name: 'Narsingdi', nameBn: 'নরসিংদী', city: 'Narsingdi', district: 'Narsingdi', lat: 23.92, lon: 90.715 },
  { id: 'bhairab', name: 'Bhairab', nameBn: 'ভৈরব', city: 'Kishoreganj', district: 'Kishoreganj', lat: 24.05, lon: 90.98 },
  { id: 'sylhet', name: 'Sylhet (Kadamtali)', nameBn: 'সিলেট (কদমতলী)', city: 'Sylhet', district: 'Sylhet', lat: 24.8949, lon: 91.8687 },

  // ---- Rajshahi division ----
  { id: 'tangail', name: 'Tangail', nameBn: 'টাঙ্গাইল', city: 'Tangail', district: 'Tangail', lat: 24.2513, lon: 89.9167 },
  { id: 'sirajganj', name: 'Sirajganj', nameBn: 'সিরাজগঞ্জ', city: 'Sirajganj', district: 'Sirajganj', lat: 24.4534, lon: 89.7007 },
  { id: 'bogura', name: 'Bogura', nameBn: 'বগুড়া', city: 'Bogura', district: 'Bogura', lat: 24.8465, lon: 89.3779 },
  { id: 'rajshahi', name: 'Rajshahi', nameBn: 'রাজশাহী', city: 'Rajshahi', district: 'Rajshahi', lat: 24.3745, lon: 88.6042 },

  // ---- Khulna division ----
  { id: 'faridpur', name: 'Faridpur', nameBn: 'ফরিদপুর', city: 'Faridpur', district: 'Faridpur', lat: 23.607, lon: 89.8429 },
  { id: 'rajbari', name: 'Rajbari', nameBn: 'রাজবাড়ী', city: 'Rajbari', district: 'Rajbari', lat: 23.7574, lon: 89.6445 },
  { id: 'jashore', name: 'Jashore', nameBn: 'যশোর', city: 'Jashore', district: 'Jashore', lat: 23.1665, lon: 89.2081 },
  { id: 'khulna', name: 'Khulna', nameBn: 'খুলনা', city: 'Khulna', district: 'Khulna', lat: 22.8456, lon: 89.5403 },
];

export const STOP_BY_ID = new Map(STOPS.map((s) => [s.id, s]));

export function getStop(id: string): SeedStop {
  const stop = STOP_BY_ID.get(id);
  if (!stop) throw new Error(`Unknown stop id: ${id}`);
  return stop;
}

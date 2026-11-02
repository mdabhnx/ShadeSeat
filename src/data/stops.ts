import type { LatLon } from '../domain/types.js';

export interface SeedStop extends LatLon {
  id: string;
  name: string;
  nameBn?: string;
  city: string;
  district: string;
  division: string;
}

/**
 * Curated stops across Bangladesh. Coordinates are the practical boarding point
 * (terminal or main district bus junction), not arbitrary centroids.
 */
export const STOPS: SeedStop[] = [
  // ---- Dhaka Division (13 districts) ----
  { id: 'dhaka-mohakhali', name: 'Dhaka (Mohakhali)', nameBn: 'ঢাকা (মহাখালী)', city: 'Dhaka', district: 'Dhaka', division: 'Dhaka', lat: 23.7776, lon: 90.405 },
  { id: 'dhaka-gabtoli', name: 'Dhaka (Gabtoli)', nameBn: 'ঢাকা (গাবতলী)', city: 'Dhaka', district: 'Dhaka', division: 'Dhaka', lat: 23.79, lon: 90.34 },
  { id: 'dhaka-sayedabad', name: 'Dhaka (Sayedabad)', nameBn: 'ঢাকা (সায়েদাবাদ)', city: 'Dhaka', district: 'Dhaka', division: 'Dhaka', lat: 23.71, lon: 90.43 },
  { id: 'faridpur', name: 'Faridpur', nameBn: 'ফরিদপুর', city: 'Faridpur', district: 'Faridpur', division: 'Dhaka', lat: 23.607, lon: 89.8429 },
  { id: 'gazipur', name: 'Gazipur', nameBn: 'গাজীপুর', city: 'Gazipur', district: 'Gazipur', division: 'Dhaka', lat: 23.9999, lon: 90.4203 },
  { id: 'gopalganj', name: 'Gopalganj', nameBn: 'গোপালগঞ্জ', city: 'Gopalganj', district: 'Gopalganj', division: 'Dhaka', lat: 23.0051, lon: 89.8266 },
  { id: 'kishoreganj', name: 'Kishoreganj', nameBn: 'কিশোরগঞ্জ', city: 'Kishoreganj', district: 'Kishoreganj', division: 'Dhaka', lat: 24.4331, lon: 90.7866 },
  { id: 'bhairab', name: 'Bhairab', nameBn: 'ভৈরব', city: 'Kishoreganj', district: 'Kishoreganj', division: 'Dhaka', lat: 24.05, lon: 90.98 },
  { id: 'madaripur', name: 'Madaripur', nameBn: 'মাদারীপুর', city: 'Madaripur', district: 'Madaripur', division: 'Dhaka', lat: 23.1641, lon: 90.1897 },
  { id: 'manikganj', name: 'Manikganj', nameBn: 'মানিকগঞ্জ', city: 'Manikganj', district: 'Manikganj', division: 'Dhaka', lat: 23.8617, lon: 90.0003 },
  { id: 'munshiganj', name: 'Munshiganj', nameBn: 'মুন্সিগঞ্জ', city: 'Munshiganj', district: 'Munshiganj', division: 'Dhaka', lat: 23.5422, lon: 90.5305 },
  { id: 'narayanganj', name: 'Narayanganj', nameBn: 'নারায়ণগঞ্জ', city: 'Narayanganj', district: 'Narayanganj', division: 'Dhaka', lat: 23.6238, lon: 90.5 },
  { id: 'narsingdi', name: 'Narsingdi', nameBn: 'নরসিংদী', city: 'Narsingdi', district: 'Narsingdi', division: 'Dhaka', lat: 23.92, lon: 90.715 },
  { id: 'rajbari', name: 'Rajbari', nameBn: 'রাজবাড়ী', city: 'Rajbari', district: 'Rajbari', division: 'Dhaka', lat: 23.7574, lon: 89.6445 },
  { id: 'shariatpur', name: 'Shariatpur', nameBn: 'শরীয়তপুর', city: 'Shariatpur', district: 'Shariatpur', division: 'Dhaka', lat: 23.2423, lon: 90.4348 },
  { id: 'tangail', name: 'Tangail', nameBn: 'টাঙ্গাইল', city: 'Tangail', district: 'Tangail', division: 'Dhaka', lat: 24.2513, lon: 89.9167 },

  // ---- Chattogram Division (11 districts) ----
  { id: 'bandarban', name: 'Bandarban', nameBn: 'বান্দরবান', city: 'Bandarban', district: 'Bandarban', division: 'Chattogram', lat: 22.1953, lon: 92.2184 },
  { id: 'brahmanbaria', name: 'Brahmanbaria', nameBn: 'ব্রাহ্মণবাড়িয়া', city: 'Brahmanbaria', district: 'Brahmanbaria', division: 'Chattogram', lat: 23.9608, lon: 91.1115 },
  { id: 'chandpur', name: 'Chandpur', nameBn: 'চাঁদপুর', city: 'Chandpur', district: 'Chandpur', division: 'Chattogram', lat: 23.2333, lon: 90.6713 },
  { id: 'chattogram-oxygen', name: 'Chattogram (Oxygen Mor)', nameBn: 'চট্টগ্রাম (অক্সিজেন মোড়)', city: 'Chattogram', district: 'Chattogram', division: 'Chattogram', lat: 22.39, lon: 91.79 },
  { id: 'chattogram-agrabad', name: 'Chattogram (Agrabad)', nameBn: 'চট্টগ্রাম (আগ্রাবাদ)', city: 'Chattogram', district: 'Chattogram', division: 'Chattogram', lat: 22.325, lon: 91.8 },
  { id: 'cumilla', name: 'Cumilla', nameBn: 'কুমিল্লা', city: 'Cumilla', district: 'Cumilla', division: 'Chattogram', lat: 23.4607, lon: 91.1809 },
  { id: 'chakaria', name: 'Chakaria', nameBn: 'চকরিয়া', city: "Cox's Bazar", district: "Cox's Bazar", division: 'Chattogram', lat: 21.7833, lon: 92.0833 },
  { id: 'coxsbazar', name: "Cox's Bazar", nameBn: 'কক্সবাজার', city: "Cox's Bazar", district: "Cox's Bazar", division: 'Chattogram', lat: 21.4272, lon: 92.0058 },
  { id: 'feni', name: 'Feni', nameBn: 'ফেনী', city: 'Feni', district: 'Feni', division: 'Chattogram', lat: 23.0159, lon: 91.3976 },
  { id: 'khagrachhari', name: 'Khagrachhari', nameBn: 'খাগড়াছড়ি', city: 'Khagrachhari', district: 'Khagrachhari', division: 'Chattogram', lat: 23.1193, lon: 91.9847 },
  { id: 'lakshmipur', name: 'Lakshmipur', nameBn: 'লক্ষ্মীপুর', city: 'Lakshmipur', district: 'Lakshmipur', division: 'Chattogram', lat: 22.9447, lon: 90.8282 },
  { id: 'noakhali', name: 'Noakhali (Maijdee)', nameBn: 'নোয়াখালী (মাইজদী)', city: 'Noakhali', district: 'Noakhali', division: 'Chattogram', lat: 22.8696, lon: 91.0994 },
  { id: 'rangamati', name: 'Rangamati', nameBn: 'রাঙ্গামাটি', city: 'Rangamati', district: 'Rangamati', division: 'Chattogram', lat: 22.6533, lon: 92.1753 },

  // ---- Sylhet Division (4 districts) ----
  { id: 'habiganj', name: 'Habiganj', nameBn: 'হবিগঞ্জ', city: 'Habiganj', district: 'Habiganj', division: 'Sylhet', lat: 24.3749, lon: 91.4155 },
  { id: 'moulvibazar', name: 'Moulvibazar', nameBn: 'মৌলভীবাজার', city: 'Moulvibazar', district: 'Moulvibazar', division: 'Sylhet', lat: 24.4829, lon: 91.7774 },
  { id: 'sunamganj', name: 'Sunamganj', nameBn: 'সুনামগঞ্জ', city: 'Sunamganj', district: 'Sunamganj', division: 'Sylhet', lat: 25.0658, lon: 91.395 },
  { id: 'sylhet', name: 'Sylhet (Kadamtali)', nameBn: 'সিলেট (কদমতলী)', city: 'Sylhet', district: 'Sylhet', division: 'Sylhet', lat: 24.8949, lon: 91.8687 },

  // ---- Existing Rajshahi & Khulna corridor stops ----
  { id: 'sirajganj', name: 'Sirajganj', nameBn: 'সিরাজগঞ্জ', city: 'Sirajganj', district: 'Sirajganj', division: 'Rajshahi', lat: 24.4534, lon: 89.7007 },
  { id: 'bogura', name: 'Bogura', nameBn: 'বগুড়া', city: 'Bogura', district: 'Bogura', division: 'Rajshahi', lat: 24.8465, lon: 89.3779 },
  { id: 'rajshahi', name: 'Rajshahi', nameBn: 'রাজশাহী', city: 'Rajshahi', district: 'Rajshahi', division: 'Rajshahi', lat: 24.3745, lon: 88.6042 },
  { id: 'jashore', name: 'Jashore', nameBn: 'যশোর', city: 'Jashore', district: 'Jashore', division: 'Khulna', lat: 23.1665, lon: 89.2081 },
  { id: 'khulna', name: 'Khulna', nameBn: 'খুলনা', city: 'Khulna', district: 'Khulna', division: 'Khulna', lat: 22.8456, lon: 89.5403 },
];

export const STOP_BY_ID = new Map(STOPS.map((s) => [s.id, s]));

export function getStop(id: string): SeedStop {
  const stop = STOP_BY_ID.get(id);
  if (!stop) throw new Error(`Unknown stop id: ${id}`);
  return stop;
}

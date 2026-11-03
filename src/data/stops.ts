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
 * Curated stops across all 64 districts of Bangladesh. Coordinates are the
 * practical boarding point (terminal or main district bus junction), not
 * arbitrary centroids.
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

  // ---- Rajshahi Division (8 districts) ----
  { id: 'bogura', name: 'Bogura', nameBn: 'বগুড়া', city: 'Bogura', district: 'Bogura', division: 'Rajshahi', lat: 24.8465, lon: 89.3779 },
  { id: 'chapainawabganj', name: 'Chapainawabganj', nameBn: 'চাঁপাইনবাবগঞ্জ', city: 'Chapainawabganj', district: 'Chapainawabganj', division: 'Rajshahi', lat: 24.5965, lon: 88.2775 },
  { id: 'joypurhat', name: 'Joypurhat', nameBn: 'জয়পুরহাট', city: 'Joypurhat', district: 'Joypurhat', division: 'Rajshahi', lat: 25.0968, lon: 89.0227 },
  { id: 'naogaon', name: 'Naogaon', nameBn: 'নওগাঁ', city: 'Naogaon', district: 'Naogaon', division: 'Rajshahi', lat: 24.7936, lon: 88.9318 },
  { id: 'natore', name: 'Natore', nameBn: 'নাটোর', city: 'Natore', district: 'Natore', division: 'Rajshahi', lat: 24.4206, lon: 89.0003 },
  { id: 'pabna', name: 'Pabna', nameBn: 'পাবনা', city: 'Pabna', district: 'Pabna', division: 'Rajshahi', lat: 24.0064, lon: 89.2372 },
  { id: 'rajshahi', name: 'Rajshahi', nameBn: 'রাজশাহী', city: 'Rajshahi', district: 'Rajshahi', division: 'Rajshahi', lat: 24.3745, lon: 88.6042 },
  { id: 'sirajganj', name: 'Sirajganj', nameBn: 'সিরাজগঞ্জ', city: 'Sirajganj', district: 'Sirajganj', division: 'Rajshahi', lat: 24.4534, lon: 89.7007 },

  // ---- Khulna Division (10 districts) ----
  { id: 'bagerhat', name: 'Bagerhat', nameBn: 'বাগেরহাট', city: 'Bagerhat', district: 'Bagerhat', division: 'Khulna', lat: 22.6516, lon: 89.7859 },
  { id: 'chuadanga', name: 'Chuadanga', nameBn: 'চুয়াডাঙ্গা', city: 'Chuadanga', district: 'Chuadanga', division: 'Khulna', lat: 23.6402, lon: 88.8418 },
  { id: 'jashore', name: 'Jashore', nameBn: 'যশোর', city: 'Jashore', district: 'Jashore', division: 'Khulna', lat: 23.1665, lon: 89.2081 },
  { id: 'jhenaidah', name: 'Jhenaidah', nameBn: 'ঝিনাইদহ', city: 'Jhenaidah', district: 'Jhenaidah', division: 'Khulna', lat: 23.5448, lon: 89.1539 },
  { id: 'khulna', name: 'Khulna', nameBn: 'খুলনা', city: 'Khulna', district: 'Khulna', division: 'Khulna', lat: 22.8456, lon: 89.5403 },
  { id: 'kushtia', name: 'Kushtia', nameBn: 'কুষ্টিয়া', city: 'Kushtia', district: 'Kushtia', division: 'Khulna', lat: 23.9013, lon: 89.1204 },
  { id: 'magura', name: 'Magura', nameBn: 'মাগুরা', city: 'Magura', district: 'Magura', division: 'Khulna', lat: 23.4873, lon: 89.4199 },
  { id: 'meherpur', name: 'Meherpur', nameBn: 'মেহেরপুর', city: 'Meherpur', district: 'Meherpur', division: 'Khulna', lat: 23.7622, lon: 88.6318 },
  { id: 'narail', name: 'Narail', nameBn: 'নড়াইল', city: 'Narail', district: 'Narail', division: 'Khulna', lat: 23.1725, lon: 89.5127 },
  { id: 'satkhira', name: 'Satkhira', nameBn: 'সাতক্ষীরা', city: 'Satkhira', district: 'Satkhira', division: 'Khulna', lat: 22.7185, lon: 89.0705 },

  // ---- Barishal Division (6 districts) ----
  { id: 'barguna', name: 'Barguna', nameBn: 'বরগুনা', city: 'Barguna', district: 'Barguna', division: 'Barishal', lat: 22.1508, lon: 90.1264 },
  { id: 'barishal', name: 'Barishal', nameBn: 'বরিশাল', city: 'Barishal', district: 'Barishal', division: 'Barishal', lat: 22.701, lon: 90.3535 },
  { id: 'bhola', name: 'Bhola', nameBn: 'ভোলা', city: 'Bhola', district: 'Bhola', division: 'Barishal', lat: 22.6859, lon: 90.6482 },
  { id: 'jhalokathi', name: 'Jhalokathi', nameBn: 'ঝালকাঠি', city: 'Jhalokathi', district: 'Jhalokathi', division: 'Barishal', lat: 22.6406, lon: 90.1987 },
  { id: 'patuakhali', name: 'Patuakhali', nameBn: 'পটুয়াখালী', city: 'Patuakhali', district: 'Patuakhali', division: 'Barishal', lat: 22.3596, lon: 90.3299 },
  { id: 'pirojpur', name: 'Pirojpur', nameBn: 'পিরোজপুর', city: 'Pirojpur', district: 'Pirojpur', division: 'Barishal', lat: 22.5841, lon: 89.972 },

  // ---- Sylhet Division (4 districts) ----
  { id: 'habiganj', name: 'Habiganj', nameBn: 'হবিগঞ্জ', city: 'Habiganj', district: 'Habiganj', division: 'Sylhet', lat: 24.3749, lon: 91.4155 },
  { id: 'moulvibazar', name: 'Moulvibazar', nameBn: 'মৌলভীবাজার', city: 'Moulvibazar', district: 'Moulvibazar', division: 'Sylhet', lat: 24.4829, lon: 91.7774 },
  { id: 'sunamganj', name: 'Sunamganj', nameBn: 'সুনামগঞ্জ', city: 'Sunamganj', district: 'Sunamganj', division: 'Sylhet', lat: 25.0658, lon: 91.395 },
  { id: 'sylhet', name: 'Sylhet (Kadamtali)', nameBn: 'সিলেট (কদমতলী)', city: 'Sylhet', district: 'Sylhet', division: 'Sylhet', lat: 24.8949, lon: 91.8687 },

  // ---- Rangpur Division (8 districts) ----
  { id: 'dinajpur', name: 'Dinajpur', nameBn: 'দিনাজপুর', city: 'Dinajpur', district: 'Dinajpur', division: 'Rangpur', lat: 25.6217, lon: 88.6354 },
  { id: 'gaibandha', name: 'Gaibandha', nameBn: 'গাইবান্ধা', city: 'Gaibandha', district: 'Gaibandha', division: 'Rangpur', lat: 25.3288, lon: 89.5281 },
  { id: 'kurigram', name: 'Kurigram', nameBn: 'কুড়িগ্রাম', city: 'Kurigram', district: 'Kurigram', division: 'Rangpur', lat: 25.8054, lon: 89.6362 },
  { id: 'lalmonirhat', name: 'Lalmonirhat', nameBn: 'লালমনিরহাট', city: 'Lalmonirhat', district: 'Lalmonirhat', division: 'Rangpur', lat: 25.9165, lon: 89.4532 },
  { id: 'nilphamari', name: 'Nilphamari', nameBn: 'নীলফামারী', city: 'Nilphamari', district: 'Nilphamari', division: 'Rangpur', lat: 25.9318, lon: 88.856 },
  { id: 'panchagarh', name: 'Panchagarh', nameBn: 'পঞ্চগড়', city: 'Panchagarh', district: 'Panchagarh', division: 'Rangpur', lat: 26.3411, lon: 88.5542 },
  { id: 'rangpur', name: 'Rangpur', nameBn: 'রংপুর', city: 'Rangpur', district: 'Rangpur', division: 'Rangpur', lat: 25.7439, lon: 89.2752 },
  { id: 'thakurgaon', name: 'Thakurgaon', nameBn: 'ঠাকুরগাঁও', city: 'Thakurgaon', district: 'Thakurgaon', division: 'Rangpur', lat: 26.0337, lon: 88.4617 },

  // ---- Mymensingh Division (4 districts) ----
  { id: 'jamalpur', name: 'Jamalpur', nameBn: 'জামালপুর', city: 'Jamalpur', district: 'Jamalpur', division: 'Mymensingh', lat: 24.9375, lon: 89.9378 },
  { id: 'mymensingh', name: 'Mymensingh', nameBn: 'ময়মনসিংহ', city: 'Mymensingh', district: 'Mymensingh', division: 'Mymensingh', lat: 24.7471, lon: 90.4203 },
  { id: 'netrokona', name: 'Netrokona', nameBn: 'নেত্রকোণা', city: 'Netrokona', district: 'Netrokona', division: 'Mymensingh', lat: 24.8709, lon: 90.7279 },
  { id: 'sherpur', name: 'Sherpur', nameBn: 'শেরপুর', city: 'Sherpur', district: 'Sherpur', division: 'Mymensingh', lat: 25.0205, lon: 90.0153 },
];

export const STOP_BY_ID = new Map(STOPS.map((s) => [s.id, s]));

export function getStop(id: string): SeedStop {
  const stop = STOP_BY_ID.get(id);
  if (!stop) throw new Error(`Unknown stop id: ${id}`);
  return stop;
}

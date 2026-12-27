/**
 * STAYNEST — Supabase Client & Academic Demo Setup Adapter
 *
 * SETUP INSTRUCTIONS:
 * 1. Create a free Supabase project at https://supabase.com
 * 2. Run /supabase/schema.sql inside Supabase SQL Editor.
 * 3. Paste your Project URL and anon (publishable) key below.
 *    NEVER paste your service_role key in browser code.
 */

(function (window) {
  'use strict';

  // ✅ CONFIGURATION: Paste your full keys here
  const SUPABASE_CONFIG = {
    url: 'https://xcfrnycqjwvekpiyfnfpe.supabase.co',
    // ⚠️ IMPORTANT: Your previous key looked too short (49 chars). 
    // A real key is ~150+ chars. Please copy the FULL key from Supabase Dashboard > Settings > API.
    anonKey: 'sb_publishable_bvGFci6MomoOdreQy5CarQ_hSrw5-jJ', 
  };

  // Debug log to check connection in browser console (F12)
  console.log('🔍 Supabase Debug:', {
    url: SUPABASE_CONFIG.url,
    keyLength: SUPABASE_CONFIG.anonKey.length,
    isPlaceholder: SUPABASE_CONFIG.anonKey.includes('PASTE_') || SUPABASE_CONFIG.anonKey.length < 100
  });

  const isConfigured =
    SUPABASE_CONFIG.url &&
    SUPABASE_CONFIG.anonKey &&
    !SUPABASE_CONFIG.url.includes('YOUR_SUPABASE') &&
    !SUPABASE_CONFIG.anonKey.includes('YOUR_SUPABASE') &&
    !SUPABASE_CONFIG.anonKey.includes('PASTE_') &&
    SUPABASE_CONFIG.anonKey.length > 100 && // Ensure key is long enough
    typeof window.supabase !== 'undefined';

  const client = isConfigured
    ? window.supabase.createClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.anonKey)
    : null;

  // Resolve image prefix correctly whether loaded from root or /admin/*
  const isInAdminDir = window.location.pathname.includes('/admin/');
  const BASE = isInAdminDir ? '../' : '';

  const DEMO_KEYS = {
    hotels: 'staynest_demo_hotels_v1',
    rooms: 'staynest_demo_rooms_v1',
    reviews: 'staynest_demo_reviews_v1',
    bookings: 'staynest_demo_bookings_v1',
    users: 'staynest_demo_users_v1',
    session: 'staynest_demo_session_v1',
  };

  /** Sample Hotels across 8 Indian cities (clearly labelled as sample data). */
  function seedHotels() {
    return [
      {
        id: '11111111-1111-4111-8111-111111111101',
        name: 'The Rajwada Courtyard',
        city: 'Jaipur',
        state: 'Rajasthan',
        address: '14 Civil Lines Road, Near Statue Circle, Jaipur 302006',
        description:
          'A restored nineteenth-century sandstone haveli offering quiet marble courtyards, carved jharokha balconies, regional Rajasthani dining, and tranquil evening lantern hospitality minutes from the Pink City.',
        star_rating: 5,
        guest_rating: 4.9,
        main_image: 'assets/images/hotel-jaipur.jpg',
        gallery_images: [
          'assets/images/hotel-jaipur.jpg',
          'assets/images/hero-heritage.jpg',
          'assets/images/room-suite.jpg',
        ],
        amenities: ['Wi-Fi', 'Swimming Pool', 'Restaurant', 'Parking', 'Air Conditioning', 'Spa'],
        check_in_time: '2:00 PM',
        check_out_time: '11:00 AM',
        is_featured: true,
      },
      {
        id: '11111111-1111-4111-8111-111111111102',
        name: 'Casa Solara Coast',
        city: 'Goa',
        state: 'Goa',
        address: '42 Benaulim Beach Lane, South Goa 403716',
        description:
          'An understated Indo-Portuguese coastal villa lined with coconut palms, limewashed verandas, and a calm turquoise lap pool a short stroll from the quiet sands of South Goa.',
        star_rating: 4.5,
        guest_rating: 4.8,
        main_image: 'assets/images/hotel-goa.jpg',
        gallery_images: [
          'assets/images/hotel-goa.jpg',
          'assets/images/room-suite.jpg',
          'assets/images/hero-heritage.jpg',
        ],
        amenities: ['Wi-Fi', 'Swimming Pool', 'Restaurant', 'Parking', 'Air Conditioning', 'Beach Access'],
        check_in_time: '2:00 PM',
        check_out_time: '11:00 AM',
        is_featured: true,
      },
      {
        id: '11111111-1111-4111-8111-111111111103',
        name: 'Vembanad Veranda House',
        city: 'Kochi',
        state: 'Kerala',
        address: '7 Fort Kochi Waterfront, Ernakulam, Kochi 682001',
        description:
          'Polished dark teak pavilions overlooking glassy backwaters and lush palms. Wake to gentle river breezes, traditional Kerala breakfast, and calm sunset boat charters.',
        star_rating: 4.5,
        guest_rating: 4.8,
        main_image: 'assets/images/hotel-kochi.jpg',
        gallery_images: [
          'assets/images/hotel-kochi.jpg',
          'assets/images/room-suite.jpg',
          'assets/images/hotel-goa.jpg',
        ],
        amenities: ['Wi-Fi', 'Restaurant', 'Parking', 'Air Conditioning', 'Waterfront Deck', 'Ayurveda'],
        check_in_time: '1:00 PM',
        check_out_time: '11:00 AM',
        is_featured: true,
      },
      {
        id: '11111111-1111-4111-8111-111111111104',
        name: 'Deodar Ridge Lodge',
        city: 'Manali',
        state: 'Himachal Pradesh',
        address: 'Upper Old Manali Road, Near Manu Temple, Manali 175131',
        description:
          'A warm stone and cedar mountain retreat framed by misty Himalayan pines and snow-dusted peaks. Designed for slow mornings, hearthside reading, and alpine trail walks.',
        star_rating: 4,
        guest_rating: 4.7,
        main_image: 'assets/images/hotel-manali.jpg',
        gallery_images: [
          'assets/images/hotel-manali.jpg',
          'assets/images/room-suite.jpg',
          'assets/images/hero-heritage.jpg',
        ],
        amenities: ['Wi-Fi', 'Restaurant', 'Parking', 'Fireplace', 'Mountain View', 'Room Heating'],
        check_in_time: '2:00 PM',
        check_out_time: '11:00 AM',
        is_featured: true,
      },
      {
        id: '11111111-1111-4111-8111-111111111105',
        name: 'The Banyan House',
        city: 'Bengaluru',
        state: 'Karnataka',
        address: '18 Lavelle Road, Shanthala Nagar, Bengaluru 560001',
        description:
          'A calm urban sanctuary tucked under century-old rain trees in central Bengaluru. Tailored for business and leisure travellers seeking bright minimalist rooms and specialty filter coffee.',
        star_rating: 4.5,
        guest_rating: 4.6,
        main_image: 'assets/images/room-suite.jpg',
        gallery_images: [
          'assets/images/room-suite.jpg',
          'assets/images/hero-heritage.jpg',
          'assets/images/hotel-kochi.jpg',
        ],
        amenities: ['Wi-Fi', 'Restaurant', 'Parking', 'Air Conditioning', 'Work Lounge', 'Fitness Studio'],
        check_in_time: '2:00 PM',
        check_out_time: '12:00 PM',
        is_featured: false,
      },
      {
        id: '11111111-1111-4111-8111-111111111106',
        name: 'Colaba Meridian Hotel',
        city: 'Mumbai',
        state: 'Maharashtra',
        address: '29 Arthur Bunder Road, Colaba, Mumbai 400005',
        description:
          'A refined heritage-district hotel steps from Mumbai art galleries and the Arabian Sea promenade, blending tall shuttered windows, quiet linen interiors, and attentive concierge care.',
        star_rating: 5,
        guest_rating: 4.7,
        main_image: 'assets/images/hero-heritage.jpg',
        gallery_images: [
          'assets/images/hero-heritage.jpg',
          'assets/images/room-suite.jpg',
          'assets/images/hotel-jaipur.jpg',
        ],
        amenities: ['Wi-Fi', 'Swimming Pool', 'Restaurant', 'Parking', 'Air Conditioning', 'Concierge'],
        check_in_time: '2:00 PM',
        check_out_time: '12:00 PM',
        is_featured: true,
      },
      {
        id: '11111111-1111-4111-8111-111111111107',
        name: 'Lodhi Terrace Suites',
        city: 'Delhi',
        state: 'Delhi',
        address: '62 Mehrauli Heritage Lane, New Delhi 110030',
        description:
          'Sun-filled contemporary suites overlooking tree-lined gardens in South Delhi. Offering serene courtyard dining, fast connectivity, and effortless access to monuments and markets.',
        star_rating: 4,
        guest_rating: 4.5,
        main_image: 'assets/images/hotel-jaipur.jpg',
        gallery_images: [
          'assets/images/hotel-jaipur.jpg',
          'assets/images/room-suite.jpg',
          'assets/images/hero-heritage.jpg',
        ],
        amenities: ['Wi-Fi', 'Restaurant', 'Parking', 'Air Conditioning', 'Garden Terrace'],
        check_in_time: '2:00 PM',
        check_out_time: '11:00 AM',
        is_featured: false,
      },
      {
        id: '11111111-1111-4111-8111-111111111108',
        name: 'Golconda Courtyard Inn',
        city: 'Hyderabad',
        state: 'Telangana',
        address: '88 Road No. 12, Banjara Hills, Hyderabad 500034',
        description:
          'A modern boutique residence rooted in Deccan craft, featuring spacious teak-panelled suites, quiet rooftop dining, and warm South Indian hospitality in the heart of Banjara Hills.',
        star_rating: 3.5,
        guest_rating: 4.4,
        main_image: 'assets/images/hotel-kochi.jpg',
        gallery_images: [
          'assets/images/hotel-kochi.jpg',
          'assets/images/room-suite.jpg',
          'assets/images/hotel-goa.jpg',
        ],
        amenities: ['Wi-Fi', 'Restaurant', 'Parking', 'Air Conditioning', 'Airport Shuttle'],
        check_in_time: '1:00 PM',
        check_out_time: '11:00 AM',
        is_featured: false,
      },
    ];
  }

  function seedRooms() {
    return [
      { id: '22222222-2222-4222-8222-222222222101', hotel_id: '11111111-1111-4111-8111-111111111101', room_name: 'Sandstone Courtyard Room', price_per_night: 8500, max_guests: 2, total_rooms: 5, image_url: 'assets/images/room-suite.jpg', description: 'Quiet ground-floor suite opening directly onto the marble reflecting courtyard with king linen bed.' },
      { id: '22222222-2222-4222-8222-222222222102', hotel_id: '11111111-1111-4111-8111-111111111101', room_name: 'Royal Jharokha Suite', price_per_night: 14200, max_guests: 4, total_rooms: 3, image_url: 'assets/images/hotel-jaipur.jpg', description: 'Spacious upper-level haveli suite with carved balcony seating, soaking tub, and private dining nook.' },
      { id: '22222222-2222-4222-8222-222222222103', hotel_id: '11111111-1111-4111-8111-111111111102', room_name: 'Garden Veranda Room', price_per_night: 6400, max_guests: 2, total_rooms: 6, image_url: 'assets/images/room-suite.jpg', description: 'Airy coastal room dressed in organic cotton with shaded veranda facing frangipani trees.' },
      { id: '22222222-2222-4222-8222-222222222104', hotel_id: '11111111-1111-4111-8111-111111111102', room_name: 'Poolside Heritage Villa', price_per_night: 11800, max_guests: 4, total_rooms: 3, image_url: 'assets/images/hotel-goa.jpg', description: 'Private terrace villa steps from the lap pool with two queen beds and rain shower.' },
      { id: '22222222-2222-4222-8222-222222222105', hotel_id: '11111111-1111-4111-8111-111111111103', room_name: 'Backwater Teak Suite', price_per_night: 7200, max_guests: 2, total_rooms: 4, image_url: 'assets/images/hotel-kochi.jpg', description: 'Timber-lined waterfront room featuring cane lounge chairs and uninterrupted lagoon views.' },
      { id: '22222222-2222-4222-8222-222222222106', hotel_id: '11111111-1111-4111-8111-111111111103', room_name: 'Family Lagoon Cottage', price_per_night: 10500, max_guests: 4, total_rooms: 2, image_url: 'assets/images/room-suite.jpg', description: 'Generous two-room cottage ideal for families with private sit-out deck beside the water.' },
      { id: '22222222-2222-4222-8222-222222222107', hotel_id: '11111111-1111-4111-8111-111111111104', room_name: 'Cedar Valley Room', price_per_night: 4800, max_guests: 2, total_rooms: 6, image_url: 'assets/images/room-suite.jpg', description: 'Cozy heated room with mountain-facing picture window and handcrafted wool throws.' },
      { id: '22222222-2222-4222-8222-222222222108', hotel_id: '11111111-1111-4111-8111-111111111104', room_name: 'Alpine Hearth Chalet', price_per_night: 8900, max_guests: 4, total_rooms: 2, image_url: 'assets/images/hotel-manali.jpg', description: 'Duplex stone-and-timber chalet featuring a warm hearth, balcony, and snow-peak panoramas.' },
      { id: '22222222-2222-4222-8222-222222222109', hotel_id: '11111111-1111-4111-8111-111111111105', room_name: 'Canopy Studio King', price_per_night: 5200, max_guests: 2, total_rooms: 8, image_url: 'assets/images/room-suite.jpg', description: 'Bright workspace-ready studio with high-speed Wi-Fi, teak desk, and rain-tree views.' },
      { id: '22222222-2222-4222-8222-222222222110', hotel_id: '11111111-1111-4111-8111-111111111105', room_name: 'Executive Garden Suite', price_per_night: 7800, max_guests: 3, total_rooms: 4, image_url: 'assets/images/hero-heritage.jpg', description: 'Corner suite with separate sitting lounge, espresso bar, and private morning balcony.' },
      { id: '22222222-2222-4222-8222-222222222111', hotel_id: '11111111-1111-4111-8111-111111111106', room_name: 'Heritage Deluxe King', price_per_night: 9600, max_guests: 2, total_rooms: 6, image_url: 'assets/images/room-suite.jpg', description: 'Soundproofed high-ceilinged room with louvered shutters and marble bath in South Mumbai.' },
      { id: '22222222-2222-4222-8222-222222222112', hotel_id: '11111111-1111-4111-8111-111111111106', room_name: 'Sea Breeze Terrace Suite', price_per_night: 16500, max_guests: 3, total_rooms: 2, image_url: 'assets/images/hero-heritage.jpg', description: 'Signature suite with private courtyard terrace access, dining table, and late check-out.' },
      { id: '22222222-2222-4222-8222-222222222113', hotel_id: '11111111-1111-4111-8111-111111111107', room_name: 'Garden Classic Queen', price_per_night: 4200, max_guests: 2, total_rooms: 7, image_url: 'assets/images/room-suite.jpg', description: 'Clean modern room overlooking the central lawn with quiet work desk and warm lighting.' },
      { id: '22222222-2222-4222-8222-222222222114', hotel_id: '11111111-1111-4111-8111-111111111107', room_name: 'Terrace Family Suite', price_per_night: 7400, max_guests: 4, total_rooms: 3, image_url: 'assets/images/hotel-jaipur.jpg', description: 'Interconnected lounge and bedroom suite with shaded outdoor seating for small families.' },
      { id: '22222222-2222-4222-8222-222222222115', hotel_id: '11111111-1111-4111-8111-111111111108', room_name: 'Deccan Comfort Room', price_per_night: 3400, max_guests: 2, total_rooms: 8, image_url: 'assets/images/room-suite.jpg', description: 'Simple, restful guest room with crisp cotton bedding, air conditioning, and fast Wi-Fi.' },
      { id: '22222222-2222-4222-8222-222222222116', hotel_id: '11111111-1111-4111-8111-111111111108', room_name: 'Banjara Courtyard Suite', price_per_night: 5800, max_guests: 3, total_rooms: 3, image_url: 'assets/images/hotel-kochi.jpg', description: 'Spacious teak-trimmed suite with sitting alcove and complimentary South Indian breakfast.' },
    ];
  }

  function seedReviews() {
    return [
      { id: 'rev-1', reviewer_name: 'Ananya Sharma (Sample Guest)', hotel_id: '11111111-1111-4111-8111-111111111101', rating: 5, comment: 'The morning light in the sandstone courtyard felt timeless. Impeccable hospitality and quiet rooms.', is_sample: true, created_at: '2026-10-12T08:00:00Z' },
      { id: 'rev-2', reviewer_name: 'Rohan Kulkarni (Sample Guest)', hotel_id: '11111111-1111-4111-8111-111111111102', rating: 5, comment: 'Loved the lap pool and calm location away from crowded beaches. Would happily return.', is_sample: true, created_at: '2026-10-18T11:30:00Z' },
      { id: 'rev-3', reviewer_name: 'Meera Nair (Sample Guest)', hotel_id: '11111111-1111-4111-8111-111111111103', rating: 5, comment: 'Waking up to the backwaters from the teak veranda was the highlight of our Kerala trip.', is_sample: true, created_at: '2026-11-02T09:15:00Z' },
      { id: 'rev-4', reviewer_name: 'Kabir Verma (Sample Guest)', hotel_id: '11111111-1111-4111-8111-111111111104', rating: 4, comment: 'Cozy heated rooms and stunning dusk views over the pines. Friendly local staff.', is_sample: true, created_at: '2026-11-10T16:40:00Z' },
      { id: 'rev-5', reviewer_name: 'Priya Deshmukh (Sample Guest)', hotel_id: '11111111-1111-4111-8111-111111111106', rating: 5, comment: 'An oasis in Colaba. Thoughtful linen rooms and effortless check-in experience.', is_sample: true, created_at: '2026-11-22T12:00:00Z' },
    ];
  }

  function readLS(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function writeLS(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  function ensureDemoStore() {
    if (!localStorage.getItem(DEMO_KEYS.hotels)) writeLS(DEMO_KEYS.hotels, seedHotels());
    if (!localStorage.getItem(DEMO_KEYS.rooms)) writeLS(DEMO_KEYS.rooms, seedRooms());
    if (!localStorage.getItem(DEMO_KEYS.reviews)) writeLS(DEMO_KEYS.reviews, seedReviews());
    if (!localStorage.getItem(DEMO_KEYS.bookings)) writeLS(DEMO_KEYS.bookings, []);
    if (!localStorage.getItem(DEMO_KEYS.users)) {
      writeLS(DEMO_KEYS.users, [
        {
          id: 'demo-guest-001',
          full_name: 'Aarav Mehta (Sample Guest)',
          email: 'guest@staynest.demo',
          phone: '+91 98200 11223',
          role: 'user',
          created_at: '2026-10-01T10:00:00Z',
        },
        {
          id: 'demo-admin-001',
          full_name: 'Kavya Rao (Demo Admin)',
          email: 'admin@staynest.demo',
          phone: '+91 98111 44556',
          role: 'admin',
          created_at: '2026-09-15T09:00:00Z',
        },
      ]);
    }
  }

  if (!isConfigured) {
    ensureDemoStore();
  }

  function assetUrl(relPath) {
    if (!relPath) return BASE + 'assets/images/room-suite.jpg';
    if (/^https?:\/\//i.test(relPath) || relPath.startsWith('/')) return relPath;
    return BASE + relPath.replace(/^\.\.\//, '');
  }

  function genId(prefix) {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return window.crypto.randomUUID();
    }
    return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
  }

  /** Simple toast feedback helper */
  function showToast(message) {
    let wrap = document.querySelector('.toast-container');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.className = 'toast-container';
      wrap.setAttribute('aria-live', 'polite');
      document.body.appendChild(wrap);
    }
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    wrap.appendChild(toast);
    setTimeout(() => toast.remove(), 3400);
  }

  /** Unified data layer (uses Supabase when configured, Demo Store otherwise). */
  const DB = {
    async listHotels() {
      if (isConfigured) {
        const { data, error } = await client
          .from('hotels')
          .select('*, rooms(price_per_night, max_guests, total_rooms)')
          .order('is_featured', { ascending: false })
          .order('guest_rating', { ascending: false });
        if (error) throw error;
        return (data || []).map((h) => ({
          ...h,
          min_price: h.rooms && h.rooms.length
            ? Math.min(...h.rooms.map((r) => Number(r.price_per_night)))
            : 0,
        }));
      }
      const hotels = readLS(DEMO_KEYS.hotels, []);
      const rooms = readLS(DEMO_KEYS.rooms, []);
      return hotels.map((h) => {
        const hr = rooms.filter((r) => r.hotel_id === h.id);
        return {
          ...h,
          min_price: hr.length ? Math.min(...hr.map((r) => Number(r.price_per_night))) : 0,
        };
      });
    },

    async getHotelById(id) {
      if (isConfigured) {
        const { data: hotel, error } = await client.from('hotels').select('*').eq('id', id).single();
        if (error) throw error;
        const { data: rooms, error: rErr } = await client
          .from('rooms')
          .select('*')
          .eq('hotel_id', id)
          .order('price_per_night', { ascending: true });
        if (rErr) throw rErr;
        const { data: reviews } = await client
          .from('reviews')
          .select('*')
          .eq('hotel_id', id)
          .order('created_at', { ascending: false });
        return { hotel, rooms: rooms || [], reviews: reviews || [] };
      }
      const hotel = readLS(DEMO_KEYS.hotels, []).find((h) => h.id === id);
      if (!hotel) return null;
      const rooms = readLS(DEMO_KEYS.rooms, [])
        .filter((r) => r.hotel_id === id)
        .sort((a, b) => Number(a.price_per_night) - Number(b.price_per_night));
      const reviews = readLS(DEMO_KEYS.reviews, [])
        .filter((rev) => rev.hotel_id === id)
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
      return { hotel, rooms, reviews };
    },

    async listAllRooms() {
      if (isConfigured) {
        const { data, error } = await client
          .from('rooms')
          .select('*, hotels(name, city)')
          .order('created_at', { ascending: false });
        if (error) throw error;
        return data || [];
      }
      const rooms = readLS(DEMO_KEYS.rooms, []);
      const hotels = readLS(DEMO_KEYS.hotels, []);
      return rooms.map((r) => {
        const h = hotels.find((item) => item.id === r.hotel_id);
        return { ...r, hotels: h ? { name: h.name, city: h.city } : null };
      });
    },

    async getRoomAvailability(roomId, checkIn, checkOut) {
      if (isConfigured) {
        const { data, error } = await client.rpc('get_room_availability', {
          p_room_id: roomId,
          p_check_in: checkIn,
          p_check_out: checkOut,
        });
        if (error) throw error;
        return Number(data) || 0;
      }
      const room = readLS(DEMO_KEYS.rooms, []).find((r) => r.id === roomId);
      const bookings = readLS(DEMO_KEYS.bookings, []);
      return window.StaynestValidation.computeAvailableRooms(room, bookings, checkIn, checkOut);
    },

    async createBooking(payload) {
      if (isConfigured) {
        const { data, error } = await client.rpc('create_booking_safe', {
          p_hotel_id: payload.hotelId,
          p_room_id: payload.roomId,
          p_guest_name: payload.guestName,
          p_guest_email: payload.guestEmail,
          p_guest_phone: payload.guestPhone,
          p_check_in: payload.checkIn,
          p_check_out: payload.checkOut,
          p_guests: Number(payload.guests),
          p_special_requests: payload.specialRequests || '',
        });
        if (error) throw error;
        return data;
      }

      // Academic Demo Mode booking with equivalent overlap & capacity validation
      const user = window.StaynestAuth ? await window.StaynestAuth.getCurrentUser() : null;
      if (!user) throw new Error('Please sign in to complete your booking.');

      const rooms = readLS(DEMO_KEYS.rooms, []);
      const room = rooms.find((r) => r.id === payload.roomId && r.hotel_id === payload.hotelId);
      const V = window.StaynestValidation;
      const check = V.validateBookingForm(payload, room);
      if (!check.valid) {
        const firstErr = Object.values(check.errors)[0];
        throw new Error(firstErr || 'Please fix the highlighted fields.');
      }

      const bookings = readLS(DEMO_KEYS.bookings, []);
      const available = V.computeAvailableRooms(room, bookings, payload.checkIn, payload.checkOut);
      if (available <= 0) {
        throw new Error('No rooms of this type are available for the selected dates.');
      }

      const { nights, total } = V.calculateBookingTotal(room.price_per_night, payload.checkIn, payload.checkOut);
      const record = {
        id: genId('bkg'),
        booking_reference: V.generateBookingRef(),
        user_id: user.id,
        hotel_id: payload.hotelId,
        room_id: payload.roomId,
        guest_name: payload.guestName.trim(),
        guest_email: payload.guestEmail.trim().toLowerCase(),
        guest_phone: payload.guestPhone.trim(),
        special_requests: (payload.specialRequests || '').trim(),
        check_in: payload.checkIn,
        check_out: payload.checkOut,
        guests: Number(payload.guests),
        nights,
        total_price: total,
        booking_status: 'Confirmed',
        payment_status: 'Simulated Paid',
        created_at: new Date().toISOString(),
      };
      bookings.unshift(record);
      writeLS(DEMO_KEYS.bookings, bookings);
      return record;
    },

    async listMyBookings(userId) {
      if (isConfigured) {
        const { data, error } = await client
          .from('bookings')
          .select('*, hotels(name, city, main_image), rooms(room_name, price_per_night)')
          .eq('user_id', userId)
          .order('created_at', { ascending: false });
        if (error) throw error;
        return data || [];
      }
      const hotels = readLS(DEMO_KEYS.hotels, []);
      const rooms = readLS(DEMO_KEYS.rooms, []);
      return readLS(DEMO_KEYS.bookings, [])
        .filter((b) => b.user_id === userId)
        .map((b) => ({
          ...b,
          hotels: hotels.find((h) => h.id === b.hotel_id) || null,
          rooms: rooms.find((r) => r.id === b.room_id) || null,
        }));
    },

    async getBookingByRef(ref, userId) {
      if (isConfigured) {
        const { data, error } = await client
          .from('bookings')
          .select('*, hotels(name, city, address, check_in_time, check_out_time), rooms(room_name, price_per_night)')
          .eq('booking_reference', ref)
          .eq('user_id', userId)
          .single();
        if (error) throw error;
        return data;
      }
      const hotels = readLS(DEMO_KEYS.hotels, []);
      const rooms = readLS(DEMO_KEYS.rooms, []);
      const b = readLS(DEMO_KEYS.bookings, []).find(
        (item) => item.booking_reference === ref && item.user_id === userId
      );
      if (!b) return null;
      return {
        ...b,
        hotels: hotels.find((h) => h.id === b.hotel_id) || null,
        rooms: rooms.find((r) => r.id === b.room_id) || null,
      };
    },

    async cancelBooking(bookingId) {
      if (isConfigured) {
        const { data, error } = await client.rpc('cancel_booking_safe', {
          p_booking_id: bookingId,
        });
        if (error) throw error;
        return data;
      }
      const bookings = readLS(DEMO_KEYS.bookings, []);
      const idx = bookings.findIndex((b) => b.id === bookingId);
      if (idx === -1) throw new Error('Booking not found.');
      if (bookings[idx].booking_status === 'Cancelled') {
        throw new Error('This booking has already been cancelled.');
      }
      bookings[idx].booking_status = 'Cancelled';
      bookings[idx].payment_status = 'Refunded (Simulated)';
      writeLS(DEMO_KEYS.bookings, bookings);
      return bookings[idx];
    },

    async addReview(hotelId, rating, comment, user) {
      if (isConfigured) {
        const { data, error } = await client
          .from('reviews')
          .insert({
            hotel_id: hotelId,
            user_id: user.id,
            reviewer_name: user.full_name,
            rating: Number(rating),
            comment: comment.trim(),
            is_sample: false,
          })
          .select()
          .single();
        if (error) throw error;
        return data;
      }
      const reviews = readLS(DEMO_KEYS.reviews, []);
      const rev = {
        id: genId('rev'),
        hotel_id: hotelId,
        user_id: user.id,
        reviewer_name: user.full_name,
        rating: Number(rating),
        comment: comment.trim(),
        is_sample: false,
        created_at: new Date().toISOString(),
      };
      reviews.unshift(rev);
      writeLS(DEMO_KEYS.reviews, reviews);
      return rev;
    },

    // --- Admin Operations ---
    async listAllBookings() {
      if (isConfigured) {
        const { data, error } = await client
          .from('bookings')
          .select('*, hotels(name, city), rooms(room_name)')
          .order('created_at', { ascending: false });
        if (error) throw error;
        return data || [];
      }
      const hotels = readLS(DEMO_KEYS.hotels, []);
      const rooms = readLS(DEMO_KEYS.rooms, []);
      return readLS(DEMO_KEYS.bookings, []).map((b) => ({
        ...b,
        hotels: hotels.find((h) => h.id === b.hotel_id) || null,
        rooms: rooms.find((r) => r.id === b.room_id) || null,
      }));
    },

    async listProfiles() {
      if (isConfigured) {
        const { data, error } = await client
          .from('profiles')
          .select('id, full_name, email, phone, role, created_at')
          .order('created_at', { ascending: false });
        if (error) throw error;
        return data || [];
      }
      return readLS(DEMO_KEYS.users, []);
    },

    async saveHotel(hotelData, existingId) {
      if (isConfigured) {
        if (existingId) {
          const { data, error } = await client.from('hotels').update(hotelData).eq('id', existingId).select().single();
          if (error) throw error;
          return data;
        }
        const { data, error } = await client.from('hotels').insert(hotelData).select().single();
        if (error) throw error;
        return data;
      }
      const hotels = readLS(DEMO_KEYS.hotels, []);
      if (existingId) {
        const idx = hotels.findIndex((h) => h.id === existingId);
        if (idx === -1) throw new Error('Hotel not found.');
        hotels[idx] = { ...hotels[idx], ...hotelData };
        writeLS(DEMO_KEYS.hotels, hotels);
        return hotels[idx];
      }
      const created = {
        id: genId('htl'),
        guest_rating: 4.5,
        gallery_images: [hotelData.main_image],
        is_featured: false,
        check_in_time: '2:00 PM',
        check_out_time: '11:00 AM',
        ...hotelData,
      };
      hotels.unshift(created);
      writeLS(DEMO_KEYS.hotels, hotels);
      return created;
    },

    async deleteHotel(id) {
      if (isConfigured) {
        const { error } = await client.from('hotels').delete().eq('id', id);
        if (error) throw error;
        return true;
      }
      writeLS(DEMO_KEYS.hotels, readLS(DEMO_KEYS.hotels, []).filter((h) => h.id !== id));
      writeLS(DEMO_KEYS.rooms, readLS(DEMO_KEYS.rooms, []).filter((r) => r.hotel_id !== id));
      return true;
    },

    async saveRoom(roomData, existingId) {
      if (isConfigured) {
        if (existingId) {
          const { data, error } = await client.from('rooms').update(roomData).eq('id', existingId).select().single();
          if (error) throw error;
          return data;
        }
        const { data, error } = await client.from('rooms').insert(roomData).select().single();
        if (error) throw error;
        return data;
      }
      const rooms = readLS(DEMO_KEYS.rooms, []);
      if (existingId) {
        const idx = rooms.findIndex((r) => r.id === existingId);
        if (idx === -1) throw new Error('Room not found.');
        rooms[idx] = { ...rooms[idx], ...roomData };
        writeLS(DEMO_KEYS.rooms, rooms);
        return rooms[idx];
      }
      const created = { id: genId('rm'), ...roomData };
      rooms.unshift(created);
      writeLS(DEMO_KEYS.rooms, rooms);
      return created;
    },

    async deleteRoom(id) {
      if (isConfigured) {
        const { error } = await client.from('rooms').delete().eq('id', id);
        if (error) throw error;
        return true;
      }
      writeLS(DEMO_KEYS.rooms, readLS(DEMO_KEYS.rooms, []).filter((r) => r.id !== id));
      return true;
    },

    async updateBookingStatus(bookingId, newStatus) {
      if (!['Pending', 'Confirmed', 'Cancelled'].includes(newStatus)) {
        throw new Error('Invalid booking status.');
      }
      if (isConfigured) {
        const { data, error } = await client
          .from('bookings')
          .update({
            booking_status: newStatus,
            payment_status: newStatus === 'Cancelled' ? 'Refunded (Simulated)' : 'Simulated Paid',
          })
          .eq('id', bookingId)
          .select()
          .single();
        if (error) throw error;
        return data;
      }
      const bookings = readLS(DEMO_KEYS.bookings, []);
      const idx = bookings.findIndex((b) => b.id === bookingId);
      if (idx === -1) throw new Error('Booking not found.');
      bookings[idx].booking_status = newStatus;
      bookings[idx].payment_status = newStatus === 'Cancelled' ? 'Refunded (Simulated)' : 'Simulated Paid';
      writeLS(DEMO_KEYS.bookings, bookings);
      return bookings[idx];
    },
  };

  window.StaynestApp = {
    isConfigured,
    client,
    BASE,
    DEMO_KEYS,
    assetUrl,
    readLS,
    writeLS,
    genId,
    showToast,
    DB,
  };
})(window);